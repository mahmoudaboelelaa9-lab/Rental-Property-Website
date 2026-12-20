import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IssueBanModal } from "../../bans/components/IssueBanModal";
import { IssuePenaltyModal } from "../../penalties/components/IssuePenaltyModal";
import type { PagedResult } from "../../../../types/dtos/BillingDtos";
import type { ComplaintItem } from "../../../../types/dtos/GovernanceDtos";
import type { UserListItem } from "../../../../types/dtos/UserDtos";

const mockGetAdminComplaints = vi.fn();
const mockIssueBan = vi.fn();
const mockCreatePenalty = vi.fn();
const mockGetAllUsers = vi.fn();
const mockGetTenantPenaltyTargets = vi.fn();
const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();

vi.mock("../../../../services/apis/shared/GovernanceAPIs", () => ({
  governanceApi: {
    getAdminComplaints: (...args: unknown[]) => mockGetAdminComplaints(...args),
    issueBan: (...args: unknown[]) => mockIssueBan(...args),
    createPenalty: (...args: unknown[]) => mockCreatePenalty(...args),
    getTenantPenaltyTargets: (...args: unknown[]) => mockGetTenantPenaltyTargets(...args),
  },
}));

vi.mock("../../../../services/apis/shared/UserAPIs", () => ({
  usersApi: {
    getAllUsers: (...args: unknown[]) => mockGetAllUsers(...args),
  },
}));

vi.mock("../../../../hooks/useToast", () => ({
  useToast: () => ({
    success: mockToastSuccess,
    error: mockToastError,
    info: vi.fn(),
    warning: vi.fn(),
  }),
}));

const userA: UserListItem = {
  userId: 10,
  fullName: "Mariam Ibrahim",
  userName: "mariam_ib",
  email: "mariam@example.com",
  role: "Tenant",
  isBanned: false,
  isPermanentBan: false,
  priorPenaltyCount: 2,
  nonBanPenaltyCount: 2,
};

const userB: UserListItem = {
  userId: 20,
  fullName: "Ahmed Hassan",
  userName: "ahmed_h",
  email: "ahmed@example.com",
  role: "Landlord",
  isBanned: false,
  isPermanentBan: false,
  priorPenaltyCount: 1,
  nonBanPenaltyCount: 1,
};

function makePaged<T>(items: T[]): PagedResult<T> {
  return {
    items,
    totalCount: items.length,
    page: 1,
    pageSize: 100,
    totalPages: 1,
  };
}

function makeComplaint(overrides: Partial<ComplaintItem>): ComplaintItem {
  return {
    complaintId: 12,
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
    filedBy: "Landlord",
    filedByUserId: 20,
    filedByName: "Ahmed Hassan",
    againstUserId: 10,
    againstName: "Mariam Ibrahim",
    againstRole: "Tenant",
    involvementType: "Against",
    description: "Late Rent Issue",
    status: "Open",
    createdAt: "2026-12-01T10:00:00Z",
    penaltyCount: 0,
    ...overrides,
  };
}

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
  return {
    client,
    ...render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mockGetAllUsers.mockResolvedValue(makePaged([userA, userB]));
  mockIssueBan.mockResolvedValue({ penaltyId: 1 });
  mockCreatePenalty.mockResolvedValue({ penaltyId: 2 });
  mockGetTenantPenaltyTargets.mockResolvedValue({
    tenantId: 10,
    tenantName: "Mariam Ibrahim",
    invoices: [],
    leases: [],
  });
});

afterEach(() => {
  cleanup();
});

