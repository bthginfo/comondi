"use client";

import { useRef } from "react";
import type { ContentItem } from "@/lib/types";
import { ContactForm } from "../../contact-part";
import { derivedFrom } from "../../../derived";
import { ContentLink, EditableText } from "../../../editable";
import type { DesignSectionProps } from "../contract";
import { contactSource, useArticle, useKit, useMagazine, useTerms, type Kit } from "../kit";
import { clamp01, useReducedMotion, useTrack } from "../motion";
import { Carriages, Frame } from "./home";
import { Actions, Arrow, cx, Intro, measured, moveTrain, Still, TopTrain } from "./lib";
import type { StillName } from "./media";
import { grounds } from "./service";
import base from "./base.module.css";
import css from "./pages.module.css";

/* ------------------------------------------------------------------ closing: the train goes on to the next world */
const Contacts = ({ k, className }: { k: Kit; className?: string }) => (
  <ul className={cx(css.contacts, className)}>
    {k.items.map((entry, index) => (
      <li key={entry.id} data-item-id={entry.id}>
        {k.photo(entry, index, css.contactPhoto, "120px")}
        <div>
          {k.itemText(entry, index, "title", k.sub, css.contactName)}
          {k.itemText(entry, index, "label", "p")}
          {k.itemText(entry, index, "text", "p", css.contactText)}
          {k.mail(entry, index, css.contactLink)}
          {k.phone(entry, index, css.contactLink)}
        </div>
      </li>
    ))}
  </ul>
);

export function Next(props: DesignSectionProps) {
  const { page } = props;
  const k = useKit(props);
  const slug = page.slug;
  const [picture, ground]: [StillName, "yellow" | "sky" | "mint" | "lilac"] =
    page.world !== undefined
      ? [`horizon-${page.world as 0 | 1 | 2 | 3}`, grounds[(page.world + 1) % 4]]
      : slug === "leistungen"
        ? ["arrival", "yellow"]
        : slug === "zusammenarbeit"
          ? ["horizon-2", "sky"]
          : slug === "ueber-uns"
            ? ["horizon-1", "mint"]
            : slug === "aktuelles"
              ? ["arrival", "sky"]
              : slug.includes("outdoor")
                ? ["horizon-1", "yellow"]
                : slug.includes("abschluss")
                  ? ["horizon-3", "sky"]
                  : ["horizon-2", "yellow"];
  return (
    <Frame props={props} ground={ground} className={css.next}>
      <div className={cx(base.in, css.nextGrid)} data-solo={k.items.length ? undefined : ""}>
        {k.items.length > 0 ? (
          <>
            <div>
              <Intro k={k} />
              <Actions k={k} />
            </div>
            <Contacts k={k} />
          </>
        ) : (
          <>
            {k.text("heading", "p", base.h2)}
            <div>
              <div className={base.lead}>
                {k.text("subheading", "p", base.kicker)}
                {k.text("text", "p")}
              </div>
              <Actions k={k} className={css.actions} />
            </div>
          </>
        )}
      </div>
      <Still name={picture} className={css.nextPicture} />
    </Frame>
  );
}

