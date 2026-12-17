export interface AmenityDto {
  amenityId: number;
  name: string;
  description?: string | null;
  propertyCount: number;
}

export interface CreateAmenityPayload {
  name: string;
  description?: string | null;
}

export interface Amenity {
  amenityId: number;
  name: string;
  description?: string | null;
  propertyCount?: number;
}

export interface AmenityPayload {
  name: string;
  description?: string | null;
}
