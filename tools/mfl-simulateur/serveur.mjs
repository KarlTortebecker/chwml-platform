// Simulateur local de la MFL derrière l'OpenHIM, pour développer et tester le client
// de synchronisation sans accès à la vraie MFL (S16).
//
// Il reproduit le CONTRAT décrit par le manuel de Fassi (« Interopérabilité avec la MFL »,
// v2.0 du 21/04/2026) : POST /login, puis GET /fosas/exporter/dhis et /fosas/exporter/fhir
// avec deux autorisations (Basic OpenHIM + en-tête Authorization2). Il ne prouve PAS que la
// vraie MFL se comporte ainsi : tout ce qui n'est pas dans le manuel (pagination, durée de
// vie du jeton, présence de la hiérarchie complète, suppressions dans PatchDate) est ici une
// hypothèse, signalée plus bas.
//
// Les données viennent de notre propre référentiel (régions, districts, aires de santé des
// fichiers CSV du dépôt) : les noms correspondent, sauf des écarts volontaires pour éprouver
// le rapport de rapprochement. Les FOSA sont inventées.
//
//   node tools/mfl-simulateur/serveur.mjs [port]            (défaut 4443, HTTP simple)
//   Identifiants par défaut : voir ci-dessous, modifiables par variables d'environnement.
//
// Pour faire évoluer l'état pendant un test (synchro incrémentale) :
//   POST /_sim/muter   → renomme une FOSA, en suspend une et en ajoute une, à l'instant présent
//   POST /_sim/reset   → remet l'état initial
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ici = dirname(fileURLToPath(import.meta.url));
const donnees = join(ici, '../../backend/src/database/data');
const PORT = Number(process.argv[2] ?? process.env.PORT ?? 4443);
const OPENHIM = {
  user: process.env.SIM_OPENHIM_USER ?? 'chwml-openhim',
  password: process.env.SIM_OPENHIM_PASSWORD ?? 'openhim-simule',
};
const MFL = {
  user: process.env.SIM_MFL_USER ?? 'chwml-mfl',
  password: process.env.SIM_MFL_PASSWORD ?? 'mfl-simule',
};
const DUREE_JETON_MS = Number(process.env.SIM_DUREE_JETON_MS ?? 30 * 60_000);
const LATENCE_LOGIN_MS = Number(process.env.SIM_LATENCE_LOGIN_MS ?? 0);

// ---------------------------------------------------------------- données

function lireCsv(fichier) {
  const [entete, ...lignes] = readFileSync(join(donnees, fichier), 'utf8')
    .split(/\r?\n/)
    .filter(Boolean);
  const cols = entete.split(',');
  return lignes.map((l) => Object.fromEntries(l.split(',').map((v, i) => [cols[i], v])));
}

// Les GUID doivent être les mêmes d'un démarrage à l'autre : la vraie MFL a des identifiants stables,
// et la synchronisation les compare pour savoir si une FOSA a changé.
const guidStable = (graine) => {
  const h = createHash('sha1').update(graine).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
};

let compteur = 0;
const uid = () => {
  // Identifiant DHIS2 : 11 caractères alphanumériques.
  const a = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let n = ++compteur * 2654435761;
  let s = 'A';
  for (let i = 0; i < 10; i++) {
    s += a[Math.abs(n) % a.length];
    n = Math.floor(n / 7) + i * 131 + compteur;
  }
  return s;
};

const ID_ATTRIBUT = {
  statut: 'aT1Statut01',
  categorie: 'bU2Catego01',
  tutelle: 'cV3Tutell01',
  type: 'dW4TypeFos1',
  fonctionnelle: 'eX5EstFonc1',
  localisation: 'z9OtshCELds',
  legalite: 'fY6Legali01',
  suspension: 'gZ7Suspen01',
  validation: 'hA8StatVal1',
  guid: 'Iruyd7Mfl03',
};
const PREFIXE_REGION = {
  Adamaoua: 'AD', Centre: 'CE', Est: 'ES', 'Extrême-Nord': 'EN', Littoral: 'LT',
  Nord: 'NO', 'Nord-Ouest': 'NW', Ouest: 'OU', Sud: 'SU', 'Sud-Ouest': 'SW',
};

