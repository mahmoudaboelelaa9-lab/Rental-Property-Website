import React, { useEffect, useMemo, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import { StatusBadge } from "../../../components/StatusBadge";
import { propertiesApi } from "../../properties/api";
import type { PropertyItem } from "../../properties/types";
import { billingApi } from "../api";
import type { LandlordOverdueItem, LandlordPaymentItem } from "../types";

interface Props {
  view: "payments" | "overdue";
}

export const LandlordPaymentsPage: React.FC<Props> = ({ view }) => {
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [payments, setPayments] = useState<LandlordPaymentItem[]>([]);
  const [overdueItems, setOverdueItems] = useState<LandlordOverdueItem[]>([]);

  const [propertyId, setPropertyId] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    propertiesApi.getLandlordProperties().then(setProperties).catch(() => {});
  }, []);

  const fetchData = async () => {
    setLoading(true);
    setError("");
    try {
      if (view === "payments") {
        if (fromDate && toDate && fromDate > toDate) {
          setError("Start date cannot be after end date.");
          setLoading(false);
          return;
        }
        const data = await billingApi.getLandlordPayments({
          propertyId: propertyId ? Number(propertyId) : undefined,
          from: fromDate || undefined,
          to: toDate || undefined,
        });
        setPayments(data);
      } else {
        const data = await billingApi.getLandlordOverdue();
        setOverdueItems(data);
      }
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load rent payment data."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [view]);

  const totalCollected = useMemo(
    () => payments.reduce((sum, p) => sum + p.amountPaid, 0),
    [payments]
  );

  const totalOverdue = useMemo(
    () => overdueItems.reduce((sum, item) => sum + item.balanceDue, 0),
    [overdueItems]
  );

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Rent Payments & Overdue Balances</h2>
          <p className="subtitle">
            Track completed tenant rent payments and monitor overdue balances across your properties
          </p>
        </div>
        <button type="button" className="btn btn-outline" onClick={fetchData}>
          Refresh
        </button>
      </div>

      <div className="subnav-links" aria-label="Landlord payment views">
        <NavLink
          to="/landlord/payments"
          className={({ isActive }) => `subnav-link${isActive ? " active" : ""}`}
        >
          Received Payments
        </NavLink>
        <NavLink
          to="/landlord/overdue"
          className={({ isActive }) => `subnav-link${isActive ? " active" : ""}`}
        >
          Overdue Balances
        </NavLink>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {view === "payments" ? (
        <>
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-label">Total Rent Collected (Filtered)</div>
              <div className="kpi-value" style={{ color: "var(--badge-green-text)" }}>
                {totalCollected.toLocaleString()} EGP
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Completed Payments</div>
              <div className="kpi-value">{payments.length}</div>
            </div>
          </div>

          <div className="card">
            <form
              className="toolbar"
              onSubmit={(e) => {
                e.preventDefault();
                fetchData();
              }}
            >
              <label className="toolbar-field-wide">
                Property
                <select
                  aria-label="Filter by property"
                  value={propertyId}
                  onChange={(e) => setPropertyId(e.target.value)}
                >
                  <option value="">All My Properties</option>
                  {properties.map((p) => (
                    <option key={p.propertyId} value={p.propertyId}>
                      {p.address} ({p.district})
                    </option>
                  ))}
                </select>
              </label>

              <label className="toolbar-date-field">
                From Date
                <input
                  type="date"
                  aria-label="From date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                />
              </label>

              <label className="toolbar-date-field">
                To Date
                <input
                  type="date"
                  aria-label="To date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                />
              </label>

              <button type="submit" className="btn btn-primary">
                Apply Filters
              </button>
              {(propertyId || fromDate || toDate) && (
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => {
                    setPropertyId("");
                    setFromDate("");
                    setToDate("");
                    billingApi
                      .getLandlordPayments()
                      .then(setPayments)
                      .catch((err) => setError(extractErrorMessage(err)));
                  }}
                >
                  Reset
                </button>
              )}
            </form>

            {loading ? (
              <p>Loading received payments...</p>
            ) : payments.length === 0 ? (
              <p className="subtitle" style={{ margin: 0 }}>
                No completed rent payments match your filter.
              </p>
            ) : (
              <div className="table-wrap">
                <table>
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
                          <Link to={`/users/${p.tenantId}`}>{p.tenantName}</Link>
                        </td>
                        <td>
                          <Link to={`/properties/${p.propertyId}`}>{p.propertyAddress}</Link>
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
            )}
          </div>
        </>
      ) : (
        <>
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-label">Total Overdue Balance</div>
              <div className="kpi-value" style={{ color: totalOverdue > 0 ? "var(--badge-red-text)" : undefined }}>
                {totalOverdue.toLocaleString()} EGP
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Overdue Tenant Invoices</div>
              <div className="kpi-value">{overdueItems.length}</div>
            </div>
          </div>

          <div className="card">
            {loading ? (
              <p>Loading overdue balances...</p>
            ) : overdueItems.length === 0 ? (
              <p className="subtitle" style={{ margin: 0 }}>
                No overdue tenant balances across your properties.
              </p>
            ) : (
              <div className="table-wrap">
                <table>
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
                          <Link to={`/users/${item.tenantId}`}>{item.tenantName}</Link>
                          {item.tenantPhone && <div className="field-hint">{item.tenantPhone}</div>}
                        </td>
                        <td>
                          <Link to={`/properties/${item.propertyId}`}>{item.propertyAddress}</Link>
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
            )}
          </div>
        </>
      )}
    </div>
  );
};
