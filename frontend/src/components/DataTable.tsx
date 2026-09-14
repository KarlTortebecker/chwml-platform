import { Table, Button, Typography } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import type { TableProps, TablePaginationConfig } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useTranslation } from 'react-i18next';

export interface ExportColumn<T> {
  label: string;
  value: (row: T) => string | number | null | undefined;
}

interface DataTableProps<T extends object> {
  columns: ColumnsType<T>;
  dataSource: T[];
  loading?: boolean;
  rowKey: string | ((r: T) => string);
  pagination?: TablePaginationConfig | false;
  /** Called when user clicks the Export button — parent opens its own ExportModal */
  onExportClick?: () => void;
  size?: TableProps<T>['size'];
  onRow?: TableProps<T>['onRow'];
  rowClassName?: TableProps<T>['rowClassName'];
  /** Tri serveur : le parent reçoit le `sorter` AntD et interroge son API. */
  onChange?: TableProps<T>['onChange'];
}

export function DataTable<T extends object>({
  columns,
  dataSource,
  loading,
  rowKey,
  pagination,
  onExportClick,
  size = 'middle',
  onRow,
  rowClassName,
  onChange,
}: DataTableProps<T>) {
  const { t } = useTranslation('common');
  return (
    <div>
      {onExportClick && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
          <Button icon={<DownloadOutlined />} size="small" onClick={onExportClick}>
            <Typography.Text style={{ fontSize: 13 }}>{t('actions.export')}</Typography.Text>
          </Button>
        </div>
      )}
      <Table<T>
        columns={columns}
        dataSource={dataSource}
        loading={loading}
        rowKey={rowKey}
        scroll={{ x: 'max-content' }}
        pagination={
          pagination === false
            ? false
            : {
                showSizeChanger: true,
                pageSizeOptions: ['10', '20', '50', '100'],
                showTotal: (total, range) =>
                  t('table.total', { from: range[0], to: range[1], total }),
                pageSize: 20,
                ...pagination,
              }
        }
        size={size}
        onRow={onRow}
        rowClassName={rowClassName}
        onChange={onChange}
      />
    </div>
  );
}
