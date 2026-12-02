import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn() }));
vi.mock('../../lib/api', () => ({ api }));
// Le moteur sonde `/health` avant de partir : on la remplace, sinon le test partirait sur le vrai réseau.
vi.mock('../connectivity', async (original) => ({
  ...(await original<typeof import('../connectivity')>()),
  sonder: vi.fn().mockResolvedValue(true),
}));

import { poserCle } from '../chiffrement';
import { db, ecrireKv, lireKv, type FicheLocale } from '../db';
import { abandonnerOperation, enfilerCreation, enfilerModification, lireFiche } from '../outbox';
import { CLE_ZONE, resoudreConflit, synchroniser, useSynchro } from '../sync';

const T0 = '2026-09-01T10:00:00.000Z';
const T1 = '2026-09-02T10:00:00.000Z';
const T2 = '2026-09-03T10:00:00.000Z';

const erreurHttp = (status: number, data: Record<string, unknown> = {}) => ({
  isAxiosError: true,
  response: { status, data },
});
const erreurReseau = () => ({ isAxiosError: true, message: 'Network Error' });

const ficheServeur = (extra: Record<string, unknown> = {}) => ({
  id: 'f1',
  nomComplet: 'Ancien nom',
  telephone: '677000001',
  updatedAt: T0,
  valide: false,
  adresse: { region: 'Centre' },
  ...extra,
});

/** Simule un serveur : `etat.fiche` est ce que GET /ascp/f1 renvoie. */
function serveur(etat: { fiche: Record<string, unknown> }) {
  api.get.mockImplementation(async (url: string) => {
    if (url === `/ascp/${etat.fiche.id}`) return { data: etat.fiche };
    throw erreurHttp(404);
  });
}

beforeEach(async () => {
  vi.clearAllMocks();
  await db.delete();
  await db.open();
  localStorage.clear();
  localStorage.setItem('chwml_token', 'jeton');
  localStorage.setItem('chwml_user', JSON.stringify({ id: 'u1' }));
  // La synchronisation exige la clé de l'utilisateur connecté (copie locale chiffrée).
  poserCle({ userId: 'u1', dek: new Uint8Array(32).fill(7) });
  useSynchro.setState({ enCours: false, sessionExpiree: false, progression: null, derniere: null });
});

async function fichePresente(extra: Record<string, unknown> = {}): Promise<FicheLocale> {
  const f = { ...ficheServeur(extra), _pending: 0 } as FicheLocale;
  await db.ascp.put(f);
  return f;
}

