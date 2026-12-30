import type { ReactNode } from "react";
import { CoachAppearance } from "@/components/coach/coach-appearance";
import "../../cms-font";

/** The Coach Studio is set in the face of the CMS. The member area around it brings its own (club-font.ts). */
export default function Layout({ children }: { children: ReactNode }) {
  return <CoachAppearance>{children}</CoachAppearance>;
}
