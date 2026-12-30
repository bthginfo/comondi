import type { ReactNode } from "react";
import { CoachTheme } from "@/components/coach/coach-ui";
import { cmsBrand } from "@/lib/cms-accent";
import { getDraftConfig } from "@/lib/db";

/** The shirts wear the colours of the draft, like the frame of the workspace around them. */
export default async function Layout({ children }: { children: ReactNode }) {
  return <CoachTheme brand={cmsBrand(await getDraftConfig().catch(() => undefined))}>{children}</CoachTheme>;
}
