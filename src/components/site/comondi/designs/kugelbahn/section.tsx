"use client";

import type { ReactNode } from "react";
import type { Section as SectionData } from "@/lib/types";
import { entryWorld, planetWorld } from "@/lib/comondi-sections";
import type { DesignPage, DesignSectionProps } from "../contract";
import type { Kit } from "../kit";
import { grounds, media, Via, type Ground } from "./part";
import { fonts, Heading } from "./type";
import s from "./base.module.css";

/** Preferred walls of every kind of section; the first one that differs from the wall before it is taken. */
const preferences: Record<string, Ground[]> = {
  "comondi-hero": ["pink"],
  "comondi-proof": ["wine"],
  "comondi-intro": ["rose", "pink"],
  "comondi-process": ["rose", "pink"],
  "comondi-team": ["pink", "rose"],
  "comondi-culture": ["tomato", "pink"],
  "comondi-cta": ["pink", "tomato"],
  "comondi-inner": ["pink", "rose"],
  "comondi-legal": ["rose"],
  "comondi-contact": ["pink", "tomato"],
  "comondi-faq": ["rose", "pink"],
  "comondi-articles": ["rose", "pink"],
  "comondi-map": ["pink"],
  "comondi-pairs": ["rose", "tomato"],
  "comondi-formats": ["pink", "rose"],
  "comondi-next": ["tomato", "pink"],
  "comondi-route": ["tomato"],
  "comondi-terms": ["rose", "pink"],
  "comondi-portraits": ["pink"],
  "comondi-values": ["tomato", "wine"],
  "comondi-constellation": ["wine", "rose"],
  "comondi-places": ["rose", "pink"],
  "comondi-magazine": ["rose"],
  "comondi-article": ["rose"],
  "comondi-related": ["pink", "rose"],
  "comondi-after": ["wine", "tomato"],
  "comondi-questions": ["wine", "rose", "pink"],
  "comondi-service-work": ["pink", "tomato", "rose"],
};
const first = (type: string, before?: Ground) => {
  const list = preferences[type] || ["rose", "pink"];
  return list.find(ground => ground !== before) || list[0];
};
/** Wall of an entry that stands for a field of work. */
export const worldGround = (entry: NonNullable<SectionData["content"]["items"]>[number], index: number): Ground =>
  grounds[entryWorld(entry, index) % grounds.length];

/** First and last wall of every section of the page, in order. */
function wallsOf(page: DesignPage) {
  let before: Ground | undefined;
  return page.sections.map(section => {
    let from: Ground, to: Ground;
    const above = before;
    const items = section.content.items || [];
    const station = grounds[planetWorld(section.design.comondiPlanet) % 4];
    if (section.type === "comondi-planet-hero") from = to = station;
    // the diagram stands on the wall of its station, unless the section above already does
    else if (section.type === "comondi-service-work" && before !== station) from = to = station;
    else if (section.type === "comondi-worlds" && items.length) {
      from = worldGround(items[0], 0);
      to = worldGround(items[items.length - 1], items.length - 1);
    } else from = to = first(section.type, before);
    // the CMS also shows hidden sections; they do not change the walls of the others
    before = section.visible === false ? above : to;
    return { id: section.id, from, to };
  });
}
export function groundOf(section: SectionData, page: DesignPage): Ground {
  const found = wallsOf(page).find(entry => entry.id === section.id);
  if (found) return found.from;
  return section.type === "comondi-planet-hero"
    ? grounds[planetWorld(section.design.comondiPlanet) % 4]
    : first(section.type);
}
export const openingGround = (page: DesignPage): Ground => wallsOf(page)[0]?.from || "pink";

/** The <section> element: wall, id, markers of the CMS. */
export function Wall({
  props,
  ground = groundOf(props.section, props.page),
  className = "",
  plain = false,
  children,
}: {
  props: DesignSectionProps;
  ground?: Ground;
  className?: string;
  /** Without the usual inner margins. */
  plain?: boolean;
  children: ReactNode;
}) {
  const { frame, anchors, standalone } = props;
  return (
    <section
      {...frame}
      className={[frame.className, standalone && `${s.site} ${fonts}`, s.section, s[ground], !plain && s.pad, className]
        .filter(Boolean)
        .join(" ")}
      data-kb-ground={ground}
    >
      {anchors}
      {children}
    </section>
  );
}

/** Line above the heading, heading, lead text. */
export function Intro({
  kit,
  props,
  className = "",
  children,
  ...sizes
}: {
  kit: Kit;
  props: DesignSectionProps;
  className?: string;
  children?: ReactNode;
  largest?: number;
  smallest?: number;
  phoneLargest?: number;
  phoneSmallest?: number;
}) {
  return (
    <div className={`${s.intro} ${s.text} ${className}`}>
      <div>
        {kit.has("subheading") && kit.text("subheading", "p", s.kind)}
        <Heading kit={kit} props={props} {...sizes} />
      </div>
      {(kit.has("text") || children) && (
        <div>
          {kit.has("text") && kit.text("text", "p", s.lead)}
          {children}
        </div>
      )}
    </div>
  );
}

export function Actions({ kit, hideSecondary = false }: { kit: Kit; hideSecondary?: boolean }) {
  const main = kit.action("primary", s.button),
    other = hideSecondary ? null : kit.action("secondary", s.link);
  return main || other ? (
    <div className={s.actions}>
      {main}
      {other}
    </div>
  ) : null;
}

/** Pipe in the outer margin, beside the text of a section. */
export const Lane = ({ side = "right" }: { side?: "left" | "right" }) => (
  <>
    <Via className={`${s.lane} ${side === "left" ? s.laneLeft : s.laneRight} ${s.laneTop}`} />
    <Via className={`${s.lane} ${side === "left" ? s.laneLeft : s.laneRight} ${s.laneEnd}`} />
  </>
);

/** A single rendered marble. "ihr" and "wir" are the two of the name. */
export const Pearl = ({
  name,
  className = "",
}: {
  name: "tomate" | "pink" | "wein" | "rose" | "gelb" | "ihr" | "wir";
  className?: string;
}) => (
  <span className={`${s.pearl} ${className}`} aria-hidden="true">
    <img src={media(`perle-${name}`)} alt="" loading="lazy" decoding="async" />
  </span>
);

/** Close-up of the run: a station through a lens, or one of the small scenes of the articles. */
export const Still = ({
  name,
  className = "",
  sizes = "(max-width: 760px) 100vw, 50vw",
  priority = false,
}: {
  name: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
}) => (
  <span className={`${s.still} ${className}`} aria-hidden="true">
    <img
      src={media(`nah-${name}`)}
      srcSet={`${media(`nah-${name}-s`)} 640w, ${media(`nah-${name}`)} 1200w`}
      sizes={sizes}
      alt=""
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
    />
  </span>
);
const scenes: [RegExp, string][] = [
  [/outdoor|survivor|draußen|natur/i, "draussen"],
  [/abschluss|dann\?|orientierung|kurs/i, "weiche"],
  [/design|lis|gestalt/i, "farbe"],
];
/** Scene for an article without a picture of its own: found by its words, otherwise by its place in the list. */
export const sceneFor = (words: string, index = 0) =>
  scenes.find(([pattern]) => pattern.test(words))?.[1] ?? scenes[index % scenes.length][1];
