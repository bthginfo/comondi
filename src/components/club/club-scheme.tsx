"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { CMS_SCHEME_EVENT, readCmsScheme } from "@/components/admin/cms-scheme";
import { CLUB_SCHEME_COOKIE, type ClubScheme } from "@/lib/club/scheme";

/**
 * Light, dark or like the device. Members choose it for this browser; it travels in a cookie of /members, so the server
 * already renders the right row of colours and nothing flashes. The club administration inside the CMS follows the
 * CMS setting instead.
 */
const Context = createContext<{ scheme: ClubScheme; setScheme: (value: ClubScheme) => void } | null>(null);

export function ClubSchemeProvider({ initial, children }: { initial: ClubScheme; children: ReactNode }) {
  const [scheme, setNow] = useState(initial);
  const setScheme = useCallback((value: ClubScheme) => {
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${CLUB_SCHEME_COOKIE}=${value}; Path=/members; Max-Age=${value === "auto" ? 0 : 31536000}; SameSite=Lax${secure}`;
    setNow(value);
  }, []);
  const value = useMemo(() => ({ scheme, setScheme }), [scheme, setScheme]);
  return <Context value={value}>{children}</Context>;
}

/** `known` is what the server has read from the cookie of the CMS, so nothing flashes there either. */
export function useClubScheme(known: ClubScheme = "auto"): {
  scheme: ClubScheme;
  setScheme?: (value: ClubScheme) => void;
} {
  const own = useContext(Context);
  const [cms, setCms] = useState<ClubScheme>(known);
  useEffect(() => {
    if (own) return;
    const read = () => setCms(readCmsScheme());
    read();
    window.addEventListener(CMS_SCHEME_EVENT, read);
    return () => window.removeEventListener(CMS_SCHEME_EVENT, read);
  }, [own]);
  return own ?? { scheme: cms };
}
