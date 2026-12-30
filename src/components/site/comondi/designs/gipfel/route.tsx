"use client";

import { useRef } from "react";
import { Plus } from "lucide-react";
import { EditableChoice, EditableText } from "../../../editable";
import { derivedFrom } from "../../../derived";
import { useFaq, useTerms } from "../kit";
import { useReducedMotion, useTrack } from "../motion";
import { Actions, cx, Heading, Lead, Picture, sectionProps, Seam, type View } from "./parts";
import { campPictures } from "./media";
import { campPoint, heightAt, profileHeight, profileMass, profileWidth, wayAt } from "./ride";
import { profileLine } from "./terrain-data";
import base from "./gipfel.module.css";
import s from "./route.module.css";

/**
 * The whole way as a stage hike: the mountain from its other side, then one camp after the other. The elevation line
 * under the page header grows while reading; its camps are links to the stages.
 */
export function Route(props: View) {
  const { kit, motion, anchors, first, editable, section } = props;
  const { items, itemText, list, sub, has, text } = kit;
  const reduced = useReducedMotion();
  const way = useRef<HTMLDivElement>(null);
  const stages = useRef<HTMLOListElement>(null);
  useTrack(
    stages,
    () => {
      const rows = stages.current?.children;
      if (!rows?.length || !way.current) return;
      /* Position between the stages from the middle of their rows, so the line keeps pace with the text. */
      const eye = innerHeight * 0.55;
      let position = 0;
      for (let index = 0; index < rows.length; index++) {
        const box = rows[index].getBoundingClientRect();
        const middle = box.top + box.height / 2;
        if (middle < eye) position = index;
        else {
          if (index > 0) {
            const before = rows[index - 1].getBoundingClientRect();
            const from = before.top + before.height / 2;
            position = index - 1 + Math.max(0, (eye - from) / (middle - from));
          }
          break;
        }
      }
      const x = wayAt(position, items.length);
      way.current.style.setProperty("--way", (x / profileWidth).toFixed(4));
      way.current.style.setProperty("--height", (heightAt(x) / profileHeight).toFixed(4));
      way.current.dataset.at = String(Math.round(position));
    },
    { mode: "passing", smooth: !reduced, enabled: !editable && items.length > 1 },
  );
  const id = (index: number) => `${section.anchor || section.id}-etappe-${index + 1}`;
  return (
    <section {...sectionProps(props, s.route, "air")} data-moving={motion.scenes || undefined}>
      {anchors}
      <div className={s.opening}>
        <div className={s.openingText}>
          {text("heading")}
          <Lead kit={kit} />
          <Actions kit={kit} />
        </div>
        <Picture name="flanke" className={s.mountain} sizes="(max-width: 900px) 110vw, 62vw" priority={first} />
      </div>
      <div className={s.way} ref={way}>
        {items.length > 1 && (
          <nav
            className={s.strip}
            aria-label="Etappen"
            {...derivedFrom(editable, "Höhenlinie: Die Etappen kommen aus den Einträgen darunter.")}
          >
            <svg
              viewBox={`0 0 ${profileWidth} ${profileHeight}`}
              preserveAspectRatio="none"
              aria-hidden="true"
              focusable="false"
            >
              <path className={s.mass} d={profileMass} />
              <path className={s.line} d={profileLine} />
              <path className={s.done} d={profileLine} />
            </svg>
            <i className={s.walker} aria-hidden="true" />
            {items.map((entry, index) => {
              const [x, y] = campPoint(index, items.length);
              const place = { left: `${(x / profileWidth) * 100}%`, top: `${(y / profileHeight) * 100}%` };
              return editable ? (
                <span key={entry.id} className={s.camp} style={place} />
              ) : (
                <a key={entry.id} className={s.camp} style={place} href={`#${id(index)}`} data-stage={index}>
                  <span>{entry.title}</span>
                </a>
              );
            })}
          </nav>
        )}
        {has("attribution") && <div className={cx(base.wrap, s.edge)}>{text("attribution", "p", s.post)}</div>}
        <ol className={cx(base.wrap, s.stages)} ref={stages}>
          {items.map((entry, index) => (
            <li key={entry.id} id={id(index)} data-item-id={entry.id} className={s.stage}>
              <div className={s.picture}>
                <Picture name={campPictures[index % campPictures.length]} sizes="(max-width: 900px) 100vw, 50vw" />
              </div>
              <div className={s.copy}>
                {itemText(entry, index, "title", sub)}
                {itemText(entry, index, "label", "p", s.claim)}
                {itemText(entry, index, "text", "p")}
                {list(entry, index, s.list)}
              </div>
              {index < items.length - 1 && (
                <svg className={s.trail} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  <path d={index % 2 ? "M78 0C78 60 22 40 22 100" : "M22 0C22 60 78 40 78 100"} />
                </svg>
              )}
            </li>
          ))}
        </ol>
        {has("caption") && (
          <div className={cx(base.wrap, s.edge)} data-goal="">
            {text("caption", "p", s.post)}
          </div>
        )}
      </div>
    </section>
  );
}

