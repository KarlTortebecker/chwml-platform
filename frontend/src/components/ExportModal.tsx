import { useEffect, useState, type ReactNode } from 'react';
import {
  Modal, Radio, Button, Progress, Typography, Space, Alert, Divider, Checkbox, Row, Col,
} from 'antd';
import { FileExcelOutlined, PrinterOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import type { ExportColumn } from './DataTable';
import { exportToExcel, printTable } from '../utils/exportHelpers';
import { BRAND } from '../theme/brand';

const { Text } = Typography;

/** Colonne exportable, cochable dans la fenêtre d'export. */
export interface ExportColumnChoix<T> extends ExportColumn<T> {
  key: string;
  /** Cochée à l'ouverture (les colonnes secondaires restent à cocher à la main). */
  defaultSelected?: boolean;
}

interface ExportModalProps<T extends object, F> {
  open: boolean;
  onClose: () => void;
  title: string;
  filename: string;
  endpoint: string;
  exportColumns: ExportColumnChoix<T>[];
  /** État de départ des filtres à l'ouverture (ceux de la liste en cours). */
  initialFilters: F;
  /** Contrôles de filtre ; `setValue` reçoit une fonction pour fusionner sans écraser. */
  renderFilters: (ctx: { value: F; setValue: (fn: (prev: F) => F) => void }) => ReactNode;
  /** État -> paramètres de requête (l'API rejette tout paramètre inconnu). */
  toParams: (value: F) => Record<string, string>;
  /** Résumé des filtres pour l'en-tête de l'impression. */
  describe?: (value: F) => string | undefined;
  /** Key in API response that holds the array (default: 'data') */
  dataKey?: string;
  /** Key in API response that holds the total (default: 'total') */
  totalKey?: string;
  batchSize?: number;
}

type ExportFormat = 'excel' | 'print';

type ProgressState = { fetched: number; total: number } | null;

export function ExportModal<T extends object, F>({
  open,
  onClose,
  title,
  filename,
  endpoint,
  exportColumns,
  initialFilters,
  renderFilters,
  toParams,
  describe,
  dataKey = 'data',
  totalKey = 'total',
  batchSize = 500,
}: ExportModalProps<T, F>) {
  const { t } = useTranslation('demandes');
  const [valeur, setValeur] = useState<F>(initialFilters);
  const [colonnes, setColonnes] = useState<string[]>([]);
  const [format, setFormat] = useState<ExportFormat>('excel');
  const [estimatedCount, setEstimatedCount] = useState<number | null>(null);
  const [progress, setProgress] = useState<ProgressState>(null);
  const [error, setError] = useState<string | null>(null);
  const isExporting = progress !== null;

  /* À l'ouverture : reprendre les filtres de la liste et les colonnes par défaut. */
  useEffect(() => {
    if (open) {
      setValeur(initialFilters);
      setColonnes(exportColumns.filter((c) => c.defaultSelected !== false).map((c) => c.key));
      setProgress(null);
      setError(null);
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Nombre de fiches concernées, recalculé (avec délai) à chaque changement de filtre. */
  useEffect(() => {
    if (!open) return;
    setEstimatedCount(null);
    let annule = false;
    const minuteur = setTimeout(async () => {
      try {
        const { data } = await api.get<Record<string, unknown>>(endpoint, {
          params: { ...toParams(valeur), page: 1, limit: 1 },
        });
        if (!annule) setEstimatedCount((data[totalKey] as number) ?? 0);
      } catch {
        if (!annule) setEstimatedCount(null);
      }
    }, 300);
    return () => {
      annule = true;
      clearTimeout(minuteur);
    };
  }, [open, valeur]); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchAll = async (): Promise<T[]> => {
    const params = toParams(valeur);
    const first = await api.get<Record<string, unknown>>(endpoint, {
      params: { ...params, page: 1, limit: batchSize },
    });
    const total = (first.data[totalKey] as number) ?? 0;
    const all: T[] = [...((first.data[dataKey] as T[]) ?? [])];
    setProgress({ fetched: all.length, total });

    const pages = Math.ceil(total / batchSize);
    for (let p = 2; p <= pages; p++) {
      const { data } = await api.get<Record<string, unknown>>(endpoint, {
        params: { ...params, page: p, limit: batchSize },
      });
      const batch = (data[dataKey] as T[]) ?? [];
      all.push(...batch);
      setProgress({ fetched: all.length, total });
    }
    return all;
  };

  const handleExport = async () => {
    setError(null);
    // Ordre des colonnes = ordre de déclaration, quel que soit l'ordre des clics.
    const choisies = exportColumns.filter((c) => colonnes.includes(c.key));
    try {
      const data = await fetchAll();
      if (format === 'excel') {
        exportToExcel(data, choisies, filename);
      } else {
        printTable(data, choisies, title, describe?.(valeur));
      }
      setProgress(null);
      onClose();
    } catch (e: unknown) {
      setProgress(null);
      setError((e as { message?: string })?.message ?? t('export.exportError'));
    }
  };

  const pct = progress
    ? Math.round((progress.fetched / Math.max(progress.total, 1)) * 100)
    : 0;

  return (
    <Modal
      open={open}
      onCancel={isExporting ? undefined : onClose}
      closable={!isExporting}
      maskClosable={!isExporting}
      title={
        <Space>
          <span>{t('export.title', { title })}</span>
        </Space>
      }
      footer={null}
      width={860}
      styles={{ body: { maxHeight: '72vh', overflowY: 'auto', paddingRight: 4 } }}
    >
      {!isExporting ? (
        <div style={{ marginTop: 8 }}>
          {/* Filtres */}
          <Text strong style={{ fontSize: 13, display: 'block', marginBottom: 10 }}>
            {t('export.filters')}
          </Text>
          <div style={{
            background: '#fafafa', borderRadius: 8, padding: 14,
            marginBottom: 16, border: '1px solid #f0f0f0',
          }}>
            {renderFilters({ value: valeur, setValue: setValeur })}
          </div>

          {/* Estimation */}
          <div style={{
            marginBottom: 16, padding: '8px 12px',
            background: '#e8f5ee', borderRadius: 8, border: '1px solid #c5e6d1',
          }}>
            <Text style={{ fontSize: 13, color: BRAND.vertFonce }}>
              {estimatedCount === null
                ? t('export.estimating')
                : t('export.matchCount', { count: estimatedCount })}
            </Text>
          </div>

          {/* Colonnes */}
          <Text strong style={{ fontSize: 13, display: 'block', marginBottom: 10 }}>
            {t('export.columns')}
          </Text>
          <Checkbox.Group
            value={colonnes}
            onChange={(v) => setColonnes(v as string[])}
            style={{ width: '100%', marginBottom: 4 }}
          >
            <Row gutter={[8, 6]}>
              {exportColumns.map((c) => (
                <Col key={c.key} xs={12} sm={8}>
                  <Checkbox value={c.key}>{c.label}</Checkbox>
                </Col>
              ))}
            </Row>
          </Checkbox.Group>

          <Divider style={{ margin: '12px 0' }} />

          {/* Format */}
          <Text strong style={{ fontSize: 13, display: 'block', marginBottom: 10 }}>
            {t('export.format')}
          </Text>
          <Radio.Group
            value={format}
            onChange={(e) => setFormat(e.target.value)}
            style={{ width: '100%', marginBottom: 16 }}
          >
            <Space direction="vertical" style={{ width: '100%' }} size={8}>
              <Radio value="excel">
                <Space>
                  <FileExcelOutlined style={{ color: '#217346', fontSize: 16 }} />
                  <span>
                    <strong>{t('export.excelLabel')}</strong>
                    <Text type="secondary" style={{ fontSize: 12, marginLeft: 8 }}>
                      {t('export.excelDescription')}
                    </Text>
                  </span>
                </Space>
              </Radio>
              <Radio value="print">
                <Space>
                  <PrinterOutlined style={{ color: BRAND.primaireTexte, fontSize: 16 }} />
                  <span>
                    <strong>{t('export.printLabel')}</strong>
                    <Text type="secondary" style={{ fontSize: 12, marginLeft: 8 }}>
                      {t('export.printDescription')}
                    </Text>
                  </span>
                </Space>
              </Radio>
            </Space>
          </Radio.Group>

          {error && (
            <Alert title={error} type="error" style={{ marginBottom: 12 }} showIcon />
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={onClose}>{t('common:actions.cancel')}</Button>
            <Button
              type="primary"
              onClick={handleExport}
              disabled={estimatedCount === 0 || colonnes.length === 0}
              style={{ background: BRAND.primaire, borderColor: BRAND.primaire, color: BRAND.encre }}
              icon={format === 'excel' ? <FileExcelOutlined /> : <PrinterOutlined />}
            >
              {format === 'excel' ? t('export.downloadExcel') : t('export.printOrSavePdf')}
            </Button>
          </div>
        </div>
      ) : (
        /* Progress view */
        <div style={{ padding: '24px 0', textAlign: 'center' }}>
          <Text strong style={{ fontSize: 14, display: 'block', marginBottom: 20 }}>
            {t('export.exporting')}
          </Text>
          <Progress
            percent={pct}
            status="active"
            strokeColor={BRAND.primaire}
            style={{ marginBottom: 12 }}
          />
          <Text type="secondary" style={{ fontSize: 13 }}>
            {t('export.recordsFetched', {
              fetched: progress!.fetched.toLocaleString('fr-FR'),
              total: progress!.total.toLocaleString('fr-FR'),
            })}
          </Text>
        </div>
      )}
    </Modal>
  );
}
