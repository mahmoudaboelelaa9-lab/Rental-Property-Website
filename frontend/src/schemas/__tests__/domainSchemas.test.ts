import { describe, expect, it } from "vitest";
import { createPayInvoiceSchema } from "../billingSchemas";
import {
  issueBanFormSchema,
  issueBanSchema,
  issuePenaltyFormSchema,
  issuePenaltyReasonSchema,
  issuePenaltySchema,
  validatePenaltySubmission,
} from "../governanceSchemas";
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
import { changePasswordSchema, createAdminSchema, updateProfileSchema } from "../userSchemas";

describe("domainSchemas", () => {
  it("updateProfileSchema excludes userName and requires fName/lName", () => {
    expect("userName" in updateProfileSchema.shape).toBe(false);
    expect(
      updateProfileSchema.safeParse({ fName: "Omar", lName: "Ali", phone: "01000000000" }).success
    ).toBe(true);
    expect(updateProfileSchema.safeParse({ fName: "", lName: "Ali" }).success).toBe(false);
  });

  it("createAdminSchema excludes role and validates Admin creation fields", () => {
    expect("role" in createAdminSchema.shape).toBe(false);
    expect(
      createAdminSchema.safeParse({
        fName: "Nadia",
        lName: "Samir",
        userName: "admin_nadia",
        email: "nadia.admin@example.com",
        password: "Password123",
        phone: "01012345678",
        dateOfBirth: "1992-05-10",
      }).success
    ).toBe(true);
    expect(
      createAdminSchema.safeParse({
        fName: "Nadia",
        lName: "Samir",
        userName: "ad",
        email: "invalid-email",
        password: "123",
      }).success
    ).toBe(false);
  });

  it("changePasswordSchema rejects mismatched confirmation and same password", () => {
    const res = changePasswordSchema.safeParse({
      currentPassword: "OldPassword1",
      newPassword: "NewPassword1",
      confirmPassword: "DifferentPassword",
    });
    expect(res.success).toBe(false);

    const samePw = changePasswordSchema.safeParse({
      currentPassword: "SamePassword1",
      newPassword: "SamePassword1",
      confirmPassword: "SamePassword1",
    });
    expect(samePw.success).toBe(false);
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

  it("amenityFormSchema requires 2 to 100 characters", () => {
    expect(amenityFormSchema.safeParse({ amenityName: "Elevator" }).success).toBe(true);
    expect(amenityFormSchema.safeParse({ amenityName: "A".repeat(100) }).success).toBe(true);
    expect(amenityFormSchema.safeParse({ amenityName: "A".repeat(101) }).success).toBe(false);
    expect(amenityFormSchema.safeParse({ amenityName: "A" }).success).toBe(false);
  });

  it("adminLeaseEditSchema validates endDate, past endDate, and 1000-char terms", () => {
    expect(
      adminLeaseEditSchema.safeParse({
        startDate: "2026-06-01",
        endDate: "2026-05-01",
        securityDeposit: 5000,
      }).success
    ).toBe(false);
    expect(
      adminLeaseEditSchema.safeParse({
        startDate: "2020-01-01",
        endDate: "2020-06-01",
        securityDeposit: 5000,
      }).success
    ).toBe(false);
    expect(
      adminLeaseEditSchema.safeParse({
        startDate: "2026-06-01",
        endDate: "2027-06-01",
        securityDeposit: 5000,
        termsAndConditions: "x".repeat(1001),
      }).success
    ).toBe(false);
    expect(
      adminLeaseEditSchema.safeParse({
        startDate: "2026-06-01",
        endDate: "2027-06-01",
        securityDeposit: 5000,
        termsAndConditions: "x".repeat(1000),
      }).success
    ).toBe(true);
  });

  it("coOccupantSchema requires first and last name", () => {
    expect(coOccupantSchema.safeParse({ fName: "Sara", lName: "Hassan" }).success).toBe(true);
    expect(coOccupantSchema.safeParse({ fName: "", lName: "Hassan" }).success).toBe(false);
  });

  it("validatePenaltySubmission requires Amount > 0 (CK_Penalty_Amount_ByType) and directional complaint financial actions", () => {
    expect("adminId" in issuePenaltySchema.shape).toBe(false);
    expect("banStartAt" in issuePenaltySchema.shape).toBe(false);
    expect("banLiftedAt" in issuePenaltySchema.shape).toBe(false);
    expect("banLiftedBy" in issuePenaltySchema.shape).toBe(false);
    expect(
      issueBanSchema.safeParse({ isPermanentBan: true, reason: "Repeated violations" }).success
    ).toBe(true);
    expect(
      issueBanSchema.safeParse({
        isPermanentBan: false,
        banEndAt: new Date(Date.now() + 86_400_000).toISOString().slice(0, 16),
        reason: "Temporary suspension",
      }).success
    ).toBe(true);
    expect(
      issueBanSchema.safeParse({
        isPermanentBan: false,
        banEndAt: "",
        reason: "Temporary suspension",
      }).success
    ).toBe(false);
    expect(
      issueBanSchema.safeParse({
        isPermanentBan: false,
        banEndAt: "2020-01-01T00:00",
        reason: "Temporary suspension",
      }).success
    ).toBe(false);
    expect(issuePenaltyReasonSchema.safeParse({ reason: "Noise violation" }).success).toBe(true);
    expect(issuePenaltySchema.safeParse({ amount: 0, reason: "Formal warning" }).success).toBe(
      false
    );
    expect(issuePenaltySchema.safeParse({ amount: 0.01, reason: "Minimal fine" }).success).toBe(
      true
    );

    // Record-only penalty still rejects 0 EGP and accepts > 0 EGP
    expect(
      validatePenaltySubmission({
        isComplaintLinked: true,
        complaintFiledBy: "Tenant",
        hasFinancialAction: false,
        invoiceAction: "None",
        amount: 0,
        todayIso: "2026-12-19",
      })
    ).toMatch(/0\.01/i);

    expect(
      validatePenaltySubmission({
        isComplaintLinked: true,
        complaintFiledBy: "Landlord",
        hasFinancialAction: false,
        invoiceAction: "None",
        amount: 50,
        todayIso: "2026-12-19",
      })
    ).toBeNull();

    // Direct penalty blocks complaint financial actions
    expect(
      validatePenaltySubmission({
        isComplaintLinked: false,
        complaintFiledBy: null,
        hasFinancialAction: true,
        invoiceAction: "LandlordExpense",
        amount: 200,
        todayIso: "2026-12-19",
      })
    ).toMatch(/complaint-linked/i);

    // Case 1 (Filed by Tenant -> accused Landlord): DecreaseTenantInvoice & LandlordExpense allowed; AddTenantInvoice blocked
    expect(
      validatePenaltySubmission({
        isComplaintLinked: true,
        complaintFiledBy: "Tenant",
        hasFinancialAction: true,
        invoiceAction: "AddTenantInvoice",
        amount: 300,
        todayIso: "2026-12-19",
      })
    ).toMatch(/filed by a Landlord/i);

    expect(
      validatePenaltySubmission({
        isComplaintLinked: true,
        complaintFiledBy: "Tenant",
        hasFinancialAction: true,
        invoiceAction: "DecreaseTenantInvoice",
        targetInvoiceId: 10,
        selectedInvoiceBalanceDue: 500,
        amount: 600,
        todayIso: "2026-12-19",
      })
    ).toMatch(/remaining unpaid balance/i);

    expect(
      validatePenaltySubmission({
        isComplaintLinked: true,
        complaintFiledBy: "Tenant",
        hasFinancialAction: true,
        invoiceAction: "DecreaseTenantInvoice",
        targetInvoiceId: 10,
        selectedInvoiceBalanceDue: 500,
        amount: 250,
        todayIso: "2026-12-19",
      })
    ).toBeNull();

    expect(
      validatePenaltySubmission({
        isComplaintLinked: true,
        complaintFiledBy: "Tenant",
        hasFinancialAction: true,
        invoiceAction: "LandlordExpense",
        amount: 350,
        todayIso: "2026-12-19",
      })
    ).toBeNull();

    // Case 2 (Filed by Landlord -> accused Tenant): ONLY AddTenantInvoice allowed; Decrease & LandlordExpense blocked
    expect(
      validatePenaltySubmission({
        isComplaintLinked: true,
        complaintFiledBy: "Landlord",
        hasFinancialAction: true,
        invoiceAction: "DecreaseTenantInvoice",
        targetInvoiceId: 10,
        selectedInvoiceBalanceDue: 500,
        amount: 100,
        todayIso: "2026-12-19",
      })
    ).toMatch(/Add New Invoice to Tenant/i);

    expect(
      validatePenaltySubmission({
        isComplaintLinked: true,
        complaintFiledBy: "Landlord",
        hasFinancialAction: true,
        invoiceAction: "LandlordExpense",
        amount: 100,
        todayIso: "2026-12-19",
      })
    ).toMatch(/Add New Invoice to Tenant/i);

    expect(
      validatePenaltySubmission({
        isComplaintLinked: true,
        complaintFiledBy: "Landlord",
        hasFinancialAction: true,
        invoiceAction: "AddTenantInvoice",
        amount: 400,
        newInvoiceDueDate: "2026-12-18",
        todayIso: "2026-12-19",
      })
    ).toMatch(/earlier than today/i);

    expect(
      validatePenaltySubmission({
        isComplaintLinked: true,
        complaintFiledBy: "Landlord",
        hasFinancialAction: true,
        invoiceAction: "AddTenantInvoice",
        amount: 400,
        newInvoiceDueDate: "2026-12-26",
        todayIso: "2026-12-19",
      })
    ).toBeNull();
  });

  it("issueBanFormSchema, issuePenaltyFormSchema, and targetRole validation enforce target-user integrity", () => {
    expect(
      issueBanFormSchema.safeParse({
        userId: "12",
        isPermanentBan: true,
        reason: "Repeated violations",
      }).success
    ).toBe(true);
    for (const invalidId of ["", "0", "-1", "abc", "1.5"]) {
      expect(
        issueBanFormSchema.safeParse({
          userId: invalidId,
          isPermanentBan: true,
          reason: "Repeated violations",
        }).success
      ).toBe(false);
    }

    expect(
      issuePenaltyFormSchema.safeParse({
        recipientUserId: "15",
        complaintId: "",
        reason: "Policy violation",
      }).success
    ).toBe(true);
    for (const invalidId of ["", "0", "-3", "xyz"]) {
      expect(
        issuePenaltyFormSchema.safeParse({
          recipientUserId: invalidId,
          reason: "Policy violation",
        }).success
      ).toBe(false);
    }

    // Explicit targetRole overrides complaintFiledBy (supports FiledBy complaints)
    expect(
      validatePenaltySubmission({
        isComplaintLinked: true,
        complaintFiledBy: "Tenant",
        targetRole: "Tenant",
        hasFinancialAction: true,
        invoiceAction: "AddTenantInvoice",
        amount: 300,
        newInvoiceDueDate: "2026-12-26",
        todayIso: "2026-12-19",
      })
    ).toBeNull();

    expect(
      validatePenaltySubmission({
        isComplaintLinked: true,
        complaintFiledBy: "Tenant",
        targetRole: "Tenant",
        hasFinancialAction: true,
        invoiceAction: "LandlordExpense",
        amount: 300,
        todayIso: "2026-12-19",
      })
    ).toMatch(/Add New Invoice to Tenant/i);

    expect(
      validatePenaltySubmission({
        isComplaintLinked: true,
        complaintFiledBy: "Landlord",
        targetRole: "Landlord",
        hasFinancialAction: true,
        invoiceAction: "LandlordExpense",
        amount: 500,
        todayIso: "2026-12-19",
      })
    ).toBeNull();

    expect(
      validatePenaltySubmission({
        isComplaintLinked: true,
        complaintFiledBy: "Landlord",
        targetRole: "Landlord",
        hasFinancialAction: true,
        invoiceAction: "AddTenantInvoice",
        amount: 500,
        todayIso: "2026-12-19",
      })
    ).toMatch(/penalizing a Tenant/i);
  });

  it("createPayInvoiceSchema caps payment at remaining balance and validates method", () => {
    const schema = createPayInvoiceSchema(1000);
    expect(schema.safeParse({ method: "Credit Card", amountPaid: 1000 }).success).toBe(true);
    expect(schema.safeParse({ method: "Credit Card", amountPaid: 1200 }).success).toBe(false);
    expect(schema.safeParse({ method: "Crypto", amountPaid: 100 }).success).toBe(false);
  });

  it("maintenance and inspection schemas validate descriptions and positive costs", () => {
    expect("tenantId" in createMaintenanceSchema.shape).toBe(false);
    expect(
      createMaintenanceSchema.safeParse({ leaseId: "12", description: "Kitchen sink leak" }).success
    ).toBe(true);
    for (const invalidLeaseId of ["", "   ", "0", "-5", "1.5", "abc"]) {
      expect(
        createMaintenanceSchema.safeParse({
          leaseId: invalidLeaseId,
          description: "Kitchen sink leak",
        }).success
      ).toBe(false);
    }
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
