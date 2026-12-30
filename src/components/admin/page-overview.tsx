"use client";

import styles from "./page-overview.module.css";
import {
  ViewTransition,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { Copy, EyeOff, FilePlus2, Languages, Search, SquareArrowOutUpRight } from "lucide-react";
import { pageChanges, publicationList } from "@/lib/content-changes";
import {
  groupPageOverview,
  hasPageChanges,
  isMultilingual,
  matchesPageFilter,
  pageMatchesQuery,
  pageOverviewEntries,
  searchTerms,
  type PageOverviewEntry,
  type PageOverviewFilter,
  type PageOverviewGroup,
} from "@/lib/page-overview";
import type { AdminLanguage, AdminTranslator } from "@/lib/admin-i18n/locale";
import type { CmsState, PageContent, WebsiteContent } from "@/lib/types";
import { useAdminLanguage } from "./admin-language";
import { Menu, MenuItem, MenuLine, StateLine, announce } from "./admin-kit";
import { Button, ArrowLeft, ArrowRight, IconButton, Plus, SearchField, Settings2, Trash2, newId } from "./admin-ui";
import { countWord, spokenTime } from "./area/words";
import { useMedia } from "./area/area";
import { pageTransitionName, prefersReducedMotion, transition } from "./cms-motion";
import { NewPageDialog } from "./new-page-dialog";
import { SearchTextsDialog } from "./search-texts-dialog";
import { SiteMiniature } from "./site-miniature";
import { reordered, useSortable } from "./sortable";

export type PageOverviewState = { query: string; filter: PageOverviewFilter };
type OpenPage = (pageId: string, panel?: "page") => void;

/** Address of the editor for one page, or for one section of it. Also opens in a new tab. */
export function pageEditorHref(pageId: string, sectionId?: string) {
  return (
    "/admin?view=editor&page=" +
    encodeURIComponent(pageId) +
    (sectionId ? "&section=" + encodeURIComponent(sectionId) : "")
  );
}

/** The pages of the website, shown as what they are: the homepage large, all others beside and below it. */
export function PageOverview({
  content,
  cmsState,
  dirty,
  busy,
  state,
  onStateChange,
  returnFocus,
  onOpen,
  onCreate,
  onDelete,
  onPublish,
  onChange,
  pending,
  tabs,
}: {
  content: WebsiteContent;
  cmsState: CmsState;
  dirty: boolean;
  busy: string | null;
  state: PageOverviewState;
  onStateChange: (state: PageOverviewState) => void;
  returnFocus?: { pageId: string; id: string };
  onOpen: OpenPage;
  onCreate: (page: PageContent) => void;
  onDelete: (page: PageContent) => void;
  /** Saving belongs to the frame since the control there says how much is unsaved. */
  onSave?: () => void;
  /** Only the owner publishes and changes settings of the website; without it this is the view of the editorial team. */
  onPublish?: () => void;
  /** Changes the draft in place: another order, search texts, a copy of a page. */
  onChange?: (content: WebsiteContent) => void;
  pending: boolean;
  /** The neighbouring views of the website (pages, design, menu), next to the title. */
  tabs?: ReactNode;
}) {
  const { t, language } = useAdminLanguage();
  const root = useRef<HTMLDivElement>(null);
  const [create, setCreate] = useState<{ parent?: PageContent } | null>(null);
  const [texts, setTexts] = useState(false);
  // On a phone the search field takes the place of the title once it is asked for.
  const [search, setSearch] = useState(Boolean(state.query));
  const phone = useMedia("(max-width: 640px)");
  const entries = useMemo(
    () => pageOverviewEntries({ content, saved: cmsState.draft, published: cmsState.published }),
    [content, cmsState.draft, cmsState.published],
  );
  const terms = searchTerms(state.query);
  const visible = entries.filter(entry => matchesPageFilter(entry, state.filter) && pageMatchesQuery(entry, terms));
  const { home, groups } = groupPageOverview(visible);
  const counts = {
    all: entries.length,
    changes: entries.filter(entry => matchesPageFilter(entry, "changes")).length,
    hidden: entries.filter(entry => matchesPageFilter(entry, "hidden")).length,
  };
  const multilingual = isMultilingual(content.pages);
  // Two languages: the homepage in the language of the CMS stands large, the other one is the first of the cards.
  const primaryHome = home.find(entry => entry.language === language) ?? home[0];
  const otherHome = home.find(entry => entry !== primaryHome);
  const searching = Boolean(terms.length) || state.filter !== "all";
  const waiting = dirty || pending;
  const changes = useMemo(
    () => (dirty || pending ? publicationList(cmsState.published, content).length : 0),
    [cmsState.published, content, dirty, pending],
  );
  const withoutText = entries.filter(entry => entry.seo.state === "issue" && !entry.hidden);

  // Back from the editor: the page that was open has the focus again, so nobody loses their place.
  const handledFocus = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!returnFocus || handledFocus.current === returnFocus.id) return;
    handledFocus.current = returnFocus.id;
    const target =
      root.current?.querySelector<HTMLElement>(`[data-page-id="${CSS.escape(returnFocus.pageId)}"] [data-page-link]`) ??
      root.current?.querySelector<HTMLElement>("h1");
    if (!target) return;
    target.focus({ preventScroll: true });
    target.closest("article")?.scrollIntoView({ block: "nearest" });
  }, [returnFocus]);

  const filters: { id: PageOverviewFilter; label: string }[] = [
    { id: "all", label: t("Alle") },
    { id: "changes", label: t("Mit Änderungen") },
    { id: "hidden", label: t("Noch nicht sichtbar") },
  ];
  const groupTitle = (group: PageOverviewGroup) =>
    group.parent
      ? group.parent.page.title
      : group.segment
        ? "/" + (group.language === "en" ? "en/" : "") + group.segment
        : group.language === "en"
          ? t("Englische Seiten")
          : t("Deutsche Seiten");
  const open: OpenPage = (pageId, panel) => transition("cms-open", () => onOpen(pageId, panel));
  const card: CardProps = {
    content,
    published: cmsState.published,
    publishedAt: cmsState.publishedAt,
    language,
    phone,
    t,
    multilingual,
    searching: Boolean(terms.length),
    onOpen: open,
    onSubpage: page => setCreate({ parent: page }),
    onCopy: onChange && (page => copyPage(page)),
    onRemove: onDelete,
  };
  function copyPage(page: PageContent) {
    const slugs = new Set(content.pages.map(candidate => candidate.slug));
    const base = page.slug || "startseite";
    let slug = base + "-kopie";
    for (let number = 2; slugs.has(slug); number++) slug = `${base}-kopie-${number}`;
    const copy: PageContent = {
      ...structuredClone(page),
      id: newId(),
      slug,
      title: t("{p1} (Kopie)", { p1: page.title }),
      translationKey: undefined,
      sections: structuredClone(page.sections).map(section => ({ ...section, id: newId() })),
    };
    const pages = [...content.pages];
    pages.splice(pages.indexOf(page) + 1, 0, copy);
    onChange?.({ ...content, pages });
    announce(t("„{p1}“ wurde angelegt.", { p1: copy.title }));
    requestAnimationFrame(() =>
      root.current?.querySelector<HTMLElement>(`[data-page-id="${CSS.escape(copy.id)}"] [data-page-link]`)?.focus(),
    );
  }
  /** The pages of one group take the places the group already has, so other groups keep theirs. */
  const movable = Boolean(onChange) && !searching;
  function movePage(ids: string[], id: string, to: number) {
    const order = reordered(ids, ids.indexOf(id), to);
    const inGroup = new Set(ids);
    const byId = new Map(content.pages.map(page => [page.id, page]));
    let next = 0;
    onChange?.({
      ...content,
      pages: content.pages.map(page => (inGroup.has(page.id) ? byId.get(order[next++])! : page)),
    });
  }

  // One group and no areas: everything stands on one wall, without a heading for "the rest".
  const single = groups.length === 1 && !groups[0].parent && !groups[0].segment;
  return (
    <div ref={root} className={"cms-page cms-page-overview " + styles.overview}>
      <header className={styles.heading} data-searching={search || undefined}>
        <h1 tabIndex={-1}>
          {t(entries.length === 1 ? "{p1} Seite" : "{p1} Seiten", { p1: countWord(entries.length, language) })}
        </h1>
        {tabs && <div className={styles.tabs}>{tabs}</div>}
        <div className={styles.tools} data-help="page-overview-tools">
          <div className={styles.search} onBlur={() => !state.query && setSearch(false)}>
            <SearchField
              value={state.query}
              onChange={query => onStateChange({ ...state, query })}
              label={t("Seiten nach Titel oder Adresse durchsuchen")}
              placeholder={t("Seite finden")}
            />
          </div>
          <IconButton
            className={styles.searchButton}
            label={t("Seite finden")}
            aria-expanded={search}
            onClick={event => {
              const tools = event.currentTarget.parentElement;
              // The keyboard of a phone opens only while the tap is being handled.
              flushSync(() => setSearch(true));
              tools?.querySelector("input")?.focus();
            }}
          >
            <Search size={21} strokeWidth={1.8} aria-hidden="true" />
          </IconButton>
          <Button variant="primary" className={styles.create} onClick={() => setCreate({})}>
            <Plus size={18} aria-hidden="true" />
            <span>{t("Neue Seite")}</span>
          </Button>
        </div>
        {/* What is waiting is said here; the button that brings it online stands once, in the frame. */}
        <p className={styles.sentence} role="status" data-help="page-overview-stamp">
          {waiting ? (
            <>
              {!cmsState.publishedAt
                ? t("Ihre Website ist noch nicht online.")
                : !changes
                  ? t("Der Entwurf ist noch nicht online.")
                  : t(
                      changes === 1
                        ? "Eine Änderung ist noch nicht online."
                        : "{p1} Änderungen sind noch nicht online.",
                      { p1: countWord(changes, language) },
                    )}{" "}
              <button
                type="button"
                className={styles.link}
                data-help="page-draft-bar"
                disabled={Boolean(busy)}
                onClick={() => (onPublish ? onPublish() : onStateChange({ ...state, filter: "changes" }))}
              >
                {t("Ansehen")}
              </button>
            </>
          ) : (
            t("Alles ist online, zuletzt veröffentlicht {p1}.", {
              p1: spokenTime(cmsState.publishedAt ?? cmsState.updatedAt, language),
            })
          )}
        </p>
        {(counts.changes > 0 || counts.hidden > 0 || state.filter !== "all") && (
          <div className={styles.filters} role="group" aria-label={t("Seiten filtern")} data-help="page-filters">
            {filters
              .filter(filter => filter.id === "all" || counts[filter.id] > 0 || state.filter === filter.id)
              .map(filter => (
                <button
                  key={filter.id}
                  type="button"
                  data-filter={filter.id}
                  aria-pressed={state.filter === filter.id}
                  onClick={() => onStateChange({ ...state, filter: filter.id })}
                >
                  <span>{filter.label}</span>
                  <span className={styles.count}>{counts[filter.id]}</span>
                </button>
              ))}
          </div>
        )}
      </header>
      <p className="cms-visually-hidden" role="status">
        {searching
          ? visible.length === 1
            ? t("1 Seite gefunden")
            : t("{p1} Seiten gefunden", { p1: visible.length })
          : ""}
      </p>
      {(primaryHome || single) && (
        <PageWall
          entries={[...(otherHome ? [otherHome] : []), ...(single ? groups[0].entries : [])]}
          card={card}
          movable={movable}
          onMove={movePage}
          fixed={otherHome ? [otherHome.page.id] : undefined}
        >
          {primaryHome && <HomeStage entry={primaryHome} {...card} />}
        </PageWall>
      )}
      {!single &&
        groups.map(group => {
          const id = "page-group-" + group.id.replace(/[^a-z0-9-]/gi, "-");
          return (
            <section key={group.id} className={styles.group} aria-labelledby={id}>
              <h2 id={id}>{groupTitle(group)}</h2>
              <PageWall
                entries={group.parent ? [group.parent, ...group.entries] : group.entries}
                card={card}
                movable={movable}
                onMove={movePage}
                fixed={group.parent ? [group.parent.page.id] : undefined}
              />
            </section>
          );
        })}
      {!visible.length && (
        <div className={styles.empty}>
          <p>
            <strong>{t("Keine passende Seite.")}</strong>{" "}
            {state.filter === "changes"
              ? t("Alle Seiten sind so online, wie sie hier stehen.")
              : state.filter === "hidden"
                ? t("Alle Seiten sind auf der Website sichtbar.")
                : t("Suchen Sie nach einem Wort aus dem Titel oder der Adresse.")}
          </p>
          <Button onClick={() => onStateChange({ query: "", filter: "all" })}>{t("Alle Seiten zeigen")}</Button>
        </div>
      )}
      {withoutText.length > 0 && !searching && (
        <p className={styles.closing}>
          {t(
            withoutText.length === 1
              ? "Eine Seite braucht noch einen Text für Google."
              : "{p1} Seiten brauchen noch einen Text für Google.",
            { p1: countWord(withoutText.length, language) },
          )}{" "}
          <button
            type="button"
            className={styles.link}
            onClick={() => (onChange ? setTexts(true) : open(withoutText[0].page.id, "page"))}
          >
            {t(withoutText.length === 1 ? "Ergänzen" : "Nacheinander ergänzen")}
          </button>
        </p>
      )}
      {create && (
        <NewPageDialog
          content={content}
          parentSlug={create.parent?.slug}
          editorial={!onPublish}
          onClose={() => setCreate(null)}
          onCreate={(page, next) => {
            setCreate(null);
            // The entry in the menu belongs to the same step as the page itself.
            if (next && onChange) {
              onChange(next);
              open(page.id);
            } else onCreate(page);
          }}
        />
      )}
      {texts && onChange && (
        <SearchTextsDialog
          content={content}
          pageIds={withoutText.map(entry => entry.page.id)}
          onChange={onChange}
          onClose={() => setTexts(false)}
        />
      )}
    </div>
  );
}

