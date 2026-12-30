"use client";

import type { CSSProperties } from "react";
import type { Section, SiteConfig } from "@/lib/types";
import { comondiMotion } from "@/lib/comondi-motion";
import type { StageDesign } from "@/lib/comondi-designs";
import { planetWorld } from "@/lib/comondi-sections";
import { SectionHeadingProvider, useSectionHeadingLevel } from "../../heading-level";
import type { VariantSiteProps } from "../../variants/types";
import { stageDesigns } from "./index";
import type { DesignMotion, DesignPage, DesignShellProps } from "./contract";

/** Kind of page for the stylesheets of all designs. */
export const pageType = (slug: string) =>
  slug.startsWith("leistungen/") ? "service" : slug.startsWith("aktuelles/") ? "article" : slug || "home";

/** The world of a service page: it colours the page and chooses its picture. */
export const pageWorld = (sections: Section[]) => {
  const opening = sections.find(section => section.type === "comondi-planet-hero");
  return opening ? planetWorld(opening.design.comondiPlanet) : undefined;
};

/**
 * Attributes of a <section>: id and CMS markers as in every co:mondi section, plus the colours chosen in the CMS. Only
 * chosen values are set, so a design writes var(--s-ink, <own colour>). --s-columns, --s-radius and --s-scale always
 * carry the values of the section settings.
 */
export function sectionFrame(section: Section, editable: boolean, selected: boolean, onSelect?: () => void) {
  const d = section.design;
  const items = section.content.items?.length || 0;
  return {
    id: section.anchor || section.id,
    "data-section-id": section.id,
    "data-section": section.id,
    "data-section-type": section.type,
    "data-cm-entrance": d.animation,
    "data-cm-spacing": d.spacing,
    "data-cm-width": d.width,
    "data-cm-align": d.align,
    "data-cm-ground": d.background ? "own" : undefined,
    className: [selected && "ws-section-selected", !section.visible && "ws-section-hidden"].filter(Boolean).join(" "),
    style: {
      "--s-columns": Math.min(d.columns, Math.max(items, 1)),
      "--s-radius": `${d.radius}px`,
      "--s-scale": d.fontScale,
      ...(d.background ? { "--s-ground": d.background, backgroundColor: d.background } : {}),
      ...(d.textColor ? { "--s-ink": d.textColor } : {}),
      ...(d.accentColor ? { "--s-accent": d.accentColor } : {}),
      ...(d.cardBackground ? { "--s-panel": d.cardBackground } : {}),
      ...(d.buttonBackground ? { "--s-button": d.buttonBackground } : {}),
      ...(d.buttonTextColor ? { "--s-button-ink": d.buttonTextColor } : {}),
    } as CSSProperties,
    onClick: editable ? onSelect : undefined,
    onFocusCapture: editable ? onSelect : undefined,
  };
}

/** Jump marks of the former website that links and search results still use. */
export function anchorAliases(section: Section): string[] {
  if (section.type === "comondi-worlds" && section.anchor === "welten") return ["topics"];
  if (section.type === "comondi-culture" && section.anchor === "haltung") return ["way-to-success", "attitude-of-mind"];
  if (section.type === "comondi-cta" && section.anchor === "naechster-schritt") return ["kontakt"];
  return [];
}
const aliasStyle: CSSProperties = { position: "absolute", top: 0, left: 0, width: 1, height: 1, overflow: "hidden" };

const canvasPage: DesignPage = { type: "home", slug: "", id: "section", sections: [] };

