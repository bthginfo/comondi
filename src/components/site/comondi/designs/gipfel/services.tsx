"use client";

import { useEffect, useRef, useState } from "react";
import { entryWorld, worldForText } from "@/lib/comondi-sections";
import { derivedFrom } from "../../../derived";
import { Actions, cx, Go, Heading, People, Picture, sectionProps, Seam, type View } from "./parts";
import { type PictureName } from "./media";
import { mapPlaces } from "./terrain-data";
import base from "./gipfel.module.css";
import s from "./services.module.css";

/* Further points on the trail for entries beyond the four places. */
const moreSpots = [
  [74, 55],
  [66, 38],
  [22, 82],
  [58, 27],
] as const;

/**
 * The mountain in winter as a piste map. It stays on the screen while the services pass beside it and moves closer to
 * the place of the service that is being read; the signs on the map lead to their service.
 */
export function Overview(props: View) {
  const { kit, anchors, editable, motion, first } = props;
  const { items, itemText, itemLink, line, sub, has, text } = kit;
  const list = useRef<HTMLOListElement>(null);
  const [active, setActive] = useState<number>();
  const taken = new Set<number>();
  let spare = 0;
  const spots = items.map((entry, index) => {
    const world = entryWorld(entry, index);
    if (taken.has(world)) return moreSpots[spare++ % moreSpots.length];
    taken.add(world);
    return mapPlaces[world];
  });
  useEffect(() => {
    const element = list.current;
    if (!element || editable) return;
    const entries = [...element.children];
    const visible = new Set<Element>();
    const observer = new IntersectionObserver(
      changes => {
        for (const change of changes) visible[change.isIntersecting ? "add" : "delete"](change.target);
        const index = entries.findIndex(entry => visible.has(entry));
        setActive(index < 0 ? undefined : index);
      },
      { rootMargin: "-38% 0px -42% 0px" },
    );
    entries.forEach(entry => observer.observe(entry));
    return () => observer.disconnect();
  }, [editable, items.length]);
  const spot = active === undefined ? undefined : spots[active];
  const id = (index: number) => `${props.section.anchor || props.section.id}-ort-${index + 1}`;
  return (
    <section {...sectionProps(props, s.overview, "air")}>
      {anchors}
      <div className={s.overviewGrid}>
        <div className={s.mapColumn}>
          <div
            className={s.map}
            data-near={(spot && motion.scenes) || undefined}
            style={spot && motion.scenes ? { transformOrigin: `${spot[0]}% ${spot[1]}%` } : undefined}
          >
            <Picture
              name="karte"
              sizes="(max-width: 900px) 100vw, 58vw"
              priority={first}
              alt="Winterkarte des Berges mit vier Orten am pinken Weg: Weg mit Geländer, Klettersteig, Hängebrücke und Wetterwarte."
            />
            {items.map((entry, index) => {
              const label = (
                <>
                  <i aria-hidden="true" />
                  <span>{entry.title}</span>
                </>
              );
              const where = { left: `${spots[index][0]}%`, top: `${spots[index][1]}%` };
              const state = {
                "data-active": index === active || undefined,
                "data-turn": spots[index][0] > 50 ? "" : undefined,
              };
              return editable ? (
                <div
                  key={entry.id}
                  className={s.pin}
                  style={where}
                  {...state}
                  {...derivedFrom(editable, "Schild auf der Karte: Der Name kommt aus dem Titel des Eintrags daneben.")}
                >
                  {label}
                </div>
              ) : (
                <a key={entry.id} className={s.pin} style={where} href={`#${id(index)}`} {...state}>
                  {label}
                </a>
              );
            })}
          </div>
          {has("caption") && text("caption", "p", s.mapCaption)}
        </div>
        <div className={s.legend}>
          <Heading kit={kit} className={s.legendHead}>
            <Actions kit={kit} />
          </Heading>
          <ol ref={list} className={s.places}>
            {items.map((entry, index) => (
              <li key={entry.id} id={id(index)} data-item-id={entry.id} data-active={index === active || undefined}>
                {itemText(entry, index, "meta", "p", base.sub)}
                {itemText(entry, index, "title", sub)}
                {itemText(entry, index, "text", "p", s.when)}
                {(entry.details?.length || entry.tags?.length) && (
                  <ul className={s.parts}>
                    {(entry.details || []).map((_, position) => (
                      <li key={`d${position}`}>{line(entry, index, "details", position)}</li>
                    ))}
                    {(entry.tags || []).map((_, position) => (
                      <li key={`t${position}`} data-tag="">
                        {line(entry, index, "tags", position)}
                      </li>
                    ))}
                  </ul>
                )}
                {(entry.label || editable) &&
                  itemLink(
                    entry,
                    base.link,
                    <>
                      {itemText(entry, index, "label", "span")}
                      <Go />
                    </>,
                  )}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

/** Two paths run into one: the names of two worlds, the place where they meet, the question behind it. */
export function Pairs(props: View) {
  const { kit, anchors, editable } = props;
  const { items, itemText, itemLink, line, sub } = kit;
  return (
    <section {...sectionProps(props, s.pairs, "snow")}>
      <Seam kind={1} />
      {anchors}
      <div className={base.wrap}>
        <Heading kit={kit} />
        <ul className={s.pairList}>
          {items.map((entry, index) => (
            <li key={entry.id} data-item-id={entry.id} data-reveal="">
              <div className={s.fork} data-count={entry.details?.length || 0}>
                {(entry.details || []).map((name, position) => (
                  <span key={position} className={s.forkName} data-world={worldForText(name) ?? position % 4}>
                    {line(entry, index, "details", position)}
                  </span>
                ))}
                <svg viewBox="0 0 200 120" preserveAspectRatio="none" aria-hidden="true" focusable="false">
                  <path d="M0 24H52C96 24 104 60 148 60H200" />
                  {(entry.details?.length || 0) > 1 && <path d="M0 96H52C96 96 104 60 148 60H200" />}
                </svg>
              </div>
              <div className={s.pairText}>
                {itemText(entry, index, "title", sub)}
                {itemText(entry, index, "text", "p")}
                {(entry.label || editable) &&
                  itemLink(
                    entry,
                    base.link,
                    <>
                      {itemText(entry, index, "label", "span")}
                      <Go />
                    </>,
                  )}
              </div>
            </li>
          ))}
        </ul>
        <Actions kit={kit} />
      </div>
    </section>
  );
}

/** One rope: the forms of support are tied in one behind the other, the last one stands next to your team. */
export function Formats(props: View) {
  const { kit, anchors } = props;
  const { items, itemText, sub, has, text } = kit;
  return (
    <section {...sectionProps(props, s.formats, "fir")}>
      <Seam kind={0} />
      {anchors}
      <div className={cx(base.wrap, s.formatsHead)}>
        <Heading kit={kit}>
          <Actions kit={kit} />
        </Heading>
        <Picture name="seil" className={s.formatsPicture} sizes="(max-width: 900px) 100vw, 46vw" />
      </div>
      <ol className={cx(base.wrap, s.rope)} data-count={items.length}>
        {items.map((entry, index) => (
          <li key={entry.id} data-item-id={entry.id}>
            <svg viewBox="0 0 300 60" preserveAspectRatio="none" aria-hidden="true" focusable="false">
              <path d="M0 10C70 62 230 62 300 10" />
            </svg>
            <i className={s.knot} aria-hidden="true" />
            {itemText(entry, index, "meta", "p", s.kind)}
            {itemText(entry, index, "title", sub)}
            {itemText(entry, index, "text", "p", s.formatText)}
          </li>
        ))}
        {has("attribution") && <li className={s.team}>{text("attribution", "p")}</li>}
      </ol>
      {has("caption") && <div className={base.wrap}>{text("caption", "p", s.formatsNote)}</div>}
    </section>
  );
}

/* The closing picture follows the page, so it never repeats one that the page already shows. */
const closing: Record<string, PictureName> = {
  leistungen: "ziege",
  zusammenarbeit: "huette",
  "ueber-uns": "bruecke",
  aktuelles: "ziege",
  "leistungen/projektmanagement": "tisch",
  "leistungen/agile-transformation": "ziege",
  "leistungen/hybride-zusammenarbeit": "huette",
  "leistungen/ki-im-arbeitsalltag": "bruecke",
  "aktuelles/outdoor-agile-survivor": "seil",
  "aktuelles/abschluss-und-dann": "ziege",
  "aktuelles/designkooperation-lis-lito": "bruecke",
};

export function Next(props: View) {
  const { kit, page, anchors } = props;
  const picture = closing[page.slug] ?? "ziege";
  return (
    <section
      {...sectionProps(props, s.next, picture === "ziege" ? "rock" : "air")}
      data-picture={picture === "ziege" ? "clear" : "view"}
    >
      <Seam kind={1} />
      {anchors}
      <div className={cx(base.wrap, s.nextGrid)}>
        <div className={s.nextText}>
          <Heading kit={kit}>
            <Actions kit={kit} />
          </Heading>
          <People kit={kit} className={s.nextPeople} />
        </div>
      </div>
      <Picture name={picture} className={s.nextPicture} sizes="(max-width: 900px) 100vw, 46vw" />
    </section>
  );
}
