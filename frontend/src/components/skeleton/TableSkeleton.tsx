import React from "react";
import { Skeleton, SkeletonRegion } from "./Skeleton";
import styles from "./TableSkeleton.module.css";

interface TableSkeletonProps {
  rows?: number;
  columns?: number;
  showToolbar?: boolean;
  label?: string;
}

export const TableSkeleton: React.FC<TableSkeletonProps> = ({
  rows = 6,
  columns = 5,
  showToolbar = false,
  label = "Loading table records...",
}) => {
  const safeCols = Math.max(1, Math.min(10, columns));
  const colTemplate = { gridTemplateColumns: `repeat(${safeCols}, minmax(0, 1fr))` };

  return (
    <SkeletonRegion label={label}>
      <div className={styles.container}>
        {showToolbar && (
          <div className={styles.toolbar}>
            <Skeleton width={220} height={36} variant="rect" />
            <Skeleton width={150} height={36} variant="rect" />
            <Skeleton width={110} height={36} variant="rect" />
          </div>
        )}
        <div className={styles.headerRow} style={colTemplate}>
          {Array.from({ length: safeCols }).map((_, colIdx) => (
            <Skeleton key={colIdx} width="72%" height={14} />
          ))}
        </div>
        {Array.from({ length: rows }).map((_, rowIdx) => (
          <div key={rowIdx} className={styles.row} style={colTemplate}>
            {Array.from({ length: safeCols }).map((_, colIdx) => (
              <Skeleton key={colIdx} width={colIdx === 0 ? "88%" : "68%"} height={16} />
            ))}
          </div>
        ))}
      </div>
    </SkeletonRegion>
  );
};
