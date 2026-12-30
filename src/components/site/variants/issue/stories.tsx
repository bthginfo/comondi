"use client";

import { ArrowUpRight, FileText } from "lucide-react";
import type { ReactNode } from "react";
import { useAdminLanguage } from "@/components/admin/admin-language";
import type { ContentItem, ImageValue } from "@/lib/types";
import { ContentLink, EditableImage } from "../../editable";
import { useSectionHeadingLevel } from "../../heading-level";
import { useSiteLanguage } from "../../site-language";
import { useBindings } from "../kit/bindings";
import { MorphSource } from "../kit/morph";
import { SectionShell } from "../kit/shell";
import type { VariantSectionProps } from "../types";
import { LeadStory } from "./cover";
import { fitOverview, fitStory } from "./fit";
import { pictureKind, postSheet, sectionSheet, sheet, themeSheet } from "./paper";
import styles from "./issue.module.css";

/**
 * Widths of the sheets in twelfths. Two to a row, the wide one now left, now right; what is left over at the end, and
 * every fifth story, takes the whole row. So one story fills the page as well as twelve do.
 */
export function spans(count: number): number[] {
  const list: number[] = [];
  let flip = false;
  while (list.length < count) {
    const left = count - list.length;
    if (left === 1 || (list.length % 5 === 4 && left !== 2)) list.push(12);
    else {
      list.push(...(flip ? [5, 7] : [7, 5]));
      flip = !flip;
    }
  }
  return list.slice(0, count);
}
const sizes = (span: number, kind: string) =>
  kind === "object" ? "(max-width: 700px) 60vw, 26vw" : `(max-width: 700px) 100vw, ${Math.round((span / 12) * 100)}vw`;

/** One story on its own sheet of paper. The whole sheet leads to it. */
function Story({
  id,
  span,
  tone,
  picture,
  title,
  image,
  children,
}: {
  id: string;
  span: number;
  tone: number;
  picture?: ImageValue;
  title: string;
  image: ReactNode;
  children: ReactNode;
}) {
  const kind = pictureKind(picture);
  return (
    <article
      className={styles.story}
      data-item-id={id}
      data-kind={kind}
      data-span={span}
      style={{ ...sheet(tone), ...fitStory(title, span, kind === "none") }}
    >
      <div className={styles.storySheet}>
        {kind !== "none" && <div className={styles.storyPicture}>{image}</div>}
        <div className={styles.storyText}>{children}</div>
      </div>
    </article>
  );
}

/** Posts of the magazine: on the start page the newest one is the cover, the others follow as a pile of sheets. */
export function IssuePosts(props: VariantSectionProps & { first: boolean }) {
  const { section, site, editable, first } = props;
  const b = useBindings(props);
  const { t } = useAdminLanguage();
  const { say } = useSiteLanguage();
  const level = useSectionHeadingLevel(section.id);
  const items = b.items;
  // Same rule as the shared feed (blog-feed.tsx): only the overview of all posts says that there are none yet.
  if (!editable && (!site.blog?.enabled || (!items.length && section.id !== "blog-feed"))) return null;
  const cover = first && section.id !== "blog-feed" ? items[0] : undefined;
  const list = cover ? items.slice(1) : items;
  const widths = spans(list.length);
  const Title = level === "h1" ? "h2" : "h3";
  return (
    <SectionShell
      {...props}
      className={styles.shell}
      style={sectionSheet(section.design, themeSheet(section.design.theme))}
    >
      {cover ? (
        <LeadStory {...props} lead={cover} />
      ) : (
        <header
          className={styles.intro}
          data-first={first || undefined}
          style={first ? fitOverview(b.c.heading) : undefined}
        >
          {b.heading(first ? styles.pageTitle : styles.title)}
          {b.text("text", "p", styles.words)}
        </header>
      )}
      {!items.length && (
        <div className={styles.empty}>
          <FileText size={30} strokeWidth={1.6} aria-hidden="true" />
          <Title className={styles.title}>
            {editable ? t("Noch keine Beiträge vorhanden.") : say("Noch keine Beiträge vorhanden.", "No articles yet.")}
          </Title>
          <p className={styles.words}>
            {editable
              ? t("Veröffentlichte Beiträge erscheinen hier automatisch.")
              : say("Schauen Sie gerne später wieder vorbei.", "Please check back later.")}
          </p>
        </div>
      )}
      {list.length > 0 && (
        <div className={styles.stories}>
          {list.map((item, index) => (
            <Story
              key={item.id}
              id={item.id}
              span={widths[index]}
              tone={postSheet(item)}
              picture={item.image}
              title={item.title}
              image={
                <MorphSource href={item.href} itemId={item.id}>
                  <EditableImage
                    image={item.image}
                    className={styles.fill}
                    sizes={sizes(widths[index], pictureKind(item.image))}
                  />
                </MorphSource>
              }
            >
              <Title className={styles.storyTitle}>
                <ContentLink
                  href={item.href}
                  editable={editable}
                  className={styles.whole}
                  transitionTypes={["forward"]}
                >
                  {item.title}
                </ContentLink>
              </Title>
              {item.text && <p className={styles.storyWords}>{item.text}</p>}
              {item.meta && <p className={styles.storyMeta}>{item.meta}</p>}
            </Story>
          ))}
        </div>
      )}
      {editable && items.length > 0 && (
        <p className={styles.help}>
          {t("Titel, Texte, Bilder und Veröffentlichungsstand dieser Beiträge bearbeiten Sie im Bereich „Beiträge“.")}
        </p>
      )}
      {b.c.primaryLabel && (
        <div className={styles.all}>
          <ContentLink
            href={b.c.primaryHref}
            editField="primaryHref"
            editable={editable}
            className="ws-button ws-button-primary"
            transitionTypes={["forward"]}
          >
            {b.c.primaryLabel}
            <ArrowUpRight size={20} aria-hidden="true" />
          </ContentLink>
        </div>
      )}
    </SectionShell>
  );
}