/** One section in a design of this folder, on the page and in the section library of the CMS. */
export function DesignSection({
  design,
  section,
  site,
  page,
  first = false,
  editable = false,
  selected = false,
  paused = false,
  onSelect,
  onChange,
}: {
  design: StageDesign;
  section: Section;
  site: SiteConfig;
  page?: DesignPage;
  first?: boolean;
  editable?: boolean;
  selected?: boolean;
  paused?: boolean;
  onSelect?: () => void;
  onChange?: (section: Section) => void;
}) {
  const level = useSectionHeadingLevel(section.id);
  const View = stageDesigns[design].Section;
  return (
    <View
      section={section}
      site={site}
      page={page ?? canvasPage}
      standalone={!page}
      first={first}
      editable={editable}
      level={level}
      motion={designMotion(site, editable, paused)}
      frame={sectionFrame(section, editable, selected, onSelect)}
      anchors={anchorAliases(section).map(id => (
        <span key={id} id={id} style={aliasStyle} aria-hidden="true" />
      ))}
      onChange={onChange}
    />
  );
}

function designMotion(site: SiteConfig, editable: boolean, paused: boolean): DesignMotion {
  const settings = comondiMotion(site.comondiMotion);
  return {
    settings,
    scenes: settings.enabled && !editable && !paused,
    feedback: settings.enabled && settings.interactionFeedback && !editable,
    paused,
  };
}

/**
 * The privacy page gets its notes on statistics and newsletter from the website itself, as plain text sections
 * (published-page.tsx). They continue the legal text of the design: one more clause with its own jump mark.
 */
function asClause(section: Section): Section {
  const { heading, text, ...content } = section.content;
  return {
    ...section,
    type: "comondi-legal",
    content: {
      ...content,
      heading: "",
      text: "",
      items: [{ id: `${section.id}-text`, title: heading, text: text ?? "" }],
    },
  };
}

/** A page in one of the designs of this folder. */
export function DesignSite({
  design,
  page,
  site,
  editable = false,
  selectedSectionId,
  onSectionSelect,
  onSectionChange,
  fallback,
  paused,
  onToggleMotion,
}: VariantSiteProps & {
  design: StageDesign;
  paused: boolean;
  onToggleMotion: () => void;
}) {
  const { Shell } = stageDesigns[design];
  const sections = page.sections
    .filter(section => section.visible || editable)
    .map(section => (section.type === "richtext" && !editable ? asClause(section) : section));
  const world = pageWorld(sections);
  const parent = site.navigation.find(link => link.href !== "/" && `/${page.slug}`.startsWith(`${link.href}/`));
  const designPage: DesignPage = { type: pageType(page.slug), slug: page.slug, id: page.id, world, parent, sections };
  const motion = designMotion(site, editable, paused);
  const palette = site.theme.palettes?.[site.designVariant || 1];
  return (
    <Shell
      site={site}
      page={designPage}
      editable={editable}
      motion={motion}
      onToggleMotion={onToggleMotion}
      Main={editable ? "div" : "main"}
      mainProps={{
        id: "hauptinhalt",
        tabIndex: editable ? undefined : -1,
        ...(editable ? { "data-site-main": "" } : {}),
      }}
      rootProps={
        {
          id: "seitenanfang",
          "data-cm-page": designPage.type,
          "data-cm-design": design,
          "data-cm-world": world,
          "data-cm-motion": motion.scenes ? "on" : "off",
          "data-cm-feedback": motion.feedback ? "on" : "off",
          "data-cm-editable": editable ? "true" : undefined,
          style: {
            "--site-accent": palette?.accent || site.theme.accent,
            "--site-radius": `${site.theme.radius}px`,
          },
        } as DesignShellProps["rootProps"]
      }
    >
      {sections.map((section, index) =>
        section.type.startsWith("comondi-") ? (
          <SectionHeadingProvider key={`${page.id}-${section.id}`} sectionId={section.id}>
            <DesignSection
              design={design}
              section={section}
              site={site}
              page={designPage}
              first={index === 0}
              editable={editable}
              selected={selectedSectionId === section.id}
              paused={paused}
              onSelect={() => onSectionSelect?.(section.id)}
              onChange={onSectionChange}
            />
          </SectionHeadingProvider>
        ) : (
          fallback(section)
        ),
      )}
    </Shell>
  );
}
