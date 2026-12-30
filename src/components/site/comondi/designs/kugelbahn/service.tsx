"use client";

import { useState, type CSSProperties } from "react";
import type { ContentItem } from "@/lib/types";
import { planetWorld } from "@/lib/comondi-sections";
import { EditableChoice } from "../../../editable";
import type { DesignSectionProps } from "../contract";
import { useKit, useQuestions, type Kit } from "../kit";
import { Part, Via, parts, stations } from "./part";
import { Actions, Intro, Lane, Pearl, Still, Wall, groundOf, sceneFor } from "./section";
import { Big, Heading, Fit } from "./type";
import b from "./base.module.css";
import s from "./service.module.css";

const worldOf = (props: DesignSectionProps) =>
  (props.section.design.comondiPlanet ? planetWorld(props.section.design.comondiPlanet) : (props.page.world ?? 0)) % 4;

/** Opening of a service page: its station at work. */
export function PlanetHero(props: DesignSectionProps) {
  const kit = useKit(props);
  const { c } = kit;
  const name = stations[worldOf(props)];
  const parentLink = Boolean(props.page.parent && c.secondaryHref === props.page.parent.href);
  return (
    <Wall props={props} plain className={s.hero}>
      <Via className={s.heroMouth} />
      <div className={`${s.heroText} ${b.text}`}>
        {kit.has("subheading") && kit.text("subheading", "p", b.kind)}
        <Heading kit={kit} props={props} largest={15} smallest={10.4} />
        {kit.has("text") && kit.text("text", "p", b.lead)}
        <Actions kit={kit} hideSecondary={parentLink && !props.editable} />
      </div>
      <div className={s.heroPart} style={{ "--r": parts[name]?.ratio ?? 1 } as CSSProperties}>
        <Part name={name} priority={props.first} />
      </div>
    </Wall>
  );
}

/** Questions as tracks: whoever recognises one lets its marble roll; the choice travels into the enquiry. */
export function Questions(props: DesignSectionProps) {
  const kit = useKit(props);
  const { c, items } = kit;
  const questions = useQuestions(props);
  const { editable } = props;
  return (
    <Wall props={props} className={s.questions}>
      <Lane side="left" />
      <div className={`${b.hold} ${b.clearLeft} ${s.qGrid}`}>
        <div className={s.qMain}>
          <Intro kit={kit} props={props} className={s.stack} largest={13} smallest={8} />
          <ul className={`${s.qList} ${b.text}`}>
            {items.map((entry, index) => (
              <li key={entry.id} data-item-id={entry.id}>
                <EditableChoice
                  editable={editable}
                  type="button"
                  className={s.track}
                  data-on={questions.isChosen(entry.id) ? "" : undefined}
                  aria-pressed={questions.isChosen(entry.id)}
                  onChoose={() => !editable && questions.toggle(entry.id)}
                >
                  <Pearl name={index % 2 ? "wir" : "ihr"} className={s.trackBall} />
                  {kit.itemText(entry, index, "title", "span")}
                </EditableChoice>
                {(entry.text || editable) && kit.itemText(entry, index, "text", "p", s.qAnswer)}
              </li>
            ))}
          </ul>
          <div className={`${s.qSend} ${b.text}`}>
            <p role="status" className={questions.status ? undefined : b.sr}>
              {questions.status}
            </p>
            {(editable || !questions.count) && c.caption && kit.text("caption", "p")}
            {kit.action("primary", b.button, undefined, questions.href)}
          </div>
        </div>
        <aside className={`${s.qAside} ${b.text}`}>
          <Still name={stations[worldOf(props)]} className={s.qStill} sizes="(max-width: 899px) 100vw, 46vw" />
          {(c.attribution || c.quote || editable) && (
            <div>
              {kit.text("attribution", kit.sub, b.title)}
              {kit.text("quote", "p", b.lead)}
            </div>
          )}
        </aside>
      </div>
    </Wall>
  );
}

/** What co:mondi does, drawn in the mechanics of the station. */
export function ServiceWork(props: DesignSectionProps) {
  const kit = useKit(props);
  const { c, items } = kit;
  const world = worldOf(props);
  const View = world === 2 && items.length > 2 ? Seesaw : [Tubes, Loops, Loops, Rings][world];
  return (
    <Wall props={props} className={s.work}>
      <Lane />
      <div className={`${b.hold} ${b.clearRight}`}>
        <Intro kit={kit} props={props} className={s.side} largest={13} />
        <div className={`${b.text} ${s.stage}`} data-ground={groundOf(props.section, props.page)}>
          <View kit={kit} editable={props.editable} />
        </div>
        {(c.caption || c.primaryLabel || c.secondaryLabel || props.editable) && (
          <div className={`${s.after} ${b.text}`}>
            {kit.has("caption") && kit.text("caption", "p", s.note)}
            <Actions kit={kit} />
          </div>
        )}
      </div>
    </Wall>
  );
}
interface ViewProps {
  kit: Kit;
  editable: boolean;
}
const beads = ["tomate", "pink", "wein", "gelb", "rose"] as const;

