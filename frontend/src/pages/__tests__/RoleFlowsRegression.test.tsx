import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AxiosError, AxiosHeaders } from "axios";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LoginPage } from "../auth/LoginPage";
import { TenantInspectionDetailPage } from "../tenant/inspections/TenantInspectionDetailPage";
import { MyComplaintsAndPenaltiesPage } from "../shared/complaints/MyComplaintsAndPenaltiesPage";
import { LandlordApplicationsPage } from "../landlord/applications/LandlordApplicationsPage";
import { LeasesListPage } from "../shared/leases/LeasesListPage";
import { AdminUsersPage } from "../admin/users/AdminUsersPage";
import { AdminComplaintsQueuePage } from "../admin/complaints/AdminComplaintsQueuePage";
import type { PagedResult } from "../../types/dtos/BillingDtos";
import type { ComplaintItem } from "../../types/dtos/GovernanceDtos";
import type { InspectionReportDetail } from "../../types/dtos/InspectionDtos";
import type { RentalApplicationItem } from "../../types/dtos/ApplicationDtos";
import type { LeaseSummary } from "../../types/dtos/LeaseDtos";
import type { UserListItem } from "../../types/dtos/UserDtos";

const mockLogin = vi.fn();
const mockSetBanNotice = vi.fn();
const mockClearBanNotice = vi.fn();
const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();

const mockAuthState: {
  isAuthenticated: boolean;
  user: {
    userId: number;
    fullName: string;
    userName: string;
    email: string;
    role: "Tenant" | "Landlord" | "Admin";
  } | null;
} = {
  isAuthenticated: true,
  user: {
    userId: 1,
    fullName: "Test User",
    userName: "test_user",
    email: "test@example.com",
    role: "Tenant",
  },
};

const mockGetInspectionByReportId = vi.fn();
const mockGetMyComplaintsPaged = vi.fn();
const mockGetMyPenaltiesPaged = vi.fn();
const mockGetAdminComplaints = vi.fn();
const mockGetLandlordProperties = vi.fn();
const mockGetLandlordApplicationsPaged = vi.fn();
const mockGetDistricts = vi.fn();
const mockGetAllAdminLeasesPaged = vi.fn();
const mockGetMyLeasesPaged = vi.fn();
const mockGetAllUsers = vi.fn();
const mockCreateAdmin = vi.fn();
const mockIssueBan = vi.fn();
const mockGetTenantPenaltyTargets = vi.fn();

vi.mock("../../contexts/AuthContext", () => ({
  useAuth: () => ({
    ...mockAuthState,
    login: (...args: unknown[]) => mockLogin(...args),
  }),
}));

vi.mock("../../contexts/BanBannerContext", () => ({
  useBanBanner: () => ({
    setBanNotice: (...args: unknown[]) => mockSetBanNotice(...args),
    clearBanNotice: (...args: unknown[]) => mockClearBanNotice(...args),
  }),
}));

vi.mock("../../hooks/useToast", () => ({
  useToast: () => ({
    success: mockToastSuccess,
    error: mockToastError,
    info: vi.fn(),
    warning: vi.fn(),
  }),
}));

vi.mock("../../services/apis/tenant/TenantInspectionAPIs", () => ({
  TenantInspectionAPIs: {
    getByReportId: (...args: unknown[]) => mockGetInspectionByReportId(...args),
    getByLeaseId: vi.fn(),
  },
}));

vi.mock("../../services/apis/shared/GovernanceAPIs", () => ({
  governanceApi: {
    getMyComplaintsPaged: (...args: unknown[]) => mockGetMyComplaintsPaged(...args),
    getMyPenaltiesPaged: (...args: unknown[]) => mockGetMyPenaltiesPaged(...args),
    getAdminComplaints: (...args: unknown[]) => mockGetAdminComplaints(...args),
    getTenantPenaltyTargets: (...args: unknown[]) => mockGetTenantPenaltyTargets(...args),
    issueBan: (...args: unknown[]) => mockIssueBan(...args),
    createPenalty: vi.fn(),
    liftBan: vi.fn(),
  },
}));

