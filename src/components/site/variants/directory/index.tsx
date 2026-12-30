"use client";

// Typefaces and the measures of the shared sections in this design.
import "@/styles/variant-directory.css";
import { useMemo, type CSSProperties } from "react";
import { Plus } from "lucide-react";
import { useAdminLanguage } from "@/components/admin/admin-language";
import { hintOn, inkOn, letteringOn, lineOn, nightTone, smallLineOn } from "@/lib/design-tones";
import { mixColors, paletteFor } from "@/lib/theme";
import type { ColorPalette, Section } from "@/lib/types";
import { SectionHeadingProvider } from "../../heading-level";
import { familyOf } from "../kit/families";
import { MorphScope, PageChange } from "../kit/morph";
import type { ModernSiteProps } from "../types";
import { DirectoryEntries } from "./entries";
import { DirectoryFooter } from "./footer";
import { DirectoryHeader } from "./header";
import { DirectoryList } from "./list";
import { DirectoryOpening, plainStart } from "./opening";
import { DirectorySentence } from "./sentence";
import styles from "./directory.module.css";

/** Paper, ink and the one colour of the directory, from the two brand colours of the website. */
function pageColors(palette: ColorPalette): CSSProperties {
  const night = nightTone(palette.primary);
  const nightInk = inkOn(night, { primary: "#ffffff", background: palette.background });
  const line = letteringOn(palette.background, palette.accent, palette.text);
  const lineInk = inkOn(line, { primary: palette.text, background: palette.background });
  const nightLine = lineOn(night, palette.accent, nightInk);
  const shade = mixColors(palette.background, palette.text, 0.055);
  const shadeLine = letteringOn(shade, palette.accent, palette.text);
  return {
    "--paper": palette.background,
    "--paper-ink": palette.text,
    "--shade": shade,
    "--shade-line": shadeLine,
    "--shade-small": smallLineOn(shade, shadeLine, palette.text),
    "--shade-hint": hintOn(shade, shadeLine),
    "--night": night,
    "--night-ink": nightInk,
    "--night-line": nightLine,
    "--night-hint": hintOn(night, nightLine),
    "--line": line,
    "--paper-small": smallLineOn(palette.background, line, palette.text),
    "--line-ink": lineInk,
    "--line-hint": hintOn(line, lineInk),
    "--paper-hint": hintOn(palette.background, line),
  } as CSSProperties;
}

/** Sections that show works, projects or scenes: giant lines with the picture in the middle. */
const lists = new Set<Section["type"]>(["project-stage", "project-index", "case-deck", "scene-sequence"]);
/** Sections that name services or fields of work: lines that open. */
const openings = new Set<Section["type"]>(["services", "editorial-index"]);

/** Design 7, "Verzeichnis": the page is an index. The line that counts grows wide and cuts into the picture. */
export function DirectorySite(props: ModernSiteProps) {
  const { page, site, editable, selectedSectionId, onSectionSelect, onSectionChange, renderAs } = props;
  const { t } = useAdminLanguage();
  const Main = editable ? "div" : "main";
  const palette = paletteFor(site, 7);
  const colors = useMemo(() => pageColors(palette), [palette]);
  const sections = page.sections.filter(section => section.visible || editable);
  const first = sections.find(section => section.visible);
  const opens = first !== undefined && (familyOf(first.type) === "hero" || first.type === "topic-search");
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
    const filled = Boolean(section.content.items?.length);
    if (family === "hero") return <DirectoryOpening {...own} page={page} />;
    if (section.type === "topic-search" && filled) return <DirectorySentence {...own} page={page} />;
    if (lists.has(section.type) && filled) return <DirectoryList {...own} />;
    if ((openings.has(section.type) || openings.has(family)) && filled) return <DirectoryEntries {...own} />;
    return renderAs(section, family);
  };
  return (
    <div className={styles.page} style={colors}>
      <MorphScope page={page} active={!editable}>
        <DirectoryHeader site={site} page={page} editable={editable} />
        <PageChange active={!editable} key={page.id}>
          <Main
            data-site-main={editable ? "" : undefined}
            role={editable ? "region" : undefined}
            aria-label={editable ? t("Seitenvorschau: {page}", { page: page.title }) : undefined}
            style={opens ? undefined : plainStart}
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
        <DirectoryFooter site={site} page={page} editable={editable} />
      </MorphScope>
    </div>
  );
}
