import type { RouteObject } from "react-router-dom";
import { ProtectedRoute } from "../auth/ProtectedRoute";
import { TenantApplicationsPage } from "../features/applications/pages/TenantApplicationsPage";
import { MyInvoicesPage } from "../features/billing/pages/MyInvoicesPage";
import { MyComplaintsAndPenaltiesPage } from "../features/governance/pages/MyComplaintsAndPenaltiesPage";
import { LeaseDetailsPage } from "../features/leases/pages/LeaseDetailsPage";
import { LeasesListPage } from "../features/leases/pages/LeasesListPage";
import { TenantBrowseServicesPage } from "../features/marketplace/pages/TenantBrowseServicesPage";
import { TenantViewingsPage } from "../features/viewings/pages/TenantViewingsPage";
import { TenantLayout } from "../layouts/TenantLayout";
import { TenantInspectionDetailPage } from "../pages/tenant/inspections/TenantInspectionDetailPage";
import { TenantInspectionsListPage } from "../pages/tenant/inspections/TenantInspectionsListPage";
import { TenantMaintenanceCreatePage } from "../pages/tenant/maintenance/TenantMaintenanceCreatePage";
import { TenantMaintenanceDetailPage } from "../pages/tenant/maintenance/TenantMaintenanceDetailPage";
import { TenantMaintenanceListPage } from "../pages/tenant/maintenance/TenantMaintenanceListPage";
import { TenantReviewsPage } from "../pages/tenant/reviews/TenantReviewsPage";

export const tenantRoutes: RouteObject[] = [
  {
    element: <ProtectedRoute allowedRoles={["Tenant"]} />,
    children: [
      {
        element: <TenantLayout />,
        children: [
          { path: "/viewings", element: <TenantViewingsPage /> },
          { path: "/applications", element: <TenantApplicationsPage /> },
          { path: "/leases", element: <LeasesListPage /> },
          { path: "/leases/:leaseId", element: <LeaseDetailsPage /> },
          { path: "/tenant/invoices", element: <MyInvoicesPage /> },
          { path: "/tenant/maintenance", element: <TenantMaintenanceListPage /> },
          { path: "/tenant/maintenance/new", element: <TenantMaintenanceCreatePage /> },
          { path: "/tenant/maintenance/:reqId", element: <TenantMaintenanceDetailPage /> },
          { path: "/tenant/inspections", element: <TenantInspectionsListPage /> },
          { path: "/tenant/inspections/lease/:leaseId", element: <TenantInspectionDetailPage lookupBy="lease" /> },
          { path: "/tenant/inspections/:reportId", element: <TenantInspectionDetailPage /> },
          { path: "/tenant/services", element: <TenantBrowseServicesPage /> },
          { path: "/tenant/reviews", element: <TenantReviewsPage /> },
          {
            path: "/tenant/complaints",
            element: <MyComplaintsAndPenaltiesPage role="Tenant" view="complaints" />,
          },
          {
            path: "/tenant/penalties",
            element: <MyComplaintsAndPenaltiesPage role="Tenant" view="penalties" />,
          },
        ],
      },
    ],
  },
];
