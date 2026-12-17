export interface ServicePackage {
  packageId: number;
  adminId: number;
  adminName: string;
  addedDate: string;
  title: string;
  serviceCategory: string;
  description?: string | null;
  estimatedTime?: string | null;
  price: number;
  isActive: boolean;
  orderUsageCount: number;
}

export interface CreateServicePackagePayload {
  title: string;
  serviceCategory: string;
  description?: string | null;
  estimatedTime?: string | null;
  price: number;
  isActive?: boolean;
}

export interface UpdateServicePackagePayload {
  title: string;
  serviceCategory: string;
  description?: string | null;
  estimatedTime?: string | null;
  price: number;
}

export type ServiceOrderStatus =
  | "Pending"
  | "Confirmed"
  | "In Progress"
  | "Completed"
  | "Cancelled";

export interface ServiceOrderItem {
  packageId: number;
  packageTitle: string;
  serviceCategory: string;
  estimatedTime?: string | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface ServiceOrder {
  orderId: number;
  landlordId: number;
  landlordName: string;
  maintenanceReqId?: number | null;
  maintenanceSummary?: string | null;
  propertyAddress?: string | null;
  district?: string | null;
  orderDate: string;
  status: ServiceOrderStatus;
  totalAmount: number;
  totalItemsCount: number;
  expenseId?: number | null;
  items: ServiceOrderItem[];
}

export interface CreateServiceOrderPayload {
  maintenanceReqId?: number | null;
  items: { packageId: number; quantity: number }[];
}

export interface LandlordMaintenanceOption {
  reqId: number;
  propertyAddress: string;
  district: string;
  tenantName: string;
  description: string;
  status: string;
  requestDate: string;
}