type CardProps = {
  content: WebsiteContent;
  published: WebsiteContent;
  publishedAt: string | null;
  language: AdminLanguage;
  phone: boolean;
  t: AdminTranslator;
  multilingual: boolean;
  searching: boolean;
  onOpen: OpenPage;
  onSubpage: (page: PageContent) => void;
  onCopy?: (page: PageContent) => void;
  onRemove: (page: PageContent) => void;
};

function PageWall({
  entries,
  card,
  movable,
  onMove,
  fixed,
  children,
}: {
  entries: PageOverviewEntry[];
  card: CardProps;
  movable: boolean;
  onMove: (ids: string[], id: string, index: number) => void;
  /** Pages that keep the first place: the other homepage, the main page of an area. */
  fixed?: string[];
  children?: ReactNode;
}) {
  const list = useRef<HTMLUListElement>(null);
  const ids = entries.map(entry => entry.page.id).filter(id => !fixed?.includes(id));
  useSortable(list, {
    ids,
    name: id => entries.find(entry => entry.page.id === id)?.page.title ?? "",
    onMove: (id, index) => onMove(ids, id, index),
    grid: true,
    disabled: !movable,
    t: card.t,
  });
  return (
    <ul ref={list} className={styles.wall} role="list">
      {children}
      {entries.map(entry => {
        const place = ids.indexOf(entry.page.id);
        return (
          <li key={entry.page.id} data-sort-id={place < 0 ? undefined : entry.page.id} data-page-id={entry.page.id}>
            <PageCard
              entry={entry}
              {...card}
              move={
                movable && place >= 0 && ids.length > 1
                  ? {
                      earlier: place > 0 ? () => onMove(ids, entry.page.id, place - 1) : undefined,
                      later: place < ids.length - 1 ? () => onMove(ids, entry.page.id, place + 1) : undefined,
                    }
                  : undefined
              }
            />
          </li>
        );
      })}
    </ul>
  );
}

