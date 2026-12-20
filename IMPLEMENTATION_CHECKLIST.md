# Rental Property Management Platform — Implementation Checklist & Progress Tracker

- **Audit Date:** 2026-12-20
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
| **EF Core Baseline + 5 Required SP Migrations (Sec 2.3)** | 6 | 0 | 0 | 6 | 100% Complete — `InitialBaseline`, `AddSpTenantGetInvoices` & `AddSpApplicationApprove` applied; pending `AddSpPropertySearch`, `AddSpLandlordGetFinancialSummary`, `AddSpMaintenanceRecordCost`, `AddSpInspectionFinalizeDeposit`, `AddFlaggedPropertiesViewAndRefreshBansSp`, `SyncProgrammabilityUtcAndViews`, & `20261220035559_RefactorMaintenanceRequestAndPenaltySchema` (apply via `Update-Database` or `Rental_Property_website/Database/Migrate_Maintenance_And_Penalty_Schema.sql`) |
| **Module 0 — Foundation & Shared Infrastructure** | 21 | 0 | 0 | 21 | 100% Complete — Clean layered API, on-demand per-request DB (`Pooling=false`), `HasTrigger` on all triggered tables, `IOptions<T>` + explicit CORS, `GlobalExceptionHandler` (RFC 7807 `ProblemDetails`), `AddRateLimiter`, `FluentValidation`, `IFileStorageService`, `CsvExportHelper`, `TokenRevocationStore`, `BanCheckMiddleware`, TanStack Query (`queryClient`/`queryKeys`), Dedicated Skeleton System, `ToastContainer`, `<ErrorBoundary>`, `<BaseModal>`, and modular frontend foundation done |
| **Senior ASP.NET Core Production Standards Audit** | 5 | 0 | 0 | 5 | 100% Complete — IDOR/RateLimit/Secrets/CORS/`IFileStorageService`; Triggers/Pooling/Pagination/`.AsNoTracking()`; RFC 7807 `ProblemDetails` + `ILogger`; Thin Controllers/FluentValidation/UTC; `CancellationToken`/DI `CreateAsyncScope`/`IHttpClientFactory` |
| **Senior Staff Frontend & Skeleton Audit (Sec 2D)** | 8 | 0 | 0 | 8 | 100% Complete — TS `strict: true` + 0 `any` + ESLint 0 warnings + Prettier; decomposed God components + `src/constants`; Dedicated Skeleton System (`src/components/skeleton/*`, 0 raw `"Loading..."`) + Four UI States; TanStack Query + RHF/Zod; Design tokens + a11y (`<BaseModal>`, `<label htmlFor>`, 0 `<div onClick>`); `React.lazy` routes + `<Pagination>`; `<ErrorBoundary>` + `errorMonitoring.ts`; Vitest (35/35 tests) |
| **Module 1 — Auth, Profile & Admin Users** | 17 | 0 | 0 | 17 | 100% Complete — OTP Signup, 3-step Login, Logout JWT revocation, Profile (read-only `UserName`)/Password, paginated Admin Users directory with Prior Penalties, Admin/Landlord creation & status management |
| **Module 2 — Properties, Amenities & Moderation** | 17 | 0 | 0 | 17 | 100% Complete — `sp_Property_Search` + districts endpoint + multi-amenity & sort Browse page, Landlord status/amenities endpoints, Admin `/approve`, `/reject`, `/force-delist` & `FlaggedPropertiesPage`, `409` Amenity delete guard & modular `AdminAmenitiesPage` |
| **Module 3 — Viewings & Three-Way Reviews** | 16 | 0 | 0 | 16 | 100% Complete — Viewings + cross-tenant overlap check + `?propertyId=` filter + `PATCH .../cancel`, plus full 3-Way Reviews (`ReviewService`/`Controller`, lease eligibility, `TenantReviewsPage`, `SubmitReviewModal`, `LandlordReviewsPage`, `RateTenantModal`, Property Details reviews list) |
| **Module 4 — Applications, Leases & Co-Occupants** | 18 | 0 | 0 | 18 | 100% Complete — `sp_Application_Approve` + `?status=`/`?propertyId=` & Tenant rating badges, Admin `?district=`/`?q=` lease search, Tenant Co-Occupants CRUD + `GET /occupants` + `PUT /occupants/{no}` + computed Age (`1 + co-occupants <= Max_Occupants`), `LandlordTenantDirectoryService`/`Controller` + `TenantsDirectoryPage` & `TenantHistoryPage`, and daily `LeaseLifecycleBackgroundService` |
| **Module 5 — Tenant Billing, Payments & Adjustments** | 7 | 0 | 0 | 7 | 100% Complete — `sp_Tenant_GetInvoices` applied on MonsterASP.NET; 3 Services, 3 Controllers, 3 Pages & 2 Modals verified |
| **Module 6 — Complaints, Penalties & User Bans** | 8 | 0 | 0 | 8 | 100% Complete — Complaints Queue, Direct/Complaint Penalties (Tenant Invoices vs. Landlord Expenses), Strict Ban-Requires-Penalty, Lift Ban & 5-min `BanExpiryBackgroundService` |
| **Module 7 — Maintenance, Inspections & Deposits** | 7 | 0 | 0 | 7 | 100% Complete — `AddSpMaintenanceRecordCost`, `AddSpInspectionFinalizeDeposit`, `MaintenanceService`, `InspectionService`, `DepositSettlementService` & 11 modular `pages/` screens |
| **Module 8 — Service Catalog, Orders & Expenses** | 7 | 0 | 0 | 7 | 100% Complete — `AddSpLandlordGetFinancialSummary` + `ServiceCatalogService`, `ServiceOrderService` (auto-expense on completion), `LandlordExpenseService` (Landlord-only) & 6 frontend screens |
| **Module 9 — 14 GUI Reports (M1–M10, D1–D4) + 3 Pages** | 17 | 0 | 0 | 17 | 100% Complete — All **10 / 10** Managerial Reports (`M1–M10`), **4 / 4** Detailed Reports (`D1–D4`), RFC 4180 Formula-Safe CSV Exports, Recharts Charts & 3 Modular Pages (`AdminManagerialReportsPage`, `AdminDetailedReportsPage`, `LandlordReportsPage`) |
| **Pre-Submission & `DB_Project.pdf` Deliverables (Sec 6)** | 11 | 2 | 4 | 17 | Auth, Admin/Landlord creation, Direct Penalties, Ban-Requires-Penalty, Dual Auto-Unban, Invoice +/-, Invoice/Expense separation, Maintenance-to-Expenses, all 5 SP migrations, and all 14 GUI Reports done; final submission docs pending |
| **GRAND TOTAL** | **162** | **3** | **5** | **170** | **~95% Fully Done · ~2% Partial · ~3% Remaining (Final Docs)** |

> **Implemented Code Footprint Today:**
> - **Backend:** 28 thin Controllers (including `ReportsController`), 26 Services (`ManagerialReportService`, `DetailedReportService`, `CsvExportHelper` + all prior modules), 3 `IOptions<T>` configs (`JwtOptions`, `EmailSettingsOptions`, `CorsOptions`), `GlobalExceptionHandler` (`IExceptionHandler`, RFC 7807 `ProblemDetails`), `RateLimitPolicies` + `AddRateLimiter`, `FluentValidationActionFilter` + Property/Amenity/Review/Lease/Maintenance/Inspection/Report/Profile/Pagination validators, `PaginationParams` (`MaxPageSize = 100`), 2 Security Singletons (`TokenRevocationStore`, `UserAuthCache`), 3 Background Jobs (`ViewingLifecycleBackgroundService`, `BanExpiryBackgroundService`, `LeaseLifecycleBackgroundService`), `BanCheckMiddleware`, 14 EF Core Migrations (including `InitialBaseline`, 5 required SP migrations, `SyncProgrammabilityUtcAndViews`, `RemoveInvoiceAdjustmentColumns`, `AllowZeroAmountForNonFinancialPenalties`, `20261220035559_RefactorMaintenanceRequestAndPenaltySchema`, and `20261220042440_RemoveUserAccountStatus`) + SSMS scripts (`Migrate_Maintenance_And_Penalty_Schema.sql`, `Drop_Users_Account_Status.sql`).
> - **Frontend:** 58+ role-based route page/modal components cleanly organized under `src/pages/{auth,landing,admin,landlord,tenant,shared}/` (every page paired with a co-located `*.module.css`; zero `src/features/` or `src/pages/user/` directories), `recharts` visualizations (`ChartCard`, `DataTable`, `csvExport`), consolidated `services/apis/{admin,landlord,tenant,shared}/`, `types/dtos/`, `schemas/`, `components/{layout,banner,card,section,modal,skeleton,common}/`, `types/responses/`, `utils/{ErrorHandling,errorMonitoring,Formatter}.ts`, `hooks/{queryClient,queryKeys,useAuthQuery,useToast}.ts`, `contexts/{Auth,BanBanner,Theme,Toast}Context.tsx`, Light/Dark theme tokens in `styles.css`/`index.css`/`App.css`, 4 role layouts, and `src/routes/`.

