"use client";

import { ArrowRight, ArrowUpRight } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { slotSizes } from "@/lib/responsive-image";
import type { ContentItem, SectionContent } from "@/lib/types";
import { ContentLink, EditableImage, EditableText } from "../../editable";
import { useSectionHeadingLevel } from "../../heading-level";
import type { VariantSectionProps } from "../types";

type TextKey = "heading" | "subheading" | "text" | "quote" | "attribution" | "caption";
type ItemKey = "title" | "text" | "meta" | "label";
type TextTag = "h1" | "h2" | "h3" | "p" | "span" | "div" | "blockquote" | "figcaption";

/**
 * The fields of a section as elements that can be edited in place. Designs 6–8 share it, so a text, picture or link has
 * the same address in the CMS whichever design shows it. Buttons and links keep the class names of the shared
 * renderer (.ws-button-primary, .ws-text-button): single colours chosen in the CMS and the button shapes of the design
 * area address them by these names (src/lib/cms-appearance.ts, styles/site-style-presets.css).
 */
export function useBindings({ section, editable, onChange }: VariantSectionProps) {
  const c = section.content;
  const items = c.items ?? [];
  const Heading = useSectionHeadingLevel(section.id);
  const update = <K extends keyof SectionContent>(key: K, value: SectionContent[K]) =>
    onChange?.({ ...section, content: { ...c, [key]: value } });
  const updateItem = <K extends keyof ContentItem>(index: number, key: K, value: ContentItem[K]) =>
    update(
      "items",
      items.map((item, position) => (position === index ? { ...item, [key]: value } : item)),
    );
  const text = (key: TextKey, as: TextTag = "p", className = "", style?: CSSProperties) => (
    <EditableText
      as={as}
      value={c[key]}
      editable={editable}
      className={className}
      style={style}
      label={key === "heading" ? "Überschrift bearbeiten" : "Text bearbeiten"}
      onChange={value => update(key, value)}
    />
  );
  const heading = (className = "", style?: CSSProperties) => text("heading", Heading, className, style);
  const itemText = (
    item: ContentItem,
    index: number,
    key: ItemKey,
    as: TextTag = "p",
    className = "",
    style?: CSSProperties,
  ) => (
    <EditableText
      as={as}
      value={item[key]}
      editable={editable}
      className={className}
      style={style}
      onChange={value => updateItem(index, key, value)}
    />
  );
  const image = (className = "", options: { priority?: boolean; sizes?: string; caption?: boolean } = {}) => (
    <EditableImage
      image={c.image}
      editable={editable}
      className={className}
      priority={options.priority}
      caption={options.caption}
      sizes={options.sizes && slotSizes(c.image, options.sizes)}
      onChange={value => update("image", value)}
    />
  );
  const itemImage = (
    item: ContentItem,
    index: number,
    className = "",
    options: { priority?: boolean; sizes?: string } = {},
  ) => (
    <EditableImage
      image={item.image}
      editable={editable}
      className={className}
      priority={options.priority}
      sizes={options.sizes && slotSizes(item.image, options.sizes)}
      onChange={value => updateItem(index, "image", value)}
    />
  );
  const details = (item: ContentItem, index: number, className = "") =>
    item.details?.length ? (
      <ul className={className}>
        {item.details.map((detail, position) => (
          <li key={position}>
            <EditableText
              as="span"
              value={detail}
              editable={editable}
              onChange={value =>
                updateItem(
                  index,
                  "details",
                  item.details!.map((entry, at) => (at === position ? value : entry)),
                )
              }
            />
          </li>
        ))}
      </ul>
    ) : null;
  /** The action of an entry. Its text falls back to `label`, so that a link never stands there without words. */
  const itemLink = (
    item: ContentItem,
    index: number,
    label: string,
    className = "ws-button ws-button-primary",
    icon: ReactNode = <ArrowUpRight size={20} aria-hidden="true" />,
    transitionTypes?: string[],
  ) =>
    item.href ? (
      <ContentLink
        href={item.href}
        editField="href"
        editItemId={item.id}
        editable={editable}
        className={className}
        transitionTypes={transitionTypes}
      >
        <EditableText
          as="span"
          value={item.label || label}
          editable={editable}
          onChange={value => updateItem(index, "label", value)}
        />
        {icon}
      </ContentLink>
    ) : null;
  const actions = (className = "") =>
    c.primaryLabel || c.secondaryLabel || editable ? (
      <div className={`ws-actions ${className}`}>
        {(c.primaryLabel || editable) && (
          <ContentLink
            href={c.primaryHref}
            editField="primaryHref"
            editable={editable}
            className="ws-button ws-button-primary"
          >
            <EditableText
              as="span"
              value={c.primaryLabel}
              editable={editable}
              onChange={value => update("primaryLabel", value)}
            />
            <ArrowUpRight size={20} aria-hidden="true" />
          </ContentLink>
        )}
        {c.secondaryLabel && (
          <ContentLink href={c.secondaryHref} editField="secondaryHref" editable={editable} className="ws-text-button">
            <EditableText
              as="span"
              value={c.secondaryLabel}
              editable={editable}
              onChange={value => update("secondaryLabel", value)}
            />
            <ArrowRight size={18} aria-hidden="true" />
          </ContentLink>
        )}
      </div>
    ) : null;
  return { c, items, update, updateItem, text, heading, itemText, image, itemImage, details, itemLink, actions };
}
export type Bindings = ReturnType<typeof useBindings>;
