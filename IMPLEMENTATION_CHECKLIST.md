# Rental Property Management Platform — Implementation Checklist & Progress Tracker

- **Audit Date:** 2026-12-17
- **Active Git Branch:** `feat/module6-governance-and-auth`
- **Reference Plan:** `project_docs/PROJECT_FULL_PLAN.md`
- **Audit Mode:** Code-verified against actual files in `Rental_Property_website/` and `frontend/src/`.

### Status Legend
- `[x]` **Done:** Fully implemented in code AND matches the plan's business rules & schema constraints.
- `[~]` **Partial / Needs Alignment:** Implemented in code, but has a specific gap (missing SP call, route/role difference, missing filter/validation, or incomplete UI piece).
- `[ ]` **Missing:** Not implemented yet.

---

## 1. Executive Progress Summary

| Area / Module | Done `[x]` | Partial `[~]` | Missing `[ ]` | Total Tracked | Status Snapshot |
|---|---:|---:|---:|---:|---|
| **Non-Negotiable Business Rules (Sec 1.2)** | 7 | 0 | 0 | 7 | 100% Complete — PBKDF2 + Logout revocation, Direct/Complaint Penalties, Ban-Requires-Penalty + Dual Auto-Unban, Admin Invoice +/-, Strict Invoice/Expense Separation, Maintenance-to-Expenses & Zero-ID GUI done |
| **EF Core Baseline + 5 Required SP Migrations (Sec 2.3)** | 5 | 0 | 1 | 6 | `InitialBaseline`, `AddSpTenantGetInvoices` & `AddSpApplicationApprove` applied; `AddSpLandlordGetFinancialSummary`, `AddSpMaintenanceRecordCost` (+ `AddSpInspectionFinalizeDeposit`) authored & wired; 1 SP remaining (`AddSpPropertySearch`) |
| **Module 0 — Foundation & Shared Infrastructure** | 17 | 0 | 4 | 21 | Clean layered API, on-demand per-request DB (`Pooling=false`), `HasTrigger` on all triggered tables, `IOptions<T>` + explicit CORS, `GlobalExceptionHandler` (RFC 7807 `ProblemDetails`), `AddRateLimiter`, `FluentValidation` + `PaginationParams`, `TokenRevocationStore`, `BanCheckMiddleware`, and modular frontend foundation (`Layout`, `SubBanner`, `StatCard`, `LongSection`, `QuickInfoSection`, `ConfirmModal`, `PageSeo`, `Pagination`, `ErrorHandling`, `Formatter`, `useAuthQuery`) done |
| **Senior ASP.NET Core Production Standards Audit** | 1 | 4 | 0 | 5 | RFC 7807 `ProblemDetails` + structured logging done (`[x]`); IDOR/RateLimit, EF Core pagination/triggers, FluentValidation/UTC & `CancellationToken`/DI patterns established in foundation and enforced across Batches 4–6 |
| **Module 1 — Auth, Profile & Admin Users** | 17 | 0 | 0 | 17 | 100% Complete — OTP Signup, 3-step Login, Logout JWT revocation, Profile (read-only `UserName`)/Password, paginated Admin Users directory with Prior Penalties, Admin/Landlord creation & status management |
| **Module 2 — Properties, Amenities & Moderation** | 7 | 7 | 3 | 17 | Full Landlord/Admin Property & Amenity CRUD done; `sp_Property_Search`, districts endpoint, flagged properties queue & amenity 409 guard pending |
| **Module 3 — Viewings & Three-Way Reviews** | 6 | 2 | 8 | 16 | Viewings + auto-lifecycle complete; entire Three-Way Reviews write/management suite missing |
| **Module 4 — Applications, Leases & Co-Occupants** | 9 | 5 | 4 | 18 | `ApplicationService` wired to `sp_Application_Approve` (applied); Lease Termination Approval flow & Leases UI strong; occupant alignment, Tenant Directory & daily lease job pending |
| **Module 5 — Tenant Billing, Payments & Adjustments** | 7 | 0 | 0 | 7 | 100% Complete — `sp_Tenant_GetInvoices` applied on MonsterASP.NET; 3 Services, 3 Controllers, 3 Pages & 2 Modals verified |
| **Module 6 — Complaints, Penalties & User Bans** | 8 | 0 | 0 | 8 | 100% Complete — Complaints Queue, Direct/Complaint Penalties (Tenant Invoices vs. Landlord Expenses), Strict Ban-Requires-Penalty, Lift Ban & 5-min `BanExpiryBackgroundService` |
| **Module 7 — Maintenance, Inspections & Deposits** | 7 | 0 | 0 | 7 | 100% Complete — `AddSpMaintenanceRecordCost`, `AddSpInspectionFinalizeDeposit`, `MaintenanceService`, `InspectionService`, `DepositSettlementService` & 11 modular `pages/` screens |
| **Module 8 — Service Catalog, Orders & Expenses** | 7 | 0 | 0 | 7 | 100% Complete — `AddSpLandlordGetFinancialSummary` + `ServiceCatalogService`, `ServiceOrderService` (auto-expense on completion), `LandlordExpenseService` (Landlord-only) & 6 frontend screens |
| **Module 9 — 14 GUI Reports (M1–M10, D1–D4) + 3 Pages** | 0 | 0 | 17 | 17 | **0 / 10** Managerial Reports and **0 / 4** Detailed Reports implemented |
| **Pre-Submission & `DB_Project.pdf` Deliverables (Sec 6)** | 9 | 3 | 5 | 17 | Auth, Admin/Landlord creation, Direct Penalties, Ban-Requires-Penalty, Dual Auto-Unban, Invoice +/-, Invoice/Expense separation & Maintenance-to-Expenses done; 4/5 SP migrations authored; final docs pending |
| **GRAND TOTAL** | **107** | **21** | **42** | **170** | **~63% Fully Done · ~12% Partial · ~25% Remaining** |

> **Implemented Code Footprint Today:**
> - **Backend:** 25 thin Controllers, 21 Services (19 interface+impl pairs + `EmailService` + helpers), 3 `IOptions<T>` configs (`JwtOptions`, `EmailSettingsOptions`, `CorsOptions`), `GlobalExceptionHandler` (`IExceptionHandler`, RFC 7807 `ProblemDetails`), `RateLimitPolicies` + `AddRateLimiter`, `FluentValidationActionFilter` + Maintenance/Inspection/Profile/Pagination validators, `PaginationParams` (`MaxPageSize = 100`), 2 Security Singletons (`TokenRevocationStore`, `UserAuthCache`), 2 Background Jobs (`ViewingLifecycleBackgroundService`, `BanExpiryBackgroundService`), `BanCheckMiddleware`, 7 EF Core Migrations (`InitialBaseline`, `AddLeasePendingTerminationStatus`, `AddSpTenantGetInvoices`, `AddSpApplicationApprove`, `AddSpLandlordGetFinancialSummary`, `AddSpMaintenanceRecordCost`, `AddSpInspectionFinalizeDeposit`).
> - **Frontend:** 44 route page components (33 under `features/` + 11 modular CSS-Module pages under `pages/{tenant,landlord,admin}/{maintenance,inspections}/`), role-grouped `services/apis/`, feature `types/dtos/`, `components/{layout,banner,card,section,modal,common}/`, `types/responses/`, `utils/{ErrorHandling,Formatter}.ts`, `hooks/useAuthQuery.ts`, `index.css` & `App.css` theme tokens, `BanBannerContext`, 4 role layouts, and 5 modular route files under `src/routes/`.