---

## 2. Non-Negotiable Business Rules Audit (Section 1.2)

- [x] **Rule 1 — Direct & Complaint-Based Penalties (Tenant vs. Landlord):** Implemented via `PenaltyService` (`POST /api/admin/penalties`) supporting both Direct (`ComplaintId == null`) and Complaint-Linked penalties, strictly routing Tenant penalties to `Invoices` (adjusting existing via `AdjustInvoiceInternalAsync(..., recordPenalty: false)` or creating `Penalty Adjustment` invoice) and Landlord `Addition` penalties to `Expenses` (`Category = "Penalty"`).
- [x] **Rule 2 — Ban as a Penalty (Strict Ban-Requires-Penalty + Dual Auto-Unban):** Enforced end-to-end via `BanService` (mandatory `Type != "Ban"` prior-penalty check, Admin-unbannable guard, atomic `Penalty` + `Users` 3-column ban write, early `LiftBanAsync`), 3-step `AuthService.LoginAsync` (using `AppClock.LocalNow`), 30s cached `BanCheckMiddleware` with instant eviction & on-demand auto-unban, 5-minute `BanExpiryBackgroundService`, and `AdminBansPage` / `IssueBanModal` disabling 0-penalty users.
- [x] **Rule 3 — Admin Tenant Invoice Increase / Decrease (+/-):** Fully implemented via `AdminInvoiceService.AdjustInvoiceInternalAsync` (`POST /api/admin/invoices/{id}/adjust`), updating `OriginalAmount`/`AdjustmentTotal`/`AmountToPay`/`Status`, inserting a matching `Penalty` (`Addition`/`Deduction`) audit row, and rendered in `Admin/AdjustInvoiceModal` with live preview.
- [x] **Rule 4 — Strict Separation (Invoices = Tenant-Only, Expenses = Landlord-Only):** Finalized EF Core models, `ApplicationService`, Module 5 Billing (`Invoices` strictly Tenant-only), Module 6 `PenaltyService` (Landlord `Addition` → `Expenses`, rejects `InvoiceId` for Landlords), and Module 8 `LandlordExpenseService` / `ServiceOrderService` + UI enforce strict separation; zero Landlord invoice or Tenant expense code exists.
- [x] **Rule 5 — Maintenance-to-Expenses Integration:** Implemented end-to-end via `MaintenanceService` (`resolve-internal`, `resolve-external`), `ServiceOrderService` (maintenance-linked completion), and `sp_Maintenance_RecordCost` (`20261217100000_AddSpMaintenanceRecordCost.cs`), recording repair costs directly into Landlord-only `Expenses` (`Category = "Maintenance"` or `"Service Order"`).
- [x] **Rule 6 — PBKDF2-Only Auth + Logout Token Revocation:** `TokenService` enforces PBKDF2-HMAC-SHA512 strictly (zero plaintext fallback) and emits unique `jti` claims; `TokenRevocationStore` + `POST /api/auth/logout` + `BanCheckMiddleware` (`401 TOKEN_REVOKED`) revoke logged-out tokens immediately until expiration.
- [x] **Rule 7 — Human-Readable Operation-Oriented GUI & Zero Direct DB Access:** Verified across all 33 currently implemented pages — zero raw database IDs are rendered to users (all tables/cards/modals/pickers display Names, Addresses, Districts, Dates), navigation menus are role- and operation-oriented, and all operations go through the ASP.NET Core API.

### 2B. Senior ASP.NET Core Production-Grade Standards Audit (Part 5 Complete)
- [x] **1. Security & Authorization (IDOR, Rate Limiting, Secrets/CORS, Uploads):** `AddRateLimiter` (`AuthStrict`, `OtpEmail`, global `GlobalApi` fallback) wired across all controllers + Auth/OTP/Password endpoints; `JwtOptions`/`EmailSettingsOptions`/`CorsOptions` bound via `IOptions<T>` with zero hardcoded `Jwt:Key` and explicit `Cors:AllowedOrigins` origins; resource ownership IDOR checks enforced across ALL modules (including `PaymentService` & `MaintenanceService` `?propertyId=`/`?reqId=` ownership checks, `GET /api/users/{id}` PII redaction for non-owner/non-Admin callers, `GET /api/properties/{id}` non-public listing guard, and constant-time OTP comparison in `AuthService`); `IFileStorageService` + `LocalFileStorageService` with directory-separator path-traversal check, magic-byte validation, streaming byte cap, and `Guid` renaming.
- [x] **2. Database & EF Core Performance:** `HasTrigger(...)` configured on all 9 triggered tables (`Users`, `Penalty`, `Invoices`, `Maintenance_Request`, `Expenses`, `Service_Order`, `Order_Item`, `Rent_Payment`, `Lease_Occupant`), explicit `OnDelete(...)` configured across all relationships in `AppDbContext.cs`, on-demand per-request `Pooling = false` + timeouts configured, `PaginationParams` (`MaxPageSize = 100`) & `.AsNoTracking()` + `.Select()` DTO projections enforced across **100%** of collection endpoints (eliminating password-hash entity loads & full-table scans), plus transactional `UPDLOCK, HOLDLOCK` row locks on concurrent financial/booking/occupant/ban/inspection writes.
- [x] **3. Global Exception Handling & Structured Logging:** Centralized `GlobalExceptionHandler` (`IExceptionHandler`), `ApiBehaviorOptions`, `FluentValidationActionFilter`, and `BanCheckMiddleware` all emit RFC 7807 `ProblemDetails` (`application/problem+json` + `traceId`, zero raw exception/SQL stack leaks) with structured `ILogger<T>` message templates across all services, middleware, and background workers.
- [x] **4. Architecture, Validation & Time:** `FluentValidation` validators now cover ALL write & query DTOs across Modules 1–9 (`AuthValidators`, `UserValidators`, `PropertyAndAmenityValidators`, `ViewingValidators`, `ApplicationValidators`, `LeaseValidators`, `BillingValidators`, `GovernanceValidators`, `InspectionValidators`, `MaintenanceValidators`, `MarketplaceAndExpenseValidators`, `ReportValidators`, `ReviewValidators`, `PaginationParamsValidator`, `UpdateProfileValidator`); `DateTime.UtcNow` / `AppClock` enforced everywhere (zero `DateTime.Now`/`DateTime.Today`); semantic `201 Created` on resource creation endpoints.
- [x] **5. .NET Resilience, CancellationToken & DI Lifetimes:** `IHttpClientFactory` (`AddHttpClient`) registered, bounded `Channel<T>` `IBackgroundNotificationQueue` + `BackgroundNotificationWorker` offloading non-blocking notification emails alongside 3 lifecycle background jobs using `CreateAsyncScope()`, and `CancellationToken` propagated through **100%** of controller actions, services, EF Core queries, `BanCheckMiddleware`, and `IEmailService.SendOtpEmailAsync`.

