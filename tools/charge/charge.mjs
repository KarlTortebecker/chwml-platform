// Test de charge de l'API LMASC, sans dépendance (Node 22). Simule des utilisateurs connectés qui consultent le registre,
// cherchent, ouvrent des fiches et affichent les tableaux de bord, avec un temps de réflexion entre deux actions.
//
// Usage :
//   CHARGE_URL=http://localhost:3020/api/v1 CHARGE_PASSWORD=... node tools/charge/charge.mjs [paliers]
//   paliers : utilisateurs simultanés séparés par des virgules, 60 s chacun (défaut 50,100,250,500)
//
// Engagement de la proposition technique : 95 % des requêtes en 2 s ou moins, 500 utilisateurs simultanés, 30 000 fiches.
// À lancer contre une copie jetable de la base (jamais la production : il crée des sessions et lit des données
// personnelles). Les comptes `charge.<profil>@exemple.cm` (national, region, district, aire) doivent exister.
//
// Limite : générateur et serveur sur la même machine se partagent le processeur ; le résultat est un plancher pour
// un serveur dédié.

const URL_API = (process.env.CHARGE_URL ?? 'http://localhost:3020/api/v1').replace(/\/$/, '');
const MDP = process.env.CHARGE_PASSWORD;
const PALIERS = (process.argv[2] ?? '50,100,250,500').split(',').map(Number);
const DUREE_PALIER_S = Number(process.env.CHARGE_DUREE ?? 60);
// Pause d'un utilisateur entre deux actions (CHARGE_REFLEXION_MS=min,max). Défaut : 1,5 à 4 s, test de contrainte : un
// utilisateur qui enchaîne les clics. Un usage de bureau réaliste est plutôt de 8 à 15 s.
const REFLEXION_MS = (process.env.CHARGE_REFLEXION_MS ?? '1500,4000').split(',').map(Number);
const SEUIL_MS = 2000;
if (!MDP) {
  console.error('Renseigner CHARGE_PASSWORD.');
  process.exit(1);
}

const aleatoire = (a, b) => a + Math.random() * (b - a);
const choisir = (liste) => liste[Math.floor(Math.random() * liste.length)];
const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));
const percentile = (tri, p) => (tri.length ? tri[Math.min(tri.length - 1, Math.floor((p / 100) * tri.length))] : 0);

async function appel(methode, chemin, jeton, corps) {
  const debut = performance.now();
  let statut = 0;
  try {
    const r = await fetch(URL_API + chemin, {
      method: methode,
      headers: { 'Content-Type': 'application/json', ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}) },
      body: corps ? JSON.stringify(corps) : undefined,
      signal: AbortSignal.timeout(30_000),
    });
    statut = r.status;
    const donnees = await r.json().catch(() => null);
    return { statut, donnees, ms: performance.now() - debut };
  } catch {
    return { statut: 0, donnees: null, ms: performance.now() - debut }; // réseau coupé ou délai de 30 s dépassé
  }
}

// -- connexion : un jeton par profil, partagé par les utilisateurs du profil (le serveur revalide les droits à chaque requête)
const PROFILS = ['national', 'region', 'district', 'aire'];
const jetons = {};
const mesureConnexion = [];
for (const p of PROFILS) {
  const r = await appel('POST', '/auth/login', null, { email: `charge.${p}@exemple.cm`, password: MDP });
  mesureConnexion.push(r.ms);
  jetons[p] = r.donnees?.access_token;
  if (!jetons[p]) {
    console.error(`Connexion impossible pour ${p} (statut ${r.statut}).`);
    process.exit(1);
  }
}

// -- données de départ : identifiants de fiches et noms pour la recherche, pris dans ce que chaque profil peut lire
const echantillon = { ids: {}, noms: [], regions: [] };
for (const p of PROFILS) {
  const r = await appel('GET', '/ascp?limit=100&page=1', jetons[p]);
  echantillon.ids[p] = (r.donnees?.data ?? []).map((f) => f.id);
  if (p === 'national') {
    echantillon.noms = (r.donnees?.data ?? []).map((f) => String(f.nomComplet ?? '').split(' ')[0]).filter((n) => n.length > 2);
    echantillon.total = r.donnees?.total ?? r.donnees?.meta?.total;
  }
}
const f = await appel('GET', '/ascp/facettes', jetons.national);
echantillon.regions = f.donnees?.regions ?? [];
console.log(`Registre : ${echantillon.total ?? '?'} fiches ; ${echantillon.noms.length} noms et ${echantillon.regions.length} régions échantillonnés.`);

