import { useEffect, useState } from 'react';
import { Alert, Button, Modal, Radio, Space, Table, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useTranslation } from 'react-i18next';
import type { ConflitChamp, Operation } from '../offline/db';
import { resoudreConflit } from '../offline/sync';
import { BRAND } from '../theme/brand';

const { Text } = Typography;

type Choix = Record<string, 'mien' | 'serveur'>;

/**
 * Arbitrage d'un conflit de synchronisation : pour chaque information modifiée
 * à la fois par l'agent et par un autre utilisateur, l'agent choisit sa
 * version ou celle du serveur. Rien n'est envoyé avant qu'il ait tranché
 * chaque ligne, et rien de ce qu'il n'a pas modifié n'est jamais écrasé.
 */
export function ConflitModal({ op, onClose }: { op: Operation | null; onClose: () => void }) {
  const { t } = useTranslation('sync');
  const [choix, setChoix] = useState<Choix>({});
  const [envoi, setEnvoi] = useState(false);
  const champs = op?.conflit?.champs ?? [];

  useEffect(() => setChoix({}), [op?.id]);

  const affiche = (c: ConflitChamp, v: unknown): string => {
    if (v === null || v === undefined || v === '') return t('conflict.empty');
    if (c.collection) return t('conflict.collection', { count: Array.isArray(v) ? v.length : v ? 1 : 0 });
    if (typeof v === 'boolean') return v ? '✓' : '✗';
    if (typeof v === 'object') return JSON.stringify(v);
    return String(v);
  };

  const colonnes: ColumnsType<ConflitChamp> = [
    { title: t('conflict.field'), key: 'champ', width: 150, render: (_, c) => <Text strong>{t(`fields.${c.champ}`, { defaultValue: c.champ })}</Text> },
    { title: t('conflict.base'), key: 'base', render: (_, c) => <Text type="secondary">{affiche(c, c.base)}</Text> },
    {
      title: t('conflict.mine'), key: 'mien',
      render: (_, c) => (
        <Radio checked={choix[c.champ] === 'mien'} onChange={() => setChoix((p) => ({ ...p, [c.champ]: 'mien' }))}>
          {affiche(c, c.mien)}
        </Radio>
      ),
    },
    {
      title: t('conflict.server'), key: 'serveur',
      render: (_, c) => (
        <Radio checked={choix[c.champ] === 'serveur'} onChange={() => setChoix((p) => ({ ...p, [c.champ]: 'serveur' }))}>
          {affiche(c, c.serveur)}
        </Radio>
      ),
    },
  ];

  const tousTranches = champs.length > 0 && champs.every((c) => choix[c.champ]);
  const toutChoisir = (v: 'mien' | 'serveur') => setChoix(Object.fromEntries(champs.map((c) => [c.champ, v])));

  const appliquer = async () => {
    if (!op) return;
    setEnvoi(true);
    try {
      await resoudreConflit(op.id, choix);
      onClose();
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <Modal
      open={!!op}
      onCancel={onClose}
      title={t('conflict.title')}
      width={860}
      footer={
        <Space wrap>
          <Button onClick={() => toutChoisir('serveur')}>{t('conflict.allServer')}</Button>
          <Button onClick={() => toutChoisir('mien')}>{t('conflict.allMine')}</Button>
          <Button type="primary" disabled={!tousTranches} loading={envoi} onClick={appliquer}
            style={{ background: BRAND.primaire, borderColor: BRAND.primaire, color: BRAND.encre }}>
            {t('conflict.apply')}
          </Button>
        </Space>
      }
    >
      <Alert type="info" showIcon message={t('conflict.intro')} style={{ marginBottom: 12, borderRadius: 8 }} />
      <Table<ConflitChamp>
        size="small"
        rowKey="champ"
        columns={colonnes}
        dataSource={champs}
        pagination={false}
        scroll={{ x: 'max-content' }}
      />
      {!tousTranches && (
        <Text type="secondary" style={{ display: 'block', marginTop: 8, fontSize: 12 }}>
          {t('conflict.pickAll')}
        </Text>
      )}
    </Modal>
  );
}
