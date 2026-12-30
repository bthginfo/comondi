"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { WebsiteContent } from "@/lib/types";

/**
 * What the areas of the CMS know about the website itself: the draft, for miniatures and for names of pages, and the
 * way into the editor. The frame provides it once around its main part; an area works without it and then leaves the
 * miniatures out.
 */
export interface SiteContextValue {
  content: WebsiteContent;
  published?: WebsiteContent;
  /** Opens a page in the editor. */
  openPage?: (pageId: string) => void;
}

const SiteContext = createContext<SiteContextValue | null>(null);

export function SiteContentProvider({ children, ...value }: SiteContextValue & { children: ReactNode }) {
  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export function useSiteContent() {
  return useContext(SiteContext);
}