/** Plain left click opens the editor in place; modified clicks keep the browser's own behaviour (new tab, window). */
function openInPlace(event: ReactMouseEvent<HTMLAnchorElement>, open: () => void) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
    return;
  event.preventDefault();
  open();
}

/** Rests the pointer (or the keyboard) on a card for a moment, and the page moves slowly past in it. */
function useStroll() {
  const [pan, setPan] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const stop = () => {
    clearTimeout(timer.current);
    setPan(false);
  };
  const start = () => {
    clearTimeout(timer.current);
    if (!prefersReducedMotion()) timer.current = setTimeout(() => setPan(true), 400);
  };
  return {
    pan,
    handlers: {
      onPointerEnter: (event: { pointerType: string }) => event.pointerType === "mouse" && start(),
      onPointerDown: stop,
      onPointerLeave: stop,
      onFocus: (event: { target: Element }) => event.target.matches("[data-page-link]:focus-visible") && start(),
      onBlur: stop,
    },
  };
}

function HomeStage({ entry, ...props }: CardProps & { entry: PageOverviewEntry }) {
  const { content, phone, onOpen } = props;
  const stroll = useStroll();
  return (
    <li className={styles.home} data-page-id={entry.page.id} data-page-overview-home {...stroll.handlers}>
      <article onContextMenu={openMenu}>
        <div className={styles.stage}>
          <ViewTransition name={pageTransitionName(entry.page.id)} share="cms-page" default="none">
            <div className={styles.picture}>
              <SiteMiniature
                content={content}
                pageId={entry.page.id}
                device={phone ? "mobile" : "desktop"}
                aspect={phone ? "1 / 1" : "16 / 10"}
                pan={stroll.pan}
                eager
              />
            </div>
          </ViewTransition>
          {!phone && (
            <div className={styles.handset}>
              <SiteMiniature
                content={content}
                pageId={entry.page.id}
                device="mobile"
                aspect="390 / 800"
                pan={stroll.pan}
                eager
              />
            </div>
          )}
        </div>
        <Caption entry={entry} {...props} onOpen={onOpen} home />
      </article>
    </li>
  );
}

