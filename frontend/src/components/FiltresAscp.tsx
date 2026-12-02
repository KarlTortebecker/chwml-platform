import { useEffect, useMemo, useRef, useState } from 'react';
import { Col, DatePicker, InputNumber, Row, Select, Space, Typography } from 'antd';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import { BRAND } from '../theme/brand';
import {
  TRANCHES_AGE,
  trancheCorrespondante,
  type CleTranche,
  type FiltresAscp,
} from '../utils/filtresAscp';

const { Text } = Typography;
const { RangePicker } = DatePicker;

/** Valeurs géographiques présentes dans les fiches (`GET /ascp/facettes`). */
export interface Facettes {
  regions: string[];
  departements: string[];
  districts: string[];
  arrondissements: string[];
  communes: string[];
  airesSante: string[];
}

const FACETTES_VIDES: Facettes = {
  regions: [], departements: [], districts: [], arrondissements: [], communes: [], airesSante: [],
};

/**
 * Listes en cascade de la hiérarchie géographique : chaque niveau n'offre que
 * les valeurs présentes sous les niveaux supérieurs choisis. Quand un niveau
 * supérieur change, les valeurs devenues inatteignables des niveaux inférieurs
 * sont retirées de la sélection (sinon un filtre invisible continuerait de
 * vider la liste).
 */
export function useFacettesGeo(
  filtres: FiltresAscp,
  onChange: (patch: Partial<FiltresAscp>) => void,
): { facettes: Facettes; chargement: boolean } {
  const [facettes, setFacettes] = useState<Facettes>(FACETTES_VIDES);
  const [chargement, setChargement] = useState(false);
  const filtresRef = useRef(filtres);
  const onChangeRef = useRef(onChange);
  filtresRef.current = filtres;
  onChangeRef.current = onChange;

  const cle = [filtres.region, filtres.departement, filtres.district]
    .map((v) => (v ?? []).join(','))
    .join('|');

  useEffect(() => {
    let annule = false;
    setChargement(true);
    const minuteur = setTimeout(async () => {
      try {
        const params: Record<string, string> = {};
        const f = filtresRef.current;
        if (f.region?.length) params.region = f.region.join(',');
        if (f.departement?.length) params.departement = f.departement.join(',');
        if (f.district?.length) params.district = f.district.join(',');
        if (f.arrondissement?.length) params.arrondissement = f.arrondissement.join(',');
        const { data } = await api.get<Facettes>('/ascp/facettes', { params });
        if (annule) return;
        setFacettes(data);

        const purge: Partial<FiltresAscp> = {};
        const garder = (
          niveau: 'departement' | 'district' | 'arrondissement' | 'commune' | 'aireSante',
          valides: string[],
        ) => {
          const choisies = filtresRef.current[niveau];
          if (!choisies?.length) return;
          const restantes = choisies.filter((v) => valides.includes(v));
          if (restantes.length !== choisies.length) {
            purge[niveau] = restantes.length ? restantes : undefined;
          }
        };
        garder('departement', data.departements);
        garder('district', data.districts);
        garder('arrondissement', data.arrondissements);
        garder('commune', data.communes);
        garder('aireSante', data.airesSante);
        if (Object.keys(purge).length) onChangeRef.current(purge);
      } catch {
        // Listes indisponibles : les sélecteurs restent vides, la liste reste utilisable.
      } finally {
        if (!annule) setChargement(false);
      }
    }, 150);
    return () => {
      annule = true;
      clearTimeout(minuteur);
    };
  }, [cle]);

  return { facettes, chargement };
}

export type ChampFiltre =
  | 'region' | 'sexe' | 'statut' | 'tranche' | 'age'
  | 'departement' | 'district' | 'arrondissement' | 'commune' | 'aireSante'
  | 'niveauScolaire' | 'statutMatrimonial' | 'conditionPhysique'
  | 'categorie' | 'contractualise' | 'typeContrat' | 'besoinRenforcement' | 'valide' | 'statutValidation'
  | 'periode';

interface ChampProps {
  champ: ChampFiltre;
  filtres: FiltresAscp;
  onChange: (patch: Partial<FiltresAscp>) => void;
  facettes: Facettes;
  chargementGeo?: boolean;
  /** Affiche le libellé au-dessus du champ (panneau, export) plutôt qu'en placeholder (barre). */
  avecLibelle?: boolean;
}