// -- actions possibles, avec leur poids dans une journée de travail
const ACTIONS = [
  ['liste', 28, (p) => `/ascp?page=${1 + Math.floor(Math.random() * 20)}&limit=20`],
  ['liste filtrée', 14, (p) => `/ascp?limit=20&region=${encodeURIComponent(choisir(echantillon.regions) ?? '')}&statut=ACTIF`],
  ['recherche', 14, (p) => `/ascp?limit=20&search=${encodeURIComponent(choisir(echantillon.noms) ?? 'A')}`],
  ['fiche', 20, (p) => `/ascp/${choisir(echantillon.ids[p].length ? echantillon.ids[p] : echantillon.ids.national)}`],
  ['tableau de bord', 10, () => '/ascp/stats', ['aire']], // le chef d'aire n'a pas la permission des statistiques
  ['analytique', 6, () => '/ascp/analytics?niveauGeo=region&periode=mois', ['aire']],
  ['facettes', 4, () => '/ascp/facettes'],
  ['menu', 4, () => '/acces/menu'],
];
const tirerAction = (profil) => {
  const permises = ACTIONS.filter((a) => !a[3]?.includes(profil));
  let n = Math.random() * permises.reduce((s, a) => s + a[1], 0);
  for (const a of permises) if ((n -= a[1]) <= 0) return a;
  return permises[0];
};

// Montée en charge : les utilisateurs arrivent étalés sur `rampeMs` (une rafale de 500 requêtes simultanées n'est pas un
// usage réel), et ce qui se passe avant `debutMesure` n'entre pas dans les chiffres (caches froids, premières requêtes).
async function utilisateur(i, rampeMs, debutMesure, fin, mesures) {
  const profil = PROFILS[i % PROFILS.length];
  await dormir(aleatoire(0, rampeMs));
  while (performance.now() < fin) {
    const [nom, , chemin] = tirerAction(profil);
    const r = await appel('GET', chemin(profil), jetons[profil]);
    if (performance.now() >= debutMesure) mesures.push({ nom, ms: r.ms, ok: r.statut >= 200 && r.statut < 400, statut: r.statut });
    await dormir(aleatoire(...REFLEXION_MS));
  }
}

function rapport(titre, mesures, secondes) {
  const ms = mesures.map((m) => m.ms).sort((a, b) => a - b);
  const erreurs = mesures.filter((m) => !m.ok);
  const lents = mesures.filter((m) => m.ms > SEUIL_MS).length;
  console.log(`\n=== ${titre} : ${mesures.length} requêtes en ${secondes} s (${(mesures.length / secondes).toFixed(1)}/s)`);
  console.log(`    p50 ${percentile(ms, 50).toFixed(0)} ms · p95 ${percentile(ms, 95).toFixed(0)} ms · p99 ${percentile(ms, 99).toFixed(0)} ms · max ${(ms.at(-1) ?? 0).toFixed(0)} ms`);
  console.log(`    ≤ 2 s : ${(100 - (100 * lents) / Math.max(1, mesures.length)).toFixed(2)} %   erreurs : ${erreurs.length} (${((100 * erreurs.length) / Math.max(1, mesures.length)).toFixed(2)} %)`);
  const parAction = Map.groupBy(mesures, (m) => m.nom);
  for (const [nom, l] of parAction) {
    const t = l.map((m) => m.ms).sort((a, b) => a - b);
    console.log(`      ${nom.padEnd(16)} n=${String(l.length).padStart(5)}  p50 ${percentile(t, 50).toFixed(0).padStart(5)}  p95 ${percentile(t, 95).toFixed(0).padStart(5)}  max ${t.at(-1).toFixed(0).padStart(6)} ms`);
  }
  const codes = Map.groupBy(erreurs, (m) => m.statut);
  if (codes.size) console.log('    codes d’erreur : ' + [...codes].map(([c, l]) => `${c || 'réseau/délai'} ×${l.length}`).join(', '));
  return { p95: percentile(ms, 95), erreurs: erreurs.length, total: mesures.length };
}

console.log(`Connexion (bcrypt, 12 tours) : ${mesureConnexion.map((m) => m.toFixed(0)).join(', ')} ms`);
const resultats = [];
for (const n of PALIERS) {
  const mesures = [];
  const rampeMs = Math.min(30_000, Math.max(3_000, n * 100));
  const debutMesure = performance.now() + rampeMs;
  const fin = debutMesure + DUREE_PALIER_S * 1000;
  console.log(`\n--- Palier : ${n} utilisateurs simultanés, montée en charge ${rampeMs / 1000} s puis ${DUREE_PALIER_S} s mesurées…`);
  await Promise.all(Array.from({ length: n }, (_, i) => utilisateur(i, rampeMs, debutMesure, fin, mesures)));
  resultats.push({ n, ...rapport(`${n} utilisateurs`, mesures, DUREE_PALIER_S) });
}

console.log('\n=== Synthèse');
for (const r of resultats)
  console.log(`  ${String(r.n).padStart(4)} utilisateurs : p95 ${r.p95.toFixed(0)} ms ${r.p95 <= SEUIL_MS ? 'OK' : 'AU-DESSUS DU SEUIL'} · erreurs ${r.erreurs}/${r.total}`);
process.exit(resultats.every((r) => r.p95 <= SEUIL_MS && r.erreurs === 0) ? 0 : 1);
