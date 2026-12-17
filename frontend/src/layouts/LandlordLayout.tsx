import React from "react";
import { AppShell } from "./AppShell";
import { LANDLORD_NAV_LINKS } from "./navLinks";

export const LandlordLayout: React.FC = () => (
  <AppShell roleLabel="Landlord Portal" roleVariant="landlord" links={LANDLORD_NAV_LINKS} />
);
