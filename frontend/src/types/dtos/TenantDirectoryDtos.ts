import type { LeaseOccupant } from "../../features/leases/types";
import type { TenantReviewItem } from "./ReviewDtos";

export type TenantDirectoryFilter = "all" | "current" | "past";

export interface LandlordTenantDirectoryItem {
  tenantId: number;
  fullName: string;
  userName: string;
  email: string;
  phone?: string | null;
  isCurrentTenant: boolean;
  totalLeases: number;
  activeLeases: number;
  latestPropertyAddress?: string | null;
  latestPropertyDistrict?: string | null;
  latestLeaseStartDate?: string | null;
  latestLeaseEndDate?: string | null;
  avgRating: number;
  reviewCount: number;
  myRating?: number | null;
}

export interface LandlordTenantLeaseHistoryItem {
  leaseId: number;
  propertyId: number;
  propertyAddress: string;
  district: string;
  startDate: string;
  endDate: string;
  monthlyRent?: number | null;
  securityDeposit?: number | null;
  status: string;
  totalBilled: number;
  totalPaid: number;
  overdueBalance: number;
  occupants: LeaseOccupant[];
}

export interface LandlordTenantDetail {
  tenantId: number;
  fullName: string;
  userName: string;
  email: string;
  phone?: string | null;
  dateOfBirth?: string | null;
  age?: number | null;
  accountStatus: string;
  avgRating: number;
  reviewCount: number;
  canRate: boolean;
  myReview?: TenantReviewItem | null;
  reviews: TenantReviewItem[];
  leases: LandlordTenantLeaseHistoryItem[];
}
