import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert, Button, Card, Col, Grid, Progress, Radio, Row, Segmented, Space, Statistic,
  Switch, Table, Tag, Typography, Upload, message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { DownloadOutlined, InboxOutlined, PlayCircleOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import { BRAND } from '../theme/brand';
import { useAuthStore } from '../store/auth.store';

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

type Mode = 'UPSERT' | 'CREATION' | 'MISE_A_JOUR';
type Resultat = 'CREE' | 'MIS_A_JOUR' | 'IGNORE' | 'REJETE';
type StatutImport = 'EN_COURS' | 'TERMINE' | 'ECHEC';

interface LigneRapport { ligne: number; resultat: Resultat; message: string }

interface Lot {
  id: string;
  nomFichier: string;
  mode: Mode;
  simulation: boolean;
  valider: boolean;
  statut: StatutImport;
  total: number;
  traitees: number;
  creees: number;
  misesAJour: number;
  inchangees: number;
  ignorees: number;
  rejetees: number;
  avertissements: number;
  rapport?: LigneRapport[];
  rapportTronque?: boolean;
  colonnesReconnues?: string[];
  colonnesIgnorees?: string[];
  erreur?: string | null;
  createdAt: string;
  termineLe: string | null;
}

const COULEUR_RESULTAT: Record<Resultat, string> = {
  CREE: 'green',
  MIS_A_JOUR: 'blue',
  IGNORE: 'default',
  REJETE: 'red',
};

const INTERVALLE_SUIVI_MS = 1500;

function messageErreur(err: unknown, defaut: string): string {
  const reponse = (err as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
  if (Array.isArray(reponse)) return reponse.join(' ; ');
  return reponse ?? defaut;
}

/** Télécharge un fichier protégé par le jeton : un simple lien ne porte pas l'en-tête d'autorisation. */
async function telecharger(chemin: string, nom: string) {
  const { data } = await api.get<Blob>(chemin, { responseType: 'blob' });
  const url = URL.createObjectURL(data);
  const lien = document.createElement('a');
  lien.href = url;
  lien.download = nom;
  lien.click();
  URL.revokeObjectURL(url);
}

export function ImportAgentsPage() {
  const { t } = useTranslation('import');
  const screens = useBreakpoint();
  const isMobile = !screens.md;

  const [fichier, setFichier] = useState<File | null>(null);
  const [mode, setMode] = useState<Mode>('UPSERT');
  const [simulation, setSimulation] = useState(true);
  const [valider, setValider] = useState(false);
  const peutValider = useAuthStore((e) => e.hasPermission('ASCP_VALIDATE'));
  const [lot, setLot] = useState<Lot | null>(null);
  const [lancement, setLancement] = useState(false);
  const [historique, setHistorique] = useState<Lot[]>([]);
  const [filtre, setFiltre] = useState<Resultat | 'TOUT'>('TOUT');
  const minuteur = useRef<ReturnType<typeof setTimeout> | null>(null);

  const chargerHistorique = useCallback(() => {
    api.get<Lot[]>('/ascp/import').then((r) => setHistorique(r.data)).catch(() => undefined);
  }, []);

  useEffect(() => {
    chargerHistorique();
    return () => {
      if (minuteur.current) clearTimeout(minuteur.current);
    };
  }, [chargerHistorique]);

  /** Relit le lot tant qu'il est en cours, puis une dernière fois pour le rapport complet. */
  const suivre = useCallback((id: string) => {
    const tour = async () => {
      try {
        const { data } = await api.get<Lot>(`/ascp/import/${id}`);
        setLot(data);
        if (data.statut === 'EN_COURS') {
          minuteur.current = setTimeout(tour, INTERVALLE_SUIVI_MS);
        } else {
          chargerHistorique();
        }
      } catch {
        minuteur.current = setTimeout(tour, INTERVALLE_SUIVI_MS * 2);
      }
    };
    void tour();
  }, [chargerHistorique]);

  const lancer = async (simuler: boolean) => {
    if (!fichier) return;
    const formulaire = new FormData();
    formulaire.append('fichier', fichier);
    formulaire.append('mode', mode);
    formulaire.append('simulation', String(simuler));
    formulaire.append('valider', String(valider));
    setLancement(true);
    setFiltre('TOUT');
    try {
      const { data } = await api.post<Lot>('/ascp/import', formulaire);
      setLot(data);
      suivre(data.id);
    } catch (err) {
      message.error(messageErreur(err, t('errors.launch')));
    } finally {
      setLancement(false);
    }
  };

  const enCours = lot?.statut === 'EN_COURS';
  const rapport = (lot?.rapport ?? []).filter((l) => filtre === 'TOUT' || l.resultat === filtre);

  const colonnesRapport: ColumnsType<LigneRapport> = [
    { title: t('report.line'), dataIndex: 'ligne', width: 90, sorter: (a, b) => a.ligne - b.ligne },
    {
      title: t('report.result'),
      dataIndex: 'resultat',
      width: 130,
      render: (r: Resultat) => <Tag color={COULEUR_RESULTAT[r]}>{t(`result.${r}`)}</Tag>,
    },
    { title: t('report.message'), dataIndex: 'message' },
  ];

  const colonnesHistorique: ColumnsType<Lot> = [
    { title: t('history.file'), dataIndex: 'nomFichier', ellipsis: true },
    { title: t('history.date'), dataIndex: 'createdAt', width: 150, render: (d: string) => dayjs(d).format('DD/MM/YYYY HH:mm') },
    { title: t('history.mode'), dataIndex: 'mode', width: 190, render: (m: Mode) => t(`options.mode.${m}`) },
    {
      title: t('history.status'),
      dataIndex: 'statut',
      width: 150,
      render: (s: StatutImport, l) => (
        <Space size={4}>
          <Tag color={s === 'TERMINE' ? 'green' : s === 'ECHEC' ? 'red' : 'processing'}>{t(`status.${s}`)}</Tag>
          {l.simulation && <Tag>{t('history.simulation')}</Tag>}
          {l.valider && <Tag color="gold">{t('history.validated')}</Tag>}
        </Space>
      ),
    },
    {
      title: t('history.counts'),
      key: 'chiffres',
      width: 230,
      render: (_: unknown, l) => (
        <Text type="secondary">
          {l.creees} / {l.misesAJour} / {l.inchangees} / {l.ignorees} / <Text type="danger">{l.rejetees}</Text>
        </Text>
      ),
    },
  ];

  return (
    <div style={{ maxWidth: 1100 }}>
      <Title level={isMobile ? 4 : 3} style={{ marginBottom: 4 }}>{t('title')}</Title>
      <Text type="secondary">{t('subtitle')}</Text>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={12}>
          <Card title={t('file.title')} style={{ height: '100%' }}>
            <Upload.Dragger
              accept=".csv,.xlsx"
              maxCount={1}
              beforeUpload={(f) => { setFichier(f); return false; }}
              onRemove={() => setFichier(null)}
              fileList={fichier ? [{ uid: '1', name: fichier.name, status: 'done' }] : []}
              disabled={enCours}
            >
              <p className="ant-upload-drag-icon"><InboxOutlined style={{ color: BRAND.primaire }} /></p>
              <p className="ant-upload-text">{t('file.drop')}</p>
              <p className="ant-upload-hint">{t('file.hint')}</p>
            </Upload.Dragger>
            <Button
              type="link"
              icon={<DownloadOutlined />}
              style={{ paddingLeft: 0, marginTop: 8 }}
              onClick={() => telecharger('/ascp/import/modele', 'modele-import-agents.csv').catch(() => message.error(t('errors.download')))}
            >
              {t('file.model')}
            </Button>
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card title={t('options.title')} style={{ height: '100%' }}>
            <Radio.Group
              value={mode}
              onChange={(e) => setMode(e.target.value as Mode)}
              disabled={enCours}
              style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
            >
              {(['UPSERT', 'CREATION', 'MISE_A_JOUR'] as Mode[]).map((m) => (
                <Radio key={m} value={m}>{t(`options.mode.${m}`)}</Radio>
              ))}
            </Radio.Group>
            <Text type="secondary" style={{ display: 'block', margin: '8px 0 16px', fontSize: 12 }}>
              {t('options.modeHelp')}
            </Text>
            <Space align="start">
              <Switch checked={simulation} onChange={setSimulation} disabled={enCours} />
              <div>
                <Text strong>{t('options.simulation')}</Text>
                <br />
                <Text type="secondary" style={{ fontSize: 12 }}>{t('options.simulationHelp')}</Text>
              </div>
            </Space>
            {peutValider && (
              <>
                <Space align="start" style={{ marginTop: 16 }}>
                  <Switch checked={valider} onChange={setValider} disabled={enCours} />
                  <div>
                    <Text strong>{t('options.validate')}</Text>
                    <br />
                    <Text type="secondary" style={{ fontSize: 12 }}>{t('options.validateHelp')}</Text>
                  </div>
                </Space>
                {valider && (
                  <Alert type="warning" showIcon style={{ marginTop: 12 }} message={t('options.validateWarning')} />
                )}
              </>
            )}
            <div style={{ marginTop: 20 }}>
              <Button
                type="primary"
                size="large"
                icon={<PlayCircleOutlined />}
                disabled={!fichier || enCours}
                loading={lancement}
                onClick={() => lancer(simulation)}
                block={isMobile}
              >
                {simulation ? t('actions.simulate') : t('actions.run')}
              </Button>
            </div>
          </Card>
        </Col>
      </Row>

      {lot && (
        <Card title={t('progress.title')} style={{ marginTop: 16 }}>
          {lot.statut === 'ECHEC' ? (
            <Alert type="error" showIcon message={t('progress.failed', { erreur: lot.erreur ?? '' })} />
          ) : enCours ? (
            <>
              <Text>{t('progress.running', { done: lot.traitees, total: lot.total })}</Text>
              <Progress
                percent={lot.total ? Math.round((lot.traitees / lot.total) * 100) : 0}
                status="active"
                strokeColor={BRAND.primaire}
              />
            </>
          ) : (
            <Alert
              type={lot.rejetees ? 'warning' : 'success'}
              showIcon
              message={lot.simulation ? t('progress.doneSimulation') : t('progress.done')}
            />
          )}

          <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
            {(['creees', 'misesAJour', 'inchangees', 'ignorees', 'rejetees', 'avertissements'] as const).map((cle) => (
              <Col xs={12} md={8} lg={4} key={cle}>
                <Statistic
                  title={t(`counts.${cle}`)}
                  value={lot[cle]}
                  valueStyle={cle === 'rejetees' && lot.rejetees ? { color: BRAND.rougeTexte } : undefined}
                />
              </Col>
            ))}
          </Row>

          {!!lot.colonnesReconnues?.length && (
            <div style={{ marginTop: 16 }}>
              <Text type="secondary">{t('columns.recognised')} : </Text>
              {lot.colonnesReconnues.map((c) => <Tag key={c}>{t(`columns.names.${c}`, c)}</Tag>)}
            </div>
          )}
          {!!lot.colonnesIgnorees?.length && (
            <div style={{ marginTop: 8 }}>
              <Text type="secondary">{t('columns.ignored')} : </Text>
              {lot.colonnesIgnorees.map((c) => <Tag key={c} color="orange">{c}</Tag>)}
            </div>
          )}

          {lot.statut === 'TERMINE' && lot.simulation && lot.rejetees < lot.total && (
            <Button
              type="primary"
              style={{ marginTop: 16 }}
              icon={<PlayCircleOutlined />}
              disabled={!fichier}
              loading={lancement}
              onClick={() => lancer(false)}
              block={isMobile}
            >
              {t('actions.runReal')}
            </Button>
          )}

          {lot.statut === 'TERMINE' && (
            <div style={{ marginTop: 24 }}>
              <Space wrap style={{ marginBottom: 12, justifyContent: 'space-between', width: '100%' }}>
                <Title level={5} style={{ margin: 0 }}>{t('report.title')}</Title>
                <Space wrap>
                  <Segmented<Resultat | 'TOUT'>
                    value={filtre}
                    onChange={setFiltre}
                    options={[
                      { value: 'TOUT', label: t('report.filterAll') },
                      ...(['REJETE', 'IGNORE', 'CREE', 'MIS_A_JOUR'] as Resultat[]).map((r) => ({ value: r, label: t(`result.${r}`) })),
                    ]}
                  />
                  <Button
                    icon={<DownloadOutlined />}
                    onClick={() => telecharger(`/ascp/import/${lot.id}/rapport`, `rapport-import-${lot.id.slice(0, 8)}.csv`).catch(() => message.error(t('errors.download')))}
                  >
                    {t('report.download')}
                  </Button>
                </Space>
              </Space>
              {lot.rapportTronque && <Alert type="info" showIcon message={t('progress.truncated')} style={{ marginBottom: 12 }} />}
              <Table<LigneRapport>
                size="small"
                rowKey={(l) => `${l.ligne}-${l.resultat}`}
                columns={colonnesRapport}
                dataSource={rapport}
                pagination={{ pageSize: 20, showSizeChanger: false }}
                locale={{ emptyText: t('report.empty') }}
                scroll={{ x: 'max-content' }}
              />
            </div>
          )}
        </Card>
      )}

      <Card title={t('history.title')} style={{ marginTop: 16 }}>
        <Table<Lot>
          size="small"
          rowKey="id"
          columns={colonnesHistorique}
          dataSource={historique}
          pagination={false}
          locale={{ emptyText: t('history.empty') }}
          scroll={{ x: 'max-content' }}
          onRow={(l) => ({ onClick: () => { setLot(l); suivre(l.id); }, style: { cursor: 'pointer' } })}
        />
      </Card>
    </div>
  );
}