/** Options `{value,label}` d'une énumération traduite (`ascp:options.<groupe>`). */
function useOptions(groupe: string) {
  const { t } = useTranslation('ascp');
  return useMemo(
    () =>
      Object.entries(t(`options.${groupe}`, { returnObjects: true }) as Record<string, string>)
        .map(([value, label]) => ({ value, label })),
    [t, groupe],
  );
}

const enListe = (v: string[] | undefined) => (v && v.length ? v : undefined);

/** Un seul contrôle de filtre : la barre, le panneau et l'export partagent la même définition. */
export function ChampFiltreAscp({
  champ, filtres, onChange, facettes, chargementGeo, avecLibelle,
}: ChampProps) {
  const { t } = useTranslation('ascp');
  const sexes = useOptions('sexe');
  const statuts = useOptions('statutAsc');
  const etapesValidation = useOptions('statutValidation');
  const niveaux = useOptions('niveauScolaire');
  const matrimoniaux = useOptions('statutMatrimonial');
  const conditions = useOptions('conditionPhysique');
  const categories = useOptions('categoriesAsc');
  const contrats = useOptions('typeContrat');
  const regionsStatiques = t('regions', { returnObjects: true }) as string[];

  const libelle = t(`list.filters.${champ}`);
  const placeholder = libelle;
  // Les valeurs d'un Select sont des chaînes : 'true'/'false' <-> booléen de l'API.
  const ouiNon = [
    { value: 'true', label: t('list.filters.yes') },
    { value: 'false', label: t('list.filters.no') },
  ];

  const multi = (
    cle: keyof FiltresAscp,
    options: { value: string; label: string }[],
    extra?: { loading?: boolean },
  ) => (
    <Select
      mode="multiple"
      allowClear
      showSearch
      optionFilterProp="label"
      maxTagCount="responsive"
      style={{ width: '100%' }}
      placeholder={placeholder}
      loading={extra?.loading}
      options={options}
      value={(filtres[cle] as string[] | undefined) ?? []}
      onChange={(v: string[]) => onChange({ [cle]: enListe(v) })}
    />
  );
  const deValeurs = (valeurs: string[]) => valeurs.map((v) => ({ value: v, label: v }));

  let controle: React.ReactNode;
  switch (champ) {
    case 'region': {
      const toutes = Array.from(new Set([...regionsStatiques, ...facettes.regions])).sort((a, b) =>
        a.localeCompare(b),
      );
      controle = multi('region', deValeurs(toutes));
      break;
    }
    case 'departement':
      controle = multi('departement', deValeurs(facettes.departements), { loading: chargementGeo });
      break;
    case 'district':
      controle = multi('district', deValeurs(facettes.districts), { loading: chargementGeo });
      break;
    case 'arrondissement':
      controle = multi('arrondissement', deValeurs(facettes.arrondissements), { loading: chargementGeo });
      break;
    case 'commune':
      controle = multi('commune', deValeurs(facettes.communes), { loading: chargementGeo });
      break;
    case 'aireSante':
      controle = multi('aireSante', deValeurs(facettes.airesSante), { loading: chargementGeo });
      break;
    case 'sexe': controle = multi('sexe', sexes); break;
    case 'statut': controle = multi('statut', statuts); break;
    case 'statutValidation': controle = multi('statutValidation', etapesValidation); break;
    case 'niveauScolaire': controle = multi('niveauScolaire', niveaux); break;
    case 'statutMatrimonial': controle = multi('statutMatrimonial', matrimoniaux); break;
    case 'conditionPhysique': controle = multi('conditionPhysique', conditions); break;
    case 'categorie': controle = multi('categorie', categories); break;
    case 'typeContrat': controle = multi('typeContrat', contrats); break;
    case 'tranche': {
      // Une tranche = un couple ageMin/ageMax. Une plage saisie à la main qui
      // ne correspond à aucun raccourci s'affiche via les champs Âge du panneau.
      const courante = trancheCorrespondante(filtres);
      controle = (
        <Select
          allowClear
          style={{ width: '100%' }}
          placeholder={placeholder}
          value={courante}
          options={TRANCHES_AGE.map((x) => ({ value: x.cle, label: t(`list.filters.tranches.${x.cle}`) }))}
          onChange={(cle: CleTranche | undefined) => {
            const tranche = TRANCHES_AGE.find((x) => x.cle === cle);
            onChange({ ageMin: tranche?.min, ageMax: tranche?.max });
          }}
        />
      );
      break;
    }
    case 'age':
      controle = (
        <Space.Compact style={{ width: '100%' }}>
          <InputNumber
            min={0} max={150} style={{ width: '50%' }} placeholder={t('list.filters.ageMin')}
            value={filtres.ageMin ?? null}
            onChange={(v) => onChange({ ageMin: v ?? undefined })}
          />
          <InputNumber
            min={0} max={150} style={{ width: '50%' }} placeholder={t('list.filters.ageMax')}
            value={filtres.ageMax ?? null}
            onChange={(v) => onChange({ ageMax: v ?? undefined })}
          />
        </Space.Compact>
      );
      break;
    case 'contractualise':
    case 'besoinRenforcement':
    case 'valide': {
      const options = champ === 'valide'
        ? [
            { value: 'true', label: t('list.filters.validee') },
            { value: 'false', label: t('list.filters.brouillon') },
          ]
        : ouiNon;
      controle = (
        <Select
          allowClear
          style={{ width: '100%' }}
          placeholder={placeholder}
          options={options}
          value={filtres[champ] == null ? undefined : String(filtres[champ])}
          onChange={(v: string | undefined) => onChange({ [champ]: v == null ? undefined : v === 'true' })}
        />
      );
      break;
    }
    case 'periode':
      controle = (
        <RangePicker
          style={{ width: '100%' }}
          format="DD/MM/YYYY"
          placeholder={[t('list.filters.periodeStart'), t('list.filters.periodeEnd')]}
          value={[
            filtres.createdFrom ? dayjs(filtres.createdFrom) : null,
            filtres.createdTo ? dayjs(filtres.createdTo) : null,
          ]}
          onChange={(dates) =>
            onChange({
              createdFrom: dates?.[0]?.format('YYYY-MM-DD'),
              createdTo: dates?.[1]?.format('YYYY-MM-DD'),
            })
          }
        />
      );
      break;
  }

  if (!avecLibelle) return <>{controle}</>;
  return (
    <div>
      <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
        {libelle}
      </Text>
      {controle}
    </div>
  );
}

