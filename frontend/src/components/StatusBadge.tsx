import React from "react";

interface Props {
  status: string;
  title?: string;
}

export const StatusBadge: React.FC<Props> = ({ status, title }) => {
  const slug = status.toLowerCase().replace(/\s+/g, "-");
  return (
    <span className={`status-badge status-${slug}`} title={title}>
      {status}
    </span>
  );
};
