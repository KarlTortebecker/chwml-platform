import { useEffect } from 'react';
import { Col, Row, Select, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import {
  NIVEAUX_LOCALITE,
  useGeoStore,
  type Localite,
  type TypeLocalite,
} from '../store/geo.store';

const { Text } = Typography;

const lbl: React.CSSProperties = { fontWeight: 600, fontSize: 13 };

export interface SelectionLocalisation {
  /** Identifiant retenu à chaque niveau (index = niveau, `null` si non renseigné). */
  ids: (string | null)[];
  /** Libellés correspondants, pour les champs texte conservés (ex. `adresse.region`). */
  noms: (string | null)[];
}

export const SELECTION_VIDE: SelectionLocalisation = {
  ids: NIVEAUX_LOCALITE.map(() => null),
  noms: NIVEAUX_LOCALITE.map(() => null),
};

/** Dernier niveau réellement sélectionné : c'est lui qu'on envoie comme `quartierId`. */
export function feuilleDe(selection: SelectionLocalisation): string | null {
  for (let i = selection.ids.length - 1; i >= 0; i--) {
    if (selection.ids[i]) return selection.ids[i];
  }
  return null;
}

interface Props {
  value: SelectionLocalisation;
  onChange: (selection: SelectionLocalisation) => void;
  /** Marque le premier niveau comme obligatoire (région de résidence, §9 champ 22). */
  regionRequise?: boolean;
  disabled?: boolean;
}

/**
 * Selects en cascade Région → Département → District → Arrondissement →
 * Aire de santé → Quartier (§9 champs 22 à 27), alimentés par
 * `GET /geographie/localites?type=&parentId=`.
 *
 * Remplace la liste de régions codée en dur : les libellés viennent désormais
 * du référentiel géographique, seule source de vérité (§10 « Localités &
 * géographie »).
 */
export function LocalisationCascade({
  value,
  onChange,
  regionRequise = false,
  disabled = false,
}: Props) {
  const { t } = useTranslation('localites');
  const { chargerNiveau, optionsDe, estEnChargement } = useGeoStore();
  const libelleNiveau = (type: TypeLocalite) => t(`levels.${type}`);

  // Charge chaque niveau dès que son parent est connu.
  useEffect(() => {
    NIVEAUX_LOCALITE.forEach((type, niveau) => {
      const parentId = niveau === 0 ? null : value.ids[niveau - 1];
      if (niveau === 0 || parentId) chargerNiveau(type, parentId);
    });
  }, [value.ids, chargerNiveau]);

  function selectionner(niveau: number, id: string | undefined, options: Localite[]) {
    const ids = [...value.ids];
    const noms = [...value.noms];
    ids[niveau] = id ?? null;
    noms[niveau] = id ? (options.find((o) => o.id === id)?.nom ?? null) : null;
    // Un changement à un niveau invalide tous les niveaux inférieurs.
    for (let i = niveau + 1; i < ids.length; i++) {
      ids[i] = null;
      noms[i] = null;
    }
    onChange({ ids, noms });
  }

  return (
    <Row gutter={[20, 4]}>
      {NIVEAUX_LOCALITE.map((type: TypeLocalite, niveau) => {
        const parentId = niveau === 0 ? null : value.ids[niveau - 1];
        const options = optionsDe(type, parentId);
        const bloque = disabled || (niveau > 0 && !parentId);
        const requis = regionRequise && niveau === 0;

        return (
          <Col xs={24} md={12} key={type}>
            <div style={{ marginBottom: 24 }}>
              <div style={{ ...lbl, marginBottom: 8 }}>
                {libelleNiveau(type)}
                {requis && <span style={{ color: '#e03131' }}> *</span>}
              </div>
              <Select
                size="large"
                style={{ width: '100%' }}
                allowClear
                showSearch
                optionFilterProp="label"
                disabled={bloque}
                loading={estEnChargement(type, parentId)}
                value={value.ids[niveau] ?? undefined}
                onChange={(id?: string) => selectionner(niveau, id, options)}
                placeholder={
                  bloque
                    ? t('cascade.selectFirst', { level: libelleNiveau(NIVEAUX_LOCALITE[niveau - 1]) })
                    : t('cascade.selectPlaceholder', { level: libelleNiveau(type).toLowerCase() })
                }
                options={options.map((o) => ({ value: o.id, label: o.nom }))}
                notFoundContent={
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {t('cascade.empty')}
                  </Text>
                }
              />
            </div>
          </Col>
        );
      })}
    </Row>
  );
}