/** Regroupement des champs du panneau « Plus de filtres » (et de l'export). */
const GROUPES: { cle: string; champs: ChampFiltre[] }[] = [
  { cle: 'geo', champs: ['departement', 'district', 'arrondissement', 'commune', 'aireSante'] },
  { cle: 'profil', champs: ['age', 'niveauScolaire', 'statutMatrimonial', 'conditionPhysique'] },
  { cle: 'suivi', champs: ['categorie', 'contractualise', 'typeContrat', 'besoinRenforcement', 'valide', 'statutValidation'] },
  { cle: 'enregistrement', champs: ['periode'] },
];

/** Champs déjà présents dans la barre principale de la liste. */
export const CHAMPS_PRINCIPAUX: ChampFiltre[] = ['region', 'sexe', 'tranche', 'statut'];

interface PanneauProps {
  filtres: FiltresAscp;
  onChange: (patch: Partial<FiltresAscp>) => void;
  /** Ajoute région/sexe/tranche/statut en tête (export : pas de barre principale). */
  avecPrincipaux?: boolean;
  facettes: Facettes;
  chargementGeo?: boolean;
}

/**
 * Filtres avancés, tous combinables (ET entre critères, OU entre les valeurs
 * d'un critère). Les facettes viennent du parent, qui les partage avec la barre
 * principale : un seul appel réseau par changement de niveau géographique.
 */
export function PanneauFiltresAvances({
  filtres, onChange, avecPrincipaux, facettes, chargementGeo,
}: PanneauProps) {
  const { t } = useTranslation('ascp');

  const groupes = avecPrincipaux
    ? [{ cle: 'principaux', champs: CHAMPS_PRINCIPAUX }, ...GROUPES]
    : GROUPES;

  return (
    <div>
      {groupes.map((g, i) => (
        <div key={g.cle} style={{ marginTop: i === 0 ? 0 : 14 }}>
          <Text strong style={{ fontSize: 12, color: BRAND.primaireTexte, textTransform: 'uppercase', letterSpacing: 0.4 }}>
            {t(`list.filters.groups.${g.cle}`)}
          </Text>
          <Row gutter={[12, 10]} style={{ marginTop: 6 }}>
            {g.champs.map((champ) => (
              <Col key={champ} xs={24} sm={12} lg={champ === 'periode' ? 8 : 6}>
                <ChampFiltreAscp
                  champ={champ}
                  filtres={filtres}
                  onChange={onChange}
                  facettes={facettes}
                  chargementGeo={chargementGeo}
                  avecLibelle
                />
              </Col>
            ))}
          </Row>
        </div>
      ))}
    </div>
  );
}

