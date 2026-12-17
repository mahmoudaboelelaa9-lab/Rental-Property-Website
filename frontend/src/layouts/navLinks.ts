import type { NavItem } from "./AppNavbar";

export const ADMIN_NAV_LINKS: NavItem[] = [
  {
    to: "/admin/reports/managerial",
    label: "Executive Dashboard",
    icon: "bar-chart",
    section: "Analytics",
  },
  {
    to: "/admin/reports/detailed",
    label: "Detailed Reports",
    icon: "file-text",
    section: "Analytics",
  },
  {
    to: "/admin/properties",
    label: "Properties",
    end: true,
    icon: "building",
    section: "Operations",
  },
  {
    to: "/admin/properties/flagged",
    label: "Flagged Properties",
    icon: "flag",
    section: "Operations",
  },
  { to: "/admin/amenities", label: "Amenities", icon: "sparkles", section: "Operations" },
  { to: "/admin/catalog", label: "Service Catalog", icon: "package", section: "Operations" },
  { to: "/admin/viewings", label: "Viewings", icon: "calendar", section: "Operations" },
  { to: "/admin/leases", label: "Leases", icon: "clipboard", section: "Operations" },
  {
    to: "/admin/maintenance",
    label: "Maintenance Oversight",
    icon: "wrench",
    section: "Operations",
  },
  {
    to: "/admin/invoices",
    label: "Invoices & Payments",
    icon: "credit-card",
    section: "Billing",
  },
  {
    to: "/admin/complaints",
    label: "Complaints Queue",
    icon: "message-square",
    section: "Governance",
  },
  { to: "/admin/penalties", label: "Penalties", icon: "gavel", section: "Governance" },
  { to: "/admin/bans", label: "User Bans", icon: "ban", section: "Governance" },
  { to: "/admin/users", label: "Users Directory", icon: "users", section: "Administration" },
];

export const LANDLORD_NAV_LINKS: NavItem[] = [
  {
    to: "/landlord/properties",
    label: "My Properties",
    end: true,
    icon: "building",
    section: "Portfolio",
  },
  {
    to: "/landlord/viewings",
    label: "Viewing Requests",
    icon: "calendar",
    section: "Portfolio",
  },
  { to: "/landlord/applications", label: "Applications", icon: "file-text", section: "Portfolio" },
  { to: "/landlord/leases", label: "My Leases", icon: "clipboard", section: "Portfolio" },
  { to: "/landlord/tenants", label: "My Tenants", icon: "users", section: "Portfolio" },
  { to: "/landlord/reviews", label: "Reviews & Ratings", icon: "star", section: "Portfolio" },
  { to: "/landlord/payments", label: "Rent Payments", icon: "credit-card", section: "Finance" },
  {
    to: "/landlord/overdue",
    label: "Overdue Balances",
    icon: "alert-circle",
    section: "Finance",
  },
  { to: "/landlord/expenses", label: "Property Expenses", icon: "wallet", section: "Finance" },
  { to: "/landlord/finance", label: "Financial Summary", icon: "pie-chart", section: "Finance" },
  { to: "/landlord/reports", label: "Financial Reports", icon: "bar-chart", section: "Finance" },
  {
    to: "/landlord/marketplace",
    label: "Service Marketplace",
    icon: "shopping-bag",
    section: "Services",
  },
  { to: "/landlord/orders", label: "My Service Orders", icon: "package", section: "Services" },
  {
    to: "/landlord/maintenance",
    label: "Maintenance Requests",
    icon: "wrench",
    section: "Services",
  },
  {
    to: "/landlord/inspections",
    label: "Move-Out Inspections",
    icon: "shield-check",
    section: "Services",
  },
  {
    to: "/landlord/complaints",
    label: "My Complaints",
    icon: "message-square",
    section: "Governance",
  },
  { to: "/landlord/penalties", label: "My Penalties", icon: "gavel", section: "Governance" },
];

export const TENANT_NAV_LINKS: NavItem[] = [
  { to: "/properties", label: "Explore Properties", icon: "home", section: "Rentals" },
  { to: "/applications", label: "My Applications", icon: "file-text", section: "Rentals" },
  { to: "/viewings", label: "My Viewings", icon: "calendar", section: "Rentals" },
  { to: "/leases", label: "My Leases", icon: "clipboard", section: "Rentals" },
  { to: "/tenant/reviews", label: "My Reviews", icon: "star", section: "Rentals" },
  {
    to: "/tenant/invoices",
    label: "Pay Rent & Invoices",
    icon: "credit-card",
    section: "Billing",
  },
  {
    to: "/tenant/maintenance",
    label: "Report & Track Maintenance",
    icon: "wrench",
    section: "Services",
  },
  {
    to: "/tenant/inspections",
    label: "Move-Out Settlements",
    icon: "shield-check",
    section: "Services",
  },
  { to: "/tenant/services", label: "Browse Services", icon: "package", section: "Services" },
  {
    to: "/tenant/complaints",
    label: "My Complaints",
    icon: "message-square",
    section: "Governance",
  },
  { to: "/tenant/penalties", label: "My Penalties", icon: "gavel", section: "Governance" },
];
