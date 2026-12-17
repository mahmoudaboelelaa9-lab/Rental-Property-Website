import type { RouteObject } from "react-router-dom";
import { ProtectedRoute } from "../auth/ProtectedRoute";
import { TenantApplicationsPage } from "../features/applications/pages/TenantApplicationsPage";
import { MyInvoicesPage } from "../features/billing/pages/MyInvoicesPage";
import { LeaseDetailsPage } from "../features/leases/pages/LeaseDetailsPage";
import { LeasesListPage } from "../features/leases/pages/LeasesListPage";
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
        ],
      },
    ],
  },
];
