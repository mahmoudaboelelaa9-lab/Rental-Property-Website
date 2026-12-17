import type { DataTableColumn } from "../../../../components/common/DataTable";
import { StatusBadge } from "../../../../components/StatusBadge";
import type {
  D1DistrictInvoiceRow,
  D3MaintenanceAuditReport,
  D3MaintenanceAuditRow,
  D4GovernanceLedgerReport,
  D4GovernanceLedgerRow,
} from "../../../../types/dtos/ReportDtos";
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  truncateText,
} from "../../../../utils/Formatter";

export type D3GroupedPropertyRow =
  D3MaintenanceAuditReport["propertyCostChart"][number];

export type D4GroupedGovernanceRow =
  D4GovernanceLedgerReport["sourceBreakdownChart"][number];

export const d1Columns: DataTableColumn<D1DistrictInvoiceRow>[] = [
  {
    key: "district",
    header: "District",
    sortKey: "district",
    render: (r) => <strong>{r.district}</strong>,
  },
  {
    key: "status",
    header: "Invoice Status",
    sortKey: "status",
    render: (r) => <StatusBadge status={r.status} />,
  },
  { key: "type", header: "Invoice Type", sortKey: "type", render: (r) => r.type },
  {
    key: "count",
    header: "Invoices",
    sortKey: "invoicecount",
    align: "right",
    render: (r) => r.invoiceCount,
  },
  {
    key: "orig",
    header: "Original",
    align: "right",
    render: (r) => formatCurrency(r.originalTotal),
  },
  {
    key: "adj",
    header: "Adjustments",
    align: "right",
    render: (r) => formatCurrency(r.netAdjustments),
  },
  {
    key: "billed",
    header: "Billed Total",
    sortKey: "billedtotal",
    align: "right",
    render: (r) => <strong>{formatCurrency(r.billedTotal)}</strong>,
  },
  {
    key: "paid",
    header: "Paid Total",
    sortKey: "paidtotal",
    align: "right",
    render: (r) => formatCurrency(r.paidTotal),
  },
  {
    key: "due",
    header: "Balance Due",
    sortKey: "balancedue",
    align: "right",
    render: (r) => formatCurrency(r.balanceDue),
  },
];

export const d3Columns: DataTableColumn<D3MaintenanceAuditRow>[] = [
  {
    key: "property",
    header: "Property",
    sortKey: "propertyaddress",
    render: (r) => (
      <div>
        <strong>{r.propertyAddress}</strong>
        <div className="field-hint">{r.district}</div>
      </div>
    ),
  },
  {
    key: "parties",
    header: "Tenant / Landlord",
    render: (r) => (
      <div>
        <div>T: {r.tenantName}</div>
        <div className="field-hint">L: {r.landlordName}</div>
      </div>
    ),
  },
  { key: "desc", header: "Issue", render: (r) => truncateText(r.description, 55) },
  {
    key: "status",
    header: "Status",
    sortKey: "status",
    render: (r) => <StatusBadge status={r.status} />,
  },
  {
    key: "dates",
    header: "Requested / Days",
    sortKey: "resolutiondays",
    render: (r) => (
      <div>
        <div>{formatDate(r.requestDate)}</div>
        <div className="field-hint">
          {r.resolutionDays != null ? `${r.resolutionDays} day(s)` : "Open"}
        </div>
      </div>
    ),
  },
  { key: "method", header: "Resolution Method", render: (r) => r.resolutionMethod || "—" },
  {
    key: "actual",
    header: "Actual Cost",
    sortKey: "actualcost",
    align: "right",
    render: (r) => (r.actualCost != null ? formatCurrency(r.actualCost) : "—"),
  },
  {
    key: "expense",
    header: "Landlord Expense",
    sortKey: "recordedexpense",
    align: "right",
    render: (r) => <strong>{formatCurrency(r.recordedExpense)}</strong>,
  },
];

