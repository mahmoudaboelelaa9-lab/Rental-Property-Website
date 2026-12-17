import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { SubBanner } from "../../../components/banner/SubBanner";
import { StatCard } from "../../../components/card/StatCard";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Pagination } from "../../../components/common/Pagination";
import { Layout } from "../../../components/layout/Layout";
import { ConfirmModal } from "../../../components/modal/ConfirmModal";
import { LongSection } from "../../../components/section/LongSection";
import { QuickInfoSection } from "../../../components/section/QuickInfoSection";
import { StatCardSkeleton, TableSkeleton } from "../../../components/skeleton";
import { StatusBadge } from "../../../components/StatusBadge";
import { DEFAULT_ADMIN_PAGE_SIZE } from "../../../constants/pagination";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { useToast } from "../../../hooks/useToast";
import { queryClient } from "../../../hooks/queryClient";
import { queryKeys } from "../../../hooks/queryKeys";
import { AdminPropertyModerationAPIs } from "../../../services/apis/admin/AdminPropertyModerationAPIs";
import { PropertyAPIs } from "../../../services/apis/shared/PropertyAPIs";
import type { FlaggedPropertyItem } from "../../../types/dtos/PropertySearchDtos";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import { formatCurrency, formatDateTime } from "../../../utils/Formatter";
import styles from "./FlaggedPropertiesPage.module.css";

