"use client";

import type { ContentItem } from "@/lib/types";
import { entryWorld } from "@/lib/comondi-sections";
import type { DesignSectionProps } from "../contract";
import { useKit, type Kit } from "../kit";
import { Part, Via, stations } from "./part";
import { Actions, Intro, Wall, worldGround } from "./section";
import { Big, Heading, WordRows } from "./type";
import b from "./base.module.css";
import s from "./home.module.css";

/** Pictures of the older designs show planets; the run has its own opening. Any other picture is shown. */
const ownPicture = (kit: Kit) => (kit.c.image && !/\/comondi\/planet/.test(kit.c.image.src) ? kit.c.image : undefined);

export function Hero(props: DesignSectionProps) {
  const kit = useKit(props);
  const { c, items } = kit;
  const hint = items.findIndex(entry => entry.id === "planet-interaction-hint");
  const links = items
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry, index }) => index !== hint && entry.href);
  const picture = ownPicture(kit);
  const below = c.caption || c.attribution || c.quote || links.length > 0;
  return (
    <Wall props={props} plain className={s.hero}>
      <div className={s.heroScene} data-own={picture ? "" : undefined}>
        {picture ? (
          kit.image(s.heroPicture, "(max-width: 760px) 100vw, 50vw", props.first)
        ) : (
          <Part name="start" priority={props.first} sizes="(max-width: 760px) 165vw, 100vw" className={s.heroPart} />
        )}
      </div>
      <div className={`${s.heroText} ${b.text}`}>
        {kit.has("subheading") && kit.text("subheading", "p", b.kind)}
        <Heading kit={kit} props={props} largest={12.5} smallest={9.4} phoneSmallest={12} phoneLargest={17} />
        {kit.has("text") && kit.text("text", "p", b.lead)}
        <Actions kit={kit} />
      </div>
      {below && (
        <div className={`${s.heroFoot} ${b.text}`}>
          {c.caption && kit.text("caption", "p", s.place)}
          {c.quote && kit.text("quote", "p")}
          {links.map(({ entry, index }) => (
            <span key={entry.id} data-item-id={entry.id}>
              {kit.itemLink(entry, b.link, kit.itemText(entry, index, "title", "span"))}
            </span>
          ))}
          {c.attribution &&
            kit.itemLink(
              { id: "", title: "", href: c.secondaryHref } as ContentItem,
              b.link,
              kit.text("attribution", "span"),
            )}
        </div>
      )}
      {props.editable && hint >= 0 && (
        <div className={`${s.heroHint} ${b.text}`} data-item-id={items[hint].id}>
          {kit.itemText(items[hint], hint, "title", "span")}
          {kit.itemText(items[hint], hint, "text", "span")}
        </div>
      )}
    </Wall>
  );
}

export function Proof(props: DesignSectionProps) {
  const kit = useKit(props);
  return (
    <Wall props={props} plain className={s.proof}>
      <Via className={s.laneTop} />
      <Via className={s.laneEnd} />
      <div className={`${b.hold} ${b.text} ${s.proofInner}`}>
        {kit.text("heading", "h2", s.proofHeading)}
        <WordRows
          entries={kit.items.map(entry => entry.title)}
          largest={9}
          smallest={5.1}
          render={i => (
            <span data-item-id={kit.items[i].id} className={s.word}>
              {kit.itemText(kit.items[i], i, "title", "span")}
            </span>
          )}
        />
      </div>
    </Wall>
  );
}