/* ------------------------------------------------------------------ two platforms, one track between them */
export function Terms(props: DesignSectionProps) {
  const k = useKit(props);
  const { groups, rename } = useTerms(k);
  const track = useRef<HTMLDivElement>(null);
  const train = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const run = useRef(0);
  useTrack(
    track,
    progress => {
      const element = track.current;
      if (!element) return;
      const { clientWidth: width, clientHeight: height } = element;
      const tall = height > width;
      const line = tall
        ? measured([
            [width / 2, -300],
            [width / 2, height + 300],
          ])
        : measured([
            [-300, height / 2],
            [width + 300, height / 2],
          ]);
      run.current = progress;
      const car = tall ? width * 1.5 : height * 1.6;
      train.current?.style.setProperty("--car", `${car}px`);
      moveTrain(train.current, line, 300 + (tall ? height : width) * clamp01(progress * 1.25 - 0.1), car);
    },
    { mode: "passing", enabled: !props.editable && !reduced && props.motion.scenes },
  );
  return (
    <Frame props={props} ground="white">
      <div className={base.in}>
        <Intro k={k} />
        <div className={css.platforms} data-count={groups.length}>
          {groups.map(({ name, entries }, order) => (
            <div key={order} className={css.platform} data-world={order % 2 ? 2 : 1}>
              {(name || props.editable) && (
                <EditableText
                  value={name}
                  as={k.sub}
                  editable={props.editable}
                  onChange={rename(name)}
                  className={base.h2}
                />
              )}
              <ul>
                {entries.map(({ entry, index }) => (
                  <li key={entry.id} data-item-id={entry.id}>
                    {k.itemText(entry, index, "title", k.minor, css.termName)}
                    {k.itemText(entry, index, "text")}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div ref={track} className={css.track} aria-hidden="true">
            <i />
            {!reduced && props.motion.scenes && <TopTrain ref={train} car={90} />}
          </div>
        </div>
        {(k.has("quote") || k.has("caption") || k.has("attribution")) && (
          <div className={css.tempo}>
            {k.text("quote", "p", css.tempoQuote)}
            <div>
              {k.text("attribution", "p", base.kicker)}
              {k.text("caption", "p")}
            </div>
          </div>
        )}
        <Actions k={k} />
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ the two people, large in the windows of the train */
export function Portraits(props: DesignSectionProps) {
  const k = useKit(props);
  return (
    <Frame props={props} ground="sky" dome={false} className={css.portraits}>
      <div className={cx(base.in, css.portraitsHead)}>
        {k.text("heading", "p", base.h1)}
        <div>
          <div className={base.lead}>
            {k.text("subheading", "p", base.kicker)}
            {k.text("text", "p")}
          </div>
          <Actions k={k} />
        </div>
      </div>
      <Carriages props={props} k={k} big />
      {k.has("caption") && <div className={base.in}>{k.text("caption", "p", base.kicker)}</div>}
    </Frame>
  );
}

/* ------------------------------------------------------------------ one word, one planet, one colour */
const valueStills: StillName[] = ["team", "craft", "energy", "solution", "tempo", "handover"];
export function Values(props: DesignSectionProps) {
  const k = useKit(props);
  const own = Boolean(props.section.design.background);
  return (
    <Frame props={props} ground="white" className={css.values}>
      <div className={cx(base.in, css.valuesHead)}>
        <Intro k={k} />
        <Actions k={k} />
      </div>
      <ul>
        {k.items.map((entry, index) => (
          <li
            key={entry.id}
            data-item-id={entry.id}
            className={cx(css.value, !own && base[(["yellow", "mint", "lilac", "sky"] as const)[index % 4]])}
          >
            <div className={cx(base.in, css.valueGrid)}>
              <Still name={valueStills[index % valueStills.length]} />
              <div>
                {k.itemText(entry, index, "title", k.sub, css.valueName)}
                <div className={base.lead}>
                  {k.itemText(entry, index, "meta", "p", base.kicker)}
                  {k.itemText(entry, index, "text")}
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Frame>
  );
}

/* ------------------------------------------------------------------ two cities on one planet */
export function Places(props: DesignSectionProps) {
  const k = useKit(props);
  return (
    <Frame props={props} ground="sky" className={css.places}>
      <div className={cx(base.in, css.placesHead)}>
        <div>
          <Intro k={k} />
          <Actions k={k} />
        </div>
        <ul className={css.cityList}>
          {k.items.map((entry, index) => (
            <li key={entry.id} data-item-id={entry.id}>
              {k.itemText(entry, index, "title", k.sub, base.h3)}
              {k.itemText(entry, index, "meta", "p")}
              {(entry.text || props.editable) && k.itemText(entry, index, "text", "p", css.address)}
              {(entry.href || (props.editable && entry.label)) &&
                k.itemLink(
                  entry,
                  base.link,
                  <>
                    {k.itemText(entry, index, "label", "span")}
                    <Arrow />
                  </>,
                )}
            </li>
          ))}
        </ul>
      </div>
      <div className={css.cities}>
        <Still name="cities" />
        {k.has("caption") && k.text("caption", "p", css.connection)}
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ articles */
const articleStills: StillName[] = ["camp", "switch", "easel", "post", "info", "craft"];
const stillFor = (entry: Pick<ContentItem, "href" | "id">, index: number): StillName =>
  /outdoor|survivor/i.test(`${entry.href}${entry.id}`)
    ? "camp"
    : /abschluss/i.test(`${entry.href}${entry.id}`)
      ? "switch"
      : /design|lis/i.test(`${entry.href}${entry.id}`)
        ? "easel"
        : articleStills[index % articleStills.length];

function Story({
  k,
  entry,
  index,
  editable,
  large,
}: {
  k: Kit;
  entry: ContentItem;
  index: number;
  editable: boolean;
  large?: boolean;
}) {
  return (
    <article data-item-id={entry.id} className={cx(css.story, large && css.storyLarge)} data-world={(index + 1) % 4}>
      {entry.image ? (
        k.photo(entry, index, css.storyPhoto, "(max-width: 760px) 90vw, 45vw", null)
      ) : (
        <Still name={stillFor(entry, index)} className={css.storyStill} priority={large} />
      )}
      <div>
        <div className={css.storyMeta}>
          {k.itemText(entry, index, "meta", "p", base.kicker)}
          {k.list(entry, index, css.storyTags, "tags")}
        </div>
        {k.itemLink(entry, css.storyTitle, k.itemText(entry, index, "title", k.sub, base.h2))}
        {k.itemText(entry, index, "text", "p", css.storyText)}
        {(editable || entry.label) && (
          <p className={base.link}>
            {k.itemText(entry, index, "label", "span")}
            <Arrow />
          </p>
        )}
      </div>
    </article>
  );
}

export function Magazine(props: DesignSectionProps) {
  const { editable } = props;
  const k = useKit(props);
  const magazine = useMagazine(props);
  return (
    <Frame props={props} ground="white" dome={false} className={css.magazine}>
      <div className={cx(base.in, css.magazineHead)}>
        {k.text("heading", "p", base.h1)}
        <div className={base.lead}>
          {k.text("subheading", "p", base.kicker)}
          {k.text("text", "p")}
        </div>
      </div>
      <div className={base.in}>
        {magazine.topics.length > 1 && (
          <div className={css.filter} {...magazine.source}>
            {k.text("attribution", "p", base.kicker)}
            {editable ? (
              <>
                {k.text("caption", "span", css.topic)}
                {magazine.topics.map(topic => (
                  <span key={topic} className={css.topic}>
                    {topic}
                  </span>
                ))}
              </>
            ) : (
              [undefined, ...magazine.topics].map(topic => (
                <button
                  key={topic ?? ""}
                  type="button"
                  className={css.topic}
                  aria-pressed={magazine.topic === topic}
                  onClick={() => magazine.setTopic(topic)}
                >
                  {topic ?? (k.c.caption || "Alle")}
                </button>
              ))
            )}
          </div>
        )}
        <p className={base.srOnly} aria-live="polite">
          {magazine.status}
        </p>
        <div className={css.stories}>
          {magazine.visible.map(({ entry, index }, position) => (
            <Story key={entry.id} k={k} entry={entry} index={index} editable={editable} large={position === 0} />
          ))}
        </div>
        <Actions k={k} />
      </div>
    </Frame>
  );
}

export function Related(props: DesignSectionProps) {
  const k = useKit(props);
  return (
    <Frame props={props} ground={props.page.type === "article" ? "lilac" : "white"}>
      <div className={base.in}>
        <Intro k={k} />
        <div className={cx(css.stories, css.related)} data-count={k.items.length}>
          {k.items.map((entry, index) => (
            <Story key={entry.id} k={k} entry={entry} index={index} editable={props.editable} />
          ))}
        </div>
        {k.text("caption", "p", base.kicker)}
        <Actions k={k} />
      </div>
    </Frame>
  );
}

export function Article(props: DesignSectionProps) {
  const { editable, page } = props;
  const k = useKit(props);
  const root = useRef<HTMLDivElement>(null);
  const article = useArticle(props, root);
  const { facts, chapterId } = article;
  const chapters = k.items.filter(entry => entry.title);
  const index = page.slug.includes("abschluss") ? 1 : page.slug.includes("design") ? 2 : 0;
  const ground = (["sky", "yellow", "mint"] as const)[index];
  return (
    <Frame props={props} ground="white" dome={false} className={css.article}>
      <div ref={root}>
        <div className={css.progress} aria-hidden="true">
          <Still name="train" priority />
        </div>
        <div className={cx(css.cover, base[ground], base.section)}>
          <div className={cx(base.in, css.coverGrid)}>
            <div>
              {k.text("heading", "p", base.h1)}
              <div className={base.lead}>
                {k.text("subheading", "p", base.kicker)}
                {k.text("text", "p")}
              </div>
            </div>
            {k.image(
              css.coverImage,
              "(max-width: 760px) 92vw, 44vw",
              true,
              <Still name={articleStills[index]} priority />,
            )}
          </div>
        </div>
        <div className={cx(base.in, css.body)}>
          <aside className={css.side}>
            {(facts.title || facts.facts.length > 0 || editable) && (
              <div className={css.ticket}>
                {editable ? (
                  k.text("quote", "p", css.legal)
                ) : (
                  <>
                    {facts.title && <p className={base.h3}>{facts.title}</p>}
                    <dl>
                      {facts.facts.map((fact, position) => (
                        <div key={position}>
                          {fact.term && <dt>{fact.term}</dt>}
                          <dd>{fact.detail}</dd>
                        </div>
                      ))}
                    </dl>
                  </>
                )}
                {k.text("attribution", "p", css.ticketNote)}
              </div>
            )}
            {chapters.length > 1 && (
              <nav className={css.chapters} aria-label="Kapitel" {...article.tocSource}>
                {k.items.map(
                  (entry, position) =>
                    entry.title && (
                      <ContentLink
                        key={entry.id}
                        editable={editable}
                        href={`#${chapterId(position)}`}
                        className={cx(css.chapter, position === article.active && css.chapterOn)}
                      >
                        {entry.title}
                      </ContentLink>
                    ),
                )}
              </nav>
            )}
          </aside>
          <div className={css.text}>
            {k.items.map((entry, position) => (
              <section key={entry.id} id={chapterId(position)} data-chapter={position} data-item-id={entry.id}>
                {(entry.title || editable) && k.itemText(entry, position, "title", k.sub, base.h2)}
                {entry.image && k.photo(entry, position, css.chapterPhoto, "(max-width: 760px) 92vw, 60vw", null)}
                {k.itemText(entry, position, "text", "p", css.legal)}
                {k.list(entry, position, css.chapterList)}
                {(entry.href || (editable && entry.label)) &&
                  k.itemLink(
                    entry,
                    base.link,
                    <>
                      {k.itemText(entry, position, "label", "span")}
                      <Arrow />
                    </>,
                  )}
              </section>
            ))}
            {k.text("caption", "p", css.articleNote)}
            <Actions k={k} />
          </div>
        </div>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ contact */
export function Contact(props: DesignSectionProps) {
  const { editable, site } = props;
  const k = useKit(props);
  const { c } = k;
  return (
    <Frame props={props} ground="lilac" dome={!props.first} className={css.contact}>
      <div className={cx(base.in, css.contactGrid)}>
        <div className={css.contactCopy}>
          <Intro k={k} size="h1" />
          <Still name="post" priority={props.first} className={css.postOffice} />
        </div>
        <div className={css.form}>
          <ContactForm editable={editable} informal compact copy={c.form} askPhone={Boolean(site.phone?.trim())} />
        </div>
        <div className={css.direct}>
          {k.text("attribution", "p", base.h3)}
          <Contacts k={k} />
          <div className={css.office} {...derivedFrom(editable, contactSource, { settings: "contact" })}>
            <ContentLink editable={editable} href={`mailto:${site.email}`} className={css.contactLink}>
              {site.email}
            </ContentLink>
            {site.address && (
              <address>
                {site.address}, {site.postalCode} {site.city}
              </address>
            )}
          </div>
          <Actions k={k} />
        </div>
      </div>
    </Frame>
  );
}
