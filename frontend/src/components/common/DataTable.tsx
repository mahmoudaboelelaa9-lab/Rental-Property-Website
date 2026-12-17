import React from "react";
import { Pagination } from "./Pagination";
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
  emptyMessage = "No records found.",
  sortBy,
  sortDir = "desc",
  onSort,
  groupBy,
  pagination,
}: DataTableProps<T>): React.ReactElement {
  if (loading) {
    return <p className={styles.emptyText}>Loading report data...</p>;
  }

  if (rows.length === 0) {
    return <p className={styles.emptyText}>{emptyMessage}</p>;
  }

  let lastGroup: string | null = null;

  return (
    <div className={styles.wrapper}>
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
                        <span className={styles.sortIndicator}>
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
            {rows.map((row, index) => {
              const currentGroup = groupBy ? groupBy(row) : null;
              const showGroupHeader = currentGroup !== null && currentGroup !== lastGroup;
              if (currentGroup !== null) {
                lastGroup = currentGroup;
              }

              return (
                <React.Fragment key={rowKey(row, index)}>
                  {showGroupHeader && (
                    <tr className={styles.groupRow}>
                      <td colSpan={columns.length}>{currentGroup}</td>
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
              );
            })}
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
