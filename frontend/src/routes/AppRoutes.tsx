import React from "react";
import { Navigate, useRoutes } from "react-router-dom";
import { adminRoutes } from "./adminRoutes";
import { landlordRoutes } from "./landlordRoutes";
import { publicRoutes } from "./publicRoutes";
import { tenantRoutes } from "./tenantRoutes";

export const AppRoutes: React.FC = () => {
  return useRoutes([
    ...publicRoutes,
    ...tenantRoutes,
    ...landlordRoutes,
    ...adminRoutes,
    { path: "*", element: <Navigate to="/properties" replace /> },
  ]);
};
