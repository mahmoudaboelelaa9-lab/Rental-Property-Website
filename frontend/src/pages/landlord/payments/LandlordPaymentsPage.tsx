import React, { useMemo, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Pagination } from "../../../components/common/Pagination";
import { StatCardSkeleton, TableSkeleton } from "../../../components/skeleton";
import { StatusBadge } from "../../../components/StatusBadge";
import { DEFAULT_PAGE_SIZE } from "../../../constants/pagination";
import { ROUTES } from "../../../constants/routes";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { useToast } from "../../../hooks/useToast";
import { queryKeys } from "../../../hooks/queryKeys";
import { propertiesApi } from "../../../services/apis/shared/PropertyAPIs";
import { billingApi } from "../../../services/apis/shared/BillingAPIs";
import styles from "./LandlordPaymentsPage.module.css";

interface Props {
  view: "payments" | "overdue";
}

export const LandlordPaymentsPage: React.FC<Props> = ({ view }) => {
  const toast = useToast();

  const [draftPropertyId, setDraftPropertyId] = useState("");
  const [draftFromDate, setDraftFromDate] = useState("");
  const [draftToDate, setDraftToDate] = useState("");

  const [appliedPropertyId, setAppliedPropertyId] = useState("");
  const [appliedFromDate, setAppliedFromDate] = useState("");
  const [appliedToDate, setAppliedToDate] = useState("");

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  const propertiesQuery = useAuthQuery(
    (signal) => propertiesApi.getLandlordProperties(signal),
    queryKeys.properties.landlordList({ scope: "payments" })
  );
  const properties = propertiesQuery.data ?? [];

  const paymentsParams = useMemo(
    () => ({
      propertyId: appliedPropertyId ? Number(appliedPropertyId) : undefined,
      from: appliedFromDate || undefined,
      to: appliedToDate || undefined,
      pageNumber: page,
      pageSize,
    }),
    [appliedPropertyId, appliedFromDate, appliedToDate, page, pageSize]
  );

  const overdueParams = useMemo(() => ({ pageNumber: page, pageSize }), [page, pageSize]);

  const paymentsQuery = useAuthQuery(
    (signal) => billingApi.getLandlordPaymentsPaged(paymentsParams, signal),
    queryKeys.billing.landlordPayments(paymentsParams),
    { enabled: view === "payments" }
  );

  const overdueQuery = useAuthQuery(
    (signal) => billingApi.getLandlordOverduePaged(overdueParams, signal),
    queryKeys.billing.landlordOverdue(overdueParams),
    { enabled: view === "overdue" }
  );

  const payments = useMemo(() => paymentsQuery.data?.items ?? [], [paymentsQuery.data]);
  const overdueItems = useMemo(() => overdueQuery.data?.items ?? [], [overdueQuery.data]);

  const totalCollected = useMemo(
    () => payments.reduce((sum, p) => sum + p.amountPaid, 0),
    [payments]
  );

  const totalOverdue = useMemo(
    () => overdueItems.reduce((sum, item) => sum + item.balanceDue, 0),
    [overdueItems]
  );

  const activeQuery = view === "payments" ? paymentsQuery : overdueQuery;

  const handleApplyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    if (draftFromDate && draftToDate && draftFromDate > draftToDate) {
      toast.warning("Start date cannot be after end date.");
      return;
    }
    setAppliedPropertyId(draftPropertyId);
    setAppliedFromDate(draftFromDate);
    setAppliedToDate(draftToDate);
    setPage(1);
  };

  const handleResetFilters = () => {
    setDraftPropertyId("");
    setDraftFromDate("");
    setDraftToDate("");
    setAppliedPropertyId("");
    setAppliedFromDate("");
    setAppliedToDate("");
    setPage(1);
  };

  return (
    <div className={styles.pageContainer}>
      <PageSeo title="Rent Payments & Overdue Balances" />
      <div className="page-header">
        <div>
          <h2>Rent Payments & Overdue Balances</h2>
          <p className="subtitle">
            Track completed tenant rent payments and monitor overdue balances across your properties
            {activeQuery.isFetching && !activeQuery.isPending ? " · Refreshing..." : ""}
          </p>
        </div>
        <button type="button" className="btn btn-outline" onClick={activeQuery.refetch}>
          Refresh
        </button>
      </div>

      <div className="subnav-links" aria-label="Landlord payment views">
        <NavLink
          to={ROUTES.LANDLORD.PAYMENTS}
          onClick={() => setPage(1)}
          className={({ isActive }) => `subnav-link${isActive ? " active" : ""}`}
        >
          Received Payments
        </NavLink>
        <NavLink
          to={ROUTES.LANDLORD.OVERDUE}
          onClick={() => setPage(1)}
          className={({ isActive }) => `subnav-link${isActive ? " active" : ""}`}
        >
          Overdue Balances
        </NavLink>
      </div>

      {view === "payments" ? (
        <>
          {paymentsQuery.isPending && !paymentsQuery.data ? (
            <div className="kpi-grid">
              <StatCardSkeleton count={2} />
            </div>
          ) : (
            <div className="kpi-grid">
              <div className="kpi-card">
                <div className="kpi-label">Rent Collected (This Page)</div>
                <div className="kpi-value" style={{ color: "var(--badge-green-text)" }}>
                  {totalCollected.toLocaleString()} EGP
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Total Completed Payments</div>
                <div className="kpi-value">{paymentsQuery.data?.totalCount ?? payments.length}</div>
              </div>
            </div>
          )}

          <div className="card">
            <form className="toolbar" onSubmit={handleApplyFilters}>
              <label htmlFor="lp-property" className="toolbar-field-wide">
                Property
                <select
                  id="lp-property"
                  aria-label="Filter by property"
                  value={draftPropertyId}
                  onChange={(e) => setDraftPropertyId(e.target.value)}
                >
                  <option value="">All My Properties</option>
                  {properties.map((p) => (
                    <option key={p.propertyId} value={p.propertyId}>
                      {p.address} ({p.district})
                    </option>
                  ))}
                </select>
              </label>

              <label htmlFor="lp-from" className="toolbar-date-field">
                From Date
                <input
                  id="lp-from"
                  type="date"
                  aria-label="From date"
                  value={draftFromDate}
                  onChange={(e) => setDraftFromDate(e.target.value)}
                />
              </label>

              <label htmlFor="lp-to" className="toolbar-date-field">
                To Date
                <input
                  id="lp-to"
                  type="date"
                  aria-label="To date"
                  value={draftToDate}
                  onChange={(e) => setDraftToDate(e.target.value)}
                />
              </label>

              <button type="submit" className="btn btn-primary">
                Apply Filters
              </button>
              {(draftPropertyId || draftFromDate || draftToDate) && (
                <button type="button" className="btn btn-outline" onClick={handleResetFilters}>
                  Reset
                </button>
              )}
            </form>

            {paymentsQuery.isPending && !paymentsQuery.data ? (
              <TableSkeleton rows={5} columns={8} label="Loading received payments..." />
            ) : paymentsQuery.isError && !paymentsQuery.data ? (
              <ErrorState
                error={paymentsQuery.error}
                fallbackMessage="Failed to load rent payment data."
                onRetry={paymentsQuery.refetch}
              />
            ) : payments.length === 0 ? (
              <EmptyState
                title="No completed rent payments"
                description="No completed rent payments match your filter."
              />
            ) : (
              <>
                <div className="table-wrap">
                  <table data-testid="landlord-payments-table">
                    <thead>
                      <tr>
                        <th>Tenant</th>
                        <th>Property</th>
                        <th>Invoice Type</th>
                        <th>Payment Date</th>
                        <th>Method</th>
                        <th>Transaction Ref</th>
                        <th>Amount</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payments.map((p) => (
                        <tr key={p.paymentId}>
                          <td>
                            <Link to={ROUTES.USER_PROFILE(p.tenantId)}>{p.tenantName}</Link>
                          </td>
                          <td>
                            <Link to={ROUTES.PROPERTY_DETAIL(p.propertyId)}>
                              {p.propertyAddress}
                            </Link>
                            <div className="field-hint">{p.district}</div>
                          </td>
                          <td>{p.invoiceType}</td>
                          <td>{p.paymentDate}</td>
                          <td>{p.method}</td>
                          <td>{p.transactionRef || "—"}</td>
                          <td>
                            <strong>{p.amountPaid.toLocaleString()} EGP</strong>
                          </td>
                          <td>
                            <StatusBadge status={p.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {paymentsQuery.data && (
                  <Pagination
                    page={paymentsQuery.data.page}
                    totalPages={paymentsQuery.data.totalPages}
                    totalCount={paymentsQuery.data.totalCount}
                    pageSize={paymentsQuery.data.pageSize}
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
        </>
      ) : (
        <>
          {overdueQuery.isPending && !overdueQuery.data ? (
            <div className="kpi-grid">
              <StatCardSkeleton count={2} />
            </div>
          ) : (
            <div className="kpi-grid">
              <div className="kpi-card">
                <div className="kpi-label">Overdue Balance (This Page)</div>
                <div
                  className="kpi-value"
                  style={{ color: totalOverdue > 0 ? "var(--badge-red-text)" : undefined }}
                >
                  {totalOverdue.toLocaleString()} EGP
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Total Overdue Tenant Invoices</div>
                <div className="kpi-value">
                  {overdueQuery.data?.totalCount ?? overdueItems.length}
                </div>
              </div>
            </div>
          )}

          <div className="card">
            {overdueQuery.isPending && !overdueQuery.data ? (
              <TableSkeleton rows={5} columns={8} label="Loading overdue balances..." />
            ) : overdueQuery.isError && !overdueQuery.data ? (
              <ErrorState
                error={overdueQuery.error}
                fallbackMessage="Failed to load overdue balances."
                onRetry={overdueQuery.refetch}
              />
            ) : overdueItems.length === 0 ? (
              <EmptyState
                title="No overdue balances"
                description="No overdue tenant balances across your properties."
              />
            ) : (
              <>
                <div className="table-wrap">
                  <table data-testid="landlord-overdue-table">
                    <thead>
                      <tr>
                        <th>Tenant</th>
                        <th>Property</th>
                        <th>Invoice Type</th>
                        <th>Due Date</th>
                        <th>Days Overdue</th>
                        <th>Billed / Paid</th>
                        <th>Balance Due</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {overdueItems.map((item) => (
                        <tr key={item.invoiceId}>
                          <td>
                            <Link to={ROUTES.USER_PROFILE(item.tenantId)}>{item.tenantName}</Link>
                            {item.tenantPhone && (
                              <div className="field-hint">{item.tenantPhone}</div>
                            )}
                          </td>
                          <td>
                            <Link to={ROUTES.PROPERTY_DETAIL(item.propertyId)}>
                              {item.propertyAddress}
                            </Link>
                            <div className="field-hint">{item.district}</div>
                          </td>
                          <td>{item.type}</td>
                          <td>{item.dueDate}</td>
                          <td>
                            <strong style={{ color: "var(--badge-red-text)" }}>
                              {item.daysOverdue} {item.daysOverdue === 1 ? "day" : "days"}
                            </strong>
                          </td>
                          <td>
                            {item.amountToPay.toLocaleString()} EGP
                            <div className="field-hint">
                              Paid: {item.paidAmount.toLocaleString()} EGP
                            </div>
                          </td>
                          <td>
                            <strong>{item.balanceDue.toLocaleString()} EGP</strong>
                          </td>
                          <td>
                            <StatusBadge status={item.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {overdueQuery.data && (
                  <Pagination
                    page={overdueQuery.data.page}
                    totalPages={overdueQuery.data.totalPages}
                    totalCount={overdueQuery.data.totalCount}
                    pageSize={overdueQuery.data.pageSize}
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
        </>
      )}
    </div>
  );
};