/** Works, projects and scenes of any section: the same sheets, editable in place. */
export function IssueSheets(props: VariantSectionProps) {
  const { section, editable } = props;
  const b = useBindings(props);
  const { say } = useSiteLanguage();
  const level = useSectionHeadingLevel(section.id);
  const widths = spans(b.items.length);
  const Title = level === "h1" ? "h2" : "h3";
  const base = themeSheet(section.design.theme);
  return (
    <SectionShell {...props} className={styles.shell} style={sectionSheet(section.design, base)}>
      {(b.c.heading || b.c.text || editable) && (
        <header className={styles.intro}>
          {b.heading(styles.title)}
          {b.text("text", "p", styles.words)}
        </header>
      )}
      <div className={styles.stories}>
        {b.items.map((item, index) => {
          const kind = pictureKind(item.image);
          const more = editable ? undefined : styles.whole;
          return (
            <Story
              key={item.id}
              id={item.id}
              span={widths[index]}
              tone={base + 1 + index}
              picture={item.image}
              title={item.title}
              image={
                <MorphSource href={item.href} itemId={item.id}>
                  {b.itemImage(item, index, styles.fill, { sizes: sizes(widths[index], kind) })}
                </MorphSource>
              }
            >
              {b.itemText(item, index, "title", Title, styles.storyTitle)}
              {b.itemText(item, index, "text", "p", styles.storyWords)}
              {b.details(item, index, styles.points)}
              {item.meta && b.itemText(item, index, "meta", "p", styles.storyMeta)}
              {b.itemLink(
                item,
                index,
                say("Ansehen", "View"),
                `ws-text-button ${more ?? ""}`,
                <ArrowUpRight size={20} aria-hidden="true" />,
                ["forward"],
              )}
            </Story>
          );
        })}
      </div>
      {(b.c.primaryLabel || b.c.secondaryLabel) && <div className={styles.all}>{b.actions(styles.actions)}</div>}
    </SectionShell>
  );
}

/** Topics, services and fields: every entry is a strip of paper across the page, one below the other. */
export function IssueStrips(props: VariantSectionProps) {
  const { section, editable } = props;
  const b = useBindings(props);
  const { say } = useSiteLanguage();
  const base = themeSheet(section.design.theme);
  return (
    <SectionShell {...props} className={styles.shell} style={sectionSheet(section.design, base)}>
      {(b.c.heading || b.c.text || editable) && (
        <header className={styles.intro}>
          {b.heading(styles.title)}
          {b.text("text", "p", styles.words)}
        </header>
      )}
      <div className={styles.strips}>
        {b.items.map((item: ContentItem, index) => (
          <article key={item.id} data-item-id={item.id} className={styles.strip} style={sheet(base + 2 + index)}>
            {b.itemText(item, index, "title", "h3", styles.stripTitle)}
            <div>
              {b.itemText(item, index, "text", "p", styles.words)}
              {b.details(item, index, styles.points)}
              {b.itemLink(
                item,
                index,
                say("Mehr dazu", "More"),
                `ws-text-button ${editable ? "" : styles.whole}`,
                <ArrowUpRight size={20} aria-hidden="true" />,
                ["forward"],
              )}
            </div>
          </article>
        ))}
      </div>
      {(b.c.primaryLabel || b.c.secondaryLabel) && <div className={styles.all}>{b.actions(styles.actions)}</div>}
    </SectionShell>
  );
}