describe('création hors ligne', () => {
  it("s'affiche tout de suite, puis part avec son identifiant de création et prend l'identifiant serveur", async () => {
    const locale = await enfilerCreation({
      userId: 'u1', clientRef: 'ref-1',
      dto: { nomComplet: 'Nkolo Léa', adresse: { region: 'Centre' } },
    });
    expect(locale).toMatchObject({ id: 'ref-1', _pending: 1, nomComplet: 'Nkolo Léa', valide: false });

    api.post.mockResolvedValue({ data: { id: 'srv-9' } });
    api.get.mockImplementation(async (url: string) => {
      if (url === '/ascp/srv-9') return { data: { id: 'srv-9', clientRef: 'ref-1', nomComplet: 'Nkolo Léa', codeAscp: 'ASC-2026-000001', updatedAt: T0 } };
      throw erreurHttp(404);
    });

    const r = await synchroniser({ telecharger: false });

    expect(api.post).toHaveBeenCalledWith(
      '/ascp',
      expect.objectContaining({ nomComplet: 'Nkolo Léa', clientRef: 'ref-1' }),
      expect.anything(),
    );
    expect(r.envoyees).toBe(1);
    expect(await db.outbox.count()).toBe(0);
    expect(await db.ascp.get('ref-1')).toBeUndefined();
    expect(await db.ascp.get('srv-9')).toMatchObject({ codeAscp: 'ASC-2026-000001', _pending: 0 });
    // L'ancienne adresse locale reste valable.
    expect((await lireFiche('ref-1'))?.id).toBe('srv-9');
  });

  it("cumule les retouches faites avant l'envoi dans une seule création", async () => {
    await enfilerCreation({ userId: 'u1', clientRef: 'ref-2', dto: { nomComplet: 'A', adresse: { region: 'Centre' } } });
    await enfilerModification({ userId: 'u1', ficheId: 'ref-2', dto: { nomComplet: 'B', adresse: { departement: 'Mfoundi' } } });

    const ops = await db.outbox.toArray();
    expect(ops).toHaveLength(1);
    expect(ops[0]).toMatchObject({ type: 'CREATE', payload: { nomComplet: 'B', adresse: { region: 'Centre', departement: 'Mfoundi' } } });
    expect(await db.ascp.get('ref-2')).toMatchObject({ nomComplet: 'B', adresse: { region: 'Centre', departement: 'Mfoundi' } });
  });

  it('un rejeu après réponse perdue ne crée pas de doublon : même clientRef envoyé', async () => {
    await enfilerCreation({ userId: 'u1', clientRef: 'ref-3', dto: { nomComplet: 'A' } });
    api.post.mockRejectedValueOnce(erreurReseau());
    expect((await synchroniser({ telecharger: false })).horsLigne).toBe(true);

    api.post.mockResolvedValueOnce({ data: { id: 'srv-3' } });
    api.get.mockResolvedValue({ data: { id: 'srv-3', clientRef: 'ref-3', updatedAt: T0 } });
    await synchroniser({ telecharger: false });

    const refs = api.post.mock.calls.map((c) => (c[1] as { clientRef: string }).clientRef);
    expect(refs).toEqual(['ref-3', 'ref-3']);
  });
});

describe('modification hors ligne', () => {
  it("envoie la modification avec la version d'origine, puis met la copie locale à jour", async () => {
    await fichePresente();
    const etat = { fiche: ficheServeur() as Record<string, unknown> };
    serveur(etat);
    await enfilerModification({ userId: 'u1', ficheId: 'f1', dto: { nomComplet: 'Nouveau nom' } });
    expect(await db.ascp.get('f1')).toMatchObject({ nomComplet: 'Nouveau nom', _pending: 1 });

    api.patch.mockImplementation(async () => {
      etat.fiche = ficheServeur({ nomComplet: 'Nouveau nom', updatedAt: T1 });
      return { data: {} };
    });
    const r = await synchroniser({ telecharger: false });

    expect(api.patch).toHaveBeenCalledWith('/ascp/f1', { nomComplet: 'Nouveau nom', baseUpdatedAt: T0 }, expect.anything());
    expect(r.envoyees).toBe(1);
    expect(await db.outbox.count()).toBe(0);
    expect(await db.ascp.get('f1')).toMatchObject({ nomComplet: 'Nouveau nom', updatedAt: T1, _pending: 0 });
  });

  it('sur une fiche validée, la copie locale ne montre pas la modification comme appliquée', async () => {
    await fichePresente({ valide: true });
    await enfilerModification({ userId: 'u1', ficheId: 'f1', dto: { nomComplet: 'Autre' } });
    // Elle deviendra une demande d'examen côté serveur : l'afficher comme faite serait faux.
    expect(await db.ascp.get('f1')).toMatchObject({ nomComplet: 'Ancien nom', _pending: 1 });

    const etat = { fiche: ficheServeur({ valide: true }) as Record<string, unknown> };
    serveur(etat);
    api.patch.mockResolvedValue({ data: { demandeCreee: true, nombreAttributs: 1 } });
    const r = await synchroniser({ telecharger: false });
    expect(r.demandesCreees).toBe(1);
    expect(await db.ascp.get('f1')).toMatchObject({ nomComplet: 'Ancien nom', _pending: 0 });
  });
});

