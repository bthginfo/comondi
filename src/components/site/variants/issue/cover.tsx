"use client";

import { ArrowUpRight } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import type { ContentItem, PageContent } from "@/lib/types";
import { ContentLink, EditableImage } from "../../editable";
import { OpeningStatus } from "../../opening-status";
import { useSiteLanguage } from "../../site-language";
import { useBindings } from "../kit/bindings";
import { MorphSource, MorphTarget } from "../kit/morph";
import { SectionShell } from "../kit/shell";
import type { VariantSectionProps } from "../types";
import { fitCover, fitOpening } from "./fit";
import { pictureKind, postSheet, sectionSheet, sheet, themeSheet, type PictureKind } from "./paper";
import styles from "./issue.module.css";

/**
 * The cover: two sheets of paper. The title stands on the first one and stays; the second one slides over it with the
 * next line of the page, and the subject that stands on its edge grows across the title.
 */
function CoverSheets({
  kind,
  small,
  lead,
  live,
  style,
  upper,
  lower,
  title,
  picture,
  children,
}: {
  kind: PictureKind;
  small?: boolean;
  /** The newest story: its title leads to it as well as the button. */
  lead?: boolean;
  /** Growing while scrolling: on the website, not on the canvas of the CMS. */
  live: boolean;
  style: CSSProperties;
  upper: CSSProperties;
  lower: CSSProperties;
  title: ReactNode;
  picture: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      className={styles.cover}
      data-kind={kind}
      data-small={small || undefined}
      data-lead={lead || undefined}
      data-live={live || undefined}
      style={{ ...upper, ...style }}
    >
      <div className={styles.coverTitle}>{title}</div>
      <div className={styles.coverNext} style={lower}>
        {picture && <div className={styles.coverPicture}>{picture}</div>}
        <div className={styles.coverText}>{children}</div>
      </div>
    </div>
  );
}
const other = (index: number) => (((index % 5) + 5) % 5 === 1 ? 0 : 1);

/** The opening of a page: title, picture and first action of the section itself. */
export function IssueOpening(props: VariantSectionProps & { page: PageContent }) {
  const { section, site, editable, page } = props;
  const b = useBindings(props);
  const { language } = useSiteLanguage();
  const d = section.design;
  const start = page.slug === "";
  const compact = d.heroLayout === "compact" || (!b.c.image?.src && !editable);
  const kind = compact ? "none" : b.c.image?.src ? pictureKind(b.c.image) : "print";
  const tone = themeSheet(d.theme);
  const status = b.c.liveStatus && site.openingHours.length > 0;
  return (
    <SectionShell {...props} className={styles.shell}>
      <CoverSheets
        kind={kind}
        small={!start}
        live={!editable}
        style={start ? fitCover(b.c.heading) : fitOpening(b.c.heading)}
        upper={sectionSheet(d, tone)}
        lower={
          {
            ...sheet(start ? other(tone) : tone),
            ...(start ? {} : { "--surface": "var(--sheet)", "--ink": "var(--sheet-ink)" }),
          } as CSSProperties
        }
        title={b.heading(styles.giant)}
        picture={
          kind !== "none" && (
            <MorphTarget slug={page.slug}>
              {b.image(styles.fill, {
                priority: true,
                sizes: kind === "field" ? "(max-width: 700px) 280vw, 100vw" : "(max-width: 700px) 90vw, 46vw",
              })}
            </MorphTarget>
          )
        }
      >
        <div>
          {b.text("subheading", "p", styles.claim)}
          {b.text("text", "p", b.c.subheading ? styles.words : styles.claim)}
        </div>
        <div>
          {b.actions(styles.actions)}
          {(status || b.items.some(item => item.title)) && (
            <ul className={styles.facts}>
              {status && (
                <li>
                  <OpeningStatus rows={site.openingHours} language={language} editable={editable} />
                </li>
              )}
              {b.items.map(
                (item, index) => item.title && <li key={item.id}>{b.itemText(item, index, "title", "span")}</li>,
              )}
            </ul>
          )}
          {kind !== "none" && b.c.caption && b.text("caption", "p", styles.note)}
        </div>
      </CoverSheets>
    </SectionShell>
  );
}

/** The newest post as the cover of the magazine. The heading of the section says what the magazine is about. */
export function LeadStory({ lead, ...props }: VariantSectionProps & { lead: ContentItem }) {
  const { editable } = props;
  const b = useBindings(props);
  const { say } = useSiteLanguage();
  const kind = pictureKind(lead.image);
  const tone = postSheet(lead);
  return (
    <CoverSheets
      kind={kind}
      lead
      live={!editable}
      style={fitCover(lead.title)}
      upper={sheet(tone)}
      lower={sheet(other(tone))}
      title={
        <h2 className={styles.giant}>
          <ContentLink href={lead.href} editable={editable} transitionTypes={["forward"]}>
            {lead.title}
          </ContentLink>
        </h2>
      }
      picture={
        lead.image?.src && (
          <MorphSource href={lead.href} itemId={lead.id}>
            <EditableImage
              image={lead.image}
              className={styles.fill}
              priority
              sizes={kind === "field" ? "(max-width: 700px) 280vw, 100vw" : "(max-width: 700px) 90vw, 46vw"}
            />
          </MorphSource>
        )
      }
    >
      <div>
        {b.heading(styles.claim)}
        {b.text("text", "p", styles.words)}
      </div>
      {lead.text && <p className={`${styles.words} ${styles.excerpt}`}>{lead.text}</p>}
      <div className={`ws-actions ${styles.actions}`}>
        <ContentLink
          href={lead.href}
          editable={editable}
          className="ws-button ws-button-primary"
          transitionTypes={["forward"]}
        >
          {say("Titelgeschichte lesen", "Read the cover story")}
          <ArrowUpRight size={20} aria-hidden="true" />
        </ContentLink>
      </div>
    </CoverSheets>
  );
}
