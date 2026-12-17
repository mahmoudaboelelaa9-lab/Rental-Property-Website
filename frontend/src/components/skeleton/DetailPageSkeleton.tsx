import React from "react";
import { Skeleton, SkeletonRegion } from "./Skeleton";
import { StatCardSkeleton } from "./StatCardSkeleton";
import styles from "./DetailPageSkeleton.module.css";

interface DetailPageSkeletonProps {
  showStats?: boolean;
  label?: string;
}

export const DetailPageSkeleton: React.FC<DetailPageSkeletonProps> = ({
  showStats = true,
  label = "Loading page details...",
}) => {
  return (
    <SkeletonRegion label={label}>
      <div className={styles.wrapper}>
        <div className={styles.banner}>
          <div className={styles.bannerLeft}>
            <Skeleton width={120} height={14} />
            <Skeleton width="52%" height={28} />
            <Skeleton width="38%" height={15} />
          </div>
          <Skeleton width={140} height={38} variant="rect" />
        </div>

        {showStats && <StatCardSkeleton count={3} />}

        <div className={styles.contentGrid}>
          <div className={styles.card}>
            <Skeleton width="36%" height={20} />
            <Skeleton width="100%" height={15} />
            <Skeleton width="92%" height={15} />
            <Skeleton width="84%" height={15} />
            <Skeleton width="100%" height={160} variant="rect" />
          </div>

          <div className={styles.card}>
            <Skeleton width="50%" height={20} />
            <Skeleton width="100%" height={14} />
            <Skeleton width="78%" height={14} />
            <Skeleton width="86%" height={14} />
            <Skeleton width="65%" height={14} />
          </div>
        </div>
      </div>
    </SkeletonRegion>
  );
};
