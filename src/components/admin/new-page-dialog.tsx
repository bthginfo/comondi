"use client";

import { useMemo, useRef, useState } from "react";
import { languageForSlug, localeForSlug } from "@/lib/site-languages";
import { normalizeSlug } from "@/lib/slug";
import type { PageContent, SiteLanguage, WebsiteContent } from "@/lib/types";
import { Segmented } from "./admin-kit";
import { useAdminLanguage } from "./admin-language";
import { Button, Field, Input, Modal, newId } from "./admin-ui";
import { addressProblem, pageProposals, proposalSections, withPageTitle, type PageProposal } from "./page-proposals";
import { SiteMiniature } from "./site-miniature";
import styles from "./new-page-dialog.module.css";

/**
 * "Neue Seite": ready-made pages in the look of this website, the chosen one large on a computer and on a phone. The
 * name writes the address and the heading; a page below another one (`parentSlug`) starts at its address.
 */
export function NewPageDialog({
  content,
  onClose,
  onCreate,
  parentSlug,
  demo = false,
  editorial = false,
}: {
  content: WebsiteContent;
  onClose: () => void;
  /** `next` is the whole website with the page and its entry in the menu, when the menu was asked for. */
  onCreate: (page: PageContent, next?: WebsiteContent) => void;
  parentSlug?: string;
  /** The website stays in this browser: no page with a form that reaches a real inbox. */
  demo?: boolean;
  /**
   * The editorial team writes pages, the menu is a setting of the website: the server refuses a draft of theirs that
   * changes one (src/lib/team/editor-draft.ts).
   */
  editorial?: boolean;
}) {
  const { t } = useAdminLanguage();
  const bilingual = content.pages.some(page => languageForSlug(page.slug) === "en");
  const [language, setLanguage] = useState<SiteLanguage>(parentSlug ? languageForSlug(parentSlug) : "de");
  const proposals = useMemo(() => pageProposals(content, language, demo), [content, language, demo]);
  const [chosen, setChosen] = useState(proposals[0].id);
  const proposal = proposals.find(candidate => candidate.id === chosen) ?? proposals[0];
  const prefixOf = (next: SiteLanguage) => (parentSlug ? parentSlug + "/" : next === "en" ? "en/" : "");
  const suggestion = (next: PageProposal & { taken?: boolean }) => (next.taken ? "" : next.title[language]);
  const [title, setTitle] = useState(() => suggestion(proposals[0]));
  const [ownTitle, setOwnTitle] = useState(false);
  const [slug, setSlug] = useState<string>();
  const [menu, setMenu] = useState(!parentSlug && !editorial);
  const [error, setError] = useState<{ field: "title" | "slug"; text: string }>();
  const form = useRef<HTMLDivElement>(null);

  // The name leads; the address follows until somebody writes one of their own.
  const address =
    slug ??
    prefixOf(language) +
      (title === proposal.title[language] && title
        ? proposal.slug[language]
        : normalizeSlug(title.replaceAll("/", " ")));
  /** Every proposal once per language: ids stay the same while the dialog is open, so pictures are not built twice. */
  const pages = useMemo(
    () =>
      new Map(
        proposals.map(candidate => {
          const sections = proposalSections(candidate, content, language);
          const name = candidate.title[language] || t("Neue Seite");
          const page: PageContent = {
            id: `proposal-${language}-${candidate.id}`,
            slug: `${prefixOf(language)}proposal-${candidate.id}`,
            title: name,
            locale: language === "en" ? "en-GB" : "de-DE",
            seo: { title: "", description: "" },
            sections: withPageTitle(sections, name),
          };
          return [candidate.id, page];
        }),
      ),
    // The website does not change while the dialog is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [proposals, language],
  );
  const draft = pages.get(proposal.id)!;
  const shown = useMemo(() => ({ ...draft, sections: withPageTitle(draft.sections, title) }), [draft, title]);

  function choose(next: PageProposal & { taken: boolean }) {
    setChosen(next.id);
    setError(undefined);
    if (!ownTitle) setTitle(suggestion(next));
  }
  function create() {
    const path = normalizeSlug(address);
    const problem = !title.trim() ? "missing" : addressProblem(path, content);
    if (problem) {
      const field = !title.trim() ? "title" : "slug";
      setError({
        field,
        text: !title.trim()
          ? t("Wie soll die Seite heißen?")
          : problem === "taken"
            ? t("Unter dieser Adresse gibt es schon eine Seite.")
            : t("Bitte nur Buchstaben, Ziffern und Bindestriche."),
      });
      form.current?.querySelector<HTMLInputElement>(`[data-field="${field}"]`)?.focus();
      return;
    }
    const locale = localeForSlug(path);
    const page: PageContent = {
      id: newId(),
      title: title.trim(),
      slug: path,
      locale,
      seo: { title: "", description: "", noindex: false },
      sections: withPageTitle(structuredClone(draft.sections), title),
    };
    if (!menu) return onCreate(page);
    const entry = { label: page.title, href: "/" + path };
    const english = languageForSlug(path) === "en" && content.config.locales?.en;
    const config = english
      ? {
          ...content.config,
          locales: { ...content.config.locales, en: { ...english, navigation: [...english.navigation, entry] } },
        }
      : { ...content.config, navigation: [...content.config.navigation, entry] };
    onCreate(page, { ...content, config, pages: [...content.pages, page] });
  }
  return (
    <Modal
      wide
      help="new-page"
      title={t(parentSlug ? "Neue Unterseite" : "Neue Seite")}
      dirty={ownTitle}
      onClose={onClose}
      footer={
        <>
          <Button data-dialog-close variant="quiet">
            {t("Abbrechen")}
          </Button>
          <Button variant="primary" onClick={create}>
            {t("Seite anlegen")}
          </Button>
        </>
      }
    >
      <div className={styles.layout}>
        <div className={styles.proposals} role="radiogroup" aria-label={t("Womit soll die Seite beginnen?")}>
          {proposals.map(candidate => (
            <label key={candidate.id} className={styles.proposal}>
              <input
                type="radio"
                name="page-proposal"
                value={candidate.id}
                checked={candidate.id === proposal.id}
                onChange={() => choose(candidate)}
              />
              <span className={styles.picture}>
                <SiteMiniature content={content} page={pages.get(candidate.id)!} device="tablet" aspect="4 / 5" />
              </span>
              <span className={styles.name}>{t(candidate.name)}</span>
            </label>
          ))}
        </div>
        <div className={styles.stage}>
          <div className={styles.preview}>
            <div className={styles.screen}>
              <SiteMiniature
                key={draft.id}
                content={content}
                page={shown}
                aspect="fill"
                whole
                eager
                label={t("Vorschau von „{p1}“", { p1: t(proposal.name) })}
              />
            </div>
            <div className={styles.handset}>
              <SiteMiniature key={draft.id} content={content} page={shown} device="mobile" aspect="390 / 780" eager />
            </div>
          </div>
          <p className={styles.hint}>{t(proposal.hint)}</p>
        </div>
        <div className={styles.form} ref={form}>
          {bilingual && !parentSlug && (
            <Segmented
              label={t("Sprache der Seite")}
              value={language}
              options={[
                { value: "de", label: t("Deutsch") },
                { value: "en", label: t("Englisch") },
              ]}
              onChange={next => {
                setLanguage(next as SiteLanguage);
                setSlug(undefined);
                if (!ownTitle)
                  setTitle(
                    pageProposals(content, next as SiteLanguage).find(
                      candidate => candidate.id === chosen && !candidate.taken,
                    )?.title[next as SiteLanguage] ?? "",
                  );
              }}
            />
          )}
          <Field label={t("Name")} error={error?.field === "title" ? error.text : undefined}>
            <Input
              data-autofocus
              data-field="title"
              value={title}
              onFocus={event => event.currentTarget.select()}
              onChange={event => {
                setTitle(event.target.value);
                setOwnTitle(Boolean(event.target.value.trim()));
                setError(undefined);
              }}
              onKeyDown={event => event.key === "Enter" && !event.nativeEvent.isComposing && create()}
              placeholder={t("Zum Beispiel Aktuelles")}
            />
          </Field>
          <Field label={t("Adresse")} error={error?.field === "slug" ? error.text : undefined}>
            <span className={styles.address}>
              <span aria-hidden="true">/</span>
              <Input
                data-field="slug"
                aria-label={t("Adresse")}
                value={address}
                spellCheck={false}
                autoCapitalize="none"
                onChange={event => {
                  setSlug(event.target.value.replace(/^\/+/u, ""));
                  setError(undefined);
                }}
                onBlur={() => slug !== undefined && setSlug(normalizeSlug(slug) || undefined)}
              />
            </span>
          </Field>
          {editorial ? (
            <p className={styles.keeper}>{t("Ins Menü nimmt sie, wer die Website verwaltet.")}</p>
          ) : (
            <label className={styles.menu}>
              <input type="checkbox" checked={menu} onChange={event => setMenu(event.target.checked)} />
              <span>{t("Im Menü der Website zeigen")}</span>
            </label>
          )}
        </div>
      </div>
    </Modal>
  );
}
