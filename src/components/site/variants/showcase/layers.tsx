"use client";

import { useEffect, useRef, type CSSProperties, type RefObject } from "react";
import { ArrowUpRight } from "lucide-react";
import { windowTones } from "@/lib/design-tones";
import { normalizeSlug } from "@/lib/slug";
import { paletteFor } from "@/lib/theme";
import type { ContentItem } from "@/lib/types";
import { ContentLink } from "../../editable";
import { useSiteLanguage } from "../../site-language";
import { useBindings, type Bindings } from "../kit/bindings";
import { MorphSource } from "../kit/morph";
import { sectionMeasures, SectionShell } from "../kit/shell";
import type { VariantSectionProps } from "../types";
import { fitTitle } from "./name";
import styles from "./showcase.module.css";

const shapes = ["pane", "arch", "band", "round"] as const;
/** More windows than this would be a long walk; further services follow as lines. */
const WINDOWS = 6;

/**
 * Lets the windows slide over each other. A window may be taller than the screen (long texts, large type, landscape
 * phones); it then stays only when its end is visible, so no text is ever covered. Without script or with reduced
 * motion the windows follow one another as ordinary sections.
 */
function useStack(root: RefObject<HTMLElement | null>, active: boolean) {
  useEffect(() => {
    const list = root.current;
    if (!list || !active) return;
    const allowed = window.matchMedia("(prefers-reduced-motion: no-preference) and (min-height: 420px)");
    const layers = [...list.querySelectorAll<HTMLElement>("[data-layer]")];
    const measure = () => {
      list.toggleAttribute("data-stacked", allowed.matches && layers.length > 1);
      for (const layer of layers) layer.style.setProperty("--h", `${layer.offsetHeight}px`);
    };
    const observer = new ResizeObserver(measure);
    for (const layer of layers) observer.observe(layer);
    allowed.addEventListener("change", measure);
    measure();
    return () => {
      observer.disconnect();
      allowed.removeEventListener("change", measure);
      list.removeAttribute("data-stacked");
    };
  }, [root, active]);
}

function Window({ item, index, b, editable }: { item: ContentItem; index: number; b: Bindings; editable?: boolean }) {
  const { say } = useSiteLanguage();
  return (
    <article
      data-layer=""
      data-item-id={item.id}
      data-shape={shapes[index % shapes.length]}
      data-empty={item.image?.src ? undefined : ""}
      className={`${styles.layer} ${styles.crossing}`}
      style={fitTitle(item.title)}
    >
      <div className={styles.window}>
        {(item.image?.src || editable) && (
          <MorphSource href={item.href} itemId={item.id}>
            {b.itemImage(item, index, styles.fill, { sizes: "(max-width: 900px) 100vw, 60vw" })}
          </MorphSource>
        )}
      </div>
      <div className={styles.copy}>
        {b.itemText(item, index, "title", "h3", styles.title)}
        <div className={styles.words}>
          {b.itemText(item, index, "text", "p", styles.text)}
          {item.meta && b.itemText(item, index, "meta", "p", styles.meta)}
          {b.details(item, index, styles.details)}
          {b.itemLink(item, index, say("Mehr dazu", "Read more"))}
        </div>
      </div>
    </article>
  );
}