function PageCard({
  entry,
  ...props
}: CardProps & { entry: PageOverviewEntry; move?: { earlier?: () => void; later?: () => void } }) {
  const { content, phone } = props;
  const stroll = useStroll();
  return (
    <article className={styles.card} onContextMenu={openMenu} {...stroll.handlers}>
      <ViewTransition name={pageTransitionName(entry.page.id)} share="cms-page" default="none">
        <div className={styles.picture}>
          <SiteMiniature
            content={content}
            pageId={entry.page.id}
            // A narrower window than the stage: the headline stays readable in a small card.
            device={phone ? "mobile" : "tablet"}
            aspect="fill"
            pan={stroll.pan}
          />
        </div>
      </ViewTransition>
      <Caption entry={entry} {...props} />
    </article>
  );
}

/** The menu of a card opens with a right click, Shift + F10 and the menu key as well. */
function openMenu(event: ReactMouseEvent<HTMLElement>) {
  const button = event.currentTarget.querySelector<HTMLButtonElement>('[aria-haspopup="menu"]');
  if (!button || (event.target as Element).closest('[role="menu"]')) return;
  event.preventDefault();
  button.focus({ preventScroll: true });
  button.click();
}

/** Two lines under a picture: what the page is called and how it stands. The link covers the whole card. */
function Caption({
  entry,
  home = false,
  ...props
}: CardProps & { entry: PageOverviewEntry; home?: boolean; move?: { earlier?: () => void; later?: () => void } }) {
  const { t, onOpen, language, publishedAt, published } = props;
  const stateId = useId();
  const page = entry.page;
  const changed = useMemo(
    () =>
      hasPageChanges(entry)
        ? pageChanges(
            published.pages.find(candidate => candidate.id === page.id),
            page,
          )
        : [],
    [entry, published, page],
  );
  const state = entry.hidden
    ? t("Ausgeblendet, der Shop ist offline")
    : entry.publication === "new"
      ? t("Neu, noch nicht online")
      : entry.publication === "changed"
        ? changed.length === 1
          ? t(changed[0].message, changed[0].values)
          : t("{p1} Änderungen", { p1: countWord(changed.length, language) })
        : home && publishedAt
          ? t("Live seit {p1}", { p1: spokenTime(publishedAt, language) })
          : t("Live");
  function onKeyDown(event: ReactKeyboardEvent<HTMLAnchorElement>) {
    if (event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey)) {
      event.preventDefault();
      event.currentTarget.closest("article")?.querySelector<HTMLButtonElement>('[aria-haspopup="menu"]')?.click();
    }
  }
  return (
    <div className={styles.caption}>
      <h2 className={styles.title}>
        <a
          href={pageEditorHref(page.id)}
          data-page-link
          draggable={false}
          aria-describedby={stateId}
          onClick={event => openInPlace(event, () => onOpen(page.id))}
          onKeyDown={onKeyDown}
        >
          {page.title}
        </a>
      </h2>
      <p className={styles.state} id={stateId}>
        {props.searching ? (
          <span className={styles.path}>{entry.path}</span>
        ) : entry.hidden ? (
          <>
            <EyeOff size={13} aria-hidden="true" />
            <span>{state}</span>
          </>
        ) : (
          <StateLine tone={entry.publication === "published" ? "online" : "waiting"}>{state}</StateLine>
        )}
      </p>
      <CardMenu entry={entry} {...props} />
    </div>
  );
}

