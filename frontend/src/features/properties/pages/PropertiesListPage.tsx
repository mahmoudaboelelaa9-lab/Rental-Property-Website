import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import { ApplyNowBanner } from "../../../components/ApplyNowBanner";
import {
  blockInvalidNumericKeys,
  MAX_NUMERIC_VALUE,
  MAX_ROOMS,
  validateNumberRange,
} from "../../../utils/validation";
import { amenitiesApi } from "../../amenities/api";
import type { Amenity } from "../../amenities/types";
import { propertiesApi } from "../api";
import type { PropertyItem } from "../types";

export const PropertiesListPage: React.FC = () => {
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filterError, setFilterError] = useState("");

  const [search, setSearch] = useState("");
  const [district, setDistrict] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [minRooms, setMinRooms] = useState("");
  const [amenityId, setAmenityId] = useState("");

  const fetchProperties = async () => {
    setFilterError("");

    const minPriceErr = validateNumberRange(minPrice, "Min price", 0, MAX_NUMERIC_VALUE);
    if (minPriceErr) {
      setFilterError(minPriceErr);
      return;
    }

    const maxPriceErr = validateNumberRange(maxPrice, "Max price", 0, MAX_NUMERIC_VALUE);
    if (maxPriceErr) {
      setFilterError(maxPriceErr);
      return;
    }

    if (minPrice.trim() && maxPrice.trim() && Number(minPrice) > Number(maxPrice)) {
      setFilterError("Min price cannot be greater than max price.");
      return;
    }

    const minRoomsErr = validateNumberRange(minRooms, "Min rooms", 0, MAX_ROOMS, {
      integer: true,
    });
    if (minRoomsErr) {
      setFilterError(minRoomsErr);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const data = await propertiesApi.browse({
        search: search.trim() || undefined,
        district: district.trim() || undefined,
        minPrice: minPrice.trim() !== "" ? Number(minPrice) : undefined,
        maxPrice: maxPrice.trim() !== "" ? Number(maxPrice) : undefined,
        minRooms: minRooms.trim() !== "" ? Number(minRooms) : undefined,
        amenityId: amenityId ? Number(amenityId) : undefined,
      });
      setProperties(data.items);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load available properties."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    amenitiesApi.getAll().then(setAmenities).catch(() => {});
    fetchProperties();
  }, []);

  const handleReset = () => {
    setSearch("");
    setDistrict("");
    setMinPrice("");
    setMaxPrice("");
    setMinRooms("");
    setAmenityId("");
    setFilterError("");
    setLoading(true);
    propertiesApi
      .browse()
      .then((res) => setProperties(res.items))
      .catch((err) => setError(extractErrorMessage(err, "Failed to load properties.")))
      .finally(() => setLoading(false));
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Explore Available Properties</h2>
          <p className="subtitle">Search verified rental units across districts</p>
        </div>
      </div>

      <ApplyNowBanner />

      <div className="card" style={{ marginBottom: "1.5rem" }}>
        {filterError && <div className="alert alert-error">{filterError}</div>}
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            fetchProperties();
          }}
        >
          <div className="filter-grid">
            <input
              placeholder="Search address, district, description, or landlord..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <input
              placeholder="District (e.g., Maadi)"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
            />
            <input
              type="number"
              min={0}
              max={MAX_NUMERIC_VALUE}
              step="0.01"
              placeholder="Min Price (0 - 1,000,000)"
              value={minPrice}
              onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
              onChange={(e) => setMinPrice(e.target.value)}
            />
            <input
              type="number"
              min={0}
              max={MAX_NUMERIC_VALUE}
              step="0.01"
              placeholder="Max Price (0 - 1,000,000)"
              value={maxPrice}
              onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
              onChange={(e) => setMaxPrice(e.target.value)}
            />
            <input
              type="number"
              min={0}
              max={MAX_ROOMS}
              step={1}
              placeholder="Min Rooms (0 - 20)"
              value={minRooms}
              onKeyDown={(e) => blockInvalidNumericKeys(e, false)}
              onChange={(e) => setMinRooms(e.target.value)}
            />
            <select value={amenityId} onChange={(e) => setAmenityId(e.target.value)}>
              <option value="">Any Amenity</option>
              {amenities.map((a) => (
                <option key={a.amenityId} value={a.amenityId}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
          <div className="action-row" style={{ marginTop: "0.75rem" }}>
            <button type="submit" className="btn btn-primary">
              Apply Filters
            </button>
            <button type="button" className="btn btn-outline" onClick={handleReset}>
              Reset
            </button>
          </div>
        </form>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <p>Loading properties...</p>
      ) : properties.length === 0 ? (
        <div className="card">
          <p className="subtitle" style={{ margin: 0 }}>
            No available properties match your current criteria.
          </p>
        </div>
      ) : (
        <div className="property-grid">
          {properties.map((p) => (
            <div key={p.propertyId} className="card property-card">
              <div className="property-card-top">
                <span className="district-tag">{p.district}</span>
                <span className="rating-pill">
                  ★ {p.avgRating.toFixed(1)} ({p.reviewCount})
                </span>
              </div>

              <h3 style={{ margin: "0.5rem 0 0.25rem" }}>{p.address}</h3>
              <div className="property-price">
                {p.price.toLocaleString()} EGP <span>/ month</span>
              </div>

              <p className="subtitle" style={{ margin: "0.5rem 0" }}>
                {p.roomsCount} Rooms · {p.bathroomsCount} Baths · {p.size} m²
              </p>

              <p className="field-hint" style={{ marginBottom: "0.75rem" }}>
                Landlord: <strong>{p.landlordName}</strong>
              </p>

              {p.amenities.length > 0 && (
                <div className="amenity-pills" style={{ marginBottom: "1rem" }}>
                  {p.amenities.slice(0, 4).map((a) => (
                    <span key={a.amenityId} className="amenity-pill">
                      {a.name}
                    </span>
                  ))}
                  {p.amenities.length > 4 && (
                    <span className="amenity-pill">+{p.amenities.length - 4} more</span>
                  )}
                </div>
              )}

              <Link
                to={`/properties/${p.propertyId}`}
                className="btn btn-primary full-width"
                style={{ textAlign: "center", display: "block", marginTop: "auto" }}
              >
                View Details
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
