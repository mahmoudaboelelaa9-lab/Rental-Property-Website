import type { DataTableColumn } from "../../../../components/common/DataTable";
import { StatusBadge } from "../../../../components/StatusBadge";
import type {
  D2PropertyStatementRow,
  D3MaintenanceAuditRow,
} from "../../../../types/dtos/ReportDtos";
import { formatCurrency, formatDate, truncateText } from "../../../../utils/Formatter";

export const d2Columns: DataTableColumn<D2PropertyStatementRow>[] = [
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
  { key: "ym", header: "Year-Month", sortKey: "yearmonth", render: (r) => r.yearMonth },
  {
    key: "rent",
    header: "Rent Collected",
    sortKey: "rentcollected",
    align: "right",
    render: (r) => formatCurrency(r.rentCollected),
  },
  {
    key: "maint",
    header: "Maintenance",
    sortKey: "maintenanceexpenses",
    align: "right",
    render: (r) => formatCurrency(r.maintenanceExpenses),
  },
  {
    key: "orders",
    header: "Service Orders",
    sortKey: "serviceorderexpenses",
    align: "right",
    render: (r) => formatCurrency(r.serviceOrderExpenses),
  },
  {
    key: "pen",
    header: "Penalties / Other",
    align: "right",
    render: (r) => formatCurrency(r.penaltyExpenses + r.otherExpenses),
  },
  {
    key: "totExp",
    header: "Total Expenses",
    sortKey: "totalexpenses",
    align: "right",
    render: (r) => formatCurrency(r.totalExpenses),
  },
  {
    key: "net",
    header: "Net Cash Flow",
    sortKey: "netcashflow",
    align: "right",
    render: (r) => <strong>{formatCurrency(r.netCashFlow)}</strong>,
  },
];

export const landlordD3Columns: DataTableColumn<D3MaintenanceAuditRow>[] = [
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
  { key: "tenant", header: "Tenant", render: (r) => r.tenantName },
  { key: "desc", header: "Issue", render: (r) => truncateText(r.description, 55) },
  {
    key: "status",
    header: "Status",
    sortKey: "status",
    render: (r) => <StatusBadge status={r.status} />,
  },
  {
    key: "dates",
    header: "Requested / SLA",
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
  { key: "method", header: "Method", render: (r) => r.resolutionMethod || "—" },
  {
    key: "actual",
    header: "Actual Cost",
    sortKey: "actualcost",
    align: "right",
    render: (r) => (r.actualCost != null ? formatCurrency(r.actualCost) : "—"),
  },
  {
    key: "exp",
    header: "Recorded Expense",
    sortKey: "recordedexpense",
    align: "right",
    render: (r) => <strong>{formatCurrency(r.recordedExpense)}</strong>,
  },
];
