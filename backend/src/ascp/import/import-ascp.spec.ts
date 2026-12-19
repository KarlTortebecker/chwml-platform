import * as ExcelJS from 'exceljs';
import { TypeLocalite } from '../../geographie/entities/localite.entity';
import { TypeCategorieAscp } from '../entities/categorie-ascp.entity';
import { Sexe, StatutASC } from '../entities/ascp.entity';
import {
  analyserLigne,
  cleIdentite,
  lireDate,
  CATEGORIES,
  normaliser,
  reconnaitreColonnes,
} from './import-ascp.format';
import { modificationsPour } from './import-ascp.diff';
import { IndexGeo, Noeud } from './import-ascp.geo';
import { choix, lireMontant, organisation } from './import-ascp.sections';
import { CatalogueSections, sectionsPourDto } from './import-ascp.catalogue';
import {
  FichierIllisible,
  analyserFichier,
  decoderTexte,
  detecterSeparateur,
  gabaritCsv,
} from './import-ascp.lecture';

describe('colonnes', () => {
  it('reconnaît les intitulés sans tenir compte de la casse, des accents ni de la ponctuation', () => {
    const { parIndice, reconnues, ignorees } = reconnaitreColonnes([
      'Nom',
      'PRÉNOM',
      'Date de naissance',
      'Aire de santé',
      'N° CNI',
      'Colonne inconnue',
    ]);
    expect(parIndice.get(0)).toBe('nomComplet');
    expect(parIndice.get(1)).toBe('prenom');
    expect(parIndice.get(2)).toBe('dateNaissance');
    expect(parIndice.get(3)).toBe('aireSante');
    expect(reconnues).toContain('numeroCNI');
    expect(ignorees).toEqual(['Colonne inconnue']);
  });

  it('retient la première de deux colonnes qui désignent la même donnée', () => {
    const { parIndice, ignorees } = reconnaitreColonnes(['Nom', 'Noms']);
    expect(parIndice.size).toBe(1);
    expect(ignorees).toEqual(['Noms']);
  });

  it('normalise accents et tirets', () => {
    expect(normaliser('Extrême-Nord')).toBe('extreme nord');
  });
});

describe('dates', () => {
  it.each([
    ['14/03/1985', '1985-03-14'],
    ['14-03-1985', '1985-03-14'],
    ['14.03.1985', '1985-03-14'],
    ['1985-03-14', '1985-03-14'],
    ['1985-03-14T00:00:00.000Z', '1985-03-14'],
  ])('lit %s', (entree, attendu) => {
    expect(lireDate(entree)).toBe(attendu);
  });

  it('lit une date Excel', () => {
    expect(lireDate(new Date(Date.UTC(1990, 0, 5)))).toBe('1990-01-05');
  });

  it('refuse un jour impossible et distingue vide de illisible', () => {
    expect(lireDate('31/02/1990')).toBeNull();
    expect(lireDate('hier')).toBeNull();
    expect(lireDate('')).toBeUndefined();
    expect(lireDate(null)).toBeUndefined();
  });
});

