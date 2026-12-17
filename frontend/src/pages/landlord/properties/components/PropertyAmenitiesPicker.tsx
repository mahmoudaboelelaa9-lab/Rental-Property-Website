import React from "react";
import type { Amenity } from "../../../../types/dtos/AmenityDtos";

interface PropertyAmenitiesPickerProps {
  amenities: Amenity[];
  selectedIds: number[];
  onToggle: (amenityId: number) => void;
}

export const PropertyAmenitiesPicker: React.FC<PropertyAmenitiesPickerProps> = ({
  amenities,
  selectedIds,
  onToggle,
}) => {
  return (
    <div>
      <span
        style={{
          fontSize: "0.88rem",
          fontWeight: 500,
          display: "block",
          marginBottom: "0.5rem",
        }}
      >
        Amenities
      </span>
      <div className="amenity-checkbox-grid">
        {amenities.map((a) => (
          <label key={a.amenityId} className="checkbox-item">
            <input
              type="checkbox"
              checked={selectedIds.includes(a.amenityId)}
              onChange={() => onToggle(a.amenityId)}
            />
            <span>{a.name}</span>
          </label>
        ))}
      </div>
    </div>
  );
};
