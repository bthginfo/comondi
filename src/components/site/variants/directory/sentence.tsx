"use client";

import { ArrowRight, X } from "lucide-react";
import { useId, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { filterTopics, topicSearchCopy } from "@/lib/people-and-topics";
import type { PageContent } from "@/lib/types";
import { ContentLink } from "../../editable";
import { useSectionHeadingLevel } from "../../heading-level";
import { useSiteLanguage } from "../../site-language";
import { useBindings } from "../kit/bindings";
import { reach } from "../kit/contact";
import { SectionShell } from "../kit/shell";
import type { VariantSectionProps } from "../types";
import { fitSentence, fitWords, sampleWords } from "./fit";
import { surface } from "./surface";
import styles from "./directory.module.css";

/**
 * The topic search as a sentence to complete: the title is its beginning, the field is the step below it. Typing
 * answers at once with the topic that fits and shortens the list underneath; every topic leads to the enquiry. It is a
 * real form: without a script it opens the contact page with the words as its subject. Nothing is sent while typing,
 * and in the CMS the field stands still.
 */
export function DirectorySentence(props: VariantSectionProps & { page: PageContent }) {
  const { section, site, editable, page } = props;
  const b = useBindings(props);
  const id = useId();
  const { language, say } = useSiteLanguage();
  const opens = useSectionHeadingLevel(section.id) === "h1";
  const input = useRef<HTMLInputElement>(null);
  const answer = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const copy = topicSearchCopy(b.c, language);
  const words = query.trim();
  const matches = useMemo(() => (editable ? b.items : filterTopics(b.items, words)), [b.items, words, editable]);
  const shown = new Set(matches.map(item => item.id));
  const best = words && !editable ? matches[0] : undefined;
  const contact = reach(site).page?.href ?? "/kontakt";
  const enquiry = (topic: string) => `${contact}?thema=${encodeURIComponent(topic)}`;
  const example = b.c.search?.placeholder || b.items[0]?.title || "";
  const titles = b.items.map(item => item.title).join("\n");
  // Two other topics pass through the line before it settles on the example; together they take less than five seconds.
  const samples = useMemo(() => sampleWords(b.c.heading, example, titles.split("\n")), [b.c.heading, example, titles]);
  const submit = (event: FormEvent) => {
    const link = answer.current?.querySelector("a");
    if (!words || editable) event.preventDefault();
    else if (link) {
      event.preventDefault();
      link.click();
    }
  };
  return (
    <SectionShell {...props} className={styles.openingShell} style={surface(section.design)}>
      <div
        className={styles.opening}
        data-layout={opens || b.c.image?.src ? "field" : "plain"}
        data-start={page.slug === "" && opens ? "" : undefined}
        data-sentence=""
        style={fitSentence(b.c.heading, example)}
      >
        {(opens || b.c.image?.src) && (
          <div className={styles.field} data-empty={b.c.image?.src ? undefined : ""}>
            {b.image(styles.fill, { priority: opens, sizes: "100vw" })}
          </div>
        )}
        <form className={styles.stairs} role="search" action={contact} onSubmit={submit}>
          <div>{b.heading(styles.steps)}</div>
          <div className={styles.blank} data-filled={words ? "" : undefined}>
            {!editable && samples.length > 1 && (
              <span className={styles.samples} aria-hidden="true">
                {samples.map((sample, index) => (
                  <span key={sample} style={{ "--at": index } as CSSProperties}>
                    <span>{sample}</span>
                  </span>
                ))}
              </span>
            )}
            <input
              ref={input}
              id={id}
              name="thema"
              type="text"
              value={query}
              placeholder={example}
              autoComplete="off"
              autoCapitalize="none"
              enterKeyHint="go"
              aria-controls={`${id}-list`}
              aria-describedby={`${id}-count`}
              readOnly={editable}
              tabIndex={editable ? -1 : undefined}
              onChange={event => setQuery(event.target.value)}
              onKeyDown={event => {
                if (event.key === "Escape") setQuery("");
              }}
              style={fitWords(query || example)}
            />
            {words && !editable && (
              <button
                type="button"
                aria-label={copy.resetLabel}
                onClick={() => {
                  setQuery("");
                  input.current?.focus();
                }}
              >
                <X size={28} aria-hidden="true" />
              </button>
            )}
          </div>
        </form>
        <div className={styles.under}>
          <div>
            <label htmlFor={id} className={styles.ask}>
              {copy.label}
            </label>
            {b.text("text", "p", styles.words)}
          </div>
          <div ref={answer} className={styles.answer} aria-live="polite">
            {words && !editable ? (
              <>
                <p>{best ? best.text : `${copy.emptyHeading} ${copy.emptyText}`}</p>
                <ContentLink
                  href={best?.href || enquiry(best?.title ?? words)}
                  className="ws-button ws-button-primary"
                  transitionTypes={["forward"]}
                >
                  <span>
                    {say("Anfragen: ", "Ask about: ")}
                    {best?.title ?? words}
                  </span>
                  <ArrowRight size={20} aria-hidden="true" />
                </ContentLink>
              </>
            ) : (
              b.actions(styles.actions)
            )}
          </div>
        </div>
      </div>
      <p id={`${id}-count`} className={styles.count} role="status">
        {copy.results(matches.length)}
      </p>
      <ul id={`${id}-list`} className={styles.topics}>
        {b.items.map((item, index) => (
          <li key={item.id} data-item-id={item.id} hidden={!shown.has(item.id) || undefined}>
            <ContentLink
              href={item.href || enquiry(item.title)}
              editField="href"
              editItemId={item.id}
              editable={editable}
              transitionTypes={["forward"]}
            >
              {b.itemText(item, index, "title", "h3", styles.topic)}
              {b.itemText(item, index, "text", "p", styles.topicText)}
              <ArrowRight size={26} aria-hidden="true" />
            </ContentLink>
          </li>
        ))}
      </ul>
    </SectionShell>
  );
}