function construire() {
  compteur = 0;
  const localites = lireCsv('localites-cameroun.csv');
  const sanitaire = lireCsv('districts-aires-sante.csv');
  const regions = localites.filter((l) => l.type === 'REGION');
  const departements = localites.filter((l) => l.type === 'DEPARTEMENT');
  const districts = sanitaire.filter((l) => l.type === 'DISTRICT');
  const aires = sanitaire.filter((l) => l.type === 'AIRE_DE_SANTE');

  const unites = [];
  const maintenant = new Date('2026-01-15T08:00:00Z');
  const ajouter = (u) => {
    unites.push({ ...u, modifieLe: maintenant });
    return u;
  };

  const idRegion = new Map();
  for (const r of regions) {
    idRegion.set(r.codeSource, ajouter({ Id: uid(), Name: r.nom, ShortName: r.nom, Parent: null, niveau: 'region', _region: r.nom }).Id);
  }
  // Départements : la MFL en place un par région ; on garde celui de nos fichiers.
  const idDepartement = new Map();
  for (const d of departements) {
    idDepartement.set(d.codeSource, ajouter({ Id: uid(), Name: d.nom, ShortName: d.nom, Parent: idRegion.get(d.parentCodeSource) ?? null, niveau: 'departement' }).Id);
  }
  // Districts : rattachés à leur département quand on le connaît, sinon au premier de la région.
  const premierDepartement = new Map();
  for (const d of departements) if (!premierDepartement.has(d.parentCodeSource)) premierDepartement.set(d.parentCodeSource, d.codeSource);
  const idDistrict = new Map();
  const districtsMfl = [];
  districts.forEach((d, i) => {
    const regionCode = d.parentCodeSource;
    const depCode = premierDepartement.get(regionCode);
    // Écart volontaire : quelques districts écrits « District de santé de … » côté MFL.
    const nom = i % 40 === 0 ? `District de santé de ${d.nom}` : d.nom;
    const u = ajouter({ Id: uid(), Name: nom, ShortName: nom, Parent: depCode ? idDepartement.get(depCode) : idRegion.get(regionCode), niveau: 'district', _regionCode: regionCode });
    idDistrict.set(d.codeSource, u.Id);
    districtsMfl.push({ code: d.codeSource, regionCode, idDepartement: depCode ? idDepartement.get(depCode) : null });
  });
  // Communes : une par district, rattachée au même département (la MFL place la commune entre district et aire).
  const idCommune = new Map();
  for (const d of districts) {
    const depCode = premierDepartement.get(d.parentCodeSource);
    const nom = `Commune de ${d.nom}`;
    const u = ajouter({ Id: uid(), Name: nom, ShortName: nom, Parent: idDistrict.get(d.codeSource), niveau: 'commune' });
    idCommune.set(d.codeSource, u.Id);
    void depCode;
  }

  const nomRegionDe = new Map(regions.map((r) => [r.codeSource, r.nom]));
  const libellesType = ['CentreSante', 'CentreSanteIntegre', 'CentreMedicalArrondissement', 'HopitalDeDistrict', 'Clinique', 'CabinetDeSoin'];
  const statuts = ['Publique', 'Publique', 'Publique', 'ParaPublique', 'PriveeConfessionnelle', 'PriveeLaique'];
  const fosas = [];
  aires.forEach((a, i) => {
    const districtCode = a.parentCodeSource;
    const regionCode = districts.find((d) => d.codeSource === districtCode)?.parentCodeSource ?? '';
    const prefixe = PREFIXE_REGION[nomRegionDe.get(regionCode)] ?? 'XX';
    // Une aire sur 25 n'est pas connue de nous sous ce nom : écart volontaire.
    const nomAire = i % 25 === 0 ? `${a.nom} II` : a.nom;
    const aire = ajouter({ Id: uid(), Name: nomAire, ShortName: nomAire, Parent: idCommune.get(districtCode) ?? idDistrict.get(districtCode), niveau: 'aire' });
    const nb = 1 + (i % 3 === 0 ? 1 : 0);
    for (let k = 0; k < nb; k++) {
      const n = i * 3 + k;
      const suspendue = n % 97 === 0;
      const valide = n % 53 === 0 ? 'NonValidee' : 'Validee';
      const code = `${prefixe}${String((i % 60) + 1).padStart(3, '0')}L${String(n % 999).padStart(3, '0')}`;
      const nom = `${['CSI', 'CMA', 'CS', 'Clinique', 'Centre de santé'][n % 5]} ${a.nom}${k ? ` ${k + 1}` : ''}`;
      const attrs = [
        [ID_ATTRIBUT.statut, statuts[n % statuts.length]],
        [ID_ATTRIBUT.categorie, ['A', 'B', 'C', 'D', 'E', 'F'][n % 6]],
        [ID_ATTRIBUT.tutelle, 'MINSANTE'],
        [ID_ATTRIBUT.type, libellesType[n % libellesType.length]],
        [ID_ATTRIBUT.fonctionnelle, n % 31 === 0 ? 'Non' : 'Oui'],
        [ID_ATTRIBUT.localisation, n % 2 ? 'Urbain' : 'Rural'],
        [ID_ATTRIBUT.legalite, n % 211 === 0 ? 'Illegale' : 'Legale'],
        [ID_ATTRIBUT.suspension, suspendue ? 'Suspended' : 'Active'],
        [ID_ATTRIBUT.validation, valide],
        [ID_ATTRIBUT.guid, guidStable(`fosa-${n}-${code}`)],
      ];
      const f = ajouter({
        Id: uid(), Name: nom, ShortName: nom, Code: code, OpeningDate: '1970-01-01T00:00:00.000',
        Description: '', Parent: aire.Id, niveau: 'fosa', _valide: valide,
        AttributeValues: attrs.map(([id, v]) => ({ Attribute: { Id: id }, Value: v })),
        // Coordonnées : 15 % à (0, 0) comme observé dans les captures du manuel, le reste dans le cadre du pays.
        _lat: n % 7 === 0 ? 0 : 2.5 + ((n * 37) % 1000) / 100,
        _lng: n % 7 === 0 ? 0 : 9.5 + ((n * 53) % 550) / 100,
      });
      fosas.push(f);
    }
  });
  return unites;
}

