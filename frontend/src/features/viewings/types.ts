export type ViewingStatus = "Scheduled" | "Completed" | "Cancelled" | "No-Show";

export interface PropertyViewing {
  tenantId: number;
  tenantName: string;
  tenantPhone?: string | null;
  propertyId: number;
  propertyAddress: string;
  propertyDistrict: string;
  propertyPrice: number;
  landlordId: number;
  landlordName: string;
  landlordPhone?: string | null;
  viewingDate: string;
  viewingTime: string;
  status: ViewingStatus;
  feedbackNotes?: string | null;
}

export interface CreateViewingPayload {
  propertyId: number;
  viewingDate: string;
  viewingTime: string;
  feedbackNotes?: string;
}

export interface UpdateViewingStatusPayload {
  status: ViewingStatus;
  feedbackNotes?: string;
}