export const d3GroupedColumns: DataTableColumn<D3GroupedPropertyRow>[] = [
  {
    key: "property",
    header: "Property",
    sortKey: "propertyaddress",
    render: (r) => <strong>{r.propertyAddress}</strong>,
  },
  {
    key: "requests",
    header: "Requests Count",
    sortKey: "requestscount",
    align: "right",
    render: (r) => r.requestsCount,
  },
  {
    key: "actual",
    header: "Total Actual Cost",
    sortKey: "totalactualcost",
    align: "right",
    render: (r) => formatCurrency(r.totalActualCost),
  },
  {
    key: "avgActual",
    header: "Avg Cost / Request",
    sortKey: "avgactualcost",
    align: "right",
    render: (r) =>
      formatCurrency(r.requestsCount > 0 ? r.totalActualCost / r.requestsCount : 0),
  },
  {
    key: "expense",
    header: "Total Landlord Expense",
    sortKey: "totalrecordedexpense",
    align: "right",
    render: (r) => <strong>{formatCurrency(r.totalRecordedExpense)}</strong>,
  },
  {
    key: "variance",
    header: "Cost vs. Expense Diff",
    sortKey: "variance",
    align: "right",
    render: (r) => formatCurrency(r.totalActualCost - r.totalRecordedExpense),
  },
];

export const d4Columns: DataTableColumn<D4GovernanceLedgerRow>[] = [
  {
    key: "role",
    header: "Recipient Role",
    sortKey: "recipientrole",
    render: (r) => r.recipientRole,
  },
  {
    key: "recipient",
    header: "Recipient",
    sortKey: "recipientname",
    render: (r) => (
      <div>
        <strong>{r.recipientName}</strong>
        <div className="field-hint">@{r.recipientUserName}</div>
      </div>
    ),
  },
  {
    key: "type",
    header: "Penalty Type",
    sortKey: "penaltytype",
    render: (r) => <StatusBadge status={r.penaltyType} />,
  },
  { key: "source", header: "Source", sortKey: "source", render: (r) => r.source },
  { key: "admin", header: "Issuing Admin", render: (r) => r.issuingAdminName },
  { key: "reason", header: "Reason", render: (r) => truncateText(r.reason, 55) || "—" },
  {
    key: "amount",
    header: "Amount",
    sortKey: "amount",
    align: "right",
    render: (r) => formatCurrency(r.amount),
  },
  {
    key: "ban",
    header: "Ban Window / Status",
    render: (r) => `${r.status} · ${r.banPeriodSummary}`,
  },
  {
    key: "issued",
    header: "Issued At",
    sortKey: "issuedat",
    render: (r) => formatDateTime(r.issuedAt),
  },
];

export const d4GroupedColumns: DataTableColumn<D4GroupedGovernanceRow>[] = [
  {
    key: "category",
    header: "Role & Penalty Type",
    sortKey: "category",
    render: (r) => <strong>{r.category}</strong>,
  },
  {
    key: "direct",
    header: "Direct Actions",
    sortKey: "directcount",
    align: "right",
    render: (r) => r.directCount,
  },
  {
    key: "complaint",
    header: "Complaint-Linked",
    sortKey: "complaintcount",
    align: "right",
    render: (r) => r.complaintCount,
  },
  {
    key: "totalActions",
    header: "Total Actions",
    sortKey: "totalactions",
    align: "right",
    render: (r) => <strong>{r.directCount + r.complaintCount}</strong>,
  },
  {
    key: "totalAmount",
    header: "Total Penalty Amount",
    sortKey: "totalamount",
    align: "right",
    render: (r) => <strong>{formatCurrency(r.totalAmount)}</strong>,
  },
  {
    key: "avgAmount",
    header: "Avg Amount / Action",
    sortKey: "avgamount",
    align: "right",
    render: (r) => {
      const total = r.directCount + r.complaintCount;
      return formatCurrency(total > 0 ? r.totalAmount / total : 0);
    },
  },
];