/** Services as windows of a street: every service fills the screen in its own colour and window shape. */
export function ShowcaseLayers(props: VariantSectionProps) {
  const { section, site, editable } = props;
  const b = useBindings(props);
  const { say } = useSiteLanguage();
  const list = useRef<HTMLDivElement>(null);
  const d = section.design;
  useStack(list, !editable && d.animation !== "none");
  const tones = windowTones(paletteFor(site, 6));
  // A colour chosen for the section applies to all of its windows, a colour chosen for an entry only to that window.
  const surface = (index: number) => {
    const tone = tones[index % tones.length];
    return {
      "--surface": d.background || tone.background,
      "--ink": d.textColor || tone.text,
      "--title": d.textColor || (d.background ? undefined : tone.title),
    } as CSSProperties;
  };
  const first = b.items.length > WINDOWS + 1 ? b.items.slice(0, WINDOWS) : b.items;
  const further = b.items.slice(first.length);
  const anchor = (item: ContentItem) =>
    `${section.anchor || section.id}-${normalizeSlug(item.title).replaceAll("/", "-") || item.id}`;
  return (
    <SectionShell {...props} className={styles.layers} style={{ ...surface(0), ...sectionMeasures(d) }}>
      <header className={styles.layersIntro}>
        {b.heading(styles.quiet)}
        <div>
          {b.text("subheading", "p", styles.lead)}
          {b.text("text", "p", styles.text)}
          {first.length > 2 && !editable && (
            <nav aria-label={say("Direkt zu", "Jump to")}>
              {b.items.map(item => (
                <a key={item.id} href={`#${anchor(item)}`}>
                  {item.title}
                </a>
              ))}
            </nav>
          )}
        </div>
      </header>
      <div ref={list} className={styles.street}>
        {first.map((item, index) => (
          <div key={item.id} id={anchor(item)} className={styles.slot} style={surface(index)}>
            <Window item={item} index={index} b={b} editable={editable} />
          </div>
        ))}
      </div>
      {further.length > 0 && (
        <ul className={styles.further} style={surface(first.length)}>
          {further.map((item, position) => {
            const index = first.length + position;
            return (
              <li key={item.id} id={anchor(item)} data-item-id={item.id}>
                {b.itemText(item, index, "title", "h3", styles.furtherTitle)}
                {b.itemText(item, index, "text", "p", styles.text)}
                {b.itemLink(item, index, say("Mehr dazu", "Read more"), "ws-text-button")}
              </li>
            );
          })}
        </ul>
      )}
      {(b.c.primaryLabel || b.c.secondaryLabel) && (
        <div className={styles.layersEnd} style={surface(first.length + (further.length ? 0 : -1))}>
          {b.actions()}
        </div>
      )}
    </SectionShell>
  );
}

/** Finished work: the headline stands still while one picture after the other wipes over the window. */
export function ShowcaseWipe(props: VariantSectionProps) {
  const { section, editable } = props;
  const b = useBindings(props);
  const { say } = useSiteLanguage();
  const d = section.design;
  const shown = b.items.slice(0, 4);
  const further = b.items.slice(4);
  const moves = !editable && d.animation !== "none" && shown.length > 1 && shown.every(item => item.image?.src);
  return (
    <SectionShell
      {...props}
      className={styles.wipe}
      style={
        {
          "--n": shown.length,
          "--surface": d.background || "var(--wall)",
          "--ink": d.textColor || "var(--wall-ink)",
          ...sectionMeasures(d),
        } as CSSProperties
      }
    >
      <div className={styles.wipeTrack} data-moves={moves || undefined}>
        <div className={styles.wipeStage}>
          <div className={styles.wipeHead}>
            {b.heading(styles.wipeTitle)}
            {b.text("subheading", "p", styles.lead)}
            {b.text("text", "p", styles.text)}
            {b.actions()}
          </div>
          {shown.map((item, index) => (
            <article
              key={item.id}
              data-item-id={item.id}
              className={styles.wipeItem}
              style={{ "--i": index + 1 } as CSSProperties}
            >
              {(item.image?.src || editable) && (
                <MorphSource href={item.href} itemId={item.id}>
                  {b.itemImage(item, index, styles.wipeImage, { sizes: "100vw" })}
                </MorphSource>
              )}
              <div className={styles.wipeCaption}>
                {b.itemText(item, index, "title", "h3")}
                {item.meta && b.itemText(item, index, "meta", "p", styles.meta)}
                {b.itemText(item, index, "text", "p")}
                {b.itemLink(
                  item,
                  index,
                  say("Ansehen", "View"),
                  "ws-text-button",
                  <ArrowUpRight size={18} aria-hidden="true" />,
                  ["forward"],
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
      {further.length > 0 && (
        <ul className={styles.further}>
          {further.map((item, position) => (
            <li key={item.id} data-item-id={item.id}>
              {b.itemText(item, position + 4, "title", "h3", styles.furtherTitle)}
              {b.itemText(item, position + 4, "text", "p", styles.text)}
              {item.href && (
                <ContentLink
                  href={item.href}
                  editable={editable}
                  className="ws-text-button"
                  transitionTypes={["forward"]}
                >
                  {item.label || say("Ansehen", "View")}
                </ContentLink>
              )}
            </li>
          ))}
        </ul>
      )}
    </SectionShell>
  );
}
