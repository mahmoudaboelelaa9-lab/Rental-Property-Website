import React from "react";
import styles from "./Skeleton.module.css";

export type SkeletonVariant = "text" | "rect" | "circle";

interface SkeletonProps {
  width?: string | number;
  height?: string | number;
  borderRadius?: string | number;
  variant?: SkeletonVariant;
  className?: string;
}

export const Skeleton: React.FC<SkeletonProps> = ({
  width = "100%",
  height = "1rem",
  borderRadius,
  variant = "text",
  className,
}) => {
  const inlineStyle: React.CSSProperties = {
    width: typeof width === "number" ? `${width}px` : width,
    height: typeof height === "number" ? `${height}px` : height,
    ...(borderRadius !== undefined
      ? { borderRadius: typeof borderRadius === "number" ? `${borderRadius}px` : borderRadius }
      : {}),
  };

  return (
    <span
      aria-hidden="true"
      className={`${styles.skeleton} ${styles[variant]} ${className ?? ""}`.trim()}
      style={inlineStyle}
    />
  );
};

interface SkeletonRegionProps {
  label?: string;
  className?: string;
  children: React.ReactNode;
}

export const SkeletonRegion: React.FC<SkeletonRegionProps> = ({
  label = "Loading content...",
  className,
  children,
}) => {
  return (
    <div role="status" aria-busy="true" className={`${styles.region} ${className ?? ""}`.trim()}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
};
