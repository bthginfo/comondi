"use client";

import { useRef, useState, type PointerEvent } from "react";
import { entryWorld } from "@/lib/comondi-sections";
import { ContentLink } from "../../../editable";
import type { DesignSectionProps } from "../contract";
import { useKit } from "../kit";
import { between, ease, restingPosition, scrollToTrack, useReducedMotion, useTrack } from "../motion";
import { SceneFilm, type FilmHandle } from "../scene-film";
import { Actions, Arrow, cx, Still, vars } from "./lib";
import { ride, rideSize } from "./media";
import base from "./base.module.css";
import css from "./ride.module.css";

/** Ground of every stop, and from where the next colour grows: the side the next world comes from. */
const grounds = ["var(--mw-yellow)", "var(--mw-yellow)", "var(--mw-sky)", "var(--mw-mint)", "var(--mw-lilac)"];
const from = ["50% 60%", "104% 46%", "74% -8%", "-4% 54%"];

/**
 * Opening of the home page. All four worlds stand together; with the scroll the train runs from world to world and the
 * camera goes with it. The names and links of the worlds come from the section with the services further down.
 */
export function Hero(props: DesignSectionProps) {
  const { editable, motion, page, frame, anchors, first } = props;
  const k = useKit(props);
  const track = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const film = useRef<FilmHandle>(null);
  const [at, setAt] = useState(0);
  const reduced = useReducedMotion();
  const calm = reduced || !motion.scenes;
  const entries = page.sections.find(section => section.type === "comondi-worlds")?.content.items ?? [];
  const worlds = [0, 1, 2, 3].map(world => entries.find((entry, index) => entryWorld(entry, index) === world));
  const riding = !editable && worlds.some(Boolean);
  // Two pictures only blend for a moment, and where the scrolling ends the train stops on a whole picture.
  const turn = useRef(0);
  const show = (picture: number) => film.current?.seek(picture / (ride.count - 1));
  const roll = (picture: number) => {
    const mine = ++turn.current;
    const whole = Math.floor(picture);
    const near = whole + ease(between(0.25, 0.75, picture - whole));
    const rest = Math.round(picture);
    show(near);
    if (Math.abs(near - rest) < 0.02) return;
    setTimeout(() => {
      const begin = performance.now();
      const step = (now: number) => {
        if (turn.current !== mine) return;
        const share = Math.min(1, Math.max(0, (now - begin) / 160));
        show(near + (rest - near) * share);
        if (share < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, 90);
  };
  useTrack(
    track,
    progress => {
      const position = restingPosition(progress, 5, 0.4);
      const stop = Math.round(position);
      // Without movement the picture belongs to the same stop as the text.
      if (calm) show(ride.stops[stop]);
      else roll((position / 4) * (ride.count - 1));
      const leg = Math.min(3, Math.floor(position));
      const share = position - leg;
      const element = stage.current;
      if (element) {
        element.style.setProperty("--at", (calm ? stop : position).toFixed(3));
        // Between two stops the worlds cross the place of the text.
        element.toggleAttribute("data-moving", !calm && Math.abs(position - stop) > 0.14);
        element.style.setProperty("--ground-now", grounds[leg]);
        element.style.setProperty("--ground-next", grounds[leg + 1]);
        element.style.setProperty("--from", from[leg]);
        element.style.setProperty("--grow", (calm ? Math.round(share) : ease(between(0.3, 0.92, share))).toFixed(3));
      }
      setAt(stop);
    },
    { enabled: riding, smooth: !calm },
  );
  const go = (stop: number) => track.current && scrollToTrack(track.current, stop / 4, !calm);
  // Pulling the picture with the mouse moves the ride; up and down fingers scroll the page as usual.
  const pull = useRef<{ x: number; y: number } | undefined>(undefined);
  const down = (event: PointerEvent) => {
    if (event.button || (event.target as Element).closest("a, button")) return;
    pull.current = { x: event.clientX, y: scrollY };
    if (event.pointerType === "mouse") event.currentTarget.setPointerCapture(event.pointerId);
  };
  const drag = (event: PointerEvent) => {
    if (pull.current && event.pointerType === "mouse")
      window.scrollTo({ top: pull.current.y - (event.clientX - pull.current.x) * 3, behavior: "instant" });
  };
  // A swipe to the side goes to the next world.
  const drop = (event: PointerEvent) => {
    const way = pull.current && event.pointerType !== "mouse" ? event.clientX - pull.current.x : 0;
    pull.current = undefined;
    if (event.type === "pointerup" && Math.abs(way) > 44) go(Math.min(4, Math.max(0, at - Math.sign(way))));
  };
  const hint = k.items.find(entry => entry.id === "planet-interaction-hint");
  const links = k.items.filter(entry => entry !== hint);
  const indexOf = (entry: (typeof k.items)[number]) => k.items.indexOf(entry);
  const gone = riding && at > 0;
  return (
    <section
      {...frame}
      ref={track}
      data-own=""
      className={cx(frame.className, css.track)}
      data-ride={riding ? "" : undefined}
    >
      {anchors}
      <div
        ref={stage}
        className={css.stage}
        data-at={at}
        onPointerDown={riding ? down : undefined}
        onPointerMove={riding ? drag : undefined}
        onPointerUp={riding ? drop : undefined}
        onPointerCancel={riding ? drop : undefined}
      >
        <div className={css.next} aria-hidden="true" />
        {editable ? (
          <picture className={css.scene}>
            <source media="(max-width: 999px)" srcSet={`${ride.folder}/small/000.webp?v=${ride.version}`} />
            <img src={`${ride.folder}/large/000.webp?v=${ride.version}`} alt="" width={1440} height={810} />
          </picture>
        ) : (
          <SceneFilm
            source={ride}
            ref={film}
            moving={motion.scenes}
            priority={first}
            smallBelow={1000}
            className={css.scene}
            width={rideSize.large[0]}
            height={rideSize.large[1]}
          />
        )}
        <div className={css.hill} aria-hidden="true" />
        <div className={css.copy}>
          {/* Heading and text stay readable for screen readers during the ride; only the controls step aside. */}
          <div className={css.opening} data-gone={gone || undefined}>
            {k.text("heading", "p", css.title)}
            <div className={cx(base.lead, css.lead)}>
              {k.text("subheading", "p", base.kicker)}
              {k.text("text", "p")}
              {k.text("quote", "p", css.quote)}
            </div>
            <div inert={gone}>
              <Actions k={k} />
              {hint && (
                <p className={css.hint} data-item-id={hint.id}>
                  {k.itemText(hint, indexOf(hint), "title", "span", css.hintTouch)}
                  {k.itemText(hint, indexOf(hint), "text", "span", css.hintMouse)}
                </p>
              )}
              {links.length > 0 && (
                <ul className={css.links}>
                  {links.map(entry => (
                    <li key={entry.id} data-item-id={entry.id}>
                      {k.itemLink(entry, base.link, k.itemText(entry, indexOf(entry), "title", "span"))}
                      {k.itemText(entry, indexOf(entry), "text", "span")}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          {riding &&
            worlds.map(
              (entry, world) =>
                entry && (
                  <div
                    key={entry.id}
                    className={css.stop}
                    data-on={at === world + 1 || undefined}
                    inert={at !== world + 1}
                  >
                    <p className={base.kicker}>{entry.meta}</p>
                    <p className={css.stopTitle}>{entry.title}</p>
                    {entry.label && <p className={css.stopText}>{entry.label}</p>}
                    {entry.href && (
                      <ContentLink href={entry.href} className={css.stopLink} label={`${entry.title}: mehr erfahren`}>
                        <Arrow />
                      </ContentLink>
                    )}
                  </div>
                ),
            )}
        </div>
        <div className={css.line} style={vars({ "--stops": 5 })}>
          <div className={css.start} data-on={at === 0 || undefined}>
            {riding && <button type="button" aria-label="Alle vier Welten" onClick={() => go(0)} />}
            {k.text("caption", "span")}
          </div>
          {riding &&
            worlds.map((entry, world) =>
              entry ? (
                <button
                  key={entry.id}
                  type="button"
                  aria-current={at === world + 1 ? "step" : undefined}
                  onClick={() => go(world + 1)}
                >
                  <span>{entry.title}</span>
                </button>
              ) : (
                <span key={world} />
              ),
            )}
          <Still name="train" className={css.train} />
        </div>
        {k.has("attribution") && <p className={css.note}>{k.text("attribution", "span")}</p>}
      </div>
    </section>
  );
}
