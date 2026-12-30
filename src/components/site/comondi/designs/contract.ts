import type { ComponentType, CSSProperties, HTMLAttributes, ReactNode } from "react";
import type { ComondiMotionSettings, Section, SiteConfig } from "@/lib/types";

/**
 * A design of its own: page frame (Shell) plus every co:mondi section (Section). Kosmos and Atlas share one markup and
 * two stylesheets; the designs in this folder have their own markup, so a layout is not bound to the older ones. Each
 * design loads on demand (./index.tsx) and reads the same CMS content.
 */
export interface DesignModule {
  Shell: ComponentType<DesignShellProps>;
  Section: ComponentType<DesignSectionProps>;
}

export interface DesignMotion {
  settings: ComondiMotionSettings;
  /** Scenes and transitions may move: allowed in the CMS and not paused by the visitor. Never in the canvas. Reduced
   * motion is checked where something starts (useReducedMotion), because the server does not know it. */
  scenes: boolean;
  /** Small answers to hover, press and drag are allowed by the CMS. */
  feedback: boolean;
  /** The visitor paused moving scenes (control in the footer and in the phone menu). */
  paused: boolean;
}

export interface DesignPage {
  /** home, service, article, or the slug of the page (leistungen, zusammenarbeit, ueber-uns, aktuelles, kontakt …). */
  type: string;
  slug: string;
  id: string;
  /** 0 Projekte & Prozesse, 1 Agile Transformation, 2 Hybride Zusammenarbeit, 3 KI; set on service pages. */
  world?: number;
  /** The page above this one in the navigation ("Leistungen" for a service page). */
  parent?: { href: string; label: string };
  /** Visible sections of the page (all of them in the CMS), for openings that tell the story of a later section. */
  sections: Section[];
}

export interface DesignShellProps {
  site: SiteConfig;
  page: DesignPage;
  editable: boolean;
  motion: DesignMotion;
  onToggleMotion: () => void;
  /** Goes on the outermost element of the Shell, together with the class of the design. */
  rootProps: HTMLAttributes<HTMLDivElement> & { style: CSSProperties };
  /** Goes on the element around the sections (main on the website, div in the CMS canvas). */
  mainProps: HTMLAttributes<HTMLElement>;
  Main: "main" | "div";
  /** The rendered sections. */
  children: ReactNode;
}

export interface DesignSectionProps {
  section: Section;
  site: SiteConfig;
  page: DesignPage;
  editable: boolean;
  motion: DesignMotion;
  level: "h1" | "h2";
  /** First section of the page: loads its picture with the page. */
  first: boolean;
  /** The section stands alone (section library of the CMS), outside a Shell: it brings the class with the colours and
   * typefaces of the design itself. */
  standalone: boolean;
  /** Goes on the <section> element: id, CMS markers, selection and the colours chosen in the CMS (see sectionFrame). */
  frame: HTMLAttributes<HTMLElement> & { style: CSSProperties };
  /** Older jump marks that still have to work. Render it as the first child of the <section>. */
  anchors: ReactNode;
  onChange?: (section: Section) => void;
}