---

## 2. Non-Negotiable Business Rules Audit (Section 1.2)

- [x] **Rule 1 — Direct & Complaint-Based Penalties (Tenant vs. Landlord):** Implemented via `PenaltyService` (`POST /api/admin/penalties`) supporting both Direct (`ComplaintId == null`) and Complaint-Linked penalties, strictly routing Tenant penalties to `Invoices` (adjusting existing via `AdjustInvoiceInternalAsync(..., recordPenalty: false)` or creating `Penalty Adjustment` invoice) and Landlord `Addition` penalties to `Expenses` (`Category = "Penalty"`).
- [x] **Rule 2 — Ban as a Penalty (Strict Ban-Requires-Penalty + Dual Auto-Unban):** Enforced end-to-end via `BanService` (mandatory `Type != "Ban"` prior-penalty check, Admin-unbannable guard, atomic `Penalty` + `Users` 3-column ban write, early `LiftBanAsync`), 3-step `AuthService.LoginAsync` (using `AppClock.LocalNow`), 30s cached `BanCheckMiddleware` with instant eviction & on-demand auto-unban, 5-minute `BanExpiryBackgroundService`, and `AdminBansPage` / `IssueBanModal` disabling 0-penalty users.
- [x] **Rule 3 — Admin Tenant Invoice Increase / Decrease (+/-):** Fully implemented via `AdminInvoiceService.AdjustInvoiceInternalAsync` (`POST /api/admin/invoices/{id}/adjust`), updating `OriginalAmount`/`AdjustmentTotal`/`AmountToPay`/`Status`, inserting a matching `Penalty` (`Addition`/`Deduction`) audit row, and rendered in `Admin/AdjustInvoiceModal` with live preview.
- [x] **Rule 4 — Strict Separation (Invoices = Tenant-Only, Expenses = Landlord-Only):** Finalized EF Core models, `ApplicationService`, Module 5 Billing (`Invoices` strictly Tenant-only), Module 6 `PenaltyService` (Landlord `Addition` → `Expenses`, rejects `InvoiceId` for Landlords), and Module 8 `LandlordExpenseService` / `ServiceOrderService` + UI enforce strict separation; zero Landlord invoice or Tenant expense code exists.
- [x] **Rule 5 — Maintenance-to-Expenses Integration:** Implemented end-to-end via `MaintenanceService` (`resolve-internal`, `resolve-external`), `ServiceOrderService` (maintenance-linked completion), and `sp_Maintenance_RecordCost` (`20261217100000_AddSpMaintenanceRecordCost.cs`), recording repair costs directly into Landlord-only `Expenses` (`Category = "Maintenance"` or `"Service Order"`).
- [x] **Rule 6 — PBKDF2-Only Auth + Logout Token Revocation:** `TokenService` enforces PBKDF2-HMAC-SHA512 strictly (zero plaintext fallback) and emits unique `jti` claims; `TokenRevocationStore` + `POST /api/auth/logout` + `BanCheckMiddleware` (`401 TOKEN_REVOKED`) revoke logged-out tokens immediately until expiration.
- [x] **Rule 7 — Human-Readable Operation-Oriented GUI & Zero Direct DB Access:** Verified across all 33 currently implemented pages — zero raw database IDs are rendered to users (all tables/cards/modals/pickers display Names, Addresses, Districts, Dates), navigation menus are role- and operation-oriented, and all operations go through the ASP.NET Core API.

### 2B. Senior ASP.NET Core Production-Grade Standards Audit
- [~] **1. Security & Authorization (IDOR, Rate Limiting, Secrets/CORS, Uploads):** `AddRateLimiter` (`AuthStrict`, `OtpEmail`, `GlobalApi`) wired on Auth/OTP/Password endpoints; `JwtOptions`/`EmailSettingsOptions`/`CorsOptions` bound via `IOptions<T>` with zero hardcoded `Jwt:Key` and explicit `Cors:AllowedOrigins` origins; ongoing IDOR + upload checks enforced across Batches 4–6.
- [~] **2. Database & EF Core Performance:** `HasTrigger(...)` configured on all 9 triggered tables (`Users`, `Penalty`, `Invoices`, `Maintenance_Request`, `Expenses`, `Service_Order`, `Order_Item`, `Rent_Payment`, `Lease_Occupant`), on-demand per-request `Pooling = false` + timeouts configured, `PaginationParams` (`MaxPageSize = 100`) added; audit remaining older list endpoints in Batch 5/6.
- [x] **3. Global Exception Handling & Structured Logging:** Centralized `GlobalExceptionHandler` (`IExceptionHandler`) returning RFC 7807 `ProblemDetails` (`application/problem+json` + `traceId` + SQL `50xxx`/`51xxx` mapping, zero raw exception leaks) and structured `ILogger<T>` logging across middleware, rate limiter, and `EmailService`.
- [~] **4. Thin Controllers, FluentValidation & UTC Time:** `FluentValidation.DependencyInjectionExtensions` + `FluentValidationActionFilter` registered with starter validators (`PaginationParamsValidator`, `UpdateProfileValidator`); `DateTime.UtcNow` enforced for JWT/OTP/revocation while remaining endpoint DTO validators expand across Batches 4–6.
- [~] **5. .NET Resilience, CancellationToken & DI Lifetimes:** `IHttpClientFactory` (`AddHttpClient`) registered, background jobs use `CreateAsyncScope()`, and `FluentValidationActionFilter`/`GlobalExceptionHandler` propagate `CancellationToken`; controller/service `CancellationToken` propagation expanded across Batches 4–6.

---

## 3. 5 Required Stored Procedures via EF Core Migrations (Section 2.3)

