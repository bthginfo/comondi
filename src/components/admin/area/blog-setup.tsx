"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, Smartphone, Monitor } from "lucide-react";
import { blogIndexPage } from "@/lib/blog";
import { normalizeSlug } from "@/lib/slug";
import type { BlogConfig, WebsiteContent } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { Button, Field, Input, Textarea, Toggle } from "../admin-ui";
import { Segmented, useConfirmed } from "../admin-kit";
import { SiteMiniature } from "../site-miniature";
import { Area, AreaHead } from "./area";
import styles from "./blog-setup.module.css";

const layoutNames: Record<BlogConfig["layout"], string> = {
  cards: "Große Bildkarten",
  editorial: "Magazin mit Leitbeitrag",
  list: "Kompakte Beitragsliste",
};

/** Address, looks and menu entry of the blog, with the overview of all posts beside it as it will stand on the website. */
export function BlogSetup({
  content,
  blog,
  busy,
  changed,
  onChange,
  onApply,
  onTemplates,
  onBack,
}: {
  content: WebsiteContent;
  blog: BlogConfig;
  busy: boolean;
  /** Whether these settings differ from the ones on the website. */
  changed: boolean;
  onChange: (blog: BlogConfig) => void;
  onApply: () => Promise<boolean>;
  onTemplates?: () => void;
  onBack: () => void;
}) {
  const { t } = useAdminLanguage();
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [applied, confirmApplied] = useConfirmed(2200);
  const own = Boolean(content.templates?.["blog-index"]);
  const page = useMemo(() => blogIndexPage(content, true), [content]);
  const missing = !blog.title.trim()
    ? "title"
    : !normalizeSlug(blog.slug)
      ? "slug"
      : blog.showInNavigation && !blog.navLabel.trim()
        ? "label"
        : null;
  return (
    <Area className={styles.setup}>
      <button type="button" className={styles.back} onClick={onBack}>
        <ArrowLeft size={17} strokeWidth={1.8} aria-hidden="true" />
        {t("Beiträge")}
      </button>
      <AreaHead title={blog.enabled ? t("Der Blog ist an") : t("Der Blog ist aus")}>
        <p>
          {blog.enabled
            ? t("Veröffentlichte Beiträge stehen unter /{p1}.", { p1: blog.slug || "blog" })
            : t("Beiträge können Sie trotzdem schreiben. Auf der Website erscheinen sie, sobald der Blog an ist.")}
        </p>
      </AreaHead>
      <div className={styles.halves}>
        <div className={styles.form} inert={busy}>
          <Toggle
            label={t("Blog auf der Website zeigen")}
            checked={blog.enabled}
            onChange={enabled => onChange({ ...blog, enabled })}
          />
          <Field
            label={own ? t("Titel der Übersicht für Google") : t("Überschrift")}
            error={missing === "title" ? t("Bitte eine Überschrift eintragen.") : undefined}
          >
            <Input value={blog.title} onChange={event => onChange({ ...blog, title: event.target.value })} />
          </Field>
          <Field label={own ? t("Beschreibung für Google") : t("Einleitung")}>
            <Textarea
              value={blog.description}
              rows={3}
              onChange={event => onChange({ ...blog, description: event.target.value })}
            />
          </Field>
          <Field
            label={t("Adresse")}
            hint={t("Ein Beitrag steht dann zum Beispiel unter /{p1}/neue-werkstatt.", {
              p1: normalizeSlug(blog.slug) || "blog",
            })}
            error={missing === "slug" ? t("Bitte eine Adresse eintragen.") : undefined}
          >
            <Input
              value={blog.slug}
              placeholder="blog"
              spellCheck={false}
              autoCapitalize="none"
              onChange={event => onChange({ ...blog, slug: event.target.value })}
              onBlur={() => onChange({ ...blog, slug: normalizeSlug(blog.slug) })}
            />
          </Field>
          <Toggle
            label={t("Im Menü der Website zeigen")}
            checked={blog.showInNavigation}
            onChange={showInNavigation => onChange({ ...blog, showInNavigation })}
          />
          {blog.showInNavigation && (
            <Field
              label={t("Name im Menü")}
              error={missing === "label" ? t("Bitte einen Namen eintragen.") : undefined}
            >
              <Input value={blog.navLabel} onChange={event => onChange({ ...blog, navLabel: event.target.value })} />
            </Field>
          )}
          <fieldset className={styles.looks}>
            <legend>{t("Aussehen")}</legend>
            {own && onTemplates ? (
              <div>
                <p>{t("Die Übersicht ist im Seiteneditor gestaltet.")}</p>
                <Button onClick={onTemplates}>{t("Dort weitergestalten")}</Button>
              </div>
            ) : (
              <div className={styles.layouts}>
                {(["editorial", "cards", "list"] as const).map(layout => (
                  <LayoutChoice
                    key={layout}
                    content={content}
                    blog={{ ...blog, layout }}
                    name={t(layoutNames[layout])}
                    checked={blog.layout === layout}
                    onSelect={() => onChange({ ...blog, layout })}
                  />
                ))}
              </div>
            )}
          </fieldset>
          <div className={styles.apply}>
            <Button
              variant="live"
              busy={busy}
              done={applied}
              doneLabel={t("Übernommen")}
              disabled={Boolean(missing) || (!changed && !applied && !busy)}
              onClick={() => void onApply().then(ok => ok && confirmApplied())}
            >
              {t("Auf der Website übernehmen")}
            </Button>
            <p>{t("Übernimmt nur diese Einstellungen. Ihre anderen Änderungen bleiben im Entwurf.")}</p>
          </div>
        </div>
        <div className={styles.preview}>
          <div className={styles.screen} data-device={device}>
            <SiteMiniature
              content={content}
              page={page}
              device={device}
              aspect="fill"
              eager
              label={t("Übersicht der Beiträge auf der Website")}
            />
          </div>
          <Segmented
            label={t("Gerät")}
            value={device}
            options={[
              { value: "desktop", label: t("Computer"), icon: Monitor },
              { value: "mobile", label: t("Handy"), icon: Smartphone },
            ]}
            onChange={setDevice}
          />
        </div>
      </div>
    </Area>
  );
}

/** One of the three arrangements, drawn with the own posts. */
function LayoutChoice({
  content,
  blog,
  name,
  checked,
  onSelect,
}: {
  content: WebsiteContent;
  blog: BlogConfig;
  name: string;
  checked: boolean;
  onSelect: () => void;
}) {
  const layout = blog.layout;
  const page = useMemo(
    () =>
      blogIndexPage(
        { ...content, config: { ...content.config, blog: { ...content.config.blog!, ...{ layout } } } },
        true,
      ),
    [content, layout],
  );
  const feed = page.sections.map(section => section.id);
  return (
    <button type="button" role="radio" aria-checked={checked} onClick={onSelect}>
      <span className={styles.layout}>
        <SiteMiniature
          content={content}
          page={{ ...page, id: `blog-index-${layout}` }}
          sections={feed}
          aspect="4 / 3"
        />
      </span>
      <span>{name}</span>
    </button>
  );
}
