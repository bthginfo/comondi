"use client";

import { useMemo } from "react";
import { equal } from "@/lib/publication-changes";
import type { SiteModules } from "@/lib/types";
import { useSiteContent } from "../area/site-context";

/**
 * Whether the website still shows another state of this part than the one that is written here. The database may give
 * the keys back in another order, so the contents are compared and not their text.
 */
export function useUnpublished<Name extends keyof SiteModules>(name: Name, value: SiteModules[Name]) {
  const live = useSiteContent()?.published?.config.modules?.[name];
  return useMemo(() => !equal(live ?? null, value ?? null), [live, value]);
}
