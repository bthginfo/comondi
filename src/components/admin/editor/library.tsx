"use client";

import {
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { ArrowDown, ArrowLeft, ArrowUp, Monitor, Search, Smartphone, X } from "lucide-react";
import { sectionShortName } from "@/lib/section-kinds";
import { sectionLibraryForModules } from "@/lib/section-library";
import { languageForSlug } from "@/lib/site-languages";
import { paletteFor } from "@/lib/theme";
import type { PageContent, Section, WebsiteContent } from "@/lib/types";
import { Button } from "../admin-ui";
import { useAdminLanguage } from "../admin-language";
import {
  CommerceLibraryContext,
  CreatorLibraryContext,
  HospitalityLibraryContext,
  Scroll3dLibraryContext,
} from "../section-library-context";
import { useCloseRequest } from "../sheet-gesture";
import { SiteMiniature } from "../site-miniature";
import {
  findEntries,
  forPage,
  grouped,
  libraryEntries,
  missingEntries,
  ownEntries,
  relatedEntries,
  type LibraryEntry,
  type LibraryGroup,
} from "./library-model";
import styles from "./library.module.css";

/**
 * Every form of section as a picture of the real thing, in the colours, typefaces and photos of this website. The
 * chosen one is shown where it would stand, between its neighbours, on a computer and on a phone.
 */
type Picked = { entry: LibraryEntry; spot: string };
export type LibraryPlace = { page: PageContent; index: number; onIndex: (index: number) => void };

/** What a section is called in the list of the page. */
const nameOf = (section: Section, t: (text: string) => string) => {
  const short = sectionShortName(section);
  return short.own ? short.text : t(short.text);
};

const MISSING = "Fehlt auf dieser Seite noch";
const ON_PAGES = "Schon auf Ihren Seiten";
const RELATED = "Passt auch dazu";
/** The pictures of the wall show a narrower window: the same layout, and letters that can be read. */
const WALL_SCREEN = 1220;
/** Sections shown on either side of the new one. */
const NEIGHBOURS = 2;
const GAP = 16;
const CAPTION = 38;

const single = new WeakMap<Section, PageContent>();
/** One section as a page of its own; the same object as long as the section is the same. */
function pageOf(section: Section): PageContent {
  let page = single.get(section);
  if (!page) {
    page = {
      id: "library--" + section.id,
      title: section.name,
      slug: "abschnitt",
      seo: { title: "", description: "" },
      sections: [section],
    } as PageContent;
    single.set(section, page);
  }
  return page;
}

export function SectionLibrary({
  content,
  place,
  blog = false,
  phone = false,
  title,
  onInsert,
  onClose,
  onTrial,
}: {
  content: WebsiteContent;
  /** Where the section goes; without it (blocks of a post) the preview shows the section alone. */
  place?: LibraryPlace;
  blog?: boolean;
  phone?: boolean;
  title?: string;
  onInsert: (section: Section) => void;
  onClose: () => void;
  /** The section somebody looks at right now, for the outline. */
  onTrial?: (section: Section | undefined) => void;
}) {
  const { t } = useAdminLanguage();
  const creator = useContext(CreatorLibraryContext);
  const commerce = useContext(CommerceLibraryContext) || Boolean(content.config.modules?.commerce);
  const scroll3d = useContext(Scroll3dLibraryContext) || content.config.modules?.scroll3d?.enabled === true;
  const hospitality = useContext(HospitalityLibraryContext) ?? content.config.modules;
  // The pictures belong to the moment the library was opened; nothing in them changes while it is.
  const [forms] = useState(() =>
    libraryEntries(
      sectionLibraryForModules(creator, commerce && !blog, scroll3d, hospitality),
      content,
      place ? languageForSlug(place.page.slug) : "de",
      t,
    ),
  );
  const [own] = useState(() => ownEntries(content));
  const [missing] = useState(() => (place ? missingEntries(forms, content, place.page, place.index) : []));
  const [source, setSource] = useState<"forms" | "own">("forms");
  const [query, setQuery] = useState("");
  const [purpose, setPurpose] = useState("");
  // One form may hang on the wall twice, below its purpose and among the suggestions: only one of them is marked.
  const [picked, setPicked] = useState<Picked | undefined>(() => {
    const entry = missing[0] ?? forms[0];
    return phone || !entry ? undefined : { entry, spot: missing.length ? MISSING : entry.group };
  });
  const [pickedHit, setPickedHit] = useState<Picked>();
  const [detail, setDetail] = useState(false);
  const [device, setDevice] = useState<"desktop" | "mobile">("mobile");
  const root = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const wall = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  const found = useMemo(() => findEntries(source === "own" ? own : forms, query), [source, own, forms, query]);
  const groups = useMemo(() => grouped(found, source === "own"), [found, source]);
  const names = groups.map(group => group.name);
  const active = names.includes(purpose) ? purpose : "";
  const searching = Boolean(query.trim());
  const alsoFound = useMemo(
    () => (searching && source === "forms" && !blog ? findEntries(own, query).slice(0, 6) : []),
    [searching, source, blog, own, query],
  );
  const total = found.length + alsoFound.length;
  // The best match of a search is what Enter inserts, so it is the one that is shown. Without a match nothing is.
  const best = found[0] ? { entry: found[0], spot: "" } : alsoFound[0] && { entry: alsoFound[0], spot: ON_PAGES };
  const { entry: chosen, spot } = (searching ? (pickedHit ?? (phone ? undefined : best)) : picked) ?? {};
  const shown: LibraryGroup[] = searching
    ? [
        { name: "", entries: found },
        { name: ON_PAGES, entries: alsoFound },
        { name: RELATED, entries: source === "forms" ? relatedEntries(forms, found) : [] },
      ].filter(group => group.entries.length)
    : [
        ...(source === "forms" && !active && missing.length ? [{ name: MISSING, entries: missing }] : []),
        ...groups.filter(group => !active || group.name === active),
      ];

  useEffect(() => {
    onTrial?.(chosen?.section);
  }, [chosen, onTrial]);
  useEffect(() => () => onTrial?.(undefined), [onTrial]);
  useEffect(() => {
    if (!phone) field.current?.focus({ preventScroll: true });
    else root.current?.focus({ preventScroll: true });
  }, [phone]);
  useCloseRequest(phone && !detail, onClose);
  useCloseRequest(phone && detail, () => setDetail(false));
  useLayoutEffect(() => {
    const element = wall.current;
    if (!element) return;
    const measure = () => element.clientWidth && setWidth(element.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const toStart = () => wall.current?.parentElement?.scrollTo({ top: 0 });

  /* ---------- The wall: every picture keeps its proportions, the columns fill up evenly ---------- */
  const columns = !phone && width >= 940 ? 3 : 2;
  const wide = (width - GAP * (columns - 1)) / columns;
  function lay(entries: readonly LibraryEntry[]) {
    const heights = Array<number>(columns).fill(0);
    const places = entries.map(entry => {
      const column = heights.indexOf(Math.min(...heights));
      const picture = wide / (phone ? 0.82 : entry.ratio);
      const top = heights[column];
      heights[column] = top + picture + CAPTION + (phone ? 12 : 8);
      return { left: column * (wide + GAP), top, width: wide, "--picture": `${picture}px` } as CSSProperties;
    });
    return { places, height: Math.max(0, ...heights) };
  }

  /* ---------- Choosing ---------- */
  const inserting = useRef(false);
  function insert(entry = chosen) {
    if (!entry || inserting.current) return;
    inserting.current = true;
    onInsert(forPage(entry));
  }
  function choose(entry: LibraryEntry, at: string) {
    (searching ? setPickedHit : setPicked)({ entry, spot: at });
    if (phone) setDetail(true);
  }
  function search(words: string) {
    // What was chosen among the hits stays chosen when the field is empty again.
    if (!words.trim() && pickedHit) setPicked({ entry: pickedHit.entry, spot: pickedHit.entry.group });
    setPickedHit(undefined);
    setQuery(words);
    setPurpose("");
    toStart();
  }
  const cards = () => [...(wall.current?.querySelectorAll<HTMLElement>("button[data-section-type]") ?? [])];
  function onKeyDown(event: KeyboardEvent) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      if (phone && detail) setDetail(false);
      else if (query) {
        search("");
        field.current?.focus();
      } else onClose();
      return;
    }
    if (event.target === field.current) {
      if (event.key === "Enter" && !phone) {
        event.preventDefault();
        insert();
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        cards()[0]?.focus();
      }
      return;
    }
    const list = cards();
    const here = list.indexOf(event.target as HTMLElement);
    if (here < 0 || !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      list[here + (event.key === "ArrowRight" ? 1 : -1)]?.focus();
      return;
    }
    const from = list[here].getBoundingClientRect(),
      down = event.key === "ArrowDown";
    const [next] = list
      .map(card => ({ card, box: card.getBoundingClientRect() }))
      .filter(
        ({ box }) => Math.abs(box.left - from.left) < 8 && (down ? box.top > from.top + 4 : box.top < from.top - 4),
      )
      .sort((a, b) => (down ? a.box.top - b.box.top : b.box.top - a.box.top));
    if (next) next.card.focus();
    else if (!down) field.current?.focus();
  }

  const find = (
    <label className={styles.find}>
      <Search size={18} strokeWidth={1.8} aria-hidden="true" />
      <input
        ref={field}
        type="search"
        value={query}
        placeholder={t("Preise, Team, Karte …")}
        aria-label={t("Abschnitte nach ihrem Zweck suchen")}
        enterKeyHint="search"
        autoComplete="off"
        onChange={event => search(event.target.value)}
      />
      {query && (
        <button
          type="button"
          aria-label={t("Suche leeren")}
          onClick={() => {
            search("");
            field.current?.focus();
          }}
        >
          <X size={16} aria-hidden="true" />
        </button>
      )}
    </label>
  );
  const caption = (entry: LibraryEntry) => (entry.own ? entry.name : t(entry.name));
  const pageColour = paletteFor(content.config, content.config.designVariant ?? 1).background;
  return (
    <div
      ref={root}
      className={styles.library}
      data-phone={phone || undefined}
      data-detail={(phone && detail) || undefined}
      data-canvas-tools=""
      data-help="section-library"
      role="dialog"
      aria-labelledby="section-library-title"
      tabIndex={-1}
      style={{ "--library-page": pageColour } as CSSProperties}
      onKeyDown={onKeyDown}
    >
      <div className={styles.shelf} inert={phone && detail}>
        <header className={styles.head}>
          <div className={styles.title}>
            <h2 id="section-library-title">{title ?? t("Abschnitt einfügen")}</h2>
            {phone ? (
              <Button size="small" data-action="close" onClick={onClose}>
                {t("Abbrechen")}
              </Button>
            ) : (
              find
            )}
          </div>
          {phone && place && (
            <p className={styles.place}>
              <PlaceName place={place} />
              <PlaceSteps place={place} />
            </p>
          )}
          <div
            className={styles.purposes}
            role="group"
            aria-label={t("Wofür ist der Abschnitt gedacht?")}
            data-help="library-categories"
          >
            {own.length > 0 && !blog && (
              <button
                type="button"
                className={styles.own}
                aria-pressed={source === "own"}
                onClick={() => {
                  setSource(source === "own" ? "forms" : "own");
                  setPurpose("");
                  toStart();
                }}
              >
                {t("Von Ihren Seiten")}
              </button>
            )}
            {!searching &&
              names.map(name => (
                <button
                  type="button"
                  key={name}
                  aria-pressed={active === name}
                  onClick={() => {
                    setPurpose(active === name ? "" : name);
                    toStart();
                  }}
                >
                  {source === "own" ? name : t(name)}
                </button>
              ))}
          </div>
        </header>
        <div className={styles.scroll}>
          <div ref={wall} className={styles.wall}>
            <p className="cms-visually-hidden" role="status">
              {searching ? t(total === 1 ? "1 Abschnitt gefunden" : "{p1} Abschnitte gefunden", { p1: total }) : ""}
            </p>
            {width > 0 &&
              shown.map(group => {
                const plan = lay(group.entries);
                const label = group.own ? group.name : t(group.name);
                return (
                  <section key={group.name} aria-label={label || t("Gefundene Abschnitte")}>
                    {label && <h3>{label}</h3>}
                    <ul style={{ height: plan.height }}>
                      {group.entries.map((entry, at) => {
                        const current = !phone && chosen?.id === entry.id && spot === group.name;
                        return (
                          <li key={entry.id} style={plan.places[at]}>
                            <button
                              type="button"
                              className={styles.card}
                              data-section-type={entry.type}
                              aria-pressed={phone ? undefined : current}
                              onClick={() => choose(entry, group.name)}
                              onDoubleClick={() => !phone && insert(entry)}
                              onKeyDown={event => {
                                // The first Enter shows the section, the second one inserts it.
                                if (event.key === "Enter" && current) {
                                  event.preventDefault();
                                  insert(entry);
                                }
                              }}
                            >
                              <span className={styles.picture}>
                                <SiteMiniature
                                  content={content}
                                  page={pageOf(entry.section)}
                                  sections={[entry.section.id]}
                                  device={phone ? "mobile" : "desktop"}
                                  screenWidth={phone ? undefined : WALL_SCREEN}
                                  aspect="auto"
                                />
                              </span>
                              <span className={styles.caption}>{caption(entry)}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                );
              })}
            {searching && !total && (
              <div className={styles.none}>
                <p>{t("Zu „{p1}“ gibt es keinen Abschnitt.", { p1: query.trim() })}</p>
                <p>
                  {t("Oft gesucht:")}{" "}
                  {["Kontakt", "Team", "Bilder"].map(word => (
                    <button type="button" key={word} onClick={() => search(t(word))}>
                      {t(word)}
                    </button>
                  ))}
                </p>
              </div>
            )}
          </div>
        </div>
        {phone && <div className={styles.foot}>{find}</div>}
      </div>
      {(!phone || detail) && chosen && (
        <aside className={styles.preview} aria-label={t("„{p1}“ auf Ihrer Seite", { p1: caption(chosen) })}>
          {!phone && <InPlace content={content} entry={chosen} place={place} device="desktop" />}
          <div className={styles.lower}>
            <InPlace content={content} entry={chosen} place={place} device={phone ? device : "mobile"} />
            <div className={styles.about}>
              <div className={styles.words}>
                <h3>{caption(chosen)}</h3>
                <p>{t(chosen.use)}</p>
              </div>
              {phone && (
                <div className={styles.devices} role="group" aria-label={t("Gerät")}>
                  {(["mobile", "desktop"] as const).map(value => (
                    <button
                      type="button"
                      key={value}
                      aria-pressed={device === value}
                      aria-label={value === "mobile" ? t("Handy") : t("Computer")}
                      onClick={() => setDevice(value)}
                    >
                      {value === "mobile" ? (
                        <Smartphone size={19} strokeWidth={1.7} aria-hidden="true" />
                      ) : (
                        <Monitor size={19} strokeWidth={1.7} aria-hidden="true" />
                      )}
                    </button>
                  ))}
                </div>
              )}
              <div className={styles.act}>
                {phone && (
                  <Button aria-label={t("Zurück zur Auswahl")} onClick={() => setDetail(false)}>
                    <ArrowLeft size={19} aria-hidden="true" />
                  </Button>
                )}
                <Button variant="primary" size="large" data-action="insert" onClick={() => insert()}>
                  {t("Einfügen")}
                </Button>
              </div>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
}

/** "Nach „Kontakt“", in the words of the page. */
export function PlaceName({ place }: { place: LibraryPlace }) {
  const { t } = useAdminLanguage();
  const { page, index } = place;
  const before = page.sections[index - 1];
  return (
    <strong>
      {!page.sections.length
        ? t("Auf der leeren Seite")
        : !before
          ? t("Ganz oben")
          : t("Nach „{p1}“", { p1: nameOf(before, t) })}
    </strong>
  );
}

export function PlaceSteps({ place, className }: { place: LibraryPlace; className?: string }) {
  const { t } = useAdminLanguage();
  const { page, index, onIndex } = place;
  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={t("Eine Stelle nach oben")}
        title={t("Eine Stelle nach oben")}
        disabled={index <= 0}
        onClick={() => onIndex(index - 1)}
      >
        <ArrowUp size={18} strokeWidth={1.8} aria-hidden="true" />
      </button>
      <button
        type="button"
        className={className}
        aria-label={t("Eine Stelle nach unten")}
        title={t("Eine Stelle nach unten")}
        disabled={index >= page.sections.length}
        onClick={() => onIndex(index + 1)}
      >
        <ArrowDown size={18} strokeWidth={1.8} aria-hidden="true" />
      </button>
    </>
  );
}

/** The chosen section between the ones it would stand next to; the picture starts with it in the middle. */
function InPlace({
  content,
  entry,
  place,
  device,
}: {
  content: WebsiteContent;
  entry: LibraryEntry;
  place?: LibraryPlace;
  device: "desktop" | "mobile";
}) {
  const { t } = useAdminLanguage();
  const port = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const [area, setArea] = useState<{ top: number; height: number }>();
  const { section } = entry;
  const { page, ids } = useMemo(() => {
    if (!place) return { page: pageOf(section), ids: [section.id] };
    const visible = (list: Section[]) => list.filter(other => other.visible);
    const before = visible(place.page.sections.slice(0, place.index)),
      after = visible(place.page.sections.slice(place.index));
    const sections = [...before.slice(-NEIGHBOURS), section, ...after.slice(0, NEIGHBOURS)];
    return {
      page: { ...place.page, id: `${place.page.id}--library-${place.index}-${section.id}`, sections },
      ids: [
        ...(before.length < NEIGHBOURS ? ["header"] : []),
        ...sections.map(candidate => candidate.id),
        ...(after.length < NEIGHBOURS ? ["footer"] : []),
      ],
    };
  }, [place, section]);
  const centre = useCallback(() => {
    const frame = port.current;
    const found = frame?.querySelector<HTMLElement>(`[data-section-id="${CSS.escape(section.id)}"]`);
    if (!frame || !found) return;
    const box = found.getBoundingClientRect(),
      outer = frame.getBoundingClientRect();
    const top = box.top - outer.top + frame.scrollTop;
    const free = box.height < outer.height - 72 ? (outer.height - box.height) / 2 : 36;
    frame.scrollTop = Math.max(0, top - free);
    setArea(before =>
      before && Math.abs(before.top - top) < 0.5 && Math.abs(before.height - box.height) < 0.5
        ? before
        : { top, height: box.height },
    );
  }, [section.id]);
  useEffect(() => {
    const element = sheet.current;
    if (!element) return;
    const observer = new ResizeObserver(centre);
    observer.observe(element);
    if (port.current) observer.observe(port.current);
    return () => observer.disconnect();
  }, [centre]);
  return (
    <figure className={styles.shot} data-device={device}>
      <figcaption className="cms-visually-hidden">{device === "desktop" ? t("Computer") : t("Handy")}</figcaption>
      <div ref={port} className={styles.port}>
        <div ref={sheet} className={styles.sheet}>
          <SiteMiniature
            key={device}
            content={content}
            page={page}
            sections={ids}
            device={device}
            aspect="auto"
            eager
            onShown={() => requestAnimationFrame(centre)}
          />
          {area && place && (
            <>
              <i className={styles.veil} style={{ top: 0, height: Math.max(0, area.top) }} aria-hidden="true" />
              <i className={styles.veil} style={{ top: area.top + area.height, bottom: 0 }} aria-hidden="true" />
              <i className={styles.edge} style={{ top: area.top, height: area.height }} aria-hidden="true" />
            </>
          )}
        </div>
      </div>
    </figure>
  );
}