describe("IssueBanModal", () => {
  it("locks target user, filters complaints by involvedUserId, excludes Resolved, and resets when switching users", async () => {
    const userAComplaints = [
      makeComplaint({
        complaintId: 12,
        description: "Late Rent Issue",
        status: "Open",
        involvementType: "Against",
      }),
      makeComplaint({
        complaintId: 18,
        description: "Water Leak",
        status: "In Progress",
        filedBy: "Tenant",
        filedByUserId: 10,
        againstUserId: 20,
        involvementType: "FiledBy",
      }),
      makeComplaint({
        complaintId: 22,
        description: "Old Resolved Issue",
        status: "Resolved",
        involvementType: "Against",
      }),
    ];
    const userBComplaints = [
      makeComplaint({
        complaintId: 33,
        description: "Noise Violation",
        status: "Open",
        filedBy: "Tenant",
        filedByUserId: 10,
        againstUserId: 20,
        involvementType: "Against",
      }),
    ];

    mockGetAdminComplaints.mockImplementation((filters: { involvedUserId?: number }) => {
      if (filters.involvedUserId === 10) return Promise.resolve(makePaged(userAComplaints));
      if (filters.involvedUserId === 20) return Promise.resolve(makePaged(userBComplaints));
      return Promise.resolve(makePaged([]));
    });

    const onBanned = vi.fn();
    const onClose = vi.fn();
    const { rerender, client } = renderWithQuery(
      <IssueBanModal open lockedUser={userA} onClose={onClose} onBanned={onBanned} />
    );

    // Target user is locked read-only (no editable select)
    expect(screen.getByTestId("ban-locked-user-card")).toHaveTextContent("Mariam Ibrahim");
    expect(screen.getByTestId("ban-locked-user-card")).toHaveTextContent("@mariam_ib");
    expect(screen.getByTestId("ban-locked-user-card")).toHaveTextContent("mariam@example.com");
    expect(screen.queryByLabelText(/Target User \* \(Admins cannot be banned\)/i)).toBeNull();

    // Scoped complaints query was called
    await waitFor(() => {
      expect(mockGetAdminComplaints).toHaveBeenCalledWith(
        { involvedUserId: 10, page: 1, pageSize: 100 },
        expect.any(AbortSignal)
      );
    });

    const select = await screen.findByLabelText(/Linked Complaint/i);
    await waitFor(() => {
      expect(select).not.toBeDisabled();
    });
    expect(screen.getByRole("option", { name: "#12 — Late Rent Issue (Open) — Against user" })).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "#18 — Water Leak (In Progress) — Filed by user" })
    ).toBeInTheDocument();
    expect(screen.queryByText(/Old Resolved Issue/)).toBeNull();

    fireEvent.change(select, { target: { value: "12" } });
    expect((select as HTMLSelectElement).value).toBe("12");

    // Switch locked user from User A to User B -> clears complaintId and fetches User B complaints
    rerender(
      <QueryClientProvider client={client}>
        <IssueBanModal open lockedUser={userB} onClose={onClose} onBanned={onBanned} />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(mockGetAdminComplaints).toHaveBeenCalledWith(
        { involvedUserId: 20, page: 1, pageSize: 100 },
        expect.any(AbortSignal)
      );
    });
    expect(screen.getByTestId("ban-locked-user-card")).toHaveTextContent("Ahmed Hassan");
    const nextSelect = screen.getByLabelText(/Linked Complaint/i) as HTMLSelectElement;
    await waitFor(() => {
      expect(nextSelect).not.toBeDisabled();
    });
    expect(nextSelect.value).toBe("");
    expect(
      screen.getByRole("option", { name: "#33 — Noise Violation (Open) — Against user" })
    ).toBeInTheDocument();
  });

  it("allows submitting ban with 0 complaints and handles error retry cleanly", async () => {
    mockGetAdminComplaints
      .mockRejectedValueOnce(new Error("Network error"))
      .mockResolvedValueOnce(makePaged([]));

    const onBanned = vi.fn();
    const onClose = vi.fn();
    renderWithQuery(<IssueBanModal open lockedUser={userA} onClose={onClose} onBanned={onBanned} />);

    // Error state with Retry button
    const retryBtn = await screen.findByRole("button", { name: "Retry" });
    fireEvent.click(retryBtn);

    // Empty state message
    expect(
      await screen.findByText(/No complaints filed by or against this user/i)
    ).toBeInTheDocument();

    // Switch to Permanent Ban and submit without a linked complaint
    fireEvent.click(screen.getByRole("button", { name: "Permanent Ban" }));
    fireEvent.change(screen.getByLabelText(/Mandatory Ban Reason/i), {
      target: { value: "Serious repeated violations" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirm Permanent Ban" }));

    await waitFor(() => {
      expect(mockIssueBan).toHaveBeenCalledWith({
        userId: 10,
        isPermanentBan: true,
        banEndAt: null,
        reason: "Serious repeated violations",
        complaintId: null,
      });
    });
  });

  it("keeps user dropdown editable and complaint selector disabled until a user is selected in standalone mode", async () => {
    mockGetAdminComplaints.mockResolvedValue(
      makePaged([makeComplaint({ complaintId: 12, description: "Late Rent Issue" })])
    );

    renderWithQuery(<IssueBanModal open onClose={vi.fn()} onBanned={vi.fn()} />);

    const userSelect = await screen.findByLabelText(/Target User \* \(Admins cannot be banned\)/i);
    const complaintSelect = screen.getByLabelText(/Linked Complaint/i) as HTMLSelectElement;
    expect(complaintSelect).toBeDisabled();
    expect(screen.getByRole("option", { name: "Select a user first" })).toBeInTheDocument();

    fireEvent.change(userSelect, { target: { value: "10" } });
    await waitFor(() => {
      expect(mockGetAdminComplaints).toHaveBeenCalledWith(
        { involvedUserId: 10, page: 1, pageSize: 100 },
        expect.any(AbortSignal)
      );
    });
    await waitFor(() => {
      expect(complaintSelect).not.toBeDisabled();
    });

    fireEvent.change(complaintSelect, { target: { value: "12" } });
    expect(complaintSelect.value).toBe("12");

    // Switching user clears selected complaint
    fireEvent.change(userSelect, { target: { value: "20" } });
    expect((screen.getByLabelText(/Linked Complaint/i) as HTMLSelectElement).value).toBe("");
  });
});

describe("IssuePenaltyModal", () => {
  it("locks target user, removes Direct Deduction and removed notes, shows amount range, and submits Addition", async () => {
    mockGetAdminComplaints.mockResolvedValue(makePaged([]));

    const onCreated = vi.fn();
    const { rerender, client } = renderWithQuery(
      <IssuePenaltyModal open lockedUser={userA} onClose={vi.fn()} onCreated={onCreated} />
    );

    expect(screen.getByTestId("penalty-locked-user-card")).toHaveTextContent("Mariam Ibrahim");
    expect(screen.queryByLabelText(/Recipient \* \(Admins cannot be penalized\)/i)).toBeNull();
    expect(
      await screen.findByText(/No complaints filed by or against this user/i)
    ).toBeInTheDocument();

    // Direct penalty mode removes Deduction toggle and removed notes, displays range
    expect(screen.queryByRole("button", { name: "Issue Penalty Only" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Deduction/i })).toBeNull();
    expect(screen.queryByText(/Zero-amount/i)).toBeNull();
    expect(screen.queryByText(/Strict Accounting Separation/i)).toBeNull();
    expect(screen.getByTestId("direct-financial-panel")).toHaveTextContent(
      "Allowed amount range: 0.01 – 1,000,000 EGP."
    );

    // Rejects zero amount
    fireEvent.change(screen.getByLabelText(/Amount \(EGP\)/i), {
      target: { value: "0" },
    });
    fireEvent.change(screen.getByLabelText(/Description \/ Reason/i), {
      target: { value: "Direct fine penalty" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Issue Penalty" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/0\.01/);
    expect(mockCreatePenalty).not.toHaveBeenCalled();

    // Submits positive direct Addition penalty
    fireEvent.change(screen.getByLabelText(/Amount \(EGP\)/i), {
      target: { value: "250" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Issue Penalty" }));

    await waitFor(() => {
      expect(mockCreatePenalty).toHaveBeenCalledWith(
        expect.objectContaining({
          recipientUserId: 10,
          complaintId: null,
          type: "Addition",
          amount: 250,
          invoiceAction: "None",
          reason: "Direct fine penalty",
        })
      );
    });

    // Re-open for Landlord directly (no complaint) and confirm Strict Accounting Separation note & Deduction are gone
    rerender(
      <QueryClientProvider client={client}>
        <IssuePenaltyModal open lockedUser={userB} onClose={vi.fn()} onCreated={onCreated} />
      </QueryClientProvider>
    );
    expect(await screen.findByTestId("direct-financial-panel")).toHaveTextContent(
      "Allowed amount range: 0.01 – 1,000,000 EGP."
    );
    expect(screen.queryByRole("button", { name: /Deduction/i })).toBeNull();
    expect(screen.queryByText(/Strict Accounting Separation/i)).toBeNull();
    expect(screen.queryByText(/Zero-amount/i)).toBeNull();
  });

  it("replaces Penalty Record Only with Ban in complaint-linked mode (enforces prerequisite, supports Permanent & Temporary Ban)", async () => {
    const complaint = makeComplaint({
      complaintId: 44,
      description: "Damage dispute",
      filedBy: "Tenant",
      filedByUserId: 10,
      againstUserId: 20,
      againstName: "Ahmed Hassan",
      againstRole: "Landlord",
      involvementType: "Against",
      status: "Open",
    });

    // Case 1: User has 0 prior penalties -> Ban Prerequisite Not Met & submit disabled
    mockGetAllUsers.mockResolvedValueOnce(
      makePaged([{ ...userB, priorPenaltyCount: 0, nonBanPenaltyCount: 0 }])
    );

    const { rerender, client } = renderWithQuery(
      <IssuePenaltyModal
        open
        preselectedComplaint={complaint}
        onClose={vi.fn()}
        onCreated={vi.fn()}
      />
    );

    expect(
      screen.getByRole("button", { name: "Penalty with Financial Action" })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ban" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Penalty Record Only/i })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Ban" }));
    await waitFor(() => {
      expect(screen.getByTestId("complaint-ban-panel")).toHaveTextContent(
        /Ban Prerequisite Not Met/i
      );
    });
    expect(screen.getByRole("button", { name: "Confirm Temporary Ban" })).toBeDisabled();

    // Case 2: User has >= 1 prior penalty -> Permanent Ban works via governanceApi.issueBan
    mockGetAllUsers.mockResolvedValue(makePaged([userB]));
    rerender(
      <QueryClientProvider client={client}>
        <IssuePenaltyModal
          open
          preselectedComplaint={{ ...complaint, complaintId: 45 }}
          onClose={vi.fn()}
          onCreated={vi.fn()}
        />
      </QueryClientProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: "Ban" }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Confirm Temporary Ban" })).not.toBeDisabled();
    });

    // Invalid past/empty temporary ban expiration shows validation alert
    fireEvent.change(screen.getByLabelText(/Description \/ Reason/i), {
      target: { value: "Serious breach on complaint" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirm Temporary Ban" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/valid future date and time/i);
    expect(mockIssueBan).not.toHaveBeenCalled();

    // Valid future Temporary Ban submits ISO UTC banEndAt
    const future = new Date(Date.now() + 24 * 3600_000);
    const pad = (n: number) => String(n).padStart(2, "0");
    const futureLocal = `${future.getFullYear()}-${pad(future.getMonth() + 1)}-${pad(future.getDate())}T${pad(future.getHours())}:${pad(future.getMinutes())}`;
    fireEvent.change(screen.getByLabelText(/Ban Expires At/i), {
      target: { value: futureLocal },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirm Temporary Ban" }));

    await waitFor(() => {
      expect(mockIssueBan).toHaveBeenCalledWith({
        userId: 20,
        isPermanentBan: false,
        banEndAt: new Date(futureLocal).toISOString(),
        reason: "Serious breach on complaint",
        complaintId: 45,
      });
    });

    // Permanent Ban from User Directory complaint-linked mode
    mockIssueBan.mockClear();
    mockGetAdminComplaints.mockResolvedValueOnce(makePaged([complaint]));
    rerender(
      <QueryClientProvider client={client}>
        <IssuePenaltyModal open lockedUser={userB} onClose={vi.fn()} onCreated={vi.fn()} />
      </QueryClientProvider>
    );

    const complaintSelect = await screen.findByLabelText(/Linked Complaint/i);
    await waitFor(() => {
      expect(complaintSelect).not.toBeDisabled();
    });
    fireEvent.change(complaintSelect, { target: { value: "44" } });
    fireEvent.click(screen.getByRole("button", { name: "Ban" }));
    fireEvent.click(screen.getByRole("button", { name: "Permanent Ban" }));
    fireEvent.change(screen.getByLabelText(/Description \/ Reason/i), {
      target: { value: "Permanent ban from user modal" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirm Permanent Ban" }));

    await waitFor(() => {
      expect(mockIssueBan).toHaveBeenCalledWith({
        userId: 20,
        isPermanentBan: true,
        banEndAt: null,
        reason: "Permanent ban from user modal",
        complaintId: 44,
      });
    });
  });

  it("disables complaint dropdown until a recipient is selected in standalone mode", async () => {
    mockGetAdminComplaints.mockResolvedValue(makePaged([]));

    renderWithQuery(<IssuePenaltyModal open onClose={vi.fn()} onCreated={vi.fn()} />);

    const recipientSelect = await screen.findByLabelText(
      /Recipient \* \(Admins cannot be penalized\)/i
    );
    expect(recipientSelect).toBeInTheDocument();
    const complaintSelect = screen.getByLabelText(/Linked Complaint/i);
    expect(complaintSelect).toBeDisabled();
    expect(screen.getByRole("option", { name: "Select a user first" })).toBeInTheDocument();
  });
});
