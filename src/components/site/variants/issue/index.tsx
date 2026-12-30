"use client";

// Typefaces and the measures of the shared sections in this design.
import "@/styles/variant-issue.css";
import { useMemo, type CSSProperties } from "react";
import { Plus } from "lucide-react";
import { useAdminLanguage } from "@/components/admin/admin-language";
import { inkOn, nightTone, paperTones } from "@/lib/design-tones";
import { paletteFor } from "@/lib/theme";
import type { ColorPalette, Section } from "@/lib/types";
import { SectionHeadingProvider } from "../../heading-level";
import { familyOf } from "../kit/families";
import { MorphScope, PageChange } from "../kit/morph";
import type { ModernSiteProps } from "../types";
import { ArticleOpening, NextStory, Reading } from "./article";
import { IssueOpening } from "./cover";
import { IssueFooter } from "./footer";
import { IssueHeader } from "./header";
import { pile, postSheet, sectionSheet, sheet, themeSheet } from "./paper";
import { IssuePosts, IssueSheets, IssueStrips } from "./stories";
import styles from "./issue.module.css";

/** The pile of papers of the website, its ink, and the pale sheet that carries quiet sections. */
function pageColors(palette: ColorPalette): CSSProperties {
  const papers = paperTones(palette);
  const night = nightTone(palette.primary);
  return {
    ...pile(papers),
    "--night": night,
    "--night-ink": inkOn(night, { primary: "#ffffff", background: palette.background }),
    // Shared sections: "light" lies on the pale sheet, "soft" on the paper of the website itself.
    "--ws-paper": papers[0].pale,
    "--ws-palette-surface": papers[0].background,
    "--ws-palette-text": papers[0].paleText,
    "--sheet": papers[0].pale,
    "--sheet-ink": papers[0].paleText,
  } as CSSProperties;
}

const posts = new Set<Section["type"]>(["blog-cards", "blog-editorial", "blog-list"]);
/** Works, projects and scenes: sheets of different size, each in its own colour. */
const sheets = new Set<Section["type"]>([
  "project-stage",
  "project-index",
  "case-deck",
  "scene-sequence",
  "scroll-story",
]);
/** Services, topics and fields: strips across the page. */
const strips = new Set<Section["type"]>(["services", "editorial-index"]);

/** Posts often repeat their title as the heading of the text. It already stands above it, as large as the page allows. */
const withoutEcho = (section: Section, title: string): Section =>
  section.content.heading?.trim() === title.trim()
    ? { ...section, content: { ...section.content, heading: "" } }
    : section;

/** Design 8, "Ausgabe": a pile of coloured paper. The subject stands still, the paper changes. */
export function IssueSite(props: ModernSiteProps) {
  const { page, site, editable, selectedSectionId, onSectionSelect, onSectionChange, renderAs } = props;
  const { t } = useAdminLanguage();
  const Main = editable ? "div" : "main";
  const palette = paletteFor(site, 8);
  const colors = useMemo(() => pageColors(palette), [palette]);
  const sections = page.sections.filter(section => section.visible || editable);
  const first = sections.find(section => section.visible);
  const article = page.post !== undefined && first !== undefined && familyOf(first.type) === "hero";
  const lead = first && posts.has(first.type) && first.id !== "blog-feed" ? first.content.items?.[0] : undefined;
  // The header lies on the same paper as the first sheet of the page.
  const top = article
    ? sheet(page.post!.order + 1)
    : lead
      ? sheet(postSheet(lead))
      : first && (familyOf(first.type) === "hero" || posts.has(first.type))
        ? sectionSheet(first.design, themeSheet(first.design.theme))
        : sheet(0);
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
    const items = section.content.items ?? [];
    if (family === "hero")
      return article && section === first ? (
        <ArticleOpening {...own} page={page} />
      ) : (
        <IssueOpening {...own} page={page} />
      );
    if (posts.has(section.type)) return <IssuePosts {...own} first={section === first} />;
    if (sheets.has(section.type) && items.length) return <IssueSheets {...own} />;
    if ((strips.has(section.type) || strips.has(family)) && items.length) return <IssueStrips {...own} />;
    return renderAs(section, family);
  };
  const place = (section: Section) => (
    <SectionHeadingProvider key={section.id} sectionId={section.id}>
      {render(section)}
    </SectionHeadingProvider>
  );
  return (
    <div className={styles.page} style={colors}>
      <MorphScope page={page} active={!editable}>
        <IssueHeader site={site} page={page} editable={editable} style={top} />
        <PageChange active={!editable} key={page.id}>
          <Main
            data-site-main={editable ? "" : undefined}
            role={editable ? "region" : undefined}
            aria-label={editable ? t("Seitenvorschau: {page}", { page: page.title }) : undefined}
            id="hauptinhalt"
            tabIndex={editable ? undefined : -1}
          >
            {article ? (
              <>
                {place(first)}
                <Reading page={page} live={!editable}>
                  {sections
                    .filter(section => section !== first)
                    .map(section => place(editable ? section : withoutEcho(section, page.title)))}
                </Reading>
                <NextStory
                  next={page.post?.next}
                  back={
                    first.content.primaryLabel && first.content.primaryHref
                      ? { label: first.content.primaryLabel, href: first.content.primaryHref }
                      : undefined
                  }
                  editable={editable}
                />
              </>
            ) : (
              sections.map(place)
            )}
            {editable && !page.sections.length && (
              <div className="ws-empty-page">
                <Plus size={32} aria-hidden="true" />
                <p>{t("Diese Seite wartet auf ihren ersten Abschnitt.")}</p>
                <span>{t("Wählen Sie einen Abschnitt aus der Bibliothek.")}</span>
              </div>
            )}
          </Main>
        </PageChange>
        <IssueFooter site={site} page={page} editable={editable} tone={1} />
      </MorphScope>
    </div>
  );
}
