import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Pagination } from "../../../components/common/Pagination";
import { ConfirmModal } from "../../../components/modal/ConfirmModal";
import { TableSkeleton } from "../../../components/skeleton";
import { StatusBadge } from "../../../components/StatusBadge";
import { DEFAULT_ADMIN_PAGE_SIZE } from "../../../constants/pagination";
import { ROUTES } from "../../../constants/routes";
import { PROPERTY_STATUSES } from "../../../constants/statuses";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { useToast } from "../../../hooks/useToast";
import { queryClient } from "../../../hooks/queryClient";
import { queryKeys } from "../../../hooks/queryKeys";
import { AdminPropertyModerationAPIs } from "../../../services/apis/admin/AdminPropertyModerationAPIs";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import { propertiesApi } from "../../../services/apis/shared/PropertyAPIs";
import { AdminPropertyInspectModal } from "./components/AdminPropertyInspectModal";
import type { PropertyItem, PropertyStatus } from "../../../types/dtos/PropertyDtos";
import styles from "./AdminPropertiesPage.module.css";

type ModerationAction =
  | { kind: "approve"; property: PropertyItem }
  | { kind: "reject"; property: PropertyItem }
  | { kind: "delist"; property: PropertyItem }
  | { kind: "restore"; property: PropertyItem }
  | { kind: "delete"; property: PropertyItem };

