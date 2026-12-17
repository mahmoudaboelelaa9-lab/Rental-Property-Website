import React from "react";
import { Skeleton, SkeletonRegion } from "./Skeleton";
import styles from "./CardGridSkeleton.module.css";

interface CardGridSkeletonProps {
  count?: number;
  variant?: "property" | "card" | "review";
  label?: string;
}

export const CardGridSkeleton: React.FC<CardGridSkeletonProps> = ({
  count = 6,
  variant = "property",
  label = "Loading items...",
}) => {
  if (variant === "review") {
    return (
      <SkeletonRegion label={label}>
        <div className={styles.list}>
          {Array.from({ length: count }).map((_, index) => (
            <div key={index} className={styles.card}>
              <div className={styles.footer}>
                <Skeleton width="32%" height={16} />
                <Skeleton width={64} height={20} variant="rect" />
              </div>
              <Skeleton width="90%" height={14} />
              <Skeleton width="65%" height={14} />
            </div>
          ))}
        </div>
      </SkeletonRegion>
    );
  }

  return (
    <SkeletonRegion label={label}>
      <div className={styles.grid}>
        {Array.from({ length: count }).map((_, index) => (
          <div key={index} className={styles.card}>
            {variant === "property" && <Skeleton width="100%" height={140} variant="rect" />}
            <Skeleton width="72%" height={20} />
            <Skeleton width="48%" height={14} />
            <Skeleton width="88%" height={14} />
            <div className={styles.footer}>
              <Skeleton width="34%" height={22} />
              <Skeleton width={96} height={32} variant="rect" />
            </div>
          </div>
        ))}
      </div>
    </SkeletonRegion>
  );
};