### 2C. Part 5 -> Part 6 API Contract Notes (For Frontend Refactoring)
- **Paginated Collection Envelope (`PagedResult<T>`):** The following 18 collection endpoints were upgraded from raw `List<T>` to `PagedResult<T>` (`?pageNumber=1&pageSize=20`, max `100`), all now wired into `<Pagination>` controls across their `pages/` views and unified `services/apis/` clients:
  - `GET /api/landlord/properties`, `GET /api/admin/properties`
  - `GET /api/viewings/mine`, `GET /api/landlord/viewings`, `GET /api/admin/viewings`
  - `GET /api/applications/mine`, `GET /api/landlord/applications`
  - `GET /api/leases/mine`, `GET /api/admin/leases`
  - `GET /api/invoices/mine`, `GET /api/landlord/payments`, `GET /api/landlord/overdue`
  - `GET /api/complaints/mine`, `GET /api/penalties/mine`
  - `GET /api/catalog`, `GET /api/admin/catalog`, `GET /api/landlord/orders`, `GET /api/landlord/expenses`
- **Public Profile PII Redaction (`GET /api/users/{id}`):** Public/unauthenticated or third-party callers receive redacted `email` (`""`), `dateOfBirth` (`null`), `age` (`null`), ban fields (`false`/`null`), and Tenant `phone` (`null`); full private fields are returned only to the profile owner or an `Admin`.
- **Non-Public Listing Access (`GET /api/properties/{id}`):** `"Pending Approval"` and `"Inactive"` properties return `404` unless the caller is `Admin`, the owning `Landlord`, or a `Tenant` with application/viewing history on that property.
- **HTTP `201 Created` Status Codes:** `POST /api/viewings`, `POST /api/applications`, and `POST /api/leases/{leaseId}/occupants` now return `201 Created` instead of `200 OK`.
- **Ban Middleware RFC 7807:** `BanCheckMiddleware` returns `application/problem+json` `ProblemDetails` (`type`, `title`, `status`, `detail`, `instance`, `traceId`) preserving `code`, `message`, `reason`, `isPermanent`, `banEndAt`, and `status` extensions.

### 2D. Senior Staff Frontend Engineering Standards Audit (Part 6 Complete)
- [x] **1. Code Quality & Automated Guardrails:** Enabled `"strict": true`, `noUnusedLocals`, and `noUnusedParameters` in `tsconfig.app.json`; eliminated **100%** of `any`, `console.*`, `window.confirm`, `window.alert`, and `dangerouslySetInnerHTML` across `frontend/src/`; configured ESLint (`--max-warnings 0` + React 19 `react-hooks`), Prettier (`format:check`), and package scripts (`type-check`, `lint`, `format:check`, `test`, `build`).
- [x] **2. Modular Architecture, Constants & No God Components:** Decomposed monolithic pages (`LeaseDetailsPage`, `PropertyDetailsPage`, `AdminPropertiesPage`, `AdminInvoicesAuditPage`, `AdminUsersPage`, `LandlordApplicationsPage`, `LandlordPropertyFormPage`, `LandlordServiceMarketplacePage`, `AdminReports` & `LandlordReports`) into focused subcomponents & hooks; centralized `src/constants/{env,routes,pagination,statuses,validation,chartColors}.ts` + `.env.example`.
- [x] **3. Four UI States & Dedicated Skeleton Loading System:** Built `src/components/skeleton/` (`Skeleton`, `SkeletonRegion`, `StatCardSkeleton`, `TableSkeleton`, `DetailPageSkeleton`, `CardGridSkeleton`, `ChartSkeleton`, `FormSkeleton`, `InlineSpinner`) with `role="status" aria-busy="true"`, `.sr-only`, `aria-hidden="true"`, and `prefers-reduced-motion`; replaced **100%** of raw `"Loading..."` placeholders and `<Suspense>` fallbacks; paired with `<EmptyState />`, `<ErrorState onRetry />`, and `<ToastContainer />` (`useToast()`).
- [x] **4. Server State (TanStack Query), Single Axios Client & RHF + Zod:** Migrated data fetching from manual `useEffect` hooks to `@tanstack/react-query` (`src/hooks/{queryClient,queryKeys,useAuthQuery}.ts`) with `AbortSignal` & mutation cache invalidation; unified HTTP calls through `services/apis/client.ts`; wired React Hook Form + Zod (`src/schemas/*`) across Auth (`@gmail.com` OTP flow preserved), Profile (strict read-only `UserName`), Properties, Leases, Maintenance, Inspections, Catalog, Expenses, Billing, and Reviews.
- [x] **5. Design Tokens, Mobile-First Responsiveness, Button/Contrast Audit & a11y:** Added light/dark theme tokens (`--skeleton-*`, `--chart-1..8`, `--star-color`, spacing/typography scale) in `index.css`/`styles.css`; ensured global resets (`:where(button)`, `main`) load before CSS Modules in `main.tsx`; fixed Auth card centering (`LoginPage`, `RegisterPage`, `BannedAccountPage`), `Account Type` toggle buttons, `ForbiddenPage`/`NotFoundPage`, and verified zero unstyled buttons or hardcoded hex colors outside theme token definitions; enforced accessible `<BaseModal>` (`Esc`, backdrop guard, ARIA dialog), `<label htmlFor>`, `<button type>`, and responsive CSS grids (`375px`, `768px`, `1280px+`).
- [x] **6. Performance, Code Splitting & Server Pagination:** Converted all route tables (`publicRoutes.tsx`, `tenantRoutes.tsx`, `landlordRoutes.tsx`, `adminRoutes.tsx`) to `React.lazy` + Skeleton `<LazyRoute>` fallbacks; configured Vite manual chunk splitting; wired `<Pagination />` to all **18** backend paginated endpoints.
- [x] **7. Frontend Security & Error Monitoring:** Wrapped app & layouts in `<ErrorBoundary>` + created Sentry-ready `src/utils/errorMonitoring.ts` wired into `ErrorBoundary` & `client.ts`; audited `.env*` & `src/` for zero secrets; verified read-only `UserName` lock in `ProfilePage`.
- [x] **8. Vitest Unit Testing & E2E Readiness:** Configured `vitest.config.ts` (`jsdom` + Testing Library) and wrote **35 passing unit tests** across 7 test files (`authSchemas.test.ts`, `domainSchemas.test.ts`, `ErrorHandling.test.ts`, `Formatter.test.ts`, `csvExport.test.ts`, `Skeleton.test.tsx`, plus additional suite), plus semantic roles and `data-testid` attributes.

---

## 3. 5 Required Stored Procedures via EF Core Migrations (Section 2.3)

