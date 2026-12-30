"use client";

import { useMemo, useRef, useState } from "react";
import type { ContentItem } from "@/lib/types";
import { planetWorld } from "@/lib/comondi-sections";
import { derivedFrom } from "../../../derived";
import { EditableChoice } from "../../../editable";
import type { DesignSectionProps } from "../contract";
import { useKit, useQuestions, type Kit } from "../kit";
import { useReducedMotion } from "../motion";
import { Frame } from "./home";
import { Actions, Arrow, cx, Intro, showWorld, Still, vars } from "./lib";
import { placesFor, Turntable } from "./turntable";
import base from "./base.module.css";
import css from "./service.module.css";

export const grounds = ["yellow", "sky", "mint", "lilac"] as const;
export const worldOf = ({ section, page }: DesignSectionProps) =>
  page.world ?? planetWorld(section.design.comondiPlanet);

/* ------------------------------------------------------------------ the world of the page, to turn and to visit */
export function PlanetHero(props: DesignSectionProps) {
  const { editable, motion, page, section, first } = props;
  const k = useKit(props);
  const reduced = useReducedMotion();
  const world = section.design.comondiPlanet ? planetWorld(section.design.comondiPlanet) : (page.world ?? 0);
  const [place, setPlace] = useState<string>();
  const work = page.sections.find(entry => entry.type === "comondi-service-work");
  const places = useMemo(
    () =>
      placesFor(
        world,
        (work?.content.items ?? []).slice(0, 7).map(({ id, title }) => ({ id, label: title })),
      ),
    [world, work],
  );
  const grid = useRef<HTMLDivElement>(null);
  const choose = (id: string) => {
    setPlace(now => (now === id ? undefined : id));
    showWorld(grid.current, reduced || !motion.scenes);
  };
  return (
    <Frame props={props} ground={grounds[world]} dome={false} className={css.hero}>
      <div ref={grid} className={cx(base.in, css.heroGrid)}>
        <div className={css.heroCopy}>
          <Intro k={k} size="h1" />
          <Actions k={k} />
        </div>
        <Turntable
          world={world}
          places={places}
          active={place}
          onActive={choose}
          moving={motion.scenes && !reduced}
          editable={editable}
          priority={first}
          label={k.c.subheading || "Welt"}
          className={css.heroWorld}
        />
        {places.length > 0 && (
          <ul
            className={css.stops}
            {...derivedFrom(
              editable,
              "Orte auf der Welt: Sie folgen den Einträgen des Leistungsabschnitts dieser Seite.",
              {
                section: work?.id,
              },
            )}
          >
            {places.map(entry => (
              <li key={entry.id}>
                {editable ? (
                  <span>{entry.label}</span>
                ) : (
                  <button type="button" aria-pressed={entry.id === place} onClick={() => choose(entry.id)}>
                    {entry.label}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ every question you mark couples a wagon */
export function Questions(props: DesignSectionProps) {
  const { editable, page, section } = props;
  const k = useKit(props);
  const questions = useQuestions(props);
  const world = worldOf(props);
  const odd = page.sections.findIndex(entry => entry.id === section.id) % 2 === 1;
  return (
    <Frame props={props} ground={odd ? "white" : grounds[world]}>
      <div className={cx(base.in, css.questions)}>
        <Intro k={k} />
        <div className={css.board} data-world={world} data-plain={odd || undefined}>
          <ul>
            {k.items.map((entry, index) => {
              const chosen = questions.isChosen(entry.id);
              return (
                <li key={entry.id} data-item-id={entry.id}>
                  <EditableChoice
                    editable={editable}
                    type="button"
                    className={css.question}
                    aria-pressed={chosen}
                    onChoose={() => questions.toggle(entry.id)}
                  >
                    <i aria-hidden="true">
                      <svg viewBox="0 0 24 24" focusable="false">
                        <path d="m5.5 12.5 4.3 4.3L18.5 8" />
                      </svg>
                    </i>
                    <span>
                      {k.itemText(entry, index, "title", "span", css.questionTitle)}
                      {(entry.text || editable) && k.itemText(entry, index, "text", "span", css.questionText)}
                    </span>
                  </EditableChoice>
                </li>
              );
            })}
          </ul>
        </div>
        <div className={css.entry}>
          {k.text("attribution", "p", base.h3)}
          {k.text("quote", "p", css.entryText)}
          <div className={css.freight} aria-hidden="true">
            <Still name="loco" />
            {k.items.map(
              (entry, index) =>
                questions.isChosen(entry.id) && (
                  <Still key={entry.id} name={`wagon-${(index % 5) as 0 | 1 | 2 | 3 | 4}`} className={css.coupled} />
                ),
            )}
          </div>
          {k.action("primary", cx(base.button, css.entryButton), <Arrow />, questions.href)}
          <p className={css.status} aria-live="polite">
            {questions.status || (!editable && k.c.caption)}
          </p>
          {editable && k.text("caption", "p", css.status)}
          {k.action("secondary", base.link, <Arrow />)}
        </div>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ what the work consists of, one picture per world */
type Part = { k: Kit; props: DesignSectionProps };
const Entry = ({
  k,
  entry,
  index,
  list = css.checks,
}: {
  k: Kit;
  entry: ContentItem;
  index: number;
  list?: string;
}) => (
  <>
    {k.itemText(entry, index, "title", k.sub, base.h3)}
    {k.itemText(entry, index, "meta", "p", css.meta)}
    {k.itemText(entry, index, "text")}
    {k.list(entry, index, list)}
  </>
);

/** Proven world: a house in section, every part of the work is a room under one roof. */
function House({ k }: Part) {
  return (
    <div className={css.site}>
      <Still name="crane" className={css.crane} />
      <div className={css.house}>
        <div className={css.roof}>{k.text("attribution", "p", css.roofSign)}</div>
        <ul className={css.rooms} data-odd={k.items.length % 2 ? "" : undefined}>
          {k.items.map((entry, index) => (
            <li key={entry.id} data-item-id={entry.id} className={css.room}>
              <Entry k={k} entry={entry} index={index} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Modern world: containers as steps, people climb from one stage to the next. */
function Steps({ k }: Part) {
  // More than five steps climb in two flights.
  const many = k.items.length > 5;
  const columns = many ? Math.ceil(k.items.length / 2) : k.items.length;
  return (
    <div className={css.climb}>
      <ol
        className={css.steps}
        data-many={many || undefined}
        style={vars({ "--count": columns, "--last": Math.ceil(k.items.length / columns) })}
      >
        {k.items.map((entry, index) => (
          <li
            key={entry.id}
            data-item-id={entry.id}
            style={vars({ "--i": index, "--col": index % columns, "--row": Math.floor(index / columns) + 1 })}
          >
            {index < 4 && <Still name={`folk-${index as 0 | 1 | 2 | 3}`} className={css.folk} />}
            <div className={css.container}>
              <Entry k={k} entry={entry} index={index} />
            </div>
          </li>
        ))}
        {k.has("attribution") && <li className={css.flag}>{k.text("attribution", "p")}</li>}
      </ol>
    </div>
  );
}

/** Hybrid world: two banks and one bridge; what lies between the first and the last entry carries it. */
function Bridge({ k }: Part) {
  const last = k.items.length - 1;
  const banks = k.items.length > 2;
  const between = banks ? k.items.slice(1, last) : k.items;
  const bank = (index: number, side: string) => (
    <div className={cx(css.bank, side)} data-item-id={k.items[index].id}>
      <Entry k={k} entry={k.items[index]} index={index} />
    </div>
  );
  return (
    <div className={css.crossing}>
      {banks && (
        <div className={css.banks}>
          {bank(0, css.oldBank)}
          {bank(last, css.newBank)}
        </div>
      )}
      <Still name="bridge" className={css.bridge} />
      <div className={css.river} />
      {k.has("attribution") && k.text("attribution", "p", base.h3)}
      <ul className={css.piers} style={vars({ "--count": Math.min(4, Math.max(1, between.length)) })}>
        {between.map((entry, position) => (
          <li key={entry.id} data-item-id={entry.id}>
            <Entry k={k} entry={entry} index={position + (banks ? 1 : 0)} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Next world: a path of lamps through the night, a robot at every station. */
const robots = ["robot-point", "robot-carry", "robot-stand", "robot-wave"] as const;
function Lights({ k }: Part) {
  return (
    <div className={css.path}>
      {k.has("attribution") && k.text("attribution", "p", base.h3)}
      <ol>
        {k.items.map((entry, index) => (
          <li key={entry.id} data-item-id={entry.id} data-reveal="">
            {index < 4 && <Still name={robots[index]} />}
            <div>
              <Entry k={k} entry={entry} index={index} />
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function ServiceWork(props: DesignSectionProps) {
  const k = useKit(props);
  const root = useRef<HTMLDivElement>(null);
  const world = worldOf(props);
  const Picture = [House, Steps, Bridge, Lights][world];
  return (
    <Frame props={props} ground={(["yellow", "white", "white", "night"] as const)[world]} className={css.work}>
      <div className={base.in} ref={root}>
        <Intro k={k} />
        <Picture k={k} props={props} />
        <div className={css.workEnd}>
          {k.text("caption", "p", base.h3)}
          <Actions k={k} />
        </div>
      </div>
    </Frame>
  );
}
