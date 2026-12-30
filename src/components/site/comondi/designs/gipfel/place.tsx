"use client";

import { ArrowLeft, Check } from "lucide-react";
import { COMONDI_PLANETS, planetWorld } from "@/lib/comondi-sections";
import { ContentLink, EditableChoice } from "../../../editable";
import { derivedFrom } from "../../../derived";
import { useQuestions } from "../kit";
import { Actions, cx, Heading, Picture, sectionProps, Seam, type View } from "./parts";
import { siteWorlds } from "./media";
import base from "./gipfel.module.css";
import s from "./place.module.css";

/** Link to the page above, for service pages and articles. */
export function Parent({ page, editable }: Pick<View, "page" | "editable">) {
  if (!page.parent) return null;
  return (
    <ContentLink
      href={page.parent.href}
      editable={editable}
      className={s.parent}
      source={derivedFrom(editable, "Link zur Übersicht: Er kommt aus der Navigation der Website.", {
        settings: "navigation",
      })}
    >
      <ArrowLeft size={19} strokeWidth={2.4} aria-hidden="true" />
      <span>{page.parent.label}</span>
    </ContentLink>
  );
}

/** Opening of a service: its place on the mountain, seen from close by. */
export function PlaceHero(props: View) {
  const { kit, section, anchors, first, page, editable } = props;
  const world = siteWorlds[planetWorld(section.design.comondiPlanet)];
  const { has, text } = kit;
  return (
    <section {...sectionProps(props, s.opening, world.ground)} data-place={world.place}>
      {anchors}
      <div className={s.openingText}>
        <Parent page={page} editable={editable} />
        {text("heading")}
        {has("text") && text("text", "p", base.lead)}
        <Actions kit={kit} />
      </div>
      <div className={s.openingPicture}>
        <Picture name={world.near} sizes="(max-width: 900px) 100vw, 62vw" priority={first} />
        {has("subheading") && text("subheading", "p", s.plate)}
      </div>
    </section>
  );
}

/** Questions that can be marked like a way: a painted sign for every one that fits. The marks travel to the form. */
export function Questions(props: View) {
  const { kit, anchors, editable, page } = props;
  const { items, itemText, has, text, c } = kit;
  const questions = useQuestions(props);
  return (
    <section {...sectionProps(props, s.questions, page.world === 0 ? "air" : "snow")}>
      <Seam kind={1} />
      {anchors}
      <div className={cx(base.wrap, s.questionGrid)}>
        <div className={s.questionIntro}>
          <Heading kit={kit} />
          {(has("attribution") || has("quote")) && (
            <div className={s.start}>
              {has("attribution") && text("attribution", props.level === "h1" ? "h2" : "h3")}
              {has("quote") && text("quote", "p")}
            </div>
          )}
        </div>
        <div>
          {has("caption") && text("caption", "p", s.questionHint)}
          <ul className={s.questionList}>
            {items.map((entry, index) => {
              const chosen = questions.isChosen(entry.id);
              return (
                <li key={entry.id} data-item-id={entry.id}>
                  <EditableChoice
                    editable={editable}
                    type="button"
                    className={s.question}
                    aria-pressed={chosen}
                    onChoose={() => questions.toggle(entry.id)}
                  >
                    <span className={s.paint} data-on={chosen || undefined} aria-hidden="true">
                      <Check size={20} strokeWidth={3.2} />
                    </span>
                    <span className={s.questionText}>
                      {itemText(entry, index, "title", "span")}
                      {(entry.text || editable) && itemText(entry, index, "text", "span", s.answer)}
                    </span>
                  </EditableChoice>
                </li>
              );
            })}
          </ul>
          <div className={s.send}>
            {(c.primaryLabel || editable) && kit.action("primary", base.sign, undefined, questions.href)}
            <p role="status">{questions.status}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * What co:mondi does, as the matching picture of the place: steps of a path, ledges with a ladder, a bridge between two
 * banks, readings of the weather station.
 */
export function Work(props: View) {
  const { kit, section, anchors, page } = props;
  const { items, itemText, list, sub, has, text } = kit;
  const planet = planetWorld(section.design.comondiPlanet);
  const kind = COMONDI_PLANETS[planet];
  const ground = (["snow", "rock", "air", "dusk"] as const)[planet];
  const entries = items.map((entry, index) => (
    <li key={entry.id} data-item-id={entry.id} className={s.piece} data-reveal={kind === "saturn" ? undefined : ""}>
      <div>
        {itemText(entry, index, "meta", "p", s.pieceMeta)}
        {itemText(entry, index, "title", sub)}
        {itemText(entry, index, "text", "p", s.pieceText)}
        {list(entry, index, s.pieceList)}
      </div>
    </li>
  ));
  const goal = has("attribution") && <div className={s.goal}>{text("attribution", "p")}</div>;
  return (
    <section
      {...sectionProps(props, s.work, page.world === 1 && ground === "rock" ? "snow" : ground)}
      data-kind={kind}
      data-count={items.length}
    >
      <Seam kind={2} />
      {anchors}
      <div className={cx(base.wrap, s.workHead)}>
        <Heading kit={kit} />
      </div>
      <div className={cx(base.wrap, s.diagram)}>
        {kind === "saturn" && items.length > 2 ? (
          <>
            <svg
              className={s.ropes}
              viewBox="0 0 1000 220"
              preserveAspectRatio="none"
              aria-hidden="true"
              focusable="false"
            >
              {Array.from({ length: 23 }, (_, index) => {
                const t = (index + 1) / 24;
                const x = t * 1000;
                const top = 14 + 4 * t * (1 - t) * 96;
                const deck = 150 + 4 * t * (1 - t) * 52;
                return <path key={index} className={s.hanger} d={`M${x} ${top}V${deck}`} />;
              })}
              <path className={s.cable} d="M0 14Q500 206 1000 14" />
              <path className={s.deck} d="M0 150Q500 254 1000 150" />
            </svg>
            <ol className={s.bridge}>{entries}</ol>
          </>
        ) : (
          <>
            {kind === "moon" && (
              <svg
                className={s.curve}
                viewBox="0 0 1000 260"
                preserveAspectRatio="none"
                aria-hidden="true"
                focusable="false"
              >
                {[40, 95, 150, 205].map(y => (
                  <path key={y} className={s.grid} d={`M0 ${y}H1000`} />
                ))}
                <path className={s.reading} d={curve(items.length)} />
              </svg>
            )}
            <ol className={s.pieces}>{entries}</ol>
          </>
        )}
        {goal}
      </div>
      {has("caption") && (
        <div className={base.wrap}>
          {text("caption", "p", s.methods)}
          <Actions kit={kit} />
        </div>
      )}
    </section>
  );
}

/** A reading that rises from entry to entry; the lanterns of the entries stand on it. */
function curve(count: number) {
  const n = Math.max(1, count);
  const at = (index: number) => [((index + 0.06) * 1000) / n, 226 - (190 * index) / Math.max(1, n - 1)] as const;
  let path = `M0 238L${at(0)[0]} ${at(0)[1]}`;
  for (let index = 1; index < n; index++) {
    const [x0, y0] = at(index - 1),
      [x1, y1] = at(index);
    path += `C${x0 + (x1 - x0) * 0.42} ${y0 + 6} ${x0 + (x1 - x0) * 0.58} ${y1 + 8} ${x1} ${y1}`;
  }
  return `${path}L1000 ${Math.max(8, at(n - 1)[1] - 14)}`;
}
