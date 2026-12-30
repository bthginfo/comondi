import "server-only";
import type { ReactNode } from "react";
import { cmsBrand } from "@/lib/cms-accent";
import { cmsAppearance } from "@/lib/server/cms-appearance";
import { CoachTheme } from "./coach-ui";

/** Colours, titles and shirts of the website for the pages of the Coach Studio outside the CMS. */
export async function CoachAppearance({ children }: { children: ReactNode }) {
  const { config, style } = await cmsAppearance();
  return (
    <div style={{ display: "contents", ...style }}>
      <CoachTheme brand={cmsBrand(config)}>{children}</CoachTheme>
    </div>
  );
}
