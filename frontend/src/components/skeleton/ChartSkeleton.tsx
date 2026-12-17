import React from "react";
import { Skeleton, SkeletonRegion } from "./Skeleton";
import styles from "./ChartSkeleton.module.css";

interface ChartSkeletonProps {
  height?: number;
  showKpis?: boolean;
  label?: string;
}

const BAR_HEIGHTS = ["48%", "76%", "62%", "90%", "54%", "70%", "82%"];

export const ChartSkeleton: React.FC<ChartSkeletonProps> = ({
  height = 240,
  showKpis = false,
  label = "Loading analytics chart...",
}) => {
  return (
    <SkeletonRegion label={label}>
      <div className={styles.wrapper}>
        {showKpis && (
          <div className={styles.kpiRow}>
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className={styles.kpiBox}>
                <Skeleton width="65%" height={12} />
                <Skeleton width="50%" height={20} />
              </div>
            ))}
          </div>
        )}
        <div className={styles.bars} style={{ height: `${height}px` }}>
          {BAR_HEIGHTS.map((barHeight, index) => (
            <Skeleton key={index} width="100%" height={barHeight} variant="rect" />
          ))}
        </div>
      </div>
    </SkeletonRegion>
  );
};
