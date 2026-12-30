"use client";

import { useMemo, useState, ViewTransition, type CSSProperties } from "react";
import { Copy, ExternalLink, LayoutTemplate, PenLine, Plus, Settings2, Trash2, Undo2 } from "lucide-react";
import { postOpening, postWords, readingMinutes } from "@/lib/post-writing";
import { responsiveSrcSet } from "@/lib/responsive-image";
import type { BlogPost, Section, SiteConfig } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { Button } from "../admin-ui";
import { StateLine, announce } from "../admin-kit";
import { Area, AreaEmpty, AreaHead, MoreMenu, SearchButton, SearchLine, areaStyles, type MenuEntry } from "./area";
import { siteFace } from "./post-face";
import { PostOutlines } from "./post-outlines";
import paper from "./post-paper.module.css";
import styles from "./post-overview.module.css";
import { coverTransitionName, differs } from "./post-state";
import { countWord, daysAgo, localeOf } from "./words";

/** What the first page shows before "Mehr zeigen": the lead story and four rows of three. */
const FIRST = 13;

function postDay(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" }).format(
    new Date(value + "T12:00:00"),
  );
}

/**
 * All posts as a small magazine: what is being written lies in front as sheets of paper, below it stands what is on
 * the website, the newest one large.
 */
export function PostOverview({
  posts,
  published,
  config,
  visible,
  addressOf,
  onOpen,
  onNew,
  onSettings,
  onTemplates,
  onShowBlog,
  onUnpublish,
  onDelete,
}: {
  posts: BlogPost[];
  /** The versions on the website, by the id of the post. */
  published: ReadonlyMap<string, BlogPost>;
  config: SiteConfig;
  /** Whether visitors see the blog at all. While it is switched off, nothing here is "online". */
  visible: boolean;
  addressOf: (post: BlogPost) => string;
  onOpen: (id: string) => void;
  onNew: (sections?: Section[]) => void;
  onSettings?: () => void;
  onTemplates?: () => void;
  onShowBlog?: () => void;
  onUnpublish?: (post: BlogPost) => void;
  onDelete?: (post: BlogPost) => void;
}) {
  const { language, t } = useAdminLanguage();
  const [search, setSearch] = useState("");
  const [searching, setSearching] = useState(false);
  const [all, setAll] = useState(false);
  const locale = localeOf(language);
  const face = useMemo(() => siteFace(config), [config]);
  const wanted = search.trim().toLocaleLowerCase("de");
  const matching = posts.filter(
    post =>
      !wanted ||
      `${post.title} ${post.excerpt} ${post.author} ${postOpening(post)}`.toLocaleLowerCase("de").includes(wanted),
  );
  const drafts = matching
    .filter(post => post.status !== "published")
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const online = matching
    .filter(post => post.status === "published")
    .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt));
  const onlineCount = posts.filter(post => post.status === "published").length;
  const newest = online[0];
  const shown = all || wanted ? online : online.slice(0, FIRST);

  const menuFor = (post: BlogPost) => {
    const isOnline = post.status === "published";
    const entries: (MenuEntry | false | undefined)[] = [
      { label: t("Bearbeiten"), icon: PenLine, onSelect: () => onOpen(post.id) },
      isOnline &&
        visible && {
          label: t("Auf der Website ansehen"),
          icon: ExternalLink,
          href: addressOf(post),
          external: true,
        },
      isOnline && {
        label: t("Adresse kopieren"),
        icon: Copy,
        onSelect: () => {
          void navigator.clipboard?.writeText(addressOf(post));
          announce(t("Adresse kopiert"));
        },
      },
      isOnline &&
        onUnpublish && {
          label: t("Von der Website nehmen"),
          icon: Undo2,
          separated: true,
          onSelect: () => onUnpublish(post),
        },
      onDelete && {
        label: t("Beitrag löschen …"),
        icon: Trash2,
        danger: true,
        separated: !isOnline,
        onSelect: () => onDelete(post),
      },
    ];
    return (
      <span className={styles.menu}>
        <MoreMenu label={t("Aktionen für „{p1}“", { p1: post.title || t("Ohne Titel") })} items={entries} />
      </span>
    );
  };
  const edited = (value: string) => {
    const days = daysAgo(value);
    return days <= 0
      ? t("Heute bearbeitet")
      : days === 1
        ? t("Gestern bearbeitet")
        : days < 14
          ? t("Vor {p1} Tagen bearbeitet", { p1: days })
          : t("Bearbeitet am {p1}", {
              p1: new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" }).format(new Date(value)),
            });
  };
  const changedMark = (post: BlogPost) => {
    const before = published.get(post.id);
    return before && differs(post, before) ? (
      <StateLine tone="waiting" className={styles.changed}>
        {t("Änderungen noch nicht online")}
      </StateLine>
    ) : null;
  };

  const title = !onlineCount
    ? t("Noch nichts online")
    : onlineCount === 1
      ? t(visible ? "Ein Beitrag online" : "Ein Beitrag fertig")
      : t(visible ? "{n} Beiträge online" : "{n} Beiträge fertig", { n: countWord(onlineCount, language, false) });
  const searchField = {
    value: search,
    onChange: setSearch,
    label: t("Beiträge durchsuchen"),
    placeholder: t("Titel, Text oder Name"),
    open: searching,
    onOpen: setSearching,
  };

  if (!posts.length)
    return (
      <Area className={styles.overview} style={face}>
        <AreaEmpty
          level="h1"
          className={`${areaStyles.whole} ${styles.begin}`}
          title={t("Was fragen Ihre Kunden am häufigsten?")}
          action={
            <Button variant="primary" size="large" data-help="blog-create" onClick={() => onNew()}>
              {t("Leeres Blatt nehmen")}
            </Button>
          }
          figure={<PostOutlines onPick={onNew} />}
        >
          <p>
            {t(
              "Ein Beitrag, der eine echte Frage beantwortet, wird gefunden und gelesen. Beginnen Sie mit einer Gliederung oder schreiben Sie einfach los. Online geht er erst, wenn Sie ihn veröffentlichen.",
            )}
          </p>
          {onSettings && (
            <p data-help="blog-settings">
              <button type="button" className={styles.link} onClick={onSettings}>
                {t("Adresse und Aussehen des Blogs festlegen")}
              </button>
            </p>
          )}
        </AreaEmpty>
      </Area>
    );

  return (
    <Area className={styles.overview} style={face}>
      <AreaHead
        inline
        title={title}
        actions={
          <>
            {posts.length > 4 && !searching && <SearchButton search={searchField} />}
            <MoreMenu
              label={t("Blog einrichten")}
              help="blog-settings"
              items={[
                onSettings && { label: t("Blog-Einstellungen"), icon: Settings2, onSelect: onSettings },
                onTemplates && {
                  label: t("Aussehen der Beitragsseiten"),
                  icon: LayoutTemplate,
                  onSelect: onTemplates,
                },
              ]}
            />
            <Button variant="primary" className={styles.write} data-help="blog-create" onClick={() => onNew()}>
              <Plus size={18} strokeWidth={2} aria-hidden="true" />
              <span>{t("Beitrag schreiben")}</span>
            </Button>
          </>
        }
      >
        <p data-help="blog-status">
          {!visible ? (
            <>
              {t("Der Blog ist auf der Website ausgeblendet.")}{" "}
              {onShowBlog && (
                <button type="button" onClick={onShowBlog}>
                  {t("Einschalten")}
                </button>
              )}
            </>
          ) : newest && !wanted ? (
            <>
              {t("Der neueste ist vom {p1}.", { p1: newest.date ? postDay(newest.date, locale) : "–" })}{" "}
              <a href={addressOf(newest).replace(/\/[^/]*$/, "")} target="_blank" rel="noreferrer">
                {t("Übersicht ansehen")}
              </a>
            </>
          ) : (
            t("Was Sie schreiben, bleibt ein Entwurf, bis Sie es veröffentlichen.")
          )}
        </p>
      </AreaHead>
      {searching && (
        <div className={styles.search}>
          <SearchLine search={searchField} />
        </div>
      )}
      {wanted && !matching.length && (
        <AreaEmpty title={t("Dazu gibt es keinen Beitrag")}>
          <p>{t("Gesucht wird in Titel, Text und Namen.")}</p>
        </AreaEmpty>
      )}

      {drafts.length > 0 && (
        <section className={styles.drafts} aria-labelledby="posts-in-work">
          <h2 id="posts-in-work">{t("In Arbeit")}</h2>
          <ul className={styles.desk}>
            {drafts.map((post, index) => {
              const words = postWords(post);
              const missing = !post.title.trim() ? t("Titel fehlt") : !words ? t("Noch ohne Text") : null;
              return (
                <li key={post.id} className={styles.draft} data-post={post.id} data-open={index === 0 || undefined}>
                  <button
                    type="button"
                    className={`${paper.paper} ${styles.sheet}`}
                    aria-label={t("„{p1}“ weiterschreiben", { p1: post.title || t("Ohne Titel") })}
                    onClick={() => onOpen(post.id)}
                  >
                    {post.cover && (
                      <ViewTransition name={coverTransitionName(post.id)} share="cms-cover" default="none">
                        <img
                          src={post.cover.src}
                          srcSet={responsiveSrcSet(post.cover.src)}
                          sizes={index ? "200px" : "320px"}
                          alt=""
                          loading={index > 5 ? "lazy" : "eager"}
                          decoding="async"
                          style={{ objectPosition: post.cover.position }}
                        />
                      </ViewTransition>
                    )}
                    <span className={styles.words}>
                      <strong className={paper.heading}>{post.title || t("Ohne Titel")}</strong>
                      <span>{postOpening(post)}</span>
                    </span>
                  </button>
                  <p>
                    <span>{edited(post.updatedAt)}</span>
                    {missing && <span>{missing}</span>}
                  </p>
                  {menuFor(post)}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {online.length > 0 && (
        <section className={styles.online} aria-labelledby="posts-online">
          {drafts.length > 0 && <h2 id="posts-online">{visible ? t("Auf der Website") : t("Fertig")}</h2>}
          <ul className={styles.magazine} data-lead={!wanted || undefined}>
            {shown.map((post, index) => {
              const lead = index === 0 && !wanted;
              return (
                <li key={post.id} className={styles.story} data-post={post.id} data-lead={lead || undefined}>
                  <button
                    type="button"
                    className={styles.cover}
                    data-plain={!post.cover || undefined}
                    tabIndex={-1}
                    aria-hidden="true"
                    onClick={() => onOpen(post.id)}
                  >
                    {post.cover ? (
                      <ViewTransition name={coverTransitionName(post.id)} share="cms-cover" default="none">
                        <img
                          src={post.cover.src}
                          srcSet={responsiveSrcSet(post.cover.src)}
                          sizes={lead ? "(max-width: 640px) 100vw, 660px" : "(max-width: 640px) 110px, 380px"}
                          alt=""
                          loading={index > 4 ? "lazy" : "eager"}
                          fetchPriority={lead ? "high" : undefined}
                          decoding="async"
                          style={{ objectPosition: post.cover.position } as CSSProperties}
                        />
                      </ViewTransition>
                    ) : (
                      <span className={`${paper.paper} ${paper.heading}`}>
                        <span>{post.excerpt || postOpening(post, 160)}</span>
                      </span>
                    )}
                  </button>
                  <div className={styles.about}>
                    <h3 className={paper.heading}>
                      <button type="button" onClick={() => onOpen(post.id)}>
                        {post.title || t("Ohne Titel")}
                      </button>
                    </h3>
                    {lead && post.excerpt && <p className={styles.excerpt}>{post.excerpt}</p>}
                    <p className={styles.meta}>
                      <span>{post.date ? postDay(post.date, locale) : t("Datum fehlt")}</span>
                      {lead && post.author && <span>{post.author}</span>}
                      {lead && <span>{t("{p1} Min. Lesezeit", { p1: readingMinutes(postWords(post)) })}</span>}
                    </p>
                    {changedMark(post)}
                  </div>
                  {menuFor(post)}
                </li>
              );
            })}
          </ul>
          {shown.length < online.length && (
            <Button onClick={() => setAll(true)}>
              {t("{p1} ältere Beiträge zeigen", { p1: online.length - shown.length })}
            </Button>
          )}
        </section>
      )}
    </Area>
  );
}