/** What both sides bring in, tied together by one rope; below it the two ways to the same height. */
export function Terms(props: View) {
  const { kit, anchors, editable } = props;
  const { itemText, sub, minor, has, text } = kit;
  const { groups, rename } = useTerms(kit);
  return (
    <section {...sectionProps(props, s.terms, "snow")}>
      <Seam kind={1} />
      {anchors}
      <div className={base.wrap}>
        <Heading kit={kit} />
        <div className={s.columns} data-columns={groups.length}>
          {groups.map((group, position) => (
            <div key={group.name || position} className={s.column}>
              {(group.name || editable) && (
                <EditableText
                  value={group.name}
                  as={sub}
                  editable={editable}
                  onChange={rename(group.name)}
                  className={s.side}
                />
              )}
              <ul>
                {group.entries.map(({ entry, index }) => (
                  <li key={entry.id} data-item-id={entry.id}>
                    {itemText(entry, index, "title", minor)}
                    {itemText(entry, index, "text", "p")}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      {has("quote") && (
        <div className={cx(base.ground, s.tempo)} data-ground="fir">
          <Seam kind={2} />
          <div className={cx(base.wrap, s.tempoGrid)}>
            <div>
              {has("attribution") && text("attribution", "p", base.sub)}
              {text("quote", "p", s.quote)}
              {has("caption") && text("caption", "p", s.tempoText)}
            </div>
            <svg viewBox="0 0 520 380" aria-hidden="true" focusable="false">
              {/* the same height twice: straight up the stairs, and in bends with a bench on the way */}
              {Array.from({ length: 10 }, (_, step) => (
                <path key={step} className={s.layer} d={layer(step)} />
              ))}
              <path className={s.stairs} d={stairs} />
              <path
                className={s.bends}
                d="M58 352C190 356 330 346 420 326C480 312 470 284 400 272C340 262 262 262 250 240C240 220 300 210 352 202C404 194 420 176 372 162C340 152 318 146 312 122V84"
              />
              <path className={s.mast} d="M312 84V22" />
              <path className={s.flag} d="M314 22H378L362 39L378 56H314Z" />
            </svg>
          </div>
        </div>
      )}
    </section>
  );
}
/** Layers of a small mountain, one narrower than the other. */
function layer(step: number) {
  const y = 366 - step * 28;
  const left = 20 + step * 19 + (step % 3) * 7;
  const right = 505 - step * 11 - (step % 2) * 9;
  return `M${left} ${y}q2 -26 16 -27H${right - 12}q12 1 12 27Z`;
}
const stairs = `M96 352${Array.from({ length: 19 }, () => "v-14h11").join("")}`;

export function Faq(props: View) {
  const { kit, anchors, editable } = props;
  const { items, itemText } = kit;
  const faq = useFaq(editable);
  return (
    <section {...sectionProps(props, s.faq, "air")}>
      <Seam kind={0} />
      {anchors}
      <div className={cx(base.wrap, s.faqGrid)}>
        <div className={s.faqHead}>
          <Heading kit={kit} />
          <Picture name="schilder" className={s.faqPicture} sizes="(max-width: 900px) 60vw, 34vw" />
        </div>
        <div className={s.faqList}>
          {items.map((entry, index) => {
            const open = faq.isOpen(entry);
            return (
              <div key={entry.id} data-item-id={entry.id} className={s.question} data-open={open || undefined}>
                <EditableChoice
                  editable={editable}
                  type="button"
                  aria-expanded={open}
                  aria-controls={faq.panelId(index)}
                  className={s.toggle}
                  onChoose={() => faq.toggle(entry)}
                >
                  {itemText(entry, index, "title", "span")}
                  <Plus size={24} strokeWidth={2.6} aria-hidden="true" />
                </EditableChoice>
                <div id={faq.panelId(index)} className={s.panel} aria-hidden={!open || undefined} inert={!open}>
                  <div>{itemText(entry, index, "text", "p")}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
