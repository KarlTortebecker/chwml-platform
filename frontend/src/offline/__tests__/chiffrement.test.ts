import { beforeEach, describe, expect, it } from 'vitest';
import { db, type Operation } from '../db';
import { poserCle, cleCourante, creerTrousseau, ouvrirTrousseau } from '../chiffrement';
import {
  abandonnerDonneesLocales,
  deverrouiller,
  ouvrirALaConnexion,
  ouvrirAvecAncienMotDePasse,
  useChiffrement,
  verrouiller,
} from '../deverrouillage';

const ITER = 1000; // PBKDF2 réduit : la vitesse de la dérivation n'est pas ce qu'on teste ici
const cleDe = (userId: string, octet: number) => ({ userId, dek: new Uint8Array(32).fill(octet) });

/** Ligne telle qu'elle est écrite dans IndexedDB, sans passer par le chiffrement. */
async function brut(table: 'ascp' | 'outbox', id: string): Promise<Record<string, unknown>> {
  const idb = db.backendDB();
  return new Promise((ok, ko) => {
    const r = idb.transaction(table).objectStore(table).get(id);
    r.onsuccess = () => ok(r.result as Record<string, unknown>);
    r.onerror = () => ko(r.error);
  });
}

const operation = (surcharge: Partial<Operation> = {}): Operation => ({
  id: 'op-1', userId: 'agent-a', type: 'CREATE', ascpId: 'ref-1', payload: { nomComplet: 'KAMGA Josiane', telephone: '699000000' },
  statut: 'pending', tentatives: 0, creeLe: 1, majLe: 1, ...surcharge,
});

beforeEach(async () => {
  await db.delete();
  await db.open();
  localStorage.clear();
  poserCle(cleDe('agent-a', 1));
  useChiffrement.setState({ etat: 'deverrouille' });
});

describe('stockage chiffré de la copie locale', () => {
  it('n’écrit aucune donnée personnelle en clair, et les relit à l’identique', async () => {
    await db.ascp.put({ id: 'f1', _pending: 1, _userId: 'agent-a', nomComplet: 'KAMGA Josiane', telephone: '699000000', adresse: { region: 'Centre' } });
    await db.outbox.put(operation());

    const fiche = await brut('ascp', 'f1');
    const op = await brut('outbox', 'op-1');
    expect(JSON.stringify([fiche, op])).not.toMatch(/KAMGA|699000000|Centre/);
    expect(fiche).toMatchObject({ id: 'f1', _pending: 1 });
    expect(op).toMatchObject({ id: 'op-1', userId: 'agent-a', statut: 'pending' });

    expect(await db.ascp.get('f1')).toMatchObject({ nomComplet: 'KAMGA Josiane', adresse: { region: 'Centre' } });
    expect((await db.outbox.get('op-1'))?.payload).toEqual({ nomComplet: 'KAMGA Josiane', telephone: '699000000' });
  });

  it('retrouve les lignes par index et par filtre, et les modifie', async () => {
    await db.ascp.put({ id: 'f1', clientRef: 'ref-1', _pending: 1, nomComplet: 'A' });
    await db.ascp.put({ id: 'f2', _pending: 0, nomComplet: 'B' });
    expect((await db.ascp.where('clientRef').equals('ref-1').first())?.nomComplet).toBe('A');
    expect((await db.ascp.filter((f) => f.nomComplet === 'B').toArray()).map((f) => f.id)).toEqual(['f2']);
    await db.ascp.update('f2', { nomComplet: 'B2', _pending: 1 });
    expect(await db.ascp.get('f2')).toMatchObject({ nomComplet: 'B2', _pending: 1 });
    expect((await db.ascp.toArray()).map((f) => f.nomComplet).sort()).toEqual(['A', 'B2']);
  });

  it('refuse d’écrire sans clé', async () => {
    poserCle(null);
    await expect(db.ascp.put({ id: 'f1', nomComplet: 'A' })).rejects.toThrow(/verrouill/);
  });

  it('ne montre pas, et ne perd pas, les lignes d’un autre utilisateur de l’appareil', async () => {
    await db.outbox.put(operation());
    await db.ascp.put({ id: 'f1', _pending: 1, nomComplet: 'KAMGA Josiane' });

    poserCle(cleDe('agent-b', 2));
    const vue = await db.ascp.get('f1');
    expect(vue?._verrouille).toBe(true);
    expect(vue?.nomComplet).toBeUndefined();
    // Une opération sur un champ en clair (purge, indicateur) ne détruit pas le contenu chiffré.
    await db.ascp.update('f1', { _pending: 0 });
    expect(await brut('ascp', 'f1')).toMatchObject({ _u: 'agent-a', _pending: 0 });

    poserCle(cleDe('agent-a', 1));
    expect(await db.ascp.get('f1')).toMatchObject({ nomComplet: 'KAMGA Josiane', _pending: 0 });
    expect((await db.outbox.get('op-1'))?.payload).toMatchObject({ telephone: '699000000' });
  });

  it('traite comme verrouillée une ligne chiffrée avec une autre clé du même utilisateur', async () => {
    await db.ascp.put({ id: 'f1', nomComplet: 'A' });
    poserCle(cleDe('agent-a', 9));
    expect((await db.ascp.get('f1'))?._verrouille).toBe(true);
  });
});

