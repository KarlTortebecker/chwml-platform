import { Empty, Table, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';

const { Text } = Typography;

/**
 * Libellés lisibles des attributs techniques. Le journal d'audit et les
 * demandes de modification portent des noms de colonnes ; les afficher bruts
 * rendrait l'examen illisible (§10 « Workflow » : fournir les informations
 * nécessaires à l'examen de la demande).
 */
const LIBELLES_CHAMPS: Record<string, string> = {
  nomComplet: 'Nom complet',
  prenom: 'Prénom usuel',
  petitNomLocal: 'Petit nom local',
  sexe: 'Sexe',
  dateNaissance: 'Date de naissance',
  villeNaissance: 'Ville de naissance',
  regionNaissance: 'Région de naissance',
  nomMere: 'Nom de la mère',
  regionOrigineDuPere: "Région d'origine du père",
  statutMatrimonial: 'Statut matrimonial',
  nombreEnfants: "Nombre d'enfants",
  conditionPhysique: 'Condition physique',
  telephone: 'Téléphone principal',
  telephoneSecondaire: 'Téléphone secondaire',
  email: 'Email',
  numeroCNI: 'Numéro CNI',
  dateDelivranceCNI: 'Date de délivrance CNI',
  numeroMinfi: 'Numéro MINFI',
  photoUrl: 'Photo',
  codeAscp: 'Code ASCp',
  statutFonctionnel: 'Statut fonctionnel',
  dateEffetStatut: "Date d'effet du statut",
  valide: 'Fiche validée',
  besoinRenforcement: 'Besoin en renforcement de capacités',
  structureRattachementActuelleId: 'FOSA de rattachement',
  adresse: 'Adresse',
  'adresse.region': 'Région de résidence',
  'adresse.quartierDomicile': 'Quartier de domicile',
  'adresse.quartierId': 'Quartier (référentiel)',
  backgroundProfessionnel: 'Background professionnel',
  nom: 'Nom',
  type: 'Type',
  codeSource: 'Code source',
  parentId: 'Parent',
  validiteDebut: 'Début de validité',
  validiteFin: 'Fin de validité',
  createdAt: 'Créé le',
  updatedAt: 'Modifié le',
};

/** Repli : `dateEffetStatut` → « Date effet statut ». */
function libelleChamp(champ: string): string {
  if (LIBELLES_CHAMPS[champ]) return LIBELLES_CHAMPS[champ];
  const lisible = champ
    .replace(/([A-Z])/g, ' $1')
    .replace(/[._]/g, ' ')
    .trim()
    .toLowerCase();
  return lisible.charAt(0).toUpperCase() + lisible.slice(1);
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T.*)?$/;
const EST_UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Rend une valeur brute lisible : booléens, dates ISO, listes, objets
 * imbriqués — et identifiants traduits quand le backend a fourni le libellé
 * correspondant (`libelles`), sans quoi une clé étrangère s'affiche en UUID et
 * n'apprend rien à l'auditeur.
 */
export function formaterValeur(
  valeur: unknown,
  libelles?: Record<string, string>,
): React.ReactNode {
  if (valeur === null || valeur === undefined || valeur === '') {
    return <Text type="secondary">—</Text>;
  }
  if (typeof valeur === 'string' && EST_UUID.test(valeur)) {
    const libelle = libelles?.[valeur];
    return libelle ? (
      <span>
        {libelle}{' '}
        <Text type="secondary" style={{ fontSize: 10 }}>
          {valeur.slice(0, 8)}…
        </Text>
      </span>
    ) : (
      <Text code style={{ fontSize: 11 }}>{valeur}</Text>
    );
  }
  if (typeof valeur === 'boolean') {
    return <Tag color={valeur ? 'green' : 'default'}>{valeur ? 'Oui' : 'Non'}</Tag>;
  }
  if (typeof valeur === 'number') return String(valeur);
  if (typeof valeur === 'string') {
    if (ISO_DATE.test(valeur)) {
      const d = dayjs(valeur);
      return d.isValid()
        ? d.format(valeur.includes('T') ? 'DD/MM/YYYY HH:mm' : 'DD/MM/YYYY')
        : valeur;
    }
    return valeur;
  }
  if (Array.isArray(valeur)) {
    if (valeur.length === 0) return <Text type="secondary">— (liste vide)</Text>;
    return (
      <span>
        {valeur.map((v, i) => (
          <Tag key={i} style={{ marginBottom: 2 }}>
            {typeof v === 'object' ? JSON.stringify(v) : String(v)}
          </Tag>
        ))}
      </span>
    );
  }
  // Objet : affiché clé par clé plutôt qu'en JSON brut.
  return (
    <span style={{ display: 'inline-block' }}>
      {Object.entries(valeur as Record<string, unknown>).map(([k, v]) => (
        <div key={k} style={{ fontSize: 12 }}>
          <Text type="secondary">{libelleChamp(k)} : </Text>
          {typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v ?? '—')}
        </div>
      ))}
    </span>
  );
}