function CardMenu({
  entry,
  t,
  onOpen,
  onSubpage,
  onCopy,
  onRemove,
  move,
}: CardProps & { entry: PageOverviewEntry; move?: { earlier?: () => void; later?: () => void } }) {
  const counterpart = entry.translation?.page;
  const page = entry.page;
  return (
    <div className={styles.menu}>
      <Menu label={t("Aktionen für „{p1}“", { p1: page.title })} align="end">
        {entry.publicPath ? (
          <MenuItem icon={SquareArrowOutUpRight} href={entry.publicPath} external>
            {t("Auf der Website ansehen")}
          </MenuItem>
        ) : (
          <MenuItem
            icon={SquareArrowOutUpRight}
            disabled
            hint={entry.hidden ? t("Zurzeit ausgeblendet") : t("Noch nicht veröffentlicht")}
          >
            {t("Auf der Website ansehen")}
          </MenuItem>
        )}
        <MenuItem icon={Settings2} hint={entry.path} onSelect={() => onOpen(page.id, "page")}>
          {t("Name, Adresse und Google")}
        </MenuItem>
        {counterpart && (
          <MenuItem icon={Languages} onSelect={() => onOpen(counterpart.id)}>
            {entry.translation?.language === "en"
              ? t("Englische Fassung bearbeiten")
              : t("Deutsche Fassung bearbeiten")}
          </MenuItem>
        )}
        <MenuLine />
        {move && (
          <>
            <MenuItem icon={ArrowLeft} disabled={!move.earlier} onSelect={move.earlier}>
              {t("Weiter nach vorn")}
            </MenuItem>
            <MenuItem icon={ArrowRight} disabled={!move.later} onSelect={move.later}>
              {t("Weiter nach hinten")}
            </MenuItem>
          </>
        )}
        {onCopy && (
          <MenuItem icon={Copy} onSelect={() => onCopy(page)}>
            {t("Verdoppeln")}
          </MenuItem>
        )}
        {!entry.home && (
          <MenuItem icon={FilePlus2} onSelect={() => onSubpage(page)}>
            {t("Unterseite anlegen")}
          </MenuItem>
        )}
        {page.slug !== "" && (
          <>
            <MenuLine />
            <MenuItem icon={Trash2} tone="danger" onSelect={() => onRemove(page)}>
              {t("Seite löschen")}
            </MenuItem>
          </>
        )}
      </Menu>
    </div>
  );
}
