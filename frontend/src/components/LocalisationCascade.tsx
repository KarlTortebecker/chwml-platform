import { useEffect } from 'react';
import { Col, Row, Select, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import {
  NIVEAUX_LOCALITE,
  PARENT_DU_NIVEAU,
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
 * Commune → Aire de santé → Quartier (§9 champs 22 à 27), alimentés par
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

  const idAu = (type: TypeLocalite) => value.ids[NIVEAUX_LOCALITE.indexOf(type)] ?? null;

  /**
   * Identifiant sélectionné au niveau dont ce type dépend (voir PARENT_DU_NIVEAU).
   * Une commune est adossée à un arrondissement, mais pas toujours : sans
   * arrondissement choisi, elle se cherche directement sous le département.
   */
  const parentDe = (type: TypeLocalite): string | null => {
    if (type === 'COMMUNE') return idAu('ARRONDISSEMENT') ?? idAu('DEPARTEMENT');
    const typeParent = PARENT_DU_NIVEAU[type];
    if (!typeParent) return null;
    return idAu(typeParent);
  };

  // Charge chaque niveau dès que le niveau dont il dépend est renseigné.
  useEffect(() => {
    NIVEAUX_LOCALITE.forEach((type) => {
      const parentId = parentDe(type);
      if (!PARENT_DU_NIVEAU[type] || parentId) chargerNiveau(type, parentId);
      // Le cache d'une commune est indexé par son parent : arrondissement ou département.
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value.ids, chargerNiveau]);

  function selectionner(niveau: number, id: string | undefined, options: Localite[]) {
    const ids = [...value.ids];
    const noms = [...value.noms];
    ids[niveau] = id ?? null;
    noms[niveau] = id ? (options.find((o) => o.id === id)?.nom ?? null) : null;

    // Un changement invalide les niveaux qui en dépendent, directement ou non —
    // et eux seuls : changer d'arrondissement ne doit pas effacer le district
    // de santé, les deux branches étant parallèles.
    const aVider = new Set<TypeLocalite>([NIVEAUX_LOCALITE[niveau]]);
    let ajout = true;
    while (ajout) {
      ajout = false;
      for (const type of NIVEAUX_LOCALITE) {
        // Une commune dépend de l'arrondissement comme du département : changer l'un ou l'autre l'invalide.
        const parents = type === 'COMMUNE' ? ['ARRONDISSEMENT', 'DEPARTEMENT'] : [PARENT_DU_NIVEAU[type]];
        if (parents.some((p) => p && aVider.has(p as TypeLocalite)) && !aVider.has(type)) {
          aVider.add(type);
          ajout = true;
        }
      }
    }
    for (const type of aVider) {
      const i = NIVEAUX_LOCALITE.indexOf(type);
      if (i !== niveau) {
        ids[i] = null;
        noms[i] = null;
      }
    }
    onChange({ ids, noms });
  }

  return (
    <Row gutter={[20, 4]}>
      {NIVEAUX_LOCALITE.map((type: TypeLocalite, niveau) => {
        const typeParent = PARENT_DU_NIVEAU[type];
        const parentId = parentDe(type);
        const options = optionsDe(type, parentId);
        const bloque = disabled || (Boolean(typeParent) && !parentId);
        const requis = regionRequise && niveau === 0;

        return (
          <Col xs={24} md={12} key={type}>
            <div style={{ marginBottom: 24 }}>
              <div style={{ ...lbl, marginBottom: 8 }}>
                {libelleNiveau(type)}
                {requis && <span style={{ color: '#c22127' }}> *</span>}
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
                  bloque && typeParent
                    ? t('cascade.selectFirst', {
                        // Sans département, une commune ne peut être choisie : c'est lui qu'on demande d'abord.
                        level: libelleNiveau(type === 'COMMUNE' ? 'DEPARTEMENT' : typeParent),
                      })
                    : t('cascade.selectPlaceholder', {
                        level: libelleNiveau(type).toLowerCase(),
                      })
                }
                options={options.map((o) => ({ value: o.id, label: o.nom }))}
                notFoundContent={
                  // Un niveau vide n'est pas une anomalie mais un référentiel
                  // pas encore chargé : on dit où le charger plutôt que de
                  // laisser l'utilisateur devant une liste muette.
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {t('cascade.emptyGuide', {
                      level: libelleNiveau(type).toLowerCase(),
                    })}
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
