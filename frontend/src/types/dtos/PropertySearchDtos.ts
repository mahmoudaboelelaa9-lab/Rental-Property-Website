import type { Amenity } from "../../features/amenities/types";
import type { PropertyStatus } from "../../features/properties/types";

export type PropertySortOption = "rating" | "price_asc" | "price_desc" | "newest";

export interface PropertySearchQuery {
  district?: string;
  minPrice?: number;
  maxPrice?: number;
  minRooms?: number;
  amenityIds?: string;
  search?: string;
  sortBy?: PropertySortOption;
  page?: number;
  pageSize?: number;
}

export interface PropertySearchItem {
  propertyId: number;
  landlordId: number;
  landlordName: string;
  landlordUserName: string;
  landlordPhone?: string | null;
  adminId?: number | null;
  address: string;
  district: string;
  roomsCount: number;
  bathroomsCount: number;
  size: number;
  price: number;
  maxOccupants?: number | null;
  status: PropertyStatus;
  description?: string | null;
  avgRating: number;
  reviewCount: number;
  amenities: Amenity[];
}

export interface FlaggedPropertyItem {
  propertyId: number;
  address: string;
  district: string;
  price: number;
  status: PropertyStatus;
  landlordId: number;
  landlordName: string;
  landlordUserName: string;
  totalComplaints: number;
  openComplaints: number;
  latestComplaintAt?: string | null;
}

export interface ForceDelistResponse {
  message: string;
  cancelledViewingsCount: number;
  property: PropertySearchItem;
}
