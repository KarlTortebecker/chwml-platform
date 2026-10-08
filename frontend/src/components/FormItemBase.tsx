import { Form, Input, Select } from 'antd';
import type { FormItemProps } from 'antd';
import { useTranslation } from 'react-i18next';
import { useFormulaire } from '../store/formulaire.store';
import { CLE_ORGANISATION, NOM_PRECISION_ORGANISATION, libelleOption } from '../utils/champsPersonnalises';

const styleLibelle: React.CSSProperties = { fontWeight: 600, fontSize: 13 };

type Props = FormItemProps & {
  /** Nom du champ de base (le même que `name`) : sert à retrouver son réglage. */
  cle: string;
};

/**
 * `Form.Item` d'un champ de base du formulaire de saisie, qui applique le
 * réglage de l'administrateur : libellé et aide modifiés, caractère obligatoire,
 * masquage (le champ n'est alors pas monté), et — pour un texte libre — liste de
 * valeurs à la place de la zone de texte. Sans réglage, il se comporte comme un
 * `Form.Item` ordinaire.
 */
export function FormItemBase({ cle, label, rules, extra, children, ...reste }: Props) {
  const { t, i18n } = useTranslation('formulaire');
  const cfg = useFormulaire((e) => e.base.find((b) => b.cle === cle));
  if (cfg?.masque) return null;

  const enAnglais = i18n.language.toLowerCase().startsWith('en');
  const libelle = enAnglais && cfg?.libelleEn ? cfg.libelleEn : cfg?.libelle;
  const options = cfg?.options?.length ? cfg.options : null;

  const regles = [
    ...(rules ?? []),
    ...(cfg?.obligatoire === true ? [{ required: true, message: t('fill.required') }] : []),
  ];

  const champ = options ? (
    <Select
      size="large"
      allowClear
      showSearch
      optionFilterProp="label"
      placeholder={t('fill.select')}
      options={options.map((o) => ({ value: o.valeur, label: libelleOption(o, i18n.language) }))}
    />
  ) : (
    children
  );

  const precisionPossible = cle === CLE_ORGANISATION && !!options?.some((o) => o.precision);

  return (
    <>
      <Form.Item
        {...reste}
        label={libelle ? <span style={styleLibelle}>{libelle}</span> : label}
        extra={cfg?.aide ?? extra}
        rules={regles}
      >
        {champ}
      </Form.Item>
      {precisionPossible && (
        <Form.Item noStyle shouldUpdate={(avant, apres) => avant[cle] !== apres[cle]}>
          {({ getFieldValue }) => {
            const choisie = options?.find((o) => o.valeur === getFieldValue(cle));
            return choisie?.precision ? (
              <Form.Item
                name={NOM_PRECISION_ORGANISATION}
                label={<span style={styleLibelle}>{t('fill.precision')}</span>}
                rules={[{ required: true, message: t('fill.required') }]}
              >
                <Input size="large" maxLength={200} style={{ borderRadius: 8 }} />
              </Form.Item>
            ) : null;
          }}
        </Form.Item>
      )}
    </>
  );
}