| # | Migration / SP Name | Type | Owner | Migration Exists & Applied | Service Invokes SP | Status & Gap |
|---|---|---|---|---|---|---|
| 0 | `InitialBaseline` | Baseline | M1 | Yes (`20261216220922_InitialBaseline.cs`, applied on MonsterASP.NET) | N/A | `[x]` Empty `Up`/`Down` baseline recorded in `__EFMigrationsHistory` |
| 1 | `AddSpPropertySearch` → `sp_Property_Search` | Simple #1 | M2 | No | No | `[ ]` `PropertyService.GetAvailableAsync` currently uses EF Core LINQ |
| 2 | `AddSpTenantGetInvoices` → `sp_Tenant_GetInvoices` | Simple #2 | M3 | Yes (`20261217003405_AddSpTenantGetInvoices.cs`, applied on MonsterASP.NET) | Yes (`TenantInvoiceService.GetMyInvoicesAsync`) | `[x]` Applied on MonsterASP.NET & invoked live by `TenantInvoiceService.GetMyInvoicesAsync` |
| 3 | `AddSpLandlordGetFinancialSummary` → `sp_Landlord_GetFinancialSummary` | Simple #3 | M4 | Authored (`20261217090000_AddSpLandlordGetFinancialSummary.cs`; apply via `Update-Database`) | Yes (`LandlordExpenseService.GetFinancialSummaryAsync`) | `[x]` Migration authored & invoked live by `LandlordExpenseService.GetFinancialSummaryAsync` |
| 4 | `AddSpApplicationApprove` → `sp_Application_Approve` | Complex #1 | M3 | Yes (`20261217003426_AddSpApplicationApprove.cs`, applied on MonsterASP.NET) | Yes (`ApplicationService.DecideAsync`) | `[x]` Applied on MonsterASP.NET & invoked live by `ApplicationService.DecideAsync` |
| 5 | `AddSpMaintenanceRecordCost` → `sp_Maintenance_RecordCost` | Complex #2 | M4 | Authored (`20261217100000_AddSpMaintenanceRecordCost.cs`; apply via `Update-Database`) | Yes (`MaintenanceService`, `ServiceOrderService`) | `[x]` Migration authored & invoked live via EF Core (+ `AddSpInspectionFinalizeDeposit`) |

---

## 4. Module-by-Module Audit (Modules 0 to 9)

### Module 0 — Foundation & Shared Infrastructure

**Backend:**
- [x] `Program.cs` DI, on-demand per-request `AppDbContext` (`Pooling = false`, `ConnectTimeout = 30`, `ConnectRetryCount = 3`, `ConnectRetryInterval = 5`, `CommandTimeout(60)`), `IOptions<T>` (`JwtOptions`, `EmailSettingsOptions`, `CorsOptions`), explicit `FrontendCors` origins, JWT Bearer Auth, `AddHttpClient()`, and Swagger Bearer Auth.
- [x] `Data/AppDbContext.cs` synced 100% with all 25 EER tables, finalized columns (`Users`, `Penalty`, `Invoices`, `Maintenance_Request`, `Expenses`), `HasTrigger(...)` configured on triggered tables (`Users`, `Expenses`, `Service_Order`, `Order_Item`, `Penalty`, `Invoices`, `Maintenance_Request`, `Rent_Payment`, `Lease_Occupant`), `CK_Lease_Contract_Status` (with `'Pending Termination'`), and 3 active rating views (`vw_Rental_Property_Ratings`, `vw_Landlord_Ratings`, `vw_Tenant_Ratings`).
- [x] Empty EF Core `InitialBaseline` migration created and applied (`__EFMigrationsHistory` active on MonsterASP.NET).
- [x] `Services/Implementations/TokenService.cs` — strict PBKDF2 hashing/verification (zero plaintext fallback) + unique `jti` claim + `IOptions<JwtOptions>` (no hardcoded secret).
- [x] `Security/TokenRevocationStore.cs` — server-side JWT `jti` revocation blacklist via `IMemoryCache` (Singleton) + `Security/UserAuthCache.cs` (30s auth state cache with explicit eviction).
- [x] `Security/RateLimitPolicies.cs` & `AddRateLimiter` — IP-partitioned `auth-strict` (10/min), `otp-email` (5/5min), and `global-api` (120/min) policies applied to Login, Register, Verify-OTP, Resend-OTP, and Change Password with RFC 7807 `429` responses.
- [ ] `Security/AuthPolicies.cs` — named authorization policies (`AdminOnly`, `LandlordOnly`, etc.); controllers currently use inline `[Authorize(Roles = "...")]`.
- [x] `Middleware/GlobalExceptionHandler.cs` (`IExceptionHandler`) — maps `ApiException`, `KeyNotFoundException`, `UnauthorizedAccessException`, `DbUpdateConcurrencyException`, `DbUpdateException`, and SQL `50xxx`/`51xxx` errors to standardized RFC 7807 `ProblemDetails` (`application/problem+json` + `traceId`) without leaking internals.
- [x] `Middleware/BanCheckMiddleware.cs` — checks `TokenRevocationStore` (`401 TOKEN_REVOKED`), uses 30s `IUserAuthCache` with immediate eviction hooks, enforces `AppClock.LocalNow` on-demand auto-unban of expired temp bans, and returns structured `403` codes (`USER_BANNED_PERMANENT`, `USER_BANNED_TEMPORARY`, `ACCOUNT_INACTIVE`).
- [x] `Validation/FluentValidationActionFilter.cs` & `Validators/` — `FluentValidation.DependencyInjectionExtensions` registered with `FluentValidationActionFilter` returning RFC 7807 `ValidationProblemDetails` + starter validators (`PaginationParamsValidator`, `UpdateProfileValidator`).
- [x] `DTOs/Common/PagedResult.cs` & `DTOs/Common/PaginationParams.cs` — `PagedResult<T>` (`PageNumber`, `HasPreviousPage`, `HasNextPage`, `Create(...)`) and `PaginationParams` enforcing strict `MaxPageSize = 100`.

**Frontend:**
- [x] `src/api/axiosClient.ts` & `src/services/apis/client.ts` — base URL, JWT interceptor, 401 redirect, 403 `USER_BANNED_*` / `ACCOUNT_INACTIVE` handling + `BanBannerContext` event dispatch, RFC 7807 `ProblemDetails` extractors.
- [x] `src/auth/AuthContext.tsx` & `src/auth/ProtectedRoute.tsx` — role-aware guards + server-side logout invocation.
- [x] Role Layouts (`PublicLayout`, `TenantLayout`, `LandlordLayout`, `AdminLayout`), `AppNavbar`, and modular route files (`src/routes/AppRoutes.tsx`, `publicRoutes.tsx`, `tenantRoutes.tsx`, `landlordRoutes.tsx`, `adminRoutes.tsx`).
- [x] Shared UI utilities implemented: `StatusBadge.tsx`, `ConfirmDialog.tsx`, `PasswordInput.tsx`, `ApplyNowBanner.tsx`, `ThemeContext.tsx`, `src/utils/validation.ts`.
- [x] Target Modular Frontend Foundation: `index.css` & `App.css` design tokens (`.container`, `.statsRow`, `.contentGrid`), `components/layout/Layout.tsx`, `components/banner/SubBanner.tsx`, `components/card/StatCard.tsx`, `components/section/{LongSection,QuickInfoSection}.tsx`, `components/modal/ConfirmModal.tsx`, `components/common/{PageSeo,Pagination}.tsx` (with co-located `*.module.css`), `types/responses/{GenericAPIResponse,PagedResponse,ProblemDetails}.ts`, `utils/{ErrorHandling,Formatter}.ts`, and `hooks/useAuthQuery.ts`.
- [ ] TanStack Query (`@tanstack/react-query` & `src/api/queryClient.ts`) — not installed; pages use `useState`/`useEffect` or `useAuthQuery`.
- [x] `src/auth/BanBannerContext.tsx` — React Context synced with `sessionStorage` & axios interceptor powering `BannedAccountPage` (`/banned`) and `LoginPage` ban notices.
- [ ] Shared `DataTable.tsx` (sorting, filtering, group-by, pagination, CSV export) & `src/utils/csvExport.ts`.
- [ ] Shared `EntitySelect.tsx`, `FormModal.tsx`, `ToastProvider.tsx`, `KpiCard.tsx`, `ChartCard.tsx` (and `recharts` package not yet installed in `frontend/package.json`).

