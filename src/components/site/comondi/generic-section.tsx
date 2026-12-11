"use client";

import type { Section, SiteConfig } from "@/lib/types";
import { PageIconsContext, type PageIcons } from "../content-icon";
import { SectionRenderer } from "../site-view";

/** A section of the general renderer on a co:mondi page. It draws the icons the page names from `icons`
 * (src/lib/page-icons.ts) instead of loading the whole icon set. */
export function GenericSection({ section, site, icons }: { section: Section; site: SiteConfig; icons?: PageIcons }) {
  return (
    <PageIconsContext.Provider value={icons}>
      <SectionRenderer section={section} site={site} />
    </PageIconsContext.Provider>
  );
}