/** Four fields of work: four stations of the ride, each on its own wall. */
export function Worlds(props: DesignSectionProps) {
  const kit = useKit(props);
  const { items, c } = kit;
  const last = items.length - 1;
  return (
    <Wall props={props} plain className={s.worlds}>
      <Via className={s.laneTop} />
      <div className={`${b.pad} ${s.worldsIntro}`}>
        <div className={b.hold}>
          <Intro kit={kit} props={props} className={s.side} largest={13} />
        </div>
      </div>
      {items.map((entry, index) => {
        const world = entryWorld(entry, index) % 4;
        const own = Boolean(props.section.design.background);
        return (
          <article
            key={entry.id}
            data-item-id={entry.id}
            data-kb-ground={worldGround(entry, index)}
            data-side={index % 2 ? "right" : "left"}
            className={`${b.panel} ${b[worldGround(entry, index)]} ${s.station}`}
            style={own ? { background: "none" } : undefined}
          >
            <div className={s.stationPart}>
              <Part name={stations[world]} />
            </div>
            <div className={`${s.stationText} ${b.text}`}>
              {(entry.meta || props.editable) && kit.itemText(entry, index, "meta", "p", b.kind)}
              <Big
                text={entry.title}
                as={kit.sub as "h3"}
                editor={props.editable ? kit.itemText(entry, index, "title", kit.sub) : undefined}
                play={props.motion.scenes}
                largest={17}
                smallest={10.5}
                phoneLargest={17}
              />
              {(entry.label || props.editable) && kit.itemText(entry, index, "label", "p", s.stationLine)}
              {kit.itemText(entry, index, "text")}
              {kit.list(entry, index, s.lanes)}
              {(entry.image || props.editable) && kit.photo(entry, index, s.stationPhoto, "320px", null)}
              {(entry.href || props.editable) &&
                kit.itemLink(
                  entry,
                  b.link,
                  <span>
                    Mehr erfahren<span className={b.sr}> über {entry.title.replaceAll("\u00ad", "")}</span>
                  </span>,
                )}
              {index === last && (c.caption || c.primaryLabel || c.secondaryLabel) && (
                <div className={s.worldsEnd}>
                  {kit.text("caption")}
                  <Actions kit={kit} />
                </div>
              )}
            </div>
          </article>
        );
      })}
    </Wall>
  );
}

/** Intro and other sections with plain entries: statements that fill the width, one below the other. */
export function Statements(props: DesignSectionProps) {
  const kit = useKit(props);
  const { items, c } = kit;
  return (
    <Wall props={props} className={s.statements}>
      <Via className={s.laneRight} />
      <Via className={s.laneRightEnd} />
      <div className={b.hold}>
        <Intro kit={kit} props={props} className={s.side} largest={13} />
        <ol className={`${s.lines} ${b.text}`}>
          {items.map((entry, index) => (
            <li key={entry.id} data-item-id={entry.id}>
              <Big
                text={entry.title}
                as={kit.sub as "h3"}
                editor={props.editable ? kit.itemText(entry, index, "title", kit.sub) : undefined}
                play={props.motion.scenes}
                largest={11}
                smallest={6.6}
              />
              <div>
                {kit.itemText(entry, index, "text")}
                {(entry.href || (props.editable && entry.label)) &&
                  kit.itemLink(entry, b.link, kit.itemText(entry, index, "label", "span"))}
              </div>
            </li>
          ))}
        </ol>
        {(c.caption || c.primaryLabel || c.secondaryLabel || props.editable) && (
          <div className={`${s.after} ${b.text}`}>
            {c.caption && kit.text("caption", "p", b.lead)}
            <Actions kit={kit} />
          </div>
        )}
      </div>
    </Wall>
  );
}

export function Team(props: DesignSectionProps) {
  const kit = useKit(props);
  const { items, c } = kit;
  return (
    <Wall props={props} className={s.team}>
      <Via className={s.laneRight} />
      <Via className={s.laneRightEnd} />
      <div className={b.hold}>
        <Intro kit={kit} props={props} className={s.side} largest={13} />
        <ul className={`${s.people} ${b.text}`}>
          {items.map((entry, index) => (
            <li key={entry.id} data-item-id={entry.id}>
              {kit.photo(entry, index, s.portrait, "(max-width: 760px) 90vw, 420px")}
              <div>
                {kit.itemText(entry, index, "title", kit.sub, b.title)}
                {kit.itemText(entry, index, "label", "p", s.role)}
                {kit.itemText(entry, index, "text")}
                <div className={s.reach}>
                  {kit.mail(entry, index, b.link)}
                  {kit.phone(entry, index, b.link)}
                </div>
              </div>
            </li>
          ))}
        </ul>
        {(c.caption || c.primaryLabel || c.secondaryLabel || props.editable) && (
          <div className={`${s.after} ${b.text}`}>
            {c.caption && kit.text("caption", "p", b.lead)}
            <Actions kit={kit} />
          </div>
        )}
      </div>
    </Wall>
  );
}

/** The goal: the two marbles come to rest as the colon of the name. */
export function Goal(props: DesignSectionProps) {
  const kit = useKit(props);
  return (
    <Wall props={props} plain className={s.goal}>
      <Via className={s.goalMouth} />
      <div className={`${s.goalText} ${b.text}`}>
        {kit.has("subheading") && kit.text("subheading", "p", b.kind)}
        <Heading kit={kit} props={props} largest={14} smallest={9} />
        {kit.has("text") && kit.text("text", "p", b.lead)}
        <Actions kit={kit} />
      </div>
      <Part name="ziel" sizes="100vw" className={s.goalPart} />
    </Wall>
  );
}