vi.mock("../../services/apis/shared/PropertyAPIs", () => ({
  propertiesApi: {
    getLandlordProperties: (...args: unknown[]) => mockGetLandlordProperties(...args),
  },
  PropertyAPIs: {
    getDistricts: (...args: unknown[]) => mockGetDistricts(...args),
  },
}));

vi.mock("../../services/apis/shared/ApplicationAPIs", () => ({
  applicationsApi: {
    getLandlordApplicationsPaged: (...args: unknown[]) => mockGetLandlordApplicationsPaged(...args),
  },
}));

vi.mock("../../services/apis/shared/LeaseAPIs", () => ({
  leasesApi: {
    getAllAdminLeasesPaged: (...args: unknown[]) => mockGetAllAdminLeasesPaged(...args),
    getMyLeasesPaged: (...args: unknown[]) => mockGetMyLeasesPaged(...args),
  },
}));

vi.mock("../../services/apis/shared/UserAPIs", () => ({
  usersApi: {
    getAllUsers: (...args: unknown[]) => mockGetAllUsers(...args),
    createAdmin: (...args: unknown[]) => mockCreateAdmin(...args),
  },
}));

vi.mock("../shared/complaints/components/FileComplaintModal", () => ({
  FileComplaintModal: () => null,
}));

function makePaged<T>(items: T[]): PagedResult<T> {
  return {
    items,
    totalCount: items.length,
    page: 1,
    pageSize: 10,
    totalPages: 1,
  };
}

function renderWithProviders(ui: React.ReactElement, initialEntries: string[] = ["/"]) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mockAuthState.isAuthenticated = true;
  mockAuthState.user = {
    userId: 1,
    fullName: "Test User",
    userName: "test_user",
    email: "test@example.com",
    role: "Tenant",
  };
});

afterEach(() => {
  cleanup();
});

