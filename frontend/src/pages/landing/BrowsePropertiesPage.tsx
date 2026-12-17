import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ApplyNowBanner } from "../../components/ApplyNowBanner";
import { SubBanner } from "../../components/banner/SubBanner";
import { StatCard } from "../../components/card/StatCard";
import { PageSeo } from "../../components/common/PageSeo";
import { Pagination } from "../../components/common/Pagination";
import { Layout } from "../../components/layout/Layout";
import { LongSection } from "../../components/section/LongSection";
import type { Amenity } from "../../features/amenities/types";
import { useAuthQuery } from "../../hooks/useAuthQuery";
import { AdminAmenityAPIs } from "../../services/apis/admin/AdminAmenityAPIs";
import { PropertyAPIs } from "../../services/apis/shared/PropertyAPIs";
import type { PropertySortOption } from "../../types/dtos/PropertySearchDtos";
import { formatCurrency } from "../../utils/Formatter";
import {
  blockInvalidNumericKeys,
  MAX_NUMERIC_VALUE,
  MAX_ROOMS,
  validateNumberRange,
} from "../../utils/validation";
import styles from "./BrowsePropertiesPage.module.css";

interface AppliedFilters {
  district: string;
  minPrice?: number;
  maxPrice?: number;
  minRooms?: number;
  amenityIds: number[];
  search: string;
  sortBy: PropertySortOption;
}

const DEFAULT_APPLIED: AppliedFilters = {
  district: "",
  amenityIds: [],
  search: "",
  sortBy: "rating",
};

