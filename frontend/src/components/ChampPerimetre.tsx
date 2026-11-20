import { useEffect, useState } from 'react';
import { Select, Space } from 'antd';
import { useTranslation } from 'react-i18next';
import { useGeoStore, type TypeLocalite } from '../store/geo.store';

/** Types de périmètre qui exigent une localité : sans elle, l'affectation d'un rôle vaudrait périmètre national. */
export const PERIMETRES_A_LOCALITE = ['REGION', 'DISTRICT', 'AIRE_SANTE'] as const;
export type TypePerimetreLocalite = (typeof PERIMETRES_A_LOCALITE)[number];

export const exigePerimetre = (type: string | undefined): type is TypePerimetreLocalite =>
  (PERIMETRES_A_LOCALITE as readonly string[]).includes(type ?? '');

/** Niveaux à choisir, du plus large au plus fin, pour atteindre la localité du périmètre. */
const NIVEAUX: Record<TypePerimetreLocalite, TypeLocalite[]> = {
  REGION: ['REGION'],
  DISTRICT: ['REGION', 'DISTRICT'],
  AIRE_SANTE: ['REGION', 'DISTRICT', 'AIRE_DE_SANTE'],
};

interface Props {
  type: TypePerimetreLocalite;
  /** Identifiant de la localité retenue : celle du dernier niveau (champ de formulaire Ant Design). */
  value?: string;
  onChange?: (id: string | undefined) => void;
}

/**
 * Choix du territoire d'un rôle borné (région, district ou aire de santé) : selects en cascade alimentés par le
 * référentiel géographique. La valeur du champ est l'identifiant de la dernière localité choisie.
 */
export function ChampPerimetre({ type, value, onChange }: Props) {
  const { t } = useTranslation('localites');
  const { chargerNiveau, optionsDe } = useGeoStore();
  const niveaux = NIVEAUX[type];
  const [choix, setChoix] = useState<(string | undefined)[]>(() => niveaux.map(() => undefined));

  useEffect(() => {
    niveaux.forEach((niveau, i) => {
      const parent = i === 0 ? null : choix[i - 1];
      if (i === 0 || parent) void chargerNiveau(niveau, parent);
    });
  }, [niveaux, choix, chargerNiveau]);

  // Le champ a été vidé de l'extérieur (changement de rôle, réinitialisation du formulaire).
  useEffect(() => {
    if (!value) setChoix(niveaux.map(() => undefined));
  }, [value, niveaux]);

  const choisir = (i: number, id: string | undefined) => {
    const suivant = niveaux.map((_, k) => (k < i ? choix[k] : k === i ? id : undefined));
    setChoix(suivant);
    onChange?.(suivant[niveaux.length - 1]);
  };

  return (
    <Space direction="vertical" style={{ width: '100%' }} size={8}>
      {niveaux.map((niveau, i) => {
        const parent = i === 0 ? null : choix[i - 1];
        return (
          <Select
            key={niveau}
            showSearch
            allowClear
            optionFilterProp="label"
            placeholder={t(`levels.${niveau}`)}
            disabled={i > 0 && !parent}
            value={choix[i]}
            onChange={(id) => choisir(i, id)}
            options={optionsDe(niveau, parent).map((l) => ({ value: l.id, label: l.nom }))}
          />
        );
      })}
    </Space>
  );
}
