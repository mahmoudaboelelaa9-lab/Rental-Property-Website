import React from "react";
import { Outlet } from "react-router-dom";
import { AppNavbar, type NavItem } from "./AppNavbar";

export const LANDLORD_NAV_LINKS: NavItem[] = [
  { to: "/landlord/properties", label: "My Properties", end: true },
  { to: "/landlord/viewings", label: "Viewing Requests" },
  { to: "/landlord/applications", label: "Applications" },
  { to: "/landlord/leases", label: "My Leases" },
  { to: "/landlord/payments", label: "Rent Payments & Overdue" },
];

export const LandlordLayout: React.FC = () => (
  <>
    <AppNavbar links={LANDLORD_NAV_LINKS} />
    <main>
      <Outlet />
    </main>
  </>
);