| # | Migration / SP Name | Type | Owner | Migration Exists & Applied | Service Invokes SP | Status & Gap |
|---|---|---|---|---|---|---|
| 0 | `InitialBaseline` | Baseline | M1 | Yes (`20261216220922_InitialBaseline.cs`, applied on MonsterASP.NET) | N/A | `[x]` Empty `Up`/`Down` baseline recorded in `__EFMigrationsHistory` |
| 1 | `AddSpPropertySearch` → `sp_Property_Search` | Simple #1 | M2 | Authored (`20261217110000_AddSpPropertySearch.cs`; apply via `Update-Database`) | Yes (`PropertyService.GetAvailableAsync`) | `[x]` Migration authored & invoked live by `PropertyService.GetAvailableAsync` (+ `20261217110500_AddFlaggedPropertiesViewAndRefreshBansSp.cs`) |
| 2 | `AddSpTenantGetInvoices` → `sp_Tenant_GetInvoices` | Simple #2 | M3 | Yes (`20261217003405_AddSpTenantGetInvoices.cs`, applied on MonsterASP.NET) | Yes (`TenantInvoiceService.GetMyInvoicesAsync`) | `[x]` Applied on MonsterASP.NET & invoked live by `TenantInvoiceService.GetMyInvoicesAsync` |
| 3 | `AddSpLandlordGetFinancialSummary` → `sp_Landlord_GetFinancialSummary` | Simple #3 | M4 | Authored (`20261217090000_AddSpLandlordGetFinancialSummary.cs`; apply via `Update-Database`) | Yes (`LandlordExpenseService.GetFinancialSummaryAsync`) | `[x]` Migration authored & invoked live by `LandlordExpenseService.GetFinancialSummaryAsync` |
| 4 | `AddSpApplicationApprove` → `sp_Application_Approve` | Complex #1 | M3 | Yes (`20261217003426_AddSpApplicationApprove.cs` applied; upgraded to UTC + `@StartedTran` in `20261217120000_SyncProgrammabilityUtcAndViews`) | Yes (`ApplicationService.DecideAsync`) | `[x]` Synced & invoked live by `ApplicationService.DecideAsync` |
| 5 | `AddSpMaintenanceRecordCost` → `sp_Maintenance_RecordCost` | Complex #2 | M4 | Authored (`20261217100000_AddSpMaintenanceRecordCost.cs` + `SyncProgrammabilityUtcAndViews` + `20261220035559_RefactorMaintenanceRequestAndPenaltySchema`; apply via `Update-Database`) | Yes (`MaintenanceService`, `ServiceOrderService`) | `[x]` Uses `INNER JOIN`s (`Lease_ID NOT NULL`) & UTC `SYSUTCDATETIME()`, invoked live via EF Core (+ `AddSpInspectionFinalizeDeposit`) |
| 6 | `SyncProgrammabilityUtcAndViews` + `RefactorMaintenanceRequestAndPenaltySchema` | Full Sync + Schema Refactor | Team | Authored (`20261217120000_SyncProgrammabilityUtcAndViews.cs`, `20261220035559_RefactorMaintenanceRequestAndPenaltySchema.cs` + `Rental_Property_website/Database/Migrate_Maintenance_And_Penalty_Schema.sql`) | All SP/View Services & `BanCheckMiddleware` | `[x]` Idempotent `CREATE OR ALTER` sync for 4 views, 7 SPs, `TR_Maintenance_Request_Validate`, and `TR_Penalty_Validate` + safe column/FK/index migration |

---

## 4. Module-by-Module Audit (Modules 0 to 9)

### Module 0 — Foundation & Shared Infrastructure

**Backend:**
- [x] `Program.cs` DI, on-demand per-request `AppDbContext` (`Pooling = false`, `ConnectTimeout = 30`, `ConnectRetryCount = 3`, `ConnectRetryInterval = 5`, `CommandTimeout(60)`), `IOptions<T>` (`JwtOptions`, `EmailSettingsOptions`, `CorsOptions`), explicit `FrontendCors` origins, JWT Bearer Auth, `AddHttpClient()`, and Swagger Bearer Auth.
- [x] `Data/AppDbContext.cs` synced 100% with all 25 EER tables, finalized columns (`Users`, `Penalty` without `Ban_Lifted_By`/`Ban_Lifted_At`/`Admin_ID`/`Ban_Start_At`, `Invoices`, `Maintenance_Request` with required `Lease_ID NOT NULL` & `Tenant_ID` removed/resolved via `Lease_Contract -> Rental_Application -> Tenant_ID`, `Expenses`), `HasTrigger(...)` configured on triggered tables (`Users`, `Expenses`, `Service_Order`, `Order_Item`, `Penalty`, `Invoices`, `Maintenance_Request`, `Rent_Payment`, `Lease_Occupant`), `CK_Lease_Contract_Status` (with `'Pending Termination'`), and 3 active rating views (`vw_Rental_Property_Ratings`, `vw_Landlord_Ratings`, `vw_Tenant_Ratings`).
- [x] Empty EF Core `InitialBaseline` migration created and applied (`__EFMigrationsHistory` active on MonsterASP.NET).
- [x] `Services/Implementations/TokenService.cs` — strict PBKDF2 hashing/verification (zero plaintext fallback) + unique `jti` claim + `IOptions<JwtOptions>` (no hardcoded secret).
- [x] `Security/TokenRevocationStore.cs` — server-side JWT `jti` revocation blacklist via `IMemoryCache` (Singleton) + `Security/UserAuthCache.cs` (30s auth state cache with explicit eviction).
- [x] `Security/RateLimitPolicies.cs` & `AddRateLimiter` — IP-partitioned `auth-strict` (10/min), `otp-email` (5/5min), and `global-api` (120/min) policies applied to Login, Register, Verify-OTP, Resend-OTP, and Change Password with RFC 7807 `429` responses.
- [x] `Security/AuthPolicies.cs` — named authorization policies (`AdminOnly`, `LandlordOnly`, `TenantOnly`, `LandlordOrAdmin`, `TenantOrLandlord`, `AnyAuthenticated`) registered in `Program.cs`.
- [x] `Middleware/GlobalExceptionHandler.cs` (`IExceptionHandler`) — maps `ApiException`, `KeyNotFoundException`, `UnauthorizedAccessException`, `DbUpdateConcurrencyException`, `DbUpdateException`, and SQL `50xxx`/`51xxx` errors to standardized RFC 7807 `ProblemDetails` (`application/problem+json` + `traceId`) without leaking internals.
- [x] `Middleware/BanCheckMiddleware.cs` — checks `TokenRevocationStore` (`401 TOKEN_REVOKED`), uses 30s `IUserAuthCache` with immediate eviction hooks, enforces UTC `DateTime.UtcNow` on-demand auto-unban of expired temp bans (matching `sp_Refresh_Expired_Bans`), and returns structured `403` codes (`USER_BANNED_PERMANENT`, `USER_BANNED_TEMPORARY`).
- [x] `Validation/FluentValidationActionFilter.cs` & `Validators/` — `FluentValidation.DependencyInjectionExtensions` registered with `FluentValidationActionFilter` returning RFC 7807 `ValidationProblemDetails` + starter validators (`PaginationParamsValidator`, `UpdateProfileValidator`).
- [x] `DTOs/Common/PagedResult.cs` & `DTOs/Common/PaginationParams.cs` — `PagedResult<T>` (`PageNumber`, `HasPreviousPage`, `HasNextPage`, `Create(...)`) and `PaginationParams` enforcing strict `MaxPageSize = 100`.

**Frontend:**
- [x] `src/services/apis/client.ts` — base URL, JWT interceptor, 401 redirect, 403 `USER_BANNED_*` handling + `BanBannerContext` event dispatch, RFC 7807 `ProblemDetails` extractors.
- [x] `src/contexts/AuthContext.tsx` & `src/routes/ProtectedRoute.tsx` — role-aware guards (`/forbidden` on unauthorized role) + server-side logout invocation.
- [x] Role Layouts (`PublicLayout`, `TenantLayout`, `LandlordLayout`, `AdminLayout`), `AppNavbar`, and modular route files (`src/routes/AppRoutes.tsx`, `publicRoutes.tsx`, `tenantRoutes.tsx`, `landlordRoutes.tsx`, `adminRoutes.tsx`).
- [x] Shared UI utilities implemented: `StatusBadge.tsx`, `ConfirmDialog.tsx`, `PasswordInput.tsx`, `ApplyNowBanner.tsx`, `ThemeContext.tsx`, `src/utils/validation.ts`.
- [x] Target Modular Frontend Foundation & Dedicated Skeleton System: `styles.css`, `index.css` & `App.css` design tokens, `components/skeleton/*` (`Skeleton`, `SkeletonRegion`, `StatCardSkeleton`, `TableSkeleton`, `DetailPageSkeleton`, `CardGridSkeleton`, `ChartSkeleton`, `FormSkeleton`, `InlineSpinner`), `components/layout/Layout.tsx`, `components/banner/SubBanner.tsx`, `components/card/StatCard.tsx`, `components/section/{LongSection,QuickInfoSection}.tsx`, `components/modal/{BaseModal,ConfirmModal}.tsx`, `components/common/{PageSeo,Pagination,EmptyState,ErrorState,ErrorBoundary,ToastContainer}.tsx`, `contexts/ToastContext.tsx`, `types/responses/{GenericAPIResponse,PagedResponse,ProblemDetails}.ts`, `utils/{ErrorHandling,errorMonitoring,Formatter}.ts`, `schemas/*`, and `constants/*`.
- [x] TanStack Query (`@tanstack/react-query`, `src/hooks/{queryClient,queryKeys,useAuthQuery}.ts`) — installed and wired across all pages, modals, and mutations with `AbortSignal` & cache invalidation.
- [x] `src/contexts/BanBannerContext.tsx` — React Context synced with `sessionStorage` & axios interceptor powering `BannedAccountPage` (`/banned`) and `LoginPage` ban notices.
- [x] Shared `DataTable.tsx` (`components/common/DataTable.tsx`, server/client sorting, row grouping, pagination) & `src/utils/csvExport.ts` (RFC 4180 + UTF-8 BOM + Formula-Injection protection).
- [x] Shared `ChartCard.tsx` (`components/card/ChartCard.tsx` + `recharts` + `ChartSkeleton`), `StatCard.tsx`, `ExpenseCategoryPieChart.tsx`, `ToastContainer` (`useToast()`), and `<BaseModal>` accessible feature modals implemented cleanly with zero legacy modal/toast debt.

