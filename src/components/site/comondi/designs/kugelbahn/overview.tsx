"use client";

import { Fragment, useEffect, useRef, type CSSProperties } from "react";
import { entryWorld, worldForText } from "@/lib/comondi-sections";
import { EditableText } from "../../../editable";
import type { DesignSectionProps } from "../contract";
import { useKit, useTerms, type Kit } from "../kit";
import { useReducedMotion } from "../motion";
import { Part, Via, stations } from "./part";
import { Actions, Intro, Lane, Pearl, Wall, worldGround } from "./section";
import { Big, Heading } from "./type";
import b from "./base.module.css";
import s from "./overview.module.css";

const plain = (text: string) => text.replaceAll("\u00ad", "");
const After = ({ kit, editable, caption = true }: { kit: Kit; editable: boolean; caption?: boolean }) =>
  (caption && kit.c.caption) || kit.c.primaryLabel || kit.c.secondaryLabel || editable ? (
    <div className={`${s.after} ${b.text}`}>
      {caption && kit.has("caption") && kit.text("caption", "p", s.note)}
      <Actions kit={kit} />
    </div>
  ) : null;

/** All services as one plan: the whole run from top left to bottom right, a station on every wall. */
export function MapPlan(props: DesignSectionProps) {
  const kit = useKit(props);
  const { items } = kit;
  const stairs = items.length > 1 && items.length < 5;
  const n = items.length;
  return (
    <Wall props={props} plain className={s.map}>
      <div className={`${b.pad} ${s.mapIntro}`}>
        <div className={`${b.text} ${s.mapHead}`}>
          <div>
            {kit.has("subheading") && kit.text("subheading", "p", b.kind)}
            <Heading kit={kit} props={props} largest={12} smallest={7} />
          </div>
          <div className={s.mapLead}>
            {kit.has("text") && kit.text("text", "p", b.lead)}
            <Actions kit={kit} />
            {kit.has("caption") && kit.text("caption", "p", s.note)}
          </div>
        </div>
      </div>
      <ol className={s.plan} data-stairs={stairs ? "" : undefined} style={{ "--n": n } as CSSProperties}>
        {items.map((entry, index) => {
          const ground = worldGround(entry, index);
          const above = index >= Math.ceil(n / 2);
          return (
            <li
              key={entry.id}
              data-item-id={entry.id}
              data-kb-ground={ground}
              data-above={above ? "" : undefined}
              data-between={stairs && index > 0 && !above ? "" : undefined}
              className={`${b.panel} ${b[ground]} ${s.field}`}
              style={
                {
                  "--row": index + 1,
                  "--from": above ? 1 : index + 2,
                  "--to": above ? index + 1 : n + 2,
                  ...(props.section.design.background ? { background: "none" } : {}),
                } as CSSProperties
              }
            >
              <div className={s.fieldPart}>
                <Part name={stations[entryWorld(entry, index) % 4]} sizes="(max-width: 899px) 100vw, 30vw" />
              </div>
              <div className={s.fieldText}>
                <div className={b.text}>
                  {(entry.meta || props.editable) && kit.itemText(entry, index, "meta", "p", b.kind)}
                  <Big
                    text={entry.title}
                    as={kit.sub as "h2"}
                    editor={props.editable ? kit.itemText(entry, index, "title", kit.sub) : undefined}
                    play={props.motion.scenes}
                    largest={19}
                    smallest={11.6}
                  />
                  {kit.itemText(entry, index, "text")}
                </div>
                <div className={b.text}>
                  {kit.list(entry, index, s.fieldList)}
                  {entry.tags?.length ? (
                    <p className={s.methods}>
                      <span>Methoden: </span>
                      {entry.tags.map((_, position) => (
                        <Fragment key={position}>
                          {position > 0 && ", "}
                          {kit.line(entry, index, "tags", position)}
                        </Fragment>
                      ))}
                    </p>
                  ) : null}
                  {(entry.href || props.editable) &&
                    kit.itemLink(
                      entry,
                      b.link,
                      kit.itemText({ ...entry, label: entry.label || plain(entry.title) }, index, "label", "span"),
                    )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </Wall>
  );
}

/** Two topics, two tracks that become one. */
export function Pairs(props: DesignSectionProps) {
  const kit = useKit(props);
  const marbles = ["gelb", "tomate", "pink", "wein"] as const;
  return (
    <Wall props={props} className={s.pairs}>
      <Lane />
      <div className={`${b.hold} ${b.clearRight}`}>
        <Intro kit={kit} props={props} className={s.side} largest={13} />
        <ul className={`${s.pairList} ${b.text}`}>
          {kit.items.map((entry, index) => (
            <li key={entry.id} data-item-id={entry.id}>
              <div className={s.merge}>
                {(entry.details || []).slice(0, 2).map((topic, position) => (
                  <div key={position} className={s.topic}>
                    <Pearl name={marbles[worldForText(topic) ?? position]} />
                    {kit.line(entry, index, "details", position, "span")}
                  </div>
                ))}
                <svg viewBox="0 0 100 200" preserveAspectRatio="none" aria-hidden="true">
                  {["M0 43C58 43 46 100 100 100", "M0 157C58 157 46 100 100 100"].map(d => (
                    <path key={d} d={d} className={s.tubeOut} />
                  ))}
                  {["M-2 43C58 43 46 100 102 100", "M-2 157C58 157 46 100 102 100"].map(d => (
                    <path key={d} d={d} className={s.tubeIn} />
                  ))}
                </svg>
              </div>
              <div className={s.pairText}>
                {(entry.meta || props.editable) && kit.itemText(entry, index, "meta", "p")}
                {kit.itemText(entry, index, "title", kit.sub, b.title)}
                {kit.itemText(entry, index, "text")}
                {(entry.href || (props.editable && entry.label)) &&
                  kit.itemLink(entry, b.link, kit.itemText(entry, index, "label", "span"))}
              </div>
            </li>
          ))}
        </ul>
        <After kit={kit} editable={props.editable} />
      </div>
    </Wall>
  );
}

const TEETH = 24;
/** Forms of support: a gear that rolls down the rack while the page scrolls. */
export function Formats(props: DesignSectionProps) {
  const kit = useKit(props);
  const gear = useRef<HTMLDivElement>(null),
    wheel = useRef<SVGSVGElement>(null);
  const reduced = useReducedMotion();
  const live = props.motion.scenes && !reduced;
  useEffect(() => {
    const box = gear.current,
      turn = wheel.current;
    if (!box || !turn || !live) return;
    let frame = 0;
    const draw = () => {
      frame = 0;
      const way = box.getBoundingClientRect().top - box.parentElement!.getBoundingClientRect().top;
      turn.style.rotate = `${((-way / (box.clientWidth / 2)) * 180) / Math.PI}deg`;
    };
    const wake = () => {
      frame ||= requestAnimationFrame(draw);
    };
    wake();
    addEventListener("scroll", wake, { passive: true });
    addEventListener("resize", wake);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", wake);
      removeEventListener("resize", wake);
      turn.style.rotate = "";
    };
  }, [live]);
  // the pitch circle has a radius of 100: circumference / teeth is one step of the rack
  const outline = Array.from({ length: TEETH }, (_, i) => {
    const at = (share: number, r: number) => {
      const a = ((i + share) / TEETH) * 2 * Math.PI;
      return `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
    };
    return `${at(-0.3, 93)}L${at(-0.15, 107)}L${at(0.15, 107)}L${at(0.3, 93)}`;
  }).join("L");
  return (
    <Wall props={props} className={s.formats}>
      <Lane />
      <div className={`${b.hold} ${b.clearRight}`}>
        <Intro kit={kit} props={props} className={s.side} largest={13} />
        {kit.has("attribution") && kit.text("attribution", "p", `${s.gearLine} ${b.text}`)}
        <div className={s.gearing}>
          <div className={s.gearTrack}>
            <div ref={gear} className={s.gear}>
              <svg ref={wheel} viewBox="-108 -108 216 216" aria-hidden="true">
                <path d={`M${outline}Z`} />
                {[0, 60, 120, 180, 240, 300].map(angle => (
                  <circle
                    key={angle}
                    cx={(74 * Math.cos((angle * Math.PI) / 180)).toFixed(2)}
                    cy={(74 * Math.sin((angle * Math.PI) / 180)).toFixed(2)}
                    r="12"
                    className={s.hole}
                  />
                ))}
                <circle r="54" className={s.hub} />
              </svg>
              {kit.has("attribution") && kit.text("attribution", "p", `${s.gearName} ${b.text}`)}
            </div>
          </div>
          <ol className={`${s.rack} ${b.text}`}>
            {kit.items.map((entry, index) => (
              <li key={entry.id} data-item-id={entry.id}>
                {(entry.meta || props.editable) && kit.itemText(entry, index, "meta", "p", s.small)}
                <Big
                  text={entry.title}
                  as={kit.sub as "h3"}
                  editor={props.editable ? kit.itemText(entry, index, "title", kit.sub) : undefined}
                  play={props.motion.scenes}
                  largest={11.5}
                  smallest={7}
                />
                {kit.itemText(entry, index, "text")}
                {kit.list(entry, index, s.fieldList)}
              </li>
            ))}
          </ol>
        </div>
        <After kit={kit} editable={props.editable} />
      </div>
    </Wall>
  );
}

/** Road2Goat as a long run: one ramp per stage, there and back. */
export function Route(props: DesignSectionProps) {
  const kit = useKit(props);
  const { items } = kit;
  return (
    <Wall props={props} plain className={s.route}>
      <div className={`${s.routeHead} ${b.text}`}>
        <div>
          {kit.has("subheading") && kit.text("subheading", "p", b.kind)}
          <Heading kit={kit} props={props} largest={10} smallest={6} />
        </div>
        <div className={s.mapLead}>
          {kit.has("text") && kit.text("text", "p", b.lead)}
          <Actions kit={kit} />
        </div>
      </div>
      {kit.has("attribution") && kit.text("attribution", "p", `${s.start} ${b.text}`)}
      <ol className={s.stages}>
        {items.map((entry, index) => (
          <li key={entry.id} data-item-id={entry.id} data-back={index % 2 ? "" : undefined}>
            <Part
              name={index % 2 ? "rueck" : "lauf"}
              priority={props.first && index === 0}
              sizes="100vw"
              className={s.ramp}
            />
            <div className={`${s.stageText} ${b.text}`}>
              <div>
                <Big
                  text={entry.title}
                  as={kit.sub as "h2"}
                  editor={props.editable ? kit.itemText(entry, index, "title", kit.sub) : undefined}
                  play={props.motion.scenes}
                  largest={13}
                  smallest={8}
                />
                {kit.itemText(entry, index, "label", "p", s.stageLine)}
              </div>
              <div>
                {kit.itemText(entry, index, "text")}
                {kit.list(entry, index, s.chips)}
              </div>
            </div>
          </li>
        ))}
      </ol>
      {kit.has("caption") && (
        <div className={`${s.goal} ${b.text}`}>
          <Big
            text={kit.c.caption || ""}
            as="p"
            editor={props.editable ? kit.text("caption", "p") : undefined}
            play={props.motion.scenes}
            largest={9.5}
            smallest={5.4}
          />
        </div>
      )}
    </Wall>
  );
}

/** What both sides bring along: a marble and a list for each of them. */
export function Terms(props: DesignSectionProps) {
  const kit = useKit(props);
  const { groups, rename } = useTerms(kit);
  const { c } = kit;
  return (
    <Wall props={props} className={s.terms}>
      <Lane side="left" />
      <div className={`${b.hold} ${b.clearLeft}`}>
        <Intro kit={kit} props={props} className={s.side} largest={13} />
        <div className={`${s.termGroups} ${b.text}`}>
          {groups.map(({ name, entries }, group) => (
            <div key={entries[0].entry.id}>
              <div className={s.termHead}>
                <Pearl name={group % 2 ? "ihr" : "wir"} />
                {(name || props.editable) && (
                  <EditableText
                    value={name}
                    as={kit.sub}
                    editable={props.editable}
                    onChange={rename(name)}
                    className={b.title}
                  />
                )}
              </div>
              <ul>
                {entries.map(({ entry, index }) => (
                  <li key={entry.id} data-item-id={entry.id}>
                    {kit.itemText(entry, index, "title", name ? kit.minor : kit.sub, s.termTitle)}
                    {kit.itemText(entry, index, "text")}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {(c.quote || c.attribution || c.caption || props.editable) && (
          <div className={`${s.pace} ${b.text}`}>
            {kit.text("attribution", "p", s.small)}
            <Big
              text={c.quote || ""}
              as="p"
              editor={props.editable ? kit.text("quote", "p") : undefined}
              play={props.motion.scenes}
              largest={10}
              smallest={5}
            />
            {kit.text("caption", "p", b.lead)}
          </div>
        )}
        <After kit={kit} editable={false} caption={false} />
      </div>
    </Wall>
  );
}

/** The people behind the two marbles, with the run between them. */
export function Portraits(props: DesignSectionProps) {
  const kit = useKit(props);
  const { items } = kit;
  return (
    <Wall props={props} className={s.portraits}>
      <div className={`${b.hold} ${b.text} ${s.portraitsHead}`}>
        <div>
          {kit.has("subheading") && kit.text("subheading", "p", b.kind)}
          <Heading kit={kit} props={props} largest={10.6} smallest={6} />
        </div>
        <div className={s.mapLead}>
          {kit.has("text") && kit.text("text", "p", b.lead)}
          <Actions kit={kit} />
        </div>
      </div>
      <div className={b.hold}>
        <Via className={s.midTop} />
        <Via className={s.midEnd} />
        <ul className={`${s.pair} ${b.text}`}>
          {items.map((entry, index) => (
            <li key={entry.id} data-item-id={entry.id}>
              {kit.photo(entry, index, s.portrait, "(max-width: 760px) 80vw, 360px")}
              <Big
                text={entry.title}
                as={kit.sub as "h2"}
                editor={props.editable ? kit.itemText(entry, index, "title", kit.sub) : undefined}
                play={props.motion.scenes}
                largest={15}
                smallest={9.8}
              />
              {kit.itemText(entry, index, "label", "p", s.small)}
              {kit.itemText(entry, index, "text", "p", b.lead)}
              {entry.details?.map((_, position) => (
                <Fragment key={position}>{kit.line(entry, index, "details", position, "p")}</Fragment>
              ))}
              {props.editable && !entry.details?.length && (
                <p className={s.note}>
                  Platz für die persönliche Vorstellung: Absätze im Feld „Persönlicher Text“ dieses Eintrags ergänzen.
                </p>
              )}
              <div className={s.reach}>
                {kit.mail(entry, index, b.link)}
                {kit.phone(entry, index, b.link)}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </Wall>
  );
}

/** Values as words over the whole width. */
export function Values(props: DesignSectionProps) {
  const kit = useKit(props);
  return (
    <Wall props={props} className={s.values}>
      <Lane />
      <div className={`${b.hold} ${b.clearRight}`}>
        <Intro kit={kit} props={props} className={s.side} largest={13} />
        <ul className={`${s.words} ${b.text}`}>
          {kit.items.map((entry, index) => (
            <li key={entry.id} data-item-id={entry.id}>
              <Big
                text={entry.title}
                as={kit.sub as "h3"}
                editor={props.editable ? kit.itemText(entry, index, "title", kit.sub) : undefined}
                play={props.motion.scenes}
                largest={18}
                smallest={7}
                phoneLargest={25}
              />
              <div className={s.wordText}>
                {(entry.meta || props.editable) && kit.itemText(entry, index, "meta", "p", s.small)}
                {kit.itemText(entry, index, "text")}
              </div>
            </li>
          ))}
        </ul>
        <After kit={kit} editable={props.editable} />
      </div>
    </Wall>
  );
}

/** Competences as marbles that carry their names, side by side in one tray. */
export function Constellation(props: DesignSectionProps) {
  const kit = useKit(props);
  const looks = ["rose", "tomate", "pink", "gelb"] as const;
  return (
    <Wall props={props} className={s.tray}>
      <Lane />
      <div className={`${b.hold} ${b.clearRight}`}>
        <Intro kit={kit} props={props} className={s.side} largest={13} />
        <ul className={`${s.names} ${b.text}`} style={{ "--n": kit.items.length } as CSSProperties}>
          {kit.items.map((entry, index) => (
            <li key={entry.id} data-item-id={entry.id}>
              <div className={s.nameBall}>
                <Pearl name={looks[entryWorld({ ...entry, id: "", title: entry.meta || entry.title }, index)]} />
                {kit.itemText(entry, index, "title", kit.sub, s.nameText)}
              </div>
              {(entry.meta || props.editable) && kit.itemText(entry, index, "meta", "p", s.small)}
              {(entry.text || props.editable) && kit.itemText(entry, index, "text")}
            </li>
          ))}
        </ul>
        <After kit={kit} editable={props.editable} />
      </div>
    </Wall>
  );
}

/** Places joined by a pipe that carries the name. */
export function Places(props: DesignSectionProps) {
  const kit = useKit(props);
  const { items } = kit;
  return (
    <Wall props={props} className={s.places}>
      <Lane />
      <div className={`${b.hold} ${b.clearRight}`}>
        <Intro kit={kit} props={props} className={s.side} largest={13} />
        <div className={`${s.join} ${b.text}`}>
          <Pearl name="ihr" />
          <Pearl name="wir" />
          {kit.has("caption") && kit.text("caption", "p", b.title)}
        </div>
        <ul className={`${s.placeList} ${b.text}`}>
          {items.map((entry, index) => (
            <li key={entry.id} data-item-id={entry.id}>
              <Big
                text={entry.title}
                as={kit.sub as "h3"}
                editor={props.editable ? kit.itemText(entry, index, "title", kit.sub) : undefined}
                play={props.motion.scenes}
                largest={22}
                smallest={10}
                phoneLargest={24}
              />
              {(entry.meta || props.editable) && kit.itemText(entry, index, "meta", "p", s.small)}
              {(entry.text || props.editable) && kit.itemText(entry, index, "text", "p", s.address)}
              {entry.href && kit.itemLink(entry, b.link, kit.itemText(entry, index, "label", "span"))}
            </li>
          ))}
        </ul>
        <After kit={kit} editable={false} caption={false} />
      </div>
    </Wall>
  );
}
