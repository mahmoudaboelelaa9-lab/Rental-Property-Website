import React from "react";
import type { NavItem } from "./AppNavbar";
import { AppShell } from "./AppShell";

export const LANDLORD_NAV_LINKS: NavItem[] = [
  { to: "/landlord/properties", label: "My Properties", end: true, icon: "building", section: "Portfolio" },
  { to: "/landlord/viewings", label: "Viewing Requests", icon: "calendar", section: "Portfolio" },
  { to: "/landlord/applications", label: "Applications", icon: "file-text", section: "Portfolio" },
  { to: "/landlord/leases", label: "My Leases", icon: "clipboard", section: "Portfolio" },
  { to: "/landlord/tenants", label: "My Tenants", icon: "users", section: "Portfolio" },
  { to: "/landlord/reviews", label: "Reviews & Ratings", icon: "star", section: "Portfolio" },
  { to: "/landlord/payments", label: "Rent Payments", icon: "credit-card", section: "Finance" },
  { to: "/landlord/overdue", label: "Overdue Balances", icon: "alert-circle", section: "Finance" },
  { to: "/landlord/expenses", label: "Property Expenses", icon: "wallet", section: "Finance" },
  { to: "/landlord/finance", label: "Financial Summary", icon: "pie-chart", section: "Finance" },
  { to: "/landlord/reports", label: "Financial Reports", icon: "bar-chart", section: "Finance" },
  { to: "/landlord/marketplace", label: "Service Marketplace", icon: "shopping-bag", section: "Services" },
  { to: "/landlord/orders", label: "My Service Orders", icon: "package", section: "Services" },
  { to: "/landlord/maintenance", label: "Maintenance Requests", icon: "wrench", section: "Services" },
  { to: "/landlord/inspections", label: "Move-Out Inspections", icon: "shield-check", section: "Services" },
  { to: "/landlord/complaints", label: "My Complaints", icon: "message-square", section: "Governance" },
  { to: "/landlord/penalties", label: "My Penalties", icon: "gavel", section: "Governance" },
];

export const LandlordLayout: React.FC = () => (
  <AppShell roleLabel="Landlord Portal" roleVariant="landlord" links={LANDLORD_NAV_LINKS} />
);
