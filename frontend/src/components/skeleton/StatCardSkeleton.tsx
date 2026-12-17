import React from "react";
import { Skeleton, SkeletonRegion } from "./Skeleton";
import styles from "./StatCardSkeleton.module.css";

interface StatCardSkeletonProps {
  count?: number;
  label?: string;
}

export const StatCardSkeleton: React.FC<StatCardSkeletonProps> = ({
  count = 4,
  label = "Loading summary metrics...",
}) => {
  return (
    <SkeletonRegion label={label}>
      <div className={styles.grid}>
        {Array.from({ length: count }).map((_, index) => (
          <div key={index} className={styles.card}>
            <Skeleton width="55%" height={14} />
            <Skeleton width="42%" height={28} />
            <Skeleton width="70%" height={12} />
          </div>
        ))}
      </div>
    </SkeletonRegion>
  );
};
