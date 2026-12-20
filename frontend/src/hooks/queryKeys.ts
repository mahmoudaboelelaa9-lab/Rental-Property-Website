export const queryKeys = {
  users: {
    all: ["users"] as const,
    me: () => [...queryKeys.users.all, "me"] as const,
    profile: (id: number | string) => [...queryKeys.users.all, "profile", String(id)] as const,
    adminList: (params: Record<string, unknown>) =>
      [...queryKeys.users.all, "admin-list", params] as const,
  },
  properties: {
    all: ["properties"] as const,
    districts: () => [...queryKeys.properties.all, "districts"] as const,
    browse: (params: Record<string, unknown>) =>
      [...queryKeys.properties.all, "browse", params] as const,
    detail: (id: number | string) => [...queryKeys.properties.all, "detail", String(id)] as const,
    reviews: (id: number | string, page?: number) =>
      [...queryKeys.properties.all, "reviews", String(id), page ?? 1] as const,
    landlordList: (params?: Record<string, unknown>) =>
      [...queryKeys.properties.all, "landlord-list", params ?? {}] as const,
    adminList: (params: Record<string, unknown>) =>
      [...queryKeys.properties.all, "admin-list", params] as const,
    flagged: (params: Record<string, unknown>) =>
      [...queryKeys.properties.all, "flagged", params] as const,
  },
  amenities: {
    all: ["amenities"] as const,
    lookup: () => [...queryKeys.amenities.all, "lookup"] as const,
    adminList: (params: Record<string, unknown>) =>
      [...queryKeys.amenities.all, "admin-list", params] as const,
  },
  viewings: {
    all: ["viewings"] as const,
    mine: (params: Record<string, unknown>) => [...queryKeys.viewings.all, "mine", params] as const,
    landlord: (params: Record<string, unknown>) =>
      [...queryKeys.viewings.all, "landlord", params] as const,
    admin: (params: Record<string, unknown>) =>
      [...queryKeys.viewings.all, "admin", params] as const,
  },
  applications: {
    all: ["applications"] as const,
    mine: (params: Record<string, unknown>) =>
      [...queryKeys.applications.all, "mine", params] as const,
    landlord: (params: Record<string, unknown>) =>
      [...queryKeys.applications.all, "landlord", params] as const,
  },
  leases: {
    all: ["leases"] as const,
    mine: (params: Record<string, unknown>) => [...queryKeys.leases.all, "mine", params] as const,
    admin: (params: Record<string, unknown>) => [...queryKeys.leases.all, "admin", params] as const,
    detail: (leaseId: number | string) =>
      [...queryKeys.leases.all, "detail", String(leaseId)] as const,
    occupants: (leaseId: number | string) =>
      [...queryKeys.leases.all, "occupants", String(leaseId)] as const,
  },
  billing: {
    all: ["billing"] as const,
    myInvoices: (params: Record<string, unknown>) =>
      [...queryKeys.billing.all, "my-invoices", params] as const,
    invoiceDetail: (id: number | string) =>
      [...queryKeys.billing.all, "invoice-detail", String(id)] as const,
    landlordPayments: (params: Record<string, unknown>) =>
      [...queryKeys.billing.all, "landlord-payments", params] as const,
    landlordOverdue: (params: Record<string, unknown>) =>
      [...queryKeys.billing.all, "landlord-overdue", params] as const,
    adminInvoices: (params: Record<string, unknown>) =>
      [...queryKeys.billing.all, "admin-invoices", params] as const,
  },
  governance: {
    all: ["governance"] as const,
    myComplaints: (params: Record<string, unknown>) =>
      [...queryKeys.governance.all, "my-complaints", params] as const,
    myPenalties: (params: Record<string, unknown>) =>
      [...queryKeys.governance.all, "my-penalties", params] as const,
    complaintLeases: () => [...queryKeys.governance.all, "complaint-leases"] as const,
    adminComplaints: (params: Record<string, unknown>) =>
      [...queryKeys.governance.all, "admin-complaints", params] as const,
    adminComplaintsByUser: (userId: number | string) =>
      [...queryKeys.governance.all, "admin-complaints", "involved", String(userId)] as const,
    adminPenalties: (params: Record<string, unknown>) =>
      [...queryKeys.governance.all, "admin-penalties", params] as const,
    adminBans: (params: Record<string, unknown>) =>
      [...queryKeys.governance.all, "admin-bans", params] as const,
    tenantTargets: (tenantId: number | string) =>
      [...queryKeys.governance.all, "tenant-targets", String(tenantId)] as const,
  },
  maintenance: {
    all: ["maintenance"] as const,
    myLeases: () => [...queryKeys.maintenance.all, "my-leases"] as const,
    mine: (params: Record<string, unknown>) =>
      [...queryKeys.maintenance.all, "mine", params] as const,
    landlord: (params: Record<string, unknown>) =>
      [...queryKeys.maintenance.all, "landlord", params] as const,
    landlordOrders: () => [...queryKeys.maintenance.all, "landlord-orders"] as const,
    admin: (params: Record<string, unknown>) =>
      [...queryKeys.maintenance.all, "admin", params] as const,
    detail: (reqId: number | string) =>
      [...queryKeys.maintenance.all, "detail", String(reqId)] as const,
  },
  inspections: {
    all: ["inspections"] as const,
    eligibleLeases: () => [...queryKeys.inspections.all, "eligible-leases"] as const,
    landlordList: (params: Record<string, unknown>) =>
      [...queryKeys.inspections.all, "landlord-list", params] as const,
    tenantList: (params: Record<string, unknown>) =>
      [...queryKeys.inspections.all, "tenant-list", params] as const,
    detail: (id: number | string, lookupBy?: string) =>
      [...queryKeys.inspections.all, "detail", lookupBy ?? "report", String(id)] as const,
  },
  marketplace: {
    all: ["marketplace"] as const,
    catalog: (params: Record<string, unknown>) =>
      [...queryKeys.marketplace.all, "catalog", params] as const,
    adminCatalog: (params: Record<string, unknown>) =>
      [...queryKeys.marketplace.all, "admin-catalog", params] as const,
    landlordOrders: (params: Record<string, unknown>) =>
      [...queryKeys.marketplace.all, "landlord-orders", params] as const,
    orderMaintenanceOptions: () =>
      [...queryKeys.marketplace.all, "order-maintenance-options"] as const,
  },
  expenses: {
    all: ["expenses"] as const,
    landlordList: (params: Record<string, unknown>) =>
      [...queryKeys.expenses.all, "landlord-list", params] as const,
    financialSummary: (params: Record<string, unknown>) =>
      [...queryKeys.expenses.all, "financial-summary", params] as const,
  },
  reviews: {
    all: ["reviews"] as const,
    tenantMine: () => [...queryKeys.reviews.all, "tenant-mine"] as const,
    landlordOverview: (params: Record<string, unknown>) =>
      [...queryKeys.reviews.all, "landlord-overview", params] as const,
    tenantReviewsForLandlord: (tenantId: number | string) =>
      [...queryKeys.reviews.all, "tenant-reviews", String(tenantId)] as const,
  },
  tenants: {
    all: ["tenants"] as const,
    landlordDirectory: (params: Record<string, unknown>) =>
      [...queryKeys.tenants.all, "landlord-directory", params] as const,
    landlordHistory: (tenantId: number | string) =>
      [...queryKeys.tenants.all, "landlord-history", String(tenantId)] as const,
  },
  reports: {
    all: ["reports"] as const,
    managerial: (range: Record<string, unknown>) =>
      [...queryKeys.reports.all, "managerial", range] as const,
    adminDetailed: (params: Record<string, unknown>) =>
      [...queryKeys.reports.all, "admin-detailed", params] as const,
    landlordDetailed: (params: Record<string, unknown>) =>
      [...queryKeys.reports.all, "landlord-detailed", params] as const,
  },
} as const;
