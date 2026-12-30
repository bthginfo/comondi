"use client";

import type { CSSProperties } from "react";
import type { PageContent } from "@/lib/types";
import { OpeningStatus } from "../../opening-status";
import { useSiteLanguage } from "../../site-language";
import { useBindings } from "../kit/bindings";
import { MorphTarget } from "../kit/morph";
import { SectionShell } from "../kit/shell";
import type { VariantSectionProps } from "../types";
import { fitStairs } from "./fit";
import { surface } from "./surface";
import styles from "./directory.module.css";

/**
 * The opening of a page: a picture across the whole width, and the title cuts into it from the page like a staircase,
 * one step per line. Every step is exactly one line high, so one word and four lines make the same stairs. Without a
 * picture the stairs stand in a field of the brand colour; the layout "compact" leaves out the field.
 */
export function DirectoryOpening(props: VariantSectionProps & { page: PageContent }) {
  const { section, site, editable, page } = props;
  const b = useBindings(props);
  const { language } = useSiteLanguage();
  const field = section.design.heroLayout !== "compact";
  const status = b.c.liveStatus && site.openingHours.length > 0;
  return (
    <SectionShell {...props} className={styles.openingShell} style={surface(section.design)}>
      <div
        className={styles.opening}
        data-layout={field ? "field" : "plain"}
        data-start={page.slug === "" ? "" : undefined}
        style={fitStairs(b.c.heading)}
      >
        {field && (
          <div className={styles.field} data-empty={b.c.image?.src ? undefined : ""}>
            <MorphTarget slug={page.slug}>{b.image(styles.fill, { priority: true, sizes: "100vw" })}</MorphTarget>
            {b.c.image?.src && b.c.caption && b.text("caption", "p", styles.caption)}
          </div>
        )}
        <div className={styles.stairs}>{b.heading(styles.steps)}</div>
        <div className={styles.under}>
          <div>
            {b.text("subheading", "p", styles.lead)}
            {b.text("text", "p", b.c.subheading ? styles.words : styles.lead)}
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
          </div>
        </div>
      </div>
    </SectionShell>
  );
}

/** Pages whose first section is not an opening start below the header with the same distance. */
export const plainStart: CSSProperties = { paddingTop: "clamp(24px, 4cqi, 64px)" };