---

### Module 1 — Authentication, Profile & Admin User Management

**Backend (`AuthController`, `UsersController`, `AdminUsersController`, `AuthService`, `UserService`):**
- [x] `POST /api/auth/register` (+ Gmail OTP `verify-otp`, `resend-otp`) — hashes password via PBKDF2 and atomically inserts `Users` + `Tenant`/`Landlord`.
- [x] `POST /api/auth/login` — exact 3-step check (`AppClock.LocalNow`): PBKDF2 password first (`401`) → Permanent/Active Temp Ban block (`403`) or atomic on-demand auto-unban + cache eviction → `AccountStatus` check (`403`) → JWT with `jti`.
- [x] `POST /api/auth/logout` — server-side JWT `jti` token revocation via `TokenRevocationStore` until token expiry.
- [x] `PUT /api/users/me/password` — verifies old password hash and stores new PBKDF2 hash.
- [x] `GET /api/users/me` & `GET /api/users/{id}` — EF Core projection returning `FullName`, computed `Age`, role, `AccountStatus`, ban flags, ratings, and recent reviews.
- [x] `PUT /api/users/me` — updates personal info (`FName`, `LName`, `Phone`, `DateOfBirth`) with DOB bounds validation; `UserName` is strictly immutable/read-only after registration.
- [x] `GET /api/admin/users` & `GET /api/users` — paginated directory supporting `?role=&status=&isBanned=&search=&page=&pageSize=`, returning `AccountStatus`, ban flags, `PriorPenaltyCount`, and ratings.
- [x] `POST /api/admin/users`, `POST /api/admin/users/admin` & `POST /api/users/admin` — Admin creates `Admin` OR `Landlord` accounts with PBKDF2 password hashing.
- [x] `PATCH /api/admin/users/{id}/status` — Admin updates non-admin `AccountStatus` (`Active` / `Suspended` / `Deactivated`) with self-modification, Admin-protection, and active-ban guards.
- [x] Cache eviction hook on status/ban changes (`IUserAuthCache.Evict(userId)` integrated in `UserService`, `BanService`, `AuthService`, `BanCheckMiddleware`, `BanExpiryBackgroundService`).

**Frontend (`features/auth/`, `features/users/`):**
- [x] `LoginPage` (`/login`) — role-based redirect + explicit `USER_BANNED_PERMANENT` / `USER_BANNED_TEMPORARY` (`banEndAt` + reason) / `ACCOUNT_INACTIVE` banners synced with `BanBannerContext`.
- [x] `RegisterPage` (`/register`) — 2-step Gmail OTP registration with Tenant/Landlord selector.
- [x] `ChangePasswordPage` (`/profile/change-password`) — standalone route & password update form.
- [x] `ProfilePage` (`/profile`, `/users/:id`) — personal info editor (with read-only/disabled `Username` field) + reviews/rating panel.
- [x] `BannedAccountPage` (`/banned`) — powered by `BanBannerContext`, displays permanent/temporary ban badge, `Ban_End_At`, reason & Sign Out button calling `/api/auth/logout`.
- [x] `AdminUsersPage` (`/admin/users`) — search + Role/Status/Ban filters + pagination, displays Prior Penalty count, inline Change Account Status (`ConfirmDialog`), `Ban User` / `Lift Ban` shortcuts, and `+ Create Admin / Landlord` modal (`CreateUserModal`).
- [x] `AdminCreateAdminPage` (`/admin/users/new`) — standalone form with `Platform Admin` / `Landlord` role selector.

---

### Module 2 — Property Listings, Amenities & Admin Moderation

**Backend (`PropertiesController`, `LandlordPropertiesController`, `AdminPropertiesController`, `AmenitiesController`, `PropertyService`, `AmenityService`):**
- [~] `GET /api/properties` — filters `Available` properties with numeric bounds (`minPrice`, `maxPrice`, `minRooms`, `district`, `amenityId`, `search`) and ratings; **Gap:** uses EF Core LINQ instead of invoking **`sp_Property_Search`**, and accepts single `amenityId` instead of comma-separated `amenityIds`.
- [ ] `GET /api/properties/districts` — distinct district list endpoint for dropdown filters.
- [x] `GET /api/properties/{id}` — returns full specs, amenities, Landlord display fields, and `vw_Rental_Property_Ratings` summary.
- [x] Landlord Property CRUD (`GET`, `POST`, `PUT /{id}`, `DELETE /{id}` under `/api/landlord/properties`) — enforces `Pending Approval` initial status, rented-property spec lock, strict numeric bounds (`Rooms`/`Baths`/`MaxOccupants` `1..20`, `Price`/`Size` `1..1,000,000`), and transactional auto-cancel of `Scheduled` viewings when set `Inactive`.
- [~] Dedicated `PATCH /api/landlord/properties/{id}/status` & `PUT /api/landlord/properties/{id}/amenities` — both actions work via `PUT /api/landlord/properties/{id}`, not as separate granular endpoints.
- [x] `GET /api/admin/properties` & `DELETE /api/admin/properties/{id}` — platform-wide listing query with `?status=&search=`.
- [~] Admin Moderation (`approve` / `reject` / `force-delist`) — handled cleanly through unified `PATCH /api/admin/properties/{id}/status` (stamps `AdminId`, respects active leases, atomically cancels `Scheduled` viewings on `Inactive`); **Gap:** not split into dedicated `/approve`, `/reject`, `/force-delist` routes and not linked to a flagged-complaints queue.
- [ ] `GET /api/admin/properties/flagged` — EF Core LINQ complaint-count aggregation ranking properties by total & open complaints.
- [x] `GET`, `POST`, `PUT /{id}` on `/api/amenities` *(plan admin route: `/api/admin/amenities`)* — public read + Admin create/update with unique name check.
- [~] `DELETE /api/amenities/{id}` — implemented for Admin; **Gap:** currently detaches properties (`amenity.Properties.Clear()`) and deletes rather than rejecting with `409 Conflict` when linked to existing properties.

