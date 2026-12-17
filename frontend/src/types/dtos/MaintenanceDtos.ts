export type MaintenanceStatus = "Open" | "In Progress" | "Resolved" | "Closed";

export interface MaintenanceLeaseOption {
  leaseId: number;
  propertyId: number;
  propertyAddress: string;
  district: string;
  landlordName: string;
  status: string;
  startDate: string;
  endDate: string;
}

export interface LinkableServiceOrderOption {
  orderId: number;
  orderDate: string;
  status: string;
  totalAmount: number;
  packageSummary: string;
  maintenanceReqId?: number | null;
}

export interface MaintenanceRequest {
  reqId: number;
  leaseId?: number | null;
  propertyId?: number | null;
  propertyAddress: string;
  district: string;
  tenantId: number;
  tenantName: string;
  landlordId?: number | null;
  landlordName: string;
  requestDate: string;
  description: string;
  status: MaintenanceStatus;
  resolutionMethod?: string | null;
  estimatedCost?: number | null;
  actualCost?: number | null;
  resolvedDate?: string | null;
  recordedExpense: number;
  expenseId?: number | null;
  serviceOrderId?: number | null;
  fromDamageReportId?: number | null;
  fromDamageItemNo?: number | null;
}

export interface MaintenanceRequestDetail extends MaintenanceRequest {
  expenseDate?: string | null;
  expenseCategory?: string | null;
  expenseDescription?: string | null;
  serviceOrderStatus?: string | null;
  serviceOrderDate?: string | null;
  serviceOrderTotal?: number | null;
  serviceOrderPackages: string[];
  damageDescription?: string | null;
  damageCost?: number | null;
}

export interface CreateMaintenanceRequestPayload {
  leaseId: number;
  description: string;
}

export interface StartMaintenancePayload {
  estimatedCost?: number | null;
  resolutionMethod?: string | null;
}

export interface UpdateMaintenancePayload {
  status?: string | null;
  estimatedCost?: number | null;
  resolutionMethod?: string | null;
}

export interface ResolveMaintenanceInternalPayload {
  serviceOrderId: number;
  description?: string | null;
  resolutionMethod?: string | null;
  markResolved?: boolean;
}

export interface ResolveMaintenanceExternalPayload {
  amount: number;
  description: string;
  resolutionMethod?: string | null;
  markResolved?: boolean;
}

export interface MaintenanceResolveResponse {
  message: string;
  expenseId: number;
  recordedAmount: number;
  request: MaintenanceRequestDetail;
}
