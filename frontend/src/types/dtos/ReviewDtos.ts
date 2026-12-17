import type { PagedResponse } from "../responses/PagedResponse";

export interface UpsertPropertyReviewPayload {
  propertyId: number;
  rate: number;
  comment?: string | null;
}

export interface UpsertLandlordReviewPayload {
  landlordId: number;
  rate: number;
  comment?: string | null;
}

export interface UpsertTenantReviewPayload {
  tenantId: number;
  rate: number;
  comment?: string | null;
}

export interface PropertyReviewItem {
  tenantId: number;
  tenantName: string;
  propertyId: number;
  propertyAddress: string;
  district: string;
  rate: number;
  comment?: string | null;
  createdAt: string;
}

export interface PropertyReviewsSummary {
  propertyId: number;
  propertyAddress: string;
  avgRating: number;
  reviewCount: number;
  reviews: PagedResponse<PropertyReviewItem>;
}

export interface LandlordReviewItem {
  tenantId: number;
  tenantName: string;
  landlordId: number;
  landlordName: string;
  rate: number;
  comment?: string | null;
  createdAt: string;
}

export interface TenantReviewItem {
  landlordId: number;
  landlordName: string;
  tenantId: number;
  tenantName: string;
  rate: number;
  comment?: string | null;
  createdAt: string;
}

export interface EligiblePropertyReviewTarget {
  propertyId: number;
  propertyAddress: string;
  district: string;
  landlordId: number;
  landlordName: string;
  existingReview?: PropertyReviewItem | null;
}

export interface EligibleLandlordReviewTarget {
  landlordId: number;
  landlordName: string;
  landlordUserName: string;
  existingReview?: LandlordReviewItem | null;
}

export interface TenantMyReviewsOverview {
  eligibleProperties: EligiblePropertyReviewTarget[];
  eligibleLandlords: EligibleLandlordReviewTarget[];
  propertyReviews: PropertyReviewItem[];
  landlordReviews: LandlordReviewItem[];
}

export interface LandlordPropertyOption {
  propertyId: number;
  address: string;
  district: string;
  avgRating: number;
  reviewCount: number;
}

export interface LandlordReviewsDashboard {
  landlordId: number;
  landlordName: string;
  landlordAvgRating: number;
  landlordReviewCount: number;
  overallPropertyAvgRating: number;
  totalPropertyReviewsCount: number;
  properties: LandlordPropertyOption[];
  propertyReviews: PagedResponse<PropertyReviewItem>;
  landlordReviews: LandlordReviewItem[];
  myTenantReviews: TenantReviewItem[];
}

export interface TenantReviewsSummary {
  tenantId: number;
  tenantName: string;
  tenantUserName: string;
  avgRating: number;
  reviewCount: number;
  canRate: boolean;
  myReview?: TenantReviewItem | null;
  reviews: PagedResponse<TenantReviewItem>;
}
