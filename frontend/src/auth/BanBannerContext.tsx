import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  BAN_NOTICE_EVENT,
  BAN_STORAGE_KEY,
  type BanErrorPayload,
} from "../api/axiosClient";

interface BanBannerContextValue {
  banNotice: BanErrorPayload | null;
  setBanNotice: (notice: BanErrorPayload | null) => void;
  clearBanNotice: () => void;
}

const BanBannerContext = createContext<BanBannerContextValue | undefined>(undefined);

function loadStoredBanNotice(): BanErrorPayload | null {
  try {
    const raw = sessionStorage.getItem(BAN_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as BanErrorPayload;
  } catch {
    return null;
  }
}

export const BanBannerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [banNotice, setBanNoticeState] = useState<BanErrorPayload | null>(loadStoredBanNotice);

  const setBanNotice = useCallback((notice: BanErrorPayload | null) => {
    if (notice) {
      sessionStorage.setItem(BAN_STORAGE_KEY, JSON.stringify(notice));
    } else {
      sessionStorage.removeItem(BAN_STORAGE_KEY);
    }
    setBanNoticeState(notice);
  }, []);

  const clearBanNotice = useCallback(() => {
    sessionStorage.removeItem(BAN_STORAGE_KEY);
    setBanNoticeState(null);
  }, []);

  useEffect(() => {
    const handler = (event: Event) => {
      const custom = event as CustomEvent<BanErrorPayload | null>;
      setBanNoticeState(custom.detail ?? loadStoredBanNotice());
    };
    window.addEventListener(BAN_NOTICE_EVENT, handler);
    return () => window.removeEventListener(BAN_NOTICE_EVENT, handler);
  }, []);

  return (
    <BanBannerContext.Provider value={{ banNotice, setBanNotice, clearBanNotice }}>
      {children}
    </BanBannerContext.Provider>
  );
};

export function useBanBanner() {
  const ctx = useContext(BanBannerContext);
  if (!ctx) throw new Error("useBanBanner must be used inside BanBannerProvider");
  return ctx;
}