describe('conflits de version', () => {
  it("fusionne seul quand personne n'a touché les mêmes champs : ne renvoie que ce que l'agent a modifié", async () => {
    await fichePresente();
    // Un autre agent a changé le téléphone entre-temps.
    const etat = { fiche: ficheServeur({ telephone: '699999999', updatedAt: T1 }) as Record<string, unknown> };
    serveur(etat);
    // Le formulaire renvoie aussi l'ancien téléphone qu'il avait chargé.
    await enfilerModification({ userId: 'u1', ficheId: 'f1', dto: { nomComplet: 'Nouveau nom', telephone: '677000001' } });

    api.patch
      .mockRejectedValueOnce(erreurHttp(409, { code: 'CONFLIT_VERSION' }))
      .mockImplementationOnce(async () => {
        etat.fiche = ficheServeur({ telephone: '699999999', nomComplet: 'Nouveau nom', updatedAt: T2 });
        return { data: {} };
      });
    const r = await synchroniser({ telecharger: false });

    expect(api.patch).toHaveBeenNthCalledWith(2, '/ascp/f1', { nomComplet: 'Nouveau nom', baseUpdatedAt: T1 }, expect.anything());
    expect(r).toMatchObject({ envoyees: 1, enConflit: 0 });
    expect(await db.outbox.count()).toBe(0);
    // Le téléphone de l'autre agent n'a pas été écrasé.
    expect(await db.ascp.get('f1')).toMatchObject({ telephone: '699999999', nomComplet: 'Nouveau nom' });
  });

  it("met l'opération en conflit quand les deux côtés ont modifié le même champ, sans rien envoyer de plus", async () => {
    await fichePresente();
    const etat = { fiche: ficheServeur({ nomComplet: 'Nom du serveur', updatedAt: T1 }) as Record<string, unknown> };
    serveur(etat);
    await enfilerModification({ userId: 'u1', ficheId: 'f1', dto: { nomComplet: 'Ma version' } });
    api.patch.mockRejectedValueOnce(erreurHttp(409, { code: 'CONFLIT_VERSION' }));

    const r = await synchroniser({ telecharger: false });

    expect(r.enConflit).toBe(1);
    expect(api.patch).toHaveBeenCalledTimes(1);
    const [op] = await db.outbox.toArray();
    expect(op.statut).toBe('conflict');
    expect(op.conflit?.champs).toEqual([
      { champ: 'nomComplet', base: 'Ancien nom', mien: 'Ma version', serveur: 'Nom du serveur' },
    ]);
  });

  it("l'agent tranche : sa version est renvoyée sur la nouvelle version du serveur", async () => {
    await fichePresente();
    const etat = { fiche: ficheServeur({ nomComplet: 'Nom du serveur', updatedAt: T1 }) as Record<string, unknown> };
    serveur(etat);
    await enfilerModification({ userId: 'u1', ficheId: 'f1', dto: { nomComplet: 'Ma version' } });
    api.patch.mockRejectedValueOnce(erreurHttp(409, { code: 'CONFLIT_VERSION' }));
    await synchroniser({ telecharger: false });
    const [op] = await db.outbox.toArray();

    api.patch.mockImplementationOnce(async () => {
      etat.fiche = ficheServeur({ nomComplet: 'Ma version', updatedAt: T2 });
      return { data: {} };
    });
    await resoudreConflit(op.id, { nomComplet: 'mien' });

    expect(api.patch).toHaveBeenLastCalledWith('/ascp/f1', { nomComplet: 'Ma version', baseUpdatedAt: T1 }, expect.anything());
    expect(await db.outbox.count()).toBe(0);
    expect(await db.ascp.get('f1')).toMatchObject({ nomComplet: 'Ma version', _pending: 0 });
  });

  it("si l'agent garde tout le serveur, plus rien n'est envoyé et la copie locale reprend la version serveur", async () => {
    await fichePresente();
    const etat = { fiche: ficheServeur({ nomComplet: 'Nom du serveur', updatedAt: T1 }) as Record<string, unknown> };
    serveur(etat);
    await enfilerModification({ userId: 'u1', ficheId: 'f1', dto: { nomComplet: 'Ma version' } });
    api.patch.mockRejectedValueOnce(erreurHttp(409, { code: 'CONFLIT_VERSION' }));
    await synchroniser({ telecharger: false });
    const [op] = await db.outbox.toArray();

    await resoudreConflit(op.id, { nomComplet: 'serveur' });

    expect(api.patch).toHaveBeenCalledTimes(1);
    expect(await db.outbox.count()).toBe(0);
    expect(await db.ascp.get('f1')).toMatchObject({ nomComplet: 'Nom du serveur', _pending: 0 });
  });
});

