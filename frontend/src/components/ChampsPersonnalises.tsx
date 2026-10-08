import { Card, Col, DatePicker, Form, Input, InputNumber, Row, Select, Typography } from 'antd';
import type { FormInstance } from 'antd';
import { useTranslation } from 'react-i18next';
import { useFormulaire } from '../store/formulaire.store';
import {
  type ChampFormulaire,
  type SectionFormulaire,
  conditionRemplie,
  estVide,
  libelleChamp,
  libelleOption,
  nomChamp,
} from '../utils/champsPersonnalises';

const { Text } = Typography;

interface Props {
  section: SectionFormulaire;
  form: FormInstance;
  /** Valeurs des autres écrans, qui ne sont pas montés mais peuvent commander un champ d'ici. */
  autres: Record<string, unknown>;
}

interface PropsSaisie {
  champ: ChampFormulaire;
  langue: string;
  /** Injectés par Form.Item. */
  value?: unknown;
  onChange?: (valeur: unknown) => void;
}

function Saisie({ champ, langue, value, onChange }: PropsSaisie) {
  const { t } = useTranslation('formulaire');
  const options = champ.options.map((o) => ({ value: o.valeur, label: libelleOption(o, langue) }));
  switch (champ.type) {
    case 'TEXTE_LONG':
      return <Input.TextArea rows={3} maxLength={5000} showCount value={value as string} onChange={(e) => onChange?.(e.target.value)} />;
    case 'NOMBRE':
      return <InputNumber style={{ width: '100%' }} size="large" value={value as number | null} onChange={onChange} />;
    case 'DATE':
      return <DatePicker style={{ width: '100%' }} size="large" format="DD/MM/YYYY" value={value as never} onChange={onChange} />;
    case 'LISTE':
      return <Select size="large" allowClear options={options} placeholder={t('fill.select')} value={value as string} onChange={onChange} />;
    case 'LISTE_MULTIPLE':
      return <Select size="large" allowClear mode="multiple" options={options} placeholder={t('fill.select')} value={value as string[]} onChange={onChange} />;
    case 'OUI_NON':
      return (
        <Select
          size="large"
          allowClear
          placeholder={t('fill.select')}
          value={value as boolean}
          onChange={onChange}
          options={[
            { value: true, label: t('fill.yes') },
            { value: false, label: t('fill.no') },
          ]}
        />
      );
    default:
      return <Input size="large" maxLength={300} style={{ borderRadius: 8 }} value={value as string} onChange={(e) => onChange?.(e.target.value)} />;
  }
}

/**
 * Champs ajoutés par l'administrateur à un écran du formulaire de fiche. Un
 * champ conditionnel n'est monté (donc ni affiché ni contrôlé) que si sa
 * condition est remplie.
 */
export function ChampsPersonnalises({ section, form, autres }: Props) {
  const { t, i18n } = useTranslation('formulaire');
  const champs = useFormulaire((e) => e.champs).filter((c) => c.actif && c.section === section);
  const saisies = Form.useWatch([], form) as Record<string, unknown> | undefined;
  if (!champs.length) return null;

  // Valeurs des champs personnalisés sous leur clé (sans le préfixe du formulaire) et des champs de
  // base sous leur nom : un champ peut dépendre du type de contrat comme d'un champ ajouté.
  const valeurs: Record<string, unknown> = {};
  for (const [nom, v] of Object.entries({ ...autres, ...(saisies ?? {}) }))
    valeurs[nom.startsWith('cp_') ? nom.slice(3) : nom] = v;

  const visibles = champs.filter((c) => conditionRemplie(c.condition, valeurs));
  if (!visibles.length) return null;

  return (
    <Card
      style={{ borderRadius: 12, border: '1px solid #f3f4f6', marginTop: 16 }}
      styles={{ body: { padding: '20px 32px' } }}
      title={<Text strong>{t('fill.title')}</Text>}
    >
      <Row gutter={[20, 4]}>
        {visibles.map((c) => (
          <Col xs={24} md={c.type === 'TEXTE_LONG' ? 24 : 12} key={c.cle}>
            <Form.Item
              name={nomChamp(c.cle)}
              label={<span style={{ fontWeight: 500 }}>{libelleChamp(c, i18n.language)}</span>}
              extra={c.aide ?? undefined}
              rules={
                c.obligatoire
                  ? [
                      {
                        validator: (_, v) =>
                          estVide(v) ? Promise.reject(new Error(t('fill.required'))) : Promise.resolve(),
                      },
                    ]
                  : []
              }
            >
              <Saisie champ={c} langue={i18n.language} />
            </Form.Item>
          </Col>
        ))}
      </Row>
    </Card>
  );
}
