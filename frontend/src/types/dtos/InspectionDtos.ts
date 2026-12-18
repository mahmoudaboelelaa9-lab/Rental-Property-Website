export interface EligibleInspectionLease {
  leaseId: number;
  propertyId: number;
  propertyAddress: string;
  district: string;
  tenantId: number;
  tenantName: string;
  startDate: string;
  endDate: string;
  securityDeposit: number;
  status: string;
}

export interface DamageRecord {
  reportId: number;
  itemNo: number;
  description: string;
  cost: number;
  maintenanceReqId?: number | null;
  maintenanceStatus?: string | null;
}

export interface InspectionReportListItem {
  reportId: number;
  leaseId: number;
  propertyId: number;
  propertyAddress: string;
  district: string;
  tenantId: number;
  tenantName: string;
  landlordId: number;
  landlordName: string;
  inspectionDate: string;
  description?: string | null;
  securityDeposit: number;
  damageCount: number;
  totalDamages: number;
  depositToReturnToTenant: number;
  balanceBilledToTenant: number;
  settlementInvoiceId?: number | null;
  settlementInvoiceStatus?: string | null;
  isFinalized: boolean;
}

export interface InspectionReportDetail extends InspectionReportListItem {
  leaseStatus: string;
  leaseStartDate: string;
  leaseEndDate: string;
  damages: DamageRecord[];
}

export interface CreateInspectionReportPayload {
  leaseId: number;
  inspectionDate?: string | null;
  description?: string | null;
}

export interface DamageRecordInputPayload {
  description: string;
  cost: number;
}

export interface FinalizeDepositSettlementPayload {
  dueDays?: number;
}

export interface DepositSettlementResult {
  message: string;
  reportId: number;
  leaseId: number;
  securityDeposit: number;
  totalDamages: number;
  depositToReturnToTenant: number;
  balanceBilledToTenant: number;
  settlementInvoiceId?: number | null;
  invoiceCreated: boolean;
  refundExpenseId?: number | null;
  refundExpenseCreated?: boolean;
}