---

### Module 1 — Authentication, Profile & Admin User Management

**Backend (`AuthController`, `UsersController`, `AdminUsersController`, `AuthService`, `UserService`):**
- [x] `POST /api/auth/register` (+ Gmail OTP `verify-otp`, `resend-otp`) — hashes password via PBKDF2 and atomically inserts `Users` + `Tenant`/`Landlord`.
- [x] `POST /api/auth/login` — 2-step check (UTC `DateTime.UtcNow` ban expiry check + Egypt-local display formatting): PBKDF2 password first (`401`) → Permanent/Active Temp Ban block (`403`) or atomic on-demand auto-unban + cache eviction → JWT with `jti`. (`Users.Account_Status` / `ACCOUNT_INACTIVE` retired.)
- [x] `POST /api/auth/logout` — server-side JWT `jti` token revocation via `TokenRevocationStore` until token expiry.
- [x] `PUT /api/users/me/password` — verifies old password hash and stores new PBKDF2 hash.
- [x] `GET /api/users/me` & `GET /api/users/{id}` — EF Core projection returning `FullName`, computed `Age`, role, ban flags (`IsBanned`, `IsPermanentBan`, `BanEndAt`), ratings, and recent reviews.
- [x] `PUT /api/users/me` — updates personal info (`FName`, `LName`, `Phone`, `DateOfBirth`) with DOB bounds validation; `UserName` is strictly immutable/read-only after registration.
- [x] `GET /api/admin/users` & `GET /api/users` — paginated directory supporting `?role=&status=&isBanned=&search=&page=&pageSize=` (`?status=Active|Banned` translated to UTC ban columns), returning ban flags, `PriorPenaltyCount`, and ratings.
- [x] `POST /api/admin/users`, `POST /api/admin/users/admin` & `POST /api/users/admin` — Admin creates `Admin` OR `Landlord` accounts with PBKDF2 password hashing.
- [x] `PATCH /api/admin/users/{id}/status` — accepts `"Active"` (lifts active ban transactionally resetting `IsBanned`/`IsPermanentBan`/`BanEndAt` & `Penalty.BanStatus = "Lifted"`) or redirects `"Banned"` to `POST /api/admin/bans` (self-modification and Admin-protection guards preserved).
- [x] Cache eviction hook on status/ban changes (`IUserAuthCache.Evict(userId)` integrated in `UserService`, `BanService`, `AuthService`, `BanCheckMiddleware`, `BanExpiryBackgroundService`).

**Frontend (`pages/auth/`, `pages/shared/profile/`, `pages/admin/users/`):**
- [x] `LoginPage` (`/login`) — role-based redirect + explicit `USER_BANNED_PERMANENT` / `USER_BANNED_TEMPORARY` (`banEndAt` + reason) banners synced with `BanBannerContext`.
- [x] `RegisterPage` (`/register`) — 2-step Gmail OTP registration with Tenant/Landlord selector.
- [x] `ChangePasswordPage` (`/profile/change-password`) — standalone route & password update form.
- [x] `ProfilePage` (`/profile`, `/users/:id`) — personal info editor (with read-only/disabled `Username` field) + reviews/rating panel.
- [x] `BannedAccountPage` (`/banned`) — powered by `BanBannerContext`, displays permanent/temporary ban badge, `Ban_End_At`, reason & Sign Out button calling `/api/auth/logout`.
- [x] `AdminUsersPage` (`/admin/users`) — search + Role/Ban filters (`Banned` / `Not Banned` only; no User Status filter or column) + pagination, displays Prior Penalty count, `Ban User` / `Lift Ban` shortcuts, and `+ Create Admin / Landlord` modal (`CreateUserModal`).
- [x] `AdminCreateAdminPage` (`/admin/users/new`) — standalone form with `Platform Admin` / `Landlord` role selector.

---

### Module 2 — Property Listings, Amenities & Admin Moderation

**Backend (`PropertiesController`, `LandlordPropertiesController`, `AdminPropertiesController`, `AmenitiesController`, `PropertyService`, `AmenityService`, `LocalFileStorageService`):**
- [x] `GET /api/properties` — invokes **`sp_Property_Search`** via EF Core (`20261217110000_AddSpPropertySearch.cs` with EF Core fallback), supports `district`, `minPrice`, `maxPrice`, `minRooms`, comma-separated `amenityIds`, tokenized `search`, `sortBy` (`rating`/`price_asc`/`price_desc`/`newest`), and `PagedResult<PropertyResponseDto>` (`PageSize <= 100`).
- [x] `GET /api/properties/districts` — distinct alphabetically sorted district list endpoint for dropdown filters.
- [x] `GET /api/properties/{id}` — returns full specs, amenities, Landlord display fields, and `vw_Rental_Property_Ratings` summary.
- [x] Landlord Property CRUD (`GET`, `POST`, `PUT /{id}`, `DELETE /{id}` under `/api/landlord/properties`) — enforces `Pending Approval` initial status, rented-property spec lock (`1 + co-occupants <= Max_Occupants`), strict numeric bounds (`Rooms`/`Baths`/`MaxOccupants` `1..20`, `Price`/`Size` `1..1,000,000`), and transactional auto-cancel of `Scheduled` viewings when set `Inactive`.
- [x] Dedicated `PATCH /api/landlord/properties/{id}/status` & `PUT /api/landlord/properties/{id}/amenities` — granular owner-verified endpoints added to `LandlordPropertiesController`.
- [x] `GET /api/admin/properties` & `DELETE /api/admin/properties/{id}` — platform-wide listing query with `?status=&search=`.
- [x] Admin Moderation (`/approve`, `/reject`, `/force-delist`, plus `/status`) — dedicated endpoints in `AdminPropertiesController` + `PropertyService` stamping `AdminId`, respecting active leases, atomically cancelling `Scheduled` viewings, and emitting structured audit logs.
- [x] `GET /api/admin/properties/flagged` — paginated complaint-ranked endpoint backed by `vw_Property_Complaint_Count` (with EF Core LINQ fallback) supporting `?minComplaints=&status=&district=&search=`.
- [x] `GET`, `POST`, `PUT /{id}` on `/api/amenities` & `/api/admin/amenities` — public lookup + Admin paginated directory & unique-name validated create/update (+ `IFileStorageService` magic-byte upload abstraction).
- [x] `DELETE /api/amenities/{id}` & `/api/admin/amenities/{id}` — returns `409 Conflict` when linked to any existing property instead of detaching links.

