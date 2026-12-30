"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { AdminView } from "./admin-app";
import type { CmsScheme } from "./cms-scheme";

/**
 * What the frame shows before the workspace has its data: the layout reads it on the server, so the first picture is
 * already the finished frame of this website and this person (src/lib/server/cms-appearance.ts).
 */
export type WorkspaceOpening = {
  name: string;
  /** The address of the website, for the second line under its name. */
  siteUrl?: string;
  /** Name of the signed-in person, if the access has one. */
  person?: string;
  /** The areas this person sees with the modules of the draft. */
  areas: readonly AdminView[];
  /** Light or dark as chosen in this browser. */
  scheme: CmsScheme;
};

const Context = createContext<WorkspaceOpening | null>(null);

export function WorkspaceOpeningProvider({ value, children }: { value: WorkspaceOpening | null; children: ReactNode }) {
  return <Context value={value}>{children}</Context>;
}
export const useWorkspaceOpening = () => useContext(Context);
