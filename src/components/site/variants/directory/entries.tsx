"use client";

import { Plus } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { EditableChoice } from "../../editable";
import { useSiteLanguage } from "../../site-language";
import { useBindings } from "../kit/bindings";
import { SectionShell } from "../kit/shell";
import type { VariantSectionProps } from "../types";
import { fitEntries } from "./fit";
import { surface } from "./surface";
import styles from "./directory.module.css";

/**
 * Services and fields of work: the title stands still on the left, the entries open on the right, one at a time. The
 * open line is the wide one. Without a script all entries are open.
 */
export function DirectoryEntries(props: VariantSectionProps) {
  const { section, editable } = props;
  const b = useBindings(props);
  const id = useId();
  const { say } = useSiteLanguage();
  const [open, setOpen] = useState(0);
  const titles = b.items.map(item => item.title).join("\n\n");
  const fit = useMemo(() => fitEntries(titles.split("\n\n")), [titles]);
  return (
    <SectionShell {...props} className={styles.section} style={surface(section.design)}>
      <div className={styles.entries}>
        <div className={styles.entriesHead}>
          {b.heading(styles.heading)}
          {b.text("subheading", "p", styles.lead)}
          {b.text("text", "p", styles.words)}
          {(b.c.primaryLabel || b.c.secondaryLabel) && b.actions(styles.actions)}
        </div>
        <ul style={fit.list}>
          {b.items.map((item, index) => {
            const isOpen = open === index;
            const body = item.text || item.image?.src || item.details?.length || item.href || editable;
            return (
              <li key={item.id} data-item-id={item.id} data-open={isOpen || undefined} {...fit.entry(index)}>
                <EditableChoice
                  type="button"
                  className={styles.entry}
                  editable={editable}
                  aria-expanded={isOpen}
                  aria-controls={`${id}-${index}`}
                  onChoose={() => setOpen(isOpen && !editable ? -1 : index)}
                >
                  {b.itemText(item, index, "title", editable ? "h3" : "span", styles.entryTitle)}
                  {b.itemText(item, index, "meta", "span", styles.entryMeta)}
                  <Plus size={28} aria-hidden="true" />
                </EditableChoice>
                {body && (
                  <div id={`${id}-${index}`} className={styles.entryBody}>
                    <div>
                      {(item.image?.src || (editable && isOpen)) &&
                        b.itemImage(item, index, styles.entryImage, { sizes: "(max-width: 1000px) 92vw, 46vw" })}
                      {b.itemText(item, index, "text", "p", styles.words)}
                      {b.details(item, index, styles.details)}
                      {b.itemLink(item, index, say("Dazu anfragen", "Ask about this"), "ws-text-button", undefined, [
                        "forward",
                      ])}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </SectionShell>
  );
}
