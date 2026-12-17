import { apiClient } from "../client";
import type { PropertyItem, PropertyStatus } from "../../../features/properties/types";

export const LandlordPropertyAPIs = {
  async updateStatus(propertyId: number, status: PropertyStatus): Promise<PropertyItem> {
    const { data } = await apiClient.patch<PropertyItem>(
      `/landlord/properties/${propertyId}/status`,
      { status }
    );
    return data;
  },

  async updateAmenities(propertyId: number, amenityIds: number[]): Promise<PropertyItem> {
    const { data } = await apiClient.put<PropertyItem>(
      `/landlord/properties/${propertyId}/amenities`,
      { amenityIds }
    );
    return data;
  },
};