describe('analyse d’une ligne', () => {
  it('convertit les valeurs d’une ligne correcte', () => {
    const l = analyserLigne(2, {
      referenceExterne: ' M-001 ',
      nomComplet: 'MBARGA',
      prenom: 'Jeanne',
      sexe: 'F',
      dateNaissance: '14/03/1985',
      statutFonctionnel: 'Actif',
      email: 'Jeanne@Example.org',
      nombreEnfants: '3',
      categorie: 'ASCp; ACCRA',
      anneeDebut: '2019',
      region: 'Centre',
    });
    expect(l.erreurs).toEqual([]);
    expect(l.fiche.referenceExterne).toBe('M-001');
    expect(l.fiche.champs).toMatchObject({
      nomComplet: 'MBARGA',
      sexe: Sexe.FEMININ,
      dateNaissance: '1985-03-14',
      statutFonctionnel: StatutASC.ACTIF,
      email: 'jeanne@example.org',
      nombreEnfants: 3,
    });
    expect(l.fiche.categories).toEqual([
      { type: TypeCategorieAscp.ASCP, anneeDebut: '2019-01-01' },
      { type: TypeCategorieAscp.ACCRA, anneeDebut: '2019-01-01' },
    ]);
    expect(l.fiche.geo.region).toBe('Centre');
  });

  it('rapporte chaque problème au lieu de s’arrêter au premier', () => {
    const l = analyserLigne(7, {
      sexe: 'X',
      dateNaissance: '32/13/2000',
      email: 'pas-un-courriel',
      categorie: 'Inconnue',
    });
    expect(l.erreurs).toEqual(
      expect.arrayContaining([
        'Nom absent',
        expect.stringContaining('Sexe non reconnu'),
        expect.stringContaining('Date de naissance illisible'),
      ]),
    );
    // Champs secondaires : écartés avec un avertissement, sans rejeter l'agent.
    expect(l.avertissements).toEqual(
      expect.arrayContaining([
        expect.stringContaining('Courriel ignoré'),
        expect.stringContaining('enregistrée comme « Autre »'),
      ]),
    );
    // L'intitulé hors liste est gardé comme précision de « Autre ».
    expect(l.fiche.categories).toEqual([
      { type: TypeCategorieAscp.AUTRE, precisionAutre: 'Inconnue' },
    ]);
  });

  it('écarte les CNI de remplissage sans rejeter l’agent', () => {
    for (const cni of ['Kit 248', 'kit339', '000000000', 'NEANT']) {
      const l = analyserLigne(2, { nomComplet: 'A', numeroCNI: cni });
      expect(l.erreurs).toEqual([]);
      expect(l.fiche.champs.numeroCNI).toBeUndefined();
    }
    const l = analyserLigne(2, { nomComplet: 'A', numeroCNI: '102028828' });
    expect(l.fiche.champs.numeroCNI).toBe('102028828');
  });

  it('reprend la catégorie que « Autre » précise sans ambiguïté', () => {
    for (const precision of [
      'Distributeur communautaire',
      'distributeur communautaire',
      'Distributeurs  communautaires',
    ]) {
      const l = analyserLigne(2, {
        nomComplet: 'A',
        categorie: 'AUTRE',
        autreCategorie: precision,
      });
      expect(l.fiche.categories).toEqual([
        { type: TypeCategorieAscp.DISTRIBUTEUR_COMMUNAUTAIRE },
      ]);
    }
    expect(
      analyserLigne(2, {
        nomComplet: 'A',
        categorie: 'AUTRE',
        autreCategorie: 'Papa champion',
      }).fiche.categories,
    ).toEqual([{ type: TypeCategorieAscp.PAPA_CHAMPION }]);
  });

  it('garde « Autre » et sa précision quand elle est ambiguë ou inconnue', () => {
    // « ASC » peut vouloir dire ASCp ou relais : la DOSTS tranchera, la précision est conservée.
    const l = analyserLigne(2, {
      nomComplet: 'A',
      categorie: 'AUTRE',
      autreCategorie: 'ASC',
    });
    expect(l.fiche.categories).toEqual([
      { type: TypeCategorieAscp.AUTRE, precisionAutre: 'ASC' },
    ]);
    expect(l.erreurs).toEqual([]);
  });

  it('une précision ne touche pas les autres catégories de la cellule', () => {
    const l = analyserLigne(2, {
      nomComplet: 'A',
      categorie: 'RELAIS_COMMUNAUTAIRE AUTRE',
      autreCategorie: 'Mobilisateur',
    });
    expect(l.fiche.categories).toEqual([
      { type: TypeCategorieAscp.RELAIS_COMMUNAUTAIRE },
      { type: TypeCategorieAscp.AUTRE, precisionAutre: 'Mobilisateur' },
    ]);
  });

  it('ne dédouble pas une catégorie répétée', () => {
    const l = analyserLigne(2, { nomComplet: 'A', categorie: 'ASCP, ascp' });
    expect(l.fiche.categories).toHaveLength(1);
  });

  it('ne garde pas une date de délivrance sans CNI', () => {
    for (const numeroCNI of [undefined, 'Kit 248', '000000000']) {
      const l = analyserLigne(2, {
        nomComplet: 'A',
        numeroCNI,
        dateDelivranceCNI: '12/03/2023',
      });
      expect(l.erreurs).toEqual([]);
      expect(l.fiche.champs.dateDelivranceCNI).toBeUndefined();
    }
    const l = analyserLigne(2, {
      nomComplet: 'A',
      numeroCNI: '102028828',
      dateDelivranceCNI: '12/03/2023',
    });
    expect(l.fiche.champs.dateDelivranceCNI).toBe('2023-03-12');
  });

  it('avertit d’un téléphone peu plausible sans rejeter la ligne', () => {
    const l = analyserLigne(2, { nomComplet: 'A', telephone: '123' });
    expect(l.erreurs).toEqual([]);
    expect(l.avertissements).toHaveLength(1);
  });
});

