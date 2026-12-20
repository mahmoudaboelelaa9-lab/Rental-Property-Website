import React, { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { EmptyState } from "../../../../components/common/EmptyState";
import { ConfirmModal } from "../../../../components/modal/ConfirmModal";
import { InlineSpinner } from "../../../../components/skeleton";
import { useToast } from "../../../../hooks/useToast";
import { queryClient } from "../../../../hooks/queryClient";
import { queryKeys } from "../../../../hooks/queryKeys";
import { coOccupantSchema, type CoOccupantFormValues } from "../../../../schemas/leasingSchemas";
import { getErrorMessage } from "../../../../utils/ErrorHandling";
import { leasesApi } from "../../../../services/apis/shared/LeaseAPIs";
import type { LeaseDetail, LeaseOccupant } from "../../../../types/dtos/LeaseDtos";

interface LeaseCoOccupantsSectionProps {
  lease: LeaseDetail;
  canEditOccupants: boolean;
}

const RELATIONSHIP_OPTIONS = ["Spouse", "Child", "Son", "Daughter", "Sibling", "Parent"] as const;

export const LeaseCoOccupantsSection: React.FC<LeaseCoOccupantsSectionProps> = ({
  lease,
  canEditOccupants,
}) => {
  const toast = useToast();
  const [editingOccupantNo, setEditingOccupantNo] = useState<number | null>(null);
  const [removeTarget, setRemoveTarget] = useState<LeaseOccupant | null>(null);
  const [removing, setRemoving] = useState(false);
  const [serverError, setServerError] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CoOccupantFormValues>({
    resolver: zodResolver(coOccupantSchema),
    defaultValues: {
      fName: "",
      lName: "",
      relationship: "",
      dateOfBirth: "",
    },
  });

  const resetOccupantForm = () => {
    setEditingOccupantNo(null);
    setServerError("");
    reset({ fName: "", lName: "", relationship: "", dateOfBirth: "" });
  };

  const startEditOccupant = (occ: LeaseOccupant) => {
    setEditingOccupantNo(occ.occupantNo);
    setServerError("");
    reset({
      fName: occ.fname,
      lName: occ.lname,
      relationship: occ.relationship || "",
      dateOfBirth: occ.dateOfBirth || "",
    });
  };

  const onSubmit = async (values: CoOccupantFormValues) => {
    setServerError("");
    try {
      const payload = {
        fname: values.fName.trim(),
        lname: values.lName.trim(),
        relationship: values.relationship?.trim() || null,
        dateOfBirth: values.dateOfBirth || null,
      };
      if (editingOccupantNo != null) {
        await leasesApi.updateOccupant(lease.leaseId, editingOccupantNo, payload);
        toast.success("Occupant updated successfully.");
      } else {
        await leasesApi.addOccupant(lease.leaseId, payload);
        toast.success("Occupant added successfully.");
      }
      resetOccupantForm();
      await queryClient.invalidateQueries({ queryKey: queryKeys.leases.all });
    } catch (err) {
      setServerError(
        getErrorMessage(
          err,
          editingOccupantNo != null ? "Failed to update occupant." : "Failed to add occupant."
        )
      );
    }
  };

  const handleConfirmRemove = async () => {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      await leasesApi.removeOccupant(lease.leaseId, removeTarget.occupantNo);
      if (editingOccupantNo === removeTarget.occupantNo) {
        resetOccupantForm();
      }
      toast.success("Occupant removed.");
      setRemoveTarget(null);
      await queryClient.invalidateQueries({ queryKey: queryKeys.leases.all });
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to remove occupant."));
      setRemoveTarget(null);
    } finally {
      setRemoving(false);
    }
  };

  const totalHeadcount = 1 + lease.occupants.length;

  return (
    <div className="card">
      <h3>
        Additional Occupants ({lease.occupants.length} co-occupants · {totalHeadcount}
        {lease.property.maxOccupants != null
          ? ` / ${lease.property.maxOccupants} total max`
          : " total"}
        )
      </h3>

      {lease.occupants.length === 0 ? (
        <EmptyState
          title="No co-occupants"
          description="No additional occupants registered on this lease."
        />
      ) : (
        <div className="table-wrap" style={{ marginTop: "0.75rem" }}>
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Relationship</th>
                <th>Date of Birth</th>
                <th>Age</th>
                {canEditOccupants && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {lease.occupants.map((occ) => (
                <tr key={occ.occupantNo}>
                  <td>{occ.fullName}</td>
                  <td>{occ.relationship || "—"}</td>
                  <td>{occ.dateOfBirth || "—"}</td>
                  <td>{occ.age != null ? `${occ.age} yrs` : "—"}</td>
                  {canEditOccupants && (
                    <td>
                      <div className="action-row">
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => startEditOccupant(occ)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => setRemoveTarget(occ)}
                        >
                          Remove
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {canEditOccupants && (
        <>
          <hr className="divider" />
          <h4>{editingOccupantNo != null ? "Edit Occupant" : "Add Occupant"}</h4>
          {serverError && (
            <div className="alert alert-error" role="alert" style={{ marginTop: "0.5rem" }}>
              {serverError}
            </div>
          )}
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="form"
            style={{ marginTop: "0.75rem" }}
            noValidate
          >
            <div className="form-row">
              <label htmlFor="occ-fname">
                First Name *
                <input id="occ-fname" aria-invalid={Boolean(errors.fName)} {...register("fName")} />
                {errors.fName && (
                  <span className="field-error" role="alert">
                    {errors.fName.message}
                  </span>
                )}
              </label>
              <label htmlFor="occ-lname">
                Last Name *
                <input id="occ-lname" aria-invalid={Boolean(errors.lName)} {...register("lName")} />
                {errors.lName && (
                  <span className="field-error" role="alert">
                    {errors.lName.message}
                  </span>
                )}
              </label>
            </div>

            <div className="form-row">
              <label htmlFor="occ-relationship">
                Relationship
                <select id="occ-relationship" {...register("relationship")}>
                  <option value="">Not specified</option>
                  {RELATIONSHIP_OPTIONS.map((rel) => (
                    <option key={rel} value={rel}>
                      {rel}
                    </option>
                  ))}
                </select>
              </label>
              <label htmlFor="occ-dob">
                Date of Birth
                <input
                  id="occ-dob"
                  type="date"
                  min="1900-01-01"
                  max={new Date().toISOString().slice(0, 10)}
                  {...register("dateOfBirth")}
                />
              </label>
            </div>

            <div className="action-row">
              <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                {isSubmitting && <InlineSpinner />}
                {isSubmitting
                  ? "Saving..."
                  : editingOccupantNo != null
                    ? "Update Occupant"
                    : "Add Occupant"}
              </button>
              {editingOccupantNo != null && (
                <button type="button" className="btn btn-outline" onClick={resetOccupantForm}>
                  Cancel Edit
                </button>
              )}
            </div>
          </form>
        </>
      )}

      <ConfirmModal
        open={removeTarget !== null}
        title="Remove Co-Occupant"
        message={removeTarget ? `Remove "${removeTarget.fullName}" from this lease contract?` : ""}
        confirmLabel="Remove"
        variant="danger"
        busy={removing}
        onCancel={() => setRemoveTarget(null)}
        onConfirm={handleConfirmRemove}
      />
    </div>
  );
};