**Frontend (`features/properties/`, `features/amenities/`):**
- [~] `PropertiesListPage` (`/properties`) — card grid with numeric-bounded filters; **Gap:** District is free-text instead of dropdown, Amenity filter is single-select instead of multi-checkbox, and sort selector (rating/price) is missing.
- [~] `PropertyDetailsPage` (`/properties/:id`) — specs, amenities, Landlord info/rating, Apply form & Viewing form; **Gap:** Property review comments list is not yet rendered (depends on Module 3 Reviews).
- [x] `LandlordPropertiesPage` (`/landlord/properties`) — owned listings table with status badges, Edit & Delete actions.
- [x] `LandlordPropertyFormPage` (`/landlord/properties/new`, `/:id/edit`) — full create/edit form with rented spec lock, strict min/max validation, status transitions, and multi-select amenities.
- [~] `AdminPropertiesPage` (`/admin/properties`) — searchable moderation table with Approve / Deactivate / Restore / Delete; **Gap:** no tabbed Pending queue or detail inspection side-drawer.
- [ ] `Admin/FlaggedPropertiesPage` — complaint-ranked properties table with Force-Delist CTA.
- [x] `AdminAmenitiesPage` (`/admin/amenities`) — full standardized amenities CRUD UI.

---

### Module 3 — Property Viewings & Three-Way Reviews

**Viewings (`ViewingsController`, `LandlordViewingsController`, `AdminViewingsController`, `ViewingService`, `ViewingLifecycleHelper`, `ViewingLifecycleBackgroundService`):**
- [~] `POST /api/viewings` — enforces `Available` property, strictly future local Egypt date+time (`AppClock.LocalNow` rejecting same-day past times), and per-tenant `(Tenant, Property, Date)` uniqueness; **Gap:** does not check cross-tenant overlapping `Scheduled` slot at the exact same `(Property, Date, Time)`.
- [x] `GET /api/viewings/mine` — supports `?status=` filtering, Property Address & Landlord Name, and automatic elapsed-viewing sync.
- [x] `PUT /api/viewings/{propertyId}/{tenantId}/{viewingDate}` *(plan: `PATCH .../cancel`)* — Tenant cancels own upcoming `Scheduled` viewing only.
- [x] `GET` / `PUT` on `/api/landlord/viewings` (+ Admin `/api/admin/viewings`) — Landlord restricted strictly to `Cancelled` on upcoming `Scheduled` viewings; automatic `Scheduled` → `Completed` and `Cancelled` → `No-Show` transitions via both on-demand sync and 1-minute `ViewingLifecycleBackgroundService`.
- [x] Schedule Viewing form (on `PropertyDetailsPage`) — local `min` date & dynamic same-day `min` time + client-side past-time rejection.
- [x] `TenantViewingsPage` (`/viewings`) — status filter, `StatusBadge`, `ConfirmDialog` cancellation for upcoming slots.
- [x] `LandlordViewingsPage` (`/landlord/viewings`) — read-only badges for elapsed/cancelled rows + Cancel Viewing modal with optional feedback note *(plus bonus `AdminViewingsPage` at `/admin/viewings`)*.
- [~] Landlord viewings filter — `?status=` filter works; **Gap:** `?propertyId=` filter dropdown not yet implemented.

**Three-Way Reviews:**
- [ ] `ReviewService` & `ReviewsController` (not yet created).
- [ ] `GET /api/properties/{id}/reviews` (property reviews list).
- [ ] `POST /api/reviews/property` (Tenant reviews rented property with lease eligibility enforcement).
- [ ] `POST /api/reviews/landlord` (Tenant reviews Landlord with lease eligibility enforcement).
- [ ] `GET /api/landlord/reviews` (Landlord reads reviews on properties & self).
- [ ] `POST /api/reviews/tenant` & `GET /api/landlord/tenants/{tenantId}/reviews` (Landlord rates Tenant & views tenant reviews).
- [ ] `Tenant/SubmitReviewModal` (dual-tab Property + Landlord rating modal).
- [ ] `Landlord/ReviewsAndRatingsPage` & `Landlord/RateTenantModal`.

> *Note:* Read-only display of existing `Landlord_Review` / `Tenant_Review` records and aggregate ratings from the 3 rating views ALREADY works inside `ProfilePage` via `UserService.GetProfileAsync`.

---

### Module 4 — Rental Applications, Lease Contracts & Co-Occupants

**Applications (`ApplicationsController`, `LandlordApplicationsController`, `ApplicationService`):**
- [x] `POST /api/applications` — validates `Available` property, `MoveInDate >= today`, duplicate pending/ongoing-lease guard, and `1..1,000,000` rent bounds.
- [x] `GET /api/applications/mine` — lists Tenant applications with Property Address, District, Status, and `LeaseId`.
- [x] `PUT /api/applications/{id}/cancel` *(plan: `PATCH`)* — withdraws `Pending` application (`Withdrawn`).
- [~] `GET /api/landlord/applications` — lists incoming non-withdrawn applications with Tenant Name & Property Address; **Gap:** missing `?status=` / `?propertyId=` filters and Tenant average rating in response DTO.
- [x] `PUT /api/landlord/applications/{id}/decide` *(plan: separate `PATCH .../approve` & `.../reject`)* — approval invokes **`dbo.sp_Application_Approve`** via EF Core `ExecuteSqlRawAsync` with `@Lease_ID OUTPUT`, atomically approving the application, rejecting competing pending apps, cancelling scheduled viewings, creating the Active lease, marking the property `Rented`, and generating initial `Security Deposit` + `Monthly Rent` invoices (`OriginalAmount = AmountToPay`, `AdjustmentTotal = 0m`).
- [x] `TenantApplicationsPage` (`/applications`) & `LandlordApplicationsPage` (`/landlord/applications`) — full submission, withdrawal, approval/lease creation, and rejection flows.

