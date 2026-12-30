"use client";

import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import type { ContentItem, PageContent, Section } from "@/lib/types";
import { ContentLink, EditableImage } from "../../editable";
import { useSiteLanguage } from "../../site-language";
import { useBindings } from "../kit/bindings";
import { MorphSource, MorphTarget } from "../kit/morph";
import { SectionShell } from "../kit/shell";
import type { VariantSectionProps } from "../types";
import { fitOpening, fitStory } from "./fit";
import { pictureKind, postSheet, sheet } from "./paper";
import styles from "./issue.module.css";

/** Minutes a quiet reader needs, from the words of all sections below the opening. */
function readingMinutes(sections: readonly Section[]) {
  const words = sections
    .flatMap(({ content: c }) => [
      c.heading,
      c.subheading,
      c.text,
      c.quote,
      ...(c.items ?? []).flatMap(item => [item.title, item.text, ...(item.details ?? [])]),
    ])
    .join(" ")
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / 190));
}

/** The first page of an article: the sheet of the post, its title as large as the page allows and the picture on the edge. */
export function ArticleOpening(props: VariantSectionProps & { page: PageContent }) {
  const { section, editable, page } = props;
  const b = useBindings(props);
  const { say } = useSiteLanguage();
  const kind = pictureKind(b.c.image);
  const minutes = readingMinutes(page.sections.filter(entry => entry !== section && entry.id !== section.id));
  return (
    <SectionShell {...props} className={styles.opening} style={sheet((page.post?.order ?? 0) + 1)}>
      <div className={styles.openingText} data-kind={kind} style={fitOpening(b.c.heading)}>
        {b.heading(styles.giant)}
        <div className={styles.openingLead}>
          {b.text("text", "p", styles.claim)}
          <ul className={styles.byline}>
            {(b.c.subheading ?? "")
              .split(" · ")
              .filter(Boolean)
              .map(part => (
                <li key={part}>{part}</li>
              ))}
            <li>{say(`${minutes} Min. Lesezeit`, `${minutes} min read`)}</li>
          </ul>
        </div>
      </div>
      {kind !== "none" && (
        <div className={styles.openingPicture} data-kind={kind}>
          <MorphTarget slug={page.slug}>
            {b.image(styles.fill, {
              priority: true,
              sizes: kind === "object" ? "(max-width: 700px) 80vw, 40vw" : "100vw",
            })}
          </MorphTarget>
        </div>
      )}
      {editable && <p className={styles.help}>{b.c.primaryLabel}</p>}
    </SectionShell>
  );
}

/**
 * The text. Beside it the colour of the article unrolls like paper from a roll: it reaches as far down the screen as
 * somebody has read. On phones the same strip runs along the lower edge of the header.
 */
export function Reading({ page, live, children }: { page: PageContent; live: boolean; children: ReactNode }) {
  return (
    <div className={styles.reading} data-live={live || undefined} style={sheet((page.post?.order ?? 0) + 1)}>
      <div className={styles.roll} aria-hidden="true">
        <span>{page.title}</span>
      </div>
      <div className={styles.readingText}>{children}</div>
    </div>
  );
}

/** What to read next, already on its own paper. */
export function NextStory({
  next,
  back,
  editable,
}: {
  next?: ContentItem;
  back?: { label: string; href: string };
  editable?: boolean;
}) {
  const { say } = useSiteLanguage();
  const kind = pictureKind(next?.image);
  return (
    <aside className={styles.next} aria-label={say("Weiterlesen", "Read on")}>
      {next && (
        <article
          className={styles.story}
          data-kind={kind}
          data-span={12}
          style={{ ...sheet(postSheet(next)), ...fitStory(next.title, 12, kind === "none") }}
        >
          <div className={styles.storySheet}>
            {kind !== "none" && (
              <div className={styles.storyPicture}>
                <MorphSource href={next.href} itemId={next.id}>
                  <EditableImage
                    image={next.image}
                    className={styles.fill}
                    sizes={kind === "object" ? "(max-width: 700px) 60vw, 26vw" : "100vw"}
                  />
                </MorphSource>
              </div>
            )}
            <div className={styles.storyText}>
              <p className={styles.nextLabel}>{say("Als Nächstes lesen", "Read next")}</p>
              <h2 className={styles.storyTitle}>
                <ContentLink
                  href={next.href}
                  editable={editable}
                  className={styles.whole}
                  transitionTypes={["forward"]}
                >
                  {next.title}
                </ContentLink>
              </h2>
              {next.text && <p className={styles.storyWords}>{next.text}</p>}
            </div>
          </div>
        </article>
      )}
      {back && (
        <div className={styles.all}>
          <ContentLink href={back.href} editable={editable} className="ws-text-button" transitionTypes={["back"]}>
            <ArrowLeft size={20} aria-hidden="true" />
            {back.label}
          </ContentLink>
        </div>
      )}
    </aside>
  );
}
