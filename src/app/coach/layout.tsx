import type { Metadata } from "next";
import type { ReactNode } from "react";
import { CoachAppearance } from "@/components/coach/coach-appearance";
import { cmsViewport } from "@/lib/server/cms-appearance";
import "../cms-font";

export const metadata: Metadata = {
  title: "Coach Studio",
  robots: { index: false, follow: false },
};
export const generateViewport = cmsViewport;
export const dynamic = "force-dynamic";

export default function Layout({ children }: { children: ReactNode }) {
  return <CoachAppearance>{children}</CoachAppearance>;
}