let unites = construire();

// ---------------------------------------------------------------- exports

function filtrer(url) {
  const q = url.searchParams;
  const patch = q.get('PatchDate') ? new Date(q.get('PatchDate')) : null;
  const statutValidation = q.get('StatutValidation');
  const ids = new Map(unites.map((u) => [u.Id, u]));
  const fosas = unites.filter((u) => u.niveau === 'fosa');
  let retenues = fosas;
  if (statutValidation) retenues = retenues.filter((f) => f._valide === statutValidation);
  if (patch) retenues = retenues.filter((f) => f.modifieLe >= patch);
  const libelle = q.get('Libelle')?.toLowerCase();
  if (libelle) retenues = retenues.filter((f) => f.Name.toLowerCase().includes(libelle));
  const idRegion = q.get('IdRegion');
  const dansRegion = (f) => {
    let u = f;
    while (u) {
      if (u.Id === idRegion) return true;
      u = ids.get(u.Parent);
    }
    return false;
  };
  if (idRegion) retenues = retenues.filter(dansRegion);
  return { retenues, ids, patch };
}

function exportDhis(url) {
  const { retenues, ids, patch } = filtrer(url);
  const sortie = new Map();
  for (const f of retenues) {
    sortie.set(f.Id, f);
    // Hypothèse : un export complet porte toute la hiérarchie jusqu'aux FOSA (le manuel le dit) ;
    // avec PatchDate, seules les unités modifiées sont renvoyées, sans leurs parents.
    if (!patch) {
      let p = ids.get(f.Parent);
      while (p) {
        sortie.set(p.Id, p);
        p = ids.get(p.Parent);
      }
    }
  }
  return {
    organisationUnits: [...sortie.values()].map((u) => {
      const base = { Id: u.Id, Name: u.Name, ShortName: u.ShortName };
      if (u.Code) base.Code = u.Code;
      if (u.OpeningDate) base.OpeningDate = u.OpeningDate;
      if (u.Description !== undefined) base.Description = u.Description;
      if (u.Parent) base.Parent = { Id: u.Parent };
      if (u.AttributeValues) base.AttributeValues = u.AttributeValues;
      return base;
    }),
  };
}

function exportFhir(url) {
  const { retenues, ids } = filtrer(url);
  return {
    resourceType: 'Bundle',
    type: 'collection',
    entry: retenues.map((f) => {
      const aire = ids.get(f.Parent);
      return {
        resource: {
          resourceType: 'Organization',
          id: guidStable(`fhir-${f.Code}`),
          identifier: [{ value: f.Code }],
          active: true,
          name: f.Name,
          address: [
            {
              extension: [
                { url: 'latitude', valueDecimal: f._lat },
                { url: 'longitude', valueDecimal: f._lng },
              ],
              text: aire?.Name ?? '',
              country: 'CM',
            },
          ],
        },
      };
    }),
  };
}

