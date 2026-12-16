import type { Amenity } from "../amenities/types";

export type PropertyStatus =
  | "Pending Approval"
  | "Available"
  | "Rented"
  | "Under Maintenance"
  | "Inactive";

export interface PropertyItem {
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

export interface PropertyFilters {
  district?: string;
  minPrice?: number;
  maxPrice?: number;
  minRooms?: number;
  amenityId?: number;
  search?: string;
}

export interface CreatePropertyPayload {
  address: string;
  district: string;
  roomsCount: number;
  bathroomsCount: number;
  size: number;
  price: number;
  maxOccupants?: number | null;
  description?: string | null;
  amenityIds: number[];
}

export interface UpdatePropertyPayload extends CreatePropertyPayload {
  status?: PropertyStatus;
}