describe('lecture de fichiers', () => {
  it('détecte le séparateur', () => {
    expect(detecterSeparateur('nom;prenom;sexe\n')).toBe(';');
    expect(detecterSeparateur('nom,prenom,sexe\n')).toBe(',');
    expect(detecterSeparateur('nom\tprenom\tsexe\n')).toBe('\t');
  });

  it('retombe sur Windows-1252 quand le fichier n’est pas de l’UTF-8', () => {
    // « Éléonore » encodé en Windows-1252 : octets invalides en UTF-8.
    const tampon = Buffer.from([
      0xc9, 0x6c, 0xe9, 0x6f, 0x6e, 0x6f, 0x72, 0x65,
    ]);
    expect(decoderTexte(tampon)).toBe('Éléonore');
    expect(decoderTexte(Buffer.from('Éléonore', 'utf8'))).toBe('Éléonore');
  });

  it('lit un CSV, numérote les lignes comme dans le fichier et saute les lignes vides', async () => {
    const csv = 'Nom;Prénom;Région\nMBARGA;Jeanne;Centre\n;;\nNKOA;Paul;Sud\n';
    const { lignes, colonnes } = await analyserFichier(
      Buffer.from(csv),
      'agents.csv',
    );
    expect(colonnes.reconnues).toEqual(['nomComplet', 'prenom', 'region']);
    expect(lignes.map((l) => l.numero)).toEqual([2, 4]);
    expect(lignes[1].fiche.champs.nomComplet).toBe('NKOA');
  });

  it('lit un classeur Excel, dates comprises', async () => {
    const classeur = new ExcelJS.Workbook();
    const feuille = classeur.addWorksheet('Agents');
    feuille.addRow(['Nom', 'Date de naissance', 'Sexe', 'Région']);
    feuille.addRow(['MBARGA', new Date(Date.UTC(1985, 2, 14)), 'F', 'Centre']);
    const tampon = Buffer.from(await classeur.xlsx.writeBuffer());
    const { lignes } = await analyserFichier(tampon, 'agents.xlsx');
    expect(lignes).toHaveLength(1);
    expect(lignes[0].erreurs).toEqual([]);
    expect(lignes[0].fiche.champs.dateNaissance).toBe('1985-03-14');
    expect(lignes[0].fiche.champs.sexe).toBe(Sexe.FEMININ);
  });

  it('refuse un fichier sans colonne « nom » en le disant', async () => {
    await expect(
      analyserFichier(Buffer.from('Prénom;Sexe\nJeanne;F\n'), 'x.csv'),
    ).rejects.toThrow(FichierIllisible);
  });

  it('refuse un format inconnu', async () => {
    await expect(analyserFichier(Buffer.from('x'), 'x.pdf')).rejects.toThrow(
      'Format non supporté',
    );
  });

  it('le gabarit se relit sans erreur', async () => {
    const { lignes } = await analyserFichier(
      Buffer.from(gabaritCsv()),
      'modele.csv',
    );
    expect(lignes).toHaveLength(1);
    expect(lignes[0].erreurs).toEqual([]);
  });
});

