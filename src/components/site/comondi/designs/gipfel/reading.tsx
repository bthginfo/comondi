"use client";

import { useRef } from "react";
import { ArrowUpRight } from "lucide-react";
import type { ContentItem } from "@/lib/types";
import { ContentLink, EditableText } from "../../../editable";
import { useArticle, useMagazine } from "../kit";
import { Actions, Contours, cx, Go, Heading, Lead, Picture, sectionProps, type View } from "./parts";
import { articlePictures, otherPictures } from "./media";
import { Parent } from "./place";
import base from "./gipfel.module.css";
import s from "./reading.module.css";

/** An article without a picture of its own shows a place on the mountain, always the same one. */
export const articlePicture = (href: string | undefined, index: number) =>
  articlePictures.find(([part]) => href?.includes(part))?.[1] ?? otherPictures[index % otherPictures.length];

function Cover({
  kit,
  entry,
  index,
  className,
  sizes,
}: Pick<View, "kit"> & { entry: ContentItem; index: number; className: string; sizes: string }) {
  return (
    <div className={className}>
      {kit.photo(
        entry,
        index,
        s.cover,
        sizes,
        <Picture name={articlePicture(entry.href, index)} sizes={sizes} alt="" />,
      )}
    </div>
  );
}

/** Looking around from the weather station; the articles stand below, the topics can be chosen. */
export function Magazine(props: View) {
  const { kit, anchors, editable, first } = props;
  const { itemText, itemLink, list, text, c } = kit;
  const magazine = useMagazine(props);
  const { topics, topic, setTopic, visible } = magazine;
  return (
    <section {...sectionProps(props, s.magazine, "snow")}>
      {anchors}
      <div className={cx(base.ground, s.look)} data-ground="dusk">
        <div className={s.lookText}>
          {text("heading")}
          <Lead kit={kit} />
          <Actions kit={kit} />
        </div>
        <Picture name="fernrohr" className={s.lookPicture} sizes="(max-width: 900px) 100vw, 56vw" priority={first} />
      </div>
      <div className={cx(base.wrap, s.shelf)}>
        {topics.length > 1 &&
          (editable ? (
            <div className={s.filter}>
              {text("attribution", "span", s.filterName)}
              <span className={s.topic} data-on="">
                {text("caption", "span")}
              </span>
              {topics.map(name => (
                <span key={name} className={s.topic} {...magazine.source}>
                  {name}
                </span>
              ))}
            </div>
          ) : (
            <div className={s.filter} role="group" aria-label={c.attribution || "Nach Thema filtern"}>
              {c.attribution && (
                <span className={s.filterName} aria-hidden="true">
                  {c.attribution}
                </span>
              )}
              <button
                type="button"
                className={s.topic}
                data-on={!topic || undefined}
                aria-pressed={!topic}
                onClick={() => setTopic(undefined)}
              >
                {c.caption || "Alle"}
              </button>
              {topics.map(name => (
                <button
                  key={name}
                  type="button"
                  className={s.topic}
                  data-on={topic === name || undefined}
                  aria-pressed={topic === name}
                  onClick={() => setTopic(name)}
                >
                  {name}
                </button>
              ))}
            </div>
          ))}
        <p className={s.unseen} role="status">
          {magazine.status}
        </p>
        <ul className={s.articles}>
          {visible.map(({ entry, index }, position) => (
            <li key={entry.id} data-item-id={entry.id} data-lead={position === 0 || undefined}>
              <Cover kit={kit} entry={entry} index={index} className={s.art} sizes="(max-width: 900px) 100vw, 60vw" />
              <div className={s.text}>
                {itemText(entry, index, "meta", "p", base.sub)}
                {itemLink(entry, s.title, itemText(entry, index, "title", "h2"))}
                {itemText(entry, index, "text", "p", s.teaser)}
                <div className={s.foot}>
                  {list(entry, index, s.formats, "tags")}
                  {(entry.label || editable) && (
                    <span className={s.more} aria-hidden={editable ? undefined : true}>
                      {itemText(entry, index, "label", "span")}
                      <Go />
                    </span>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Teasers on other pages. */
export function Articles(props: View) {
  const { kit, anchors } = props;
  const { items, itemText, itemLink, sub } = kit;
  return (
    <section {...sectionProps(props, s.teasers, "snow")}>
      {anchors}
      <div className={base.wrap}>
        <Heading kit={kit} />
        <ul className={s.related} data-count={items.length}>
          {items.map((entry, index) => (
            <li key={entry.id} data-item-id={entry.id}>
              <Cover kit={kit} entry={entry} index={index} className={s.art} sizes="(max-width: 760px) 100vw, 40vw" />
              <div className={s.text}>
                {itemText(entry, index, "meta", "p", base.sub)}
                {itemLink(entry, s.title, itemText(entry, index, "title", sub))}
                {itemText(entry, index, "text", "p", s.teaser)}
                {(entry.label || props.editable) && (
                  <span className={s.more} aria-hidden={props.editable ? undefined : true}>
                    {itemText(entry, index, "label", "span")}
                    <Go />
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
        <Actions kit={kit} />
      </div>
    </section>
  );
}
export const Related = Articles;

/** Article: a place on the mountain, the chapters as camps of a small trail that fills while reading. */
export function Article(props: View) {
  const { kit, anchors, editable, first, page } = props;
  const { c, items, itemText, itemLink, image, text, update } = kit;
  const root = useRef<HTMLElement>(null);
  const article = useArticle(props, root);
  const { facts } = article;
  return (
    <section {...sectionProps(props, s.article, "snow")} ref={root}>
      {anchors}
      <div className={cx(base.ground, s.head)} data-ground="air">
        <div className={s.headText}>
          <Parent page={page} editable={editable} />
          {text("heading")}
          <Lead kit={kit} />
          {(c.attribution || c.caption || editable) && (
            <div className={s.byline}>
              {text("attribution", "span")}
              {text("caption", "span")}
            </div>
          )}
          <Actions kit={kit} />
        </div>
        <div className={s.headPicture}>
          {image(
            s.cover,
            "(max-width: 900px) 100vw, 52vw",
            first,
            <Picture name={articlePicture(page.slug, 0)} sizes="(max-width: 900px) 100vw, 52vw" priority={first} />,
          )}
        </div>
      </div>
      <div className={cx(base.wrap, s.body)}>
        <div className={s.aside}>
          {items.length > 1 && (
            <nav className={s.toc} aria-label="Kapitel dieses Beitrags" {...article.tocSource}>
              <ol>
                {items.map((entry, index) => (
                  <li key={entry.id}>
                    <a
                      href={`#${article.chapterId(index)}`}
                      aria-current={!editable && article.active === index ? "location" : undefined}
                    >
                      {entry.title}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          )}
          {(facts.facts.length > 0 || editable) && (
            <aside className={s.facts}>
              {editable ? (
                <EditableText
                  value={c.quote}
                  as="div"
                  editable
                  onChange={value => update("quote", value)}
                  className={s.factsEdit}
                />
              ) : (
                <>
                  {facts.title && <h2>{facts.title}</h2>}
                  <dl>
                    {facts.facts.map((fact, index) => (
                      <div key={index}>
                        {fact.term && <dt>{fact.term}</dt>}
                        <dd>{fact.detail}</dd>
                      </div>
                    ))}
                  </dl>
                </>
              )}
            </aside>
          )}
        </div>
        <div className={s.chapters}>
          {items.map((entry, index) => (
            <div
              key={entry.id}
              id={article.chapterId(index)}
              data-item-id={entry.id}
              data-chapter={index}
              className={s.chapter}
            >
              {itemText(entry, index, "title", "h2")}
              {itemText(entry, index, "text", "p")}
              {(entry.href || (editable && entry.label)) &&
                itemLink(
                  entry,
                  base.link,
                  <>
                    {entry.label || editable ? itemText(entry, index, "label", "span") : <span>{entry.href}</span>}
                    <Go />
                  </>,
                )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Opening of quiet pages: the mountain as a map. */
export function Inner(props: View) {
  const { kit, anchors, first } = props;
  const { c, text, image } = kit;
  return (
    <section {...sectionProps(props, s.inner, "fir")}>
      <Contours className={s.innerLines} trail />
      {anchors}
      <div className={cx(base.wrap, s.innerGrid)} data-picture={Boolean(c.image) || undefined}>
        <div className={s.innerText}>
          {text("heading")}
          <Lead kit={kit} />
          <Actions kit={kit} />
        </div>
        {c.image && image(s.innerImage, "(max-width: 900px) 100vw, 42vw", first)}
      </div>
    </section>
  );
}

export function Legal(props: View) {
  const { kit, anchors, editable } = props;
  const { items, itemText, has, text } = kit;
  return (
    <section {...sectionProps(props, s.legal, "snow")}>
      {anchors}
      <div className={cx(base.wrap, s.legalGrid)}>
        <div className={s.legalHead}>
          {text("heading")}
          {has("text") && text("text", "p", s.legalText)}
        </div>
        <div className={s.clauses}>
          {items.map((entry, index) => (
            <div key={entry.id} data-item-id={entry.id} className={s.clause}>
              {itemText(entry, index, "title", "h3")}
              {itemText(entry, index, "text", "p")}
              {entry.href && (
                <ContentLink
                  href={entry.href}
                  editable={editable}
                  editField="href"
                  editItemId={entry.id}
                  className={base.link}
                >
                  {entry.label ? itemText(entry, index, "label", "span") : <span>{entry.href}</span>}
                  <ArrowUpRight size={18} aria-hidden="true" />
                </ContentLink>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
