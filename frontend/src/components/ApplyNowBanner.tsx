import React from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

export const ApplyNowBanner: React.FC = () => {
  const { user } = useAuth();

  // Hide completely for guests, Landlords, Admins, etc.
  if (user?.role !== "Tenant") {
    return null;
  }

  return (
    <section
      className="card"
      style={{
        margin: "1.5rem 0",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: "1rem",
        flexWrap: "wrap",
        borderLeft: "4px solid var(--accent-primary)",
      }}
    >
      <div>
        <h2 style={{ margin: 0 }}>Ready to Move In? Apply Now</h2>
        <p className="subtitle" style={{ margin: "0.25rem 0 0" }}>
          Browse available properties and submit your rental application in minutes.
        </p>
      </div>

      <Link to="/applications" className="btn btn-primary">
        APPLY NOW
      </Link>
    </section>
  );
};
