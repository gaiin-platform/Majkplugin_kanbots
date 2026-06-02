/**
 * DataTable Component
 *
 * A feature-rich data table with sorting, filtering, and CSV export.
 * Based on patterns from the main application's MarkdownTable component.
 */

import React, { useState, useMemo, useCallback } from 'react';
import {
  Table,
  TableHeader,
  TableColumn,
  TableBody,
  TableRow,
  TableCell,
  Input,
  Button,
  Chip,
  Tooltip,
  Spinner,
  Pagination
} from '@heroui/react';

/** Sort direction type */
type SortDirection = 'asc' | 'desc' | null;

/** Column definition for DataTable */
export interface DataTableColumn<T> {
  /** Unique key for the column (matches data property name) */
  key: keyof T | string;
  /** Display label for column header */
  label: string;
  /** Whether column is sortable (default: true) */
  sortable?: boolean;
  /** Custom render function for cell content */
  render?: (value: any, row: T, index: number) => React.ReactNode;
  /** Column width (CSS value) */
  width?: string;
  /** Alignment */
  align?: 'start' | 'center' | 'end';
}

/** Props for DataTable */
export interface DataTableProps<T extends Record<string, any>> {
  /** Column definitions */
  columns: DataTableColumn<T>[];
  /** Data rows */
  data: T[];
  /** Loading state */
  loading?: boolean;
  /** Row key extractor */
  getRowKey?: (row: T, index: number) => string;
  /** Enable search/filter input */
  searchable?: boolean;
  /** Search placeholder text */
  searchPlaceholder?: string;
  /** Enable CSV export button */
  exportable?: boolean;
  /** Export filename (without extension) */
  exportFilename?: string;
  /** Enable pagination */
  paginated?: boolean;
  /** Rows per page (default: 10) */
  rowsPerPage?: number;
  /** Empty state message */
  emptyMessage?: string;
  /** Custom empty state content */
  emptyContent?: React.ReactNode;
  /** On row click handler */
  onRowClick?: (row: T, index: number) => void;
  /** Additional className for the container */
  className?: string;
  /** Compact mode */
  compact?: boolean;
  /** Selection mode */
  selectionMode?: 'none' | 'single' | 'multiple';
  /** Selected keys (controlled) */
  selectedKeys?: Set<string>;
  /** On selection change */
  onSelectionChange?: (keys: Set<string>) => void;
  /** Contract props to spread */
  contractProps?: Record<string, any>;
}

/**
 * DataTable - A feature-rich data table component
 */