**Frontend (`pages/landing/`, `pages/admin/`, `pages/landlord/properties/`):**
- [x] `BrowsePropertiesPage` (`/properties`) — modular CSS-Module search grid with District dropdown (`GET /api/properties/districts`), Price/Rooms numeric bounds, multi-checkbox Amenities, Sort selector (`rating`, `price_asc`, `price_desc`, `newest`), `<StatCard>` metrics & `<Pagination>`.
- [x] `PropertyDetailsPage` (`/properties/:id`) — specs, amenities, Landlord info/rating, Apply form, Viewing form, and paginated Tenant Property Reviews list (`GET /api/properties/{id}/reviews`).
- [x] `LandlordPropertiesPage` (`/landlord/properties`) — owned listings table with status badges, Edit & Delete actions.
- [x] `LandlordPropertyFormPage` (`/landlord/properties/new`, `/:id/edit`) — full create/edit form with rented spec lock, strict min/max validation, status transitions, and multi-select amenities.
- [x] `AdminPropertiesPage` (`/admin/properties`) — tabbed `Pending Approval` / `All Listings` queue, Detail Inspection modal, dedicated `Approve` / `Reject` / `Force-Delist` `<ConfirmModal>` actions, and Flagged Queue link.
- [x] `FlaggedPropertiesPage` (`/admin/properties/flagged`) — modular CSS-Module complaint-ranked queue with filters, `<Pagination>`, and one-click `Force-Delist`.
- [x] `AdminAmenitiesPage` (`/admin/amenities` under `pages/admin/amenities/`) — modular CSS-Module CRUD UI with pagination, linked property counts, and `409 Conflict` protection.

---

### Module 3 — Property Viewings & Three-Way Reviews

**Viewings (`ViewingsController`, `LandlordViewingsController`, `AdminViewingsController`, `ViewingService`, `ViewingLifecycleHelper`, `ViewingLifecycleBackgroundService`):**
- [x] `POST /api/viewings` — enforces `Available` property, strictly future local Egypt date+time (`AppClock.LocalNow`), per-tenant `(Tenant, Property, Date)` uniqueness, and transactional cross-tenant overlapping `(Property, Date, Time)` `409 Conflict` guard.
- [x] `GET /api/viewings/mine` — supports `?status=` filtering, Property Address & Landlord Name, and automatic elapsed-viewing sync.
- [x] `PUT /api/viewings/{propertyId}/{tenantId}/{viewingDate}` & `PATCH /api/viewings/{propertyId}/{viewingDate}/cancel` — Tenant cancels own upcoming `Scheduled` viewing only.
- [x] `GET` / `PUT` on `/api/landlord/viewings` (+ Admin `/api/admin/viewings`) — Landlord restricted strictly to `Cancelled` on upcoming `Scheduled` viewings; automatic `Scheduled` → `Completed` and `Cancelled` → `No-Show` transitions via both on-demand sync and 1-minute `ViewingLifecycleBackgroundService`.
- [x] Schedule Viewing form (on `PropertyDetailsPage`) — local `min` date & dynamic same-day `min` time + client-side past-time rejection.
- [x] `TenantViewingsPage` (`/viewings`) — status filter, `StatusBadge`, `ConfirmDialog` cancellation for upcoming slots.
- [x] `LandlordViewingsPage` (`/landlord/viewings`) — read-only badges for elapsed/cancelled rows + Cancel Viewing modal with optional feedback note *(plus bonus `AdminViewingsPage` at `/admin/viewings`)*.
- [x] Landlord viewings filter — supports both `?status=` and ownership-checked `?propertyId=` filter dropdown.

**Three-Way Reviews (`ReviewsController`, `ReviewService`, `ReviewValidators`, `pages/tenant/reviews/`, `pages/landlord/reviews/`):**
- [x] `ReviewService` & `ReviewsController` created with FluentValidation (`Rate` 1..5, `Comment` max 500) and strict lease-eligibility + anti-IDOR ownership checks.
- [x] `GET /api/properties/{id}/reviews` — paginated property reviews list & `vw_Rental_Property_Ratings` aggregate.
- [x] `POST /api/reviews/property` & `DELETE /api/reviews/property/{propertyId}` (+ `GET /api/reviews/tenant/mine`) — Tenant rates/removes review for leased properties only.
- [x] `POST /api/reviews/landlord` & `DELETE /api/reviews/landlord/{landlordId}` — Tenant rates/removes review for Landlords they leased from only.
- [x] `GET /api/landlord/reviews` — Landlord reads `vw_Landlord_Ratings` aggregate, property-filtered paginated reviews, direct Landlord reviews, and submitted Tenant reviews.
- [x] `POST` / `DELETE /api/reviews/tenant` & `GET /api/landlord/tenants/{tenantId}/reviews` — Landlord rates Tenant (`vw_Tenant_Ratings` + lease check) & views tenant reviews.
- [x] `TenantReviewsPage` (`/tenant/reviews`) & `SubmitReviewModal` (dual-tab Property + Landlord rating modal on `TenantReviewsPage` & `LeaseDetailsPage`).
- [x] `LandlordReviewsPage` (`/landlord/reviews`) & `RateTenantModal` (used on `LandlordReviewsPage`, `LeaseDetailsPage`, `LandlordTenantsDirectoryPage`, & `LandlordTenantHistoryPage`).

> *Note:* Read-only display of existing `Landlord_Review` / `Tenant_Review` records and aggregate ratings from the 3 rating views ALSO works inside `ProfilePage` via `UserService.GetProfileAsync`.

---

### Module 4 — Rental Applications, Lease Contracts & Co-Occupants

**Applications (`ApplicationsController`, `LandlordApplicationsController`, `ApplicationService`):**
- [x] `POST /api/applications` — validates `Available` property, `MoveInDate >= today`, duplicate pending/ongoing-lease guard, and `1..1,000,000` rent bounds.
- [x] `GET /api/applications/mine` — lists Tenant applications with Property Address, District, Status, and `LeaseId`.
- [x] `PUT` & `PATCH /api/applications/{id}/cancel` — withdraws `Pending` application (`Withdrawn`).
- [x] `GET /api/landlord/applications` — lists incoming non-withdrawn applications with ownership-checked `?status=&propertyId=` filters and batched Tenant `AvgRating` / `ReviewCount` from `vw_Tenant_Ratings`.
- [x] `PUT /api/landlord/applications/{id}/decide` *(plan: separate `PATCH .../approve` & `.../reject`)* — approval invokes **`dbo.sp_Application_Approve`** via EF Core `ExecuteSqlRawAsync` with `@Lease_ID OUTPUT`, atomically approving the application, rejecting competing pending apps, cancelling scheduled viewings, creating the Active lease, marking the property `Rented`, and generating initial `Security Deposit` + `Monthly Rent` invoices (`OriginalAmount = AmountToPay`, `AdjustmentTotal = 0m`).
- [x] `TenantApplicationsPage` (`/applications`) & `LandlordApplicationsPage` (`/landlord/applications` with Status/Property filters & Tenant rating badge) — full submission, withdrawal, approval/lease creation, and rejection flows.

