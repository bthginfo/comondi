"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { entryWorld, worldForText } from "@/lib/comondi-sections";
import { EditableChoice, EditableText } from "../../../editable";
import type { DesignSectionProps } from "../contract";
import { useKit } from "../kit";
import { clamp01, useReducedMotion, useTrack } from "../motion";
import { Frame } from "./home";
import {
  Actions,
  Arrow,
  cx,
  Intro,
  measured,
  moveTrain,
  Rails,
  rounded,
  Still,
  TopTrain,
  useWidth,
  vars,
  type Line,
  type Point,
} from "./lib";
import type { StillName } from "./media";
import base from "./base.module.css";
import css from "./network.module.css";

type World = 0 | 1 | 2 | 3;
const worldStill = (world: number): StillName => `world-${(world % 4) as World}`;

/* ------------------------------------------------------------------ the whole network: four worlds, four lines */
export function NetworkMap(props: DesignSectionProps) {
  const k = useKit(props);
  const [at, setAt] = useState(0);
  // More than five worlds share two rows.
  const many = k.items.length > 5;
  const columns = Math.max(1, many ? Math.ceil(k.items.length / 2) : k.items.length);
  return (
    <Frame props={props} ground="white" dome={false} className={css.map}>
      <div className={cx(base.in, css.mapHead)}>
        {k.text("heading", "p", base.h1)}
        <div>
          <div className={base.lead}>
            {k.text("subheading", "p", base.kicker)}
            {k.text("text", "p")}
          </div>
          <Actions k={k} />
        </div>
      </div>
      <div
        className={css.network}
        data-many={many || undefined}
        style={vars({ "--count": columns, "--at": at % columns })}
      >
        <div className={css.trunk}>
          {k.text("caption", "p", css.hub)}
          <Still name="train" className={css.mapTrain} />
        </div>
        <ul>
          {k.items.map((entry, index) => {
            const world = entryWorld(entry, index);
            return (
              <li
                key={entry.id}
                data-item-id={entry.id}
                data-world={world}
                data-below={(many && index >= columns) || undefined}
                className={css.region}
                onPointerEnter={() => setAt(index)}
                onFocus={() => setAt(index)}
              >
                <Still name={worldStill(world)} priority={props.first} className={css.planet} />
                <div className={css.regionCopy}>
                  {k.itemText(entry, index, "meta", "p", base.kicker)}
                  {k.itemText(entry, index, "title", k.sub, css.regionTitle)}
                  {k.itemText(entry, index, "text")}
                  {k.list(entry, index, css.branch)}
                  {k.list(entry, index, css.tags, "tags")}
                  {(entry.href || props.editable) &&
                    k.itemLink(
                      entry,
                      cx(base.link, css.regionLink),
                      <>
                        {k.itemText(entry, index, "label", "span")}
                        <Arrow />
                      </>,
                    )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ two worlds that need each other */
export function Pairs(props: DesignSectionProps) {
  const k = useKit(props);
  return (
    <Frame props={props} ground="white" className={css.pairs}>
      <div className={base.in}>
        <Intro k={k} />
        <ul className={css.pairList}>
          {k.items.map((entry, index) => {
            const left = worldForText(entry.details?.[0]) ?? index % 4;
            const found = worldForText(entry.details?.[1]) ?? (left + 1) % 4;
            const right = found === left ? (left + 1) % 4 : found;
            return (
              <li key={entry.id} data-item-id={entry.id} data-reveal="">
                <div className={css.duo}>
                  <span data-world={left} />
                  <span data-world={right} />
                  <Still name={`pair-${left}${right}`} />
                  <p>{k.line(entry, index, "details", 0)}</p>
                  {(entry.details?.length ?? 0) > 1 && <p>{k.line(entry, index, "details", 1)}</p>}
                </div>
                <div className={css.pairCopy}>
                  {k.itemText(entry, index, "title", k.sub, base.h3)}
                  {k.itemText(entry, index, "text")}
                  {(entry.details?.length ?? 0) > 2 && (
                    <ul>
                      {entry.details!.slice(2).map((_, position) => (
                        <li key={position}>{k.line(entry, index, "details", position + 2)}</li>
                      ))}
                    </ul>
                  )}
                  {(entry.href || props.editable) &&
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
            );
          })}
        </ul>
        {k.text("caption", "p", base.h3)}
        <Actions k={k} />
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ rings around the team: how close we come */
function Orbit({
  radius,
  center,
  on,
  order,
  calm,
}: {
  radius: number;
  center: number;
  on: boolean;
  order: number;
  calm: boolean;
}) {
  const train = useRef<HTMLDivElement>(null);
  const line = useMemo<Line>(() => {
    // Three rounds in one line, so a train can cross the start without a jump.
    const points: Point[] = [];
    for (let step = 0; step <= 540; step++) {
      const a = ((step * 2 - 90) * Math.PI) / 180;
      points.push([center + radius * Math.cos(a), center + radius * Math.sin(a)]);
    }
    return measured(points);
  }, [center, radius]);
  const one = useMemo(() => measured(line.points.slice(0, 181)), [line]);
  const car = Math.max(34, center * 0.17);
  const place = line.length / 3 + (line.length / 3) * ((0.14 + order * 0.29) % 1);
  const now = useRef(place);
  useEffect(() => {
    const from = place;
    now.current = from;
    moveTrain(train.current, line, from, car);
    if (!on || calm) return;
    let frame = 0;
    const begin = performance.now();
    const time = 1500 + radius * 6;
    const tick = (at: number) => {
      const t = clamp01((at - begin) / time);
      moveTrain(train.current, line, from + (line.length / 3) * (1 - (1 - t) ** 3), car);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [calm, car, line, on, place, radius]);
  return (
    <div className={css.orbit} data-on={on || undefined} style={vars({ "--r": `${radius}px` })}>
      <svg width={center * 2} height={center * 2} aria-hidden="true" focusable="false">
        <circle cx={center} cy={center} r={radius} className={css.orbitGlow} strokeWidth={car * 0.8} />
        <Rails line={one} gauge={Math.max(9, center * 0.035)} />
      </svg>
      <TopTrain ref={train} car={car} />
    </div>
  );
}

export function Formats(props: DesignSectionProps) {
  const { editable, motion } = props;
  const k = useKit(props);
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box, 600);
  const reduced = useReducedMotion();
  const [at, setAt] = useState(0);
  const count = Math.max(1, k.items.length);
  const center = width / 2;
  const inner = width * 0.21,
    outer = width * 0.455;
  return (
    <Frame props={props} ground="mint" className={css.formats}>
      <div className={base.in}>
        <Intro k={k} />
        <div className={css.formatGrid}>
          <div ref={box} className={css.rings}>
            {k.items.map((entry, index) => (
              <Orbit
                key={entry.id}
                center={center}
                radius={count === 1 ? (inner + outer) / 2 : outer - ((outer - inner) / (count - 1)) * index}
                on={index === at && !editable}
                order={index}
                calm={reduced || !motion.scenes}
              />
            ))}
            <div className={css.core}>
              <Still name="team" />
              {k.text("attribution", "p")}
            </div>
          </div>
          <ul className={css.formatList}>
            {k.items.map((entry, index) => (
              <li key={entry.id} data-item-id={entry.id} data-on={index === at || undefined}>
                <EditableChoice
                  editable={editable}
                  type="button"
                  aria-pressed={index === at}
                  className={css.format}
                  onChoose={() => setAt(index)}
                >
                  {k.itemText(entry, index, "title", "span", base.h3)}
                  {k.itemText(entry, index, "meta", "span", css.formatMeta)}
                </EditableChoice>
                {k.itemText(entry, index, "text")}
              </li>
            ))}
          </ul>
        </div>
        {k.text("caption", "p", css.formatEnd)}
        <Actions k={k} />
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ one line through all steps; the train reads along */
const steps: StillName[] = ["talk", "hands", "solution", "tempo", "hill", "handover"];
const colours = ["yellow", "sky", "mint", "lilac"] as const;

export function Route(props: DesignSectionProps) {
  const { editable, motion, section } = props;
  const k = useKit(props);
  const root = useRef<HTMLDivElement>(null);
  const train = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const width = useWidth(root, 1300);
  const [layout, setLayout] = useState<{ line: Line; height: number; car: number }>();
  const [at, setAt] = useState(-1);
  const calm = reduced || !motion.scenes;
  const count = k.items.length;
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const measure = () => {
      const box = element.getBoundingClientRect();
      const small = box.width < 760;
      const rows = [...element.querySelectorAll<HTMLElement>("[data-row]")].map(row => {
        const r = row.getBoundingClientRect();
        return { top: r.top - box.top, bottom: r.bottom - box.top };
      });
      if (!rows.length) return;
      const edge = Math.max(0, (innerWidth - box.width) / 2) + 40;
      const corners: Point[] = [];
      if (small) {
        const x = 20;
        corners.push([box.width + edge, rows[0].top - 46], [x, rows[0].top - 46]);
        rows.forEach((row, index) => {
          const sway = index % 2 ? 7 : -5;
          corners.push([x + sway, (row.top + row.bottom) / 2]);
        });
        corners.push([x, box.height]);
      } else {
        const lane = (index: number) => box.width * (index % 2 ? 0.565 : 0.435);
        corners.push([box.width + edge, rows[0].top - 60], [lane(0), rows[0].top - 60]);
        rows.forEach((row, index) => {
          const next = rows[index + 1];
          if (!next) return corners.push([lane(index), box.height - 40], [-edge, box.height - 40]);
          const turn = (row.bottom + next.top) / 2;
          return corners.push([lane(index), turn - 40], [lane(index + 1), turn + 40]);
        });
      }
      setLayout({
        line: measured(rounded(corners, small ? 40 : 130)),
        height: box.height,
        car: small ? 58 : Math.min(150, box.width * 0.115),
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [width, count]);
  const drive = (progress: number) => {
    const element = root.current;
    if (!element || !layout) return;
    const box = element.getBoundingClientRect();
    // The train keeps to the middle of the screen: the point of the line at that height.
    const y = Math.max(0, innerHeight * 0.56 - box.top);
    const { line, car } = layout;
    let low = 0,
      high = line.length;
    for (let turn = 0; turn < 22; turn++) {
      const middle = (low + high) / 2;
      if (line.at(middle)[1] < y) low = middle;
      else high = middle;
    }
    const begin = car * 2.6;
    moveTrain(train.current, line, Math.max(begin, progress <= 0 ? begin : low), car);
    element.style.setProperty("--done", (low / line.length).toFixed(4));
    const rows = [...element.querySelectorAll<HTMLElement>("[data-row]")];
    let now = -1;
    rows.forEach((row, index) => {
      if (row.getBoundingClientRect().top < innerHeight * 0.62) now = index;
    });
    setAt(now);
  };
  useTrack(root, drive, { mode: "passing", smooth: !calm, enabled: !editable && Boolean(layout) });
  useEffect(() => {
    if (layout && editable) moveTrain(train.current, layout.line, layout.car * 3, layout.car);
  }, [layout, editable]);
  const own = Boolean(section.design.background);
  return (
    <Frame props={props} ground={own || at < 0 ? "yellow" : colours[(at + 1) % 4]} dome={false} className={css.route}>
      <div className={cx(base.in, css.routeHead)}>
        <div>
          <Intro k={k} size="h1" />
          <Actions k={k} />
        </div>
        <Still name="switch" priority={props.first} className={css.routePicture} />
      </div>
      <div ref={root} className={cx(base.in, css.line)}>
        {layout && (
          <svg width={width} height={layout.height} className={css.lineDrawing} aria-hidden="true" focusable="false">
            <Rails line={layout.line} gauge={layout.car * 0.2} />
          </svg>
        )}
        {layout && <TopTrain ref={train} car={layout.car} />}
        {k.has("attribution") && <div className={css.startSign}>{k.text("attribution", "p")}</div>}
        <ol>
          {k.items.map((entry, index) => (
            <li
              key={entry.id}
              data-item-id={entry.id}
              data-row=""
              className={css.stage}
              data-on={index === at || undefined}
            >
              {entry.image ? (
                k.photo(entry, index, css.stagePhoto, "(max-width: 760px) 80vw, 40vw")
              ) : (
                <Still name={steps[index % steps.length]} />
              )}
              <div>
                {k.itemText(entry, index, "title", k.sub, base.h2)}
                {k.itemText(entry, index, "label", "p", css.stageClaim)}
                {k.itemText(entry, index, "text")}
                {k.list(entry, index, css.stageList)}
              </div>
            </li>
          ))}
        </ol>
        {k.has("caption") && <div className={css.goalSign}>{k.text("caption", "p")}</div>}
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ competences as stops of their lines */
export function Constellation(props: DesignSectionProps) {
  const k = useKit(props);
  const groups = useMemo(() => {
    const map = new Map<string, { world: number; entries: number[] }>();
    k.items.forEach((entry, index) => {
      const name = entry.meta?.trim() || "";
      const group = map.get(name) ?? { world: worldForText(entry.meta) ?? map.size % 4, entries: [] };
      group.entries.push(index);
      map.set(name, group);
    });
    return [...map.entries()];
  }, [k.items]);
  const rename = (from: string) => (to: string) =>
    k.update(
      "items",
      k.items.map(entry => ((entry.meta?.trim() || "") === from ? { ...entry, meta: to } : entry)),
    );
  return (
    <Frame props={props} ground="night" className={css.stars}>
      <div className={base.in}>
        <Intro k={k} />
        <div className={css.lines}>
          {groups.map(([name, group], order) => (
            <div
              key={order}
              className={css.lineRow}
              data-world={group.world}
              data-many={group.entries.length > 3 || undefined}
            >
              <Still name={worldStill(group.world)} />
              <GroupName name={name} editable={props.editable} onChange={rename(name)} as={k.sub} />
              <ul>
                {group.entries.map(index => (
                  <li key={k.items[index].id} data-item-id={k.items[index].id}>
                    {k.itemText(k.items[index], index, "title", "p", css.starName)}
                    {k.itemText(k.items[index], index, "text", "p", css.starText)}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {k.text("caption", "p", base.h3)}
        <Actions k={k} />
      </div>
    </Frame>
  );
}
function GroupName({
  name,
  editable,
  onChange,
  as,
}: {
  name: string;
  editable: boolean;
  onChange: (value: string) => void;
  as: "h1" | "h2" | "h3" | "h4" | "p" | "span" | "div";
}) {
  return name || editable ? (
    <EditableText value={name} as={as} editable={editable} onChange={onChange} className={css.lineName} />
  ) : null;
}

/* ------------------------------------------------------------------ after the message: the next four stops */
export function After(props: DesignSectionProps) {
  const k = useKit(props);
  const root = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  useTrack(root, progress => root.current?.style.setProperty("--run", clamp01((progress - 0.12) / 0.62).toFixed(3)), {
    mode: "passing",
    enabled: props.motion.scenes && !reduced,
  });
  return (
    <Frame props={props} ground="yellow" className={css.after}>
      <div className={base.in}>
        <Intro k={k} />
        <div ref={root} className={css.afterLine} style={vars({ "--count": Math.max(1, k.items.length) })}>
          <Still name="train" className={css.afterTrain} />
          <ol>
            {k.items.map((entry, index) => (
              <li key={entry.id} data-item-id={entry.id}>
                {k.itemText(entry, index, "title", k.sub, base.h3)}
                {k.itemText(entry, index, "meta", "p", base.kicker)}
                {k.itemText(entry, index, "text")}
              </li>
            ))}
          </ol>
        </div>
        {k.text("caption", "p", base.kicker)}
        <Actions k={k} />
      </div>
    </Frame>
  );
}
