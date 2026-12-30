"use client";

// Typefaces and the measures of the shared sections in this design.
import "@/styles/variant-showcase.css";
import { useMemo, type CSSProperties } from "react";
import { Plus } from "lucide-react";
import { useAdminLanguage } from "@/components/admin/admin-language";
import { inkOn, letteringOn, lightTone, nightTone } from "@/lib/design-tones";
import { paletteFor } from "@/lib/theme";
import type { ColorPalette, Section } from "@/lib/types";
import { SectionHeadingProvider } from "../../heading-level";
import { familyOf } from "../kit/families";
import { MorphScope, PageChange } from "../kit/morph";
import type { ModernSiteProps } from "../types";
import { ShowcaseFooter } from "./footer";
import { ShowcaseHeader, ShowcaseThumbs } from "./header";
import { ShowcaseLayers, ShowcaseWipe } from "./layers";
import { ShowcaseLine } from "./line";
import { ShowcaseStage } from "./stage";
import styles from "./showcase.module.css";

/** The colours of the street, from the two brand colours of the website. */
function streetColors(palette: ColorPalette): CSSProperties {
  const wallInk = inkOn(palette.primary, { primary: palette.text, background: palette.background });
  return {
    "--wall": palette.primary,
    "--wall-ink": wallInk,
    "--night": nightTone(palette.primary),
    "--glow": palette.accent,
    "--glow-ink": inkOn(palette.accent, palette),
    "--lamplight": lightTone(palette.accent),
    "--lettering": letteringOn(palette.primary, palette.accent, wallInk),
    // Filled buttons on calm sections, header and footer; coloured surfaces bring their own pair (showcase.module.css).
    "--button": palette.accent,
    "--button-ink": inkOn(palette.accent, palette),
  } as CSSProperties;
}

/** Design 6, "Schaufenster": a walk along the lit windows of one business. */
export function ShowcaseSite(props: ModernSiteProps) {
  const { page, site, editable, selectedSectionId, onSectionSelect, onSectionChange, renderAs } = props;
  const { t } = useAdminLanguage();
  const Main = editable ? "div" : "main";
  const palette = paletteFor(site, 6);
  const colors = useMemo(() => streetColors(palette), [palette]);
  const sections = page.sections.filter(section => section.visible || editable);
  const first = sections.find(section => section.visible);
  const opens = first !== undefined && familyOf(first.type) === "hero";
  const logo = site.theme.logo;
  const lettering = opens && page.slug === "" && !(logo?.url && logo.showName === false);
  const render = (section: Section) => {
    const own = {
      section,
      site,
      editable,
      selected: selectedSectionId === section.id,
      onSelect: () => onSectionSelect?.(section.id),
      onChange: onSectionChange,
    };
    const family = familyOf(section.type);
    if (family === "hero") return <ShowcaseStage {...own} page={page} lettering={lettering && section === first} />;
    if (family === "services" && section.content.items?.length) return <ShowcaseLayers {...own} />;
    if (family === "project-stage" && section.content.items?.length) return <ShowcaseWipe {...own} />;
    if (family === "steps" && section.content.items?.length) return <ShowcaseLine {...own} />;
    return renderAs(section, family);
  };
  return (
    <div className={styles.street} data-street="" style={colors}>
      <MorphScope page={page} active={!editable}>
        <ShowcaseHeader site={site} page={page} editable={editable} opening={lettering} />
        <PageChange active={!editable} key={page.id}>
          <Main
            data-site-main={editable ? "" : undefined}
            role={editable ? "region" : undefined}
            aria-label={editable ? t("Seitenvorschau: {page}", { page: page.title }) : undefined}
            className={opens ? undefined : styles.arrival}
            id="hauptinhalt"
            tabIndex={editable ? undefined : -1}
          >
            {sections.map(section => (
              <SectionHeadingProvider key={section.id} sectionId={section.id}>
                {render(section)}
              </SectionHeadingProvider>
            ))}
            {editable && !page.sections.length && (
              <div className="ws-empty-page">
                <Plus size={32} aria-hidden="true" />
                <p>{t("Diese Seite wartet auf ihren ersten Abschnitt.")}</p>
                <span>{t("Wählen Sie einen Abschnitt aus der Bibliothek.")}</span>
              </div>
            )}
          </Main>
        </PageChange>
        <ShowcaseFooter site={site} editable={editable} />
        <ShowcaseThumbs site={site} editable={editable} />
      </MorphScope>
    </div>
  );
}
