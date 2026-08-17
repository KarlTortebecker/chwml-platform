import { Table, Button, Typography } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import type { TableProps, TablePaginationConfig } from 'antd';
import type { ColumnsType } from 'antd/es/table';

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
}: DataTableProps<T>) {
  return (
    <div>
      {onExportClick && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
          <Button icon={<DownloadOutlined />} size="small" onClick={onExportClick}>
            <Typography.Text style={{ fontSize: 13 }}>Exporter</Typography.Text>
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
                  `${range[0]}–${range[1]} sur ${total}`,
                pageSize: 20,
                ...pagination,
              }
        }
        size={size}
        onRow={onRow}
        rowClassName={rowClassName}
      />
    </div>
  );
}