describe('dérivation de clé', () => {
  it('donne le même résultat avec WebCrypto et avec la version JavaScript', async () => {
    const dek = new Uint8Array(32).fill(3);
    const t = await creerTrousseau('Motdepasse#1', dek, ITER);
    const subtle = globalThis.crypto.subtle;
    Object.defineProperty(globalThis.crypto, 'subtle', { configurable: true, value: undefined });
    try {
      expect(await ouvrirTrousseau(t, 'Motdepasse#1')).toEqual(dek);
    } finally {
      Object.defineProperty(globalThis.crypto, 'subtle', { configurable: true, value: subtle });
    }
  });
});

describe('trousseau', () => {
  it('ne s’ouvre qu’avec le bon mot de passe', async () => {
    const dek = new Uint8Array(32).fill(5);
    const t = await creerTrousseau('Motdepasse#1', dek, ITER);
    expect(await ouvrirTrousseau(t, 'Motdepasse#1')).toEqual(dek);
    expect(await ouvrirTrousseau(t, 'motdepasse#1')).toBeNull();
    expect(JSON.stringify(t)).not.toContain('Motdepasse');
  });
});

describe('déverrouillage', () => {
  beforeEach(() => poserCle(null));

  it('crée le trousseau à la première connexion et chiffre ce qui était en clair', async () => {
    // Ligne écrite par une version antérieure : sans chiffrement.
    await new Promise<void>((ok) => {
      const r = db.backendDB().transaction('ascp', 'readwrite').objectStore('ascp').put({ id: 'ancienne', _pending: 0, nomComplet: 'EN CLAIR' });
      r.onsuccess = () => ok();
    });
    await ouvrirALaConnexion('agent-a', 'Pass#1', ITER);
    expect(useChiffrement.getState().etat).toBe('deverrouille');
    expect(JSON.stringify(await brut('ascp', 'ancienne'))).not.toContain('EN CLAIR');
    expect(await db.ascp.get('ancienne')).toMatchObject({ nomComplet: 'EN CLAIR' });
  });

  it('redemande le mot de passe après un rechargement', async () => {
    await ouvrirALaConnexion('agent-a', 'Pass#1', ITER);
    await db.ascp.put({ id: 'f1', nomComplet: 'A' });
    verrouiller();
    expect(cleCourante()).toBeNull();
    expect(await deverrouiller('agent-a', 'faux')).toBe('incorrect');
    expect(await deverrouiller('agent-a', 'Pass#1')).toBe('ok');
    expect((await db.ascp.get('f1'))?.nomComplet).toBe('A');
  });

  it('signale une session sans trousseau (ouverte avant le chiffrement)', async () => {
    expect(await deverrouiller('inconnu', 'x')).toBe('sans-trousseau');
  });

  it('mot de passe changé avec des saisies en attente : l’ancien les ouvre, puis le nouveau suffit', async () => {
    await ouvrirALaConnexion('agent-a', 'Ancien#1', ITER);
    await db.outbox.put(operation());
    verrouiller();

    await ouvrirALaConnexion('agent-a', 'Nouveau#2', ITER);
    expect(useChiffrement.getState().etat).toBe('ancien-mot-de-passe');
    expect(await ouvrirAvecAncienMotDePasse('agent-a', 'faux')).toBe(false);
    expect(await ouvrirAvecAncienMotDePasse('agent-a', 'Ancien#1')).toBe(true);
    expect((await db.outbox.get('op-1'))?.payload).toMatchObject({ telephone: '699000000' });

    verrouiller();
    expect(await deverrouiller('agent-a', 'Nouveau#2')).toBe('ok');
    expect(await deverrouiller('agent-a', 'Ancien#1')).toBe('incorrect');
  });

  it('permet d’abandonner les saisies protégées par l’ancien mot de passe', async () => {
    await ouvrirALaConnexion('agent-a', 'Ancien#1', ITER);
    await db.outbox.put(operation());
    verrouiller();

    await ouvrirALaConnexion('agent-a', 'Nouveau#2', ITER);
    await abandonnerDonneesLocales('agent-a');
    expect(useChiffrement.getState().etat).toBe('deverrouille');
    expect(await db.outbox.count()).toBe(0);
    verrouiller();
    expect(await deverrouiller('agent-a', 'Nouveau#2')).toBe('ok');
  });

  it('sans saisie en attente, un mot de passe changé repart de zéro sans rien demander', async () => {
    await ouvrirALaConnexion('agent-a', 'Ancien#1', ITER);
    await db.ascp.put({ id: 'cache', _pending: 0, nomComplet: 'A' });
    verrouiller();
    await ouvrirALaConnexion('agent-a', 'Nouveau#2', ITER);
    expect(useChiffrement.getState().etat).toBe('deverrouille');
    expect(await db.ascp.count()).toBe(0);
  });
});