/** Panneau qui charge lui-même ses facettes : pour l'export, sans barre principale au-dessus. */
export function PanneauFiltresAutonome(props: Omit<PanneauProps, 'facettes' | 'chargementGeo'>) {
  const { facettes, chargement } = useFacettesGeo(props.filtres, props.onChange);
  return <PanneauFiltresAvances {...props} facettes={facettes} chargementGeo={chargement} />;
}

/**
 * Libellé lisible d'un filtre actif (puces de la liste, sous-titre d'impression).
 * `age` et `periode` regroupent chacun deux clés de l'API.
 */
export function useDescriptionFiltres() {
  const { t } = useTranslation('ascp');
  const groupeDe: Record<string, string> = {
    statut: 'statutAsc', sexe: 'sexe', niveauScolaire: 'niveauScolaire',
    statutMatrimonial: 'statutMatrimonial', conditionPhysique: 'conditionPhysique',
    categorie: 'categoriesAsc', typeContrat: 'typeContrat', statutValidation: 'statutValidation',
  };
  const fmt = (iso?: string) => (iso ? dayjs(iso).format('DD/MM/YYYY') : '…');

  type Puce = { id: string; libelle: string; efface: Partial<FiltresAscp> };

  const puces = (f: FiltresAscp): Puce[] => {
    const res: Puce[] = [];
    const ajouter = (id: string, libelleChamp: string, valeur: string, efface: Partial<FiltresAscp>) =>
      res.push({ id, libelle: `${libelleChamp} : ${valeur}`, efface });

    (['region', 'departement', 'district', 'arrondissement', 'commune', 'aireSante'] as const).forEach((c) => {
      const v = f[c];
      if (v?.length) ajouter(c, t(`list.filters.${c}`), v.join(', '), { [c]: undefined });
    });
    (Object.keys(groupeDe) as (keyof typeof groupeDe)[]).forEach((c) => {
      const v = f[c as keyof FiltresAscp] as string[] | undefined;
      if (v?.length) {
        const valeurs = v.map((x) => t(`options.${groupeDe[c]}.${x}`, { defaultValue: x })).join(', ');
        ajouter(c, t(`list.filters.${c}`), valeurs, { [c]: undefined });
      }
    });
    if (f.ageMin != null || f.ageMax != null) {
      const tranche = trancheCorrespondante(f);
      const valeur = tranche
        ? t(`list.filters.tranches.${tranche}`)
        : f.ageMin != null && f.ageMax != null
          ? `${f.ageMin} – ${f.ageMax}`
          : f.ageMin != null ? `≥ ${f.ageMin}` : `≤ ${f.ageMax}`;
      ajouter('age', t('list.filters.age'), valeur, { ageMin: undefined, ageMax: undefined });
    }
    (['contractualise', 'besoinRenforcement'] as const).forEach((c) => {
      if (f[c] != null) {
        ajouter(c, t(`list.filters.${c}`), f[c] ? t('list.filters.yes') : t('list.filters.no'), { [c]: undefined });
      }
    });
    if (f.enRetard) {
      ajouter('enRetard', t('list.filters.enRetard'), t('list.filters.yes'), { enRetard: undefined });
    }
    if (f.valide != null) {
      ajouter('valide', t('list.filters.valide'), f.valide ? t('list.filters.validee') : t('list.filters.brouillon'), {
        valide: undefined,
      });
    }
    if (f.createdFrom || f.createdTo) {
      ajouter('periode', t('list.filters.periode'), `${fmt(f.createdFrom)} → ${fmt(f.createdTo)}`, {
        createdFrom: undefined,
        createdTo: undefined,
      });
    }
    return res;
  };

  return { puces, resume: (f: FiltresAscp) => puces(f).map((p) => p.libelle).join(' | ') };
}
