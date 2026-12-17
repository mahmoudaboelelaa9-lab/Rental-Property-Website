import React from "react";
import { Skeleton, SkeletonRegion } from "./Skeleton";
import styles from "./FormSkeleton.module.css";

interface FormSkeletonProps {
  fields?: number;
  twoColumn?: boolean;
  label?: string;
}

export const FormSkeleton: React.FC<FormSkeletonProps> = ({
  fields = 6,
  twoColumn = true,
  label = "Loading form...",
}) => {
  return (
    <SkeletonRegion label={label}>
      <div className={styles.card}>
        <Skeleton width="42%" height={24} />
        <div className={`${styles.grid} ${twoColumn ? styles.twoCol : ""}`.trim()}>
          {Array.from({ length: fields }).map((_, index) => (
            <div key={index} className={styles.field}>
              <Skeleton width="38%" height={14} />
              <Skeleton width="100%" height={40} variant="rect" />
            </div>
          ))}
        </div>
        <div className={styles.actions}>
          <Skeleton width={150} height={40} variant="rect" />
          <Skeleton width={100} height={40} variant="rect" />
        </div>
      </div>
    </SkeletonRegion>
  );
};
