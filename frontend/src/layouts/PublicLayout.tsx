import React from "react";
import { Outlet } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { ErrorBoundary } from "../components/common/ErrorBoundary";
import { AppNavbar, type NavItem } from "./AppNavbar";
import { AppShell } from "./AppShell";
import { ADMIN_NAV_LINKS, LANDLORD_NAV_LINKS, TENANT_NAV_LINKS } from "./navLinks";

const GUEST_NAV_LINKS: NavItem[] = [{ to: "/properties", label: "Explore Properties" }];

export const PublicLayout: React.FC = () => {
  const { user, isAuthenticated } = useAuth();

  if (isAuthenticated && user) {
    if (user.role === "Admin") {
      return <AppShell roleLabel="Admin Console" roleVariant="admin" links={ADMIN_NAV_LINKS} />;
    }
    if (user.role === "Landlord") {
      return (
        <AppShell roleLabel="Landlord Portal" roleVariant="landlord" links={LANDLORD_NAV_LINKS} />
      );
    }
    return <AppShell roleLabel="Tenant Portal" roleVariant="tenant" links={TENANT_NAV_LINKS} />;
  }

  return (
    <>
      <AppNavbar guestLinks={GUEST_NAV_LINKS} />
      <main>
        <ErrorBoundary>
          <Outlet />
        </ErrorBoundary>
      </main>
    </>
  );
};