describe('rapprochement géographique', () => {
  const n = (
    id: string,
    nom: string,
    type: TypeLocalite,
    parentId: string | null,
  ): Noeud => ({ id, nom, type, parentId });
  const index = new IndexGeo([
    n('r1', 'Centre', TypeLocalite.REGION, null),
    n('r2', 'Sud-Ouest', TypeLocalite.REGION, null),
    n('d1', 'Akonolinga', TypeLocalite.DISTRICT, 'r1'),
    n('d2', 'Bamusso', TypeLocalite.DISTRICT, 'r2'),
    n('a1', 'Abem', TypeLocalite.AIRE_DE_SANTE, 'd1'),
    n('a2', 'Bamusso', TypeLocalite.AIRE_DE_SANTE, 'd2'),
    n('a3', 'Doublon', TypeLocalite.AIRE_DE_SANTE, 'd1'),
    n('a4', 'Doublon', TypeLocalite.AIRE_DE_SANTE, 'd2'),
    n('p1', 'Nyong-et-Mfoumou', TypeLocalite.DEPARTEMENT, 'r1'),
    n('c1', 'Akonolinga', TypeLocalite.ARRONDISSEMENT, 'p1'),
  ]);

  it('reconnaît les noms malgré accents, tirets et appellations anglaises', () => {
    expect(index.resoudre({ region: 'south west' }).adresse.region).toBe(
      'Sud-Ouest',
    );
    expect(
      index.resoudre({ region: 'CENTRE', departement: 'Nyong et Mfoumou' })
        .adresse.departement,
    ).toBe('Nyong-et-Mfoumou');
  });

  it('exige une région reconnue', () => {
    expect(index.resoudre({}).erreurs).toEqual(['Région absente']);
    expect(index.resoudre({ region: 'Atlantide' }).erreurs[0]).toContain(
      'Région non reconnue',
    );
  });

  it('déduit district et région d’une aire de santé', () => {
    const r = index.resoudre({ aireSante: 'Abem' });
    expect(r.erreurs).toEqual([]);
    expect(r.adresse).toMatchObject({
      region: 'Centre',
      district: 'Akonolinga',
      aireSante: 'Abem',
    });
  });

  it('départage une aire homonyme par son district, et signale l’ambiguïté sinon', () => {
    const levee = index.resoudre({ district: 'Bamusso', aireSante: 'Doublon' });
    expect(levee.adresse.aireSante).toBe('Doublon');
    expect(levee.avertissements).toEqual([]);
    const ambigue = index.resoudre({ region: 'Centre', aireSante: 'Doublon' });
    expect(ambigue.erreurs).toEqual([]);
    expect(ambigue.avertissements).toEqual([]); // une seule dans la région Centre
    const deuxRegions = index.resoudre({ aireSante: 'Doublon' });
    expect(deuxRegions.avertissements[0]).toContain('ambiguë');
  });

  it('reprend la commune de l’aire quand le fichier n’en porte pas, et déplace une aire changée de district', () => {
    const idx = new IndexGeo([
      n('r1', 'Adamaoua', TypeLocalite.REGION, null),
      n('d1', 'Meiganga', TypeLocalite.DISTRICT, 'r1'),
      n('d2', 'Djohong', TypeLocalite.DISTRICT, 'r1'),
      {
        ...n('a1', 'Ngam', TypeLocalite.AIRE_DE_SANTE, 'd1'),
        commune: 'Meiganga',
      },
    ]);
    // Le fichier suit l'ancien découpage (Ngam à Djohong) : l'aire du référentiel est à Meiganga.
    const r = idx.resoudre({
      region: 'Adamaoua',
      district: 'Djohong',
      aireSante: 'Ngam',
    });
    expect(r.erreurs).toEqual([]);
    expect(r.adresse).toMatchObject({
      district: 'Meiganga',
      aireSante: 'Ngam',
      commune: 'Meiganga',
    });
    expect(r.avertissements[0]).toContain('rattachée au district Meiganga');
    // La commune du fichier l'emporte sur celle de l'aire.
    const avecCommune = idx.resoudre({
      district: 'Meiganga',
      aireSante: 'Ngam',
      commune: 'Autre',
    });
    expect(avecCommune.adresse.commune).toBe('Autre');
  });

  it('lit une aire écrite autrement dans la base de la DOSTS grâce aux alias connus', () => {
    const idx = new IndexGeo([
      n('r1', 'Littoral', TypeLocalite.REGION, null),
      n('d1', 'Yoko', TypeLocalite.DISTRICT, 'r1'),
      n('a1', 'Djole', TypeLocalite.AIRE_DE_SANTE, 'd1'),
    ]);
    const r = idx.resoudre({
      region: 'Littoral',
      district: 'District Yoko',
      aireSante: 'Ndjole 2',
    });
    expect(r.adresse).toMatchObject({ district: 'Yoko', aireSante: 'Djole' });
    expect(r.avertissements[0]).toContain('lue comme « Djole »');
  });

  it('garde un lieu inconnu en clair avec un avertissement, sans rejeter', () => {
    const r = index.resoudre({ region: 'Centre', aireSante: 'Introuvable' });
    expect(r.erreurs).toEqual([]);
    expect(r.adresse.aireSante).toBe('Introuvable');
    expect(r.avertissements[0]).toContain('non reconnue');
  });

  it('refuse un district d’une autre région comme non reconnu', () => {
    const r = index.resoudre({ region: 'Centre', district: 'Bamusso' });
    expect(r.avertissements[0]).toContain('District non reconnu');
  });

  it('lit les noms de l’outil de collecte : préfixes, parenthèses, chiffres romains', () => {
    const idx = new IndexGeo([
      n('r', 'Nord', TypeLocalite.REGION, null),
      n('g1', 'Garoua 1', TypeLocalite.DISTRICT, 'r'),
      n('a', 'Mokolo 1', TypeLocalite.AIRE_DE_SANTE, 'g1'),
      n('c', 'Centre', TypeLocalite.REGION, null),
      n('s', 'Saa', TypeLocalite.DISTRICT, 'c'),
    ]);
    const r = idx.resoudre({
      district: 'District Garoua I',
      aireSante: 'AS Mokolo 1 (Mokolo)',
    });
    expect(r.avertissements).toEqual([]);
    expect(r.adresse).toMatchObject({
      region: 'Nord',
      district: 'Garoua 1',
      aireSante: 'Mokolo 1',
    });
    expect(idx.resoudre({ district: "District Sa'a" }).adresse.district).toBe(
      'Saa',
    );
  });

  it('rapproche une aire mal orthographiée, jamais deux numéros différents', () => {
    const idx = new IndexGeo([
      n('r', 'Est', TypeLocalite.REGION, null),
      n('d', 'Garoua Boulaï', TypeLocalite.DISTRICT, 'r'),
      n('a1', 'Gado Badjere', TypeLocalite.AIRE_DE_SANTE, 'd'),
      n('a2', 'Pagui', TypeLocalite.AIRE_DE_SANTE, 'd'),
    ]);
    const lue = idx.resoudre({
      district: 'District Garoua Boulaï',
      aireSante: 'AS Gado Badzere',
    });
    expect(lue.adresse.aireSante).toBe('Gado Badjere');
    expect(lue.avertissements[0]).toContain('lue comme');
    const autre = idx.resoudre({
      district: 'District Garoua Boulaï',
      aireSante: 'AS Pagui 2',
    });
    expect(autre.adresse.aireSante).toBe('AS Pagui 2');
    expect(autre.avertissements[0]).toContain('non reconnue');
  });

  it('lit « Region X » saisi dans la colonne du district comme la région', () => {
    const r = index.resoudre({ district: 'Region Centre' });
    expect(r.erreurs).toEqual([]);
    expect(r.adresse.region).toBe('Centre');
  });

  it('explique une région impossible à déduire', () => {
    const r = index.resoudre({ district: 'Inconnu', aireSante: 'Nulle part' });
    expect(r.erreurs[0]).toContain('ne figurent au référentiel');
  });
});