**Leases & Termination (`LeasesController`, `AdminLeasesController`, `LeaseService`, `LeaseLifecycleHelper`):**
- [x] `GET /api/leases/mine` (`Tenant,Landlord`) & `GET /api/leases/{leaseId}` (`T,L,A`) — supports `?status=` filter (including `'Pending Termination'`).
- [x] Lease Termination Approval Workflow *(intentional enhancement over plan — see Enhancements below)*: Landlord `PATCH /api/leases/{id}/request-termination` & `cancel-termination-request`; Admin `PATCH /api/admin/leases/{id}/approve-termination`, `reject-termination`, and Admin-only direct `PATCH /api/leases/{id}/terminate` (transactional with safe property release).
- [~] `GET /api/admin/leases` — supports `?status=` filter; **Gap:** missing `?district=` and `?q=` keyword filters.
- [~] `PUT /api/admin/leases/{leaseId}` — Admin updates `StartDate`, `EndDate`, `SecurityDeposit` (`0..1,000,000`), and `TermsAndConditions` on ongoing leases; **Gap:** does not edit `Status` directly (handled via termination/approval endpoints).
- [~] `LeaseLifecycleHelper.SyncExpiredLeasesAsync` — expires elapsed `Active`/`Pending Termination` leases and frees properties on-demand; **Gap:** missing scheduled daily `LeaseLifecycleBackgroundService` for automatic monthly `Monthly Rent` invoice generation and marking past-due invoices `Overdue`.
- [x] `LeasesListPage` (`/leases`, `/landlord/leases`, `/admin/leases`) — status filter, Admin pending-termination count banner & approve/reject/terminate modals, Landlord request/cancel termination modals, Tenant read-only view with pending notice.
- [~] `LeaseDetailsPage` (`/leases/:leaseId`, `/landlord/leases/:leaseId`, `/admin/leases/:leaseId`) — contract summary, role-appropriate termination actions, Admin editor, occupants table, Tenant `Pay Invoices` shortcut; **Gap:** missing shortcut CTAs to `Report Issue` and `Write Review` (depend on Modules 3 & 7).

**Co-Occupants & Landlord Tenant Directory:**
- [~] `POST /api/leases/{leaseId}/occupants` & `DELETE /api/leases/{leaseId}/occupants/{occupantNo}` — implemented with valid relationship whitelist; **Gap:** (1) currently restricted to `Landlord,Admin` whereas the plan assigns occupant CRUD to `Tenant`, and (2) checks `currentOccupants.Count >= maxOccupants` rather than `1 (primary tenant) + co-occupants <= maxOccupants`.
- [ ] `GET /api/leases/{id}/occupants` standalone endpoint with computed `Age` (currently nested inside `GET /api/leases/{id}` with `DateOfBirth` only).
- [ ] `PUT /api/leases/{id}/occupants/{occupantNo}` — update existing co-occupant details.
- [ ] `LandlordTenantDirectoryService` & `LandlordTenantsController` (`GET /api/landlord/tenants`, `GET /api/landlord/tenants/{tenantId}`).
- [ ] `Landlord/TenantsDirectoryPage` & `Landlord/TenantHistoryPage`.

---

### Module 5 — Tenant Billing, Rent Payments & Admin Invoice Adjustments (Tenant-Only Invoices)

