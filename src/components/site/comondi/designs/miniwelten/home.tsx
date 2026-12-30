"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import type { ContentItem } from "@/lib/types";
import { entryWorld } from "@/lib/comondi-sections";
import { contrastRatio, onAccent } from "@/lib/theme";
import { EditableChoice } from "../../../editable";
import type { DesignSectionProps } from "../contract";
import { useFaq, useKit } from "../kit";
import { clamp01, useReducedMotion, useTrack } from "../motion";
import {
  Actions,
  Arrow,
  cx,
  Intro,
  measured,
  pathOf,
  rounded,
  showWorld,
  Still,
  usePrevious,
  useWidth,
  vars,
  type Point,
} from "./lib";
import { still, type StillName } from "./media";
import { placesFor, Turntable } from "./turntable";
import base from "./base.module.css";
import css from "./home.module.css";

/** Frame of a section with its ground; `dome` gives it the round upper edge. */
export function Frame({
  props,
  ground,
  dome = true,
  className,
  children,
}: {
  props: DesignSectionProps;
  ground: "yellow" | "sky" | "mint" | "lilac" | "white" | "night";
  dome?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const { frame, anchors, first, section } = props;
  // A colour chosen for the panels brings a text colour that can be read on it.
  const { cardBackground: panel, textColor } = section.design;
  const ink =
    panel && (textColor && contrastRatio(textColor, panel) >= 4.5 ? textColor : onAccent("#1c1533", "#ffffff", panel));
  return (
    <section
      {...frame}
      style={ink ? { ...frame.style, ...vars({ "--mw-panel-ink": ink }) } : frame.style}
      className={cx(frame.className, base.section, base[ground], dome && !first && base.dome, className)}
    >
      {anchors}
      {children}
    </section>
  );
}

/* ------------------------------------------------------------------ what the team brings along: a goods train */
/** Colours of the loads in the pictures wagon-0 … wagon-4. */
const loads = ["#f2c23c", "#7bbeef", "#70d9a6", "#b89aee", "#f1e6e3"];
export function Proof(props: DesignSectionProps) {
  const k = useKit(props);
  const train = useRef<HTMLUListElement>(null);
  const reduced = useReducedMotion();
  useTrack(train, progress => train.current?.style.setProperty("--roll", (0.5 - progress).toFixed(3)), {
    mode: "passing",
    enabled: props.motion.scenes && !reduced,
  });
  return (
    <Frame props={props} ground="white" className={css.proof}>
      <div className={base.in}>
        {k.has("heading") && k.text("heading", "p", cx(base.h3, css.proofTitle))}
        {k.has("text") && k.text("text", "p", base.lead)}
      </div>
      <ul ref={train} className={css.train} data-short={k.items.length < 7 ? "" : undefined}>
        {k.items.map((entry, index) => (
          <li
            key={entry.id}
            data-item-id={entry.id}
            className={css.wagon}
            style={{
              ...vars({ "--load": loads[index % 5] }),
              borderImageSource: `url("${still(`wagon-${(index % 5) as 0 | 1 | 2 | 3 | 4}`)}")`,
            }}
          >
            {k.itemText(entry, index, "title", "p", css.wagonName)}
            {k.itemText(entry, index, "text", "p", css.wagonText)}
          </li>
        ))}
        <li className={css.engine} aria-hidden="true">
          <Still name="loco" />
        </li>
      </ul>
    </Frame>
  );
}

/* ------------------------------------------------------------------ the four worlds as a turntable */
const groundOf = (world: number) => `var(--mw-${(["yellow", "sky", "mint", "lilac"] as const)[world]})`;

function World({
  k,
  entry,
  index,
  world,
  editable,
  moving,
  place,
  onPlace,
  panel,
}: {
  k: ReturnType<typeof useKit>;
  entry: ContentItem;
  index: number;
  world: number;
  editable: boolean;
  moving: boolean;
  place?: string;
  onPlace?: (id: string) => void;
  /** Role and names of the text next to the world, which the stops above it switch. */
  panel?: HTMLAttributes<HTMLElement>;
}) {
  const places = useMemo(
    () =>
      placesFor(
        world,
        (entry.details ?? []).map((label, position) => ({ id: String(position), label })),
      ),
    [world, entry.details],
  );
  return (
    <>
      <Turntable
        world={world}
        places={places}
        active={place}
        onActive={onPlace}
        moving={moving}
        editable={editable}
        label={entry.title}
        className={css.table}
      />
      <div className={css.worldCopy} data-item-id={entry.id} {...panel}>
        {k.itemText(entry, index, "meta", "p", base.kicker)}
        {k.itemLink(entry, css.worldTitle, k.itemText(entry, index, "title", k.sub, base.h2))}
        {k.itemText(entry, index, "label", "p", css.worldClaim)}
        {k.itemText(entry, index, "text", "p", css.worldText)}
        {entry.image && k.photo(entry, index, css.worldPhoto, "(max-width: 760px) 90vw, 30vw", null)}
        {places.length > 0 && (
          <ul className={css.places}>
            {places.map((entryPlace, position) => (
              <li key={entryPlace.id}>
                {editable ? (
                  <span className={css.place}>
                    <i aria-hidden="true" />
                    {k.line(entry, index, "details", position)}
                  </span>
                ) : (
                  <button
                    type="button"
                    className={css.place}
                    aria-pressed={place === entryPlace.id}
                    onClick={() => onPlace?.(entryPlace.id)}
                  >
                    <i aria-hidden="true" />
                    {entryPlace.label}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {!editable && entry.href && (
          <p className={base.actions}>
            {k.itemLink(
              entry,
              cx(base.button, "ws-button-primary"),
              <>
                <span>
                  Mehr erfahren<span className={base.srOnly}>: {entry.title}</span>
                </span>
                <Arrow />
              </>,
            )}
          </p>
        )}
      </div>
    </>
  );
}

export function Worlds(props: DesignSectionProps) {
  const { editable, motion, section } = props;
  const k = useKit(props);
  const [chosen, setChosen] = useState(0);
  const [place, setPlace] = useState<string>();
  const tabs = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const active = Math.min(chosen, Math.max(0, k.items.length - 1));
  const entry = k.items[active];
  const world = entry ? entryWorld(entry, active) : 0;
  const before = usePrevious(world);
  const own = Boolean(section.design.background);
  const choose = (index: number) => {
    setChosen(index);
    setPlace(undefined);
  };
  const keys = (event: KeyboardEvent) => {
    const count = k.items.length;
    const next = { ArrowRight: active + 1, ArrowLeft: active - 1, Home: 0, End: count - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const index = (next + count) % count;
    choose(index);
    tabs.current?.querySelectorAll<HTMLElement>("[role=tab]")[index]?.focus();
  };
  const id = section.anchor || section.id;
  if (editable)
    return (
      <Frame props={props} ground="yellow" className={css.worlds}>
        <div className={base.in}>
          <Intro k={k} />
          {k.text("caption", "p", base.kicker)}
          {k.items.map((item, index) => {
            const own = entryWorld(item, index);
            return (
              <div key={item.id} className={css.worldOpen} style={vars({ "--ground": groundOf(own) })}>
                <div className={css.world}>
                  <World k={k} entry={item} index={index} world={own} editable moving={false} />
                </div>
              </div>
            );
          })}
          <Actions k={k} />
        </div>
      </Frame>
    );
  return (
    <Frame props={props} ground={(["yellow", "sky", "mint", "lilac"] as const)[before]} className={css.worlds}>
      {!own && (
        <div key={world} className={css.grow} style={vars({ "--ground": groundOf(world) })} aria-hidden="true" />
      )}
      <div ref={stage} className={cx(base.in, css.worldsGrid)}>
        <div className={css.worldsHead}>
          <Intro k={k} />
          {k.text("caption", "p", base.kicker)}
          {k.items.length > 1 && (
            <div
              ref={tabs}
              className={css.tabs}
              role="tablist"
              aria-label={k.c.subheading || "Welten"}
              onKeyDown={keys}
            >
              {k.items.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  id={`${id}-tab-${index}`}
                  aria-selected={index === active}
                  aria-controls={`${id}-welt`}
                  tabIndex={index === active ? 0 : -1}
                  onClick={() => choose(index)}
                >
                  <Still name={`world-${entryWorld(item, index) as 0 | 1 | 2 | 3}`} />
                  <span>{item.title}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        {entry && (
          <World
            key={entry.id}
            k={k}
            entry={entry}
            index={active}
            world={world}
            editable={false}
            moving={motion.scenes && !reduced}
            place={place}
            onPlace={value => {
              setPlace(now => (now === value ? undefined : value));
              showWorld(stage.current, reduced || !motion.scenes);
            }}
            panel={{ role: "tabpanel", id: `${id}-welt`, "aria-labelledby": `${id}-tab-${active}` }}
          />
        )}
        <Actions k={k} className={css.worldsMore} />
      </div>
      {/* Without scripts nobody can switch: the other worlds follow as a list. */}
      <noscript>
        <ul className={cx(base.in, css.unscripted)}>
          {k.items.slice(1).map((item, index) => (
            <li key={item.id}>
              {k.itemText(item, index + 1, "meta", "p", base.kicker)}
              {k.itemLink(item, css.worldTitle, k.itemText(item, index + 1, "title", k.sub, base.h2))}
              {k.itemText(item, index + 1, "label", "p", css.worldClaim)}
              {k.itemText(item, index + 1, "text", "p", css.worldText)}
              {k.list(item, index + 1, css.unscriptedList)}
            </li>
          ))}
        </ul>
      </noscript>
    </Frame>
  );
}

/* ------------------------------------------------------------------ three small planets, joined by a line */
const scenes: StillName[] = ["team", "craft", "energy", "talk", "handover", "tempo", "hill", "solution"];

export function Culture(props: DesignSectionProps & { variant: "intro" | "culture" }) {
  const k = useKit(props);
  const pictures: StillName[] = props.variant === "intro" ? ["switch", "handover", "craft", "talk"] : scenes;
  return (
    <Frame props={props} ground={props.variant === "intro" ? "sky" : "white"}>
      <div className={base.in}>
        <div className={css.cultureHead}>
          <Intro k={k} />
        </div>
        <ul className={css.rocks} style={vars({ "--count": Math.min(k.items.length, 3) })}>
          {k.items.map((entry, index) => (
            <li key={entry.id} data-item-id={entry.id} className={css.rock} data-reveal="">
              {entry.image ? (
                k.photo(entry, index, css.rockPhoto, "(max-width: 760px) 90vw, 30vw")
              ) : (
                <Still name={pictures[index % pictures.length]} />
              )}
              <div>
                {k.itemText(entry, index, "title", k.sub, base.h3)}
                {k.itemText(entry, index, "text")}
                {(entry.href || props.editable) &&
                  (entry.label || props.editable) &&
                  k.itemLink(
                    entry,
                    base.link,
                    <>
                      {k.itemText(entry, index, "label", "span")}
                      <Arrow />
                    </>,
                  )}
              </div>
            </li>
          ))}
        </ul>
        {k.text("caption", "p", base.kicker)}
        <Actions k={k} />
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ six stops on one line, with a train to pull */
const steps: StillName[] = ["talk", "hands", "solution", "tempo", "hill", "handover"];

export function Process(props: DesignSectionProps) {
  const { editable, motion } = props;
  const k = useKit(props);
  const plan = useRef<HTMLDivElement>(null);
  const train = useRef<HTMLButtonElement>(null);
  const width = useWidth(plan, 1180);
  const reduced = useReducedMotion();
  const calm = reduced || !motion.scenes;
  const count = Math.max(1, k.items.length);
  const [at, setAt] = useState(0);
  const active = Math.min(at, count - 1);
  const position = useRef(0);
  const frame = useRef(0);
  const small = width < 700;
  const height = small ? 118 : 190;
  // The line climbs from stop to stop and falls back, with the bends of a line plan.
  const line = useMemo(() => {
    const cell = width / count;
    const level = (index: number) => {
      const levels = small ? [78, 52] : [140, 74, 112, 60, 128, 86];
      return levels[index % levels.length];
    };
    const corners: Point[] = [[-200, level(0)]];
    for (let index = 0; index < count; index++) {
      const x = cell * (index + (small ? 0.5 : 0)) + (small ? 0 : 26);
      const y = level(index);
      const next = level(index + 1);
      const run = Math.min(cell * 0.62, Math.max(cell * 0.3, cell - Math.abs(next - y) * 1.2 - 18));
      corners.push([x, y]);
      if (index < count - 1) corners.push([x + run, y], [Math.min(x + cell - 12, x + run + Math.abs(next - y)), next]);
    }
    corners.push([width + 400, corners[corners.length - 1][1]]);
    return measured(rounded(corners, 26));
  }, [width, count, small]);
  const stops = useMemo(
    () =>
      Array.from({ length: count }, (_, index) => {
        const x = (width / count) * (index + (small ? 0.5 : 0)) + (small ? 0 : 26);
        const point = line.points.reduce((best, value) =>
          Math.abs(value[0] - x) < Math.abs(best[0] - x) ? value : best,
        );
        const distance = line.nearest(point);
        return { x: point[0], y: point[1], distance };
      }),
    [count, line, small, width],
  );
  const put = useCallback(
    (distance: number) => {
      position.current = distance;
      const half = small ? 26 : 46;
      const [ax, ay] = line.at(distance - half),
        [bx, by] = line.at(distance + half);
      const angle = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
      if (train.current)
        train.current.style.transform = `translate(${((ax + bx) / 2).toFixed(1)}px, ${((ay + by) / 2).toFixed(1)}px) translate(-50%, -100%) rotate(${angle.toFixed(1)}deg)`;
      plan.current?.style.setProperty("--done", (distance / line.length).toFixed(4));
    },
    [line, small],
  );
  const drive = useCallback(
    (index: number) => {
      cancelAnimationFrame(frame.current);
      const from = position.current,
        way = stops[index].distance - from;
      if (calm || Math.abs(way) < 1) return put(stops[index].distance);
      const begin = performance.now(),
        time = Math.min(1500, 420 + Math.abs(way) * 1.6);
      const tick = (now: number) => {
        const t = clamp01((now - begin) / time);
        put(from + way * (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2));
        if (t < 1) frame.current = requestAnimationFrame(tick);
      };
      frame.current = requestAnimationFrame(tick);
    },
    [calm, put, stops],
  );
  const known = useRef("");
  useEffect(() => {
    // A new width puts the train back on its stop at once; a new choice drives there.
    const layout = `${width}:${count}`;
    if (known.current !== layout) put(stops[active].distance);
    else drive(active);
    known.current = layout;
  }, [active, count, drive, put, stops, width]);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const pull = useRef(false);
  const nearest = (x: number) =>
    stops.reduce((best, stop, index) => (Math.abs(stop.x - x) < Math.abs(stops[best].x - x) ? index : best), 0);
  const down = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button) return;
    pull.current = true;
    cancelAnimationFrame(frame.current);
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent) => {
    if (!pull.current || !plan.current) return;
    const x = Math.min(
      stops[count - 1].x,
      Math.max(stops[0].x, event.clientX - plan.current.getBoundingClientRect().left),
    );
    const point = line.points.reduce((best, value) => (Math.abs(value[0] - x) < Math.abs(best[0] - x) ? value : best));
    put(line.nearest([x, point[1]]));
    setAtQuiet(nearest(x));
  };
  // While pulling, the text changes with the nearest stop but the train stays under the finger.
  const quiet = useRef(false);
  const setAtQuiet = (index: number) => {
    if (index === active) return;
    quiet.current = true;
    known.current = "";
    setAt(index);
  };
  const up = () => {
    if (!pull.current) return;
    pull.current = false;
    drive(active);
  };
  const keys = (event: KeyboardEvent) => {
    const next = {
      ArrowRight: active + 1,
      ArrowUp: active + 1,
      ArrowLeft: active - 1,
      ArrowDown: active - 1,
      Home: 0,
      End: count - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setAt(Math.min(count - 1, Math.max(0, next)));
  };
  const panel = (entry: ContentItem, index: number) => (
    <>
      <Still name={steps[index % steps.length]} className={css.stepPicture} />
      <div className={css.stepCopy}>
        {k.itemText(entry, index, "label", "p", base.kicker)}
        {k.itemText(entry, index, "title", k.sub, base.h2)}
        {k.itemText(entry, index, "text", "p", css.stepText)}
      </div>
    </>
  );
  return (
    <Frame props={props} ground="night" className={css.process}>
      <div className={base.in}>
        <Intro k={k} />
        {editable ? (
          <ol className={css.stepsOpen}>
            {k.items.map((entry, index) => (
              <li key={entry.id} data-item-id={entry.id} className={css.step}>
                {panel(entry, index)}
              </li>
            ))}
          </ol>
        ) : (
          k.items.length > 0 && (
            <>
              <div
                ref={plan}
                className={css.plan}
                data-small={small || undefined}
                style={{ height: height + (small ? 14 : 62) }}
              >
                <svg
                  width={width}
                  height={height}
                  viewBox={`0 0 ${width} ${height}`}
                  aria-hidden="true"
                  focusable="false"
                >
                  <path d={pathOf(line.points)} className={css.planLine} />
                  <path d={pathOf(line.points)} className={css.planDone} pathLength={1} />
                </svg>
                <ol>
                  {k.items.map((entry, index) => (
                    <li key={entry.id} style={vars({ "--x": `${stops[index].x}px`, "--y": `${stops[index].y}px` })}>
                      <button
                        type="button"
                        className={css.stop}
                        aria-current={index === active ? "step" : undefined}
                        aria-label={small ? entry.title : undefined}
                        onClick={() => setAt(index)}
                      >
                        <i aria-hidden="true" />
                        {!small && <span>{entry.title}</span>}
                      </button>
                    </li>
                  ))}
                </ol>
                <button
                  ref={train}
                  type="button"
                  className={css.driver}
                  role="slider"
                  aria-label="Zug zur nächsten Haltestelle ziehen"
                  aria-valuemin={1}
                  aria-valuemax={count}
                  aria-valuenow={active + 1}
                  aria-valuetext={k.items[active]?.title}
                  onPointerDown={down}
                  onPointerMove={move}
                  onPointerUp={up}
                  onPointerCancel={up}
                  onKeyDown={keys}
                >
                  <Still name="train" />
                </button>
              </div>
              <div className={css.stepNow} aria-live="polite">
                <div key={k.items[active].id} className={css.step} data-item-id={k.items[active].id}>
                  {panel(k.items[active], active)}
                </div>
              </div>
              <noscript>
                <ol className={css.stepsOpen}>
                  {k.items.slice(1).map((entry, index) => (
                    <li key={entry.id} className={css.step}>
                      {panel(entry, index + 1)}
                    </li>
                  ))}
                </ol>
              </noscript>
              <div className={css.stepNav}>
                <button
                  type="button"
                  disabled={active === 0}
                  onClick={() => setAt(active - 1)}
                  aria-label="Schritt zurück"
                >
                  <Arrow />
                </button>
                <span>
                  Schritt {active + 1} von {count}
                </span>
                <button
                  type="button"
                  disabled={active === count - 1}
                  onClick={() => setAt(active + 1)}
                  aria-label="Nächster Schritt"
                >
                  <Arrow />
                </button>
              </div>
            </>
          )
        )}
        <div className={css.processEnd}>
          {k.text("caption", "p", base.h3)}
          <Actions k={k} />
        </div>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ people look out of the windows of the train */
export function Carriages({
  props,
  k,
  big = false,
}: {
  props: DesignSectionProps;
  k: ReturnType<typeof useKit>;
  big?: boolean;
}) {
  return (
    <ul className={cx(css.carriages, big && css.carriagesBig)} data-count={k.items.length}>
      {k.items.map((entry, index) => (
        <li key={entry.id} data-item-id={entry.id} className={css.carriage}>
          <div className={css.windowBox}>
            {k.photo(entry, index, css.portrait, "(max-width: 760px) 62vw, 320px")}
            <Still name="window" className={css.windowFrame} priority={props.first} />
          </div>
          <div className={css.person}>
            {k.itemText(entry, index, "title", k.sub, base.h3)}
            {k.itemText(entry, index, "label", "p", css.role)}
            {k.itemText(entry, index, "text")}
            {k.list(entry, index, css.bio)}
            {props.editable && big && !entry.details?.length && (
              <p className={base.note}>
                Kurzporträt noch nicht hinterlegt. Ergänzt es in den Einstellungen dieses Eintrags, sobald es
                freigegeben ist.
              </p>
            )}
            {k.mail(entry, index, css.reach)}
            {k.phone(entry, index, css.reach)}
          </div>
        </li>
      ))}
      <li className={css.nose} aria-hidden="true">
        <Still name="loco" priority={props.first} />
      </li>
    </ul>
  );
}

export function Team(props: DesignSectionProps) {
  const k = useKit(props);
  return (
    <Frame props={props} ground="sky" className={css.team}>
      <div className={css.teamGrid}>
        <div>
          <Intro k={k} />
          <Actions k={k} />
        </div>
        <Carriages props={props} k={k} />
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ the train arrives */
export function Cta(props: DesignSectionProps) {
  const k = useKit(props);
  return (
    <Frame props={props} ground="yellow" className={css.cta}>
      <div className={cx(base.in, css.ctaCopy)}>
        <Intro k={k} />
        <Actions k={k} />
      </div>
      <Still name="station" className={css.ctaPicture} />
    </Frame>
  );
}

/* ------------------------------------------------------------------ questions and answers */
export function Faq(props: DesignSectionProps) {
  const { editable } = props;
  const k = useKit(props);
  const faq = useFaq(editable);
  return (
    <Frame props={props} ground="white">
      <div className={cx(base.in, css.faq)}>
        <div className={css.faqHead}>
          <Intro k={k} />
          <Still name="info" />
        </div>
        <ul className={css.faqList}>
          {k.items.map((entry, index) => {
            const open = faq.isOpen(entry);
            return (
              <li key={entry.id} data-item-id={entry.id} data-open={open || undefined}>
                <EditableChoice
                  editable={editable}
                  type="button"
                  aria-expanded={open}
                  aria-controls={faq.panelId(index)}
                  className={css.question}
                  onChoose={() => faq.toggle(entry)}
                >
                  {k.itemText(entry, index, "title", "span")}
                  <i aria-hidden="true" />
                </EditableChoice>
                <div id={faq.panelId(index)} className={css.answer} inert={!open}>
                  <div>{k.itemText(entry, index, "text")}</div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ plain openings and legal texts */
export function Inner(props: DesignSectionProps) {
  const k = useKit(props);
  return (
    <Frame props={props} ground="lilac" dome={false} className={css.inner}>
      <div className={cx(base.in, css.innerGrid)}>
        <div>
          <Intro k={k} size="h1" />
          <Actions k={k} />
        </div>
        {k.image(css.innerImage, "(max-width: 760px) 90vw, 40vw", true, <Still name="archive" priority />)}
      </div>
    </Frame>
  );
}

export function Legal(props: DesignSectionProps) {
  const { editable, section } = props;
  const k = useKit(props);
  const id = section.anchor || section.id;
  return (
    <Frame props={props} ground="white" className={css.legal}>
      <div className={cx(base.in, css.legalGrid)}>
        <div className={css.legalHead}>
          {k.text("heading", "p", base.h3)}
          {k.text("text", "p", css.legalText)}
          {!editable && k.items.length > 3 && (
            <nav className={css.toc} aria-label="Abschnitte">
              {k.items.map((entry, index) => (
                <a key={entry.id} href={`#${id}-${index + 1}`}>
                  {entry.title}
                </a>
              ))}
            </nav>
          )}
        </div>
        <div className={css.legalItems}>
          {k.items.map((entry, index) => (
            <article key={entry.id} id={`${id}-${index + 1}`} data-item-id={entry.id}>
              {k.itemText(entry, index, "title", k.sub, base.h3)}
              {k.itemText(entry, index, "text", "p", css.legalText)}
              {(entry.href || (editable && entry.label)) &&
                k.itemLink(
                  entry,
                  base.link,
                  <>
                    {k.itemText(entry, index, "label", "span")}
                    <Arrow />
                  </>,
                )}
            </article>
          ))}
        </div>
      </div>
    </Frame>
  );
}
