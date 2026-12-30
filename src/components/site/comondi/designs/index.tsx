"use client";

import dynamic from "next/dynamic";
import type { StageDesign } from "@/lib/comondi-designs";
import type { DesignModule, DesignSectionProps, DesignShellProps } from "./contract";

/**
 * Only the chosen design is downloaded: its code, its stylesheet and its typefaces. The import() calls stand inside
 * dynamic() because Next.js reads them there to name the files in the document.
 */
export const stageDesigns: Record<StageDesign, DesignModule> = {
  gipfel: {
    Shell: dynamic<DesignShellProps>(() => import("./gipfel").then(module => module.Shell)),
    Section: dynamic<DesignSectionProps>(() => import("./gipfel").then(module => module.Section)),
  },
  miniwelten: {
    Shell: dynamic<DesignShellProps>(() => import("./miniwelten").then(module => module.Shell)),
    Section: dynamic<DesignSectionProps>(() => import("./miniwelten").then(module => module.Section)),
  },
  kugelbahn: {
    Shell: dynamic<DesignShellProps>(() => import("./kugelbahn").then(module => module.Shell)),
    Section: dynamic<DesignSectionProps>(() => import("./kugelbahn").then(module => module.Section)),
  },
};

/** Fetches a design ahead of the switch, so the page changes at once instead of standing empty while it loads. */
export const preloadDesign: Record<StageDesign, () => Promise<unknown>> = {
  gipfel: () => import("./gipfel"),
  miniwelten: () => import("./miniwelten"),
  kugelbahn: () => import("./kugelbahn"),
};
