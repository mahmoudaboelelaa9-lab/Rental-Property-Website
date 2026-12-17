import React, { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { BaseModal } from "../../../../components/modal/BaseModal";
import { InlineSpinner } from "../../../../components/skeleton";
import { useToast } from "../../../../hooks/useToast";
import { queryClient } from "../../../../hooks/queryClient";
import { queryKeys } from "../../../../hooks/queryKeys";
import {
  servicePackageSchema,
  type ServicePackageFormValues,
} from "../../../../schemas/marketplaceSchemas";
import { getErrorMessage } from "../../../../utils/ErrorHandling";
import { blockInvalidNumericKeys, MAX_NUMERIC_VALUE } from "../../../../utils/validation";
import { marketplaceApi } from "../../../../services/apis/shared/MarketplaceAPIs";
import type { ServicePackage } from "../../../../types/dtos/MarketplaceDtos";

const SUGGESTED_CATEGORIES = [
  "Plumbing",
  "Electrical",
  "HVAC",
  "Cleaning",
  "Furniture",
  "Decoration",
  "Painting",
  "Appliance Repair",
  "General Maintenance",
];

interface ServicePackageFormModalProps {
  open: boolean;
  editingPkg: ServicePackage | null;
  onClose: () => void;
}

const ServicePackageFormBody: React.FC<{
  editingPkg: ServicePackage | null;
  busy: boolean;
  setBusy: (b: boolean) => void;
  onClose: () => void;
}> = ({ editingPkg, busy, setBusy, onClose }) => {
  const toast = useToast();
  const [serverError, setServerError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ServicePackageFormValues>({
    resolver: zodResolver(servicePackageSchema),
    defaultValues: editingPkg
      ? {
          title: editingPkg.title,
          serviceCategory: editingPkg.serviceCategory,
          estimatedTime: editingPkg.estimatedTime || "",
          price: editingPkg.price,
          description: editingPkg.description || "",
          isActive: editingPkg.isActive,
        }
      : {
          title: "",
          serviceCategory: "",
          estimatedTime: "",
          price: 0,
          description: "",
          isActive: true,
        },
  });

  const onSubmit = async (values: ServicePackageFormValues) => {
    setServerError("");
    setBusy(true);
    try {
      const trimmedTitle = values.title.trim();
      if (editingPkg) {
        await marketplaceApi.updatePackage(editingPkg.packageId, {
          title: trimmedTitle,
          serviceCategory: values.serviceCategory.trim(),
          estimatedTime: values.estimatedTime?.trim() || null,
          price: values.price,
          description: values.description?.trim() || null,
        });
        toast.success(`Service package "${trimmedTitle}" updated successfully.`);
      } else {
        await marketplaceApi.createPackage({
          title: trimmedTitle,
          serviceCategory: values.serviceCategory.trim(),
          estimatedTime: values.estimatedTime?.trim() || null,
          price: values.price,
          description: values.description?.trim() || null,
          isActive: values.isActive,
        });
        toast.success(`Service package "${trimmedTitle}" added to the catalog.`);
      }
      await queryClient.invalidateQueries({ queryKey: queryKeys.marketplace.all });
      onClose();
    } catch (err) {
      setServerError(getErrorMessage(err, "Failed to save service package."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {serverError && (
        <div className="alert alert-error" role="alert">
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="form" noValidate>
        <label htmlFor="pkg-title">
          Package Title *
          <input
            id="pkg-title"
            maxLength={120}
            placeholder="e.g., Full AC Deep Cleaning & Gas Check"
            aria-invalid={Boolean(errors.title)}
            {...register("title")}
          />
          {errors.title && (
            <span className="field-error" role="alert">
              {errors.title.message}
            </span>
          )}
        </label>

        <div className="form-row">
          <label htmlFor="pkg-category">
            Category *
            <input
              id="pkg-category"
              maxLength={80}
              list="service-category-suggestions"
              placeholder="e.g., HVAC, Plumbing"
              aria-invalid={Boolean(errors.serviceCategory)}
              {...register("serviceCategory")}
            />
            <datalist id="service-category-suggestions">
              {SUGGESTED_CATEGORIES.map((cat) => (
                <option key={cat} value={cat} />
              ))}
            </datalist>
            {errors.serviceCategory && (
              <span className="field-error" role="alert">
                {errors.serviceCategory.message}
              </span>
            )}
          </label>

          <label htmlFor="pkg-price">
            Price (EGP) *
            <input
              id="pkg-price"
              type="number"
              min={0.01}
              max={MAX_NUMERIC_VALUE}
              step="0.01"
              placeholder="e.g., 850"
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
        </div>

        <label htmlFor="pkg-est-time">
          Estimated Time
          <input
            id="pkg-est-time"
            maxLength={50}
            placeholder="e.g., 2-3 hours, Same day"
            aria-invalid={Boolean(errors.estimatedTime)}
            {...register("estimatedTime")}
          />
          {errors.estimatedTime && (
            <span className="field-error" role="alert">
              {errors.estimatedTime.message}
            </span>
          )}
        </label>

        <label htmlFor="pkg-description">
          Description
          <textarea
            id="pkg-description"
            rows={3}
            maxLength={500}
            placeholder="Scope of work included in this package..."
            aria-invalid={Boolean(errors.description)}
            {...register("description")}
          />
          {errors.description && (
            <span className="field-error" role="alert">
              {errors.description.message}
            </span>
          )}
        </label>

        {!editingPkg && (
          <label className="checkbox-item" htmlFor="pkg-active">
            <input id="pkg-active" type="checkbox" {...register("isActive")} />
            <span>Publish immediately as Active in marketplace</span>
          </label>
        )}

        <div className="modal-actions">
          <button type="button" className="btn btn-outline" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy && <InlineSpinner />}
            {busy ? "Saving..." : editingPkg ? "Update Package" : "Create Package"}
          </button>
        </div>
      </form>
    </>
  );
};

export const ServicePackageFormModal: React.FC<ServicePackageFormModalProps> = ({
  open,
  editingPkg,
  onClose,
}) => {
  const [busy, setBusy] = useState(false);

  return (
    <BaseModal
      open={open}
      title={editingPkg ? "Edit Service Package" : "Add Service Package"}
      subtitle="Configure standardized pricing and details for Landlords and Tenants."
      titleId="service-package-modal-title"
      busy={busy}
      onClose={onClose}
    >
      {open && (
        <ServicePackageFormBody
          key={editingPkg ? `edit-${editingPkg.packageId}` : "new-pkg"}
          editingPkg={editingPkg}
          busy={busy}
          setBusy={setBusy}
          onClose={onClose}
        />
      )}
    </BaseModal>
  );
};