describe('pannes', () => {
  it('coupure réseau : la saisie reste en file, rien ne se perd', async () => {
    await fichePresente();
    await enfilerModification({ userId: 'u1', ficheId: 'f1', dto: { nomComplet: 'Nouveau' } });
    api.patch.mockRejectedValue(erreurReseau());

    const r = await synchroniser({ telecharger: false });

    expect(r.horsLigne).toBe(true);
    const [op] = await db.outbox.toArray();
    expect(op).toMatchObject({ statut: 'pending', payload: { nomComplet: 'Nouveau' } });
    expect(await db.ascp.get('f1')).toMatchObject({ nomComplet: 'Nouveau', _pending: 1 });
  });

  it("jeton expiré : signalé, la file est intacte et l'utilisateur n'est pas déconnecté", async () => {
    await fichePresente();
    await enfilerModification({ userId: 'u1', ficheId: 'f1', dto: { nomComplet: 'Nouveau' } });
    api.patch.mockRejectedValue(erreurHttp(401));

    const r = await synchroniser({ telecharger: false });

    expect(r.sessionExpiree).toBe(true);
    expect(useSynchro.getState().sessionExpiree).toBe(true);
    expect(await db.outbox.count()).toBe(1);
    expect(localStorage.getItem('chwml_token')).toBe('jeton');
    expect(localStorage.getItem('chwml_user')).not.toBeNull();
  });

  it('refus du serveur : opération en erreur avec le message, et rien de plus n\'est tenté pour cette fiche', async () => {
    await enfilerCreation({ userId: 'u1', clientRef: 'r-a', dto: { nomComplet: 'A', numeroCNI: '123' } });
    await enfilerModification({ userId: 'u1', ficheId: 'r-a', dto: { prenom: 'Suite' } });
    api.post.mockRejectedValue(erreurHttp(409, { message: 'Numéro de CNI déjà enregistré' }));

    const r = await synchroniser({ telecharger: false });

    expect(r.enErreur).toBe(1);
    const [op] = await db.outbox.toArray();
    expect(op).toMatchObject({ statut: 'error', erreur: 'Numéro de CNI déjà enregistré' });
    // La fiche locale reste : l'agent peut corriger et réessayer.
    expect(await db.ascp.get('r-a')).toBeDefined();
  });

  it('une erreur sur une fiche ne bloque pas les autres', async () => {
    await enfilerCreation({ userId: 'u1', clientRef: 'r-bad', dto: { nomComplet: 'Mauvaise' } });
    await enfilerCreation({ userId: 'u1', clientRef: 'r-ok', dto: { nomComplet: 'Bonne' } });
    api.post.mockImplementation(async (_url: string, corps: { clientRef: string }) => {
      if (corps.clientRef === 'r-bad') throw erreurHttp(400, { message: ['nomComplet invalide'] });
      return { data: { id: 'srv-ok' } };
    });
    api.get.mockResolvedValue({ data: { id: 'srv-ok', clientRef: 'r-ok', updatedAt: T0 } });

    const r = await synchroniser({ telecharger: false });

    expect(r).toMatchObject({ envoyees: 1, enErreur: 1 });
    const restantes = await db.outbox.toArray();
    expect(restantes).toHaveLength(1);
    expect(restantes[0]).toMatchObject({ ascpId: 'r-bad', erreur: 'nomComplet invalide' });
  });

  it("n'envoie que les saisies de l'utilisateur connecté", async () => {
    await enfilerCreation({ userId: 'autre', clientRef: 'r-x', dto: { nomComplet: 'Pas à moi' } });
    const r = await synchroniser({ telecharger: false });
    expect(api.post).not.toHaveBeenCalled();
    expect(r.envoyees).toBe(0);
    expect(await db.outbox.count()).toBe(1);
  });

  it('sans session, ne fait rien', async () => {
    localStorage.clear();
    await enfilerCreation({ userId: 'u1', clientRef: 'r-y', dto: { nomComplet: 'A' } });
    await synchroniser({ telecharger: false });
    expect(api.post).not.toHaveBeenCalled();
  });
});

