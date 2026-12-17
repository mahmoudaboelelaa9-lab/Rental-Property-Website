export type InvoiceStatus =
  | "Unpaid"
  | "Paid"
  | "Partially Paid"
  | "Overdue"
  | "Cancelled";

export type InvoiceType =
  | "Monthly Rent"
  | "Security Deposit"
  | "Penalty Adjustment"
  | "Inspection Settlement"
  | "Utility";

export type PaymentMethod =
  | "Bank Transfer"
  | "Credit Card"
  | "Debit Card"
  | "Cash"
  | "Digital Wallet";

export const INVOICE_STATUS_OPTIONS: InvoiceStatus[] = [
  "Unpaid",
  "Partially Paid",
  "Overdue",
  "Paid",
  "Cancelled",
];

export const INVOICE_TYPE_OPTIONS: InvoiceType[] = [
  "Monthly Rent",
  "Security Deposit",
  "Penalty Adjustment",
  "Inspection Settlement",
  "Utility",
];

export const PAYMENT_METHOD_OPTIONS: PaymentMethod[] = [
  "Credit Card",
  "Debit Card",
  "Bank Transfer",
  "Digital Wallet",
  "Cash",
];

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface TenantInvoiceItem {
  invoiceId: number;
  leaseId: number;
  propertyId: number;
  propertyAddress: string;
  district: string;
  landlordName: string;
  issueDate: string;
  dueDate: string;
  type: InvoiceType;
  status: InvoiceStatus;
  originalAmount: number;
  adjustmentTotal: number;
  amountToPay: number;
  paidAmount: number;
  balanceDue: number;
  adjustmentNotes?: string | null;
}

export interface InvoicePaymentItem {
  paymentId: number;
  transactionRef?: string | null;
  paymentDate: string;
  amountPaid: number;
  method: string;
  status: string;
}

export interface InvoicePenaltyAudit {
  penaltyId: number;
  type: string;
  amount: number;
  reason?: string | null;
  source: string;
  issuedAt: string;
  adminName: string;
  complaintId?: number | null;
}

export interface InvoiceDetail {
  invoiceId: number;
  leaseId: number;
  propertyId: number;
  propertyAddress: string;
  district: string;
  tenantId: number;
  tenantName: string;
  landlordId: number;
  landlordName: string;
  issueDate: string;
  dueDate: string;
  type: InvoiceType;
  status: InvoiceStatus;
  originalAmount: number;
  adjustmentTotal: number;
  amountToPay: number;
  paidAmount: number;
  balanceDue: number;
  adjustmentNotes?: string | null;
  lastAdjustedAt?: string | null;
  lastAdjustedByName?: string | null;
  payments: InvoicePaymentItem[];
  penalties: InvoicePenaltyAudit[];
}

export interface PayInvoicePayload {
  amountPaid: number;
  method: PaymentMethod;
}

export interface PayInvoiceResponse {
  message: string;
  payment: InvoicePaymentItem;
  invoice: InvoiceDetail;
}

export interface LandlordPaymentItem {
  paymentId: number;
  invoiceId: number;
  leaseId: number;
  propertyId: number;
  propertyAddress: string;
  district: string;
  tenantId: number;
  tenantName: string;
  invoiceType: string;
  paymentDate: string;
  method: string;
  transactionRef?: string | null;
  amountPaid: number;
  status: string;
}

export interface LandlordOverdueItem {
  invoiceId: number;
  leaseId: number;
  propertyId: number;
  propertyAddress: string;
  district: string;
  tenantId: number;
  tenantName: string;
  tenantPhone?: string | null;
  type: string;
  status: string;
  issueDate: string;
  dueDate: string;
  daysOverdue: number;
  amountToPay: number;
  paidAmount: number;
  balanceDue: number;
}

export interface AdminInvoiceItem {
  invoiceId: number;
  leaseId: number;
  propertyId: number;
  propertyAddress: string;
  district: string;
  tenantId: number;
  tenantName: string;
  tenantUserName?: string;
  landlordName: string;
  landlordUserName?: string;
  issueDate: string;
  dueDate: string;
  type: InvoiceType;
  status: InvoiceStatus;
  originalAmount: number;
  adjustmentTotal: number;
  amountToPay: number;
  paidAmount: number;
  balanceDue: number;
  adjustmentNotes?: string | null;
  lastAdjustedAt?: string | null;
  lastAdjustedByName?: string | null;
}

export interface AdjustInvoicePayload {
  adjustmentAmount: number;
  reason: string;
  complaintId?: number | null;
}