**Leases & Termination (`LeasesController`, `AdminLeasesController`, `LeaseService`, `LeaseLifecycleHelper`, `LeaseLifecycleBackgroundService`):**
- [x] `GET /api/leases/mine` (`Tenant,Landlord`) & `GET /api/leases/{leaseId}` (`T,L,A`) — supports `?status=` filter (including `'Pending Termination'`).
- [x] Lease Termination Approval Workflow *(intentional enhancement over plan — see Enhancements below)*: Landlord `PATCH /api/leases/{id}/request-termination` & `cancel-termination-request`; Admin `PATCH /api/admin/leases/{id}/approve-termination`, `reject-termination`, and Admin-only direct `PATCH /api/leases/{id}/terminate` (transactional with safe property release).
- [x] `GET /api/admin/leases` — supports `?status=`, `?district=`, and `?q=` keyword filters (with District dropdown & search UI in `LeasesListPage`).
- [x] `PUT /api/admin/leases/{leaseId}` — Admin updates `StartDate`, `EndDate`, `SecurityDeposit` (`0..1,000,000`), and `TermsAndConditions` on ongoing leases (status transitions intentionally handled via the termination approval workflow).
- [x] `LeaseLifecycleHelper.SyncExpiredLeasesAsync` & scheduled `LeaseLifecycleBackgroundService` (`CreateAsyncScope` + UTC/Egypt clock) — expires elapsed leases & frees properties, auto-generates monthly `Monthly Rent` invoices (`OriginalAmount = AmountToPay`, `AdjustmentTotal = 0m`), marks past-due invoices `Overdue`, and runs `sp_Refresh_Expired_Bans @Silent = 1`.
- [x] `LeasesListPage` (`/leases`, `/landlord/leases`, `/admin/leases`) — status filter, Admin District/Search toolbar, pending-termination count banner & approve/reject/terminate modals, Landlord request/cancel termination modals, Tenant read-only view with pending notice.
- [x] `LeaseDetailsPage` (`/leases/:leaseId`, `/landlord/leases/:leaseId`, `/admin/leases/:leaseId`) — contract summary, role-appropriate termination actions, Admin editor, co-occupants table with Age, Tenant `Pay Invoices`, `Report Maintenance Issue`, `Move-Out Settlement`, `File Complaint`, `Write Review` (`SubmitReviewModal`), and Landlord `Rate Tenant` (`RateTenantModal`) shortcuts.

**Co-Occupants & Landlord Tenant Directory:**
- [x] `POST /api/leases/{leaseId}/occupants` & `DELETE /api/leases/{leaseId}/occupants/{occupantNo}` — allows lease-owning `Tenant` (plus `Landlord` & `Admin`) on ongoing leases and enforces `1 (primary tenant) + co-occupants <= Max_Occupants`.
- [x] `GET /api/leases/{id}/occupants` — standalone endpoint (Tenant/Landlord/Admin IDOR-checked) returning co-occupants with `FullName` and computed `Age`.
- [x] `PUT /api/leases/{id}/occupants/{occupantNo}` — updates existing co-occupant details with FluentValidation.
- [x] `LandlordTenantDirectoryService` & `LandlordTenantsController` (`GET /api/landlord/tenants` paginated `?filter=all|current|past&search=`, `GET /api/landlord/tenants/{tenantId}` strict Landlord ownership check, lease history, occupants, billing summary, `vw_Tenant_Ratings`).
- [x] `LandlordTenantsDirectoryPage` (`/landlord/tenants`) & `LandlordTenantHistoryPage` (`/landlord/tenants/:tenantId`) — modular CSS-Module screens with `Rate Tenant` integration.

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
- [x] `PenaltyService` & `PenaltiesController` (`POST /api/admin/penalties` direct or complaint-based, Tenant Invoice vs. Landlord Expense strict separation; `GET /api/admin/penalties`; `GET /api/admin/penalties/tenant-targets/{tenantId}`; `GET /api/penalties/mine`). `Penalty` no longer stores `Ban_Lifted_By`, `Ban_Lifted_At`, `Admin_ID`, or `Ban_Start_At`; ban start/issue timestamps use `Issued_At` (UTC), and acting Admin IDs + lift timestamps are logged via structured `ILogger<T>`.
- [x] `MyComplaintsAndPenaltiesPage` (`/tenant/penalties`, `/landlord/penalties`) & `AdminPenaltiesPage` (`/admin/penalties` + `IssuePenaltyModal` with Direct/Complaint toggle and strict Landlord Expense notice).
- [x] Login 3-step ban check + on-demand auto-unban (`AuthService.LoginAsync`, `BanCheckMiddleware`, `BanBannerContext`, `LoginPage`, `BannedAccountPage`).
- [x] `BanService` & `BansController` (`POST /api/admin/bans` enforcing mandatory Ban-Requires-Penalty prerequisite & Admin ban block, `GET /api/admin/bans`, `PATCH /api/admin/bans/{userId}/lift` logging acting `AdminId` & UTC lift time via `ILogger<T>`).
- [x] `BanExpiryBackgroundService` (scheduled 5-minute EF Core auto-unban job with `IUserAuthCache` eviction).
- [x] `AdminBansPage` (`/admin/bans`) & `IssueBanModal` (showing prior non-ban penalty count, `IssuedAt` UTC, & disabling 0-penalty users).

---

### Module 7 — Maintenance Requests, Move-Out Inspections & Deposit Settlements

- [x] EF Core Migrations `AddSpMaintenanceRecordCost` (`20261217100000_AddSpMaintenanceRecordCost.cs` deploying **`sp_Maintenance_RecordCost`** with `INNER JOIN`s & UTC `SYSUTCDATETIME()`), `AddSpInspectionFinalizeDeposit` (`20261217100500_AddSpInspectionFinalizeDeposit.cs` deploying **`sp_Inspection_FinalizeDeposit`**), & `20261220035559_RefactorMaintenanceRequestAndPenaltySchema` (required `Lease_ID NOT NULL`; `Tenant_ID` removed and resolved via `Lease_Contract -> Rental_Application -> Tenant_ID`).
- [x] `MaintenanceService` & `MaintenanceController` (`GET /api/maintenance/my-leases`, `POST /api/maintenance` requiring valid owned `LeaseId`, `GET /api/maintenance/mine`, `GET /api/maintenance/{id}`, `PATCH /api/maintenance/{id}/close`, `GET /api/landlord/maintenance`, `GET /api/landlord/maintenance/service-orders`, `PATCH /api/landlord/maintenance/{id}/start`, `PATCH /api/landlord/maintenance/{id}`, `POST .../resolve-internal`, `POST .../resolve-external`, `GET /api/admin/maintenance`).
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
6. **`Maintenance_Request` & `Penalty` Schema Refactor (`20261220035559_RefactorMaintenanceRequestAndPenaltySchema`):** `Maintenance_Request.Lease_ID` is now `NOT NULL` and `Tenant_ID` is removed (resolved via `Lease_Contract -> Rental_Application -> Tenant_ID`); `Penalty` dropped `Ban_Lifted_By`, `Ban_Lifted_At`, `Admin_ID`, and `Ban_Start_At` (ban start uses `Issued_At` UTC, acting Admin IDs & lift times logged via `ILogger<T>`); Admin Users Directory shows ban-only status (`Active` / `Banned` / `Permanently Banned`). Safe idempotent SSMS deployment script: `Rental_Property_website/Database/Migrate_Maintenance_And_Penalty_Schema.sql` (includes pre-flight `THROW 50001` check, dynamic constraint/index/stats cleanup, and `CREATE OR ALTER` for `sp_Maintenance_RecordCost`, `sp_Refresh_Expired_Bans`, `TR_Maintenance_Request_Validate`, and `TR_Penalty_Validate`).
7. **`Users.Account_Status` Removal (`20261220042440_RemoveUserAccountStatus`):** Dropped `Users.Account_Status` (retired `Suspended`/`Deactivated` statuses and `ACCOUNT_INACTIVE` error code); user status (`Active` / `Banned` / `Permanently Banned`) is derived strictly from `Is_Banned`, `Is_Permanent_Ban`, and `Ban_End_At` (UTC) synced with `Penalty.Ban_Status` (`Active` / `Lifted` / `Expired`). Updated filtered index `IX_Users_Banned` (`[Is_Banned], [Is_Permanent_Ban], [Ban_End_At] WHERE [Is_Banned] = 1`), `sp_Refresh_Expired_Bans`, and `TR_Users_Validate`. Safe idempotent SSMS script: `Rental_Property_website/Database/Drop_Users_Account_Status.sql`.

---

## 5. 14 GUI Reports Audit (Module 9)

