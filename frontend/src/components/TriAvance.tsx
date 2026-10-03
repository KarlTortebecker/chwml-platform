import { Badge, Button, Popover, Select, Space, Typography } from 'antd';
import {
  ArrowDownOutlined, ArrowUpOutlined, CloseOutlined, PlusOutlined, SortAscendingOutlined,
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { CRITERES_TRI, NIVEAUX_TRI_MAX, type NiveauTri } from '../utils/filtresAscp';
import { BRAND } from '../theme/brand';

const { Text } = Typography;

interface EditeurProps {
  tri: NiveauTri[];
  onChange: (tri: NiveauTri[]) => void;
}

/**
 * Tri multi-niveaux : « par région, puis par département, puis par nom ». Un
 * critère ne peut être choisi qu'à un seul niveau.
 */
export function EditeurTri({ tri, onChange }: EditeurProps) {
  const { t } = useTranslation('ascp');

  const utilises = new Set(tri.map((n) => n.cle));
  const optionsPour = (cle: string) =>
    CRITERES_TRI.map((c) => ({
      value: c,
      label: t(`list.sort.criteria.${c}`),
      disabled: c !== cle && utilises.has(c),
    }));
  const maj = (i: number, patch: Partial<NiveauTri>) =>
    onChange(tri.map((n, j) => (j === i ? { ...n, ...patch } : n)));
  const premierLibre = CRITERES_TRI.find((c) => !utilises.has(c));

  return (
    <div style={{ minWidth: 300 }}>
      {tri.length === 0 && (
        <Text type="secondary" style={{ fontSize: 13, display: 'block', marginBottom: 8 }}>
          {t('list.sort.empty')}
        </Text>
      )}
      <Space direction="vertical" size={8} style={{ width: '100%' }}>
        {tri.map((n, i) => (
          <Space key={n.cle} size={6} style={{ width: '100%' }} wrap>
            <Text type="secondary" style={{ fontSize: 12, width: 52, display: 'inline-block' }}>
              {i === 0 ? t('list.sort.by') : t('list.sort.then')}
            </Text>
            <Select
              size="small"
              style={{ width: 170 }}
              value={n.cle}
              options={optionsPour(n.cle)}
              onChange={(cle) => maj(i, { cle })}
            />
            <Button
              size="small"
              icon={n.ordre === 'ASC' ? <ArrowUpOutlined /> : <ArrowDownOutlined />}
              onClick={() => maj(i, { ordre: n.ordre === 'ASC' ? 'DESC' : 'ASC' })}
            >
              {t(n.ordre === 'ASC' ? 'list.sort.asc' : 'list.sort.desc')}
            </Button>
            <Button
              size="small" type="text" icon={<CloseOutlined />}
              aria-label={t('list.sort.remove')}
              onClick={() => onChange(tri.filter((_, j) => j !== i))}
            />
          </Space>
        ))}
      </Space>
      <div style={{ marginTop: tri.length ? 10 : 0, display: 'flex', justifyContent: 'space-between' }}>
        {tri.length < NIVEAUX_TRI_MAX && premierLibre ? (
          <Button
            size="small" type="dashed" icon={<PlusOutlined />}
            onClick={() => onChange([...tri, { cle: premierLibre, ordre: 'ASC' }])}
          >
            {t('list.sort.add')}
          </Button>
        ) : <span />}
        {tri.length > 0 && (
          <Button size="small" type="link" onClick={() => onChange([])}>
            {t('list.sort.reset')}
          </Button>
        )}
      </div>
    </div>
  );
}

/** Bouton « Tri » de la barre de filtres : ouvre l'éditeur dans une bulle. */
export function BoutonTri({ tri, onChange }: EditeurProps) {
  const { t } = useTranslation('ascp');
  return (
    <Popover
      trigger="click"
      placement="bottomRight"
      title={t('list.sort.title')}
      content={<EditeurTri tri={tri} onChange={onChange} />}
    >
      <Badge count={tri.length} size="small" color={BRAND.primaire} offset={[-4, 4]}>
        <Button icon={<SortAscendingOutlined />}>{t('list.sort.button')}</Button>
      </Badge>
    </Popover>
  );
}