describe('département et arrondissement de la base de la DOSTS (v3)', () => {
  const n = (
    id: string,
    nom: string,
    type: TypeLocalite,
    parentId: string | null,
  ): Noeud => ({ id, nom, type, parentId });
  const index = new IndexGeo([
    n('r1', 'Centre', TypeLocalite.REGION, null),
    n('r2', 'Adamaoua', TypeLocalite.REGION, null),
    n('r3', 'Est', TypeLocalite.REGION, null),
    n('r4', 'Nord', TypeLocalite.REGION, null),
    n('dp1', 'Mfoundi', TypeLocalite.DEPARTEMENT, 'r1'),
    n('dp2', 'Lekié', TypeLocalite.DEPARTEMENT, 'r1'),
    n('dp3', 'Vina', TypeLocalite.DEPARTEMENT, 'r2'),
    n('dp4', 'Kadey', TypeLocalite.DEPARTEMENT, 'r3'),
    n('dp5', 'Nyong-et-So’o', TypeLocalite.DEPARTEMENT, 'r1'),
    n('ar1', 'Yaoundé 1', TypeLocalite.ARRONDISSEMENT, 'dp1'),
    n('ar7', 'Yaoundé 7', TypeLocalite.ARRONDISSEMENT, 'dp1'),
    n('ar2', 'Monatélé', TypeLocalite.ARRONDISSEMENT, 'dp2'),
    n('ar3', 'Batouri', TypeLocalite.ARRONDISSEMENT, 'dp4'),
    n('di1', 'Yaoundé 1', TypeLocalite.DISTRICT, 'r1'),
    n('di2', 'Garoua', TypeLocalite.DISTRICT, 'r4'),
  ]);

  it('corrige le département d’après l’arrondissement, plus précis', () => {
    const r = index.resoudre({
      region: 'Centre',
      departement: 'Lekie',
      arrondissement: 'Yaoundé I',
    });
    expect(r.adresse.departement).toBe('Mfoundi');
    expect(r.adresse.arrondissement).toBe('Yaoundé 1');
    expect(r.avertissements.join(' ')).toContain('remplacé par « Mfoundi »');
  });

  it('lit « Yaoundé VII » comme « Yaoundé 7 »', () => {
    const r = index.resoudre({
      region: 'Centre',
      departement: 'Mfoundi',
      arrondissement: 'Yaoundé VII',
    });
    expect(r.adresse.arrondissement).toBe('Yaoundé 7');
    expect(r.avertissements).toEqual([]);
  });

  it('reconnaît les départements écrits autrement', () => {
    expect(
      index.resoudre({ region: 'Est', departement: 'Kadei' }).adresse
        .departement,
    ).toBe('Kadey');
    expect(
      index.resoudre({ region: 'Centre', departement: 'Nyong-et-So' }).adresse
        .departement,
    ).toBe('Nyong-et-So’o');
  });

  it('ne garde pas un département qui appartient à une autre région', () => {
    const r = index.resoudre({ region: 'Nord', departement: 'Vina' });
    expect(r.adresse.departement).toBeUndefined();
    expect(r.avertissements.join(' ')).toContain('absent de la région Nord');
  });

  it('garde en clair un département ou un arrondissement inconnu partout', () => {
    const r = index.resoudre({
      region: 'Centre',
      departement: 'Pays imaginaire',
      arrondissement: 'Lieu inventé',
    });
    expect(r.adresse.departement).toBe('Pays imaginaire');
    expect(r.adresse.arrondissement).toBe('Lieu inventé');
    expect(r.erreurs).toEqual([]);
  });
});