export const BrowsePropertiesPage: React.FC = () => {
  const [districts, setDistricts] = useState<string[]>([]);
  const [amenities, setAmenities] = useState<Amenity[]>([]);

  // Draft form controls
  const [searchInput, setSearchInput] = useState("");
  const [districtInput, setDistrictInput] = useState("");
  const [minPriceInput, setMinPriceInput] = useState("");
  const [maxPriceInput, setMaxPriceInput] = useState("");
  const [minRoomsInput, setMinRoomsInput] = useState("");
  const [selectedAmenityIds, setSelectedAmenityIds] = useState<number[]>([]);
  const [filterError, setFilterError] = useState("");

  // Applied query state
  const [applied, setApplied] = useState<AppliedFilters>(DEFAULT_APPLIED);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);

  useEffect(() => {
    const controller = new AbortController();
    PropertyAPIs.getDistricts(controller.signal)
      .then(setDistricts)
      .catch(() => {});
    AdminAmenityAPIs.getAll(controller.signal)
      .then(setAmenities)
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const { data, loading, error, refetch } = useAuthQuery(
    (signal) =>
      PropertyAPIs.searchAvailable(
        {
          district: applied.district || undefined,
          minPrice: applied.minPrice,
          maxPrice: applied.maxPrice,
          minRooms: applied.minRooms,
          amenityIds: applied.amenityIds.length > 0 ? applied.amenityIds.join(",") : undefined,
          search: applied.search || undefined,
          sortBy: applied.sortBy,
          page,
          pageSize,
        },
        signal
      ),
    [applied, page, pageSize],
    { requireAuth: false }
  );

  const items = data?.items ?? [];
  const totalCount = data?.totalCount ?? 0;
  const pageAvgPrice =
    items.length > 0 ? items.reduce((sum, p) => sum + p.price, 0) / items.length : 0;

  const toggleAmenity = (amenityId: number) => {
    setSelectedAmenityIds((prev) =>
      prev.includes(amenityId) ? prev.filter((id) => id !== amenityId) : [...prev, amenityId]
    );
  };

  const handleApplyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    setFilterError("");

    const minErr = validateNumberRange(minPriceInput, "Min price", 0, MAX_NUMERIC_VALUE);
    if (minErr) {
      setFilterError(minErr);
      return;
    }

    const maxErr = validateNumberRange(maxPriceInput, "Max price", 0, MAX_NUMERIC_VALUE);
    if (maxErr) {
      setFilterError(maxErr);
      return;
    }

    if (
      minPriceInput.trim() !== "" &&
      maxPriceInput.trim() !== "" &&
      Number(minPriceInput) > Number(maxPriceInput)
    ) {
      setFilterError("Min price cannot be greater than max price.");
      return;
    }

    const roomsErr = validateNumberRange(minRoomsInput, "Min rooms", 0, MAX_ROOMS, {
      integer: true,
    });
    if (roomsErr) {
      setFilterError(roomsErr);
      return;
    }

    setPage(1);
    setApplied({
      district: districtInput.trim(),
      minPrice: minPriceInput.trim() !== "" ? Number(minPriceInput) : undefined,
      maxPrice: maxPriceInput.trim() !== "" ? Number(maxPriceInput) : undefined,
      minRooms: minRoomsInput.trim() !== "" ? Number(minRoomsInput) : undefined,
      amenityIds: [...selectedAmenityIds],
      search: searchInput.trim(),
      sortBy: applied.sortBy,
    });
  };

  const handleReset = () => {
    setSearchInput("");
    setDistrictInput("");
    setMinPriceInput("");
    setMaxPriceInput("");
    setMinRoomsInput("");
    setSelectedAmenityIds([]);
    setFilterError("");
    setPage(1);
    setApplied(DEFAULT_APPLIED);
  };

  return (
    <Layout
      banner={
        <SubBanner
          title="Explore Available Properties"
          subtitle="Search verified rental homes across Cairo & Giza districts with amenity, room, and rating filters"
          primaryAction={{ label: "Refresh Listings", onClick: () => void refetch() }}
        />
      }
    >
      <PageSeo
        title="Explore Available Properties"
        description="Search verified rental apartments and villas by district, monthly rent, bedrooms, and amenities."
      />

      <ApplyNowBanner />

      <div className="statsRow">
        <StatCard label="Matching Listings" value={totalCount} variant="primary" />
        <StatCard label="Districts Listed" value={districts.length} />
        <StatCard label="Avg Monthly Rent (Page)" value={formatCurrency(pageAvgPrice)} />
        <StatCard label="Selected Amenities" value={applied.amenityIds.length} variant="success" />
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className={styles.browseLayout}>
        <aside className={styles.filterCard} aria-label="Property Search Filters">
          <div className={styles.filterHeader}>
            <h2 className={styles.filterTitle}>Filter Properties</h2>
            {(applied.district ||
              applied.search ||
              applied.minPrice != null ||
              applied.maxPrice != null ||
              applied.minRooms != null ||
              applied.amenityIds.length > 0) && (
              <button type="button" className="btn btn-outline btn-sm" onClick={handleReset}>
                Reset
              </button>
            )}
          </div>

          {filterError && <div className="alert alert-error">{filterError}</div>}

          <form noValidate onSubmit={handleApplyFilters} className={styles.filterForm}>
            <label className={styles.fieldGroup}>
              Keyword
              <input
                type="text"
                placeholder="Address, district, landlord..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </label>

            <label className={styles.fieldGroup}>
              District
              <select
                aria-label="Filter by district"
                value={districtInput}
                onChange={(e) => setDistrictInput(e.target.value)}
              >
                <option value="">All Districts</option>
                {districts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>

            <div className={styles.rangeRow}>
              <label className={styles.fieldGroup}>
                Min Price (EGP)
                <input
                  type="number"
                  min={0}
                  max={MAX_NUMERIC_VALUE}
                  step="0.01"
                  placeholder="0"
                  value={minPriceInput}
                  onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
                  onChange={(e) => setMinPriceInput(e.target.value)}
                />
              </label>

              <label className={styles.fieldGroup}>
                Max Price (EGP)
                <input
                  type="number"
                  min={0}
                  max={MAX_NUMERIC_VALUE}
                  step="0.01"
                  placeholder="1,000,000"
                  value={maxPriceInput}
                  onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
                  onChange={(e) => setMaxPriceInput(e.target.value)}
                />
              </label>
            </div>

            <label className={styles.fieldGroup}>
              Minimum Rooms
              <input
                type="number"
                min={0}
                max={MAX_ROOMS}
                step={1}
                placeholder="Any"
                value={minRoomsInput}
                onKeyDown={(e) => blockInvalidNumericKeys(e, false)}
                onChange={(e) => setMinRoomsInput(e.target.value)}
              />
            </label>

            <div className={styles.fieldGroup}>
              <span>Amenities ({selectedAmenityIds.length} selected)</span>
              {amenities.length === 0 ? (
                <p className={styles.emptyText}>No standardized amenities listed.</p>
              ) : (
                <div className={styles.amenitiesBox}>
                  {amenities.map((a) => (
                    <label key={a.amenityId} className={styles.amenityCheck}>
                      <input
                        type="checkbox"
                        checked={selectedAmenityIds.includes(a.amenityId)}
                        onChange={() => toggleAmenity(a.amenityId)}
                      />
                      <span>{a.name}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            <div className={styles.filterActions}>
              <button type="submit" className="btn btn-primary full-width">
                Apply Filters
              </button>
            </div>
          </form>
        </aside>

        <div className={styles.resultsArea}>
          <LongSection
            title="Available Rental Listings"
            subtitle="Ranked by rating and price via sp_Property_Search"
          >
            <div className={styles.toolbar}>
              <span className={styles.resultCount}>
                Showing {items.length} of {totalCount} available propert
                {totalCount === 1 ? "y" : "ies"}
              </span>

              <div className={styles.sortGroup}>
                <label htmlFor="property-sort" className={styles.resultCount}>
                  Sort by:
                </label>
                <select
                  id="property-sort"
                  className={styles.sortSelect}
                  value={applied.sortBy}
                  onChange={(e) => {
                    setPage(1);
                    setApplied((prev) => ({
                      ...prev,
                      sortBy: e.target.value as PropertySortOption,
                    }));
                  }}
                >
                  <option value="rating">Highest Rated (Default)</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="newest">Newest Listed</option>
                </select>
              </div>
            </div>

            {loading ? (
              <p className={styles.emptyText}>Searching available properties...</p>
            ) : items.length === 0 ? (
              <p className={styles.emptyText}>
                No available properties match your current search criteria.
              </p>
            ) : (
              <>
                <div className={styles.grid}>
                  {items.map((p) => (
                    <article key={p.propertyId} className={styles.propertyCard}>
                      <div className={styles.cardTop}>
                        <span className="district-tag">{p.district}</span>
                        <span className="rating-pill">
                          ★ {p.avgRating.toFixed(1)} ({p.reviewCount})
                        </span>
                      </div>

                      <h3 className={styles.cardTitle}>{p.address}</h3>

                      <div className={styles.price}>
                        {formatCurrency(p.price)} <span>/ month</span>
                      </div>

                      <p className={styles.specs}>
                        {p.roomsCount} Rooms · {p.bathroomsCount} Baths · {p.size} m²
                      </p>

                      <p className={styles.landlordLine}>
                        Landlord: <strong>{p.landlordName}</strong>
                      </p>

                      {p.amenities.length > 0 && (
                        <div className="amenity-pills">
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

                      <div className={styles.cardFooter}>
                        <Link
                          to={`/properties/${p.propertyId}`}
                          className="btn btn-primary full-width"
                          style={{ display: "block", textAlign: "center" }}
                        >
                          View Details
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>

                <Pagination
                  page={data?.page ?? page}
                  totalPages={data?.totalPages ?? 1}
                  totalCount={totalCount}
                  pageSize={data?.pageSize ?? pageSize}
                  pageSizeOptions={[6, 12, 24, 48]}
                  onPageChange={setPage}
                  onPageSizeChange={(nextSize) => {
                    setPage(1);
                    setPageSize(nextSize);
                  }}
                />
              </>
            )}
          </LongSection>
        </div>
      </div>
    </Layout>
  );
};
