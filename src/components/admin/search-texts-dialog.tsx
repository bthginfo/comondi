"use client";

import { useState } from "react";
import { publishedPagePath, hasBilingualHomepage } from "@/lib/site-languages";
import { SEARCH_SNIPPET_LIMITS, searchTitle } from "@/lib/search-readiness.mjs";
import type { PageContent, WebsiteContent } from "@/lib/types";
import { useAdminLanguage } from "./admin-language";
import { Button, Field, Input, Modal, Textarea } from "./admin-ui";
import { SiteMiniature } from "./site-miniature";
import styles from "./search-texts-dialog.module.css";

const plain = (text: string | undefined) => (text ?? "").replace(/\s+/gu, " ").trim();

/** Words the page already uses: its first longer texts, cut at a sentence or a word. Nothing is made up. */
export function descriptionFromPage(page: PageContent): string {
  const max = SEARCH_SNIPPET_LIMITS.description.max;
  const texts = page.sections
    .filter(section => section.visible)
    .flatMap(section => [plain(section.content.text), ...(section.content.items ?? []).map(item => plain(item.text))])
    .filter(text => text.length >= 24);
  let result = "";
  for (const text of texts) {
    const sentence = /[.!?]$/u.test(text) ? text : text + ".";
    if (result && (result + " " + sentence).length > max) break;
    result = result ? result + " " + sentence : sentence;
    if (result.length >= SEARCH_SNIPPET_LIMITS.description.ideal) break;
  }
  if (result.length <= max) return result;
  const cut = result.slice(0, max);
  const stop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  return stop >= SEARCH_SNIPPET_LIMITS.description.min
    ? cut.slice(0, stop + 1)
    : cut.slice(0, cut.lastIndexOf(" ", max - 1)).replace(/[,;:–-]$/u, "") + "…";
}

/** One page after the other: what Google shows for it, next to the page itself. */
export function SearchTextsDialog({
  content,
  pageIds,
  onChange,
  onClose,
}: {
  content: WebsiteContent;
  pageIds: readonly string[];
  onChange: (content: WebsiteContent) => void;
  onClose: () => void;
}) {
  const { t } = useAdminLanguage();
  // The pages this round is about; one that is finished stays in it, so going back shows it again.
  const [ids] = useState(pageIds);
  const [step, setStep] = useState(0);
  const page = content.pages.find(candidate => candidate.id === ids[step]);
  const [title, setTitle] = useState(page?.seo.title ?? "");
  const [description, setDescription] = useState(page?.seo.description ?? "");
  if (!page) return null;
  const { description: limits } = SEARCH_SNIPPET_LIMITS;
  const proposal = descriptionFromPage(page);
  const length = description.trim().length;
  const last = step === ids.length - 1;
  const changed = title !== page.seo.title || description !== page.seo.description;
  function store() {
    if (!changed || !page) return content;
    const next = {
      ...content,
      pages: content.pages.map(candidate =>
        candidate.id === page.id
          ? { ...candidate, seo: { ...candidate.seo, title: title.trim(), description: description.trim() } }
          : candidate,
      ),
    };
    onChange(next);
    return next;
  }
  function go(to: number) {
    const next = store();
    const target = next.pages.find(candidate => candidate.id === ids[to]);
    setStep(to);
    setTitle(target?.seo.title ?? "");
    setDescription(target?.seo.description ?? "");
  }
  const path = publishedPagePath(page.slug, hasBilingualHomepage(content.pages));
  return (
    <Modal
      wide
      help="search-texts"
      title={t("Text für Google")}
      description={
        ids.length > 1 ? t("Seite {p1} von {p2}", { p1: step + 1, p2: ids.length }) + ": " + page.title : page.title
      }
      onClose={() => {
        store();
        onClose();
      }}
      footer={
        <>
          {step > 0 && (
            <Button variant="quiet" onClick={() => go(step - 1)}>
              {t("Zurück")}
            </Button>
          )}
          <Button
            variant="primary"
            onClick={() => {
              if (!last) return go(step + 1);
              store();
              onClose();
            }}
          >
            {last ? t("Fertig") : t("Weiter")}
          </Button>
        </>
      }
    >
      <div className={styles.layout}>
        <div className={styles.page}>
          <SiteMiniature key={page.id} content={content} pageId={page.id} aspect="4 / 5" eager />
        </div>
        <div className={styles.fields}>
          <div className={styles.result} aria-label={t("So kann die Seite bei Google aussehen")} role="group">
            <span className={styles.address}>
              {content.config.name}
              <small>{path}</small>
            </span>
            <strong>{searchTitle(title, page.title, content.config.name)}</strong>
            <span className={styles.snippet} data-empty={!length || undefined}>
              {description.trim() || t("Ohne eigenen Text wählt Google selbst einen Satz aus der Seite.")}
            </span>
          </div>
          <Field label={t("Titel")}>
            <Input value={title} onChange={event => setTitle(event.target.value)} maxLength={500} />
          </Field>
          <Field
            label={t("Beschreibung")}
            hint={
              length < limits.min
                ? t("Zwei kurze Sätze genügen: was es auf der Seite gibt und für wen.")
                : length > limits.max
                  ? t("Google kürzt nach etwa {p1} Zeichen. Es sind {p2}.", { p1: limits.max, p2: length })
                  : t("Passt.")
            }
          >
            <Textarea
              data-autofocus
              value={description}
              onChange={event => setDescription(event.target.value)}
              rows={3}
              maxLength={1000}
            />
          </Field>
          {proposal && proposal !== description.trim() && (
            <div className={styles.proposal}>
              <p>
                <span>{t("Aus dem Text der Seite")}</span>
                {proposal}
              </p>
              <Button size="small" onClick={() => setDescription(proposal)}>
                {t("Übernehmen")}
              </Button>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