/** Projekte & Prozesse: one track, a switch for each entry, sorted into clear tubes. */
function Tubes({ kit, editable }: ViewProps) {
  return (
    <div className={s.tubes}>
      {kit.has("attribution") && (
        <div className={s.feed}>
          <Pearl name="ihr" />
          <Pearl name="wir" />
          {kit.text("attribution", "p")}
        </div>
      )}
      <ol className={s.tubeList}>
        {kit.items.map((entry, index) => (
          <li key={entry.id} data-item-id={entry.id} className={s.tube}>
            <i className={s.gate} aria-hidden="true" />
            {(entry.meta || editable) && kit.itemText(entry, index, "meta", "p", s.small)}
            <Fit text={entry.title}>{kit.itemText(entry, index, "title", kit.sub, b.title)}</Fit>
            {kit.itemText(entry, index, "text")}
            {kit.list(entry, index, s.beads, "details", <Pearl name={beads[index % beads.length]} />)}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Agile Transformation: every stage is a loop; the marble takes the momentum along. */
function Loops({ kit, editable }: ViewProps) {
  const [on, setOn] = useState(0);
  return (
    <ol className={s.loops}>
      {kit.items.map((entry, index) => (
        <li
          key={entry.id}
          data-item-id={entry.id}
          data-on={on === index ? "" : undefined}
          onPointerEnter={() => setOn(index)}
          onFocus={() => setOn(index)}
          className={s.loop}
          style={{ "--i": index } as CSSProperties}
        >
          <div className={s.ring}>
            <span className={s.spin} aria-hidden="true">
              <Pearl name={index % 2 ? "wir" : "ihr"} />
            </span>
            {(entry.meta || editable) && kit.itemText(entry, index, "meta", "p")}
          </div>
          <Fit text={entry.title}>{kit.itemText(entry, index, "title", kit.sub, b.title)}</Fit>
          {kit.itemText(entry, index, "text")}
          {kit.list(entry, index, s.plain)}
        </li>
      ))}
      {kit.has("attribution") && <li className={s.loopEnd}>{kit.text("attribution", "p")}</li>}
    </ol>
  );
}

/** Hybride Zusammenarbeit: two sides on one beam. Moving the marble tips it. */
function Seesaw({ kit, editable }: ViewProps) {
  const { items } = kit;
  const [value, setValue] = useState(0);
  const last = items.length - 1;
  const bank = (entry: ContentItem, index: number, side: "left" | "right") => (
    <div className={s.bank} data-side={side} data-item-id={entry.id}>
      {(entry.meta || editable) && kit.itemText(entry, index, "meta", "p", s.small)}
      <Fit text={entry.title}>{kit.itemText(entry, index, "title", kit.sub, b.title)}</Fit>
      {kit.itemText(entry, index, "text")}
      {kit.list(entry, index, s.beads, "details", <Pearl name={side === "left" ? "gelb" : "wir"} />)}
    </div>
  );
  return (
    <div className={s.seesaw} style={{ "--t": value / 100 } as CSSProperties}>
      <div className={s.banks}>
        {bank(items[0], 0, "left")}
        {bank(items[last], last, "right")}
      </div>
      <div className={s.beam}>
        <Pearl name="ihr" className={s.beamBall} />
        {!editable && (
          <input
            type="range"
            min={-100}
            max={100}
            step={5}
            value={value}
            aria-label="Kugel auf der Wippe bewegen"
            aria-valuetext={
              value === 0
                ? "im Gleichgewicht"
                : `mehr ${(value < 0 ? items[0] : items[last]).title.replaceAll("\u00ad", "")}`
            }
            onChange={event => setValue(Number(event.target.value))}
          />
        )}
      </div>
      <i className={s.pivot} aria-hidden="true" />
      {kit.has("attribution") && kit.text("attribution", "p", s.beamNote)}
      <ul className={s.middle}>
        {items.slice(1, last).map((entry, i) => (
          <li key={entry.id} data-item-id={entry.id}>
            {(entry.meta || editable) && kit.itemText(entry, i + 1, "meta", "p", s.small)}
            <Fit text={entry.title}>{kit.itemText(entry, i + 1, "title", kit.sub, b.title)}</Fit>
            {kit.itemText(entry, i + 1, "text")}
            {kit.list(entry, i + 1, s.plain)}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** KI im Arbeitsalltag: the way leads through rings of light, each a little brighter. */
function Rings({ kit, editable }: ViewProps) {
  const [on, setOn] = useState(kit.items.length - 1);
  return (
    <ol className={s.rings}>
      {kit.items.map((entry, index) => (
        <li
          key={entry.id}
          data-item-id={entry.id}
          data-lit={editable || index <= on ? "" : undefined}
          onPointerEnter={() => setOn(index)}
          onPointerLeave={() => setOn(kit.items.length - 1)}
          style={{ "--i": index, "--of": Math.max(1, kit.items.length - 1) } as CSSProperties}
        >
          <span className={s.halo} aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          {(entry.meta || editable) && kit.itemText(entry, index, "meta", "p", s.small)}
          <Fit text={entry.title}>{kit.itemText(entry, index, "title", kit.sub, b.title)}</Fit>
          {kit.itemText(entry, index, "text")}
          {kit.list(entry, index, s.plain)}
        </li>
      ))}
      {kit.has("attribution") && <li className={s.ringEnd}>{kit.text("attribution", "p")}</li>}
    </ol>
  );
}

/** Articles beside a subject: scenes of the run as pictures. */
export function Related(props: DesignSectionProps) {
  const kit = useKit(props);
  const { items } = kit;
  return (
    <Wall props={props} className={s.related}>
      <Lane />
      <div className={`${b.hold} ${b.clearRight}`}>
        <Intro kit={kit} props={props} className={s.side} largest={13} />
        <ul className={`${s.relatedList} ${b.text}`}>
          {items.map((entry, index) => (
            <li key={entry.id} data-item-id={entry.id} data-link={entry.href ? "" : undefined}>
              {entry.image || props.editable ? (
                kit.photo(
                  entry,
                  index,
                  s.relatedPicture,
                  "(max-width: 760px) 100vw, 40vw",
                  <Still name={sceneFor(`${entry.href} ${entry.title}`, index)} />,
                )
              ) : (
                <Still
                  name={sceneFor(`${entry.href} ${entry.title}`, index)}
                  className={s.relatedPicture}
                  sizes="(max-width: 760px) 100vw, 40vw"
                />
              )}
              <div>
                {(entry.meta || props.editable) && kit.itemText(entry, index, "meta", "p", s.small)}
                <Big
                  text={entry.title}
                  as={kit.sub as "h3"}
                  editor={props.editable ? kit.itemText(entry, index, "title", kit.sub) : undefined}
                  play={props.motion.scenes}
                  largest={17}
                  smallest={9.6}
                />
                {kit.itemText(entry, index, "text")}
                {(entry.href || props.editable) &&
                  kit.itemLink(
                    entry,
                    `${b.link} ${b.whole}`,
                    <>
                      {kit.itemText({ ...entry, label: entry.label || "Beitrag lesen" }, index, "label", "span")}
                      <span className={b.sr}>: {entry.title}</span>
                    </>,
                  )}
              </div>
            </li>
          ))}
        </ul>
        {(kit.c.primaryLabel || kit.c.secondaryLabel) && (
          <div className={`${s.after} ${b.text}`}>
            <Actions kit={kit} />
          </div>
        )}
      </div>
    </Wall>
  );
}

/** Last section of a subpage: the marbles come to rest under the bell. */
export function Next(props: DesignSectionProps) {
  const kit = useKit(props);
  const { items } = kit;
  return (
    <Wall props={props} plain className={s.next}>
      <div className={s.nextGrid}>
        <div className={`${s.nextText} ${b.text}`}>
          {kit.has("subheading") && kit.text("subheading", "p", b.kind)}
          <Heading kit={kit} props={props} largest={14} smallest={9.4} />
          {kit.has("text") && kit.text("text", "p", b.lead)}
          <Actions kit={kit} />
        </div>
        <Part name="halt" sizes="(max-width: 899px) 90vw, 40vw" className={s.nextPart} />
        {items.length > 0 && (
          <ul className={`${s.nextPeople} ${b.text}`}>
            {items.map((entry, index) => (
              <li key={entry.id} data-item-id={entry.id}>
                {kit.photo(entry, index, s.face, "120px")}
                <div>
                  {kit.itemText(entry, index, "title", kit.sub, s.name)}
                  {kit.itemText(entry, index, "label", "p", s.small)}
                  {(entry.text || props.editable) && kit.itemText(entry, index, "text", "p", s.small)}
                  {kit.mail(entry, index, b.link)}
                  {kit.phone(entry, index, b.link)}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Wall>
  );
}
