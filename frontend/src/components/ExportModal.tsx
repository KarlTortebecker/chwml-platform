import { useEffect, useState } from 'react';
import {
  Modal, Form, Input, Select, Radio, Button, Progress,
  Typography, Space, Alert, Divider,
} from 'antd';
import { FileExcelOutlined, PrinterOutlined, SearchOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import type { ExportColumn } from './DataTable';
import { exportToExcel, printTable } from '../utils/exportHelpers';

const { Text } = Typography;

export interface ExportFilterField {
  key: string;
  label: string;
  type: 'text' | 'select';
  placeholder?: string;
  options?: { value: string; label: string }[];
}

interface ExportModalProps<T extends object> {
  open: boolean;
  onClose: () => void;
  title: string;
  filename: string;
  endpoint: string;
  exportColumns: ExportColumn<T>[];
  filterFields: ExportFilterField[];
  defaultFilters?: Record<string, string>;
  /** Key in API response that holds the array (default: 'data') */
  dataKey?: string;
  /** Key in API response that holds the total (default: 'total') */
  totalKey?: string;
  batchSize?: number;
}

type ExportFormat = 'excel' | 'print';

type ProgressState = { fetched: number; total: number } | null;

export function ExportModal<T extends object>({
  open,
  onClose,
  title,
  filename,
  endpoint,
  exportColumns,
  filterFields,
  defaultFilters = {},
  dataKey = 'data',
  totalKey = 'total',
  batchSize = 500,
}: ExportModalProps<T>) {
  const { t } = useTranslation('demandes');
  const [form] = Form.useForm();
  const [format, setFormat] = useState<ExportFormat>('excel');
  const [estimatedCount, setEstimatedCount] = useState<number | null>(null);
  const [progress, setProgress] = useState<ProgressState>(null);
  const [error, setError] = useState<string | null>(null);
  const isExporting = progress !== null;

  /* Pre-fill filters when modal opens */
  useEffect(() => {
    if (open) {
      form.setFieldsValue(defaultFilters);
      setProgress(null);
      setError(null);
      estimateCount(defaultFilters);
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const getCleanFilters = (values: Record<string, string>) =>
    Object.fromEntries(
      Object.entries(values).filter(([, v]) => v != null && v !== ''),
    );

  const estimateCount = async (filters: Record<string, string>) => {
    setEstimatedCount(null);
    try {
      const clean = getCleanFilters(filters);
      const { data } = await api.get<Record<string, unknown>>(endpoint, {
        params: { ...clean, page: 1, limit: 1 },
      });
      setEstimatedCount((data[totalKey] as number) ?? 0);
    } catch {
      setEstimatedCount(null);
    }
  };

  const fetchAll = async (filters: Record<string, string>): Promise<T[]> => {
    const clean = getCleanFilters(filters);
    const first = await api.get<Record<string, unknown>>(endpoint, {
      params: { ...clean, page: 1, limit: batchSize },
    });
    const total = (first.data[totalKey] as number) ?? 0;
    const all: T[] = [...((first.data[dataKey] as T[]) ?? [])];
    setProgress({ fetched: all.length, total });

    const pages = Math.ceil(total / batchSize);
    for (let p = 2; p <= pages; p++) {
      const { data } = await api.get<Record<string, unknown>>(endpoint, {
        params: { ...clean, page: p, limit: batchSize },
      });
      const batch = (data[dataKey] as T[]) ?? [];
      all.push(...batch);
      setProgress({ fetched: all.length, total });
    }
    return all;
  };

  const handleExport = async () => {
    setError(null);
    const values: Record<string, string> = form.getFieldsValue();
    try {
      const data = await fetchAll(values);
      if (format === 'excel') {
        exportToExcel(data, exportColumns, filename);
      } else {
        const subtitle = buildSubtitle(values);
        printTable(data, exportColumns, title, subtitle);
      }
      setProgress(null);
      onClose();
    } catch (e: unknown) {
      setProgress(null);
      setError((e as { message?: string })?.message ?? t('export.exportError'));
    }
  };

  const buildSubtitle = (values: Record<string, string>) => {
    const parts = filterFields
      .filter((f) => values[f.key])
      .map((f) => {
        if (f.type === 'select') {
          const opt = f.options?.find((o) => o.value === values[f.key]);
          return `${f.label} : ${opt?.label ?? values[f.key]}`;
        }
        return `${f.label} : "${values[f.key]}"`;
      });
    return parts.length ? parts.join(' | ') : undefined;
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
      width={520}
    >
      {!isExporting ? (
        <Form
          form={form}
          layout="vertical"
          onValuesChange={(_, all) => estimateCount(all)}
          style={{ marginTop: 8 }}
        >
          {/* Filtres */}
          <Text strong style={{ fontSize: 13, display: 'block', marginBottom: 10 }}>
            {t('export.filters')}
          </Text>
          <div style={{
            background: '#fafafa', borderRadius: 8, padding: '14px 14px 2px',
            marginBottom: 16, border: '1px solid #f0f0f0',
          }}>
            {filterFields.map((field) => (
              <Form.Item key={field.key} name={field.key} label={field.label} style={{ marginBottom: 10 }}>
                {field.type === 'text' ? (
                  <Input
                    placeholder={field.placeholder}
                    prefix={<SearchOutlined style={{ color: '#9ca3af' }} />}
                    allowClear
                  />
                ) : (
                  <Select
                    placeholder={field.placeholder ?? t('export.allOption', { label: field.label })}
                    allowClear
                    options={field.options}
                    style={{ width: '100%' }}
                  />
                )}
              </Form.Item>
            ))}
          </div>

          {/* Estimation */}
          <div style={{
            marginBottom: 16, padding: '8px 12px',
            background: '#f0faf6', borderRadius: 8, border: '1px solid #d1fae5',
          }}>
            <Text style={{ fontSize: 13, color: '#065f46' }}>
              {estimatedCount === null
                ? t('export.estimating')
                : t('export.matchCount', { count: estimatedCount })}
            </Text>
          </div>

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
                  <PrinterOutlined style={{ color: '#0d4f3c', fontSize: 16 }} />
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
              disabled={estimatedCount === 0}
              style={{ background: '#0d4f3c', borderColor: '#0d4f3c' }}
              icon={format === 'excel' ? <FileExcelOutlined /> : <PrinterOutlined />}
            >
              {format === 'excel' ? t('export.downloadExcel') : t('export.printOrSavePdf')}
            </Button>
          </div>
        </Form>
      ) : (
        /* Progress view */
        <div style={{ padding: '24px 0', textAlign: 'center' }}>
          <Text strong style={{ fontSize: 14, display: 'block', marginBottom: 20 }}>
            {t('export.exporting')}
          </Text>
          <Progress
            percent={pct}
            status="active"
            strokeColor="#0d4f3c"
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
