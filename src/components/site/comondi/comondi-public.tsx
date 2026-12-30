"use client";

import dynamic from "next/dynamic";
import { useId, type CSSProperties } from "react";
import { cmsAppearanceCss } from "@/lib/cms-appearance";
import { ConsentLoader } from "../consent-loader";
import { ContentLink, SiteInteractionContext } from "../editable";
import { FixedParts } from "../fixed-parts";
import { PageHeadingProvider, SectionHeadingProvider } from "../heading-level";
import type { SiteViewProps } from "../site-view";
import type { Section } from "@/lib/types";
import { siteStyleAttributes } from "@/lib/site-style";
import { ComondiSection, ComondiSite } from "./comondi";

// Sections of the general renderer load on demand, together with the drawings of the icons the page names.
const GenericSection = dynamic(() => import("./generic-section").then(module => module.GenericSection));
const publicInteraction = { isolated: false, clientAnchors: true };

/** The public brand loads without the template's other design variants and editor surfaces. */
export function ComondiPublicSite(
  props: Pick<SiteViewProps, "page" | "site" | "cartHref" | "translations" | "consent" | "icons">,
) {
  const appearanceId = useId();
  const appearance = cmsAppearanceCss(appearanceId, props.page.sections);
  const firstHeadingId =
    props.page.sections.find(section => section.visible && section.content.heading.trim())?.id || null;
  // Choices from the CMS design area (fonts, type size …); without a choice nothing is added.
  const styleChoices = siteStyleAttributes(props.site.theme);
  const style = {
    "--ws-ink": "#eef0f8",
    "--ws-paper": props.site.theme.background,
    "--ws-accent": props.site.theme.accent,
    "--font-body": "'Manrope Variable',sans-serif",
    "--ws-radius": "24px",
    ...styleChoices.vars,
  } as CSSProperties;
  const fallback = (section: Section) => (
    <SectionHeadingProvider key={section.id} sectionId={section.id}>
      {section.type === "richtext" ? (
        <ComondiSection section={{ ...section, type: "comondi-legal" }} site={props.site} />
      ) : (
        <GenericSection section={section} site={props.site} icons={props.icons} />
      )}
    </SectionHeadingProvider>
  );
  return (
    <SiteInteractionContext.Provider value={publicInteraction}>
      <PageHeadingProvider firstSectionId={firstHeadingId}>
        <div
          className="ws-site comondi-site-root"
          lang="de"
          style={style}
          data-cms-style-scope={appearanceId}
          {...styleChoices.data}
        >
          {appearance && <style>{appearance}</style>}
          <ContentLink className="ws-skip-link" href="#hauptinhalt">
            Zum Inhalt springen
          </ContentLink>
          <ComondiSite {...props} fallback={fallback} />
          <ConsentLoader site={props.site} language="de" published={props.consent} />
        </div>
      </PageHeadingProvider>
      <FixedParts />
    </SiteInteractionContext.Provider>
  );
}
