import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { PageSeo } from "../../components/common/PageSeo";
import { ROUTES } from "../../constants/routes";
import styles from "./NotFoundPage.module.css";

export const NotFoundPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className={styles.container}>
      <PageSeo title="Page Not Found" description="The requested page could not be found." />
      <div className={styles.card}>
        <span className={styles.codeBadge}>404 Not Found</span>
        <h1 className={styles.title}>Page Not Found</h1>
        <p className={styles.description}>
          The page you are looking for does not exist or may have moved.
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
