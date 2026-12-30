"use client";

// The calendar of the post planner: a band of seven days with the posts themselves as pictures. A post moves to another
// day by dragging it or with "Verschieben auf …". On a phone one day is open at a time, the week stays above it.

import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  CalendarClock,
  CalendarX2,
  Check,
  ChevronLeft,
  ChevronRight,
  Filter,
  Image as ImageIcon,
  Play,
  Plus,
  SquarePen,
} from "lucide-react";
import { Menu, MenuItem, MenuLabel, MenuLine } from "@/components/admin/admin-kit";
import { Button, Field, IconButton, Input, Modal } from "@/components/admin/admin-ui";
import { AreaTools, Segments } from "@/components/admin/area/area";
import { localeOf } from "@/components/admin/area/words";
import { useAdminLanguage } from "@/components/admin/admin-language";
import { useMedia } from "@/components/admin/studio/workroom";
import {
  effectiveDelivery,
  effectivePlatform,
  type PublicationPlatform,
  type PublicationRecord,
} from "@/lib/social/publishing/model";
import { platformGuide } from "@/lib/social/publishing/platforms";
import {
  calendarDays,
  calendarToday,
  coverMedia,
  moveCalendar,
  plannerCounts,
  plannerMatches,
  PLANNER_SCOPES,
  presentation,
  publicationDay,
  undatedPlannerGroups,
  type PlannerScope,
  type PlannerView,
} from "@/lib/social/publishing/planner-view";
import { localWallTime } from "@/lib/social/publishing/time";
import { PlannerCover } from "./planner-cover";
import { useDayDrag } from "./planner-drag";
import { movable, stateWords } from "./planner-words";
import styles from "./planner.module.css";

const ZONES = ["Europe/Berlin", "Europe/London", "America/New_York", "America/Los_Angeles", "UTC"];
const VIEW_KEY = "cms:planner:view";

