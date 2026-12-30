"use client";

import { useRef } from "react";
import { Mail, Phone } from "lucide-react";
import { entryWorld } from "@/lib/comondi-sections";
import { useReducedMotion, useTrack } from "../motion";
import { ownPicture } from "../kit";
import { Actions, capitals, Contours, cx, Go, Heading, Picture, sectionProps, Seam, type View } from "./parts";
import { siteWorlds } from "./media";
import base from "./gipfel.module.css";
import s from "./home.module.css";

/** The whole model in the morning light. The clouds in front of it move apart while the page scrolls. */
export function Hero(props: View) {
  const { kit, motion, anchors, first, editable } = props;
  const { c, has, text } = kit;
  const reduced = useReducedMotion();
  const stage = useRef<HTMLDivElement>(null);
  useTrack(stage, progress => stage.current?.style.setProperty("--p", progress.toFixed(4)), {
    mode: "passing",
    enabled: motion.scenes && !reduced,
  });
  /* The planet picture belongs to the older designs; any other picture chosen in the CMS replaces the model. */
  const own = ownPicture(c.image);
  return (
    <section {...sectionProps(props, s.hero, "air")}>
      {anchors}
      <div className={cx(base.wrap, s.heroGrid)}>
        <div className={s.heroText}>
          {text("heading")}
          {has("text") && text("text", "p", base.lead)}
          <Actions kit={kit} />
        </div>
        <div className={s.heroStage} ref={stage}>
          {own ? (
            kit.image(s.heroOwn, "(max-width: 900px) 100vw, 60vw", first)
          ) : (
            <>
              <Picture
                name="berg"
                className={s.mountain}
                sizes="(max-width: 900px) 100vw, 64vw"
                priority={first}
                alt="Modell eines Berges aus geschichteten Platten. Ein pinker Weg führt an sechs Lagern vorbei zum Gipfel, auf dem eine Bergziege neben einer Fahne steht."
              />
              <Picture name="wolke-a" className={s.cloudA} sizes="30vw" alt="" />
              <Picture name="wolke-b" className={s.cloudB} sizes="26vw" alt="" />
            </>
          )}
          {(has("subheading") || has("caption")) && (
            <div className={s.plate} data-editing={editable || undefined}>
              {text("subheading", "span")}
              {text("caption", "span")}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/** A signpost: every arm is one field of experience. It stands on the edge of the next section. */
export function Proof(props: View) {
  const { kit, anchors } = props;
  const { items, itemText, sub } = kit;
  return (
    <section {...sectionProps(props, s.proof, "snow")}>
      <Seam kind={1} />
      {anchors}
      <div className={cx(base.wrap, s.proofGrid)}>
        <Heading kit={kit} />
        <ul className={s.post}>
          {items.map((entry, index) => (
            <li key={entry.id} data-item-id={entry.id} data-side={index % 2 ? "left" : "right"} data-reveal="">
              <div className={s.arm}>
                {itemText(entry, index, "title", sub)}
                {itemText(entry, index, "text", "p")}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Four places on the way up: forest path, via ferrata, bridge, weather station. The ground changes with the height. */
export function Worlds(props: View) {
  const { kit, anchors } = props;
  const { items, itemText, itemLink, list, sub, c } = kit;
  const worlds = items.map((entry, index) => siteWorlds[entryWorld(entry, index)]);
  const seen = new Set<string>();
  return (
    <section {...sectionProps(props, s.worlds, worlds[0]?.ground ?? "fir")}>
      <Seam kind={0} />
      {anchors}
      <div className={cx(base.wrap, s.worldsHead)}>
        <Heading kit={kit} />
      </div>
      {items.map((entry, index) => {
        const world = worlds[index];
        const repeated = seen.has(world.place);
        seen.add(world.place);
        const next = index > 0 && worlds[index - 1].ground !== world.ground;
        return (
          <article
            key={entry.id}
            data-item-id={entry.id}
            className={cx(base.ground, s.band)}
            data-ground={world.ground}
            data-flip={index % 2 ? "" : undefined}
            data-first={index === 0 || undefined}
          >
            {next && <Seam kind={index} />}
            <div className={cx(base.wrap, s.bandGrid)}>
              <div className={s.bandPicture} data-place={world.place}>
                <Picture name={repeated ? world.near : world.place} sizes="(max-width: 900px) 92vw, 54vw" />
              </div>
              <div className={s.bandText}>
                {itemText(entry, index, "meta", "p", base.sub)}
                {itemLink(
                  entry,
                  s.bandTitle,
                  <>
                    {itemText(entry, index, "title", sub)}
                    <Go />
                  </>,
                )}
                {itemText(entry, index, "label", "p", s.claim)}
                {itemText(entry, index, "text", "p", s.bandCopy)}
                {list(entry, index, s.bandList)}
              </div>
            </div>
          </article>
        );
      })}
      {(c.primaryLabel || c.secondaryLabel || props.editable) && (
        <div className={cx(base.ground, s.worldsEnd)} data-ground={worlds.at(-1)?.ground ?? "fir"}>
          <Actions kit={kit} className={base.wrap} />
        </div>
      )}
    </section>
  );
}

export function Intro(props: View) {
  const { kit, anchors } = props;
  const { items, itemText, sub } = kit;
  return (
    <section {...sectionProps(props, s.intro, "fir")}>
      <Seam kind={2} />
      <Contours className={s.introLines} />
      {anchors}
      <div className={cx(base.wrap, s.introGrid)}>
        <Heading kit={kit}>
          <Actions kit={kit} />
        </Heading>
        <ol className={s.introList}>
          {items.map((entry, index) => (
            <li key={entry.id} data-item-id={entry.id} data-reveal="">
              {itemText(entry, index, "title", sub)}
              {itemText(entry, index, "text", "p")}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** Eva and Sebastian. Their portraits stay as they are. */
export function Team(props: View) {
  const { kit, anchors } = props;
  const { items, itemText, photo, mail, phone, sub } = kit;
  return (
    <section {...sectionProps(props, s.team, "snow")}>
      <Contours className={s.teamLines} />
      {anchors}
      <div className={cx(base.wrap, s.teamGrid)}>
        <Heading kit={kit}>
          <Actions kit={kit} />
        </Heading>
        <ul className={s.persons} data-count={items.length}>
          {items.map((entry, index) => (
            <li key={entry.id} data-item-id={entry.id} data-reveal="">
              {photo(entry, index, s.portrait, "(max-width: 760px) 80vw, 340px")}
              {itemText(entry, index, "title", sub, s.personName)}
              {itemText(entry, index, "label", "p", cx(base.role, capitals(entry.label) && base.capitals))}
              {itemText(entry, index, "text", "p", s.personText)}
              <div className={base.reach}>
                {mail(entry, index, base.line, <Mail size={18} aria-hidden="true" />)}
                {phone(entry, index, base.line, <Phone size={18} aria-hidden="true" />)}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Four people around one map. */
export function Culture(props: View) {
  const { kit, anchors, section } = props;
  const { items, itemText, sub, c } = kit;
  return (
    <section {...sectionProps(props, s.culture, "air")} data-image-side={section.design.imageSide}>
      {anchors}
      <div className={s.cultureGrid}>
        <div className={s.culturePicture}>
          {c.image ? (
            kit.image(s.cultureOwn, "(max-width: 900px) 100vw, 50vw")
          ) : (
            <Picture name="tisch" sizes="(max-width: 900px) 100vw, 50vw" />
          )}
        </div>
        <div className={s.cultureText}>
          <Heading kit={kit} />
          <ul className={s.cultureList}>
            {items.map((entry, index) => (
              <li key={entry.id} data-item-id={entry.id}>
                {itemText(entry, index, "title", sub)}
                {itemText(entry, index, "text", "p")}
              </li>
            ))}
          </ul>
          <Actions kit={kit} />
        </div>
      </div>
    </section>
  );
}

/** Alpenglow: the goat on the summit, the last light behind her. */
export function Cta(props: View) {
  const { kit, anchors } = props;
  return (
    <section {...sectionProps(props, s.glow, "glow")}>
      {anchors}
      <div className={cx(base.wrap, s.glowGrid)}>
        <Heading kit={kit}>
          <Actions kit={kit} />
        </Heading>
      </div>
      <Picture
        name="gipfel"
        className={s.goat}
        sizes="(max-width: 900px) 130vw, 66vw"
        alt="Die Bergziege steht im Abendlicht auf dem Gipfel, neben ihr weht die pinke Fahne, vier Menschen kommen oben an."
      />
    </section>
  );
}