describe('abandon', () => {
  it("d'une création : la fiche locale disparaît", async () => {
    await enfilerCreation({ userId: 'u1', clientRef: 'r-z', dto: { nomComplet: 'A' } });
    const [op] = await db.outbox.toArray();
    await abandonnerOperation(op.id);
    expect(await db.ascp.get('r-z')).toBeUndefined();
    expect(await db.outbox.count()).toBe(0);
  });

  it("d'une modification : la fiche retrouve son état serveur", async () => {
    await fichePresente();
    await enfilerModification({ userId: 'u1', ficheId: 'f1', dto: { nomComplet: 'Brouillon' } });
    const [op] = await db.outbox.toArray();
    await abandonnerOperation(op.id);
    expect(await db.ascp.get('f1')).toMatchObject({ nomComplet: 'Ancien nom', _pending: 0 });
  });
});

describe('téléchargement de la zone', () => {
  const page = (data: unknown[], next: string | null, curseurFinal: string | null) => ({ data: { data, next, curseurFinal } });

  it('pagine, retire les fiches fusionnées, respecte les saisies en attente et mémorise le curseur', async () => {
    await db.ascp.bulkPut([
      { id: 'a', nomComplet: 'Ancienne A', _pending: 0 },
      { id: 'b', nomComplet: 'Fiche B (saisie locale en cours)', _pending: 1, _userId: 'u1' },
      { id: 'd', nomComplet: 'Doublon absorbé', _pending: 0 },
    ]);
    await ecrireKv(CLE_ZONE, { region: ['Centre'] });

    api.get
      .mockResolvedValueOnce(page([{ id: 'a', nomComplet: 'A à jour' }, { id: 'b', nomComplet: 'B serveur' }], 'curseur-1', 'curseur-1'))
      .mockResolvedValueOnce(page([{ id: 'c', nomComplet: 'C' }, { id: 'd', fusionneVersId: 'a' }], null, 'curseur-2'));

    const r = await synchroniser();

    expect(r.telechargees).toBe(4);
    expect(api.get).toHaveBeenNthCalledWith(1, '/ascp/sync', expect.objectContaining({ params: expect.objectContaining({ region: 'Centre', limit: 100 }) }));
    expect((api.get.mock.calls[1][1] as { params: Record<string, string> }).params.cursor).toBe('curseur-1');
    expect(await db.ascp.get('a')).toMatchObject({ nomComplet: 'A à jour', _pending: 0 });
    expect((await db.ascp.get('b'))?.nomComplet).toBe('Fiche B (saisie locale en cours)');
    expect(await db.ascp.get('c')).toBeDefined();
    expect(await db.ascp.get('d')).toBeUndefined();
    expect((await lireKv<string>('curseur:{"region":["Centre"]}'))?.value).toBe('curseur-2');
  });

  it('reprend ensuite au curseur mémorisé', async () => {
    await ecrireKv(CLE_ZONE, { region: ['Centre'] });
    await ecrireKv('curseur:{"region":["Centre"]}', 'curseur-2');
    api.get.mockResolvedValueOnce(page([], null, null));

    await synchroniser();

    expect((api.get.mock.calls[0][1] as { params: Record<string, string> }).params).toMatchObject({ since: 'curseur-2' });
  });

  it('une coupure en cours de téléchargement ne fait pas avancer le curseur', async () => {
    await ecrireKv(CLE_ZONE, { region: ['Centre'] });
    api.get
      .mockResolvedValueOnce(page([{ id: 'a' }], 'curseur-1', 'curseur-1'))
      .mockRejectedValueOnce(erreurReseau());

    const r = await synchroniser();

    expect(r.horsLigne).toBe(true);
    expect(await lireKv('curseur:{"region":["Centre"]}')).toBeUndefined();
  });

  it("sans borne géographique, ne télécharge rien (ce serait tout le registre national)", async () => {
    await ecrireKv(CLE_ZONE, {});
    await synchroniser();
    expect(api.get).not.toHaveBeenCalled();
  });
});

