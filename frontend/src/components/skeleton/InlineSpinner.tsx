import React from "react";
import styles from "./InlineSpinner.module.css";

interface InlineSpinnerProps {
  label?: string;
}

export const InlineSpinner: React.FC<InlineSpinnerProps> = ({ label }) => (
  <span className={styles.spinner} aria-hidden={!label} aria-label={label} />
);