describe('export de l’outil de collecte (base de la DOSTS)', () => {
  const entetes = [
    'Org unit',
    'LOCALITE',
    'AIRE DE SANTE',
    'DISTRICT DE SANTE',
    'cni',
    'nom_complet',
    'prenom_complet',
    'date_naissance',
    'SEXE',
    'REGION_DE_NAISSANCE',
    'STATUT_MATRIMONIAL',
    'NOMBRE_DENFANTS',
    'CATEGORIE_DASC',
    'NOMBRE_DANNEES_DANCIENNETE_DANS_CHACUNE_DES_CATEGORIES',
    'QUARTIER_DU_DOMICILE',
    'NIVEAU_SCOLAIRE',
    'COORDONEES_GPS_DU_LIEU_DE_TRAVAIL_PRINCIPAL',
    'COMPETANCES_LINGUSTIQUE',
    'ANNEE_DENROLEMENT',
    'MODULES_RECUS_EN_FORMATION_INITIALE_OU_EN_RECYCLAGE_avant_2020',
    'MODULES_RECUS_EN_RECYCLAGE_2024_2025',
    'EQUIPEMENTS',
    'ACTIVITES_CURATIVES_MENEES',
    'STATUT_FONCTIONEL_DE_LASC',
    'FREQUENCE_DE_SUPERVISION',
    'PROFIL_DU_SUPERVISEUR_DE_LA_DERNIERE_SUPERVISION',
    'MOTIVATION_FINANCIERE',
    'SI_OUI_ORGANISATION_CONTRACTUELLE',
    'DIFFICULTES_PARTICULIERES_RENCONTREES_DANS_LEXERCICE',
    'AUTRE_DIFFICULTE',
    'instanceID',
  ];

  it('reconnaît les colonnes, le quartier du domicile passant avant la localité', () => {
    const { reconnues, parIndice } = reconnaitreColonnes(entetes);
    expect(reconnues).toEqual(
      expect.arrayContaining([
        'referenceExterne',
        'prenom',
        'categorie',
        'statutFonctionnel',
        'nombreEnfants',
        'anciennete',
        'formationAvant2020',
        'recyclage2024',
        'equipements',
        'activitesCuratives',
      ]),
    );
    expect(parIndice.get(entetes.indexOf('QUARTIER_DU_DOMICILE'))).toBe(
      'quartier',
    );
    expect(parIndice.has(entetes.indexOf('LOCALITE'))).toBe(false);
  });

  it('convertit une ligne : valeurs codées, choix multiples, sections', () => {
    const l = analyserLigne(2, {
      referenceExterne: 'uuid:0eef7c61',
      nomComplet: 'DJOUMAI',
      prenom: 'Marie',
      regionNaissance: 'extreme_nord',
      statutMatrimonial: 'Veuf_ve',
      statutFonctionnel: 'Non_actif',
      categorie: 'ASCp RELAIS_COMMUNAUTAIRE',
      anciennete: '4',
      niveauScolaire: 'Baccalauréat',
      gpsTravail: '10.4092705 14.4340361 402.08 2.45',
      competencesLinguistiques: 'Lire_le_francais Parler_langlais',
      anneeEnrolement: '2022',
      formationAvant2020: 'Wash Diarrhee',
      recyclage2024: 'Wash',
      equipements: 'Bic_bleus Thermometre aucun',
      activitesCuratives:
        'Prise_en_charge_\ncommunautaire_du_\npaludisme__ Nutrition',
      frequenceSupervision: 'Trimestriel Semestriel',
      profilSuperviseur: 'Aire_de_sante OSCD',
      motivationFinanciere: 'yes',
      organisationContractuelle: 'PLAN CAMEROUN',
      difficultes: 'Rupture_des_stocks Autres_a_preciser',
      autreDifficulte: 'Pluies',
    });
    expect(l.erreurs).toEqual([]);
    expect(l.fiche.champs).toMatchObject({
      regionNaissance: 'Extrême-Nord',
      statutMatrimonial: 'VEUF',
      statutFonctionnel: StatutASC.INACTIF,
    });
    const annee = `${new Date().getUTCFullYear() - 4}-01-01`;
    expect(l.fiche.categories).toEqual([
      { type: TypeCategorieAscp.ASCP, anneeDebut: annee },
      { type: TypeCategorieAscp.RELAIS_COMMUNAUTAIRE, anneeDebut: annee },
    ]);
    const s = l.fiche.sections;
    expect(s?.backgroundProfessionnel).toMatchObject({
      niveauScolaire: 'BACCALAUREAT',
      geolocalisationTravail: { lat: 10.4092705, lng: 14.4340361 },
      competencesLinguistiques: ['Lire le français', "Parler l'anglais"],
    });
    expect(s?.anneeEnrolement).toBe(2022);
    expect(s?.modules).toEqual([
      { code: 'Wash Diarrhee', annee: null },
      { code: 'Wash', annee: 2025 },
    ]);
    expect(s?.ressources).toEqual(['Bic_bleus Thermometre aucun']);
    expect(s?.activites).toEqual([
      {
        type: 'CURATIVE',
        libelle: 'Prise en charge communautaire du paludisme',
      },
      { type: 'CURATIVE', libelle: 'Nutrition' },
    ]);
    expect(s?.supervision).toMatchObject({
      frequence: 'Trimestrielle',
      profilSuperviseur: 'Aire de santé, OSCD',
    });
    expect(s?.contrat).toMatchObject({
      motivationFinanciere: true,
      organisationContractuelle: 'Plan International Cameroon',
    });
    expect(s?.difficultes).toEqual([
      { type: 'Rupture des stocks' },
      { type: 'Autres (à préciser)', descriptif: 'Pluies' },
    ]);
  });

  it('rapproche modules et ressources du catalogue, pluriels et coquilles compris', () => {
    const catalogue = new CatalogueSections(
      [
        { id: 'm1', libelle: 'Wash' },
        { id: 'm2', libelle: 'Prévention de la Covid-19' },
      ],
      [
        { id: 'r1', nom: 'Bics bleus' },
        { id: 'r2', nom: 'Taille-crayon' },
      ],
    );
    const avertissements: string[] = [];
    const { dto, empreinte } = sectionsPourDto(
      {
        // Avant 2020 puis recyclé en 2024-2025 : la période la plus récente.
        modules: [
          { code: 'Wash Prevention_de_la_covid_18 Inconnu', annee: null },
          { code: 'Wash', annee: 2025 },
        ],
        // « Bics bleus » saisi à la main reste entier ; les codes de l'outil de collecte sont éclatés.
        ressources: ['Bics bleus', 'Bic_bleus Taille_crayons Velo aucun'],
      },
      catalogue,
      avertissements,
    );
    expect(dto.parcoursFormation?.validations).toEqual([
      { moduleFormationId: 'm1', anneeValidation: 2025 },
      { moduleFormationId: 'm2' },
    ]);
    expect(dto.dotations).toEqual([
      { ressourceId: 'r1' },
      { ressourceId: 'r2' },
    ]);
    expect(avertissements).toHaveLength(2);
    expect(empreinte).toHaveLength(64);
    // Même contenu → même empreinte : un rejeu ne réécrit rien ; un module de plus la change.
    const wash = { modules: [{ code: 'Wash', annee: 2025 }] };
    expect(sectionsPourDto(wash, catalogue, []).empreinte).toBe(
      sectionsPourDto(wash, catalogue, []).empreinte,
    );
    expect(sectionsPourDto(wash, catalogue, []).empreinte).not.toBe(empreinte);
  });

  it('range une organisation écrite librement dans la liste de la DOSTS', () => {
    expect(organisation('JH PIEGO').organisationContractuelle).toBe('Jhpiego');
    expect(organisation('Plan international').organisationContractuelle).toBe(
      'Plan International Cameroon',
    );
    expect(organisation('GIC MASSA')).toEqual({
      organisationContractuelle: 'Autres',
      organisationAutrePrecision: 'GIC MASSA',
    });
  });

  it('lit les choix multiples d’une saisie manuelle et écarte « aucun »', () => {
    expect(choix('Wash; Nutrition ;aucun')).toEqual(['Wash', 'Nutrition']);
    expect(choix('ASAQ/AL TDR_Palu', () => undefined)).toEqual([
      'ASAQ/AL',
      'TDR_Palu',
    ]);
    expect(
      choix('Bics bleus', (c) => (c === 'Bics bleus' ? c : undefined)),
    ).toEqual(['Bics bleus']);
  });
});