describe('robustesse du moteur', () => {
  it("une saisie faite pendant l'envoi n'est pas perdue : elle devient une opération à part et repart avec la nouvelle version", async () => {
    await fichePresente();
    const etat = { fiche: ficheServeur() as Record<string, unknown> };
    serveur(etat);
    await enfilerModification({ userId: 'u1', ficheId: 'f1', dto: { nomComplet: 'Premier' } });

    let premiereEnvoyee = false;
    api.patch.mockImplementation(async (_url: string, corps: Record<string, unknown>) => {
      if (!premiereEnvoyee) {
        premiereEnvoyee = true;
        // L'agent retouche la fiche alors que le premier envoi est en route.
        await enfilerModification({ userId: 'u1', ficheId: 'f1', dto: { telephone: '699999999' } });
        etat.fiche = ficheServeur({ nomComplet: 'Premier', updatedAt: T1 });
      } else {
        etat.fiche = ficheServeur({ nomComplet: 'Premier', telephone: corps.telephone, updatedAt: T2 });
      }
      return { data: {} };
    });

    await synchroniser({ telecharger: false });
    // Le second envoi part au passage suivant, avec la version acceptée par le premier.
    await synchroniser({ telecharger: false });

    expect(api.patch).toHaveBeenCalledTimes(2);
    expect(api.patch.mock.calls[1][1]).toMatchObject({ telephone: '699999999', baseUpdatedAt: T1 });
    expect(await db.outbox.count()).toBe(0);
    expect(await db.ascp.get('f1')).toMatchObject({ telephone: '699999999', _pending: 0 });
  });

  it("un serveur en redémarrage (503) ne compte pas de tentative et ne bloque pas l'opération", async () => {
    await fichePresente();
    serveur({ fiche: ficheServeur() });
    await enfilerModification({ userId: 'u1', ficheId: 'f1', dto: { nomComplet: 'X' } });
    api.patch.mockRejectedValue(erreurHttp(503));

    for (let i = 0; i < 6; i += 1) {
      expect((await synchroniser({ telecharger: false })).horsLigne).toBe(true);
    }

    const [op] = await db.outbox.toArray();
    expect(op).toMatchObject({ statut: 'pending', tentatives: 0 });
  });

  it("une opération abandonnée pendant le passage n'est pas envoyée", async () => {
    await fichePresente();
    serveur({ fiche: ficheServeur() });
    await enfilerModification({ userId: 'u1', ficheId: 'f1', dto: { nomComplet: 'Abandonnée' } });
    const [op] = await db.outbox.toArray();
    await abandonnerOperation(op.id);

    const r = await synchroniser({ telecharger: false });

    expect(api.patch).not.toHaveBeenCalled();
    expect(r.envoyees).toBe(0);
  });

  it('une erreur de validation (400) marque l’opération en erreur sans la rejouer indéfiniment', async () => {
    await fichePresente();
    serveur({ fiche: ficheServeur() });
    await enfilerModification({ userId: 'u1', ficheId: 'f1', dto: { nomComplet: '' } });
    api.patch.mockRejectedValue(erreurHttp(400, { message: 'nomComplet vide' }));

    const r = await synchroniser({ telecharger: false });

    expect(r.enErreur).toBe(1);
    expect(await db.outbox.toArray()).toEqual([expect.objectContaining({ statut: 'error', erreur: 'nomComplet vide' })]);
    await synchroniser({ telecharger: false });
    expect(api.patch).toHaveBeenCalledTimes(1);
  });
});
