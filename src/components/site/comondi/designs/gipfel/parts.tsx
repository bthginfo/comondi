"use client";

import type { ReactNode } from "react";
import { ArrowRight, Mail, Phone } from "lucide-react";
import { siteWorlds } from "./media";
import type { Kit } from "../kit";
import type { DesignSectionProps } from "../contract";
import { descriptions, picturePath, pictures, type PictureName } from "./media";
import { contourLines, contourTrail, seams } from "./terrain-data";
import base from "./gipfel.module.css";

export type View = DesignSectionProps & { kit: Kit };
export const cx = (...names: (string | false | undefined | null)[]) => names.filter(Boolean).join(" ");
export { siteWorlds };

/** A rendered picture of the model. `sizes` as in <img>; every picture exists in two widths. */
export function Picture({
  name,
  className,
  sizes = "100vw",
  priority = false,
  alt,
}: {
  name: PictureName;
  className?: string;
  sizes?: string;
  priority?: boolean;
  /** Default: the description of the picture. "" where the text beside it says the same. */
  alt?: string;
}) {
  const [width, height] = pictures[name];
  return (
    <img
      className={className}
      src={picturePath(name)}
      srcSet={`${picturePath(name, true)} ${width >> 1}w, ${picturePath(name)} ${width}w`}
      sizes={sizes}
      width={width}
      height={height}
      alt={alt ?? descriptions[name]}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      draggable={false}
    />
  );
}

/** Seam between two grounds: the layered edge of the model in the colour of the section it belongs to. */
export function Seam({ kind = 0 }: { kind?: number }) {
  return (
    <svg className={base.seam} viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      {seams[kind % seams.length].map((edge, index) => (
        <path key={index} d={edge} />
      ))}
    </svg>
  );
}

/** Contour lines of the mountain, seen from above. */
export function Contours({ className = "", trail = false }: { className?: string; trail?: boolean }) {
  return (
    <svg
      className={cx(base.contours, className)}
      viewBox="0 0 1240 780"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      {contourLines.map((line, index) => (
        <path key={index} d={line} data-main={index % 4 === 0 || undefined} />
      ))}
      {trail && <path d={contourTrail} className={base.contourTrail} />}
    </svg>
  );
}

export const Go = () => <ArrowRight size={20} strokeWidth={2.4} aria-hidden="true" />;

/** Main and second action of a section: a trail sign and a plain link. */
export function Actions({ kit, href, className = "" }: { kit: Kit; href?: string; className?: string }) {
  const { c, action } = kit;
  const primary = action("primary", base.sign, undefined, href);
  const secondary = action("secondary", base.link, <Go />);
  if (!primary && !secondary) return null;
  return (
    <div className={cx(base.actions, className)} data-single={!c.primaryLabel || !c.secondaryLabel || undefined}>
      {primary}
      {secondary}
    </div>
  );
}

/** Lines that are written in capitals in the CMS get a smaller size, so they do not shout. */
export const capitals = (value?: string) => Boolean(value && /\p{Lu}{3}/u.test(value) && value === value.toUpperCase());

/** Small line and text of a section as one paragraph: the small line runs into the text, a way mark between them. */
export function Lead({ kit }: { kit: Kit }) {
  if (!kit.has("subheading") && !kit.has("text")) return null;
  return (
    <div className={base.lead}>
      {kit.has("subheading") &&
        kit.text("subheading", "p", cx(base.runIn, capitals(kit.c.subheading) && base.capitals))}
      {kit.has("text") && kit.text("text", "p")}
    </div>
  );
}

/** Heading of a section with small line, text and whatever follows them. */
export function Heading({ kit, className = "", children }: { kit: Kit; className?: string; children?: ReactNode }) {
  return (
    <header className={cx(base.heading, className)}>
      {kit.text("heading")}
      <Lead kit={kit} />
      {children}
    </header>
  );
}

/** The people of a section: portrait, name, role, what for, mail and phone. */
export function People({ kit, className = "", withText = true }: { kit: Kit; className?: string; withText?: boolean }) {
  const { items, sub, itemText, photo, mail, phone } = kit;
  if (!items.length) return null;
  return (
    <ul className={cx(base.people, className)}>
      {items.map((entry, index) => (
        <li key={entry.id} data-item-id={entry.id}>
          {photo(entry, index, base.face, "96px")}
          <div>
            {itemText(entry, index, "title", sub, base.name)}
            {itemText(entry, index, "label", "p", cx(base.role, capitals(entry.label) && base.capitals))}
            {withText && itemText(entry, index, "text", "p", base.for)}
          </div>
          <div className={base.reach}>
            {mail(entry, index, base.line, <Mail size={17} aria-hidden="true" />)}
            {phone(entry, index, base.line, <Phone size={17} aria-hidden="true" />)}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Attributes of the section element: ground of the design, own colours of the CMS on top. */
export function sectionProps({ frame, standalone }: DesignSectionProps, className: string, ground: Ground) {
  return {
    ...frame,
    className: cx(frame.className, base.section, standalone && base.vars, className),
    "data-ground": ground,
  };
}
export type Ground = "snow" | "air" | "fir" | "rock" | "dusk" | "glow";
