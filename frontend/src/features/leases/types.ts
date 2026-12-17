export type LeaseStatus =
  | "Active"
  | "Pending Termination"
  | "Expired"
  | "Terminated"
  | "Renewed";

export const LEASE_STATUS_OPTIONS: LeaseStatus[] = [
  "Active",
  "Pending Termination",
  "Expired",
  "Terminated",
  "Renewed",
];

export interface LeaseSummary {
  leaseId: number;
  applicationId: number;
  startDate: string;
  endDate: string;
  securityDeposit?: number | null;
  termsAndConditions?: string | null;
  status: LeaseStatus;
  monthlyRent?: number | null;
  tenantName: string;
  landlordName: string;
  propertyAddress: string;
  propertyDistrict: string;
  occupantsCount: number;
}

export interface LeaseProperty {
  propertyId: number;
  landlordId: number;
  landlordName: string;
  address: string;
  district: string;
  status: string;
  maxOccupants?: number | null;
}

export interface LeaseOccupant {
  occupantNo: number;
  fname: string;
  lname: string;
  fullName: string;
  relationship?: string | null;
  dateOfBirth?: string | null;
  age?: number | null;
}

export interface LeaseDetail {
  leaseId: number;
  applicationId: number;
  startDate: string;
  endDate: string;
  securityDeposit?: number | null;
  termsAndConditions?: string | null;
  status: LeaseStatus;
  monthlyRent?: number | null;
  tenantId: number;
  tenantName: string;
  property: LeaseProperty;
  occupants: LeaseOccupant[];
}

export interface UpdateLeasePayload {
  startDate?: string | null;
  endDate: string;
  securityDeposit: number;
  termsAndConditions?: string | null;
}

export interface AddOccupantPayload {
  fname: string;
  lname: string;
  relationship?: string | null;
  dateOfBirth?: string | null;
}
