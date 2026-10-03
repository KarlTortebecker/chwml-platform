import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert, Button, Card, Col, Descriptions, Grid, List, Popconfirm, Progress, Row, Space, Tag, Typography, message,
} from 'antd';
import {
  CloudDownloadOutlined, CloudSyncOutlined, DeleteOutlined, ExclamationCircleOutlined, ReloadOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { db, ecrireKv, lireKv, type Operation } from '../offline/db';
import { useConnectivite } from '../offline/connectivity';
import { abandonnerOperation, useOperations } from '../offline/outbox';
import { CLE_ZONE, reessayer, synchroniser, useSynchro, type ResultatSynchro, type Zone } from '../offline/sync';
import { useLive } from '../offline/useLive';
import { useAuthStore } from '../store/auth.store';
import { ChampFiltreAscp, useFacettesGeo } from '../components/FiltresAscp';
import { ConflitModal } from '../components/ConflitModal';
import type { FiltresAscp } from '../utils/filtresAscp';
import { BRAND } from '../theme/brand';

const { Title, Text } = Typography;

const COULEUR_STATUT = { pending: 'blue', error: 'red', conflict: 'gold' } as const;

export function SynchronisationPage() {
  const ecrans = Grid.useBreakpoint();
  // Sur mobile, libellé au-dessus de la valeur : côte à côte, un libellé long écrase la valeur (une lettre par ligne).
  const dispositionDescriptions = ecrans.md ? 'horizontal' : 'vertical';
  const { t } = useTranslation('sync');
  const navigate = useNavigate();
  const userId = useAuthStore((s) => s.user?.id);
  const enLigne = useConnectivite((s) => s.enLigne);
  const { enCours, derniere, progression, revision } = useSynchro();
  const operations = useOperations(userId);

  const [zone, setZone] = useState<FiltresAscp>({});
  const [zoneEnregistree, setZoneEnregistree] = useState<Zone | null>(null);
  const [enConflit, setEnConflit] = useState<Operation | null>(null);

  const nbFiches = useLive(() => db.ascp.count(), [revision], 0);
  const refsLe = useLive(() => lireKv<number>('referentiels-telecharges').then((e) => e?.value ?? null), [revision], null);
  const noms = useLive(
    async () => {
      const fiches = await db.ascp.bulkGet(operations.map((o) => o.ascpId));
      return new Map(operations.map((o, i) => [o.id, fiches[i]?.nomComplet as string | undefined]));
    },
    [operations],
    new Map<string, string | undefined>(),
  );

  useEffect(() => {
    lireKv<Zone>(CLE_ZONE).then((e) => {
      if (e) {
        setZoneEnregistree(e.value);
        setZone({ region: e.value.region, departement: e.value.departement, district: e.value.district });
      }
    });
  }, []);

  const { facettes, chargement } = useFacettesGeo(zone, (patch) => setZone((z) => ({ ...z, ...patch })));

  const resumer = (r: ResultatSynchro) => {
    if (r.erreur) return message.error(`${t('result.failed')} ${r.erreur}`);
    if (r.sessionExpiree) return message.warning(t('result.expired'));
    if (r.horsLigne) return message.info(t('result.offline'));
    const lignes: string[] = [];
    if (r.envoyees) lignes.push(t('result.sent', { count: r.envoyees }));
    if (r.demandesCreees) lignes.push(t('result.requests', { count: r.demandesCreees }));
    if (r.telechargees) lignes.push(t('result.downloaded', { count: r.telechargees }));
    if (r.enConflit) lignes.push(t('result.conflicts', { count: r.enConflit }));
    if (r.enErreur) lignes.push(t('result.errors', { count: r.enErreur }));
    if (!lignes.length) return message.success(t('result.nothing'));
    (r.enConflit || r.enErreur ? message.warning : message.success)(lignes.join(' · '), 6);
  };

  const synchroniserMaintenant = async (options = {}) => resumer(await synchroniser(options));

  const enregistrerZone = async () => {
    if (!zone.region?.length && !zone.district?.length && !zone.departement?.length) {
      message.warning(t('page.zone.empty'));
      return;
    }
    const valeur: Zone = { region: zone.region, departement: zone.departement, district: zone.district };
    await ecrireKv(CLE_ZONE, valeur);
    setZoneEnregistree(valeur);
    message.success(t('page.zone.saved'));
    await synchroniserMaintenant({ referentiels: true });
  };

  const texteProgression = progression
    ? t(`page.progress.${progression.phase}`, { fait: progression.fait, total: progression.total ?? '?' })
    : null;
  const pourcent = progression?.total ? Math.round((progression.fait / progression.total) * 100) : undefined;

  const decrireZone = (z: Zone | null) => {
    const parties = [z?.region, z?.departement, z?.district].flatMap((v) => v ?? []);
    return parties.length ? parties.join(', ') : t('page.zone.none');
  };

  return (
    <div style={{ paddingBottom: 40 }}>
      <Title level={3} style={{ margin: '0 0 4px', color: '#111827' }}>{t('page.title')}</Title>
      <Text type="secondary" style={{ display: 'block', marginBottom: 16, fontSize: 13 }}>{t('page.subtitle')}</Text>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={10}>
          <Card title={t('page.state.title')} style={{ borderRadius: 12, height: '100%' }}>
            <Descriptions column={1} size="small" colon={false} layout={dispositionDescriptions}>
              <Descriptions.Item label={t('page.state.connection')}>
                <Tag color={enLigne ? 'green' : 'gold'}>{enLigne ? t('status.online') : t('status.offline')}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label={t('page.state.lastSync')}>
                {derniere ? dayjs(derniere).format('DD/MM/YYYY HH:mm') : t('page.state.never')}
              </Descriptions.Item>
              <Descriptions.Item label={t('page.state.localCopy')}>{nbFiches.toLocaleString('fr-FR')}</Descriptions.Item>
              <Descriptions.Item label={t('page.state.queue')}>{operations.length}</Descriptions.Item>
            </Descriptions>
            {!enLigne && <Alert type="warning" showIcon message={t('page.state.offlineHint')} style={{ margin: '12px 0', borderRadius: 8 }} />}
            {enCours && progression && (
              <div style={{ margin: '12px 0' }}>
                <Text style={{ fontSize: 13 }}>{texteProgression}</Text>
                <Progress percent={pourcent} status="active" showInfo={pourcent !== undefined} strokeColor={BRAND.primaire} />
              </div>
            )}
            <Button
              type="primary" icon={<CloudSyncOutlined />} loading={enCours} disabled={!enLigne}
              onClick={() => synchroniserMaintenant()} block
              style={{ background: BRAND.primaire, borderColor: BRAND.primaire, color: BRAND.encre, marginTop: 8 }}
            >
              {t('page.state.syncNow')}
            </Button>
          </Card>
        </Col>

        <Col xs={24} lg={14}>
          <Card title={t('page.zone.title')} style={{ borderRadius: 12, height: '100%' }}>
            <Text type="secondary" style={{ display: 'block', marginBottom: 12, fontSize: 13 }}>{t('page.zone.description')}</Text>
            <Row gutter={[12, 10]}>
              {(['region', 'departement', 'district'] as const).map((champ) => (
                <Col key={champ} xs={24} sm={8}>
                  <ChampFiltreAscp
                    champ={champ} filtres={zone} avecLibelle
                    onChange={(patch) => setZone((z) => ({ ...z, ...patch }))}
                    facettes={facettes} chargementGeo={chargement}
                  />
                </Col>
              ))}
            </Row>
            <Space wrap style={{ marginTop: 14 }}>
              <Button type="primary" icon={<CloudDownloadOutlined />} disabled={!enLigne || enCours} onClick={enregistrerZone}
                style={{ background: BRAND.primaire, borderColor: BRAND.primaire, color: BRAND.encre }}>
                {t('page.zone.save')}
              </Button>
              <Button icon={<ReloadOutlined />} disabled={!enLigne || enCours}
                onClick={() => synchroniserMaintenant({ referentiels: true, telecharger: false })}>
                {t('page.zone.refreshReferentials')}
              </Button>
            </Space>
            {!enLigne && <Text type="secondary" style={{ display: 'block', marginTop: 8, fontSize: 12 }}>{t('page.zone.requiresOnline')}</Text>}
            <Descriptions column={1} size="small" colon={false} layout={dispositionDescriptions} style={{ marginTop: 14 }}>
              <Descriptions.Item label={t('page.zone.current')}>{decrireZone(zoneEnregistree)}</Descriptions.Item>
              <Descriptions.Item label={t('page.zone.referentials')}>
                {refsLe ? t('page.zone.referentialsDone', { date: dayjs(refsLe).format('DD/MM/YYYY HH:mm') }) : t('page.zone.referentialsNone')}
              </Descriptions.Item>
            </Descriptions>
          </Card>
        </Col>

        <Col xs={24}>
          <Card title={`${t('page.queue.title')} (${operations.length})`} style={{ borderRadius: 12 }}>
            <List
              dataSource={operations}
              locale={{ emptyText: t('page.queue.empty') }}
              renderItem={(op) => {
                const nom = (op.payload.nomComplet as string | undefined) ?? noms.get(op.id) ?? t('page.queue.unnamed');
                return (
                  <List.Item
                    key={op.id}
                    actions={[
                      op.statut === 'conflict' && (
                        <Button key="resoudre" type="primary" size="small" icon={<ExclamationCircleOutlined />} onClick={() => setEnConflit(op)}>
                          {t('page.queue.resolve')}
                        </Button>
                      ),
                      op.statut === 'error' && (
                        <Button key="retry" size="small" icon={<ReloadOutlined />} disabled={!enLigne} onClick={() => reessayer(op.id)}>
                          {t('page.queue.retry')}
                        </Button>
                      ),
                      <Popconfirm
                        key="abandon" title={t('page.queue.abandonTitle')} description={t('page.queue.abandonHelp')}
                        okButtonProps={{ danger: true }} okText={t('page.queue.abandon')}
                        onConfirm={() => abandonnerOperation(op.id)}
                      >
                        <Button size="small" danger type="text" icon={<DeleteOutlined />}>{t('page.queue.abandon')}</Button>
                      </Popconfirm>,
                    ].filter(Boolean)}
                  >
                    <List.Item.Meta
                      title={
                        <Space wrap size={6}>
                          <a onClick={() => navigate(`/agents/${op.ascpId}`)}>{nom}</a>
                          <Tag>{op.type === 'CREATE' ? t('page.queue.create') : t('page.queue.update')}</Tag>
                          <Tag color={COULEUR_STATUT[op.statut]}>{t(`page.queue.status.${op.statut}`)}</Tag>
                        </Space>
                      }
                      description={
                        <>
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            {t('page.queue.since', { date: dayjs(op.creeLe).format('DD/MM/YYYY HH:mm') })}
                          </Text>
                          {op.erreur && <div style={{ color: '#c22127', fontSize: 13 }}>{op.erreur}</div>}
                        </>
                      }
                    />
                  </List.Item>
                );
              }}
            />
          </Card>
        </Col>
      </Row>

      <ConflitModal op={enConflit} onClose={() => setEnConflit(null)} />
    </div>
  );
}
