import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { SubBanner } from "../../../components/banner/SubBanner";
import { StatCard } from "../../../components/card/StatCard";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Pagination } from "../../../components/common/Pagination";
import { Layout } from "../../../components/layout/Layout";
import { LongSection } from "../../../components/section/LongSection";
import { QuickInfoSection } from "../../../components/section/QuickInfoSection";
import { StatCardSkeleton, TableSkeleton } from "../../../components/skeleton";
import { StatusBadge } from "../../../components/StatusBadge";
import { DEFAULT_ADMIN_PAGE_SIZE } from "../../../constants/pagination";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { queryKeys } from "../../../hooks/queryKeys";
import { LandlordInspectionAPIs } from "../../../services/apis/landlord/LandlordInspectionAPIs";
import { formatCurrency, formatDate } from "../../../utils/Formatter";
import styles from "./LandlordInspectionsListPage.module.css";

export const LandlordInspectionsListPage: React.FC = () => {
  const navigate = useNavigate();
  const [finalizedFilter, setFinalizedFilter] = useState<"" | "true" | "false">("");
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_ADMIN_PAGE_SIZE);

  const { data, isPending, isFetching, isError, parsedError, refetch } = useAuthQuery(
    (signal) =>
      LandlordInspectionAPIs.getInspections(
        {
          finalized: finalizedFilter === "" ? undefined : finalizedFilter === "true",
          search: appliedSearch || undefined,
          page,
          pageSize,
        },
        signal
      ),
    queryKeys.inspections.landlordList({ finalizedFilter, appliedSearch, page, pageSize })
  );

  const items = data?.items ?? [];
  const totalCount = data?.totalCount ?? 0;
  const finalizedCount = items.filter((r) => r.isFinalized).length;
  const totalDamagesSum = items.reduce((sum, r) => sum + r.totalDamages, 0);
  const totalBilledSum = items.reduce((sum, r) => sum + r.balanceBilledToTenant, 0);

  const resetFilters = () => {
    setFinalizedFilter("");
    setSearchInput("");
    setAppliedSearch("");
    setPage(1);
  };

  return (
    <Layout
      banner={
        <SubBanner
          title="Move-Out Inspections & Deposit Settlements"
          subtitle="Document itemized property damages and finalize security deposit settlements"
          primaryAction={{
            label: "+ New Inspection Report",
            onClick: () => navigate("/landlord/inspections/new"),
          }}
        />
      }
    >
      <PageSeo
        title="Move-Out Inspections"
        description="Manage move-out inspection reports, damage records, and deposit settlements."
      />

      {isPending ? (
        <StatCardSkeleton count={4} label="Loading inspection summary..." />
      ) : (
        <div className="statsRow">
          <StatCard label="Inspection Reports" value={totalCount} variant="primary" />
          <StatCard label="Finalized Settlements" value={finalizedCount} variant="success" />
          <StatCard
            label="Total Damages (Page)"
            value={formatCurrency(totalDamagesSum)}
            variant="warning"
          />
          <StatCard
            label="Shortfall Billed (Page)"
            value={formatCurrency(totalBilledSum)}
            variant="danger"
          />
        </div>
      )}

      <div className="contentGrid">
        <LongSection
          title="Inspection Reports"
          subtitle="One move-out inspection report per lease contract"
          headerAction={
            <button type="button" className="btn btn-outline btn-sm" onClick={() => void refetch()}>
              {isFetching && !isPending ? "Refreshing..." : "Refresh"}
            </button>
          }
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
              aria-label="Search inspection reports"
              className={styles.searchInput}
              placeholder="Search by property, district, tenant, or notes..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
            <select
              aria-label="Filter by settlement status"
              className={styles.selectField}
              value={finalizedFilter}
              onChange={(e) => {
                setPage(1);
                setFinalizedFilter(e.target.value as "" | "true" | "false");
              }}
            >
              <option value="">All Reports</option>
              <option value="false">Editable / Pending Shortfall Invoice</option>
              <option value="true">Finalized (Locked)</option>
            </select>
            <button type="submit" className="btn btn-primary">
              Apply
            </button>
            {(finalizedFilter || appliedSearch) && (
              <button type="button" className="btn btn-outline" onClick={resetFilters}>
                Reset
              </button>
            )}
          </form>

          {isPending ? (
            <TableSkeleton rows={6} columns={7} label="Loading inspection reports..." />
          ) : isError ? (
            <ErrorState error={parsedError} onRetry={() => void refetch()} />
          ) : items.length === 0 ? (
            <EmptyState
              title="No Inspection Reports Found"
              description="No move-out inspection reports match your current filters."
              actionLabel="+ New Inspection Report"
              actionTo="/landlord/inspections/new"
            />
          ) : (
            <>
              <div className={styles.tableWrap}>
                <table>
                  <thead>
                    <tr>
                      <th>Property & Tenant</th>
                      <th>Date</th>
                      <th>Damages</th>
                      <th>Deposit</th>
                      <th>Settlement</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((rep) => (
                      <tr key={rep.reportId}>
                        <td>
                          <strong>{rep.propertyAddress}</strong>
                          <div className="field-hint">
                            {rep.district} · Tenant: {rep.tenantName}
                          </div>
                        </td>
                        <td>{formatDate(rep.inspectionDate)}</td>
                        <td>
                          <strong>{formatCurrency(rep.totalDamages)}</strong>
                          <div className="field-hint">
                            {rep.damageCount} {rep.damageCount === 1 ? "item" : "items"}
                          </div>
                        </td>
                        <td>{formatCurrency(rep.securityDeposit)}</td>
                        <td>
                          {rep.balanceBilledToTenant > 0 ? (
                            <strong style={{ color: "var(--badge-red-text)" }}>
                              Bill Tenant: {formatCurrency(rep.balanceBilledToTenant)}
                            </strong>
                          ) : (
                            <strong style={{ color: "var(--badge-green-text)" }}>
                              Return: {formatCurrency(rep.depositToReturnToTenant)}
                            </strong>
                          )}
                        </td>
                        <td>
                          <StatusBadge
                            status={
                              !rep.isFinalized
                                ? "Open"
                                : rep.settlementInvoiceId != null || rep.balanceBilledToTenant > 0
                                  ? rep.settlementInvoiceStatus || "Invoiced"
                                  : rep.depositToReturnToTenant > 0
                                    ? "Refunded"
                                    : "Settled"
                            }
                          />
                        </td>
                        <td>
                          <Link
                            to={`/landlord/inspections/${rep.reportId}`}
                            className="btn btn-primary btn-sm"
                          >
                            Manage
                          </Link>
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
          title="Settlement Rules"
          subtitle="Calculated via sp_Inspection_FinalizeDeposit"
          items={[
            { label: "1:1 Per Lease", value: "One inspection report per lease" },
            { label: "Damages ≤ Deposit", value: "Remaining deposit returned to tenant" },
            { label: "Damages > Deposit", value: "Auto-creates Inspection Settlement invoice" },
            { label: "Repairs", value: "Convert damage items to Maintenance" },
          ]}
          footer={
            <Link
              to="/landlord/leases"
              className="btn btn-outline full-width"
              style={{ textAlign: "center" }}
            >
              View My Leases
            </Link>
          }
        />
      </div>
    </Layout>
  );
};