export interface LigneDiff {
  champ: string;
  avant: unknown;
  apres: unknown;
}

/**
 * Construit les lignes de différence entre deux instantanés. Sans liste de
 * champs explicite, seules les clés dont la valeur a réellement changé sont
 * retenues (les colonnes techniques d'horodatage sont écartées).
 */
export function construireDiff(
  avant: Record<string, unknown> | null | undefined,
  apres: Record<string, unknown> | null | undefined,
  champs?: string[],
): LigneDiff[] {
  const IGNORES = new Set(['updatedAt', 'createdAt', 'cheminHierarchique']);

  const cles =
    champs && champs.length > 0
      ? champs
      : [...new Set([...Object.keys(avant ?? {}), ...Object.keys(apres ?? {})])].filter(
          (c) => !IGNORES.has(c),
        );

  return cles
    .map((champ) => ({
      champ,
      avant: avant?.[champ] ?? null,
      apres: apres?.[champ] ?? null,
    }))
    .filter(
      (l) =>
        champs?.length ||
        JSON.stringify(l.avant ?? null) !== JSON.stringify(l.apres ?? null),
    );
}

interface Props {
  avant?: Record<string, unknown> | null;
  apres?: Record<string, unknown> | null;
  /** Restreint le diff à ces attributs (ex. `champsModifies` de l'historique ASCp). */
  champs?: string[];
  /** Masque la colonne « avant » — utile pour une création (INSERT). */
  masquerAvant?: boolean;
  /** Traduction des identifiants référencés, fournie par le journal d'audit. */
  libelles?: Record<string, string>;
  vide?: string;
}

/**
 * Tableau de comparaison avant / après, partagé par le journal d'audit,
 * l'historique d'une fiche ASCp et l'examen des demandes de modification.
 */
export function DiffAvantApres({
  avant,
  apres,
  champs,
  masquerAvant = false,
  libelles,
  vide = 'Aucune différence enregistrée',
}: Props) {
  const lignes = construireDiff(avant, apres, champs);

  if (lignes.length === 0) {
    return <Empty description={vide} image={Empty.PRESENTED_IMAGE_SIMPLE} />;
  }

  const colonnes: ColumnsType<LigneDiff> = [
    {
      title: 'Champ',
      dataIndex: 'champ',
      width: 200,
      render: (v: string) => <Text strong style={{ fontSize: 13 }}>{libelleChamp(v)}</Text>,
    },
    ...(masquerAvant
      ? []
      : [
          {
            title: 'Valeur avant',
            dataIndex: 'avant',
            render: (v: unknown) => (
              <span style={{ fontSize: 13, color: '#991b1b' }}>
                {formaterValeur(v, libelles)}
              </span>
            ),
          } as ColumnsType<LigneDiff>[number],
        ]),
    {
      title: masquerAvant ? 'Valeur' : 'Valeur après',
      dataIndex: 'apres',
      render: (v: unknown) => (
        <span style={{ fontSize: 13, color: '#065f46' }}>
          {formaterValeur(v, libelles)}
        </span>
      ),
    },
  ];

  return (
    <Table<LigneDiff>
      dataSource={lignes}
      columns={colonnes}
      rowKey="champ"
      size="small"
      pagination={false}
      scroll={{ x: 'max-content' }}
    />
  );
}

export { libelleChamp };
