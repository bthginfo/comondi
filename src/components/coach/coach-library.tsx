"use client";

import {
  ArrowLeft,
  CircleHelp,
  CopyPlus,
  Ellipsis,
  LoaderCircle,
  MessageSquareText,
  Pause,
  Play,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { AdminLanguageSwitch, useAdminLanguage } from "@/components/admin/admin-language";
import { prefersReducedMotion } from "@/components/admin/cms-motion";
import { CoachAssistantFab, type CoachAssistantHandle } from "@/components/coach-assistant/coach-assistant-fab";
import { COACH_CATEGORIES, makeCoachPlay, playDuration } from "@/lib/coach/model";
import type { CoachPlay, CoachRecord } from "@/lib/coach/model";
import { coachTemplates, localizeCoachPreset } from "@/lib/coach/presets";
import { coachSport, coachSports, sportName, type CoachSport } from "@/lib/coach/sports";
import { CoachGuide } from "./coach-guide";
import { CoachPicture, freeCorner } from "./coach-picture";
import { CoachRoot } from "./coach-root";
import {
  Action,
  CoachDialog,
  CoachMenu,
  IconButton,
  MenuItem,
  MenuLine,
  categoryLabels,
  coachError,
  coachRequest,
  coachText,
  pitchLabels,
} from "./coach-ui";
import type { CoachLocale } from "./coach-ui";
import styles from "./library.module.css";
import ui from "./ui.module.css";

type Category = CoachPlay["category"];

const phaseCount = (count: number, locale: CoachLocale) =>
  count + " " + (count === 1 ? coachText(locale, "Phase", "phase") : coachText(locale, "Phasen", "phases"));

function searchText(play: CoachPlay) {
  const { plan } = play;
  return [
    play.title,
    play.description,
    plan?.objective,
    plan?.players,
    plan?.area,
    plan?.equipment,
    plan?.progression,
    ...play.frames.flatMap(frame => [frame.title, frame.notes, ...frame.items.map(item => item.label)]),
  ].join(" ");
}

const dayNumber = (date: Date) =>
  Math.floor(Date.parse(date.toLocaleDateString("en-CA", { timeZone: "Europe/Berlin" }) + "T00:00:00Z") / 86_400_000);
/** “heute”, “gestern”, “vor 3 Tagen”, then the date. */
function changedAt(value: string, locale: CoachLocale) {
  const date = new Date(value);
  const days = dayNumber(new Date()) - dayNumber(date);
  const language = locale === "de" ? "de-DE" : "en-GB";
  if (days >= 0 && days < 7) return new Intl.RelativeTimeFormat(language, { numeric: "auto" }).format(-days, "day");
  return (
    coachText(locale, "am ", "on ") +
    date.toLocaleDateString(language, { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Berlin" })
  );
}
const meta = ({ play, updatedAt }: CoachRecord, locale: CoachLocale) =>
  phaseCount(play.frames.length, locale) +
  coachText(locale, ", geändert ", ", changed ") +
  changedAt(updatedAt, locale);

/** All plays as pictures of their field, on shelves. */
export function CoachLibrary({
  initial,
  assistantAvailable = false,
  club = false,
  sport = "rugby",
}: {
  initial: CoachRecord[];
  assistantAvailable?: boolean;
  club?: boolean;
  sport?: CoachSport;
}) {
  const { language } = useAdminLanguage();
  const t = (de: string, en: string) => coachText(language, de, en);
  const apiPath = club ? "/api/club/plays" : "/api/coach/plays";
  const recordPath = (id: string) => (club ? "/members/plays/" : "/admin/coach/") + encodeURIComponent(id);
  const [records, setRecords] = useState(initial);
  const [category, setCategory] = useState<Category | "all">("all");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [guide, setGuide] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [running, setRunning] = useState<string | null>(null);
  const assistant = useRef<CoachAssistantHandle>(null);

  const sorted = useMemo(
    () =>
      records
        .filter(({ play }) => coachSport(play) === sport)
        .map(record => {
          const play = localizeCoachPreset(record, language);
          return play === record.play ? record : { ...record, play };
        })
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [language, records, sport],
  );
  const { gone, remove, restore } = useRemoval(apiPath, setRecords, caught => setError(coachError(caught, language)));
  // Back from a play the browser may show this page the way it was left, without what has changed since.
  useEffect(() => {
    const show = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", show);
    return () => window.removeEventListener("pageshow", show);
  }, []);

  const wanted = query.trim().toLocaleLowerCase(language);
  const used = COACH_CATEGORIES.filter(entry => sorted.some(({ play }) => play.category === entry));
  const shown = category !== "all" && !used.includes(category) ? "all" : category;
  const latest = shown === "all" && !wanted ? sorted[0] : undefined;
  const found = sorted.filter(
    ({ play, id }) =>
      id !== latest?.id &&
      (shown === "all" || play.category === shown) &&
      (!wanted || searchText(play).toLocaleLowerCase(language).includes(wanted)),
  );
  const shelves = wanted
    ? [{ key: "found", title: t("Gefunden", "Found"), records: found }]
    : used
        .map(entry => ({
          key: entry as string,
          title: categoryLabels[entry][language],
          records: found.filter(({ play }) => play.category === entry),
        }))
        .filter(shelf => shelf.records.length);

  const create = async (play: CoachPlay, source: "library" | "assistant" = "library") => {
    if (busy) return false;
    setBusy(true);
    setError("");
    try {
      const { record } = await coachRequest<{ record: CoachRecord }>(apiPath, "POST", { play });
      window.location.assign(recordPath(record.id));
      return true;
    } catch (caught) {
      setBusy(false);
      if (source === "assistant") throw new Error(coachError(caught, language));
      setError(coachError(caught, language));
      return false;
    }
  };
  const menu = (record: CoachRecord) => (
    <CoachMenu
      icon={Ellipsis}
      label={t("Mehr zu ", "More about ") + record.play.title}
      title={record.play.title}
      className={styles.itemMenu}
    >
      <MenuItem
        icon={CopyPlus}
        disabled={busy}
        onSelect={() =>
          void create({
            ...record.play,
            title: record.play.title.slice(0, 92) + coachText(record.play.locale, " – Kopie", " – copy"),
          })
        }
      >
        {t("Duplizieren", "Duplicate")}
      </MenuItem>
      <MenuLine />
      <MenuItem icon={Trash2} danger onSelect={() => remove(record)}>
        {t("Löschen", "Delete")}
      </MenuItem>
    </CoachMenu>
  );
  const picture = {
    running,
    setRunning,
    language,
  };

  return (
    <CoachRoot className={styles.library} lang={language} data-ground="">
      <header className={styles.top}>
        <a className={ui.back} href={club ? "/members" : "/admin"}>
          <ArrowLeft size={18} strokeWidth={1.8} aria-hidden="true" />
          <span>{club ? t("Mitgliederbereich", "Members’ area") : "CMS"}</span>
        </a>
        <div className={ui.topbarActions}>
          <AdminLanguageSwitch compact className={ui.language} />
          <IconButton
            icon={CircleHelp}
            label={t("So geht’s", "How it works")}
            className={styles.topButton}
            onClick={() => setGuide(true)}
          />
        </div>
      </header>
      <div className={styles.heading}>
        <h1>Coach Studio</h1>
        <Action variant="live" icon={Plus} className={styles.create} onClick={() => setCreating(true)}>
          {t("Neue Taktik", "New play")}
        </Action>
      </div>

      <main className={styles.sheet}>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        {!sorted.length ? (
          <FirstPlay sport={sport} language={language} busy={busy} create={create} more={() => setCreating(true)} />
        ) : (
          <>
            {sorted.length > 5 && (
              <div className={styles.tools}>
                <label className={styles.search}>
                  <Search size={18} strokeWidth={1.7} aria-hidden="true" />
                  <input
                    type="search"
                    placeholder={t("Name, Spieler oder Notiz", "Name, player or note")}
                    value={query}
                    onChange={event => setQuery(event.target.value)}
                    aria-label={t("Taktiken durchsuchen", "Search plays")}
                  />
                  {query && (
                    <button type="button" aria-label={t("Suche leeren", "Clear search")} onClick={() => setQuery("")}>
                      <X size={16} strokeWidth={1.8} aria-hidden="true" />
                    </button>
                  )}
                </label>
                {used.length > 1 && (
                  <div className={styles.filters} role="group" aria-label={t("Regale", "Shelves")}>
                    {(["all", ...used] as const).map(entry => (
                      <button
                        type="button"
                        key={entry}
                        aria-pressed={shown === entry}
                        onClick={() => setCategory(entry)}
                      >
                        {entry === "all" ? t("Alle", "All") : categoryLabels[entry][language]}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {latest && (
              <article className={styles.latest}>
                <Living id={latest.id} play={latest.play} {...picture} href={recordPath(latest.id)} large />
                <div>
                  <h2 lang={latest.play.locale}>{latest.play.title}</h2>
                  {latest.play.description && <p lang={latest.play.locale}>{latest.play.description}</p>}
                  <p className={styles.meta}>{meta(latest, language)}</p>
                  <div className={styles.latestActions}>
                    <a className={ui.button + " " + ui.primary} href={recordPath(latest.id)}>
                      {t("Weiter zeichnen", "Keep drawing")}
                    </a>
                    {menu(latest)}
                  </div>
                </div>
              </article>
            )}
            {shelves.map(shelf => (
              <section key={shelf.key} className={styles.shelf} aria-labelledby={"shelf-" + shelf.key}>
                <h2 id={"shelf-" + shelf.key}>{shelf.title}</h2>
                <ul>
                  {shelf.records.map(record => (
                    <li key={record.id}>
                      <Living id={record.id} play={record.play} {...picture} href={recordPath(record.id)} />
                      <div className={styles.name}>
                        <a href={recordPath(record.id)} lang={record.play.locale}>
                          {record.play.title}
                        </a>
                        <p className={styles.meta}>{meta(record, language)}</p>
                      </div>
                      {menu(record)}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            {!shelves.length && (wanted || shown !== "all") && (
              <div className={styles.nothing}>
                <p>{t("Dazu gibt es noch keine Taktik.", "There is no play like that yet.")}</p>
                <Action
                  onClick={() => {
                    setQuery("");
                    setCategory("all");
                  }}
                >
                  {t("Alle zeigen", "Show all")}
                </Action>
              </div>
            )}
          </>
        )}
      </main>

      {gone && (
        <div className={styles.undo} role="status">
          <p>
            {t("Gelöscht: ", "Deleted: ")}
            <span lang={gone.play.locale}>{gone.play.title}</span>
          </p>
          <button type="button" onClick={restore}>
            {t("Rückgängig", "Undo")}
          </button>
        </div>
      )}
      {guide && <CoachGuide locale={language} sport={sport} close={() => setGuide(false)} />}
      {creating && (
        <CreatePlay
          sport={sport}
          language={language}
          busy={busy}
          error={error}
          close={() => {
            if (!busy) setCreating(false);
          }}
          create={create}
          ask={
            !club && assistantAvailable
              ? () => {
                  setCreating(false);
                  assistant.current?.open();
                }
              : undefined
          }
        />
      )}
      {!club && (
        <CoachAssistantFab
          ref={assistant}
          available={assistantAvailable}
          onApply={next => create(next, "assistant")}
          hidden
        />
      )}
    </CoachRoot>
  );
}

/**
 * Deleting takes effect at once and can be taken back for a few seconds; only then the server hears about it, or when
 * the page is left before that.
 */
function useRemoval(
  apiPath: string,
  setRecords: (change: (records: CoachRecord[]) => CoachRecord[]) => void,
  failed: (error: unknown) => void,
) {
  const [gone, setGone] = useState<CoachRecord | null>(null);
  const waiting = useRef<{ record: CoachRecord; timer: number } | null>(null);
  const report = useRef(failed);
  useEffect(() => {
    report.current = failed;
  });
  const send = useCallback(
    (leaving = false) => {
      const now = waiting.current;
      if (!now) return;
      waiting.current = null;
      window.clearTimeout(now.timer);
      setGone(null);
      const { id, revision } = now.record;
      const address = apiPath + "/" + encodeURIComponent(id);
      if (leaving) {
        void fetch(address, {
          method: "DELETE",
          keepalive: true,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ revision }),
        }).catch(() => {});
        return;
      }
      coachRequest(address, "DELETE", { revision }).catch(caught => {
        setRecords(records => [now.record, ...records]);
        report.current(caught);
      });
    },
    [apiPath, setRecords],
  );
  useEffect(() => {
    const leave = () => send(true);
    window.addEventListener("pagehide", leave);
    return () => window.removeEventListener("pagehide", leave);
  }, [send]);
  return {
    gone,
    remove(record: CoachRecord) {
      send();
      waiting.current = { record, timer: window.setTimeout(send, 7000) };
      setGone(record);
      setRecords(records => records.filter(entry => entry.id !== record.id));
    },
    restore() {
      const now = waiting.current;
      if (!now) return;
      waiting.current = null;
      window.clearTimeout(now.timer);
      setGone(null);
      setRecords(records => [now.record, ...records]);
    },
  };
}

const pictures = {
  small: { width: 400, height: 248, figure: 1.24 },
  large: { width: 760, height: 471, figure: 1.1 },
};
/** A play on its shelf: it runs while the mouse rests on it or after a tap on the small button. */
function Living({
  id,
  play,
  href,
  running,
  setRunning,
  language,
  large,
}: {
  id: string;
  play: CoachPlay;
  href: string;
  running: string | null;
  setRunning: (id: string | null) => void;
  language: CoachLocale;
  large?: boolean;
}) {
  const timer = useRef(0);
  const active = running === id;
  const moves = playDuration(play) > 0;
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const Icon = active ? Pause : Play;
  const picture = large ? pictures.large : pictures.small;
  const corner = useMemo(() => freeCorner(play, picture, picture.width * (large ? 0.1 : 0.15)), [large, picture, play]);
  return (
    <div
      className={styles.living}
      data-corner={corner}
      data-large={large || undefined}
      data-running={active || undefined}
      onPointerEnter={event => {
        if (event.pointerType !== "mouse" || !moves || prefersReducedMotion()) return;
        timer.current = window.setTimeout(() => setRunning(id), 160);
      }}
      onPointerLeave={event => {
        if (event.pointerType !== "mouse") return;
        window.clearTimeout(timer.current);
        if (active) setRunning(null);
      }}
    >
      <a href={href} tabIndex={-1} aria-hidden="true">
        <CoachPicture play={play} running={active} {...picture} names={large} eager={large} />
      </a>
      {moves && (
        <button
          type="button"
          aria-label={
            (active ? coachText(language, "Anhalten: ", "Stop: ") : coachText(language, "Abspielen: ", "Play: ")) +
            play.title
          }
          onClick={() => {
            window.clearTimeout(timer.current);
            setRunning(active ? null : id);
          }}
        >
          <Icon size={large ? 24 : 18} strokeWidth={1.6} fill="currentColor" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/** Shows a few plays one after the other, so an empty room is already alive. */
function useTurns(plays: CoachPlay[]) {
  const [turn, setTurn] = useState<number | null>(null);
  const [held, setHeld] = useState<number | null>(null);
  const active = held ?? turn;
  useEffect(() => {
    if (held !== null || prefersReducedMotion()) return;
    if (turn === null) {
      const start = window.setTimeout(() => setTurn(0), 700);
      return () => window.clearTimeout(start);
    }
    const timer = window.setTimeout(() => setTurn((turn + 1) % plays.length), playDuration(plays[turn]) * 1000 + 500);
    return () => window.clearTimeout(timer);
  }, [held, plays, turn]);
  return { active, hold: setHeld };
}

function StartTile({
  play,
  title,
  running,
  busy,
  small,
  onHold,
  onClick,
  children,
}: {
  play: CoachPlay;
  title: string;
  running?: boolean;
  busy: boolean;
  small?: boolean;
  onHold?: (over: boolean) => void;
  onClick: () => void;
  children?: ReactNode;
}) {
  return (
    <button
      type="button"
      className={styles.tile}
      data-small={small || undefined}
      disabled={busy}
      onClick={onClick}
      onPointerEnter={event => {
        if (event.pointerType === "mouse") onHold?.(true);
      }}
      onPointerLeave={event => {
        if (event.pointerType === "mouse") onHold?.(false);
      }}
      onFocus={event => {
        if (event.currentTarget.matches(":focus-visible")) onHold?.(true);
      }}
      onBlur={() => onHold?.(false)}
    >
      <CoachPicture play={play} running={running} width={small ? 220 : 400} height={small ? 137 : 248} eager />
      <strong lang={play.locale}>{title}</strong>
      {children}
    </button>
  );
}

function FirstPlay({
  sport,
  language,
  busy,
  create,
  more,
}: {
  sport: CoachSport;
  language: CoachLocale;
  busy: boolean;
  create: (play: CoachPlay) => Promise<boolean>;
  more: () => void;
}) {
  const t = (de: string, en: string) => coachText(language, de, en);
  const templates = useMemo(() => coachTemplates(language, sport).slice(0, 3), [language, sport]);
  const { active, hold } = useTurns(templates);
  return (
    <section className={styles.first} aria-labelledby="coach-first">
      <h2 id="coach-first">{t("Zeichne deine erste Idee.", "Draw your first idea.")}</h2>
      <p>
        {t(
          "Nimm eine dieser Vorlagen und schieb die Spieler, wie du sie brauchst. Oder fang mit einem leeren Feld an.",
          "Take one of these and move the players the way you need them. Or start with an empty field.",
        )}
      </p>
      <div className={styles.firstTiles}>
        {templates.map((play, index) => (
          <StartTile
            key={play.title}
            play={play}
            title={play.title}
            running={active === index}
            busy={busy}
            onHold={over => hold(over ? index : null)}
            onClick={() => void create(play)}
          >
            <span className={styles.meta}>{phaseCount(play.frames.length, language)}</span>
          </StartTile>
        ))}
      </div>
      <div className={styles.firstActions}>
        <Action
          variant="primary"
          disabled={busy}
          icon={busy ? LoaderCircle : undefined}
          onClick={() => void create(makeCoachPlay(language, sport))}
        >
          {t("Leeres Feld", "Empty field")}
        </Action>
        <Action onClick={more} disabled={busy}>
          {t("Alle Vorlagen für ", "All templates for ") + sportName(sport, language)}
        </Action>
      </div>
    </section>
  );
}

function CreatePlay({
  sport,
  language,
  busy,
  error,
  close,
  create,
  ask,
}: {
  sport: CoachSport;
  language: CoachLocale;
  busy: boolean;
  error: string;
  close: () => void;
  create: (play: CoachPlay) => Promise<boolean>;
  ask?: () => void;
}) {
  const t = (de: string, en: string) => coachText(language, de, en);
  const [active, setActive] = useState<number | null>(null);
  const templates = useMemo(() => coachTemplates(language, sport), [language, sport]);
  const fields = useMemo(
    () => coachSports[sport].pitches.map(pitch => ({ ...makeCoachPlay(language, sport), pitch })),
    [language, sport],
  );
  return (
    <CoachDialog
      locale={language}
      title={t("Womit fängst du an?", "Where do you start?")}
      close={close}
      className={styles.start}
    >
      <h3>{t("Mit einem leeren Feld", "With an empty field")}</h3>
      <div className={styles.fieldTiles}>
        {fields.map(play => (
          <StartTile
            key={play.pitch}
            play={play}
            title={pitchLabels[play.pitch][language]}
            small
            busy={busy}
            onClick={() => void create(play)}
          />
        ))}
      </div>
      <h3>{t("Mit einer Vorlage", "With a template")}</h3>
      <div className={styles.startTiles}>
        {templates.map((play, index) => (
          <StartTile
            key={play.title}
            play={play}
            title={play.title}
            running={active === index}
            busy={busy}
            onHold={over => setActive(over && !prefersReducedMotion() ? index : null)}
            onClick={() => void create(play)}
          >
            <span className={styles.meta}>
              {categoryLabels[play.category][language] + ", " + phaseCount(play.frames.length, language)}
            </span>
          </StartTile>
        ))}
      </div>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {ask && (
        <button type="button" className={styles.ask} onClick={ask} disabled={busy}>
          <MessageSquareText size={20} strokeWidth={1.7} aria-hidden="true" />
          <span>
            <strong>{t("Oder in Worten beschreiben", "Or describe it in words")}</strong>
            <span>
              {t("Der Assistent stellt auf und zeichnet die Phasen.", "The assistant sets up and draws the phases.")}
            </span>
          </span>
        </button>
      )}
    </CoachDialog>
  );
}
