"use client";

import { useRef } from "react";
import { ContentLink, EditableText } from "../../../editable";
import { derivedFrom } from "../../../derived";
import { ContactForm } from "../../contact-part";
import type { DesignSectionProps } from "../contract";
import { contactSource, useArticle, useFaq, useKit, useMagazine, type Kit } from "../kit";
import { Part } from "./part";
import { Actions, Intro, Lane, Still, Wall, sceneFor } from "./section";
import { Big, Heading } from "./type";
import b from "./base.module.css";
import s from "./read.module.css";

type Entry = Kit["items"][number];
function Teaser({ kit, props, entry, index }: { kit: Kit; props: DesignSectionProps; entry: Entry; index: number }) {
  const { editable } = props;
  const scene = sceneFor(`${entry.href} ${entry.title}`, index);
  return (
    <li data-item-id={entry.id} data-link={entry.href ? "" : undefined}>
      {entry.image || editable ? (
        kit.photo(entry, index, s.picture, "(max-width: 760px) 100vw, 56vw", <Still name={scene} />)
      ) : (
        <Still
          name={scene}
          className={s.picture}
          sizes="(max-width: 760px) 100vw, 56vw"
          priority={props.first && !index}
        />
      )}
      <div className={s.teaser}>
        {(entry.meta || entry.tags?.length || editable) && (
          <p className={s.topicLine}>
            {kit.itemText(entry, index, "meta", "span")}
            {entry.tags?.map((_, position) => (
              <span key={position} className={s.tag}>
                {kit.line(entry, index, "tags", position)}
              </span>
            ))}
          </p>
        )}
        <Big
          text={entry.title}
          as={kit.sub as "h2"}
          editor={editable ? kit.itemText(entry, index, "title", kit.sub) : undefined}
          play={props.motion.scenes}
          largest={15}
          smallest={9}
        />
        {kit.itemText(entry, index, "text", "p", b.lead)}
        {(entry.href || editable) &&
          kit.itemLink(
            entry,
            `${b.link} ${b.whole}`,
            <>
              {kit.itemText({ ...entry, label: entry.label || "Beitrag lesen" }, index, "label", "span")}
              <span className={b.sr}>: {entry.title}</span>
            </>,
          )}
      </div>
    </li>
  );
}

/** All articles, with a switch per subject. */
export function Magazine(props: DesignSectionProps) {
  const kit = useKit(props);
  const magazine = useMagazine(props);
  const { c } = kit;
  return (
    <Wall props={props} className={s.magazine}>
      <Lane />
      <div className={`${b.hold} ${b.clearRight}`}>
        <Intro kit={kit} props={props} className={s.side} largest={14} smallest={9} />
        {magazine.topics.length > 1 && (
          <div
            className={`${s.filter} ${b.text}`}
            role="group"
            aria-label={c.attribution || "Themen"}
            {...magazine.source}
          >
            {kit.has("attribution") && kit.text("attribution", "p")}
            <button type="button" aria-pressed={!magazine.topic} onClick={() => magazine.setTopic(undefined)}>
              {props.editable ? kit.text("caption", "span") : c.caption || "Alle"}
            </button>
            {magazine.topics.map(topic => (
              <button
                key={topic}
                type="button"
                aria-pressed={magazine.topic === topic}
                onClick={() => magazine.setTopic(topic)}
              >
                {topic}
              </button>
            ))}
          </div>
        )}
        <p role="status" className={b.sr}>
          {magazine.status}
        </p>
        <ul className={`${s.articles} ${b.text}`} data-filtered={magazine.topic ? "" : undefined}>
          {magazine.visible.map(({ entry, index }) => (
            <Teaser key={entry.id} kit={kit} props={props} entry={entry} index={index} />
          ))}
        </ul>
        {(c.primaryLabel || c.secondaryLabel) && (
          <div className={`${s.after} ${b.text}`}>
            <Actions kit={kit} />
          </div>
        )}
      </div>
    </Wall>
  );
}

export function Articles(props: DesignSectionProps) {
  const kit = useKit(props);
  return (
    <Wall props={props} className={s.magazine}>
      <Lane />
      <div className={`${b.hold} ${b.clearRight}`}>
        <Intro kit={kit} props={props} className={s.side} largest={13} />
        <ul className={`${s.articles} ${b.text}`}>
          {kit.items.map((entry, index) => (
            <Teaser key={entry.id} kit={kit} props={props} entry={entry} index={index} />
          ))}
        </ul>
        {(kit.c.caption || kit.c.primaryLabel || kit.c.secondaryLabel || props.editable) && (
          <div className={`${s.after} ${b.text}`}>
            {kit.text("caption")}
            <Actions kit={kit} />
          </div>
        )}
      </div>
    </Wall>
  );
}