describe("Role Flows Regression", () => {
  it("Public (LoginPage): displays ban reason on 403 USER_BANNED_TEMPORARY", async () => {
    mockAuthState.isAuthenticated = false;
    mockAuthState.user = null;

    const axiosErr = new AxiosError(
      "Forbidden",
      "ERR_BAD_REQUEST",
      undefined,
      undefined,
      {
        status: 403,
        statusText: "Forbidden",
        headers: new AxiosHeaders(),
        config: { headers: new AxiosHeaders() },
        data: {
          code: "USER_BANNED_TEMPORARY",
          message: "Your account is temporarily suspended.",
          reason: "Repeated lease breach",
          isPermanent: false,
          banEndAt: "2027-01-15T12:00:00Z",
        },
      }
    );
    mockLogin.mockRejectedValueOnce(axiosErr);

    renderWithProviders(<LoginPage />, ["/login"]);

    fireEvent.change(screen.getByLabelText(/Username or Email/i), {
      target: { value: "banned_user" },
    });
    fireEvent.change(screen.getByLabelText(/^Password$/i), {
      target: { value: "Secret123!" },
    });
    fireEvent.click(screen.getByTestId("login-submit"));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Reason: Repeated lease breach");
    expect(mockSetBanNotice).toHaveBeenCalledTimes(1);
  });

  it("Tenant (TenantInspectionDetailPage): shows Deposit Refunded and hides Pay CTAs when finalized with no invoice", async () => {
    const report: InspectionReportDetail = {
      reportId: 7,
      leaseId: 42,
      propertyId: 5,
      propertyAddress: "14 Zamalek Ave",
      district: "Zamalek",
      tenantId: 1,
      tenantName: "Test Tenant",
      landlordId: 2,
      landlordName: "Test Landlord",
      leaseStatus: "Terminated",
      leaseStartDate: "2025-01-01",
      leaseEndDate: "2026-01-01",
      inspectionDate: "2026-01-05",
      description: "Clean unit",
      securityDeposit: 5000,
      totalDamages: 1000,
      damageCount: 1,
      isFinalized: true,
      depositToReturnToTenant: 4000,
      balanceBilledToTenant: 0,
      settlementInvoiceId: null,
      settlementInvoiceStatus: null,
      damages: [
        {
          reportId: 7,
          itemNo: 1,
          description: "Scratched paint",
          cost: 1000,
          maintenanceStatus: null,
        },
      ],
    };
    mockGetInspectionByReportId.mockResolvedValueOnce(report);

    renderWithProviders(
      <Routes>
        <Route
          path="/tenant/inspections/:reportId"
          element={<TenantInspectionDetailPage lookupBy="report" />}
        />
      </Routes>,
      ["/tenant/inspections/7"]
    );

    expect(await screen.findByText("Deposit Refunded")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Pay Settlement Invoice" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Pay Invoices" })).toBeNull();
  });

  it("Tenant (MyComplaintsAndPenaltiesPage): switches tabs with server-side direction and resets pageNumber to 1", async () => {
    mockGetMyComplaintsPaged.mockResolvedValue(makePaged([]));
    mockGetMyPenaltiesPaged.mockResolvedValue(makePaged([]));

    renderWithProviders(<MyComplaintsAndPenaltiesPage role="Tenant" view="complaints" />, [
      "/tenant/complaints",
    ]);

    await waitFor(() => {
      expect(mockGetMyComplaintsPaged).toHaveBeenCalledWith(
        { pageNumber: 1, pageSize: 20, direction: "FiledByMe" },
        expect.any(AbortSignal)
      );
    });

    fireEvent.click(screen.getByRole("tab", { name: /Complaints Against Me/i }));

    await waitFor(() => {
      expect(mockGetMyComplaintsPaged).toHaveBeenCalledWith(
        { pageNumber: 1, pageSize: 20, direction: "FiledAgainstMe" },
        expect.any(AbortSignal)
      );
    });
  });

  it("Landlord (LandlordApplicationsPage): excludes Withdrawn status and routes applicant links by status", async () => {
    mockAuthState.user = {
      userId: 2,
      fullName: "Test Landlord",
      userName: "test_landlord",
      email: "landlord@example.com",
      role: "Landlord",
    };
    mockGetLandlordProperties.mockResolvedValueOnce([]);

    const apps: RentalApplicationItem[] = [
      {
        applicationId: 101,
        propertyId: 50,
        propertyAddress: "10 Maadi St",
        propertyDistrict: "Maadi",
        monthlyRent: 8000,
        tenantId: 11,
        tenantName: "Pending Applicant",
        applicationDate: "2026-12-01",
        moveInDate: "2027-01-01",
        status: "Pending",
      },
      {
        applicationId: 102,
        propertyId: 50,
        propertyAddress: "10 Maadi St",
        propertyDistrict: "Maadi",
        monthlyRent: 8000,
        tenantId: 12,
        tenantName: "Approved Applicant",
        applicationDate: "2026-11-20",
        moveInDate: "2026-12-01",
        status: "Approved",
        leaseId: 300,
      },
    ];
    mockGetLandlordApplicationsPaged.mockResolvedValueOnce(makePaged(apps));

    renderWithProviders(<LandlordApplicationsPage />, ["/landlord/applications"]);

    const statusSelect = screen.getByLabelText("Filter applications by status");
    const optionValues = Array.from(statusSelect.querySelectorAll("option")).map((o) =>
      o.getAttribute("value")
    );
    expect(optionValues).toEqual(["", "Pending", "Approved", "Rejected"]);
    expect(screen.queryByRole("option", { name: "Withdrawn" })).toBeNull();

    const pendingLink = await screen.findByRole("link", { name: "Pending Applicant" });
    const approvedLink = screen.getByRole("link", { name: "Approved Applicant" });
    expect(pendingLink).toHaveAttribute("href", "/users/11");
    expect(approvedLink).toHaveAttribute("href", "/landlord/tenants/12");
  });

  it("Admin & Landlord (LeasesListPage): omits Pending Termination query/status and Landlord termination CTA", async () => {
    const sampleLease: LeaseSummary = {
      leaseId: 501,
      applicationId: 201,
      propertyAddress: "25 Heliopolis Blvd",
      propertyDistrict: "Heliopolis",
      tenantName: "Omar Tenant",
      landlordName: "Sara Landlord",
      startDate: "2026-01-01",
      endDate: "2027-01-01",
      monthlyRent: 12000,
      securityDeposit: 24000,
      status: "Active",
      occupantsCount: 2,
    };

    // Admin view
    mockAuthState.user = {
      userId: 99,
      fullName: "Admin User",
      userName: "admin_user",
      email: "admin@example.com",
      role: "Admin",
    };
    mockGetDistricts.mockResolvedValueOnce(["Heliopolis"]);
    mockGetAllAdminLeasesPaged.mockResolvedValueOnce(makePaged([sampleLease]));

    const { unmount } = renderWithProviders(<LeasesListPage />, ["/admin/leases"]);

    await waitFor(() => {
      expect(mockGetAllAdminLeasesPaged).toHaveBeenCalledTimes(1);
    });
    expect(mockGetAllAdminLeasesPaged).not.toHaveBeenCalledWith(
      expect.objectContaining({ status: "Pending Termination" }),
      expect.anything()
    );
    const statusSelect = screen.getByLabelText("Filter leases by status");
    const statusValues = Array.from(statusSelect.querySelectorAll("option")).map((o) =>
      o.getAttribute("value")
    );
    expect(statusValues).toEqual(["", "Active", "Expired", "Terminated", "Renewed"]);
    expect(await screen.findByRole("button", { name: "Terminate Lease" })).toBeInTheDocument();

    unmount();

    // Landlord view
    mockAuthState.user = {
      userId: 2,
      fullName: "Sara Landlord",
      userName: "sara_l",
      email: "sara@example.com",
      role: "Landlord",
    };
    mockGetMyLeasesPaged.mockResolvedValueOnce(makePaged([sampleLease]));

    renderWithProviders(<LeasesListPage />, ["/landlord/leases"]);

    expect(await screen.findByText("25 Heliopolis Blvd")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Request Termination/i })).toBeNull();
    expect(screen.queryByRole("button", { name: "Terminate Lease" })).toBeNull();
  });

  it("Admin (AdminUsersPage): uses Create Admin modal only (no New Admin Page), hides Direct Deduction/notes, and locks Ban modal", async () => {
    mockAuthState.user = {
      userId: 99,
      fullName: "Admin User",
      userName: "admin_user",
      email: "admin@example.com",
      role: "Admin",
    };

    const landlordRow: UserListItem = {
      userId: 10,
      fullName: "Mariam Ibrahim",
      userName: "mariam_ib",
      email: "mariam@example.com",
      role: "Landlord",
      isBanned: false,
      isPermanentBan: false,
      priorPenaltyCount: 1,
      nonBanPenaltyCount: 1,
    };
    mockGetAllUsers.mockResolvedValue(makePaged([landlordRow]));
    mockCreateAdmin.mockResolvedValueOnce({
      userId: 200,
      fullName: "New Admin",
      userName: "new_admin",
      email: "new_admin@example.com",
      role: "Admin",
      isBanned: false,
      isPermanentBan: false,
      priorPenaltyCount: 0,
      nonBanPenaltyCount: 0,
    });
    mockGetAdminComplaints.mockResolvedValue(makePaged([]));
    mockGetTenantPenaltyTargets.mockResolvedValue({
      tenantId: 10,
      tenantName: "Mariam Ibrahim",
      invoices: [],
      leases: [],
    });

    renderWithProviders(<AdminUsersPage />, ["/admin/users"]);

    expect(await screen.findByTestId("open-create-admin-btn")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /New Admin Page/i })).toBeNull();

    // Open Create Admin modal and submit
    fireEvent.click(screen.getByTestId("open-create-admin-btn"));
    fireEvent.change(await screen.findByLabelText(/First Name/i), { target: { value: "New" } });
    fireEvent.change(screen.getByLabelText(/Last Name/i), { target: { value: "Admin" } });
    fireEvent.change(screen.getByLabelText(/Username/i), { target: { value: "new_admin" } });
    fireEvent.change(screen.getByLabelText(/^Email/i), {
      target: { value: "new_admin@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/Password/i), { target: { value: "Password123!" } });
    fireEvent.click(screen.getByRole("button", { name: "Create Admin" }));

    await waitFor(() => {
      expect(mockCreateAdmin).toHaveBeenCalledWith(
        expect.objectContaining({
          fName: "New",
          lName: "Admin",
          userName: "new_admin",
          email: "new_admin@example.com",
          password: "Password123!",
        })
      );
    });

    const penaltyBtn = await screen.findByRole("button", { name: "Penalty" });
    fireEvent.click(penaltyBtn);

    expect(await screen.findByTestId("penalty-locked-user-card")).toHaveTextContent(
      "Mariam Ibrahim"
    );
    expect(screen.getByTestId("direct-financial-panel")).toHaveTextContent(
      "Allowed amount range: 0.01 – 1,000,000 EGP."
    );
    expect(screen.queryByRole("button", { name: "Issue Penalty Only" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Deduction/i })).toBeNull();
    expect(screen.queryByText(/Strict Accounting Separation/i)).toBeNull();
    expect(screen.queryByText(/Zero-amount/i)).toBeNull();

    // Close Penalty modal
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => {
      expect(screen.queryByTestId("penalty-locked-user-card")).toBeNull();
    });

    // Open Ban modal
    fireEvent.click(screen.getByRole("button", { name: "Ban" }));
    expect(await screen.findByTestId("ban-locked-user-card")).toHaveTextContent("Mariam Ibrahim");
  });

  it("Admin (AdminComplaintsQueuePage): Impose Penalty replaces Penalty Record Only with Ban and calls issueBan", async () => {
    mockAuthState.user = {
      userId: 99,
      fullName: "Admin User",
      userName: "admin_user",
      email: "admin@example.com",
      role: "Admin",
    };

    const complaint: ComplaintItem = {
      complaintId: 77,
      leaseId: 100,
      propertyId: 50,
      propertyAddress: "10 Nile St, Maadi",
      district: "Maadi",
      leaseStartDate: "2026-01-01",
      leaseEndDate: "2027-01-01",
      tenantId: 10,
      tenantName: "Mariam Ibrahim",
      tenantUserName: "mariam_ib",
      landlordId: 20,
      landlordName: "Ahmed Hassan",
      landlordUserName: "ahmed_h",
      filedBy: "Tenant",
      filedByUserId: 10,
      filedByName: "Mariam Ibrahim",
      againstUserId: 20,
      againstName: "Ahmed Hassan",
      againstRole: "Landlord",
      description: "Ignored heating repair",
      status: "Open",
      createdAt: "2026-12-01T10:00:00Z",
      penaltyCount: 0,
    };

    mockGetAdminComplaints.mockResolvedValueOnce(makePaged([complaint]));
    mockGetAllUsers.mockResolvedValueOnce(
      makePaged([
        {
          userId: 20,
          fullName: "Ahmed Hassan",
          userName: "ahmed_h",
          email: "ahmed@example.com",
          role: "Landlord",
          isBanned: false,
          isPermanentBan: false,
          priorPenaltyCount: 2,
          nonBanPenaltyCount: 2,
        },
      ])
    );
    mockIssueBan.mockResolvedValueOnce({ penaltyId: 999 });

    renderWithProviders(<AdminComplaintsQueuePage />, ["/admin/complaints"]);

    fireEvent.click(await screen.findByRole("button", { name: "Impose Penalty" }));
    expect(
      await screen.findByRole("button", { name: "Penalty with Financial Action" })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ban" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Penalty Record Only/i })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Ban" }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Confirm Temporary Ban" })).not.toBeDisabled();
    });
    fireEvent.click(screen.getByRole("button", { name: "Permanent Ban" }));
    fireEvent.change(screen.getByLabelText(/Description \/ Reason/i), {
      target: { value: "Escalated complaint ban" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirm Permanent Ban" }));

    await waitFor(() => {
      expect(mockIssueBan).toHaveBeenCalledWith({
        userId: 20,
        isPermanentBan: true,
        banEndAt: null,
        reason: "Escalated complaint ban",
        complaintId: 77,
      });
    });
  });
});
