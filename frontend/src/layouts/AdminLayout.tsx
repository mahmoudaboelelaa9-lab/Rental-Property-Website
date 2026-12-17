import React from "react";
import { Outlet } from "react-router-dom";
import { AppNavbar, type NavItem } from "./AppNavbar";

export const ADMIN_NAV_LINKS: NavItem[] = [
  { to: "/admin/properties", label: "Properties" },
  { to: "/admin/amenities", label: "Amenities" },
  { to: "/admin/viewings", label: "Viewings" },
  { to: "/admin/leases", label: "Leases" },
  { to: "/admin/invoices", label: "Invoices & Payments" },
  { to: "/admin/users", label: "Users" },
];

export const AdminLayout: React.FC = () => (
  <>
    <AppNavbar links={ADMIN_NAV_LINKS} />
    <main>
      <Outlet />
    </main>
  </>
);