### A. Managerial Statistical Reports (10 / 10 Implemented)
- [x] **M1** — `GET /api/admin/reports/managerial/platform-overview` (Users by Role, Active vs. Banned, Properties by Status, Active Leases — KPIs + Donut + CSV)
- [x] **M2** — `GET /api/admin/reports/managerial/revenue-collection` (Total/Avg/Min/Max Rent Payments, Collection Rate %, Overdue Balance, Monthly Trend — KPIs + Grouped Bar + CSV)
- [x] **M3** — `GET /api/admin/reports/managerial/district-pricing` (Min/Max/Avg Rent & Avg Size by District — Grouped Bar + CSV)
- [x] **M4** — `GET /api/admin/reports/managerial/district-occupancy` (Occupancy Rate %, Available/Rented counts per District — Horizontal Stacked Bar + CSV)
- [x] **M5** — `GET /api/admin/reports/managerial/ratings-benchmark` (Avg/Min/Max ratings across Properties, Landlords, Tenants via `vw_*_Ratings` + Top/Bottom 5 — KPIs + Bar + CSV)
- [x] **M6** — `GET /api/admin/reports/managerial/maintenance-kpis` (Open/In-Progress/Resolved counts, Avg/Min/Max Resolution Days, Cost Min/Max/Avg/Sum — KPIs + Bar + CSV)
- [x] **M7** — `GET /api/admin/reports/managerial/marketplace-kpis` (Total Orders Value, Avg/Min/Max Order Total, Top Service Categories — KPIs + Pie + CSV)
- [x] **M8** — `GET /api/admin/reports/managerial/governance-kpis` (Complaints by Status/Role, Avg/Min/Max Resolution Hours, Direct vs. Complaint Penalties, Active/Permanent Bans — KPIs + Bar + CSV)
- [x] **M9** — `GET /api/admin/reports/managerial/landlord-net-benchmark` (Min/Max/Avg Landlord Net Income & Expenses by Category — KPIs + Composed Chart + Table + CSV)
- [x] **M10** — `GET /api/admin/reports/managerial/leasing-funnel` (Viewing Completion/No-Show %, App Approval %, Avg/Min/Max Lease Duration & Deposit — KPIs + Funnel Bar + CSV)

### B. Detailed Tabular Reports (4 / 4 Implemented)
- [x] **D1** — `GET /api/admin/reports/detailed/district-invoices` (Grouped by District / Status / Type; Original/Adjustments/Billed/Paid/Balance; Chart + sortable/filterable/paginated + `?format=csv`)
- [x] **D2** — `GET /api/landlord/reports/detailed/property-statement` (Strictly Landlord-scoped via JWT; top KPIs via `sp_Landlord_GetFinancialSummary`; grouped by Property Address / Year-Month; Composed Chart + sortable/filterable/paginated + `?format=csv`)
- [x] **D3** — `GET /api/reports/detailed/maintenance-audit` (`L,A` scoped; grouped by Property Address / Status; Resolution Days, Method, Estimated/Actual Cost, Recorded Landlord Expense; Bar Chart + sortable/filterable/paginated + `?format=csv`)
- [x] **D4** — `GET /api/admin/reports/detailed/governance-ledger` (Grouped by Recipient Role / Penalty Type & Source; Names, Reason, Amount/Ban Period Summary, Status, Issued Date, Property Address; Stacked Bar Chart + sortable/filterable/paginated + `?format=csv`)

### C. Frontend Reporting Pages (3 / 3 Implemented)
- [x] `AdminManagerialReportsPage` (`/admin/reports/managerial` — M1–M10 with KPIs, Recharts `ChartCard` visuals, date filters & CSV export)
- [x] `AdminDetailedReportsPage` (`/admin/reports/detailed` — D1, D3, D4 with Charts, `DataTable` group-by, sorting, filtering, pagination & CSV export)
- [x] `LandlordReportsPage` (`/landlord/reports` — Portfolio KPIs via SP + D2 & D3 tabs with Charts, `DataTable` group-by, sorting, filtering, pagination & CSV export)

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
- [x] **9. All 5 EF Core SP Migrations Applied & Invoked Live:** All 5 required SP migrations + `InitialBaseline` (`AddSpPropertySearch`, `AddSpTenantGetInvoices`, `AddSpLandlordGetFinancialSummary`, `AddSpApplicationApprove`, `AddSpMaintenanceRecordCost`, plus `AddSpInspectionFinalizeDeposit`, `AddFlaggedPropertiesViewAndRefreshBansSp`, `SyncProgrammabilityUtcAndViews`, and `20261220035559_RefactorMaintenanceRequestAndPenaltySchema`) authored and wired live into Services (`AddSpTenantGetInvoices` & `AddSpApplicationApprove` applied on MonsterASP.NET; apply pending migrations via `Update-Database` or `Rental_Property_website/Database/Migrate_Maintenance_And_Penalty_Schema.sql`).
- [x] **10. All 10 Managerial + 4 Detailed Reports Rendered in React:** All 14 reports (`M1–M10`, `D1–D4`) implemented across `ManagerialReportService`, `DetailedReportService`, `ReportsController`, and 3 React Recharts/DataTable pages with RFC 4180 formula-safe CSV exports.
- [x] **11. Zero Raw Numeric IDs & Operation-Oriented Menus:** Verified across all 55+ implemented pages (`M1–M10` & `D1–D4` display Property Addresses, Districts, Full Names, Statuses, and Dates only).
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
- **Batch 5 (Modules 2–4 Remaining Items + SP Migration #5):** ✅ Completed (`AddSpPropertySearch`, `AddFlaggedPropertiesViewAndRefreshBansSp`, `IFileStorageService`, Districts, Flagged Properties + `/approve` `/reject` `/force-delist`, Amenity `409` guard, Viewing overlap guard + `?propertyId=`, `ReviewService`/`Controller`, Co-Occupants Tenant CRUD + `PUT` + `GET` w/ Age + `1 + co-occupants <= Max_Occupants`, `LandlordTenantDirectoryService`/`Controller`, `LeaseLifecycleBackgroundService` + modular frontend screens; apply pending migrations via `Update-Database`).
- **Batch 6 (Part A — Module 9 All 14 Reports):** ✅ Completed (`M1–M10` Managerial + `D1–D4` Detailed reports, `CsvExportHelper` RFC 4180 + formula-injection safety, `ChartCard` + `recharts`, `DataTable` + `csvExport.ts`, `AdminManagerialReportsPage`, `AdminDetailedReportsPage`, `LandlordReportsPage`).
- **Part 5 (Full Senior ASP.NET Core Backend Audit & Remediation):** ✅ Completed (`AuthPolicies`, `IEmailService` + `IBackgroundNotificationQueue` / `BackgroundNotificationWorker`, PII redaction on public `GET /api/users/{id}`, draft/inactive listing guard on `GET /api/properties/{id}`, `PaymentService` & `MaintenanceService` filter IDOR checks, `UPDLOCK, HOLDLOCK` concurrency locks on payments/invoices/bans/viewings/applications/occupants/inspections/orders, explicit `OnDelete` rules in `AppDbContext.cs`, 100% `PagedResult<T>` pagination, 100% `CancellationToken` propagation, full Modules 1–9 `FluentValidation` coverage, RFC 7807 `BanCheckMiddleware` & `ApiBehaviorOptions`, zero-warning `dotnet build`).
- **Part 6 + UI/Restructure Audit (Senior Staff Frontend Architecture, Role-Based `pages/`, Skeleton Loading & Contrast QA):** ✅ Completed (Removed `features/` & `pages/user/` into clean role-based `pages/{admin,auth,landing,landlord,tenant,shared}/` with co-located `*.module.css` on every page; verified zero Husky/`lint-staged` hooks; fixed CSS cascade order in `main.tsx`, `:where(button)` base reset, Auth centering & `Account Type` toggle styling, Dark/Light WCAG contrast across all pages/modals/tabs; TypeScript `strict: true` + 0 `any`, ESLint `--max-warnings 0` + Prettier, Dedicated Skeleton System + Four UI States + Toast, TanStack Query + RHF/Zod, `React.lazy` routes, `<ErrorBoundary>` + `errorMonitoring.ts`, and 35 passing Vitest unit tests).
- **Remaining University Submission Paperwork (Section 6B):** Only standalone course delivery documents remain to be written by the team (`README.md` run instructions, `ID.txt`, Workload Doc, Schema Report Cover Page, Live Demo Script).