export function DataTable<T extends Record<string, any>>({
  columns,
  data,
  loading = false,
  getRowKey = (row, index) => row.id?.toString() || index.toString(),
  searchable = true,
  searchPlaceholder = 'Search...',
  exportable = true,
  exportFilename = 'table_export',
  paginated = false,
  rowsPerPage = 10,
  emptyMessage = 'No data available',
  emptyContent,
  onRowClick,
  className = '',
  compact = false,
  selectionMode = 'none',
  selectedKeys,
  onSelectionChange,
  contractProps = {}
}: DataTableProps<T>) {
  // Search state
  const [searchText, setSearchText] = useState('');

  // Sort state
  const [sortColumn, setSortColumn] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);

  // Filter data based on search text
  const filteredData = useMemo(() => {
    if (!searchText.trim()) {
      return data;
    }

    const searchLower = searchText.toLowerCase();
    return data.filter(row =>
      columns.some(col => {
        const value = row[col.key as keyof T];
        if (value === null || value === undefined) return false;
        return String(value).toLowerCase().includes(searchLower);
      })
    );
  }, [data, searchText, columns]);

  // Sort filtered data
  const sortedData = useMemo(() => {
    if (sortColumn === null || sortDirection === null) {
      return filteredData;
    }

    return [...filteredData].sort((a, b) => {
      const aVal = a[sortColumn as keyof T];
      const bVal = b[sortColumn as keyof T];

      // Handle null/undefined
      if (aVal === null || aVal === undefined) return sortDirection === 'asc' ? -1 : 1;
      if (bVal === null || bVal === undefined) return sortDirection === 'asc' ? 1 : -1;

      // Try numeric comparison first
      const aNum = parseFloat(String(aVal));
      const bNum = parseFloat(String(bVal));

      if (!isNaN(aNum) && !isNaN(bNum)) {
        return sortDirection === 'asc' ? aNum - bNum : bNum - aNum;
      }

      // Fall back to string comparison
      return sortDirection === 'asc'
        ? String(aVal).localeCompare(String(bVal))
        : String(bVal).localeCompare(String(aVal));
    });
  }, [filteredData, sortColumn, sortDirection]);

  // Paginate data
  const paginatedData = useMemo(() => {
    if (!paginated) {
      return sortedData;
    }
    const start = (currentPage - 1) * rowsPerPage;
    return sortedData.slice(start, start + rowsPerPage);
  }, [sortedData, paginated, currentPage, rowsPerPage]);

  const totalPages = Math.ceil(sortedData.length / rowsPerPage);

  // Handle sort click
  const handleSort = useCallback((columnKey: string) => {
    const column = columns.find(c => c.key === columnKey);
    if (column?.sortable === false) return;

    if (sortColumn === columnKey) {
      // Cycle through: asc -> desc -> null
      if (sortDirection === 'asc') {
        setSortDirection('desc');
      } else if (sortDirection === 'desc') {
        setSortDirection(null);
        setSortColumn(null);
      }
    } else {
      setSortColumn(columnKey);
      setSortDirection('asc');
    }
  }, [columns, sortColumn, sortDirection]);

  // Handle CSV export
  const handleExport = useCallback(() => {
    const csvRows: string[] = [];

    // Add headers
    csvRows.push(columns.map(col => `"${col.label.replace(/"/g, '""')}"`).join(','));

    // Add data rows (use sorted/filtered data)
    sortedData.forEach(row => {
      const rowData = columns.map(col => {
        const value = row[col.key as keyof T];
        const strValue = value === null || value === undefined ? '' : String(value);
        return `"${strValue.replace(/"/g, '""')}"`;
      });
      csvRows.push(rowData.join(','));
    });

    const csvContent = csvRows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    // Create download link
    const link = document.createElement('a');
    link.href = url;
    link.download = `${exportFilename}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [columns, sortedData, exportFilename]);

  // Get sort icon for column
  const getSortIcon = (columnKey: string) => {
    if (sortColumn !== columnKey) {
      return (
        <svg className="w-3 h-3 text-default-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
        </svg>
      );
    }

    if (sortDirection === 'asc') {
      return (
        <svg className="w-3 h-3 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
        </svg>
      );
    }

    return (
      <svg className="w-3 h-3 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
      </svg>
    );
  };

  return (
    <div className={`space-y-3 ${className}`} {...contractProps}>
      {/* Toolbar: Search + Actions */}
      {(searchable || exportable) && (
        <div className="flex items-center gap-3">
          {searchable && (
            <Input
              placeholder={searchPlaceholder}
              value={searchText}
              onValueChange={setSearchText}
              startContent={
                <svg className="w-4 h-4 text-default-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              }
              classNames={{
                base: 'flex-1',
                input: 'text-sm',
              }}
              size="sm"
              isClearable
              onClear={() => setSearchText('')}
            />
          )}

          {exportable && (
            <Tooltip content="Download as CSV">
              <Button
                isIconOnly
                size="sm"
                variant="flat"
                onPress={handleExport}
                isDisabled={sortedData.length === 0}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
              </Button>
            </Tooltip>
          )}
        </div>
      )}

      {/* Stats (when filtering) */}
      {searchText && (
        <div className="text-xs text-default-500">
          Showing {sortedData.length} of {data.length} rows
        </div>
      )}

      {/* Table */}
      <Table
        aria-label="Data table"
        selectionMode={selectionMode}
        selectedKeys={selectedKeys}
        onSelectionChange={onSelectionChange as any}
        classNames={{
          base: 'max-w-full overflow-auto',
          table: 'min-w-full',
          th: 'bg-default-100 dark:bg-default-50/50 text-default-700 dark:text-default-600',
          td: compact ? 'py-2' : 'py-3',
          tr: onRowClick ? 'cursor-pointer hover:bg-default-100 dark:hover:bg-default-50/50' : '',
        }}
      >
        <TableHeader>
          {columns.map(column => (
            <TableColumn
              key={String(column.key)}
              align={column.align || 'start'}
              width={column.width}
              className={`${column.sortable !== false ? 'cursor-pointer hover:bg-default-200 dark:hover:bg-default-100 transition-colors' : ''}`}
              onClick={() => column.sortable !== false && handleSort(String(column.key))}
            >
              <div className="flex items-center gap-2">
                <span>{column.label}</span>
                {column.sortable !== false && getSortIcon(String(column.key))}
              </div>
            </TableColumn>
          ))}
        </TableHeader>
        <TableBody
          emptyContent={
            loading ? (
              <div className="flex flex-col items-center justify-center py-8">
                <Spinner size="lg" color="primary" />
                <span className="text-sm text-default-500 mt-2">Loading...</span>
              </div>
            ) : emptyContent || (
              <div className="flex flex-col items-center justify-center py-8">
                <svg className="w-12 h-12 text-default-300 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                </svg>
                <span className="text-sm text-default-500">{emptyMessage}</span>
              </div>
            )
          }
          isLoading={loading}
          loadingContent={<Spinner color="primary" />}
        >
          {paginatedData.map((row, rowIndex) => (
            <TableRow
              key={getRowKey(row, rowIndex)}
              onClick={() => onRowClick?.(row, rowIndex)}
            >
              {columns.map(column => (
                <TableCell key={String(column.key)}>
                  {column.render
                    ? column.render(row[column.key as keyof T], row, rowIndex)
                    : <span className="text-sm">{String(row[column.key as keyof T] ?? '')}</span>
                  }
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {/* Pagination */}
      {paginated && totalPages > 1 && (
        <div className="flex items-center justify-between px-2">
          <span className="text-xs text-default-500">
            Page {currentPage} of {totalPages} ({sortedData.length} total)
          </span>
          <Pagination
            total={totalPages}
            page={currentPage}
            onChange={setCurrentPage}
            size="sm"
            showControls
          />
        </div>
      )}
    </div>
  );
}

/**
 * Status badge for table cells
 */
export const StatusBadge: React.FC<{
  status: string;
  colorMap?: Record<string, 'success' | 'warning' | 'danger' | 'primary' | 'secondary' | 'default'>;
}> = ({ status, colorMap = {} }) => {
  const defaultColorMap: Record<string, 'success' | 'warning' | 'danger' | 'primary' | 'secondary' | 'default'> = {
    active: 'success',
    completed: 'success',
    success: 'success',
    pending: 'warning',
    processing: 'warning',
    warning: 'warning',
    error: 'danger',
    failed: 'danger',
    danger: 'danger',
    inactive: 'default',
    disabled: 'default',
    ...colorMap
  };

  const color = defaultColorMap[status.toLowerCase()] || 'default';

  return (
    <Chip size="sm" variant="flat" color={color}>
      {status}
    </Chip>
  );
};

/**
 * Value with icon for table cells
 */
export const ValueWithIcon: React.FC<{
  icon: React.ReactNode;
  value: React.ReactNode;
  iconBg?: string;
}> = ({ icon, value, iconBg = 'bg-default-100' }) => (
  <div className="flex items-center gap-2">
    <div className={`p-1.5 rounded-lg ${iconBg}`}>
      {icon}
    </div>
    <span className="text-sm font-medium">{value}</span>
  </div>
);

export default DataTable;