describe('écarts avec une fiche existante', () => {
  const existante = {
    nomComplet: 'MBARGA',
    telephone: '677000001',
    dateNaissance: '1985-03-14',
    nombreEnfants: null,
    referenceExterne: 'M-1',
    adresse: { region: 'Centre', district: 'Akonolinga', aireSante: 'Abem' },
    categories: [{ type: 'ASCP', anneeDebut: '2019-01-01' }],
  } as unknown as Parameters<typeof modificationsPour>[0];

  it('ne renvoie rien quand le fichier redit ce que la fiche contient déjà', () => {
    expect(
      modificationsPour(
        existante,
        { nomComplet: 'MBARGA', dateNaissance: '1985-03-14' },
        { region: 'Centre', aireSante: 'Abem' },
        [{ type: TypeCategorieAscp.ASCP, anneeDebut: '2019-01-01' }],
        'M-1',
      ),
    ).toBeNull();
  });

  it('ne renvoie que ce qui change', () => {
    const diff = modificationsPour(
      existante,
      { nomComplet: 'MBARGA', telephone: '699999999', nombreEnfants: 2 },
      { region: 'Centre', aireSante: 'Mbethen' },
      [{ type: TypeCategorieAscp.ACCRA }],
      'M-1',
    );
    expect(diff).toEqual({
      champs: { telephone: '699999999', nombreEnfants: 2 },
      adresse: { aireSante: 'Mbethen' },
      categories: [{ type: TypeCategorieAscp.ACCRA }],
    });
  });

  it('pose la référence sur une fiche retrouvée par sa CNI', () => {
    const sansReference = { ...existante, referenceExterne: null };
    const diff = modificationsPour(
      sansReference,
      {},
      undefined,
      undefined,
      'NOUVELLE',
    );
    expect(diff?.referenceExterne).toBe('NOUVELLE');
  });

  it('une cellule vide du fichier n’efface jamais une valeur existante', () => {
    // `analyserLigne` n'émet pas les cellules vides : rien à comparer.
    expect(
      modificationsPour(existante, {}, undefined, undefined, undefined),
    ).toBeNull();
  });
});

