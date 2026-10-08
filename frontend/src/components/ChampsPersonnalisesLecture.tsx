import { Card, Descriptions, Tag } from 'antd';
import { useTranslation } from 'react-i18next';
import { useFormulaire } from '../store/formulaire.store';
import {
  type SectionFormulaire,
  valeurBaseDeFiche,
  conditionRemplie,
  estVide,
  libelleChamp,
  valeurAffichee,
} from '../utils/champsPersonnalises';

interface Props {
  /** `champsPersonnalises` de la fiche, tel que renvoyé par l'API. */
  valeurs?: Record<string, unknown> | null;
  /** La fiche détaillée : ses champs de base peuvent commander l'affichage d'un champ. */
  fiche?: Record<string, unknown> | null;
  sections: SectionFormulaire[];
}

/** Champs ajoutés au formulaire, en lecture, sous l'onglet qui correspond à leur écran de saisie. */
export function ChampsPersonnalisesLecture({ valeurs: valeursFiche, fiche, sections }: Props) {
  const { t, i18n } = useTranslation('formulaire');
  const champs = useFormulaire((e) => e.champs);
  const valeurs = valeursFiche ?? {};
  // Contexte des conditions : champs personnalisés, puis champs de base cités par une condition.
  const contexte: Record<string, unknown> = { ...valeurs };
  for (const c of champs)
    if (c.condition && !(c.condition.cle in contexte))
      contexte[c.condition.cle] = valeurBaseDeFiche(fiche, c.condition.cle);

  const lignes = champs
    .filter((c) => c.actif && sections.includes(c.section) && conditionRemplie(c.condition, contexte))
    .map((c) => ({
      cle: c.cle,
      libelle: libelleChamp(c, i18n.language),
      texte: valeurAffichee(c, valeurs[c.cle], i18n.language, t('fill.yes'), t('fill.no')),
      renseigne: !estVide(valeurs[c.cle]),
    }));
  if (!lignes.length) return null;

  return (
    <Card
      size="small"
      style={{ borderRadius: 12, border: '1px solid #f3f4f6', marginTop: 16 }}
      title={t('fill.title')}
    >
      <Descriptions column={{ xs: 1, md: 2 }} size="small" colon={false} layout="vertical">
        {lignes.map((l) => (
          <Descriptions.Item key={l.cle} label={l.libelle}>
            {l.renseigne ? l.texte : <Tag>{t('fill.notFilled')}</Tag>}
          </Descriptions.Item>
        ))}
      </Descriptions>
    </Card>
  );
}
