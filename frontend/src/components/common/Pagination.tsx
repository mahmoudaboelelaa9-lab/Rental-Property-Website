import React from "react";
import styles from "./Pagination.module.css";

interface PaginationProps {
  page: number;
  totalPages: number;
  totalCount: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange?: (nextPageSize: number) => void;
  pageSizeOptions?: number[];
}

export const Pagination: React.FC<PaginationProps> = ({
  page,
  totalPages,
  totalCount,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50, 100],
}) => {
  if (totalCount <= 0) return null;

  const safeTotalPages = Math.max(1, totalPages);
  const startItem = (page - 1) * pageSize + 1;
  const endItem = Math.min(totalCount, page * pageSize);

  const windowStart = Math.max(1, page - 2);
  const windowEnd = Math.min(safeTotalPages, windowStart + 4);
  const adjustedStart = Math.max(1, windowEnd - 4);
  const pages: number[] = [];
  for (let p = adjustedStart; p <= windowEnd; p += 1) {
    pages.push(p);
  }

  return (
    <nav className={styles.wrapper} aria-label="Pagination">
      <div className={styles.summary}>
        Showing <strong>{startItem}</strong>–<strong>{endItem}</strong> of{" "}
        <strong>{totalCount}</strong>
      </div>

      <div className={styles.controls}>
        {onPageSizeChange && (
          <select
            aria-label="Items per page"
            className={styles.pageSizeSelect}
            value={pageSize}
            onChange={(e) => onPageSizeChange(Math.min(100, Number(e.target.value)))}
          >
            {pageSizeOptions
              .filter((opt) => opt <= 100)
              .map((opt) => (
                <option key={opt} value={opt}>
                  {opt} / page
                </option>
              ))}
          </select>
        )}

        <button
          type="button"
          className={styles.pageBtn}
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Prev
        </button>

        {pages.map((p) => (
          <button
            key={p}
            type="button"
            className={p === page ? `${styles.pageBtn} ${styles.pageBtnActive}` : styles.pageBtn}
            aria-current={p === page ? "page" : undefined}
            onClick={() => onPageChange(p)}
          >
            {p}
          </button>
        ))}

        <button
          type="button"
          className={styles.pageBtn}
          disabled={page >= safeTotalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </button>
      </div>
    </nav>
  );
};
