export interface RentalApplicationItem {
  applicationId: number;
  tenantId: number;
  tenantName: string;
  tenantAvgRating?: number | null;
  tenantReviewCount?: number;
  propertyId: number;
  propertyAddress: string;
  propertyDistrict: string;
  applicationDate: string;
  moveInDate?: string | null;
  monthlyRent?: number | null;
  status: string;
  notes?: string | null;
  leaseId?: number | null;
}

export interface CreateApplicationPayload {
  propertyId: number;
  notes?: string | null;
  moveInDate?: string | null;
  monthlyRent?: number | null;
}

export interface DecideApplicationPayload {
  isApproved: boolean;
  startDate?: string | null;
  endDate?: string | null;
  notes?: string | null;
  securityDeposit?: number | null;
  termsAndConditions?: string | null;
}

export interface CreatedLeaseBrief {
  leaseId: number;
  applicationId: number;
  startDate: string;
  endDate: string;
  securityDeposit?: number | null;
  termsAndConditions?: string | null;
  status: string;
}

export interface DecideApplicationResponse {
  message: string;
  applicationId: number;
  status: string;
  notes?: string | null;
  cancelledViewingsCount: number;
  lease?: CreatedLeaseBrief | null;
}

export interface CancelApplicationResponse {
  message: string;
  applicationId: number;
  status: string;
  notes?: string | null;
}
