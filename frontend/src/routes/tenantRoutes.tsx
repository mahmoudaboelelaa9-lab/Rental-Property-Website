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
          { path: "/tenant/services", element: <TenantBrowseServicesPage /> },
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
