import React, { useEffect, useMemo, useState } from "react";
import { extractErrorMessage } from "../../../api/axiosClient";
import { marketplaceApi } from "../api";
import type { ServicePackage } from "../types";

export const TenantBrowseServicesPage: React.FC = () => {
  const [packages, setPackages] = useState<ServicePackage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [search, setSearch] = useState("");

  const fetchCatalog = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await marketplaceApi.getActiveCatalog();
      setPackages(data);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load service catalog."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCatalog();
  }, []);

  const categories = useMemo(
    () =>
      Array.from(new Set(packages.map((p) => p.serviceCategory))).sort((a, b) =>
        a.localeCompare(b)
      ),
    [packages]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return packages.filter((p) => {
      if (selectedCategory && p.serviceCategory !== selectedCategory) return false;
      if (q) {
        const hay = `${p.title} ${p.serviceCategory} ${p.description ?? ""} ${p.estimatedTime ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [packages, selectedCategory, search]);

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Platform Service Catalog</h2>
          <p className="subtitle">
            Browse standardized maintenance, installation, and home-care packages available through Sakan
          </p>
        </div>
        <button type="button" className="btn btn-outline" onClick={fetchCatalog}>
          Refresh
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card" style={{ marginBottom: "1.25rem" }}>
        <div className="toolbar" style={{ marginBottom: categories.length > 0 ? "0.75rem" : 0 }}>
          <input
            type="text"
            placeholder="Search services by title, category, or description..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {selectedCategory && (
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setSelectedCategory("")}
            >
              Show All
            </button>
          )}
        </div>

        {categories.length > 0 && (
          <div className="category-pill-row">
            <button
              type="button"
              className={`category-pill${selectedCategory === "" ? " active" : ""}`}
              onClick={() => setSelectedCategory("")}
            >
              All ({packages.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`category-pill${selectedCategory === cat ? " active" : ""}`}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <div className="card">
          <p>Loading available service packages...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="card">
          <p className="subtitle" style={{ margin: 0 }}>
            No active service packages match your filter.
          </p>
        </div>
      ) : (
        <div className="property-grid">
          {filtered.map((pkg) => (
            <div key={pkg.packageId} className="card property-card">
              <div className="property-card-top">
                <span className="district-tag">{pkg.serviceCategory}</span>
                {pkg.estimatedTime && (
                  <span className="field-hint">Est. {pkg.estimatedTime}</span>
                )}
              </div>

              <h3 className="property-title">{pkg.title}</h3>

              <div className="property-price">
                {pkg.price.toLocaleString()} EGP <span>/ package</span>
              </div>

              <p className="property-desc">
                {pkg.description || "Standardized platform service package."}
              </p>

              <div className="property-card-footer">
                <span className="field-hint">Read-only catalog reference</span>
                <span className="status-badge status-available">Available</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
