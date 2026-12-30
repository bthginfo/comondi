"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";
import { EditableChoice } from "../../../editable";
import type { DesignSectionProps } from "../contract";
import { useKit } from "../kit";
import { useReducedMotion } from "../motion";
import { Marble, loadSheet } from "./marble";
import { Via, media } from "./part";
import { Actions, Intro, Wall } from "./section";
import { Big } from "./type";
import b from "./base.module.css";
import h from "./home.module.css";
import s from "./puzzle.module.css";

/**
 * The board has two columns and is read like a run: first row to the right, second row back to the left. The first
 * piece of a row takes the marbles from above and hands them to its neighbour, the second one lets them fall on.
 */
interface Place {
  row: number;
  column: number;
  /** Curve or straight piece, and its right position in quarter turns. */
  kind: "bogen" | "gerade";
  right: number;
}
function layout(count: number): Place[] {
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / 2),
      toRight = row % 2 === 0,
      second = i % 2 === 1;
    const column = second === toRight ? 1 : 0;
    if (!second && i === count - 1) return { row, column, kind: "gerade", right: 0 };
    // curve 0 joins top and right; every quarter turn moves both openings on
    const right = !second ? (toRight ? 0 : 3) : toRight ? 2 : 1;
    return { row, column, kind: "bogen", right };
  });
}
/** How far each piece is turned away at the start; never right, always the same for everybody. */
const twist = (index: number, kind: Place["kind"]) => (kind === "gerade" ? 1 : [1, 2, 3, 1, 3, 2, 2, 1][index % 8]);
const fits = (turn: number, place: Place) =>
  place.kind === "gerade" ? (turn - place.right) % 2 === 0 : (((turn - place.right) % 4) + 4) % 4 === 0;

/** Way through the finished board, in widths of a piece. */
function boardWay(places: Place[]): number[][] {
  const points: number[][] = [];
  places.forEach((place, i) => {
    const x = place.column,
      y = place.row;
    if (i === 0) points.push([x + 0.5, -0.32]);
    if (place.kind === "gerade") {
      points.push([x + 0.5, y], [x + 0.5, y + 1]);
      return;
    }
    const steps = 14;
    const second = i % 2 === 1,
      toRight = place.row % 2 === 0;
    for (let k = 0; k <= steps; k++) {
      const t = ((k / steps) * Math.PI) / 2;
      // first piece: from the top to the side; second piece: from the side to the bottom
      const across = second ? 0.5 * Math.sin(t) : 0.5 - 0.5 * Math.cos(t),
        down = second ? 1 - 0.5 * Math.cos(t) : 0.5 * Math.sin(t);
      const from = second ? (toRight ? x : x + 1) : x + 0.5;
      points.push([from + (toRight ? across : -across), y + down]);
    }
  });
  const end = points[points.length - 1];
  points.push([end[0], end[1] + 0.42]);
  return points;
}