export const FlaggedPropertiesPage: React.FC = () => {
  const toast = useToast();
  const [minComplaints, setMinComplaints] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [districtFilter, setDistrictFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_ADMIN_PAGE_SIZE);

  const [delistTarget, setDelistTarget] = useState<FlaggedPropertyItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  const districtsQuery = useQuery({
    queryKey: queryKeys.properties.districts(),
    queryFn: ({ signal }) => PropertyAPIs.getDistricts(signal),
  });
  const districts = districtsQuery.data ?? [];

  const { data, isPending, isFetching, isError, parsedError, refetch } = useAuthQuery(
    (signal) =>
      AdminPropertyModerationAPIs.getFlagged(
        {
          minComplaints,
          status: statusFilter || undefined,
          district: districtFilter || undefined,
          search: appliedSearch || undefined,
          page,
          pageSize,
        },
        signal
      ),
    queryKeys.properties.flagged({
      minComplaints,
      statusFilter,
      districtFilter,
      appliedSearch,
      page,
      pageSize,
    })
  );

  const items = data?.items ?? [];
  const totalCount = data?.totalCount ?? 0;
  const openTotalPage = items.reduce((sum, item) => sum + item.openComplaints, 0);
  const inactiveOnPage = items.filter((item) => item.status === "Inactive").length;

  const handleConfirmDelist = async () => {
    if (!delistTarget) return;
    setActionError("");
    setBusy(true);
    try {
      const res = await AdminPropertyModerationAPIs.forceDelist(delistTarget.propertyId);
      toast.success(res.message);
      setDelistTarget(null);
      await queryClient.invalidateQueries({ queryKey: queryKeys.properties.all });
    } catch (err) {
      const msg = getErrorMessage(err, "Failed to force-delist property.");
      setActionError(msg);
      toast.error(msg);
      setDelistTarget(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Layout
      banner={
        <SubBanner
          title="Flagged Properties Moderation"
          subtitle="Review properties ranked by filed and open tenant/landlord complaints and force-delist repeat offenders"
          backTo="/admin/properties"
          backLabel="All Property Moderation"
          primaryAction={{
            label: isFetching && !isPending ? "Refreshing..." : "Refresh Queue",
            onClick: () => void refetch(),
          }}
        />
      }
    >
      <PageSeo
        title="Flagged Properties Moderation"
        description="Inspect reported properties ranked by complaint count and force-delist non-compliant listings."
      />

      {actionError && (
        <div className="alert alert-error" role="alert">
          {actionError}
        </div>
      )}

      {isPending ? (
        <StatCardSkeleton count={3} label="Loading moderation metrics..." />
      ) : (
        <div className="statsRow">
          <StatCard label="Flagged Properties" value={totalCount} variant="danger" />
          <StatCard label="Open Complaints (Page)" value={openTotalPage} variant="warning" />
          <StatCard label="Already Delisted (Page)" value={inactiveOnPage} variant="success" />
        </div>
      )}

      <div className="contentGrid">
        <LongSection
          title="Complaint-Ranked Listings"
          subtitle="Backed by vw_Property_Complaint_Count; ordered by open & total complaints"
        >
          <form
            className={styles.toolbar}
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
              setAppliedSearch(searchInput.trim());
            }}
          >
            <input
              type="text"
              aria-label="Search flagged properties"
              className={styles.searchInput}
              placeholder="Search address, district, or landlord..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />

            <select
              aria-label="Minimum complaints threshold"
              className={styles.selectField}
              value={minComplaints}
              onChange={(e) => {
                setPage(1);
                setMinComplaints(Number(e.target.value));
              }}
            >
              <option value={1}>1+ Complaints</option>
              <option value={2}>2+ Complaints</option>
              <option value={3}>3+ Complaints</option>
              <option value={5}>5+ Complaints</option>
            </select>

            <select
              aria-label="Filter by district"
              className={styles.selectField}
              value={districtFilter}
              onChange={(e) => {
                setPage(1);
                setDistrictFilter(e.target.value);
              }}
            >
              <option value="">All Districts</option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by property status"
              className={styles.selectField}
              value={statusFilter}
              onChange={(e) => {
                setPage(1);
                setStatusFilter(e.target.value);
              }}
            >
              <option value="">All Statuses</option>
              <option value="Available">Available</option>
              <option value="Rented">Rented</option>
              <option value="Under Maintenance">Under Maintenance</option>
              <option value="Pending Approval">Pending Approval</option>
              <option value="Inactive">Inactive</option>
            </select>

            <button type="submit" className="btn btn-primary">
              Apply
            </button>
          </form>

          {isPending ? (
            <TableSkeleton rows={6} columns={8} label="Loading flagged properties..." />
          ) : isError ? (
            <ErrorState error={parsedError} onRetry={() => void refetch()} />
          ) : items.length === 0 ? (
            <EmptyState
              title="No Flagged Properties"
              description="No properties meet the selected complaint threshold and filter criteria."
            />
          ) : (
            <>
              <div className={styles.tableWrap}>
                <table>
                  <thead>
                    <tr>
                      <th>Property</th>
                      <th>Landlord</th>
                      <th>Monthly Rent</th>
                      <th>Open</th>
                      <th>Total</th>
                      <th>Latest Complaint</th>
                      <th>Status</th>
                      <th>Moderation</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => (
                      <tr key={item.propertyId}>
                        <td>
                          <Link to={`/properties/${item.propertyId}`}>
                            <strong>{item.address}</strong>
                          </Link>
                          <div className="field-hint">{item.district}</div>
                        </td>
                        <td>
                          <Link to={`/users/${item.landlordId}`}>{item.landlordName}</Link>
                          <div className="field-hint">@{item.landlordUserName}</div>
                        </td>
                        <td>{formatCurrency(item.price)}</td>
                        <td>
                          <span
                            className={`${styles.countPill} ${
                              item.openComplaints > 0 ? styles.countOpen : styles.countNormal
                            }`}
                          >
                            {item.openComplaints}
                          </span>
                        </td>
                        <td>
                          <span className={`${styles.countPill} ${styles.countNormal}`}>
                            {item.totalComplaints}
                          </span>
                        </td>
                        <td>{formatDateTime(item.latestComplaintAt)}</td>
                        <td>
                          <StatusBadge status={item.status} />
                        </td>
                        <td>
                          <div className="action-row">
                            <Link to="/admin/complaints" className="btn btn-outline btn-sm">
                              Complaints Queue
                            </Link>
                            {item.status !== "Inactive" && item.status !== "Rented" && (
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => setDelistTarget(item)}
                              >
                                Force-Delist
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={data?.page ?? page}
                totalPages={data?.totalPages ?? 1}
                totalCount={totalCount}
                pageSize={data?.pageSize ?? pageSize}
                onPageChange={setPage}
                onPageSizeChange={(nextSize) => {
                  setPage(1);
                  setPageSize(nextSize);
                }}
              />
            </>
          )}
        </LongSection>

        <QuickInfoSection
          title="Moderation Rules"
          items={[
            { label: "Data Source", value: "vw_Property_Complaint_Count" },
            {
              label: "Force-Delist Effect",
              value: "Sets status to Inactive & cancels Scheduled viewings",
            },
            { label: "Rented Units", value: "Must terminate active lease before delisting" },
          ]}
          footer={
            <Link
              to="/admin/properties"
              className="btn btn-outline full-width"
              style={{ display: "block", textAlign: "center" }}
            >
              Open Full Listings Moderation
            </Link>
          }
        />
      </div>

      {delistTarget && (
        <ConfirmModal
          open
          title="Force-Delist Flagged Property"
          message={`Force-delist "${delistTarget.address}" (${delistTarget.totalComplaints} total complaints, ${delistTarget.openComplaints} open)? Its status will be set to Inactive and any upcoming scheduled viewings will be automatically cancelled.`}
          confirmLabel="Confirm Force-Delist"
          variant="danger"
          busy={busy}
          onConfirm={handleConfirmDelist}
          onCancel={() => setDelistTarget(null)}
        />
      )}
    </Layout>
  );
};
