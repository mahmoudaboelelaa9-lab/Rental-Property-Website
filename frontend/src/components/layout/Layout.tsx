import React from "react";
import styles from "./Layout.module.css";

interface LayoutProps {
  banner?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export const Layout: React.FC<LayoutProps> = ({ banner, children, className }) => {
  return (
    <div className={className ? `${styles.layoutContainer} ${className}` : styles.layoutContainer}>
      {banner && <div className={styles.bannerSlot}>{banner}</div>}
      <div className={styles.body}>{children}</div>
    </div>
  );
};
