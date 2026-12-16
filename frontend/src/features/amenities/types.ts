export interface Amenity {
  amenityId: number;
  name: string;
  description?: string | null;
}

export interface AmenityPayload {
  name: string;
  description?: string | null;
}