function muter() {
  const maintenant = new Date();
  const fosas = unites.filter((u) => u.niveau === 'fosa' && u._valide === 'Validee');
  const [a, b] = [fosas[1], fosas[2]];
  a.Name = `${a.Name} (rénové)`;
  a.ShortName = a.Name;
  a.modifieLe = maintenant;
  b.AttributeValues = b.AttributeValues.map((v) =>
    v.Attribute.Id === ID_ATTRIBUT.suspension ? { ...v, Value: 'Suspended' } : v,
  );
  b.modifieLe = maintenant;
  const modele = fosas[3];
  const nouvelle = {
    ...modele,
    Id: uid(),
    Name: 'CSI NOUVEAU SIMULE',
    ShortName: 'CSI NOUVEAU SIMULE',
    Code: 'CE999L999',
    modifieLe: maintenant,
    AttributeValues: modele.AttributeValues.map((v) =>
      v.Attribute.Id === ID_ATTRIBUT.guid ? { ...v, Value: randomUUID() } : v,
    ),
  };
  unites.push(nouvelle);
  return { renomme: a.Code, suspendue: b.Code, creee: nouvelle.Code };
}

// ---------------------------------------------------------------- serveur

const jetons = new Map(); // jeton -> expiration
const basicValide = (req) => {
  const [type, valeur] = (req.headers.authorization ?? '').split(' ');
  if (type !== 'Basic' || !valeur) return false;
  const [u, ...p] = Buffer.from(valeur, 'base64').toString().split(':');
  return u === OPENHIM.user && p.join(':') === OPENHIM.password;
};

function repondre(res, statut, corps) {
  res.writeHead(statut, { 'Content-Type': 'application/json' });
  res.end(corps === undefined ? '' : JSON.stringify(corps));
}

async function corps(req) {
  const morceaux = [];
  for await (const m of req) morceaux.push(m);
  try {
    return JSON.parse(Buffer.concat(morceaux).toString() || '{}');
  } catch {
    return null;
  }
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const journal = `${req.method} ${url.pathname}${url.search}`;
  try {
    if (url.pathname === '/_sim/muter' && req.method === 'POST') {
      return repondre(res, 200, muter());
    }
    if (url.pathname === '/_sim/reset' && req.method === 'POST') {
      unites = construire();
      jetons.clear();
      return repondre(res, 200, { ok: true });
    }

    if (url.pathname === '/login' && req.method === 'POST') {
      if (LATENCE_LOGIN_MS) await new Promise((r) => setTimeout(r, LATENCE_LOGIN_MS));
      if (!basicValide(req)) return repondre(res, 401, { message: 'OpenHIM : identifiants invalides' });
      const c = await corps(req);
      if (!c || c.Username !== MFL.user || c.Password !== MFL.password) {
        return repondre(res, 400, { message: 'MFL : identifiants invalides' });
      }
      const jeton = randomUUID();
      jetons.set(jeton, Date.now() + DUREE_JETON_MS);
      return repondre(res, 200, {
        id: randomUUID(),
        username: MFL.user,
        nom: 'Compte',
        prenoms: 'Simulé',
        email: 'simule@example.org',
        token: jeton,
        tenants: [{ id: randomUUID(), code: 'CENTRAL', nom: 'Niveau Central', readOnlyValue: true }],
        urls: ['/fosas/exporter/fhir', '/fosas/exporter/dhis'],
        roles: [{ name: 'INTEROPERABILITE' }],
      });
    }

    if (url.pathname === '/fosas/exporter/dhis' || url.pathname === '/fosas/exporter/fhir') {
      if (!basicValide(req)) return repondre(res, 401, { message: 'OpenHIM : identifiants invalides' });
      const expire = jetons.get(req.headers.authorization2);
      if (!expire || expire < Date.now()) return repondre(res, 401, { message: 'Jeton MFL absent ou expiré' });
      const sortie = url.pathname.endsWith('dhis') ? exportDhis(url) : exportFhir(url);
      console.log(`${journal} → ${url.pathname.endsWith('dhis') ? sortie.organisationUnits.length : sortie.entry.length} éléments`);
      return repondre(res, 200, sortie);
    }
    repondre(res, 404, { message: 'Route inconnue' });
  } catch (e) {
    console.error(journal, e);
    repondre(res, 500, { message: 'Erreur du simulateur' });
  }
}).listen(PORT, () => {
  const fosas = unites.filter((u) => u.niveau === 'fosa').length;
  console.log(`Simulateur MFL sur http://localhost:${PORT} : ${unites.length} unités dont ${fosas} FOSA`);
  console.log(`OpenHIM : ${OPENHIM.user} / MFL : ${MFL.user} (mots de passe : voir SIM_* ou le début du fichier)`);
});