/** An article: calm column, chapters beside it; the marbles in the lane show how far one has read. */
export function Article(props: DesignSectionProps) {
  const kit = useKit(props);
  const root = useRef<HTMLDivElement>(null);
  const article = useArticle(props, root);
  const { c, items } = kit;
  const { editable } = props;
  const scene = sceneFor(`${props.page.slug} ${c.heading}`);
  return (
    <Wall props={props} plain className={s.article}>
      <Lane />
      <div ref={root}>
        <div className={`${s.articleHead} ${b.text}`}>
          <div>
            {kit.has("subheading") && kit.text("subheading", "p", b.kind)}
            <Heading kit={kit} props={props} largest={15.5} smallest={10} />
            {kit.has("text") && kit.text("text", "p", b.lead)}
            {(c.attribution || c.caption || editable) && (
              <p className={s.byline}>
                {kit.text("attribution", "span")}
                {c.attribution && c.caption && <span aria-hidden="true"> · </span>}
                {kit.text("caption", "span")}
              </p>
            )}
            <Actions kit={kit} />
          </div>
          {c.image || editable ? (
            kit.image(
              s.cover,
              "(max-width: 899px) 100vw, 48vw",
              props.first,
              <Still name={scene} className={s.cover} priority={props.first} />,
            )
          ) : (
            <Still name={scene} className={s.cover} priority={props.first} sizes="(max-width: 899px) 100vw, 48vw" />
          )}
        </div>
        <div className={`${s.body} ${b.text}`}>
          <div className={s.beside}>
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
          </div>
          <div className={s.chapters}>
            {(article.facts.facts.length > 0 || editable) && (
              <aside className={s.facts}>
                {editable ? (
                  <EditableText
                    value={c.quote}
                    as="div"
                    editable
                    onChange={value => kit.update("quote", value)}
                    className={s.factsEdit}
                  />
                ) : (
                  <>
                    {article.facts.title && <h2 className={b.title}>{article.facts.title}</h2>}
                    <dl>
                      {article.facts.facts.map((fact, index) => (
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
            {items.map((entry, index) => (
              <div key={entry.id} id={article.chapterId(index)} data-item-id={entry.id} data-chapter={index}>
                <Big
                  text={entry.title}
                  as="h2"
                  editor={editable ? kit.itemText(entry, index, "title", "h2") : undefined}
                  play={false}
                  largest={9.4}
                  smallest={6.4}
                  phoneSmallest={9.6}
                  phoneLargest={12}
                />
                {kit.itemText(entry, index, "text")}
                {(entry.href || (editable && entry.label)) &&
                  kit.itemLink(entry, b.link, kit.itemText(entry, index, "label", "span"))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </Wall>
  );
}

/** Questions and answers: every row has a small track; its marble rolls over when the answer opens. */
export function Faq(props: DesignSectionProps) {
  const kit = useKit(props);
  const faq = useFaq(props.editable);
  const Head = kit.sub as "h3";
  return (
    <Wall props={props} className={s.faq}>
      <Lane />
      <div className={`${b.hold} ${b.clearRight} ${s.faqGrid}`}>
        <div className={s.faqIntro}>
          <Intro kit={kit} props={props} className={s.stack} largest={15} smallest={10} />
          {(kit.c.primaryLabel || kit.c.secondaryLabel) && (
            <div className={`${s.after} ${b.text}`}>
              <Actions kit={kit} />
            </div>
          )}
        </div>
        <ul className={`${s.answers} ${b.text}`}>
          {kit.items.map((entry, index) => {
            const open = faq.isOpen(entry);
            return (
              <li key={entry.id} data-item-id={entry.id} data-open={open ? "" : undefined}>
                {props.editable ? (
                  <div className={s.question}>
                    {kit.itemText(entry, index, "title", kit.sub)}
                    <i aria-hidden="true" />
                  </div>
                ) : (
                  <Head>
                    <button
                      type="button"
                      className={s.question}
                      aria-expanded={open}
                      aria-controls={faq.panelId(index)}
                      onClick={() => faq.toggle(entry)}
                    >
                      <span>{entry.title}</span>
                      <i aria-hidden="true" />
                    </button>
                  </Head>
                )}
                <div id={faq.panelId(index)} className={s.answer} inert={!open}>
                  <div>{kit.itemText(entry, index, "text")}</div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </Wall>
  );
}

export function Contact(props: DesignSectionProps) {
  const kit = useKit(props);
  const { c, items } = kit;
  const { editable, site, section } = props;
  return (
    <Wall props={props} className={s.contact}>
      <Lane side="left" />
      <div className={`${b.hold} ${b.clearLeft} ${b.text}`}>
        <div className={s.contactHead}>
          {kit.has("subheading") && kit.text("subheading", "p", b.kind)}
          <Heading kit={kit} props={props} largest={13.4} smallest={8} />
        </div>
        <div className={s.contactGrid}>
          <div className={s.direct}>
            {kit.has("text") && kit.text("text", "p", b.lead)}
            {kit.has("attribution") && kit.text("attribution", "h2", b.title)}
            <ul>
              {items.map((entry, index) => (
                <li key={entry.id} data-item-id={entry.id}>
                  {kit.photo(entry, index, s.face, "120px")}
                  <div>
                    {kit.itemText(entry, index, "title", kit.sub, s.name)}
                    {kit.itemText(entry, index, "label", "p", s.small)}
                    {(entry.text || editable) && kit.itemText(entry, index, "text", "p", s.small)}
                    {kit.mail(entry, index, b.link)}
                    {kit.phone(entry, index, b.link)}
                  </div>
                </li>
              ))}
            </ul>
            <div className={s.office}>
              <ContentLink
                editable={editable}
                href={`mailto:${site.email}`}
                className={b.link}
                source={derivedFrom(editable, contactSource, { settings: "contact" })}
              >
                {site.email}
              </ContentLink>
              <address {...derivedFrom(editable, contactSource, { settings: "contact" })}>
                {site.address}
                <br />
                {site.postalCode} {site.city}
              </address>
            </div>
          </div>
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
      </div>
    </Wall>
  );
}

/** After sending: four stops below a ramp, then the bell. */
export function AfterSending(props: DesignSectionProps) {
  const kit = useKit(props);
  return (
    <Wall props={props} plain className={s.sent}>
      <div className={`${s.sentHead} ${b.text}`}>
        <Intro kit={kit} props={props} className={s.side} largest={13} />
      </div>
      <Part name="lauf" sizes="100vw" className={s.sentRamp} />
      <div className={s.sentGrid}>
        <ol className={b.text}>
          {kit.items.map((entry, index) => (
            <li key={entry.id} data-item-id={entry.id}>
              {(entry.meta || props.editable) && kit.itemText(entry, index, "meta", "p", s.stop)}
              {kit.itemText(entry, index, "title", kit.sub, b.title)}
              {kit.itemText(entry, index, "text")}
            </li>
          ))}
        </ol>
        <Part name="halt" sizes="(max-width: 899px) 80vw, 34vw" className={s.sentGoal} />
      </div>
    </Wall>
  );
}

/** Plain opening of a page, e.g. the legal ones. */
export function Inner(props: DesignSectionProps) {
  const kit = useKit(props);
  const { c } = kit;
  const parentLink = Boolean(props.page.parent && c.secondaryHref === props.page.parent.href);
  const picture = c.image && !/\/comondi\/planet/.test(c.image.src);
  return (
    <Wall props={props} plain className={s.inner}>
      <div className={`${s.innerText} ${b.text}`}>
        {kit.has("subheading") && kit.text("subheading", "p", b.kind)}
        <Heading kit={kit} props={props} largest={18} smallest={9} />
        {kit.has("text") && kit.text("text", "p", b.lead)}
        <Actions kit={kit} hideSecondary={parentLink && !props.editable} />
      </div>
      {picture ? (
        kit.image(`${s.innerPicture} ${b.text}`, "(max-width: 899px) 100vw, 40vw", props.first)
      ) : (
        <Part name="halt" priority={props.first} sizes="(max-width: 899px) 60vw, 30vw" className={s.innerPart} />
      )}
    </Wall>
  );
}

export function Legal(props: DesignSectionProps) {
  const kit = useKit(props);
  return (
    <Wall props={props} className={s.legal}>
      <div className={`${b.hold} ${b.text}`}>
        <div className={s.legalLead}>
          {kit.text("heading", "h2", b.title)}
          {kit.text("text", "p", s.lines)}
        </div>
        {kit.items.map((entry, index) => (
          <div key={entry.id} data-item-id={entry.id} className={s.legalItem}>
            {kit.itemText(entry, index, "title", kit.sub, b.title)}
            <div>
              {kit.itemText(entry, index, "text", "p", s.lines)}
              {(entry.href || (props.editable && entry.label)) &&
                kit.itemLink(entry, b.link, kit.itemText(entry, index, "label", "span"))}
            </div>
          </div>
        ))}
      </div>
    </Wall>
  );
}
