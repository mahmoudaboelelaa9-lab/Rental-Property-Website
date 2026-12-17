import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { PageSeo } from "../../components/common/PageSeo";
import { ROUTES } from "../../constants/routes";
import styles from "./ForbiddenPage.module.css";

export const ForbiddenPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className={styles.container}>
      <PageSeo title="Access Denied" description="You do not have permission to view this page." />
      <div className={styles.card}>
        <span className={styles.codeBadge}>403 Forbidden</span>
        <h1 className={styles.title}>Access Denied</h1>
        <p className={styles.description}>
          Your account role does not have permission to access this area. Return to an authorized
          section or browse available properties.
        </p>
        <div className={styles.actions}>
          <button type="button" className={styles.secondaryBtn} onClick={() => navigate(-1)}>
            Go Back
          </button>
          <Link to={ROUTES.PROPERTIES} className={styles.primaryBtn}>
            Explore Properties
          </Link>
        </div>
      </div>
    </div>
  );
};
