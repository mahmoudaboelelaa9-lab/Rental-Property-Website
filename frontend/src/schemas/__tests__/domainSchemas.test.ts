import { describe, expect, it } from "vitest";
import { createAdjustInvoiceSchema, createPayInvoiceSchema } from "../billingSchemas";
import {
  createInspectionSchema,
  damageRecordSchema,
  finalizeSettlementSchema,
} from "../inspectionSchemas";
import { adminLeaseEditSchema, coOccupantSchema } from "../leasingSchemas";
import { createMaintenanceSchema, resolveExternalSchema } from "../maintenanceSchemas";
import { expenseFormSchema, servicePackageSchema } from "../marketplaceSchemas";
import { amenityFormSchema, propertyFormSchema } from "../propertySchemas";
import { submitReviewSchema } from "../reviewSchemas";
import { changePasswordSchema, updateProfileSchema } from "../userSchemas";

describe("domainSchemas", () => {
  it("updateProfileSchema excludes userName and requires fName/lName", () => {
    expect("userName" in updateProfileSchema.shape).toBe(false);
    expect(
      updateProfileSchema.safeParse({ fName: "Omar", lName: "Ali", phone: "01000000000" }).success
    ).toBe(true);
    expect(updateProfileSchema.safeParse({ fName: "", lName: "Ali" }).success).toBe(false);
  });

  it("changePasswordSchema rejects mismatched confirmation passwords", () => {
    const res = changePasswordSchema.safeParse({
      currentPassword: "OldPassword1",
      newPassword: "NewPassword1",
      confirmPassword: "DifferentPassword",
    });
    expect(res.success).toBe(false);
  });

  it("propertyFormSchema allows blank optional maxOccupants and rejects negative rent", () => {
    const valid = propertyFormSchema.safeParse({
      address: "15 Nile St, Maadi",
      district: "Maadi",
      price: 12000,
      size: 110,
      roomsCount: 3,
      bathroomsCount: 2,
      maxOccupants: "",
      amenityIds: [1, 2],
    });
    expect(valid.success).toBe(true);

    const invalid = propertyFormSchema.safeParse({
      address: "15 Nile St",
      district: "Maadi",
      price: -50,
      size: 100,
      roomsCount: 2,
      bathroomsCount: 1,
      maxOccupants: "4",
      amenityIds: [],
    });
    expect(invalid.success).toBe(false);
  });

  it("amenityFormSchema requires at least 2 characters", () => {
    expect(amenityFormSchema.safeParse({ amenityName: "Elevator" }).success).toBe(true);
    expect(amenityFormSchema.safeParse({ amenityName: "A" }).success).toBe(false);
  });

  it("adminLeaseEditSchema validates endDate is strictly after startDate", () => {
    expect(
      adminLeaseEditSchema.safeParse({
        startDate: "2026-06-01",
        endDate: "2026-05-01",
        securityDeposit: 5000,
      }).success
    ).toBe(false);
    expect(
      adminLeaseEditSchema.safeParse({
        startDate: "2026-06-01",
        endDate: "2027-06-01",
        securityDeposit: 5000,
      }).success
    ).toBe(true);
  });

  it("coOccupantSchema requires first and last name", () => {
    expect(coOccupantSchema.safeParse({ fName: "Sara", lName: "Hassan" }).success).toBe(true);
    expect(coOccupantSchema.safeParse({ fName: "", lName: "Hassan" }).success).toBe(false);
  });

  it("createAdjustInvoiceSchema prevents decrease exceeding current amount", () => {
    const schema = createAdjustInvoiceSchema("decrease", 500);
    expect(schema.safeParse({ amount: 600, reason: "Too large deduction" }).success).toBe(false);
    expect(schema.safeParse({ amount: 250, reason: "Partial waiver" }).success).toBe(true);
  });

  it("createPayInvoiceSchema caps payment at remaining balance and validates method", () => {
    const schema = createPayInvoiceSchema(1000);
    expect(schema.safeParse({ method: "Credit Card", amountPaid: 1000 }).success).toBe(true);
    expect(schema.safeParse({ method: "Credit Card", amountPaid: 1200 }).success).toBe(false);
    expect(schema.safeParse({ method: "Crypto", amountPaid: 100 }).success).toBe(false);
  });

  it("maintenance and inspection schemas validate descriptions and positive costs", () => {
    expect(
      createMaintenanceSchema.safeParse({ leaseId: "12", description: "Kitchen sink leak" }).success
    ).toBe(true);
    expect(
      resolveExternalSchema.safeParse({
        amount: 350,
        description: "Replaced pipe valve",
        markResolved: true,
      }).success
    ).toBe(true);
    expect(
      createInspectionSchema.safeParse({ leaseId: "12", inspectionDate: "2026-12-01" }).success
    ).toBe(true);
    expect(damageRecordSchema.safeParse({ description: "Broken tile", cost: 200 }).success).toBe(
      true
    );
    expect(finalizeSettlementSchema.safeParse({ dueDays: 14 }).success).toBe(true);
  });

  it("servicePackageSchema, expenseFormSchema, and submitReviewSchema validate bounds", () => {
    expect(
      servicePackageSchema.safeParse({
        title: "AC Deep Cleaning",
        serviceCategory: "HVAC",
        price: 750,
        isActive: true,
      }).success
    ).toBe(true);
    expect(
      expenseFormSchema.safeParse({
        amount: 450,
        expenseDate: "2026-12-15",
        description: "Building security contribution",
      }).success
    ).toBe(true);
    expect(submitReviewSchema.safeParse({ rate: 5, comment: "Great landlord" }).success).toBe(true);
    expect(submitReviewSchema.safeParse({ rate: 6 }).success).toBe(false);
  });
});
