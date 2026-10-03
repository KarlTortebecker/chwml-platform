import { useCallback, useEffect, useState } from 'react';
import {
  Alert, Button, Card, Drawer, Form, Grid, Input, InputNumber, Modal,
  Progress, Radio, Select, Space, Table, Tag, Typography, message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  BranchesOutlined, CloseOutlined, EyeOutlined, MergeCellsOutlined,
  ReloadOutlined, ScanOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { api } from '../lib/api';
import { useAuthStore } from '../store/auth.store';
import { libelleChamp } from '../components/DiffAvantApres';
import { BRAND } from '../theme/brand';

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;
const { TextArea } = Input;

type StatutDoublon = 'DETECTE' | 'CONFIRME' | 'REJETE' | 'FUSIONNE';

interface FicheBreve {
  id: string;
  codeAscp: string | null;
  nomComplet: string;
  prenom: string | null;
  sexe: string | null;
  dateNaissance: string | null;
  telephone: string | null;
  numeroCNI: string | null;
  adresse?: { region?: string | null } | null;
  statutFonctionnel: string | null;
  valide: boolean;
  createdAt: string;
}

interface Doublon {
  id: string;
  ascpAId: string;
  ascpBId: string;
  ascpA: FicheBreve;
  ascpB: FicheBreve;
  scoreSimilarite: number | null;
  criteresCompares: string | null;
  statut: StatutDoublon;
  conserveId: string | null;
  commentaire: string | null;
  dateDetection: string;
  traitePar: { nom: string | null; prenom: string | null; email: string } | null;
}

const STATUTS: { value: StatutDoublon; label: string; couleur: string }[] = [
  { value: 'DETECTE', label: 'À examiner', couleur: 'gold' },
  { value: 'CONFIRME', label: 'Confirmé', couleur: 'gold' },
  { value: 'FUSIONNE', label: 'Fusionné', couleur: 'green' },
  { value: 'REJETE', label: 'Écarté', couleur: 'default' },
];

const meta = (s: StatutDoublon) => STATUTS.find((x) => x.value === s) ?? STATUTS[0];

/** Champs comparés côte à côte dans le tiroir d'examen. */
const CHAMPS_COMPARES: (keyof FicheBreve)[] = [
  'codeAscp', 'nomComplet', 'prenom', 'sexe', 'dateNaissance',
  'telephone', 'numeroCNI', 'statutFonctionnel',
];

const valeurLisible = (f: FicheBreve, champ: keyof FicheBreve): string => {
  const v = f[champ];
  if (v === null || v === undefined || v === '') return '—';
  if (champ === 'dateNaissance') return dayjs(String(v)).format('DD/MM/YYYY');
  return String(v);
};

const couleurScore = (s: number) => (s >= 0.8 ? '#c22127' : s >= 0.65 ? '#f5c400' : BRAND.vert);

/**
 * Dédoublonnage du registre — §10 « Gestion des ASC », exigence obligatoire :
 * « détecter, proposer et traiter les doublons d'ASC ».
 *
 * La fusion est irréversible du point de vue de l'utilisateur : la fiche
 * absorbée quitte le registre courant. L'écran impose donc de comparer les
 * deux fiches champ par champ et de désigner explicitement celle qui reste.
 */
export function DoublonsPage() {
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { hasPermission } = useAuthStore();
  const peutTraiter = hasPermission('DOUBLON_MERGE');

  const [lignes, setLignes] = useState<Doublon[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [chargement, setChargement] = useState(false);
  const [statut, setStatut] = useState<StatutDoublon | undefined>('DETECTE');

  const [selection, setSelection] = useState<Doublon | null>(null);
  const [conserveId, setConserveId] = useState<string | undefined>();
  const [commentaire, setCommentaire] = useState('');
  const [enCours, setEnCours] = useState(false);

  const [balayageOuvert, setBalayageOuvert] = useState(false);
  const [seuil, setSeuil] = useState(0.5);
  const [balayageEnCours, setBalayageEnCours] = useState(false);

  const charger = useCallback(async () => {
    setChargement(true);
    try {
      const { data } = await api.get('/ascp/doublons', {
        params: { statut, page, limit },
      });
      setLignes(data.data);
      setTotal(data.total);
    } catch {
      message.error('Impossible de charger la file des doublons');
      setLignes([]);
      setTotal(0);
    } finally {
      setChargement(false);
    }
  }, [statut, page, limit]);

  useEffect(() => {
    charger();
  }, [charger]);

  const lancerBalayage = async () => {
    setBalayageEnCours(true);
    try {
      const { data } = await api.post('/ascp/doublons/detecter', { seuil });
      message.success(
        `Balayage terminé : ${data.nouvelles} nouvelle(s) paire(s), ${data.actualisees} actualisée(s), ${data.ignorees} déjà tranchée(s)`,
        6,
      );
      setBalayageOuvert(false);
      setStatut('DETECTE');
      setPage(1);
      charger();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      message.error(msg ?? 'Le balayage a échoué');
    } finally {
      setBalayageEnCours(false);
    }
  };

  const ouvrir = (d: Doublon) => {
    setSelection(d);
    // Par défaut, la fiche la plus ancienne : elle porte en général le code
    // ASCp déjà diffusé sur le terrain.
    setConserveId(
      dayjs(d.ascpA.createdAt).isBefore(dayjs(d.ascpB.createdAt)) ? d.ascpAId : d.ascpBId,
    );
    setCommentaire('');
  };

  const traiter = async (action: 'fusionner' | 'rejeter') => {
    if (!selection) return;
    if (action === 'fusionner' && !conserveId) {
      message.error('Désignez la fiche à conserver');
      return;
    }
    setEnCours(true);
    try {
      await api.patch(`/ascp/doublons/${selection.id}/${action}`, {
        ...(action === 'fusionner' ? { conserveId } : {}),
        commentaire: commentaire || undefined,
      });
      message.success(
        action === 'fusionner'
          ? 'Fiches fusionnées — la fiche absorbée quitte le registre courant'
          : 'Paire écartée : deux personnes différentes',
      );
      setSelection(null);
      charger();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      message.error(msg ?? 'Le traitement a échoué');
    } finally {
      setEnCours(false);
    }
  };

  const colonnes: ColumnsType<Doublon> = [
    {
      title: 'Score',
      dataIndex: 'scoreSimilarite',
      width: 110,
      render: (s: number | null) => {
        const pct = Math.round((s ?? 0) * 100);
        return (
          <Progress
            type="circle"
            size={44}
            percent={pct}
            format={() => `${pct}%`}
            strokeColor={couleurScore(s ?? 0)}
          />
        );
      },
    },
    {
      title: 'Fiches rapprochées',
      key: 'fiches',
      render: (_, d) => (
        <div style={{ fontSize: 13 }}>
          <div><Text strong>{d.ascpA.nomComplet}</Text> <Text type="secondary">{d.ascpA.codeAscp}</Text></div>
          <div><Text strong>{d.ascpB.nomComplet}</Text> <Text type="secondary">{d.ascpB.codeAscp}</Text></div>
        </div>
      ),
    },
    {
      title: 'Critères concordants',
      dataIndex: 'criteresCompares',
      responsive: ['lg'],
      render: (c: string | null) => (
        <Space size={4} wrap>
          {(c ?? '').split(',').filter(Boolean).map((critere) => (
            <Tag key={critere} color="blue">{libelleChamp(critere)}</Tag>
          ))}
        </Space>
      ),
    },
    {
      title: 'Statut',
      dataIndex: 'statut',
      width: 120,
      render: (s: StatutDoublon) => <Tag color={meta(s).couleur}>{meta(s).label}</Tag>,
    },
    {
      title: 'Action',
      key: 'action',
      width: 90,
      align: 'right',
      render: (_, d) => (
        <Button size="small" icon={<EyeOutlined />} onClick={() => ouvrir(d)}>
          {isMobile ? '' : 'Examiner'}
        </Button>
      ),
    },
  ];

  const aTraiter = selection?.statut === 'DETECTE' || selection?.statut === 'CONFIRME';

  return (
    <div style={{ paddingBottom: 40 }}>
      <div style={{
        display: 'flex', justifyContent: 'space-between',
        alignItems: 'flex-start', gap: 12, marginBottom: 20, flexWrap: 'wrap',
      }}>
        <div>
          <Title level={3} style={{ margin: 0, fontSize: isMobile ? 20 : 24 }}>
            <BranchesOutlined style={{ marginRight: 8 }} />
            Doublons
          </Title>
          <Text type="secondary" style={{ fontSize: 13 }}>
            Cahier des charges §10 — détecter, proposer et traiter les doublons d'ASCp
          </Text>
        </div>
        <Space wrap>
          <Button icon={<ReloadOutlined />} onClick={charger}>Actualiser</Button>
          <Button
            type="primary"
            icon={<ScanOutlined />}
            onClick={() => setBalayageOuvert(true)}
            style={{ background: BRAND.primaire, borderColor: BRAND.primaire, color: BRAND.encre }}
          >
            Lancer un balayage
          </Button>
        </Space>
      </div>

      <Card style={{ borderRadius: 12, border: '1px solid #f3f4f6' }}
        styles={{ body: { padding: isMobile ? 16 : 24 } }}>
        <Space wrap style={{ marginBottom: 16 }}>
          <Select
            placeholder="Statut"
            allowClear
            style={{ width: 180 }}
            value={statut}
            onChange={(v) => { setStatut(v); setPage(1); }}
            options={STATUTS.map((s) => ({ value: s.value, label: s.label }))}
          />
        </Space>

        <Table<Doublon>
          dataSource={lignes}
          columns={colonnes}
          rowKey="id"
          loading={chargement}
          size="middle"
          scroll={{ x: 'max-content' }}
          locale={{
            emptyText:
              statut === 'DETECTE'
                ? 'Aucun doublon en attente. Lancez un balayage pour analyser le registre.'
                : 'Aucune paire pour ce statut',
          }}
          pagination={{
            current: page, pageSize: limit, total,
            showSizeChanger: true, pageSizeOptions: ['10', '20', '50', '100'],
            showTotal: (t, [d, f]) => `${d}–${f} sur ${t}`,
            onChange: (p, l) => { setPage(p); setLimit(l); },
          }}
        />
      </Card>

      {/* ── Tiroir d'examen ── */}
      <Drawer
        title="Examen du doublon"
        open={Boolean(selection)}
        onClose={() => setSelection(null)}
        width={isMobile ? '100%' : 720}
      >
        {selection && (
          <>
            <Alert
              type={(selection.scoreSimilarite ?? 0) >= 0.8 ? 'warning' : 'info'}
              showIcon
              style={{ marginBottom: 16, borderRadius: 10 }}
              message={`Score de similarité : ${Math.round((selection.scoreSimilarite ?? 0) * 100)} %`}
              description={
                <>Critères concordants : {(selection.criteresCompares ?? '—')
                  .split(',').filter(Boolean).map(libelleChamp).join(', ') || '—'}</>
              }
            />

            <Radio.Group
              value={conserveId}
              onChange={(e) => setConserveId(e.target.value)}
              disabled={!aTraiter || !peutTraiter}
              style={{ width: '100%' }}
            >
              <Table
                size="small"
                pagination={false}
                rowKey="champ"
                dataSource={CHAMPS_COMPARES.map((champ) => ({
                  champ,
                  a: valeurLisible(selection.ascpA, champ),
                  b: valeurLisible(selection.ascpB, champ),
                }))}
                columns={[
                  { title: 'Champ', dataIndex: 'champ', width: 150,
                    render: (c: string) => <Text strong style={{ fontSize: 13 }}>{libelleChamp(c)}</Text> },
                  {
                    title: <Radio value={selection.ascpAId}>Conserver cette fiche</Radio>,
                    dataIndex: 'a',
                    render: (v: string, l: { a: string; b: string }) => (
                      <span style={{ fontSize: 13, fontWeight: l.a !== l.b ? 600 : 400,
                        color: l.a !== l.b ? '#8a6d00' : undefined }}>{v}</span>
                    ),
                  },
                  {
                    title: <Radio value={selection.ascpBId}>Conserver cette fiche</Radio>,
                    dataIndex: 'b',
                    render: (v: string, l: { a: string; b: string }) => (
                      <span style={{ fontSize: 13, fontWeight: l.a !== l.b ? 600 : 400,
                        color: l.a !== l.b ? '#8a6d00' : undefined }}>{v}</span>
                    ),
                  },
                ]}
              />
            </Radio.Group>

            <div style={{ marginTop: 16 }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                Les valeurs divergentes sont surlignées. La fusion rattache les
                catégories, activités, formations, dotations et zones de la fiche
                absorbée à la fiche conservée ; les champs d'état civil ne sont
                pas fusionnés automatiquement — corrigez la fiche conservée avant
                de fusionner si nécessaire.
              </Text>
            </div>

            {aTraiter && peutTraiter ? (
              <>
                <Form.Item label="Commentaire" style={{ marginTop: 16 }}>
                  <TextArea
                    rows={2}
                    value={commentaire}
                    onChange={(e) => setCommentaire(e.target.value)}
                    placeholder="Ce qui a motivé la décision — utile au prochain opérateur"
                  />
                </Form.Item>
                <Space>
                  <Button
                    type="primary"
                    icon={<MergeCellsOutlined />}
                    loading={enCours}
                    onClick={() =>
                      Modal.confirm({
                        title: 'Fusionner ces deux fiches ?',
                        content:
                          "La fiche non retenue quittera le registre courant. Elle reste consultable et l'opération est tracée dans le journal d'audit, mais l'action n'est pas annulable depuis l'interface.",
                        okText: 'Fusionner',
                        cancelText: 'Annuler',
                        okButtonProps: { danger: true },
                        onOk: () => traiter('fusionner'),
                      })
                    }
                    style={{ background: BRAND.primaire, borderColor: BRAND.primaire, color: BRAND.encre }}
                  >
                    Fusionner
                  </Button>
                  <Button icon={<CloseOutlined />} loading={enCours} onClick={() => traiter('rejeter')}>
                    Ce sont deux personnes différentes
                  </Button>
                </Space>
              </>
            ) : (
              <div style={{ marginTop: 16 }}>
                <Text type="secondary" style={{ fontSize: 13 }}>
                  {!peutTraiter
                    ? "Vous n'avez pas le droit de traiter les doublons."
                    : `Paire déjà traitée (${meta(selection.statut).label.toLowerCase()})${
                        selection.commentaire ? ` — « ${selection.commentaire} »` : ''
                      }`}
                </Text>
              </div>
            )}
          </>
        )}
      </Drawer>

      {/* ── Balayage ── */}
      <Modal
        title="Balayer le registre"
        open={balayageOuvert}
        onCancel={() => setBalayageOuvert(false)}
        onOk={lancerBalayage}
        confirmLoading={balayageEnCours}
        okText="Lancer"
        cancelText="Annuler"
        okButtonProps={{ style: { background: BRAND.primaire, borderColor: BRAND.primaire, color: BRAND.encre } }}
      >
        <p style={{ fontSize: 13 }}>
          Le rapprochement combine la similarité du nom et du prénom avec les
          concordances exactes de téléphone, de date de naissance et de numéro
          de CNI. Une paire déjà tranchée ne revient pas dans la file.
        </p>
        <Form.Item label="Seuil de score" style={{ marginBottom: 0 }}>
          <InputNumber
            min={0.1}
            max={1}
            step={0.05}
            value={seuil}
            onChange={(v) => setSeuil(v ?? 0.5)}
            style={{ width: 120 }}
          />
          <div style={{ fontSize: 12, color: '#6b7280', marginTop: 6 }}>
            Plus le seuil est bas, plus la file contient de candidats — et de
            faux positifs à écarter à la main.
          </div>
        </Form.Item>
      </Modal>
    </div>
  );
}
