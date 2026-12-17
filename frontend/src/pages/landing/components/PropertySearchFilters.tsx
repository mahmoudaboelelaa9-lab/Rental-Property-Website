import React from "react";
import type { Amenity } from "../../../features/amenities/types";
import { MAX_NUMERIC_VALUE, MAX_ROOMS } from "../../../constants/validation";
import { blockInvalidNumericKeys } from "../../../utils/validation";
import styles from "../BrowsePropertiesPage.module.css";

interface PropertySearchFiltersProps {
  districts: readonly string[];
  amenities: readonly Amenity[];
  searchInput: string;
  onSearchInputChange: (val: string) => void;
  districtInput: string;
  onDistrictInputChange: (val: string) => void;
  minPriceInput: string;
  onMinPriceInputChange: (val: string) => void;
  maxPriceInput: string;
  onMaxPriceInputChange: (val: string) => void;
  minRoomsInput: string;
  onMinRoomsInputChange: (val: string) => void;
  selectedAmenityIds: readonly number[];
  onToggleAmenity: (amenityId: number) => void;
  hasActiveFilters: boolean;
  filterError: string;
  onApply: (e: React.FormEvent) => void;
  onReset: () => void;
}

export const PropertySearchFilters: React.FC<PropertySearchFiltersProps> = ({
  districts,
  amenities,
  searchInput,
  onSearchInputChange,
  districtInput,
  onDistrictInputChange,
  minPriceInput,
  onMinPriceInputChange,
  maxPriceInput,
  onMaxPriceInputChange,
  minRoomsInput,
  onMinRoomsInputChange,
  selectedAmenityIds,
  onToggleAmenity,
  hasActiveFilters,
  filterError,
  onApply,
  onReset,
}) => {
  return (
    <aside className={styles.filterCard} aria-label="Property Search Filters">
      <div className={styles.filterHeader}>
        <h2 className={styles.filterTitle}>Filter Properties</h2>
        {hasActiveFilters && (
          <button type="button" className="btn btn-outline btn-sm" onClick={onReset}>
            Reset
          </button>
        )}
      </div>

      {filterError && (
        <div className="alert alert-error" role="alert">
          {filterError}
        </div>
      )}

      <form
        noValidate
        onSubmit={onApply}
        className={styles.filterForm}
        data-testid="property-search-form"
      >
        <label htmlFor="browse-keyword" className={styles.fieldGroup}>
          Keyword
          <input
            id="browse-keyword"
            type="text"
            placeholder="Address, district, landlord..."
            value={searchInput}
            onChange={(e) => onSearchInputChange(e.target.value)}
          />
        </label>

        <label htmlFor="browse-district" className={styles.fieldGroup}>
          District
          <select
            id="browse-district"
            aria-label="Filter by district"
            value={districtInput}
            onChange={(e) => onDistrictInputChange(e.target.value)}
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
          <label htmlFor="browse-min-price" className={styles.fieldGroup}>
            Min Price (EGP)
            <input
              id="browse-min-price"
              type="number"
              min={0}
              max={MAX_NUMERIC_VALUE}
              step="0.01"
              placeholder="0"
              value={minPriceInput}
              onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
              onChange={(e) => onMinPriceInputChange(e.target.value)}
            />
          </label>

          <label htmlFor="browse-max-price" className={styles.fieldGroup}>
            Max Price (EGP)
            <input
              id="browse-max-price"
              type="number"
              min={0}
              max={MAX_NUMERIC_VALUE}
              step="0.01"
              placeholder="1,000,000"
              value={maxPriceInput}
              onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
              onChange={(e) => onMaxPriceInputChange(e.target.value)}
            />
          </label>
        </div>

        <label htmlFor="browse-min-rooms" className={styles.fieldGroup}>
          Minimum Rooms
          <input
            id="browse-min-rooms"
            type="number"
            min={0}
            max={MAX_ROOMS}
            step={1}
            placeholder="Any"
            value={minRoomsInput}
            onKeyDown={(e) => blockInvalidNumericKeys(e, false)}
            onChange={(e) => onMinRoomsInputChange(e.target.value)}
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
                    onChange={() => onToggleAmenity(a.amenityId)}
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
  );
};
