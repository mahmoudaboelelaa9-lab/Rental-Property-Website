import { z } from "zod";
import {
  MAX_BATHROOMS,
  MAX_NUMERIC_VALUE,
  MAX_OCCUPANTS,
  MAX_ROOMS,
} from "../constants/validation";

export const propertyFormSchema = z.object({
  address: z.string().trim().min(3, "Address must be at least 3 characters.").max(255),
  district: z.string().trim().min(2, "District must be at least 2 characters.").max(100),
  price: z.coerce
    .number({ invalid_type_error: "Monthly rent must be a valid number." })
    .min(1, "Monthly rent must be at least 1 EGP.")
    .max(
      MAX_NUMERIC_VALUE,
      `Monthly rent cannot exceed ${MAX_NUMERIC_VALUE.toLocaleString()} EGP.`
    ),
  size: z.coerce
    .number({ invalid_type_error: "Size must be a valid number." })
    .min(1, "Size must be at least 1 m².")
    .max(MAX_NUMERIC_VALUE, `Size cannot exceed ${MAX_NUMERIC_VALUE.toLocaleString()} m².`),
  roomsCount: z.coerce
    .number({ invalid_type_error: "Rooms must be a valid integer." })
    .int("Rooms must be a whole number.")
    .min(1, "Rooms must be at least 1.")
    .max(MAX_ROOMS, `Rooms cannot exceed ${MAX_ROOMS}.`),
  bathroomsCount: z.coerce
    .number({ invalid_type_error: "Bathrooms must be a valid integer." })
    .int("Bathrooms must be a whole number.")
    .min(1, "Bathrooms must be at least 1.")
    .max(MAX_BATHROOMS, `Bathrooms cannot exceed ${MAX_BATHROOMS}.`),
  maxOccupants: z
    .string()
    .trim()
    .refine(
      (val) => {
        if (val === "") return true;
        const num = Number(val);
        return Number.isInteger(num) && num >= 1 && num <= MAX_OCCUPANTS;
      },
      { message: `Max occupants must be an integer between 1 and ${MAX_OCCUPANTS}.` }
    )
    .optional(),
  description: z.string().trim().max(500, "Description cannot exceed 500 characters.").optional(),
  status: z.string().optional(),
  amenityIds: z.array(z.number().int().positive()),
});

export const amenityFormSchema = z.object({
  amenityName: z
    .string()
    .trim()
    .min(2, "Amenity name must be at least 2 characters.")
    .max(100, "Amenity name cannot exceed 100 characters."),
});

export type PropertyFormValues = z.infer<typeof propertyFormSchema>;
export type AmenityFormValues = z.infer<typeof amenityFormSchema>;