export function PlannerBoard({
  entries,
  brand = "all",
  brands,
  onBrandChange,
  onPlatformChange,
  onOpen,
  onCreate,
  onMove,
  onComplete,
  marked,
  disabled = false,
}: {
  entries: PublicationRecord[];
  brand?: string;
  brands: { key: string; label: string }[];
  onBrandChange: (key: string) => void;
  onPlatformChange: (key: PublicationPlatform | "all") => void;
  onOpen: (id: string) => void;
  onCreate: (day?: string) => void;
  /** Another day (and hour), or no date at all. */
  onMove: (item: PublicationRecord, day: string | null, time: string, zone: string) => void;
  onComplete: (item: PublicationRecord) => void;
  /** The post that has just moved. */
  marked?: string | null;
  disabled?: boolean;
}) {
  const { t, language } = useAdminLanguage();
  const locale = localeOf(language);
  const phone = useMedia("(max-width: 759px)");
  const [view, setViewState] = useState<PlannerView>("week");
  const [scope, setScope] = useState<PlannerScope>("all");
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [zone, setZone] = useState("Europe/Berlin");
  const today = calendarToday(zone);
  const [anchor, setAnchor] = useState(today);
  const [day, setDay] = useState(today);
  const [channel, setChannel] = useState<PublicationPlatform | "all">("all");
  const [failed, setFailed] = useState<string[]>([]);
  const [moving, setMoving] = useState<PublicationRecord | null>(null);
  useEffect(() => {
    try {
      const stored = localStorage.getItem(VIEW_KEY);
      if (stored === "week" || stored === "month" || stored === "list") setViewState(stored);
    } catch {
      /* storage blocked */
    }
  }, []);
  function setView(value: PlannerView) {
    setViewState(value);
    try {
      localStorage.setItem(VIEW_KEY, value);
    } catch {
      /* storage blocked */
    }
  }
  const { drag, onPointerDown, justMoved } = useDayDrag((id, target) => {
    const item = entries.find(entry => entry.id === id);
    if (item && publicationDay(item, zone) !== target) onMove(item, target, "", zone);
  });

  const chosen = useMemo(
    () =>
      entries.filter(
        item =>
          (brand === "all" || item.source.brandKey === brand) &&
          (channel === "all" || effectivePlatform(item) === channel),
      ),
    [entries, brand, channel],
  );
  const counts = useMemo(() => plannerCounts(chosen), [chosen]);
  const filtered = useMemo(
    () =>
      chosen
        .filter(item => plannerMatches(item, query, scope))
        .sort((a, b) => (a.scheduledAt || "9999").localeCompare(b.scheduledAt || "9999")),
    [chosen, query, scope],
  );
  const channels = useMemo(() => [...new Set(entries.map(effectivePlatform))], [entries]);
  const { active: undated, closed } = undatedPlannerGroups(filtered);
  const days = calendarDays(anchor, view);
  const isFiltered = Boolean(query || scope !== "all" || brand !== "all" || channel !== "all");
  const on = (key: string) => filtered.filter(item => publicationDay(item, zone) === key);
  const date = (key: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { timeZone: "UTC", ...options }).format(new Date(`${key}T12:00:00Z`));
  const longDay = (key: string) => date(key, { weekday: "long", day: "numeric", month: "long" });
  const hour = (item: PublicationRecord) => (item.scheduledAt ? localWallTime(item.scheduledAt, zone).slice(11) : "");
  const period =
    view === "month"
      ? date(anchor, { month: "long", year: "numeric" })
      : view === "week"
        ? new Intl.DateTimeFormat(locale, { timeZone: "UTC", day: "numeric", month: "long" }).formatRange(
            new Date(`${days[0]}T12:00:00Z`),
            new Date(`${days[6]}T12:00:00Z`),
          )
        : t("Alle Beiträge");
  function step(direction: 1 | -1) {
    const next = moveCalendar(anchor, direction, view);
    setAnchor(next);
    const span = calendarDays(next, view);
    setDay(span.includes(today) ? today : view === "month" ? next : span[0]);
  }
  function reset() {
    setQuery("");
    setScope("all");
    setChannel("all");
    onPlatformChange("all");
    onBrandChange("all");
  }

  function picture(item: PublicationRecord): ReactNode {
    const cover = coverMedia(item);
    if (item.kind === "text")
      return <span className={styles.words}>{(item.caption || item.source.title).slice(0, 180)}</span>;
    if (cover?.kind === "image" && !failed.includes(cover.id))
      return (
        <img
          src={`/api/admin/social/planner/media/${cover.id}`}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setFailed(list => [...list, cover.id])}
        />
      );
    return (
      <>
        <span className={styles.blank}>
          {item.kind === "reel" ? (
            <Play size={24} strokeWidth={1.5} aria-hidden="true" />
          ) : (
            <ImageIcon size={24} strokeWidth={1.5} aria-hidden="true" />
          )}
        </span>
        {!cover && <PlannerCover item={item} />}
      </>
    );
  }
  function post(item: PublicationRecord, look: "tile" | "row" | "dot" = "tile") {
    const state = presentation(item);
    const words = t(stateWords(item));
    const free = movable(item) && !disabled;
    const time = hour(item);
    const name = [
      item.source.title,
      item.scheduledAt ? `${longDay(publicationDay(item, zone)!)}, ${time}` : t("ohne Termin"),
      platformGuide(effectivePlatform(item)).label,
      words,
    ].join(", ");
    return (
      <article
        key={item.id}
        className={styles.post}
        data-look={look}
        data-tone={state.tone}
        data-post={item.id}
        data-moving={drag?.id === item.id || undefined}
        data-marked={marked === item.id || undefined}
        onPointerDown={event => {
          if (free && !(event.target as HTMLElement).closest("[data-post-menu]")) onPointerDown(event, item.id);
        }}
      >
        <button
          type="button"
          className={styles.open}
          aria-label={name}
          disabled={disabled}
          onClick={() => {
            if (!justMoved()) onOpen(item.id);
          }}
        >
          <span className={styles.picture} data-kind={item.kind}>
            {picture(item)}
            {item.carousel && <span className={styles.badge}>{item.source.slides}</span>}
            {item.kind === "reel" && (
              <span className={styles.badge}>
                <Play size={11} strokeWidth={2.5} aria-hidden="true" />
              </span>
            )}
          </span>
          <span className={styles.facts}>
            {look !== "dot" && time && <time dateTime={item.scheduledAt!}>{time}</time>}
            {look === "dot" ? <time dateTime={item.scheduledAt!}>{time}</time> : <strong>{item.source.title}</strong>}
            {look !== "dot" && (
              <>
                <span>{platformGuide(effectivePlatform(item)).label}</span>
                <span className={styles.state}>{words}</span>
              </>
            )}
          </span>
        </button>
        {look !== "dot" && (
          <span data-post-menu="" className={styles.more}>
            <Menu label={t("Aktionen für {name}", { name: item.source.title })} align="end">
              <MenuItem icon={SquarePen} onSelect={() => onOpen(item.id)}>
                {t("Öffnen")}
              </MenuItem>
              {movable(item) && (
                <MenuItem icon={CalendarClock} disabled={disabled} onSelect={() => setMoving(item)}>
                  {item.scheduledAt ? t("Verschieben auf …") : t("Termin festlegen …")}
                </MenuItem>
              )}
              {movable(item) && item.scheduledAt && (
                <MenuItem icon={CalendarX2} disabled={disabled} onSelect={() => onMove(item, null, "", zone)}>
                  {t("Termin entfernen")}
                </MenuItem>
              )}
              {effectiveDelivery(item) === "manual" && item.status !== "manual_completed" && (
                <>
                  <MenuLine />
                  <MenuItem icon={Check} disabled={disabled} onSelect={() => onComplete(item)}>
                    {t("Ich habe ihn veröffentlicht")}
                  </MenuItem>
                </>
              )}
            </Menu>
          </span>
        )}
      </article>
    );
  }
  const add = (key: string, words = false) => (
    <button
      type="button"
      className={words ? styles.addWide : styles.add}
      aria-label={t("Beitrag für {day} planen", { day: longDay(key) })}
      disabled={disabled}
      onClick={() => onCreate(key)}
    >
      <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
      {words && <span>{t("Beitrag planen")}</span>}
    </button>
  );
  const filters = (
    <Menu
      label={t("Auswählen, was zu sehen ist")}
      align="end"
      className="cms-button cms-button--quiet"
      trigger={
        <>
          <Filter size={17} strokeWidth={1.75} aria-hidden="true" />
          <span className={styles.filterWord}>{t("Filter")}</span>
          {(channel !== "all" || brand !== "all") && <i className={styles.filterDot} />}
        </>
      }
    >
      <MenuLabel>{t("Kanal")}</MenuLabel>
      {(["all", ...channels] as const).map(id => (
        <MenuItem
          key={id}
          checked={channel === id}
          keepOpen
          onSelect={() => {
            setChannel(id);
            onPlatformChange(id);
          }}
        >
          {id === "all" ? t("Alle Kanäle") : platformGuide(id).label}
        </MenuItem>
      ))}
      {brands.length > 1 && (
        <>
          <MenuLabel>{t("Marke")}</MenuLabel>
          {[{ key: "all", label: t("Alle Marken") }, ...brands].map(item => (
            <MenuItem key={item.key} checked={brand === item.key} keepOpen onSelect={() => onBrandChange(item.key)}>
              {item.label}
            </MenuItem>
          ))}
        </>
      )}
      <MenuLabel>{t("Uhrzeiten in")}</MenuLabel>
      {ZONES.map(value => (
        <MenuItem key={value} checked={zone === value} keepOpen onSelect={() => setZone(value)}>
          {value === "UTC" ? "UTC" : value.split("/")[1].replace("_", " ")}
        </MenuItem>
      ))}
      {isFiltered && (
        <>
          <MenuLine />
          <MenuItem onSelect={reset}>{t("Filter zurücksetzen")}</MenuItem>
        </>
      )}
    </Menu>
  );
  const agenda = (key: string) => {
    const items = on(key);
    return (
      <section className={styles.agenda} data-day={key}>
        <h3>{key === today ? t("Heute, {day}", { day: longDay(key) }) : longDay(key)}</h3>
        {items.map(item => post(item, "row"))}
        {!items.length && <p>{key < today ? t("An diesem Tag war nichts geplant.") : t("Noch nichts geplant.")}</p>}
        {key >= today && add(key, true)}
      </section>
    );
  };
  // The list groups the posts by day.
  const listed = [...new Set(filtered.filter(item => item.scheduledAt).map(item => publicationDay(item, zone)!))];

  return (
    <div className={styles.board} aria-label={t("Beitragskalender")} role="region">
      <div className={styles.head}>
        <h2>{period}</h2>
        {view !== "list" && (
          <span className={styles.steps}>
            <IconButton
              label={view === "month" ? t("Vorheriger Monat") : t("Vorherige Woche")}
              onClick={() => step(-1)}
            >
              <ChevronLeft size={19} strokeWidth={1.75} />
            </IconButton>
            <IconButton label={view === "month" ? t("Nächster Monat") : t("Nächste Woche")} onClick={() => step(1)}>
              <ChevronRight size={19} strokeWidth={1.75} />
            </IconButton>
            <Button
              variant="quiet"
              disabled={days.includes(today) && day === today}
              onClick={() => {
                setAnchor(today);
                setDay(today);
              }}
            >
              {t("Heute")}
            </Button>
          </span>
        )}
        <Segments
          label={t("Kalenderansicht")}
          value={view}
          options={[
            { value: "week", label: t("Woche") },
            { value: "month", label: t("Monat") },
            { value: "list", label: t("Liste") },
          ]}
          onChange={setView}
        />
      </div>
      {entries.length > 0 && (
        <AreaTools
          search={{
            value: query,
            onChange: setQuery,
            label: t("Beiträge durchsuchen"),
            placeholder: t("Titel oder Text"),
            open: searching,
            onOpen: setSearching,
          }}
          end={filters}
        >
          <Segments
            label={t("Beiträge nach Stand")}
            value={scope}
            options={PLANNER_SCOPES.filter(
              item => item.key === "all" || item.key === scope || counts[item.key] > 0,
            ).map(item => ({ value: item.key, label: t(item.label), count: counts[item.key] }))}
            onChange={setScope}
          />
        </AreaTools>
      )}
      {isFiltered && !filtered.length && (
        <div className={styles.none} role="status">
          <p>{t("Zu dieser Auswahl gibt es keinen Beitrag.")}</p>
          <Button onClick={reset}>{t("Filter zurücksetzen")}</Button>
        </div>
      )}

      {view === "list" ? (
        <div className={styles.list}>
          {listed.map(key => (
            <section key={key} className={styles.agenda}>
              <h3>{key === today ? t("Heute, {day}", { day: longDay(key) }) : longDay(key)}</h3>
              {on(key).map(item => post(item, "row"))}
            </section>
          ))}
          {!listed.length && !isFiltered && (
            <div className={styles.none}>
              <p>{t("Noch steht kein Beitrag im Kalender.")}</p>
            </div>
          )}
        </div>
      ) : phone ? (
        <>
          <div className={styles.strip} data-view={view} role="group" aria-label={t("Tag wählen")}>
            {days.map(key => {
              const items = on(key);
              return (
                <button
                  key={key}
                  type="button"
                  data-day={key}
                  data-over={drag?.over === key || undefined}
                  data-outside={(view === "month" && key.slice(0, 7) !== anchor.slice(0, 7)) || undefined}
                  aria-current={key === today ? "date" : undefined}
                  aria-pressed={key === day}
                  aria-label={
                    items.length
                      ? t("{day}, {count} Beiträge", { day: longDay(key), count: items.length })
                      : longDay(key)
                  }
                  onClick={() => setDay(key)}
                >
                  <span>{date(key, { weekday: "short" }).replace(".", "")}</span>
                  <b>{Number(key.slice(-2))}</b>
                  <i>
                    {items.slice(0, 3).map(item => (
                      <em key={item.id} data-tone={presentation(item).tone} />
                    ))}
                  </i>
                </button>
              );
            })}
          </div>
          {agenda(day)}
        </>
      ) : (
        <div className={styles.week} data-view={view}>
          {days.map(key => {
            const items = on(key);
            const shown = view === "month" ? items.slice(0, 2) : items;
            return (
              <section
                key={key}
                className={styles.day}
                data-day={key}
                data-today={key === today || undefined}
                data-past={key < today || undefined}
                data-outside={(view === "month" && key.slice(0, 7) !== anchor.slice(0, 7)) || undefined}
                data-over={drag?.over === key || undefined}
                aria-label={longDay(key)}
              >
                <header>
                  <time dateTime={key}>
                    <span>{date(key, { weekday: view === "month" ? "short" : "long" })}</span>
                    <b>{Number(key.slice(-2))}</b>
                  </time>
                  {view === "month" && add(key)}
                </header>
                <div className={styles.posts}>
                  {shown.map(item => post(item, view === "month" ? "dot" : "tile"))}
                  {items.length > shown.length && (
                    <button
                      type="button"
                      className={styles.rest}
                      onClick={() => {
                        setAnchor(key);
                        setDay(key);
                        setView("week");
                      }}
                    >
                      {t("{count} weitere", { count: items.length - shown.length })}
                    </button>
                  )}
                  {view === "week" && add(key, !items.length && key === today)}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {undated.length > 0 && (
        <section className={styles.shelf}>
          <h3>{t("Ohne Termin")}</h3>
          <p>
            {phone
              ? t("Ideen, die noch auf ihren Tag warten.")
              : t("Ideen, die noch auf ihren Tag warten. Ziehen Sie eine auf den Kalender.")}
          </p>
          <div>{undated.map(item => post(item, phone ? "row" : "tile"))}</div>
        </section>
      )}
      {closed.length > 0 && (
        <details className="cms-details" open={scope === "done" || Boolean(query.trim())}>
          <summary>{t("Erledigt oder gestoppt, ohne Termin ({count})", { count: closed.length })}</summary>
          <div className={styles.list}>{closed.map(item => post(item, "row"))}</div>
        </details>
      )}
      {moving && (
        <MovePost
          item={moving}
          zone={zone}
          today={today}
          label={longDay}
          onClose={() => setMoving(null)}
          onMove={(target, time) => {
            const item = moving;
            setMoving(null);
            onMove(item, target, time, zone);
          }}
        />
      )}
    </div>
  );
}

/** The way without dragging: the next seven days as buttons, any other day and hour below. */
function MovePost({
  item,
  zone,
  today,
  label,
  onMove,
  onClose,
}: {
  item: PublicationRecord;
  zone: string;
  today: string;
  label: (day: string) => string;
  onMove: (day: string, time: string) => void;
  onClose: () => void;
}) {
  const { t } = useAdminLanguage();
  const from = item.scheduledAt ? localWallTime(item.scheduledAt, zone) : null;
  const [day, setDay] = useState(from?.slice(0, 10) ?? today);
  const [time, setTime] = useState(from?.slice(11) ?? "10:00");
  const next = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(`${today}T12:00:00Z`);
    date.setUTCDate(date.getUTCDate() + index);
    return date.toISOString().slice(0, 10);
  });
  return (
    <Modal
      title={from ? t("Verschieben auf …") : t("Termin festlegen")}
      description={item.source.title}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>{t("Abbrechen")}</Button>
          <Button
            variant="primary"
            disabled={!day || !time || (from ?? "") === `${day}T${time}`}
            onClick={() => onMove(day, time)}
          >
            {from ? t("Verschieben") : t("Termin festlegen")}
          </Button>
        </>
      }
    >
      <div className={styles.move}>
        <div className={styles.moveDays} role="radiogroup" aria-label={t("Tag")}>
          {next.map((key, index) => (
            <button key={key} type="button" role="radio" aria-checked={key === day} onClick={() => setDay(key)}>
              <strong>
                {index === 0 ? t("Heute") : index === 1 ? t("Morgen") : label(key).split(",")[0].split(" ")[0]}
              </strong>
              <span>{Number(key.slice(-2))}.</span>
            </button>
          ))}
        </div>
        <div className={styles.moveFields}>
          <Field label={t("Tag")}>
            <Input type="date" value={day} onChange={event => setDay(event.target.value)} />
          </Field>
          <Field label={t("Uhrzeit")}>
            <Input type="time" value={time} onChange={event => setTime(event.target.value)} />
          </Field>
        </div>
      </div>
    </Modal>
  );
}
