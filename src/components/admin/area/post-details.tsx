"use client";

import { useEffect, useId, useRef } from "react";
import type { BlogConfig, BlogPost, MediaAsset, PageContent, WebsiteContent } from "@/lib/types";
import { previewHost } from "@/lib/preview-host";
import { descriptionSnippet, searchTitle, titleSnippet } from "@/lib/search-readiness.mjs";
import { shareImage } from "@/lib/share";
import { normalizeSlug } from "@/lib/slug";
import { useAdminLanguage } from "../admin-language";
import { Field, Input, Textarea, Toggle, formatDate } from "../admin-ui";
import type { MediaActions } from "../media-manager";
import { descriptionHint, titleHint } from "../section-inspector";
import { ShareFields } from "../share-fields";
import styles from "./post-details.module.css";

export type DetailField = "slug" | "author" | "date";

/** Everything about a post that is not written on the paper: address, name, date, and how it looks at Google and when shared. */
export function PostDetails({
  selected,
  page,
  content,
  blog,
  siteUrl,
  focus,
  slugError,
  online,
  onChange,
  media,
  onUpload,
}: {
  selected: BlogPost;
  /** The post as a page, with the texts search engines and shared links get. */
  page: PageContent;
  content: WebsiteContent;
  blog: BlogConfig;
  siteUrl?: string;
  /** Where the panel was asked for. */
  focus?: DetailField;
  slugError?: string;
  online: boolean;
  onChange: (post: BlogPost) => void;
  media: MediaAsset[];
  onUpload: MediaActions["onUpload"];
}) {
  const { language, t } = useAdminLanguage();
  const authors = useId();
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focus) root.current?.querySelector<HTMLElement>(`[data-detail="${focus}"] input`)?.focus();
  }, [focus]);
  const names = [
    ...new Set(
      [
        content.config.name,
        ...content.pages.flatMap(candidate =>
          candidate.sections
            .filter(section => ["team", "portrait-rail", "portrait-mosaic"].includes(section.type))
            .flatMap(section => (section.content.items || []).map(item => item.title)),
        ),
        ...(content.posts ?? []).map(post => post.author),
      ].filter(Boolean),
    ),
  ];
  const seo = (change: Partial<BlogPost["seo"]>) => onChange({ ...selected, seo: { ...selected.seo, ...change } });
  return (
    <div ref={root} className={styles.details}>
      <div data-detail="slug">
        <Field
          label={t("Adresse")}
          error={slugError}
          hint={
            online
              ? t("Wer die alte Adresse kennt, findet den Beitrag nach einer Änderung dort nicht mehr.")
              : t("Entsteht aus dem Titel. Sie können sie ändern, solange der Beitrag nicht online ist.")
          }
        >
          <span className={styles.address}>
            <span aria-hidden="true">/{blog.slug || "blog"}/</span>
            <Input
              value={selected.slug}
              placeholder={t("aus dem Titel")}
              spellCheck={false}
              autoCapitalize="none"
              onChange={event => onChange({ ...selected, slug: event.target.value })}
              onBlur={() => onChange({ ...selected, slug: normalizeSlug(selected.slug) })}
            />
          </span>
        </Field>
      </div>
      <div className={styles.pair}>
        <div data-detail="author">
          <Field label={t("Von")}>
            <Input
              list={authors}
              value={selected.author}
              onChange={event => onChange({ ...selected, author: event.target.value })}
            />
          </Field>
          <datalist id={authors}>
            {names.map(name => (
              <option value={name} key={name} />
            ))}
          </datalist>
        </div>
        <div data-detail="date">
          <Field label={t("Datum")} error={selected.date ? undefined : t("Bitte ein Datum wählen.")}>
            <Input
              type="date"
              value={selected.date}
              onChange={event => onChange({ ...selected, date: event.target.value })}
            />
          </Field>
        </div>
      </div>
      <p className={styles.note}>
        {t("Das Datum steht am Beitrag. Online geht er erst, wenn Sie ihn veröffentlichen.")}
      </p>

      <section className={styles.group}>
        <h3>{t("Bei Google")}</h3>
        <div className={styles.result}>
          <span>{`${previewHost(siteUrl)}/${blog.slug}/${selected.slug}`}</span>
          <strong>
            {selected.seo.title || selected.title
              ? titleSnippet(searchTitle(selected.seo.title, selected.title, content.config.name))
              : t("Beitragstitel")}
          </strong>
          <p>
            {selected.seo.description || selected.excerpt
              ? descriptionSnippet(selected.seo.description || selected.excerpt)
              : t("Hier steht Ihre Einleitung.")}
          </p>
        </div>
        <Field
          label={t("Titel für Google")}
          hint={titleHint(searchTitle(selected.seo.title, selected.title, content.config.name), selected.seo.title, t)}
        >
          <Input
            value={selected.seo.title}
            placeholder={selected.title}
            onChange={event => seo({ title: event.target.value })}
          />
        </Field>
        <Field
          label={t("Beschreibung für Google")}
          hint={
            selected.seo.description.trim() || !selected.excerpt.trim()
              ? descriptionHint(selected.seo.description, t)
              : `${t("Leer: Die Einleitung des Beitrags wird verwendet.")} ${descriptionHint(selected.excerpt, t)}`
          }
        >
          <Textarea
            rows={4}
            value={selected.seo.description}
            placeholder={selected.excerpt}
            onChange={event => seo({ description: event.target.value })}
          />
        </Field>
        <Toggle
          label={t("Nicht bei Google zeigen")}
          checked={Boolean(selected.seo.noindex)}
          onChange={noindex => seo({ noindex })}
        />
      </section>

      <section className={styles.group}>
        <ShareFields
          key={selected.id}
          share={selected.seo.share}
          onShareChange={share => seo({ share })}
          searchTitle={page.seo.title}
          searchDescription={page.seo.description}
          address={previewHost(siteUrl)}
          image={shareImage(page, content)}
          ownImage={selected.seo.image}
          fallbackLabel={selected.cover ? t("Titelbild des Beitrags") : t("Standard-Vorschaubild")}
          onImageChange={image => seo({ image })}
          media={media}
          onUpload={onUpload}
        />
      </section>
      <p className={styles.note}>
        {t("Zuletzt bearbeitet am {p1}", { p1: formatDate(selected.updatedAt, true, language) })}
      </p>
    </div>
  );
}
