import type { RouteObject } from "react-router-dom";
import { ProtectedRoute } from "../auth/ProtectedRoute";
import { LandlordApplicationsPage } from "../features/applications/pages/LandlordApplicationsPage";
import { LandlordPaymentsPage } from "../features/billing/pages/LandlordPaymentsPage";
import { LandlordExpensesPage } from "../features/expenses/pages/LandlordExpensesPage";
import { LandlordFinancialSummaryPage } from "../features/expenses/pages/LandlordFinancialSummaryPage";
import { MyComplaintsAndPenaltiesPage } from "../features/governance/pages/MyComplaintsAndPenaltiesPage";
import { LeaseDetailsPage } from "../features/leases/pages/LeaseDetailsPage";
import { LeasesListPage } from "../features/leases/pages/LeasesListPage";
import { LandlordServiceMarketplacePage } from "../features/marketplace/pages/LandlordServiceMarketplacePage";
import { LandlordServiceOrdersPage } from "../features/marketplace/pages/LandlordServiceOrdersPage";
import { LandlordPropertiesPage } from "../features/properties/pages/LandlordPropertiesPage";
import { LandlordPropertyFormPage } from "../features/properties/pages/LandlordPropertyFormPage";
import { LandlordViewingsPage } from "../features/viewings/pages/LandlordViewingsPage";
import { LandlordLayout } from "../layouts/LandlordLayout";
import { LandlordReportsPage } from "../pages/landlord/finances/LandlordReportsPage";
import { LandlordInspectionCreatePage } from "../pages/landlord/inspections/LandlordInspectionCreatePage";
import { LandlordInspectionDetailPage } from "../pages/landlord/inspections/LandlordInspectionDetailPage";
import { LandlordInspectionsListPage } from "../pages/landlord/inspections/LandlordInspectionsListPage";
import { LandlordMaintenanceDetailPage } from "../pages/landlord/maintenance/LandlordMaintenanceDetailPage";
import { LandlordMaintenanceListPage } from "../pages/landlord/maintenance/LandlordMaintenanceListPage";
import { LandlordReviewsPage } from "../pages/landlord/reviews/LandlordReviewsPage";
import { LandlordTenantHistoryPage } from "../pages/landlord/tenants/LandlordTenantHistoryPage";
import { LandlordTenantsDirectoryPage } from "../pages/landlord/tenants/LandlordTenantsDirectoryPage";

export const landlordRoutes: RouteObject[] = [
  {
    element: <ProtectedRoute allowedRoles={["Landlord"]} />,
    children: [
      {
        element: <LandlordLayout />,
        children: [
          { path: "/landlord/properties", element: <LandlordPropertiesPage /> },
          { path: "/landlord/properties/new", element: <LandlordPropertyFormPage /> },
          { path: "/landlord/properties/:id/edit", element: <LandlordPropertyFormPage /> },
          { path: "/landlord/viewings", element: <LandlordViewingsPage /> },
          { path: "/landlord/applications", element: <LandlordApplicationsPage /> },
          { path: "/landlord/leases", element: <LeasesListPage /> },
          { path: "/landlord/leases/:leaseId", element: <LeaseDetailsPage /> },
          { path: "/landlord/tenants", element: <LandlordTenantsDirectoryPage /> },
          { path: "/landlord/tenants/:tenantId", element: <LandlordTenantHistoryPage /> },
          { path: "/landlord/reviews", element: <LandlordReviewsPage /> },
          { path: "/landlord/payments", element: <LandlordPaymentsPage view="payments" /> },
          { path: "/landlord/overdue", element: <LandlordPaymentsPage view="overdue" /> },
          { path: "/landlord/expenses", element: <LandlordExpensesPage /> },
          { path: "/landlord/finance", element: <LandlordFinancialSummaryPage /> },
          { path: "/landlord/reports", element: <LandlordReportsPage /> },
          { path: "/landlord/marketplace", element: <LandlordServiceMarketplacePage /> },
          { path: "/landlord/orders", element: <LandlordServiceOrdersPage /> },
          { path: "/landlord/maintenance", element: <LandlordMaintenanceListPage /> },
          { path: "/landlord/maintenance/:reqId", element: <LandlordMaintenanceDetailPage /> },
          { path: "/landlord/inspections", element: <LandlordInspectionsListPage /> },
          { path: "/landlord/inspections/new", element: <LandlordInspectionCreatePage /> },
          { path: "/landlord/inspections/:reportId", element: <LandlordInspectionDetailPage /> },
          {
            path: "/landlord/complaints",
            element: <MyComplaintsAndPenaltiesPage role="Landlord" view="complaints" />,
          },
          {
            path: "/landlord/penalties",
            element: <MyComplaintsAndPenaltiesPage role="Landlord" view="penalties" />,
          },
        ],
      },
    ],
  },
];
