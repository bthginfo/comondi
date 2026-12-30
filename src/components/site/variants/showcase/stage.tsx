"use client";

import { useRef, type CSSProperties } from "react";
import type { PageContent } from "@/lib/types";
import { OpeningStatus } from "../../opening-status";
import { useSiteLanguage } from "../../site-language";
import { useBindings } from "../kit/bindings";
import { MorphTarget } from "../kit/morph";
import { sectionMeasures, SectionShell } from "../kit/shell";
import type { VariantSectionProps } from "../types";
import { fitName, fitTitle, useGather } from "./name";
import styles from "./showcase.module.css";

type StageProps = VariantSectionProps & {
  page: PageContent;
  /** Start page of a website without a picture logo: the name itself is the lettering on the window. */
  lettering: boolean;
};

/** The parts of the name. Drawn twice, on the wall and inside the window, so they change colour at the frame. */
function Lettering({ parts, className }: { parts: readonly string[]; className: string }) {
  return (
    <span className={className} aria-hidden="true">
      {parts.map((part, index) => (
        <span key={index} data-name-part={index}>
          {part}
        </span>
      ))}
    </span>
  );
}

/**
 * Layout names of the CMS as window shapes: "split" and "auto" a tall window, "portrait" an arch, "bento" a porthole,
 * "panorama" a band above the headline, "compact" the wall alone.
 */
const shapes: Record<string, string> = { portrait: "arch", bento: "round", panorama: "band", compact: "wall" };

/**
 * The opening of a page. On the start page a lit window at night: the wall in the brand colour, the picture behind the
 * pane, the name painted across both. On all other pages the headline takes the place of the name.
 */
export function ShowcaseStage(props: StageProps) {
  const { section, site, editable, page, lettering } = props;
  const b = useBindings(props);
  const { language } = useSiteLanguage();
  const stage = useRef<HTMLDivElement>(null);
  const d = section.design;
  const picture = Boolean(b.c.image?.src) || Boolean(editable);
  const shape = lettering ? "front" : picture ? (shapes[d.heroLayout ?? ""] ?? "pane") : "wall";
  const name = fitName(site.name);
  useGather(stage, lettering && !editable);
  return (
    <SectionShell
      {...props}
      className={styles.stageShell}
      style={
        {
          "--surface": d.background || (d.theme === "accent" ? "var(--ws-accent)" : "var(--wall)"),
          "--ink": d.textColor || (d.theme === "accent" ? "var(--ws-on-accent)" : "var(--wall-ink)"),
          ...sectionMeasures(d),
        } as CSSProperties
      }
    >
      <div
        ref={stage}
        className={`${styles.stage} ${lettering ? styles.front : styles.crossing}`}
        data-shape={shape}
        data-side={d.imageSide}
        data-empty={b.c.image?.src ? undefined : ""}
        data-parts={lettering ? name.parts.length : undefined}
        style={
          lettering
            ? ({
                "--stretch": `${name.stretch}%`,
                "--one": name.widths[0].toFixed(2),
                "--two": (name.widths[1] ?? 0.1).toFixed(2),
                "--step": name.step,
              } as CSSProperties)
            : fitTitle(b.c.heading)
        }
      >
        {shape !== "wall" && (
          <div className={styles.window}>
            <MorphTarget slug={page.slug}>
              {b.image(styles.fill, { priority: true, sizes: "(max-width: 900px) 100vw, 64vw" })}
            </MorphTarget>
            {lettering && <Lettering parts={name.parts} className={styles.reflected} />}
            {b.c.caption && b.text("caption", "p", styles.caption)}
          </div>
        )}
        {lettering && <Lettering parts={name.parts} className={styles.painted} />}
        {b.c.liveStatus && site.openingHours.length > 0 && (
          <div className={styles.sign}>
            <OpeningStatus rows={site.openingHours} language={language} editable={editable} />
          </div>
        )}
        <div className={styles.copy} data-stage-copy="">
          {b.heading(lettering ? styles.offer : styles.title)}
          <div className={styles.words}>
            {b.text("subheading", "p", styles.lead)}
            {b.text("text", "p", styles.text)}
            {b.actions()}
            {b.items.some(item => item.title) && (
              <ul className={styles.proof}>
                {b.items.map(
                  (item, index) => item.title && <li key={item.id}>{b.itemText(item, index, "title", "span")}</li>,
                )}
              </ul>
            )}
          </div>
        </div>
      </div>
    </SectionShell>
  );
}
