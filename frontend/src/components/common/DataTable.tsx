import React from "react";
import { EmptyState } from "./EmptyState";
import { Pagination } from "./Pagination";
import { TableSkeleton } from "../skeleton/TableSkeleton";
import styles from "./DataTable.module.css";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  sortKey?: string;
  align?: "left" | "right";
  render: (row: T) => React.ReactNode;
}

interface DataTableProps<T> {
  rows: readonly T[];
  columns: readonly DataTableColumn<T>[];
  rowKey: (row: T, index: number) => string;
  loading?: boolean;
  isFetching?: boolean;
  emptyTitle?: string;
  emptyMessage?: string;
  sortBy?: string;
  sortDir?: "asc" | "desc";
  onSort?: (sortKey: string) => void;
  groupBy?: (row: T) => string;
  pagination?: {
    page: number;
    totalPages: number;
    totalCount: number;
    pageSize: number;
    onPageChange: (page: number) => void;
    onPageSizeChange?: (size: number) => void;
  };
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  loading = false,
  isFetching = false,
  emptyTitle = "No records found",
  emptyMessage = "No records match the current filters.",
  sortBy,
  sortDir = "desc",
  onSort,
  groupBy,
  pagination,
}: DataTableProps<T>): React.ReactElement {
  const groupedRows = React.useMemo(() => {
    if (!groupBy) {
      return rows.map((row, index) => ({
        row,
        index,
        groupHeader: null as string | null,
      }));
    }

    const buckets = new Map<string, Array<{ row: T; index: number }>>();
    rows.forEach((row, index) => {
      const groupLabel = groupBy(row);
      const existing = buckets.get(groupLabel);
      if (existing) {
        existing.push({ row, index });
      } else {
        buckets.set(groupLabel, [{ row, index }]);
      }
    });

    const result: Array<{ row: T; index: number; groupHeader: string | null }> = [];
    buckets.forEach((items, groupLabel) => {
      items.forEach(({ row, index }, itemIdx) => {
        result.push({
          row,
          index,
          groupHeader: itemIdx === 0 ? groupLabel : null,
        });
      });
    });

    return result;
  }, [rows, groupBy]);

  if (loading) {
    return (
      <TableSkeleton
        rows={6}
        columns={Math.max(3, Math.min(8, columns.length))}
        label="Loading report records..."
      />
    );
  }

  if (rows.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyMessage} />;
  }

  return (
    <div className={styles.wrapper} style={isFetching ? { opacity: 0.78 } : undefined}>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              {columns.map((col) => {
                const isSorted = col.sortKey && sortBy === col.sortKey;
                const alignClass = col.align === "right" ? styles.alignRight : undefined;
                return (
                  <th key={col.key} className={alignClass}>
                    {col.sortKey && onSort ? (
                      <button
                        type="button"
                        className={styles.thBtn}
                        onClick={() => onSort(col.sortKey!)}
                      >
                        <span>{col.header}</span>
                        <span className={styles.sortIndicator} aria-hidden="true">
                          {isSorted ? (sortDir === "asc" ? "▲" : "▼") : "⇅"}
                        </span>
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {groupedRows.map(({ row, index, groupHeader }) => (
              <React.Fragment key={rowKey(row, index)}>
                {groupHeader !== null && (
                  <tr className={styles.groupRow}>
                    <td colSpan={columns.length}>{groupHeader}</td>
                  </tr>
                )}
                <tr>
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={col.align === "right" ? styles.alignRight : undefined}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>

      {pagination && (
        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          totalCount={pagination.totalCount}
          pageSize={pagination.pageSize}
          onPageChange={pagination.onPageChange}
          onPageSizeChange={pagination.onPageSizeChange}
        />
      )}
    </div>
  );
}