export const AdminPropertiesPage: React.FC = () => {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<"all" | "pending">("pending");
  const [statusFilter, setStatusFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_ADMIN_PAGE_SIZE);

  const [inspectingProperty, setInspectingProperty] = useState<PropertyItem | null>(null);
  const [pendingAction, setPendingAction] = useState<ModerationAction | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const effectiveStatus = activeTab === "pending" ? "Pending Approval" : statusFilter || undefined;

  const listParams = useMemo(
    () => ({
      status: effectiveStatus,
      search: appliedSearch || undefined,
      pageNumber: page,
      pageSize,
    }),
    [effectiveStatus, appliedSearch, page, pageSize]
  );

  const listQuery = useAuthQuery(
    (signal) => propertiesApi.getAdminPropertiesPaged(listParams, signal),
    queryKeys.properties.adminList(listParams)
  );

  const pendingBadgeQuery = useAuthQuery(
    (signal) =>
      propertiesApi.getAdminPropertiesPaged(
        { status: "Pending Approval", pageNumber: 1, pageSize: 1 },
        signal
      ),
    queryKeys.properties.adminList({ badge: "pending" })
  );

  const properties = listQuery.data?.items ?? [];
  const pendingCount =
    activeTab === "pending" && !appliedSearch
      ? (listQuery.data?.totalCount ?? 0)
      : (pendingBadgeQuery.data?.totalCount ?? 0);

  const handleConfirmAction = async () => {
    if (!pendingAction) return;
    setActionBusy(true);
    try {
      const { kind, property } = pendingAction;
      if (kind === "approve") {
        await AdminPropertyModerationAPIs.approve(property.propertyId);
        toast.success(`Listing "${property.address}" approved and set to Available.`);
      } else if (kind === "reject") {
        await AdminPropertyModerationAPIs.reject(property.propertyId);
        toast.success(`Listing "${property.address}" rejected and set to Inactive.`);
      } else if (kind === "delist") {
        const res = await AdminPropertyModerationAPIs.forceDelist(property.propertyId);
        toast.success(res.message);
      } else if (kind === "restore") {
        await propertiesApi.updateAdminStatus(property.propertyId, "Available" as PropertyStatus);
        toast.success(`Listing "${property.address}" restored to Available.`);
      } else if (kind === "delete") {
        await propertiesApi.removeAdminProperty(property.propertyId);
        toast.success(`Listing "${property.address}" deleted permanently.`);
      }

      setPendingAction(null);
      if (inspectingProperty?.propertyId === property.propertyId) {
        setInspectingProperty(null);
      }
      await queryClient.invalidateQueries({ queryKey: queryKeys.properties.all });
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to perform property moderation action."));
      setPendingAction(null);
    } finally {
      setActionBusy(false);
    }
  };

  const modalConfig = (() => {
    if (!pendingAction) return null;
    const addr = pendingAction.property.address;
    switch (pendingAction.kind) {
      case "approve":
        return {
          title: "Approve Property Listing",
          message: `Approve "${addr}" so tenants can browse, schedule viewings, and apply to rent?`,
          confirmLabel: "Approve Listing",
          variant: "success" as const,
        };
      case "reject":
        return {
          title: "Reject Pending Listing",
          message: `Reject "${addr}"? Its status will become Inactive and any scheduled viewings will be cancelled.`,
          confirmLabel: "Reject Listing",
          variant: "danger" as const,
        };
      case "delist":
        return {
          title: "Force-Delist Property",
          message: `Force-delist "${addr}" to Inactive? All upcoming scheduled viewings on this listing will be cancelled automatically.`,
          confirmLabel: "Force-Delist",
          variant: "danger" as const,
        };
      case "restore":
        return {
          title: "Restore Property Listing",
          message: `Restore "${addr}" to Available status?`,
          confirmLabel: "Restore Listing",
          variant: "primary" as const,
        };
      case "delete":
        return {
          title: "Delete Property",
          message: `Permanently delete "${addr}"? Properties with existing applications, viewings, or reviews cannot be deleted.`,
          confirmLabel: "Delete Property",
          variant: "danger" as const,
        };
    }
  })();

  return (
    <div className={styles.pageContainer}>
      <PageSeo title="Property Approvals & Moderation" />
      <div className="page-header">
        <div>
          <h2>Property Approvals & Moderation</h2>
          <p className="subtitle">
            Review pending listings, inspect unit specs & amenities, and moderate platform listings
            {listQuery.isFetching && !listQuery.isPending ? " · Refreshing..." : ""}
          </p>
        </div>
        <Link to={ROUTES.ADMIN.FLAGGED_PROPERTIES} className="btn btn-outline">
          View Flagged Properties Queue →
        </Link>
      </div>

      <div className="card">
        <div
          className="action-row"
          style={{
            marginBottom: "1rem",
            paddingBottom: "0.75rem",
            borderBottom: "1px solid var(--border-color)",
          }}
        >
          <button
            type="button"
            className={`btn btn-sm ${activeTab === "pending" ? "btn-primary" : "btn-outline"}`}
            onClick={() => {
              setActiveTab("pending");
              setPage(1);
            }}
          >
            Pending Approval ({pendingCount})
          </button>
          <button
            type="button"
            className={`btn btn-sm ${activeTab === "all" ? "btn-primary" : "btn-outline"}`}
            onClick={() => {
              setActiveTab("all");
              setPage(1);
            }}
          >
            All Listings
          </button>
        </div>

        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            setAppliedSearch(searchInput.trim());
            setPage(1);
          }}
        >
          <input
            type="search"
            aria-label="Search properties"
            placeholder="Search address, district, landlord name, or username..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          {activeTab === "all" && (
            <select
              aria-label="Filter by property status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Statuses</option>
              {PROPERTY_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          )}
          <button type="submit" className="btn btn-primary">
            Search
          </button>
          <button type="button" className="btn btn-outline" onClick={listQuery.refetch}>
            Refresh
          </button>
        </form>

        {listQuery.isPending && !listQuery.data ? (
          <TableSkeleton rows={6} columns={5} label="Loading properties..." />
        ) : listQuery.isError && !listQuery.data ? (
          <ErrorState
            error={listQuery.error}
            fallbackMessage="Failed to load properties."
            onRetry={listQuery.refetch}
          />
        ) : properties.length === 0 ? (
          <EmptyState
            title={
              activeTab === "pending" ? "No pending approvals" : "No properties match your filter"
            }
            description={
              activeTab === "pending"
                ? "No properties are awaiting approval right now."
                : "Try clearing or changing your search query or status filter."
            }
          />
        ) : (
          <>
            <div className="table-wrap">
              <table data-testid="admin-properties-table">
                <thead>
                  <tr>
                    <th>Property</th>
                    <th>Landlord</th>
                    <th>Price</th>
                    <th>Status</th>
                    <th>Moderation Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {properties.map((p) => (
                    <tr key={p.propertyId}>
                      <td>
                        <Link to={ROUTES.PROPERTY_DETAIL(p.propertyId)}>{p.address}</Link>
                        <div className="field-hint">
                          {p.district} · {p.roomsCount}R / {p.bathroomsCount}B / {p.size}m²
                        </div>
                      </td>
                      <td>
                        <Link to={ROUTES.USER_PROFILE(p.landlordId)}>{p.landlordName}</Link>
                        <div className="field-hint">@{p.landlordUserName}</div>
                      </td>
                      <td>{p.price.toLocaleString()} EGP</td>
                      <td>
                        <StatusBadge status={p.status} />
                      </td>
                      <td>
                        <div className="action-row">
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => setInspectingProperty(p)}
                          >
                            Inspect
                          </button>
                          {p.status === "Pending Approval" && (
                            <>
                              <button
                                type="button"
                                className="btn btn-success btn-sm"
                                onClick={() => setPendingAction({ kind: "approve", property: p })}
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => setPendingAction({ kind: "reject", property: p })}
                              >
                                Reject
                              </button>
                            </>
                          )}
                          {p.status !== "Inactive" &&
                            p.status !== "Pending Approval" &&
                            p.status !== "Rented" && (
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() => setPendingAction({ kind: "delist", property: p })}
                              >
                                Force-Delist
                              </button>
                            )}
                          {p.status === "Inactive" && (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => setPendingAction({ kind: "restore", property: p })}
                            >
                              Restore
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => setPendingAction({ kind: "delete", property: p })}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {listQuery.data && (
              <Pagination
                page={listQuery.data.page}
                totalPages={listQuery.data.totalPages}
                totalCount={listQuery.data.totalCount}
                pageSize={listQuery.data.pageSize}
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

      <AdminPropertyInspectModal
        property={inspectingProperty}
        onClose={() => setInspectingProperty(null)}
        onApprove={(p) => setPendingAction({ kind: "approve", property: p })}
        onReject={(p) => setPendingAction({ kind: "reject", property: p })}
      />

      <ConfirmModal
        open={modalConfig != null}
        title={modalConfig?.title ?? ""}
        message={modalConfig?.message ?? ""}
        confirmLabel={modalConfig?.confirmLabel ?? "Confirm"}
        variant={modalConfig?.variant ?? "primary"}
        busy={actionBusy}
        onConfirm={handleConfirmAction}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
};