describe('écarts de catégories avec une fiche existante', () => {
  const existante = {
    id: 'x',
    adresse: {},
    categories: [
      {
        type: TypeCategorieAscp.AUTRE,
        anneeDebut: null,
        precisionAutre: 'ASC',
      },
    ],
  } as never;

  it('ne renvoie rien quand la précision est la même', () => {
    expect(
      modificationsPour(
        existante,
        {},
        undefined,
        [{ type: TypeCategorieAscp.AUTRE, precisionAutre: 'ASC' }],
        undefined,
      ),
    ).toBeNull();
  });

  it('voit un changement de précision', () => {
    const diff = modificationsPour(
      existante,
      {},
      undefined,
      [{ type: TypeCategorieAscp.AUTRE, precisionAutre: 'Mobilisateur' }],
      undefined,
    );
    expect(diff?.categories).toHaveLength(1);
  });
});

describe('clé d’identité de secours', () => {
  it('ignore casse, accents et ponctuation', () => {
    expect(cleIdentite('MBARGA', 'Hélène', '1985-03-14')).toBe(
      cleIdentite('Mbarga', 'helene', '1985-03-14'),
    );
  });

  it('distingue deux personnes de naissances différentes', () => {
    expect(cleIdentite('MBARGA', 'Jeanne', '1985-03-14')).not.toBe(
      cleIdentite('MBARGA', 'Jeanne', '1985-03-15'),
    );
  });

  it('ne devine pas : il faut le nom, le prénom et la date', () => {
    expect(cleIdentite('MBARGA', undefined, '1985-03-14')).toBeNull();
    expect(cleIdentite('MBARGA', 'Jeanne', undefined)).toBeNull();
    expect(cleIdentite('', 'Jeanne', '1985-03-14')).toBeNull();
  });
});

describe('montant mensuel', () => {
  it.each([
    ['25000.00', 25000],
    ['25000', 25000],
    ['25 000', 25000],
    ['25.000', 25000],
    ['100,000', 100000],
    ['1.000.000', 1000000],
    ['100.000,50', 100000.5],
  ])('lit « %s »', (brut, attendu) => {
    expect(lireMontant(brut)).toBe(attendu);
  });
});

describe('intitulés de catégorie', () => {
  it.each([
    ['Pair éducateur', 'PERE_EDUCATEUR'],
    ['Père éducateur', 'PERE_EDUCATEUR'],
    ['Mères mentors', 'MERE_NAVIGATEUR'],
    ['Mère navigatrice', 'MERE_NAVIGATEUR'],
  ])('« %s » → %s', (intitule, attendue) => {
    expect(CATEGORIES[normaliser(intitule)]).toBe(attendue);
  });
});
