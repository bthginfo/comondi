"use client";

// Slides drawn without the studio: the shelf shows what a deck looks like before it exists, and a presentation without a
// preview picture shows its title. Measures and layouts are those of the design "Leinwand"
// (src/lib/presentation-studio/kit/styles/16-design-canvas.css) on a slide of 1920 × 1080; the parent scales it.

import type { CSSProperties } from "react";
import type { DeckSlide } from "@/lib/presentation-studio/deck-format.mjs";
import type { SlideLook } from "./slide-look";
import styles from "./slide-sketch.module.css";

type Item = Record<string, string | undefined>;
const text = (value: unknown) => (typeof value === "string" ? value : "");
const list = (value: unknown): Item[] =>
  Array.isArray(value) ? value.map(item => (typeof item === "string" ? { title: item } : (item as Item))) : [];
const nameOf = (item: Item) => item.title ?? item.text ?? "";
/** Large type follows the text, as on the slide itself. */
const hero = (title: string) => Math.max(82, Math.min(148, 148 - (title.length - 22) * 1.2));

export function SlideSketch({
  slide,
  look,
  width,
  picture,
}: {
  slide: DeckSlide;
  look: SlideLook;
  /** Width in pixels on the page. */
  width: number;
  /** Across the title slide; without it the title stands on the brand colour. */
  picture?: string;
}) {
  return (
    <span
      className={styles.slide}
      data-layout={slide.layout}
      data-ground={
        slide.layout === "statement" || (slide.layout === "title" && !picture)
          ? "brand"
          : picture
            ? "picture"
            : undefined
      }
      style={
        {
          "--ink": look.ink,
          "--surface": look.surface,
          "--brand": look.brand,
          "--on-brand": look.onBrand,
          fontFamily: look.font,
          transform: `scale(${width / 1920})`,
        } as CSSProperties
      }
    >
      <Content slide={slide} look={look} picture={picture} />
    </span>
  );
}

function Content({ slide, look, picture }: { slide: DeckSlide; look: SlideLook; picture?: string }) {
  const title = text(slide.title);
  const items = list(slide.items);
  switch (slide.layout) {
    case "title":
    case "closing":
      return (
        <>
          {picture && <img src={picture} alt="" decoding="async" />}
          <b className={styles.site}>{look.site}</b>
          <span className={styles.cover}>
            <strong style={{ fontSize: hero(title) }}>{title}</strong>
            {text(slide.subtitle) && <span>{text(slide.subtitle)}</span>}
          </span>
        </>
      );
    case "statement":
      return <strong className={styles.statement}>{title}</strong>;
    case "agenda":
      return (
        <>
          <strong className={styles.title}>{title}</strong>
          <span className={styles.rows}>
            {items.map((item, index) => (
              <span key={index}>
                <b>{nameOf(item)}</b>
                <span>{item.text}</span>
                {item.tag && <em>{item.tag.replace(/^"|"$/g, "")}</em>}
              </span>
            ))}
          </span>
        </>
      );
    case "compare":
      return (
        <>
          <strong className={styles.title}>{title}</strong>
          <span className={styles.sides}>
            {[
              { name: text(slide.left), points: list(slide.leftitems) },
              { name: text(slide.right), points: list(slide.rightitems) },
            ].map(side => (
              <span key={side.name}>
                <b>{side.name}</b>
                {side.points.map((point, index) => (
                  <span key={index}>{nameOf(point)}</span>
                ))}
              </span>
            ))}
          </span>
        </>
      );
    case "process":
      return (
        <>
          <strong className={styles.title}>{title}</strong>
          <span className={styles.steps}>
            {items.map((item, index) => (
              <span key={index}>
                <i />
                <b>{nameOf(item)}</b>
                <span>{item.text}</span>
              </span>
            ))}
          </span>
        </>
      );
    case "areas":
      return (
        <>
          <strong className={styles.title}>{title}</strong>
          <span className={styles.areas}>
            {items.map((item, index) => (
              <span key={index}>
                <b>{nameOf(item)}</b>
                <span>{item.text}</span>
              </span>
            ))}
          </span>
        </>
      );
    default:
      return (
        <>
          <strong className={styles.title}>{title}</strong>
          <span className={styles.checks}>
            {items.map((item, index) => (
              <span key={index}>
                <i />
                <b>{nameOf(item)}</b>
                <span>{item.text}</span>
              </span>
            ))}
          </span>
        </>
      );
  }
}
