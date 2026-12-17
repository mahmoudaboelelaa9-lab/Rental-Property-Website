import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ApplyNowBanner } from "../../components/ApplyNowBanner";
import { SubBanner } from "../../components/banner/SubBanner";
import { StatCard } from "../../components/card/StatCard";
import { EmptyState } from "../../components/common/EmptyState";
import { ErrorState } from "../../components/common/ErrorState";
import { PageSeo } from "../../components/common/PageSeo";
import { Pagination } from "../../components/common/Pagination";
import { Layout } from "../../components/layout/Layout";
import { LongSection } from "../../components/section/LongSection";
import { CardGridSkeleton, StatCardSkeleton } from "../../components/skeleton";
import { useAuthQuery } from "../../hooks/useAuthQuery";
import { queryKeys } from "../../hooks/queryKeys";
import { AdminAmenityAPIs } from "../../services/apis/admin/AdminAmenityAPIs";
import { PropertyAPIs } from "../../services/apis/shared/PropertyAPIs";
import type { PropertySortOption } from "../../types/dtos/PropertySearchDtos";
import { formatCurrency } from "../../utils/Formatter";
import { MAX_NUMERIC_VALUE, MAX_ROOMS, validateNumberRange } from "../../utils/validation";
import styles from "./BrowsePropertiesPage.module.css";
import { PropertyCardsGrid } from "./components/PropertyCardsGrid";
import { PropertySearchFilters } from "./components/PropertySearchFilters";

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
  const [searchInput, setSearchInput] = useState("");
  const [districtInput, setDistrictInput] = useState("");
  const [minPriceInput, setMinPriceInput] = useState("");
  const [maxPriceInput, setMaxPriceInput] = useState("");
  const [minRoomsInput, setMinRoomsInput] = useState("");
  const [selectedAmenityIds, setSelectedAmenityIds] = useState<number[]>([]);
  const [filterError, setFilterError] = useState("");

  const [applied, setApplied] = useState<AppliedFilters>(DEFAULT_APPLIED);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);

  const districtsQuery = useQuery({
    queryKey: queryKeys.properties.districts(),
    queryFn: ({ signal }) => PropertyAPIs.getDistricts(signal),
  });
  const amenitiesQuery = useQuery({
    queryKey: queryKeys.amenities.lookup(),
    queryFn: ({ signal }) => AdminAmenityAPIs.getAll(signal),
  });

  const districts = districtsQuery.data ?? [];
  const amenities = amenitiesQuery.data ?? [];

  const { data, isPending, isFetching, isError, parsedError, refetch } = useAuthQuery(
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
    queryKeys.properties.browse({ ...applied, page, pageSize }),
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

  const hasActiveFilters = Boolean(
    applied.district ||
    applied.search ||
    applied.minPrice != null ||
    applied.maxPrice != null ||
    applied.minRooms != null ||
    applied.amenityIds.length > 0
  );

  return (
    <Layout
      banner={
        <SubBanner
          title="Explore Available Properties"
          subtitle="Search verified rental homes across Cairo & Giza districts with amenity, room, and rating filters"
          primaryAction={{
            label: isFetching && !isPending ? "Refreshing..." : "Refresh Listings",
            onClick: () => void refetch(),
          }}
        />
      }
    >
      <PageSeo
        title="Explore Available Properties"
        description="Search verified rental apartments and villas by district, monthly rent, bedrooms, and amenities."
      />

      <ApplyNowBanner />

      {isPending ? (
        <StatCardSkeleton count={4} label="Loading property search metrics..." />
      ) : (
        <div className="statsRow">
          <StatCard label="Matching Listings" value={totalCount} variant="primary" />
          <StatCard label="Districts Listed" value={districts.length} />
          <StatCard label="Avg Monthly Rent (Page)" value={formatCurrency(pageAvgPrice)} />
          <StatCard
            label="Selected Amenities"
            value={applied.amenityIds.length}
            variant="success"
          />
        </div>
      )}

      <div className={styles.browseLayout}>
        <PropertySearchFilters
          districts={districts}
          amenities={amenities}
          searchInput={searchInput}
          onSearchInputChange={setSearchInput}
          districtInput={districtInput}
          onDistrictInputChange={setDistrictInput}
          minPriceInput={minPriceInput}
          onMinPriceInputChange={setMinPriceInput}
          maxPriceInput={maxPriceInput}
          onMaxPriceInputChange={setMaxPriceInput}
          minRoomsInput={minRoomsInput}
          onMinRoomsInputChange={setMinRoomsInput}
          selectedAmenityIds={selectedAmenityIds}
          onToggleAmenity={toggleAmenity}
          hasActiveFilters={hasActiveFilters}
          filterError={filterError}
          onApply={handleApplyFilters}
          onReset={handleReset}
        />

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

            {isPending ? (
              <CardGridSkeleton
                count={6}
                variant="property"
                label="Searching available properties..."
              />
            ) : isError ? (
              <ErrorState error={parsedError} onRetry={() => void refetch()} />
            ) : items.length === 0 ? (
              <EmptyState
                title="No Available Properties"
                description="No available properties match your current search criteria."
                actionLabel={hasActiveFilters ? "Reset Filters" : undefined}
                onAction={hasActiveFilters ? handleReset : undefined}
              />
            ) : (
              <>
                <PropertyCardsGrid items={items} />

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
