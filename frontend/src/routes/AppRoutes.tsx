import React, { lazy } from "react";
import { useRoutes } from "react-router-dom";
import { PublicLayout } from "../layouts/PublicLayout";
import { adminRoutes } from "./adminRoutes";
import { landlordRoutes } from "./landlordRoutes";
import { withLazyRoute } from "./LazyRoute";
import { publicRoutes } from "./publicRoutes";
import { tenantRoutes } from "./tenantRoutes";

const NotFoundPage = lazy(() =>
  import("../pages/shared/NotFoundPage").then((m) => ({
    default: m.NotFoundPage,
  }))
);

export const AppRoutes: React.FC = () => {
  return useRoutes([
    ...publicRoutes,
    ...tenantRoutes,
    ...landlordRoutes,
    ...adminRoutes,
    {
      element: <PublicLayout />,
      children: [{ path: "*", element: withLazyRoute(<NotFoundPage />, "form") }],
    },
  ]);
};
