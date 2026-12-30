"use client";

import type { CSSProperties } from "react";
import { Mail, MapPin, Phone } from "lucide-react";
import { ContentLink } from "../../../editable";
import { derivedFrom } from "../../../derived";
import { worldForText } from "@/lib/comondi-sections";
import { ContactForm } from "../../contact-part";
import { contactSource } from "../kit";
import {
  Actions,
  capitals,
  Contours,
  cx,
  Heading,
  Lead,
  People,
  Picture,
  sectionProps,
  Seam,
  type View,
} from "./parts";
import base from "./gipfel.module.css";
import s from "./people.module.css";

/** Two people, and two people on a bench in the evening sun. */
export function Portraits(props: View) {
  const { kit, anchors, first } = props;
  const { items, itemText, photo, list, mail, phone, sub, text } = kit;
  return (
    <section {...sectionProps(props, s.portraits, "air")}>
      {anchors}
      <div className={s.top}>
        <div className={s.topText}>
          {text("heading")}
          <Lead kit={kit} />
          <Actions kit={kit} />
        </div>
        <Picture name="rast" className={s.bench} sizes="(max-width: 900px) 100vw, 56vw" priority={first} />
      </div>
      <ul className={cx(base.wrap, s.persons)} data-count={items.length}>
        {items.map((entry, index) => (
          <li key={entry.id} data-item-id={entry.id}>
            {photo(entry, index, s.portrait, "(max-width: 760px) 80vw, 340px")}
            <div className={s.about}>
              {itemText(entry, index, "title", sub)}
              {itemText(entry, index, "label", "p", cx(base.role, capitals(entry.label) && base.capitals))}
              {itemText(entry, index, "text", "p", s.what)}
              {list(entry, index, s.facts)}
              <div className={base.reach}>
                {mail(entry, index, base.line, <Mail size={18} aria-hidden="true" />)}
                {phone(entry, index, base.line, <Phone size={18} aria-hidden="true" />)}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Three large words, next to a team on one rope. */
export function Values(props: View) {
  const { kit, anchors } = props;
  const { items, itemText, sub } = kit;
  return (
    <section {...sectionProps(props, s.values, "fir")}>
      <Seam kind={2} />
      {anchors}
      <div className={cx(base.wrap, s.valuesHead)}>
        <Heading kit={kit}>
          <Actions kit={kit} />
        </Heading>
        <Picture name="seil" className={s.team} sizes="(max-width: 900px) 100vw, 46vw" />
      </div>
      <ul className={cx(base.wrap, s.words)}>
        {items.map((entry, index) => (
          <li key={entry.id} data-item-id={entry.id} data-reveal="">
            {itemText(entry, index, "title", sub, s.word)}
            <div>
              {itemText(entry, index, "meta", "p", base.sub)}
              {itemText(entry, index, "text", "p")}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What the team carries: tags on the rail of the store inside the mountain. */
export function Constellation(props: View) {
  const { kit, anchors } = props;
  const { items, itemText, sub } = kit;
  return (
    <section {...sectionProps(props, s.store, "rock")}>
      <Seam kind={1} />
      {anchors}
      <div className={cx(base.wrap, s.storeGrid)}>
        <div className={s.storeText}>
          <Heading kit={kit}>
            <Actions kit={kit} />
          </Heading>
        </div>
        <Picture name="magazin" className={s.storePicture} sizes="(max-width: 900px) 100vw, 52vw" />
        <ul className={s.tags}>
          {items.map((entry, index) => (
            <li key={entry.id} data-item-id={entry.id} data-world={worldForText(entry.meta) ?? undefined}>
              <div className={s.tag}>
                {itemText(entry, index, "title", sub)}
                {itemText(entry, index, "meta", "p")}
                {(entry.text || props.editable) && itemText(entry, index, "text", "p")}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* Where a town stands on the drawn map, in percent; others spread along the trail. */
const towns: [RegExp, number, number][] = [
  [/stuttgart/i, 25, 34],
  [/münchen|munich/i, 64, 68],
];

/** Two flags on one contour map, joined by the trail. */
export function Places(props: View) {
  const { kit, anchors, editable } = props;
  const { items, itemText, sub, has, text, c } = kit;
  const spots = items.map((entry, index) => {
    const town = towns.find(([pattern]) => pattern.test(entry.title));
    return town ? [town[1], town[2]] : [18 + (index * 62) / Math.max(1, items.length - 1), 50 + (index % 2) * 14];
  });
  const [a, b] = spots;
  return (
    <section {...sectionProps(props, s.places, "snow")}>
      <Seam kind={0} />
      {anchors}
      <div className={s.placesGrid}>
        <div className={s.placesText}>
          <Heading kit={kit} />
          <ul className={s.addresses}>
            {items.map((entry, index) => (
              <li key={entry.id} data-item-id={entry.id}>
                {itemText(entry, index, "title", sub)}
                {itemText(entry, index, "meta", "p", s.kind)}
                {itemText(entry, index, "text", "p", s.address)}
              </li>
            ))}
          </ul>
          {editable && <div className={s.note}>{text("caption", "p")}</div>}
        </div>
        <div
          className={s.map}
          aria-hidden="true"
          {...derivedFrom(
            editable,
            "Karte: Die Orte kommen aus den Einträgen dieses Abschnitts, die Beschriftung des Weges steht daneben.",
          )}
        >
          <Contours className={s.mapLines} />
          {a && b && (
            <svg className={s.link} viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
              <path
                d={`M${a[0]} ${a[1]}C${a[0] + (b[0] - a[0]) * 0.62} ${a[1] - 12} ${a[0] + (b[0] - a[0]) * 0.3} ${b[1] + 12} ${b[0]} ${b[1]}`}
              />
            </svg>
          )}
          {items.map((entry, index) => (
            <span
              key={entry.id}
              className={s.flag}
              style={{ "--x": `${spots[index][0]}%`, "--y": `${spots[index][1]}%` } as CSSProperties}
            >
              <b>{entry.title}</b>
            </span>
          ))}
          {has("caption") && c.caption && a && b && (
            <span
              className={s.linkName}
              style={{ "--x": `${(a[0] + b[0]) / 2}%`, "--y": `${(a[1] + b[1]) / 2}%` } as CSSProperties}
            >
              {c.caption}
            </span>
          )}
        </div>
      </div>
    </section>
  );
}

/** Form on a board next to the signpost where the way begins. */
export function Contact(props: View) {
  const { kit, anchors, editable, site, section, first } = props;
  const { c, has, text } = kit;
  return (
    <section {...sectionProps(props, s.contact, "air")}>
      {anchors}
      <div className={cx(base.wrap, s.contactGrid)}>
        <div className={s.contactText}>
          {text("heading")}
          <Lead kit={kit} />
        </div>
        <Picture name="schilder" className={s.signpost} sizes="(max-width: 900px) 100vw, 34vw" priority={first} />
        <div
          className={s.form}
          {...derivedFrom(
            editable,
            "Kontaktformular: Die Beschriftungen ändern Sie in den Angaben dieses Abschnitts unter „Formulartexte“.",
            { section: section.id },
          )}
        >
          <ContactForm editable={editable} informal compact copy={c.form} askPhone={Boolean(site.phone?.trim())} />
        </div>
      </div>
      <div className={cx(base.ground, s.direct)} data-ground="snow">
        <Seam kind={1} />
        <div className={cx(base.wrap, s.directGrid)}>
          <div className={s.office}>
            {has("attribution") && text("attribution", props.level === "h1" ? "h2" : "h3")}
            <ContentLink
              editable={editable}
              href={`mailto:${site.email}`}
              className={s.officeMail}
              source={derivedFrom(editable, contactSource, { settings: "contact" })}
            >
              <Mail size={20} aria-hidden="true" />
              <span>{site.email}</span>
            </ContentLink>
            <address {...derivedFrom(editable, contactSource, { settings: "contact" })}>
              <MapPin size={20} aria-hidden="true" />
              <span>
                {site.address}
                <br />
                {site.postalCode} {site.city}
              </span>
            </address>
          </div>
          <People kit={kit} className={s.directPeople} />
        </div>
      </div>
    </section>
  );
}

/** What happens next: a short trail with one camp per step. */
export function After(props: View) {
  const { kit, anchors } = props;
  const { items, itemText, sub } = kit;
  return (
    <section {...sectionProps(props, s.after, "rock")}>
      <Seam kind={0} />
      {anchors}
      <div className={base.wrap}>
        <Heading kit={kit} />
        <ol className={s.steps} data-count={items.length} style={{ "--n": Math.min(items.length, 5) } as CSSProperties}>
          {items.map((entry, index) => (
            <li key={entry.id} data-item-id={entry.id} style={{ "--k": index } as CSSProperties}>
              <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true" focusable="false">
                <path d="M0 34C30 34 34 12 60 10S88 8 100 6" />
              </svg>
              <i aria-hidden="true" />
              {itemText(entry, index, "meta", "p", s.state)}
              {itemText(entry, index, "title", sub)}
              {itemText(entry, index, "text", "p", s.stepText)}
            </li>
          ))}
        </ol>
        <Actions kit={kit} />
      </div>
    </section>
  );
}
