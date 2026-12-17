export const PROPERTY_STATUSES = [
  "Pending Approval",
  "Available",
  "Rented",
  "Under Maintenance",
  "Inactive",
] as const;

export const LEASE_STATUSES = ["Active", "Pending Termination", "Expired", "Terminated"] as const;

export const VIEWING_STATUSES = ["Scheduled", "Completed", "Cancelled", "No-Show"] as const;

export const APPLICATION_STATUSES = ["Pending", "Approved", "Rejected", "Withdrawn"] as const;

export const INVOICE_STATUSES = [
  "Unpaid",
  "Partially Paid",
  "Paid",
  "Overdue",
  "Cancelled",
] as const;

export const MAINTENANCE_STATUSES = ["Pending", "In Progress", "Resolved", "Closed"] as const;

export const INSPECTION_STATUSES = ["Pending Settlement", "Settled", "Closed"] as const;

export const COMPLAINT_STATUSES = ["Open", "Under Review", "Resolved", "Dismissed"] as const;

export const ORDER_STATUSES = ["Pending", "In Progress", "Completed", "Cancelled"] as const;

export const EXPENSE_CATEGORIES = ["Maintenance", "Service Order", "Penalty", "Other"] as const;

export const ACCOUNT_STATUSES = ["Active", "Suspended", "Deactivated"] as const;

export const USER_ROLES = ["Tenant", "Landlord", "Admin"] as const;
