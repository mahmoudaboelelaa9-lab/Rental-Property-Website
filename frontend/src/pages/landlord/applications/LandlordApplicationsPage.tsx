import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Pagination } from "../../../components/common/Pagination";
import { TableSkeleton } from "../../../components/skeleton";
import { StatusBadge } from "../../../components/StatusBadge";
import { DEFAULT_PAGE_SIZE } from "../../../constants/pagination";
import { ROUTES } from "../../../constants/routes";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { queryKeys } from "../../../hooks/queryKeys";
import { propertiesApi } from "../../../services/apis/shared/PropertyAPIs";
import { applicationsApi } from "../../../services/apis/shared/ApplicationAPIs";
import { LandlordApplicationCard } from "./components/LandlordApplicationCard";
import type { RentalApplicationItem } from "../../../types/dtos/ApplicationDtos";
import styles from "./LandlordApplicationsPage.module.css";

const LANDLORD_APPLICATION_STATUSES = ["Pending", "Approved", "Rejected"] as const;

export const LandlordApplicationsPage: React.FC = () => {
  const [statusFilter, setStatusFilter] = useState("");
  const [propertyIdFilter, setPropertyIdFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  const [decidingApp, setDecidingApp] = useState<RentalApplicationItem | null>(null);
  const [decisionMode, setDecisionMode] = useState<"approve" | "reject">("approve");

  const propertiesQuery = useAuthQuery(
    (signal) => propertiesApi.getLandlordProperties(signal),
    queryKeys.properties.landlordList({ scope: "filter-apps" })
  );
  const properties = propertiesQuery.data ?? [];

  const params = useMemo(
    () => ({
      status: statusFilter || undefined,
      propertyId: propertyIdFilter ? Number(propertyIdFilter) : undefined,
      pageNumber: page,
      pageSize,
    }),
    [statusFilter, propertyIdFilter, page, pageSize]
  );

  const { data, isPending, isFetching, isError, error, refetch } = useAuthQuery(
    (signal) => applicationsApi.getLandlordApplicationsPaged(params, signal),
    queryKeys.applications.landlord(params)
  );

  const applications = data?.items ?? [];

  const openDecisionForm = (app: RentalApplicationItem, mode: "approve" | "reject") => {
    setDecidingApp(app);
    setDecisionMode(mode);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className={styles.pageContainer}>
      <PageSeo title="Incoming Rental Applications" />
      <div className="page-header">
        <div>
          <h2>Incoming Rental Applications</h2>
          <p className="subtitle">
            Approve qualified tenants to generate leases or decline requests
            {isFetching && !isPending ? " · Refreshing..." : ""}
          </p>
        </div>
      </div>

      {decidingApp && (
        <LandlordApplicationCard
          key={`${decidingApp.applicationId}-${decisionMode}`}
          application={decidingApp}
          mode={decisionMode}
          onCancel={() => setDecidingApp(null)}
          onDecided={() => setDecidingApp(null)}
        />
      )}

      <div className="card">
        <div className="toolbar">
          <select
            aria-label="Filter applications by property"
            value={propertyIdFilter}
            onChange={(e) => {
              setPropertyIdFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Properties ({properties.length})</option>
            {properties.map((p) => (
              <option key={p.propertyId} value={p.propertyId}>
                {p.address} ({p.district})
              </option>
            ))}
          </select>
          <select
            aria-label="Filter applications by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            {LANDLORD_APPLICATION_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
          {(statusFilter || propertyIdFilter) && (
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                setStatusFilter("");
                setPropertyIdFilter("");
                setPage(1);
              }}
            >
              Clear Filters
            </button>
          )}
          <button type="button" className="btn btn-outline" onClick={refetch}>
            Refresh
          </button>
        </div>

        {isPending && !data ? (
          <TableSkeleton rows={5} columns={6} label="Loading applications..." />
        ) : isError && !data ? (
          <ErrorState
            error={error}
            fallbackMessage="Failed to load incoming applications."
            onRetry={refetch}
          />
        ) : applications.length === 0 ? (
          <EmptyState
            title="No rental applications"
            description="No rental applications match your current filter criteria."
          />
        ) : (
          <>
            <div className="table-wrap">
              <table data-testid="landlord-applications-table">
                <thead>
                  <tr>
                    <th>Tenant</th>
                    <th>Property</th>
                    <th>Applied On</th>
                    <th>Move-In / Rent</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {applications.map((app) => (
                    <tr key={app.applicationId}>
                      <td>
                        <Link
                          to={
                            app.status === "Approved"
                              ? ROUTES.LANDLORD.TENANT_HISTORY(app.tenantId)
                              : ROUTES.USER_PROFILE(app.tenantId)
                          }
                        >
                          {app.tenantName}
                        </Link>
                        <div className="field-hint">
                          {(app.tenantReviewCount ?? 0) > 0
                            ? `★ ${(app.tenantAvgRating ?? 0).toFixed(1)} (${app.tenantReviewCount} reviews)`
                            : "No tenant reviews yet"}
                        </div>
                      </td>
                      <td>
                        <Link to={ROUTES.PROPERTY_DETAIL(app.propertyId)}>
                          {app.propertyAddress}
                        </Link>
                        <div className="field-hint">{app.propertyDistrict}</div>
                      </td>
                      <td>{app.applicationDate}</td>
                      <td>
                        {app.moveInDate || "Flexible"}
                        <div className="field-hint">
                          {app.monthlyRent != null
                            ? `${app.monthlyRent.toLocaleString()} EGP/mo`
                            : "—"}
                        </div>
                      </td>
                      <td>
                        <StatusBadge status={app.status} />
                      </td>
                      <td>
                        <div className="action-row">
                          {app.status === "Pending" && (
                            <>
                              <button
                                type="button"
                                className="btn btn-success btn-sm"
                                onClick={() => openDecisionForm(app, "approve")}
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => openDecisionForm(app, "reject")}
                              >
                                Reject
                              </button>
                            </>
                          )}
                          {app.leaseId != null && (
                            <Link
                              to={ROUTES.LANDLORD.LEASE_DETAIL(app.leaseId)}
                              className="btn btn-outline btn-sm"
                            >
                              View Lease
                            </Link>
                          )}
                          {app.status !== "Pending" && app.leaseId == null && "—"}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {data && (
              <Pagination
                page={data.page}
                totalPages={data.totalPages}
                totalCount={data.totalCount}
                pageSize={data.pageSize}
                onPageChange={setPage}
                onPageSizeChange={(next) => {
                  setPageSize(next);
                  setPage(1);
                }}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
};
