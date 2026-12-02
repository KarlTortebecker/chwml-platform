import { cleCourante } from './chiffrement';
import { create } from 'zustand';
import { api } from '../lib/api';
import { lirePhoto, db, ecrireKv, lireKv, operationsEnVol, type FicheLocale, type Operation } from './db';
import { estErreurReseau, sonder, useConnectivite } from './connectivity';
import { appliquerChoix, fusionner, sansMasque } from './merge';
import { instantane } from './outbox';
import { enregistrerLocalites, CLE_MODULES, CLE_RESSOURCES, CLE_STRUCTURES } from './referentiels';
import { aUnJeton, utilisateurCourant } from './session';

/**
 * Moteur de synchronisation : envoie la file d'attente, puis télécharge les
 * changements de la zone de travail.
 *
 * Il ne dépend ni du Service Worker ni de l'API Background Sync (absente de
 * Safari et des WebView Android) : il tourne dans l'application, déclenché à
 * la reconnexion, à l'ouverture, périodiquement et à la demande. C'est ce qui
 * lui permet de fonctionner à l'identique dans le navigateur et dans l'APK.
 */

/** Requêtes du moteur : un 401 ne doit pas déconnecter (la file d'attente serait perdue de vue). */
const CFG = { skipAuthRedirect: true } as const;

export interface Zone {
  region?: string[];
  departement?: string[];
  district?: string[];
  arrondissement?: string[];
  commune?: string[];
  aireSante?: string[];
}

export interface Progression {
  phase: 'envoi' | 'zone' | 'referentiels';
  fait: number;
  total?: number;
}

export interface ResultatSynchro {
  envoyees: number;
  enConflit: number;
  enErreur: number;
  demandesCreees: number;
  telechargees: number;
  sessionExpiree: boolean;
  horsLigne: boolean;
  /** Erreur serveur inattendue (hors coupure réseau et session expirée). */
  erreur?: string;
}

interface EtatSynchro {
  enCours: boolean;
  derniere: number | null;
  sessionExpiree: boolean;
  progression: Progression | null;
  /** Incrémenté à chaque changement de la copie locale : les pages s'en servent pour se recharger. */
  revision: number;
  bump: () => void;
}

export const useSynchro = create<EtatSynchro>((set) => ({
  enCours: false,
  derniere: null,
  sessionExpiree: false,
  progression: null,
  revision: 0,
  bump: () => set((s) => ({ revision: s.revision + 1 })),
}));

const bump = () => useSynchro.getState().bump();

