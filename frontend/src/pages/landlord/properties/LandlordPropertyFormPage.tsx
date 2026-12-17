import React, { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { FormSkeleton, InlineSpinner } from "../../../components/skeleton";
import { ROUTES } from "../../../constants/routes";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { useToast } from "../../../hooks/useToast";
import { queryClient } from "../../../hooks/queryClient";
import { queryKeys } from "../../../hooks/queryKeys";
import { propertyFormSchema, type PropertyFormValues } from "../../../schemas/propertySchemas";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import {
  blockInvalidNumericKeys,
  MAX_BATHROOMS,
  MAX_NUMERIC_VALUE,
  MAX_OCCUPANTS,
  MAX_ROOMS,
} from "../../../utils/validation";
import { amenitiesApi } from "../../../services/apis/shared/AmenityAPIs";
import type { Amenity } from "../../../types/dtos/AmenityDtos";
import { propertiesApi } from "../../../services/apis/shared/PropertyAPIs";
import { PropertyAmenitiesPicker } from "./components/PropertyAmenitiesPicker";
import type { PropertyItem, PropertyStatus } from "../../../types/dtos/PropertyDtos";
import styles from "./LandlordPropertyFormPage.module.css";

interface PropertyFormInnerProps {
  isEditMode: boolean;
  editingProperty: PropertyItem | null;
  amenities: Amenity[];
}

const PropertyFormInner: React.FC<PropertyFormInnerProps> = ({
  isEditMode,
  editingProperty,
  amenities,
}) => {
  const navigate = useNavigate();
  const toast = useToast();
  const [serverError, setServerError] = useState("");

  const isEditingRented = editingProperty?.status === "Rented";
  const isEditingInactive = editingProperty?.status === "Inactive";
  const isMaxOccupantsLockedUnlimited = isEditingRented && editingProperty?.maxOccupants == null;
  const minAllowedMaxOccupants =
    isEditingRented && editingProperty?.maxOccupants != null ? editingProperty.maxOccupants : 1;
  const canChangeStatus =
    editingProperty != null &&
    editingProperty.status !== "Pending Approval" &&
    editingProperty.status !== "Rented";

  const lockedFieldStyle: React.CSSProperties | undefined = isEditingRented
    ? { opacity: 0.65, cursor: "not-allowed" }
    : undefined;

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<PropertyFormValues>({
    resolver: zodResolver(propertyFormSchema),
    defaultValues: editingProperty
      ? {
          address: editingProperty.address,
          district: editingProperty.district,
          roomsCount: editingProperty.roomsCount,
          bathroomsCount: editingProperty.bathroomsCount,
          size: editingProperty.size,
          price: editingProperty.price,
          maxOccupants:
            editingProperty.maxOccupants != null ? String(editingProperty.maxOccupants) : "",
          status: editingProperty.status,
          description: editingProperty.description || "",
          amenityIds: editingProperty.amenities.map((a) => a.amenityId),
        }
      : {
          address: "",
          district: "",
          roomsCount: 3,
          bathroomsCount: 2,
          size: 120,
          price: 15000,
          maxOccupants: "4",
          status: "Available",
          description: "",
          amenityIds: [],
        },
  });

  const watchedStatus = useWatch({ control, name: "status" });
  const watchedAmenityIds = useWatch({ control, name: "amenityIds" });

  const toggleAmenity = (amenityId: number) => {
    const next = watchedAmenityIds.includes(amenityId)
      ? watchedAmenityIds.filter((a) => a !== amenityId)
      : [...watchedAmenityIds, amenityId];
    setValue("amenityIds", next, { shouldDirty: true });
  };

  const onSubmit = async (values: PropertyFormValues) => {
    setServerError("");

    const rawMaxOcc = (values.maxOccupants ?? "").trim();
    const parsedMaxOccupants = rawMaxOcc !== "" ? Number(rawMaxOcc) : null;

    if (isEditingRented && editingProperty) {
      if (editingProperty.maxOccupants == null && parsedMaxOccupants != null) {
        setServerError("Cannot add a Max Occupants limit while this property is rented.");
        return;
      }
      if (
        editingProperty.maxOccupants != null &&
        parsedMaxOccupants != null &&
        parsedMaxOccupants < editingProperty.maxOccupants
      ) {
        setServerError(
          `Cannot lower Max Occupants below ${editingProperty.maxOccupants} while this property is rented.`
        );
        return;
      }
    }

    try {
      const basePayload =
        isEditingRented && editingProperty
          ? {
              address: editingProperty.address,
              district: editingProperty.district,
              roomsCount: editingProperty.roomsCount,
              bathroomsCount: editingProperty.bathroomsCount,
              size: editingProperty.size,
              price: editingProperty.price,
              maxOccupants: isMaxOccupantsLockedUnlimited ? null : parsedMaxOccupants,
              description: values.description?.trim() || null,
              amenityIds: values.amenityIds,
            }
          : {
              address: values.address.trim(),
              district: values.district.trim(),
              roomsCount: values.roomsCount,
              bathroomsCount: values.bathroomsCount,
              size: values.size,
              price: values.price,
              maxOccupants: parsedMaxOccupants,
              description: values.description?.trim() || null,
              amenityIds: values.amenityIds,
            };

      if (isEditMode && editingProperty) {
        await propertiesApi.updateLandlordProperty(editingProperty.propertyId, {
          ...basePayload,
          status: canChangeStatus ? (values.status as PropertyStatus) : undefined,
        });
        toast.success("Property updated successfully.");
      } else {
        await propertiesApi.createLandlordProperty(basePayload);
        toast.success("Property created and submitted for Admin approval.");
      }

      await queryClient.invalidateQueries({ queryKey: queryKeys.properties.all });
      navigate(ROUTES.LANDLORD.PROPERTIES);
    } catch (err) {
      setServerError(getErrorMessage(err, "Failed to save property."));
    }
  };

  return (
    <div className="card">
      {serverError && (
        <div className="alert alert-error" role="alert">
          {serverError}
        </div>
      )}

      {isEditingRented && (
        <div
          className="alert"
          style={{
            background: "var(--accent-soft-bg)",
            color: "var(--accent-soft-text)",
            border: "1px solid var(--accent-soft-border)",
          }}
        >
          This property is currently <strong>Rented</strong>. Core specs (address, district, price,
          size, rooms, and bathrooms) are locked until the lease ends. You can still update the
          description, amenities, or increase Max Occupants.
        </div>
      )}

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="form"
        data-testid="landlord-property-form"
        noValidate
      >
        <div className="form-row">
          <label htmlFor="prop-address">
            Address *
            <input
              id="prop-address"
              maxLength={255}
              disabled={isEditingRented}
              style={lockedFieldStyle}
              placeholder="15 Nile St, Unit 501, Maadi"
              aria-invalid={Boolean(errors.address)}
              {...register("address")}
            />
            {errors.address && (
              <span className="field-error" role="alert">
                {errors.address.message}
              </span>
            )}
          </label>
          <label htmlFor="prop-district">
            District *
            <input
              id="prop-district"
              maxLength={100}
              disabled={isEditingRented}
              style={lockedFieldStyle}
              placeholder="Maadi"
              aria-invalid={Boolean(errors.district)}
              {...register("district")}
            />
            {errors.district && (
              <span className="field-error" role="alert">
                {errors.district.message}
              </span>
            )}
          </label>
        </div>

        <div className="form-row">
          <label htmlFor="prop-price">
            Monthly Price (EGP) *
            <input
              id="prop-price"
              type="number"
              min={1}
              max={MAX_NUMERIC_VALUE}
              step="0.01"
              disabled={isEditingRented}
              style={lockedFieldStyle}
              aria-invalid={Boolean(errors.price)}
              onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
              {...register("price")}
            />
            {errors.price && (
              <span className="field-error" role="alert">
                {errors.price.message}
              </span>
            )}
          </label>
          <label htmlFor="prop-size">
            Size (m²) *
            <input
              id="prop-size"
              type="number"
              min={1}
              max={MAX_NUMERIC_VALUE}
              step="0.5"
              disabled={isEditingRented}
              style={lockedFieldStyle}
              aria-invalid={Boolean(errors.size)}
              onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
              {...register("size")}
            />
            {errors.size && (
              <span className="field-error" role="alert">
                {errors.size.message}
              </span>
            )}
          </label>
        </div>

        <div className="form-row">
          <label htmlFor="prop-rooms">
            Rooms * (1 - {MAX_ROOMS})
            <input
              id="prop-rooms"
              type="number"
              min={1}
              max={MAX_ROOMS}
              step={1}
              disabled={isEditingRented}
              style={lockedFieldStyle}
              aria-invalid={Boolean(errors.roomsCount)}
              onKeyDown={(e) => blockInvalidNumericKeys(e, false)}
              {...register("roomsCount")}
            />
            {errors.roomsCount && (
              <span className="field-error" role="alert">
                {errors.roomsCount.message}
              </span>
            )}
          </label>
          <label htmlFor="prop-bathrooms">
            Bathrooms * (1 - {MAX_BATHROOMS})
            <input
              id="prop-bathrooms"
              type="number"
              min={1}
              max={MAX_BATHROOMS}
              step={1}
              disabled={isEditingRented}
              style={lockedFieldStyle}
              aria-invalid={Boolean(errors.bathroomsCount)}
              onKeyDown={(e) => blockInvalidNumericKeys(e, false)}
              {...register("bathroomsCount")}
            />
            {errors.bathroomsCount && (
              <span className="field-error" role="alert">
                {errors.bathroomsCount.message}
              </span>
            )}
          </label>
        </div>

        <div className="form-row">
          <label htmlFor="prop-max-occupants">
            Max Occupants (Optional, {minAllowedMaxOccupants} - {MAX_OCCUPANTS})
            <input
              id="prop-max-occupants"
              type="number"
              min={minAllowedMaxOccupants}
              max={MAX_OCCUPANTS}
              step={1}
              disabled={isMaxOccupantsLockedUnlimited}
              style={
                isMaxOccupantsLockedUnlimited ? { opacity: 0.65, cursor: "not-allowed" } : undefined
              }
              placeholder={isMaxOccupantsLockedUnlimited ? "Unlimited (locked while rented)" : ""}
              aria-invalid={Boolean(errors.maxOccupants)}
              onKeyDown={(e) => blockInvalidNumericKeys(e, false)}
              {...register("maxOccupants")}
            />
            {isEditingRented && editingProperty?.maxOccupants != null && (
              <span className="field-hint">
                Minimum {editingProperty.maxOccupants} while rented (or clear for unlimited).
              </span>
            )}
            {errors.maxOccupants && (
              <span className="field-error" role="alert">
                {errors.maxOccupants.message}
              </span>
            )}
          </label>

          {canChangeStatus && (
            <label htmlFor="prop-status">
              Status
              <select id="prop-status" {...register("status")}>
                {isEditingInactive ? (
                  <>
                    <option value="Inactive">Inactive</option>
                    <option value="Pending Approval">Resubmit for Admin Approval</option>
                  </>
                ) : (
                  <>
                    <option value="Available">Available</option>
                    <option value="Under Maintenance">Under Maintenance</option>
                    <option value="Inactive">Inactive</option>
                  </>
                )}
              </select>
              {!isEditingInactive && watchedStatus === "Inactive" && (
                <span className="field-hint">
                  Setting a property to Inactive automatically cancels all scheduled viewings.
                </span>
              )}
            </label>
          )}
        </div>

        <label htmlFor="prop-description">
          Description
          <textarea
            id="prop-description"
            rows={3}
            maxLength={500}
            placeholder="Describe the apartment, floor, view, finishing..."
            aria-invalid={Boolean(errors.description)}
            {...register("description")}
          />
          {errors.description && (
            <span className="field-error" role="alert">
              {errors.description.message}
            </span>
          )}
        </label>

        <PropertyAmenitiesPicker
          amenities={amenities}
          selectedIds={watchedAmenityIds}
          onToggle={toggleAmenity}
        />

        <div className="action-row">
          <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
            {isSubmitting && <InlineSpinner />}
            {isSubmitting ? "Saving..." : isEditMode ? "Save Changes" : "Create Property"}
          </button>
          <Link to={ROUTES.LANDLORD.PROPERTIES} className="btn btn-outline">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
};

export const LandlordPropertyFormPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const isEditMode = Boolean(id);
  const propertyId = Number(id);

  const amenitiesQuery = useAuthQuery(
    (signal) => amenitiesApi.getAll(signal),
    queryKeys.amenities.lookup()
  );

  const propertyQuery = useAuthQuery(
    (signal) => propertiesApi.getById(propertyId, signal),
    queryKeys.properties.detail(id ?? "0"),
    { enabled: isEditMode && Number.isFinite(propertyId) && propertyId > 0 }
  );

  if (isEditMode && propertyQuery.isPending && !propertyQuery.data) {
    return (
      <div className={styles.pageContainer}>
        <PageSeo title="Edit Property" />
        <FormSkeleton fields={8} label="Loading property details..." />
      </div>
    );
  }

  if (isEditMode && propertyQuery.isError && !propertyQuery.data) {
    return (
      <div className={styles.pageContainer}>
        <PageSeo title="Edit Property" />
        <ErrorState
          error={propertyQuery.error}
          fallbackMessage="Failed to load property details."
          onRetry={propertyQuery.refetch}
        />
      </div>
    );
  }

  return (
    <div className={styles.pageContainer}>
      <PageSeo title={isEditMode ? "Edit Property" : "Add New Property"} />
      <div className="page-header">
        <div>
          <h2>{isEditMode ? "Edit Property" : "Add New Property"}</h2>
          <p className="subtitle">
            {isEditMode
              ? "Update listing details, amenities, and availability"
              : "New properties are submitted for Admin approval before becoming visible"}
          </p>
        </div>
        <Link to={ROUTES.LANDLORD.PROPERTIES} className="btn btn-outline">
          ← Back to My Properties
        </Link>
      </div>

      <PropertyFormInner
        key={isEditMode ? `edit-${propertyQuery.data?.propertyId ?? id}` : "create-property"}
        isEditMode={isEditMode}
        editingProperty={isEditMode ? (propertyQuery.data ?? null) : null}
        amenities={amenitiesQuery.data ?? []}
      />
    </div>
  );
};