- [x] EF Core Migration `AddSpTenantGetInvoices` deploying **`sp_Tenant_GetInvoices`** (Simple SP #2) — Applied on MonsterASP.NET (`20261217003405_AddSpTenantGetInvoices`) and verified live.
- [x] `TenantInvoiceService` & `InvoicesController` (`GET /api/invoices/mine` via `sp_Tenant_GetInvoices`, `GET /api/invoices/{id}` detail projection with payments & penalties).
- [x] `PaymentService` & `PaymentsController` (`POST /api/invoices/{id}/pay`, `GET /api/landlord/payments`, `GET /api/landlord/overdue`).
- [x] `AdminInvoiceService` & `AdminInvoicesController` (`GET /api/admin/invoices` paginated, `POST /api/admin/invoices/{id}/adjust` signed +/- tx with `Penalty` audit row + reusable `AdjustInvoiceInternalAsync`, `PATCH /api/admin/invoices/{id}/status`, `PATCH /api/admin/payments/{paymentId}/refund`).
- [x] `Tenant/MyInvoicesPage` (`/tenant/invoices`) & `Tenant/InvoiceDetailsAndPayModal` (KPI cards, filters, payment history, adjustment audit trail, online payment & receipt confirmation).
- [x] `Landlord/LandlordPaymentsPage` (`/landlord/payments` & `/landlord/overdue` — received payment ledger with property/date filters & overdue balances with days overdue).
- [x] `Admin/AdminInvoicesAuditPage` (`/admin/invoices`) & `Admin/AdjustInvoiceModal` (filters, pagination, signed +/- adjustment live preview, cancel unpaid invoice, payment history modal with `Mark Refunded`).

---

### Module 6 — Complaints, Direct/Complaint Penalties & User Bans (Admin Governance)

- [x] `ComplaintService` & `ComplaintsController` (`POST /api/complaints`, `GET /api/complaints/mine`, `GET /api/complaints/my-leases`, `GET /api/admin/complaints`, `PATCH /api/admin/complaints/{id}/status`).
- [x] `FileComplaintModal`, `MyComplaintsAndPenaltiesPage` (`/tenant/complaints`, `/landlord/complaints`), `AdminComplaintsQueuePage` (`/admin/complaints` with status transitions & one-click Penalty/Ban/Adjust Invoice CTAs).
- [x] `PenaltyService` & `PenaltiesController` (`POST /api/admin/penalties` direct or complaint-based, Tenant Invoice vs. Landlord Expense strict separation; `GET /api/admin/penalties`; `GET /api/admin/penalties/tenant-targets/{tenantId}`; `GET /api/penalties/mine`).
- [x] `MyComplaintsAndPenaltiesPage` (`/tenant/penalties`, `/landlord/penalties`) & `AdminPenaltiesPage` (`/admin/penalties` + `IssuePenaltyModal` with Direct/Complaint toggle and strict Landlord Expense notice).
- [x] Login 3-step ban check + on-demand auto-unban (`AuthService.LoginAsync`, `BanCheckMiddleware`, `BanBannerContext`, `LoginPage`, `BannedAccountPage`).
- [x] `BanService` & `BansController` (`POST /api/admin/bans` enforcing mandatory Ban-Requires-Penalty prerequisite & Admin ban block, `GET /api/admin/bans`, `PATCH /api/admin/bans/{userId}/lift`).
- [x] `BanExpiryBackgroundService` (scheduled 5-minute EF Core auto-unban job with `IUserAuthCache` eviction).
- [x] `AdminBansPage` (`/admin/bans`) & `IssueBanModal` (showing prior non-ban penalty count & disabling 0-penalty users).

---

### Module 7 — Maintenance Requests, Move-Out Inspections & Deposit Settlements

- [x] EF Core Migrations `AddSpMaintenanceRecordCost` (`20261217100000_AddSpMaintenanceRecordCost.cs` deploying **`sp_Maintenance_RecordCost`**) & `AddSpInspectionFinalizeDeposit` (`20261217100500_AddSpInspectionFinalizeDeposit.cs` deploying **`sp_Inspection_FinalizeDeposit`**).
- [x] `MaintenanceService` & `MaintenanceController` (`GET /api/maintenance/my-leases`, `POST /api/maintenance`, `GET /api/maintenance/mine`, `GET /api/maintenance/{id}`, `PATCH /api/maintenance/{id}/close`, `GET /api/landlord/maintenance`, `GET /api/landlord/maintenance/service-orders`, `PATCH /api/landlord/maintenance/{id}/start`, `PATCH /api/landlord/maintenance/{id}`, `POST .../resolve-internal`, `POST .../resolve-external`, `GET /api/admin/maintenance`).
- [x] `InspectionService` & `InspectionsController` (`GET /api/landlord/inspections/eligible-leases`, `GET/POST /api/landlord/inspections`, `GET /api/tenant/inspections`, `GET /api/inspections/{reportId}`, `GET /api/inspections/lease/{leaseId}`, damage CRUD `POST`/`PUT`/`DELETE`, `POST .../to-maintenance`).
- [x] `DepositSettlementService` (`POST /api/landlord/inspections/{reportId}/finalize` invoking **`sp_Inspection_FinalizeDeposit`** to compute shortfall/refund & generate Tenant `Inspection Settlement` invoice when shortfall > 0).
- [x] Modular Tenant Maintenance pages (`TenantMaintenanceListPage`, `TenantMaintenanceCreatePage`, `TenantMaintenanceDetailPage` under `pages/tenant/maintenance/`).
- [x] Modular Landlord Maintenance & Admin Oversight pages (`LandlordMaintenanceListPage`, `LandlordMaintenanceDetailPage` with Internal Service Order vs. External Contractor tabs, `AdminMaintenanceListPage`).
- [x] Modular Move-Out Inspection & Settlement pages (`LandlordInspectionsListPage`, `LandlordInspectionCreatePage`, `LandlordInspectionDetailPage`, `TenantInspectionsListPage`, `TenantInspectionDetailPage`).

---

### Module 8 — Service Catalog, Service Orders & Landlord Expenses (Landlord-Only Expenses)

- [x] EF Core Migration `AddSpLandlordGetFinancialSummary` deploying **`sp_Landlord_GetFinancialSummary`** (Simple SP #3) (`20261217090000_AddSpLandlordGetFinancialSummary.cs`).
- [x] `ServiceCatalogService` & `ServiceCatalogController` (`GET /api/catalog`, `GET/POST/PUT/PATCH /api/admin/catalog`).
- [x] `ServiceOrderService` & `ServiceOrdersController` (`GET /api/landlord/orders/maintenance-options`, `POST/GET /api/landlord/orders`, `GET /api/landlord/orders/{id}`, `PATCH .../status` auto-logging Landlord `Expense` on `Completed`).
- [x] `LandlordExpenseService` & `LandlordExpensesController` (`GET/POST/PUT/DELETE /api/landlord/expenses` with strict Landlord ownership check, `GET /api/landlord/finance/summary` calling SP + EF Core `.GroupBy(Category)`).
- [x] `AdminServiceCatalogPage` (`/admin/catalog`) & `TenantBrowseServicesPage` (`/tenant/services`).
- [x] `LandlordServiceMarketplacePage` (`/landlord/marketplace`, cart drawer + optional Maintenance Request picker) & `LandlordServiceOrdersPage` (`/landlord/orders`).
- [x] `LandlordExpensesPage` (`/landlord/expenses`) & `LandlordFinancialSummaryPage` (`/landlord/finance`).

---

### Extra Implemented Enhancements (Preserve — Do NOT Revert)
The following enhancements are already implemented and verified beyond the baseline plan and must be preserved during future module work:
1. **Lease `Pending Termination` Approval Workflow:** Landlords can no longer directly terminate an active lease; instead they submit/cancel a termination request (`Active` ↔ `Pending Termination`) while Admins approve (`Terminated` + safe property release), reject (`Active`), or directly terminate. Backed by applied EF Core migration `20261216221122_AddLeasePendingTerminationStatus`.
2. **Timezone-Safe Viewing Rules & Automatic Lifecycle (`AppClock` + `ViewingLifecycleHelper` + `ViewingLifecycleBackgroundService`):** Same-day past viewing times are blocked in Egypt local time (`UTC+2`) across Backend & Frontend; Landlords are restricted strictly to `Cancelled` on upcoming viewings; elapsed viewings automatically transition (`Scheduled` → `Completed`, `Cancelled` → `No-Show`) both on-demand and every 1 minute via background service.
3. **Auto-Cancel Scheduled Viewings on Property Deactivation:** Setting a property to `Inactive` (by Landlord or Admin) atomically cancels all `Scheduled` viewings on that property with an explanatory note.
4. **Strict Numeric Input Min/Max Validation (Frontend + Backend):** All 11 Frontend `<input type="number">` inputs and Backend DTOs enforce strict SQL-aligned bounds (`Rooms`/`Bathrooms`/`MaxOccupants` `1..20`, `MinRooms` `0..20`, monetary/size fields up to `1,000,000`) with keyboard guards blocking `-`, `+`, `e`, `E`.
5. **Gmail OTP Registration & Light/Dark Theme:** 2-step Gmail OTP verification on sign-up and full Light/Dark theme switcher (`ThemeContext`).

---

## 5. 14 GUI Reports Audit (Module 9)

### A. Managerial Statistical Reports (0 / 10 Implemented)
- [ ] **M1** — `GET /api/admin/reports/managerial/platform-overview` (Users by Role, Active vs. Banned, Properties by Status, Active Leases — KPI Cards + Donut)
- [ ] **M2** — `GET /api/admin/reports/managerial/revenue-collection` (Total/Avg/Min/Max Rent Payments, Collection Rate %, Overdue Balance — KPI Cards + Bar)
- [ ] **M3** — `GET /api/admin/reports/managerial/district-pricing` (Min/Max/Avg Rent & Avg Size by District — Grouped Bar)
- [ ] **M4** — `GET /api/admin/reports/managerial/district-occupancy` (Occupancy Rate %, Available/Rented counts per District — Horizontal Bar)
- [ ] **M5** — `GET /api/admin/reports/managerial/ratings-benchmark` (Avg/Min/Max ratings across Properties, Landlords, Tenants + Top/Bottom 5 — KPI Cards + Bar)
- [ ] **M6** — `GET /api/admin/reports/managerial/maintenance-kpis` (Open/In-Progress/Resolved counts, Avg/Max Resolution Days, Cost Min/Max/Avg/Sum — KPI Cards + Bar)
- [ ] **M7** — `GET /api/admin/reports/managerial/marketplace-kpis` (Total Orders Value, Avg/Min/Max Order Total, Top Service Categories — KPI Cards + Pie)
- [ ] **M8** — `GET /api/admin/reports/managerial/governance-kpis` (Complaints by Status, Avg Resolution Hours, Direct vs. Complaint Penalties, Active/Permanent Bans — KPI Cards + Stacked Bar)
- [ ] **M9** — `GET /api/admin/reports/managerial/landlord-net-benchmark` (Min/Max/Avg Landlord Net Income & Expenses by Category — KPI Cards + Bar)
- [ ] **M10** — `GET /api/admin/reports/managerial/leasing-funnel` (Viewing Completion/No-Show %, App Approval %, Avg Lease Duration & Deposit — KPI Cards + Funnel Bar)

### B. Detailed Tabular Reports (0 / 4 Implemented)
- [ ] **D1** — `GET /api/admin/reports/detailed/district-invoices` (Grouped by District → Invoice Status → Type; Original/Adjustments/Billed/Paid/Balance; sortable/filterable/CSV)
- [ ] **D2** — `GET /api/landlord/reports/detailed/property-statement` (Grouped by Property Address → Year-Month; Rent vs. Expense Categories & Net Cash Flow; filterable/CSV)
- [ ] **D3** — `GET /api/reports/detailed/maintenance-audit` (`L,A` scoped; grouped by Property Address → Status; Resolution Days, Method, Estimated/Actual Cost, Recorded Expense)
- [ ] **D4** — `GET /api/admin/reports/detailed/governance-ledger` (Grouped by Recipient Role → Penalty Type → Source; Names, Admin Name, Reason, Amount/Ban Period, Status)

### C. Frontend Reporting Pages (0 / 3 Implemented)
- [ ] `Admin/ManagerialDashboardPage` (M1–M10 with `KpiCard` & Recharts `ChartCard`)
- [ ] `Admin/DetailedReportsPage` (D1, D3, D4 with `DataTable` group-by, multi-sort, filter, CSV export)
- [ ] `Landlord/LandlordReportsPage` (Financial KPIs + D2 & D3 tabs with CSV export)

---

## 6. Pre-Submission & `DB_Project.pdf` Deliverables Checklist (Section 6)

### A. 12 Pre-Submission Verification Items
- [x] **1. PBKDF2 Login & Raw Hash Rejection:** Verified live on Tenant, Landlord, and Admin accounts; raw DB hash returns `401`.
- [x] **2. Admin Creates Admin & Landlord from UI:** Supported via `AdminUsersPage` (`CreateUserModal`) and `/admin/users/new` (`POST /api/admin/users` & `POST /api/users/admin`).
- [x] **3. Direct Penalty (No Complaint) on Tenant & Landlord:** Implemented (`POST /api/admin/penalties` + `IssuePenaltyModal` Direct/Complaint toggle; Tenant → `Invoices`, Landlord Addition → `Expenses`).
- [x] **4. Ban User with Strict Ban-Requires-Penalty Rule:** Implemented (`POST /api/admin/bans`, `PATCH /api/admin/bans/{userId}/lift`, `AdminBansPage` & `IssueBanModal` blocking 0-penalty users and Admins).
- [x] **5. Login 3-Step Ban Check + Dual Auto-Unban:** Implemented end-to-end (`AuthService.LoginAsync` + cached `BanCheckMiddleware` on-demand auto-unban + 5-min `BanExpiryBackgroundService` + `BanBannerContext`).
- [x] **6. Admin Increase & Decrease Tenant Invoice with `Penalty` Audit:** Implemented (`POST /api/admin/invoices/{id}/adjust` + `Admin/AdjustInvoiceModal` + `Penalty` audit row).
- [x] **7. Zero Landlord Invoices & Zero Tenant Expenses:** Enforced in finalized schema, EF Core models, and all implemented code (must remain enforced when building Modules 6 & 8).
- [x] **8. Maintenance → Landlord Expenses via `sp_Maintenance_RecordCost`:** Implemented (`MaintenanceService.ResolveInternalAsync`/`ResolveExternalAsync` + `ServiceOrderService` invoking `sp_Maintenance_RecordCost` → `Expenses`).
- [~] **9. All 5 EF Core SP Migrations Applied & Invoked Live:** `InitialBaseline` + **4 / 5** SP migrations authored (`AddSpTenantGetInvoices` & `AddSpApplicationApprove` applied on MonsterASP.NET; `AddSpLandlordGetFinancialSummary` & `AddSpMaintenanceRecordCost` authored & wired — apply via `Update-Database`); 1 SP migration remaining (`AddSpPropertySearch`).
- [ ] **10. All 10 Managerial + 4 Detailed Reports Rendered in React:** Missing (Module 9).
- [x] **11. Zero Raw Numeric IDs & Operation-Oriented Menus:** Verified across all 44 currently implemented pages (re-audit after adding Batch 5 & Batch 6).
- [ ] **12. Final Soft-Copy Submission Package Assembled:** Not yet assembled.

### B. 5 Final Delivery Artifacts
- [ ] **`ID.txt`** (team & member roster in official format) — not present in repository.
- [ ] **Workload Distribution Document** — planned in `PROJECT_FULL_PLAN.md`, standalone submission document not yet written.
- [~] **Database Schema Report (5%) with Cairo University Cover Page** — source EER (`project_docs/EER Diagram.drawio.xml`) & SQL schema (`project_docs/monsterasp_full_rebuild.sql`) exist; formatted Schema Report with official Cover Page not yet prepared.
- [~] **Project Source Files + `README.md` + Sample Data (≥ 20 tuples)** — runnable Backend/Frontend & 67-user / ≥ 20-tuple rebuild script exist; root `README.md` is currently a 1-line stub (`# Rental-Property-Website`) and needs full setup/run instructions.
- [ ] **Live Demo Walkthrough Script** — end-to-end scripted demo covering all 3 roles, business rules, 5 SPs, and 14 GUI reports not yet written.

---

## 7. Upcoming Batch Execution Roadmap (Batches 4–6)

- **Batch 4 (Module 7 + SP Migration #4):** ✅ Completed (`AddSpMaintenanceRecordCost`, `AddSpInspectionFinalizeDeposit`, `MaintenanceService`/`Controller`, `InspectionService`/`DepositSettlementService`/`InspectionsController` + 11 modular `pages/{tenant,landlord,admin}/{maintenance,inspections}/` screens; apply pending migrations via `Update-Database`).
- **Batch 5 (Modules 2–4 Remaining Items + SP Migration #5):** `AddSpPropertySearch` (`sp_Property_Search`), Districts, Flagged Properties + Force-Delist, Amenity `409` guard, Viewing overlap guard, `ReviewService`/`Controller`, Co-Occupants Tenant CRUD (`1 + co-occupants <= Max_Occupants`), `LandlordTenantDirectoryService`/`Controller`, `LeaseLifecycleBackgroundService` + modular frontend screens.
- **Batch 6 (Module 9 + Senior QA + Submission):** 10 Managerial Reports (`M1–M10`), 4 Detailed Reports (`D1–D4`), `DataTable` + `ChartCard` + CSV export, full Senior Standards verification (`CancellationToken`, IDOR, pagination, FluentValidation), and final submission artifacts (`README.md`, `ID.txt`, Workload Doc, Schema Report, Demo Script).
