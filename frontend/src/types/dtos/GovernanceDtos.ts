export type ComplaintStatus = "Open" | "In Progress" | "Resolved" | "Dismissed";
export type ComplaintInvolvementType = "Against" | "FiledBy";
export type PenaltyType = "Addition" | "Deduction" | "Ban";
export type PenaltySource = "Direct" | "Complaint";
export type PenaltyInvoiceAction =
  | "None"
  | "DecreaseTenantInvoice"
  | "LandlordExpense"
  | "AddTenantInvoice";

export interface ComplaintLeaseOption {
  leaseId: number;
  propertyId: number;
  propertyAddress: string;
  district: string;
  startDate: string;
  endDate: string;
  leaseStatus: string;
  counterpartyName: string;
  counterpartyRole: "Tenant" | "Landlord";
}

export interface ComplaintItem {
  complaintId: number;
  leaseId: number;
  propertyId: number;
  propertyAddress: string;
  district: string;
  leaseStartDate: string;
  leaseEndDate: string;
  tenantId: number;
  tenantName: string;
  tenantUserName: string;
  landlordId: number;
  landlordName: string;
  landlordUserName: string;
  adminId?: number | null;
  adminName?: string | null;
  filedBy: "Tenant" | "Landlord";
  filedByUserId?: number;
  filedByName: string;
  againstUserId?: number;
  againstName: string;
  againstRole: "Tenant" | "Landlord";
  involvementType?: ComplaintInvolvementType | null;
  direction?: "FiledByMe" | "FiledAgainstMe" | null;
  description: string;
  status: ComplaintStatus;
  createdAt: string;
  resolvedAt?: string | null;
  penaltyCount: number;
}

export interface CreateComplaintPayload {
  leaseId: number;
  description: string;
}

export interface AdminComplaintsFilter {
  status?: string;
  filedBy?: string;
  district?: string;
  search?: string;
  involvedUserId?: number;
  page?: number;
  pageSize?: number;
}

export interface CreatePenaltyPayload {
  complaintId?: number | null;
  recipientUserId: number;
  type: "Addition" | "Deduction";
  amount: number;
  reason: string;
  invoiceAction?: PenaltyInvoiceAction;
  targetInvoiceId?: number | null;
  newInvoiceDueDate?: string | null;
  dueDays?: number;
  newInvoiceDescription?: string | null;
}

export interface PenaltyItem {
  penaltyId: number;
  complaintId?: number | null;
  complaintSummary?: string | null;
  invoiceId?: number | null;
  invoiceSummary?: string | null;
  tenantId?: number | null;
  landlordId?: number | null;
  recipientUserId: number;
  recipientName: string;
  recipientRole: "Tenant" | "Landlord";
  source: PenaltySource;
  type: PenaltyType;
  amount: number;
  reason?: string | null;
  issuedAt: string;
  banEndAt?: string | null;
  isPermanentBan: boolean;
  banStatus?: "Active" | "Lifted" | "Expired" | null;
  expenseId?: number | null;
  expenseCategory?: string | null;
}

export interface AdminPenaltiesFilter {
  recipientRole?: string;
  type?: string;
  source?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface TenantPenaltyInvoiceOption {
  invoiceId: number;
  leaseId: number;
  propertyAddress: string;
  district: string;
  type: string;
  status: string;
  issueDate: string;
  dueDate: string;
  amountToPay: number;
  paidAmount: number;
  balanceDue: number;
}

export interface TenantPenaltyLeaseOption {
  leaseId: number;
  propertyAddress: string;
  district: string;
  status: string;
  startDate: string;
  endDate: string;
}

export interface TenantPenaltyTargets {
  tenantId: number;
  tenantName: string;
  invoices: TenantPenaltyInvoiceOption[];
  leases: TenantPenaltyLeaseOption[];
}

export interface IssueBanPayload {
  userId: number;
  isPermanentBan: boolean;
  banEndAt?: string | null;
  reason: string;
  complaintId?: number | null;
}

export interface BanRecord {
  penaltyId: number;
  userId: number;
  userFullName: string;
  userName: string;
  email: string;
  userRole: "Tenant" | "Landlord";
  isCurrentlyBanned: boolean;
  reason?: string | null;
  source: PenaltySource;
  complaintId?: number | null;
  complaintSummary?: string | null;
  issuedAt: string;
  banEndAt?: string | null;
  isPermanentBan: boolean;
  banStatus?: "Active" | "Lifted" | "Expired" | null;
  priorPenaltyCount: number;
}

export interface AdminBansFilter {
  activeOnly?: boolean;
  search?: string;
  page?: number;
  pageSize?: number;
}