function messageServeur(err: unknown): string {
  const m = (err as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
  if (Array.isArray(m)) return m.join(' ; ');
  if (typeof m === 'string') return m;
  return (err as Error)?.message ?? 'Erreur inconnue';
}

const statutHttp = (err: unknown): number | undefined =>
  (err as { response?: { status?: number } })?.response?.status;

const codeErreur = (err: unknown): string | undefined =>
  (err as { response?: { data?: { code?: string } } })?.response?.data?.code;

// ---------------------------------------------------------------------------
// Copie locale
// ---------------------------------------------------------------------------

/** Remplace la copie locale d'une fiche par la version serveur, sauf s'il reste des opérations à envoyer pour elle. */
async function enregistrerVersionServeur(serveur: Record<string, unknown>, opIgnoree?: string): Promise<void> {
  const id = String(serveur.id);
  const restantes = (await db.outbox.where('ascpId').equals(id).toArray()).filter((o) => o.id !== opIgnoree);
  if (restantes.length) {
    // Des opérations attendent encore : la copie locale (avec la saisie
    // superposée) est conservée. Elle n'existe plus si la fiche vient d'être
    // créée sous son identifiant serveur, on la reprend alors telle quelle.
    if (!(await db.ascp.get(id))) {
      await db.ascp.put({
        ...(serveur as FicheLocale), id, _pending: 1, _userId: restantes[0].userId,
        _base: instantane(serveur as FicheLocale), _syncedAt: Date.now(),
      });
    } else {
      // La saisie suivante repose désormais sur cette version : sans cela elle
      // partirait avec l'ancienne et déclencherait un faux conflit.
      await db.ascp.update(id, { updatedAt: serveur.updatedAt as string, _base: instantane(serveur as FicheLocale) });
    }
    // Idem pour les opérations en attente : leur base est la version qui vient d'être acceptée.
    for (const suivante of restantes) {
      if (suivante.type === 'UPDATE' && suivante.statut === 'pending') {
        await db.outbox.update(suivante.id, {
          baseUpdatedAt: String(serveur.updatedAt),
          baseSnapshot: instantane(serveur as FicheLocale),
        });
      }
    }
    return;
  }
  await db.ascp.put({ ...(serveur as FicheLocale), id, _pending: 0, _syncedAt: Date.now() });
}

async function rafraichirFiche(id: string, opIgnoree?: string): Promise<Record<string, unknown> | null> {
  try {
    const { data } = await api.get<Record<string, unknown>>(`/ascp/${id}`, CFG);
    await enregistrerVersionServeur(data, opIgnoree);
    return data;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Envoi de la file
// ---------------------------------------------------------------------------

type IssueOperation = 'ok' | 'reseau' | 'auth' | 'conflit' | 'erreur' | 'transitoire';

async function majOperation(id: string, patch: Partial<Operation>): Promise<void> {
  await db.outbox.update(id, { ...patch, majLe: Date.now() });
}

/** Envoie une photo gardée dans la base locale et rend son URL serveur. */
export async function televerserPhotoLocale(photoLocalId: string): Promise<string | undefined> {
  const photo = await lirePhoto(photoLocalId);
  if (!photo) return undefined;
  const formData = new FormData();
  formData.append('photo', photo.blob, photo.nom);
  const { data } = await api.post<{ url: string }>('/ascp/upload-photo', formData, CFG);
  return data.url;
}

const televerserPhoto = (op: Operation) =>
  op.photoLocalId ? televerserPhotoLocale(op.photoLocalId) : Promise.resolve(undefined);

async function terminer(op: Operation, serveur: Record<string, unknown> | null): Promise<void> {
  if (op.photoLocalId) await db.photos.delete(op.photoLocalId);
  await db.outbox.delete(op.id);
  if (serveur) await enregistrerVersionServeur(serveur, op.id);
}

async function envoyerCreation(op: Operation, cumul: ResultatSynchro): Promise<IssueOperation> {
  const clientRef = op.clientRef ?? op.ascpId;
  const photoUrl = await televerserPhoto(op);
  const corps = { ...sansMasque(op.payload), ...(photoUrl ? { photoUrl } : {}), clientRef };
  const { data: creee } = await api.post<{ id: string }>('/ascp', corps, CFG);

  // La fiche a maintenant un identifiant serveur : l'ancienne adresse locale
  // (`clientRef`) et les éventuelles opérations suivantes doivent le suivre.
  await db.transaction('rw', db.ascp, db.outbox, async () => {
    await db.outbox.where('ascpId').equals(clientRef).modify({ ascpId: creee.id });
    await db.ascp.delete(clientRef);
  });
  const complete = await rafraichirFiche(creee.id, op.id);
  await terminer(op, complete ?? null);
  if (!complete) {
    await db.ascp.put({ ...(creee as unknown as FicheLocale), _pending: 0, _syncedAt: Date.now() });
  }
  cumul.envoyees += 1;
  return 'ok';
}

async function envoyerModification(op: Operation, cumul: ResultatSynchro): Promise<IssueOperation> {
  const photoUrl = await televerserPhoto(op);
  const patch = { ...sansMasque(op.payload), ...(photoUrl ? { photoUrl } : {}) };

  const tenter = async (corps: Record<string, unknown>, baseUpdatedAt: string | undefined) => {
    const { data } = await api.patch<{ demandeCreee?: boolean }>(
      `/ascp/${op.ascpId}`,
      { ...corps, ...(baseUpdatedAt ? { baseUpdatedAt } : {}) },
      CFG,
    );
    if (data?.demandeCreee) cumul.demandesCreees += 1;
  };

  try {
    await tenter(patch, op.baseUpdatedAt);
  } catch (err) {
    if (statutHttp(err) !== 409 || codeErreur(err) !== 'CONFLIT_VERSION') throw err;
    return arbitrerConflit(op, patch, tenter, cumul);
  }
  const serveur = await rafraichirFiche(op.ascpId, op.id);
  await terminer(op, serveur);
  cumul.envoyees += 1;
  return 'ok';
}

/**
 * La fiche a changé sur le serveur depuis la version de l'appareil : fusion à
 * trois voies. Ce que l'agent est seul à avoir modifié repart tout de suite ;
 * ce que les deux côtés ont modifié différemment reste à arbitrer à l'écran.
 */
async function arbitrerConflit(
  op: Operation,
  mien: Record<string, unknown>,
  tenter: (corps: Record<string, unknown>, base: string | undefined) => Promise<void>,
  cumul: ResultatSynchro,
): Promise<IssueOperation> {
  const { data: serveur } = await api.get<Record<string, unknown>>(`/ascp/${op.ascpId}`, CFG);
  const fusion = fusionner(op.baseSnapshot ?? null, mien, serveur);

  if (fusion.conflits.length) {
    await majOperation(op.id, {
      statut: 'conflict',
      erreur: undefined,
      conflit: { serveur, champs: fusion.conflits },
    });
    return 'conflit';
  }

  if (Object.keys(fusion.patch).length) {
    try {
      await tenter(fusion.patch, String(serveur.updatedAt));
    } catch (err) {
      // Le serveur a encore bougé entre-temps : on laisse la main à l'agent
      // (ou au prochain passage) plutôt que de boucler.
      if (statutHttp(err) === 409 && codeErreur(err) === 'CONFLIT_VERSION') return 'transitoire';
      throw err;
    }
    cumul.envoyees += 1;
  }
  const apres = await rafraichirFiche(op.ascpId, op.id);
  await terminer(op, apres ?? serveur);
  return 'ok';
}

async function envoyerUne(op: Operation, cumul: ResultatSynchro): Promise<IssueOperation> {
  operationsEnVol.add(op.id);
  try {
    return op.type === 'CREATE' ? await envoyerCreation(op, cumul) : await envoyerModification(op, cumul);
  } catch (err) {
    if (estErreurReseau(err)) return 'reseau';
    const statut = statutHttp(err);
    if (statut === 401) return 'auth';
    // Passerelle ou serveur en cours de redémarrage : ce n'est pas la faute de
    // l'opération, on ne compte pas de tentative (sinon 5 minutes de mise à
    // jour du serveur la marquent en erreur définitive).
    if (statut === 502 || statut === 503 || statut === 504) return 'reseau';
    if (statut && statut >= 500) {
      const tentatives = op.tentatives + 1;
      await majOperation(op.id, { tentatives, ...(tentatives >= 5 ? { statut: 'error', erreur: messageServeur(err) } : {}) });
      return 'transitoire';
    }
    const message = statut === 404 ? 'Fiche introuvable sur le serveur' : messageServeur(err);
    await majOperation(op.id, { statut: 'error', erreur: message, tentatives: op.tentatives + 1 });
    return 'erreur';
  } finally {
    operationsEnVol.delete(op.id);
  }
}

async function envoyerFile(userId: string, cumul: ResultatSynchro): Promise<void> {
  const ops = await db.outbox.where('userId').equals(userId).sortBy('creeLe');
  const total = ops.length;
  // Une fiche dont une opération est bloquée (conflit, erreur) ne reçoit pas
  // les suivantes : elles reposent sur un état qui n'existe pas encore.
  const bloquees = new Set<string>();
  let fait = 0;
  for (const listee of ops) {
    useSynchro.setState({ progression: { phase: 'envoi', fait, total } });
    // La liste date du début du passage : une opération abandonnée depuis n'a
    // plus à partir, et celle d'une fiche créée juste avant a changé d'identifiant.
    const op = await db.outbox.get(listee.id);
    if (!op) continue;
    if (op.statut !== 'pending' || bloquees.has(op.ascpId)) {
      bloquees.add(op.ascpId);
      continue;
    }
    const issue = await envoyerUne(op, cumul);
    if (issue === 'reseau') {
      cumul.horsLigne = true;
      useConnectivite.getState().definir(false);
      return;
    }
    if (issue === 'auth') {
      cumul.sessionExpiree = true;
      return;
    }
    if (issue === 'conflit') cumul.enConflit += 1;
    if (issue === 'erreur') cumul.enErreur += 1;
    if (issue !== 'ok') bloquees.add(op.ascpId);
    fait += 1;
    bump();
  }
}

// ---------------------------------------------------------------------------
// Téléchargement de la zone et des référentiels
// ---------------------------------------------------------------------------

export const CLE_ZONE = 'zone-travail';

const cleCurseur = (zone: Zone) => `curseur:${JSON.stringify(zone, Object.keys(zone).sort())}`;

function paramsZone(zone: Zone): Record<string, string> {
  const p: Record<string, string> = {};
  for (const [k, v] of Object.entries(zone)) if (v?.length) p[k] = v.join(',');
  return p;
}

const zoneVide = (zone?: Zone) => !zone || Object.values(zone).every((v) => !v?.length);

/**
 * Récupère les fiches de la zone modifiées depuis la dernière fois. La première
 * fois, c'est tout. Les fiches ayant des opérations en attente ne sont pas
 * touchées : le conflit éventuel sera arbitré à l'envoi.
 */
export async function telechargerZone(zone: Zone): Promise<number> {
  // Sans borne géographique, ce serait tout le registre national sur un téléphone.
  if (zoneVide(zone)) return 0;
  const cle = cleCurseur(zone);
  const depuis = (await lireKv<string>(cle))?.value;
  let curseur: string | undefined;
  let dernier: string | undefined;
  let recues = 0;

  do {
    const { data } = await api.get<{
      data: FicheLocale[];
      next: string | null;
      curseurFinal: string | null;
    }>('/ascp/sync', {
      ...CFG,
      params: { ...paramsZone(zone), limit: 100, ...(curseur ? { cursor: curseur } : depuis ? { since: depuis } : {}) },
    });

    const ids = data.data.map((f) => f.id);
    const locales = await db.ascp.bulkGet(ids);
    const aEcrire: FicheLocale[] = [];
    const aSupprimer: string[] = [];
    data.data.forEach((f, i) => {
      if (locales[i]?._pending) return;
      if (f.fusionneVersId) aSupprimer.push(f.id);
      else aEcrire.push({ ...f, _pending: 0, _syncedAt: Date.now() });
    });
    await db.transaction('rw', db.ascp, async () => {
      if (aEcrire.length) await db.ascp.bulkPut(aEcrire);
      if (aSupprimer.length) await db.ascp.bulkDelete(aSupprimer);
    });

    recues += data.data.length;
    if (data.curseurFinal) dernier = data.curseurFinal;
    curseur = data.next ?? undefined;
    useSynchro.setState({ progression: { phase: 'zone', fait: recues } });
    bump();
  } while (curseur);

  // Le curseur n'avance qu'une fois toutes les pages reçues : une coupure au
  // milieu reprend au même endroit.
  if (dernier) await ecrireKv(cle, dernier);
  return recues;
}

interface PageServeur<T> {
  data: T[];
  pages?: number;
}

async function toutesLesPages<T>(url: string, params: Record<string, unknown>): Promise<T[]> {
  const tout: T[] = [];
  let page = 1;
  let pages = 1;
  do {
    const { data } = await api.get<PageServeur<T>>(url, { ...CFG, params: { ...params, limit: 500, page } });
    tout.push(...data.data);
    pages = data.pages ?? 1;
    page += 1;
  } while (page <= pages);
  return tout;
}

const NIVEAUX_LOCALITE = ['REGION', 'DEPARTEMENT', 'DISTRICT', 'ARRONDISSEMENT', 'COMMUNE', 'AIRE_DE_SANTE', 'QUARTIER'];

/** Ce dont le formulaire de saisie a besoin pour fonctionner sans connexion. */
export async function telechargerReferentiels(): Promise<void> {
  useSynchro.setState({ progression: { phase: 'referentiels', fait: 0, total: 3 + NIVEAUX_LOCALITE.length } });
  const [modules, ressources] = await Promise.all([
    api.get('/referentiels/modules-formation', CFG),
    api.get('/referentiels/ressources', CFG),
  ]);
  await ecrireKv(CLE_MODULES, modules.data);
  await ecrireKv(CLE_RESSOURCES, ressources.data);
  useSynchro.setState({ progression: { phase: 'referentiels', fait: 2 } });

  await ecrireKv(CLE_STRUCTURES, { data: await toutesLesPages('/geographie/structures', {}) });
  let fait = 3;
  for (const type of NIVEAUX_LOCALITE) {
    const liste = await toutesLesPages<{ id: string; nom: string; type: string; parentId: string | null }>(
      '/geographie/localites',
      { type },
    );
    await enregistrerLocalites(liste);
    fait += 1;
    useSynchro.setState({ progression: { phase: 'referentiels', fait } });
  }
  await ecrireKv('referentiels-telecharges', Date.now());
}

// ---------------------------------------------------------------------------
// Orchestration
// ---------------------------------------------------------------------------

let enCours: Promise<ResultatSynchro> | null = null;

const resultatVide = (): ResultatSynchro => ({
  envoyees: 0, enConflit: 0, enErreur: 0, demandesCreees: 0, telechargees: 0, sessionExpiree: false, horsLigne: false,
});

export interface OptionsSynchro {
  /** Télécharger aussi la zone (par défaut oui). Faux pour les passages automatiques fréquents. */
  telecharger?: boolean;
  /** Recharger les référentiels (par défaut non : action explicite de l'agent). */
  referentiels?: boolean;
}

async function executer(options: OptionsSynchro): Promise<ResultatSynchro> {
  const cumul = resultatVide();
  const utilisateur = utilisateurCourant();
  if (!utilisateur || !aUnJeton()) return cumul;
  // Copie locale verrouillée (rechargement, ancien mot de passe) : rien ne peut être lu ni envoyé, et une tentative
  // marquerait toute la file « en erreur ». La synchronisation repart au déverrouillage.
  if (cleCourante()?.userId !== utilisateur.id) return cumul;

  useSynchro.setState({ enCours: true });
  try {
    if (!(await sonder())) {
      cumul.horsLigne = true;
      return cumul;
    }
    await envoyerFile(utilisateur.id, cumul);
    if (cumul.sessionExpiree || cumul.horsLigne) return cumul;

    if (options.referentiels) await telechargerReferentiels();
    if (options.telecharger !== false) {
      const zone = (await lireKv<Zone>(CLE_ZONE))?.value;
      if (zone) cumul.telechargees = await telechargerZone(zone);
    }
    useSynchro.setState({ derniere: Date.now() });
    return cumul;
  } catch (err) {
    if (estErreurReseau(err)) {
      cumul.horsLigne = true;
      useConnectivite.getState().definir(false);
    } else if (statutHttp(err) === 401) {
      cumul.sessionExpiree = true;
    } else {
      // Erreur serveur inattendue : elle ne doit ni planter l'appelant (les
      // déclenchements automatiques ne l'attendent pas) ni rester silencieuse.
      cumul.erreur = messageServeur(err);
    }
    return cumul;
  } finally {
    useSynchro.setState({
      enCours: false,
      progression: null,
      sessionExpiree: cumul.sessionExpiree,
    });
    bump();
  }
}

/**
 * Un seul passage à la fois : un appel pendant un passage en cours rejoint
 * celui-ci. Le verrou est libéré par `finally` sur la promesse elle-même, donc
 * aussi quand `executer` se termine sans jamais attendre (pas de session).
 */
export function synchroniser(options: OptionsSynchro = {}): Promise<ResultatSynchro> {
  if (enCours) return enCours;
  enCours = executer(options).finally(() => {
    enCours = null;
  });
  return enCours;
}

/**
 * L'agent a tranché un conflit : on prépare l'opération avec sa décision (sa
 * version sur les champs choisis, la version serveur sur les autres) et on
 * relance l'envoi.
 */
export async function resoudreConflit(
  opId: string,
  choix: Record<string, 'mien' | 'serveur'>,
): Promise<void> {
  const op = await db.outbox.get(opId);
  if (!op?.conflit) return;
  const { serveur, champs } = op.conflit;
  const patch = appliquerChoix({ patch: fusionner(op.baseSnapshot ?? null, op.payload, serveur).patch, conflits: champs }, op.payload, choix);

  if (Object.keys(patch).length === 0) {
    // Tout est laissé au serveur : plus rien à envoyer.
    await db.outbox.delete(opId);
    await enregistrerVersionServeur(serveur, opId);
    bump();
    return;
  }
  await db.outbox.update(opId, {
    payload: patch,
    baseUpdatedAt: String(serveur.updatedAt),
    baseSnapshot: instantane(serveur as FicheLocale),
    statut: 'pending',
    conflit: undefined,
    erreur: undefined,
    majLe: Date.now(),
  });
  bump();
  await synchroniser({ telecharger: false });
}

/** Relance une opération refusée (après correction du problème côté serveur, par exemple). */
export async function reessayer(opId: string): Promise<void> {
  await db.outbox.update(opId, { statut: 'pending', erreur: undefined, tentatives: 0, majLe: Date.now() });
  bump();
  await synchroniser({ telecharger: false });
}

/** Déclencheurs automatiques : au démarrage, à la reconnexion, périodiquement. */
export function demarrerSynchroAuto(): () => void {
  const lancer = () => {
    if (aUnJeton()) void synchroniser({ telecharger: false });
  };
  const desabonner = useConnectivite.subscribe((etat, precedent) => {
    if (etat.enLigne && !precedent.enLigne && aUnJeton()) void synchroniser();
  });
  const minuteur = setInterval(async () => {
    const u = utilisateurCourant();
    if (!u || !useConnectivite.getState().enLigne) return;
    if ((await db.outbox.where('userId').equals(u.id).filter((o) => o.statut === 'pending').count()) > 0) lancer();
  }, 60_000);
  void synchroniser();
  return () => {
    desabonner();
    clearInterval(minuteur);
  };
}