export function Process(props: DesignSectionProps) {
  const kit = useKit(props);
  const { items, c } = kit;
  const { editable, motion } = props;
  const reduced = useReducedMotion();
  const places = layout(items.length);
  const [turns, setTurns] = useState<number[]>();
  const [touched, setTouched] = useState(false);
  const [away, setAway] = useState(0);
  const board = useRef<HTMLDivElement>(null);
  const drag = useRef<{ index: number; from: number; angle: number; moved: boolean; element: HTMLElement } | null>(
    null,
  );
  const now = places.map((place, i) => turns?.[i] ?? place.right + twist(i, place.kind));
  const done = places.map((place, i) => editable || fits(now[i], place));
  const all = done.every(Boolean);
  const set = (index: number, turn: number) => {
    setTouched(true);
    setTurns(now.map((old, i) => (i === index ? turn : old)));
  };
  const solve = () => {
    setTouched(true);
    setTurns(
      places.map((place, i) => {
        let turn = now[i];
        while (!fits(turn, place)) turn++;
        return turn;
      }),
    );
    if (all) setAway(count => count + 1);
  };
  const reset = () => {
    setTurns(undefined);
    setTouched(false);
  };
  useRoll(board, places, all && !editable, away, motion.scenes && !reduced);

  const angleAt = (event: ReactPointerEvent, element: HTMLElement) => {
    const box = element.getBoundingClientRect();
    return (
      (Math.atan2(event.clientY - box.top - box.height / 2, event.clientX - box.left - box.width / 2) * 180) / Math.PI
    );
  };
  const picture = (element: HTMLElement) => element.querySelector<HTMLElement>(`.${s.piece}`);
  const grab = (index: number) => (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button) return;
    const element = event.currentTarget;
    drag.current = { index, from: angleAt(event, element), angle: 0, moved: false, element };
    element.setPointerCapture(event.pointerId);
  };
  const pull = (event: ReactPointerEvent) => {
    const hold = drag.current;
    if (!hold) return;
    let angle = angleAt(event, hold.element) - hold.from;
    angle -= 360 * Math.round((angle - hold.angle) / 360);
    if (!hold.moved && Math.abs(angle) < 9) return;
    hold.moved = true;
    hold.angle = angle;
    const image = picture(hold.element);
    if (image) {
      image.style.transition = "none";
      image.style.rotate = `${now[hold.index] * 90 + angle}deg`;
    }
  };
  const drop = () => {
    const hold = drag.current;
    if (!hold?.moved) return;
    const image = picture(hold.element);
    if (image) image.style.transition = image.style.rotate = "";
    set(hold.index, now[hold.index] + Math.round(hold.angle / 90));
  };
  const tap = (index: number) => () => {
    const moved = drag.current?.moved;
    drag.current = null;
    if (!moved) set(index, now[index] + 1);
  };

  const rows = Math.ceil(items.length / 2);
  return (
    <Wall props={props} className={s.process}>
      <Via className={s.mouthIn} kind="in" />
      <Via className={s.mouthOut} kind="out" />
      <div className={b.hold}>
        <Intro kit={kit} props={props} className={h.side} largest={13} />
        <div className={s.play} style={{ "--rows": rows } as CSSProperties}>
          <div className={s.stand}>
            <div className={s.board} ref={board} data-done={all ? "" : undefined}>
              {places.map((place, i) => (
                <EditableChoice
                  key={items[i].id}
                  editable={editable}
                  type="button"
                  className={s.slot}
                  data-item-id={items[i].id}
                  data-fits={done[i] ? "" : undefined}
                  style={{ gridRow: place.row + 1, gridColumn: place.column + 1 }}
                  aria-label={`Bahnstück ${i + 1} „${items[i].title.replaceAll("\u00ad", "")}“ drehen, ${done[i] ? "liegt richtig" : "liegt noch nicht richtig"}`}
                  onPointerDown={editable ? undefined : grab(i)}
                  onPointerMove={editable ? undefined : pull}
                  onPointerUp={editable ? undefined : drop}
                  onPointerCancel={() => (drag.current = null)}
                  onChoose={editable ? () => undefined : tap(i)}
                >
                  <Piece kind={place.kind} turn={editable ? place.right : now[i]} />
                  <span className={s.pin} aria-hidden="true">
                    {i + 1}
                  </span>
                </EditableChoice>
              ))}
            </div>
            <div className={s.goal} data-column={places[places.length - 1]?.column ?? 0} aria-hidden="true">
              <img src={media("schale")} width={400} height={200} alt="" loading="lazy" decoding="async" />
            </div>
          </div>
          <div className={`${s.panel} ${b.text}`}>
            {!editable && (
              <>
                <p className={s.hint} aria-live="polite">
                  {all
                    ? "Alle Stücke liegen richtig. Die Kugeln rollen durch."
                    : touched
                      ? `${done.filter(Boolean).length} von ${items.length} Stücken liegen richtig.`
                      : "Dreht die Stücke, bis die Bahn durchgeht: antippen oder ziehen."}
                </p>
                <div className={b.actions}>
                  <button type="button" className={b.button} onClick={solve}>
                    <span>{all ? "Noch einmal rollen" : "Bahn verbinden"}</span>
                  </button>
                  {all && (
                    <button type="button" className={b.link} onClick={reset}>
                      Neu mischen
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
          {items.map((entry, i) => (
            <div
              key={entry.id}
              className={`${s.step} ${b.text}`}
              data-item-id={entry.id}
              data-side={places[i].column ? "right" : "left"}
              data-fits={done[i] ? "" : undefined}
              style={{ "--row": places[i].row + 1 } as CSSProperties}
            >
              {kit.itemText(entry, i, "title", kit.sub, s.stepTitle)}
              {kit.itemText(entry, i, "label", "p", s.stepLine)}
              {kit.itemText(entry, i, "text", "p", s.stepText)}
            </div>
          ))}
        </div>
        {(c.caption || c.primaryLabel || c.secondaryLabel || editable) && (
          <div className={`${s.end} ${b.text}`}>
            {(c.caption || editable) && (
              <Big
                text={c.caption || ""}
                as="p"
                editor={editable ? kit.text("caption", "p") : undefined}
                play={motion.scenes}
                largest={9}
                smallest={4.6}
              />
            )}
            <Actions kit={kit} />
          </div>
        )}
      </div>
    </Wall>
  );
}

/** Rendered piece. It is rendered in all positions, so the light always falls from the same side; while it turns, the
 * picture of the old position turns with it. */
function Piece({ kind, turn }: { kind: Place["kind"]; turn: number }) {
  const count = kind === "gerade" ? 2 : 4;
  const face = ((turn % count) + count) % count;
  return (
    <span className={s.piece} style={{ rotate: `${turn * 90}deg` }}>
      {Array.from({ length: count }, (_, i) => (
        <img
          key={i}
          src={media(`${kind}-${i}`)}
          width={400}
          height={400}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          data-shown={i === face ? "" : undefined}
          style={{ rotate: `${i * -90}deg` }}
        />
      ))}
    </span>
  );
}

/** Both marbles roll through the finished board and come to rest in the bowl below. */
function useRoll(
  board: RefObject<HTMLDivElement | null>,
  places: Place[],
  ready: boolean,
  again: number,
  moving: boolean,
) {
  const key = places.length;
  useEffect(() => {
    const element = board.current;
    if (!element || !ready) return;
    let frame = 0,
      gone = false;
    const points = boardWay(layout(key));
    const lengths = points.map(() => 0);
    for (let i = 1; i < points.length; i++)
      lengths[i] = lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    const total = lengths[lengths.length - 1];
    const at = (value: number) => {
      const l = Math.min(total, Math.max(0, value));
      let i = 1;
      while (i < lengths.length - 1 && lengths[i] < l) i++;
      const f = (l - lengths[i - 1]) / Math.max(1e-6, lengths[i] - lengths[i - 1]);
      const [a, z] = [points[i - 1], points[i]];
      const d = Math.hypot(z[0] - a[0], z[1] - a[1]) || 1;
      return { x: a[0] + (z[0] - a[0]) * f, y: a[1] + (z[1] - a[1]) * f, dx: (z[0] - a[0]) / d, dy: (z[1] - a[1]) / d };
    };
    const canvases: HTMLCanvasElement[] = [];
    void loadSheet().then(
      sheet => {
        if (gone) return;
        // the frame around the pieces is 14 px wide
        const width = (element.clientWidth - 28) / 2,
          u = width * 0.25,
          ratio = Math.min(2, devicePixelRatio || 1),
          size = Math.min(128, Math.round(u * ratio));
        const team = ([2, 0] as const).map(coat => {
          const canvas = document.createElement("canvas");
          canvas.width = canvas.height = size;
          canvas.className = s.marble;
          canvas.style.width = canvas.style.height = `${u}px`;
          element.append(canvas);
          canvases.push(canvas);
          return { canvas, context: canvas.getContext("2d")!, marble: new Marble(sheet, size, coat), at: 0 };
        });
        const paint = (value: number) =>
          team.forEach((ball, i) => {
            const l = Math.max(-0.3, value - i * 0.27);
            const spot = at(l);
            // in the bowl they lie beside each other
            const rest = Math.max(0, 1 - (total - Math.max(0, l)) / 0.3);
            ball.marble.roll(((l - ball.at) * width * 2) / u, spot.dx, spot.dy, Math.sign(spot.dx) || 1);
            ball.at = l;
            ball.context.clearRect(0, 0, size, size);
            ball.context.drawImage(ball.marble.draw(0), 0, 0);
            const x = spot.x * width + (i ? 0.52 : -0.52) * u * rest,
              y = spot.y * width;
            ball.canvas.style.transform = `translate(${x - u / 2}px,${y - u / 2}px)`;
            ball.canvas.style.opacity = l < 0 ? "0" : "1";
          });
        if (!moving) {
          paint(total + 0.27);
          return;
        }
        let value = 0,
          speed = 0.5,
          then = performance.now() + 380;
        const tick = (time: number) => {
          const dt = Math.min(0.033, Math.max(0, (time - then) / 1000));
          if (time > then) then = time;
          speed = Math.min(2.5, speed + 1.5 * dt);
          value += speed * dt;
          paint(Math.min(value, total + 0.27));
          if (value < total + 0.27) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      },
      () => undefined,
    );
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      canvases.forEach(canvas => canvas.remove());
    };
  }, [board, key, ready, again, moving]);
}
