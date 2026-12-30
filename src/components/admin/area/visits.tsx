"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ChartSpline,
  Download,
  ExternalLink,
  Eye,
  ListFilter,
  Monitor,
  Settings2,
  Smartphone,
  Table2,
  Tablet,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import type { AnalyticsFilters, AnalyticsPublic } from "@/lib/analytics/model";
import type { AnalyticsBreakdown, AnalyticsReport } from "@/lib/analytics/report";
import type { Metrics } from "@/lib/newsletter/model";
import { useAdminLanguage } from "../admin-language";
import { Button, api, errorMessage } from "../admin-ui";
import { Area, AreaEmpty, AreaHead, MoreMenu, Segments, UndoHint, areaStyles, useMedia, useUndo } from "./area";
import { PageThumb, placeForPath } from "./page-thumb";
import { useSiteContent } from "./site-context";
import { VisitCurve, type CurveEvent } from "./visit-curve";
import { VisitFilter } from "./visit-filter";
import { VisitLive } from "./visit-live";
import { VisitSetup } from "./visit-setup";
import {
  busiestDay,
  daysBetween,
  lastDays,
  periodName,
  reportCsv,
  sourceName,
  spokenDay,
  spokenSeconds,
  spokenShare,
  visitsHeading,
} from "./visit-words";
import { localeOf } from "./words";
import styles from "./visits.module.css";

export type VisitSettings = AnalyticsPublic & { revision: number; changedAt: string };
export type VisitAnswer = {
  settings: VisitSettings;
  report: AnalyticsReport;
  newsletter?: { active: boolean; totals: Metrics; confirmed: number };
};
type Narrowing = "path" | "source" | "device" | "country" | "campaign";
type Measure = "visits" | "views";

const ranges = [7, 30, 90] as const;
const start = (): AnalyticsFilters => ({
  ...lastDays(30),
  compare: true,
  device: "",
  path: "",
  source: "",
  campaign: "",
  country: "",
});
/** Shown at once when the area is opened again, until the new numbers are there. */
let kept: VisitAnswer | undefined;

function ask(filters: AnalyticsFilters, signal: AbortSignal) {
  const query = new URLSearchParams(Object.entries(filters).map(([key, value]) => [key, String(value)]));
  return api<VisitAnswer>("/api/admin/analytics?" + query, { signal, cache: "no-store" });
}

const deviceNames: Record<string, { label: string; icon: LucideIcon }> = {
  mobile: { label: "Handy", icon: Smartphone },
  desktop: { label: "Computer", icon: Monitor },
  tablet: { label: "Tablet", icon: Tablet },
};

/** "Besuche": how many people came, what they read, where they came from and what became of it. */
export function Visits() {
  const { t, language } = useAdminLanguage();
  const site = useSiteContent();
  const [filters, setFilters] = useState(start);
  const [answer, setAnswer] = useState<VisitAnswer | undefined>(kept);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [now, setNow] = useState(false);
  /** Who is there right now, in a sentence: the heading of that view. */
  const [present, setPresent] = useState("");
  /** What was read today, below that heading. */
  const [today, setToday] = useState<AnalyticsReport>();
  const [measure, setMeasure] = useState<Measure>("visits");
  const [table, setTable] = useState(false);
  const [open, setOpen] = useState<"setup" | "filter" | null>(null);
  const undo = useUndo();
  const phone = useMedia("(max-width: 640px)");
  const request = useRef<AbortController | null>(null);

  const load = useCallback(async (wanted: AnalyticsFilters) => {
    request.current?.abort();
    const controller = (request.current = new AbortController());
    setLoading(true);
    try {
      const next = await ask(wanted, controller.signal);
      if (controller.signal.aborted) return;
      kept = next;
      setAnswer(next);
      setError("");
    } catch (reason) {
      if (!controller.signal.aborted) setError(errorMessage(reason));
    } finally {
      if (request.current === controller) setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load(filters);
    return () => request.current?.abort();
  }, [filters, load]);
  useEffect(() => {
    if (!now) return;
    const controller = new AbortController();
    // Once per look: who is there right now asks every minute, the day so far does not need to.
    ask({ ...start(), ...lastDays(1), compare: false }, controller.signal).then(
      next => setToday(next.report),
      () => undefined,
    );
    return () => controller.abort();
  }, [now]);

  const number = new Intl.NumberFormat(localeOf(language), { maximumFractionDigits: 1 });
  const narrow = (change: Partial<AnalyticsFilters>) => setFilters(before => ({ ...before, ...change }));
  const placeOf = (path: string) => placeForPath(site?.content, path);
  const titleOf = (path: string) => (path === "/" ? t("Startseite") : placeOf(path).title);
  const countryName = useMemo(() => {
    const names = new Intl.DisplayNames([localeOf(language)], { type: "region" });
    return (code: string) => (/^[A-Z]{2}$/.test(code) ? (names.of(code) ?? code) : t("Unbekannt"));
  }, [language, t]);
  const spokenValue: Record<Narrowing, (value: string) => string> = {
    path: titleOf,
    source: value => sourceName(value, t),
    device: value => (deviceNames[value] ? t(deviceNames[value].label) : value),
    country: countryName,
    campaign: value => value,
  };

  const report = answer?.report;
  const settings = answer?.settings;
  const amount = (count: number) =>
    measure === "visits"
      ? count === 1
        ? t("1 Besuch")
        : t("{p1} Besuche", { p1: number.format(count) })
      : count === 1
        ? t("1 Aufruf")
        : t("{p1} Aufrufe", { p1: number.format(count) });

  // Posts that went online in the period stand on the curve: they are what most often explains it.
  const blog = "/" + (site?.content.config.blog?.slug ?? "blog");
  const events: CurveEvent[] = !report
    ? []
    : (site?.published?.posts ?? site?.content.posts ?? [])
        .filter(
          post => post.status === "published" && post.date >= report.filters.from && post.date <= report.filters.to,
        )
        .sort((a, b) => a.date.localeCompare(b.date))
        .map(post => ({
          date: post.date,
          title: post.title,
          image: post.cover?.src,
          onOpen: () => narrow({ path: `${blog}/${post.slug}` }),
        }));

  const setup = open === "setup" && settings && (
    <VisitSetup
      settings={settings}
      content={site?.content}
      onClose={() => setOpen(null)}
      onSaved={text => {
        setOpen(null);
        undo.show(text);
        void load(filters);
      }}
    />
  );

  if (!answer)
    return (
      <Area className={styles.visits} aria-busy={loading}>
        {error ? (
          <AreaEmpty
            level="h1"
            title={t("Die Zahlen sind gerade nicht erreichbar")}
            action={<Button onClick={() => void load(filters)}>{t("Erneut laden")}</Button>}
          >
            <p>{t(error)}</p>
          </AreaEmpty>
        ) : (
          <>
            <h1 className={areaStyles.hidden}>{t("Besuche")}</h1>
            <span className={`cms-skeleton ${styles.loading}`} aria-hidden="true">
              <span />
              <span />
              <span data-shape="block" />
            </span>
          </>
        )}
      </Area>
    );

  const never = !settings!.enabled && !settings!.everEnabled;
  const narrowed = (["path", "source", "device", "country", "campaign"] as const).filter(key => filters[key]);
  const empty = !report!.current.views && !narrowed.length && !report!.days.some(day => day.previousViews);
  if (never || (empty && filters.to === lastDays(1).to && daysBetween(filters.from, filters.to) >= 30))
    return (
      <Area className={styles.visits}>
        <AreaEmpty
          level="h1"
          className={areaStyles.whole}
          title={never ? t("Ihre Website zählt noch keine Besuche") : t("Noch kein Besuch gezählt")}
          figure={<ExampleCurve label={t("Beispiel für eine Besuchskurve")} />}
          action={
            <>
              <Button variant="primary" onClick={() => setOpen("setup")}>
                {never ? t("Besuche zählen") : t("Statistik einrichten")}
              </Button>
              {!never && (
                <a className="cms-button cms-button--quiet" href="/" target="_blank" rel="noreferrer">
                  <ExternalLink size={17} strokeWidth={1.75} aria-hidden="true" />
                  {t("Website öffnen")}
                </a>
              )}
            </>
          }
        >
          {never ? (
            <>
              <p>{t("Danach sehen Sie hier, wie viele Menschen kommen, was sie lesen und woher sie kommen.")}</p>
              <p>
                {t(
                  "Gezählt wird nur, wer im Banner zustimmt. Vollständige IP-Adressen und Eingaben in Formularen speichert die Statistik nicht.",
                )}
              </p>
            </>
          ) : (
            <p>
              {settings!.enabled
                ? t(
                    "Die Statistik läuft. Sobald jemand im Banner zustimmt, beginnt hier die Kurve. Sie können es selbst ausprobieren: Website öffnen, zustimmen, zwei Seiten ansehen.",
                  )
                : t("Die Messung ist ausgeschaltet. Schalten Sie sie ein, damit hier wieder Zahlen entstehen.")}
            </p>
          )}
        </AreaEmpty>
        {setup}
        <UndoHint entry={undo.entry} onClose={undo.close} />
      </Area>
    );

  const { current, previous, days } = report!;
  const length = daysBetween(filters.from, filters.to);
  const range = filters.to === lastDays(1).to ? ranges.find(count => count === length) : undefined;
  const busiest = busiestDay(days);
  const entry = report!.entries[0]?.name;
  const source = report!.sources.find(row => row.name !== "unbekannt")?.name;
  const before = (value: string) => (previous ? t("davor {n}", { n: value }) : "");
  const goalNames = new Map(settings!.goals.map(goal => [goal.id, goal.label]));
  const place = filters.path ? placeOf(filters.path) : undefined;
  const cameFrom = (from: string, first: string) =>
    first === "/"
      ? from === "direkt"
        ? t("Am häufigsten beginnen sie auf der Startseite.")
        : t("Am häufigsten kommen sie über {p1} und beginnen auf der Startseite.", { p1: sourceName(from, t) })
      : from === "direkt"
        ? t("Am häufigsten beginnen sie auf „{p1}“.", { p1: titleOf(first) })
        : t("Am häufigsten kommen sie über {p1} und beginnen auf „{p2}“.", {
            p1: sourceName(from, t),
            p2: titleOf(first),
          });

  return (
    <Area className={styles.visits} aria-busy={loading}>
      <AreaHead
        title={now ? present || t("Gerade jetzt") : visitsHeading(report!, t, language)}
        className={styles.head}
        actions={
          <Segments
            label={t("Ansicht")}
            value={now ? "now" : "period"}
            options={[
              { value: "period", label: t("Zeitraum") },
              { value: "now", label: t("Gerade jetzt") },
            ]}
            onChange={value => setNow(value === "now")}
          />
        }
      >
        {!now && (
          <p>
            {!settings!.enabled && (
              <>
                {t("Die Messung ist pausiert.")}{" "}
                <button type="button" onClick={() => setOpen("setup")}>
                  {t("Einschalten")}
                </button>{" "}
              </>
            )}
            {busiest &&
              t("Am meisten los war am {day} mit {n} Besuchen.", {
                day: spokenDay(busiest.date, language),
                n: number.format(busiest.visits),
              })}{" "}
            {!narrowed.length && entry && source && cameFrom(source, entry)}
          </p>
        )}
      </AreaHead>

      {now ? (
        <>
          <VisitLive
            titleOf={titleOf}
            placeOf={placeOf}
            today={today?.current.visits ?? (days.at(-1)?.date === lastDays(1).to ? days.at(-1)!.visits : undefined)}
            onPresent={setPresent}
            onSetup={() => setOpen("setup")}
          />
          {today && today.current.views > 0 && (
            <div className={styles.columns}>
              <Block title={t("Heute gelesen")} hint={t("Aufrufe je Seite")}>
                <Bars
                  rows={today.pages}
                  pictures
                  name={titleOf}
                  picture={path => <PageThumb place={placeOf(path)} aspect="16 / 10" className={styles.thumb} />}
                  format={number.format}
                />
              </Block>
              <Block title={t("Heute gekommen über")} hint={t("Besuche je Herkunft")}>
                <Bars
                  rows={today.sources}
                  name={value => sourceName(value, t)}
                  title={value => value}
                  format={number.format}
                />
              </Block>
            </div>
          )}
        </>
      ) : (
        <>
          <div className={styles.tools} data-help="analytics-filters">
            <Segments
              label={t("Zeitraum")}
              value={range ? (String(range) as "7") : null}
              options={ranges.map(count => ({
                value: String(count) as "7",
                label: t("{0} Tage", { 0: count }),
              }))}
              onChange={value => narrow(lastDays(Number(value)))}
            />
            {!range && (
              <Chip
                label={periodName(filters, t, language)}
                remove={t("Zeitraum zurücksetzen")}
                onRemove={() => narrow(lastDays(30))}
              />
            )}
            {narrowed.map(key => (
              <Chip
                key={key}
                label={spokenValue[key](filters[key])}
                remove={t("Filter {0} entfernen", { 0: spokenValue[key](filters[key]) })}
                onRemove={() => narrow({ [key]: "" })}
              />
            ))}
            {place?.page && site?.openPage && (
              <button type="button" className={styles.visit} onClick={() => site.openPage!(place.page!.id)}>
                {t("Seite bearbeiten")}
              </button>
            )}
            {place && (place.page || place.post) && (
              <a className={styles.visit} href={place.path} target="_blank" rel="noreferrer">
                {t("Ansehen")}
              </a>
            )}
            <span className={styles.spacer} />
            {!phone && (
              <Segments
                label={t("Die Kurve zeigt")}
                value={measure}
                options={[
                  { value: "visits", label: t("Besuche") },
                  { value: "views", label: t("Aufrufe") },
                ]}
                onChange={setMeasure}
              />
            )}
            <Button variant="quiet" aria-label={t("Filter")} onClick={() => setOpen("filter")} aria-haspopup="dialog">
              <ListFilter size={17} strokeWidth={1.75} aria-hidden="true" />
              <span className={styles.filterWord}>{t("Filter")}</span>
            </Button>
            <MoreMenu
              label={t("Mehr zur Statistik")}
              items={[
                // Beside each other on a wide screen; on a phone the curve starts higher up without this choice.
                phone && {
                  label: measure === "visits" ? t("Aufrufe statt Besuche zeigen") : t("Besuche statt Aufrufe zeigen"),
                  icon: measure === "visits" ? Eye : Users,
                  onSelect: () => setMeasure(measure === "visits" ? "views" : "visits"),
                },
                {
                  label: table ? t("Als Kurve zeigen") : t("Als Tabelle zeigen"),
                  icon: table ? ChartSpline : Table2,
                  onSelect: () => setTable(!table),
                },
                {
                  label: t("CSV laden"),
                  icon: Download,
                  onSelect: () => save(`besuche-${filters.from}-${filters.to}.csv`, reportCsv(report!)),
                },
                { label: t("Einrichten"), icon: Settings2, separated: true, onSelect: () => setOpen("setup") },
              ]}
            />
          </div>
          {error && (
            <p className={styles.problem} role="alert">
              {t(error)}{" "}
              <button type="button" onClick={() => void load(filters)}>
                {t("Erneut laden")}
              </button>
            </p>
          )}

          {table ? (
            <DayTable report={report!} />
          ) : (
            <VisitCurve
              days={days.map(day => ({
                date: day.date,
                value: day[measure],
                before: previous ? (measure === "visits" ? day.previousVisits : day.previousViews) : undefined,
              }))}
              events={filters.path ? [] : events}
              name={measure === "visits" ? t("Besuche je Tag") : t("Aufrufe je Tag")}
              amount={amount}
              faded={loading}
              running={filters.to === lastDays(1).to}
              onRange={(from, to) => narrow({ from, to })}
              legend={
                <>
                  <span className={styles.key}>{periodName(filters, t, language)}</span>
                  {previous ? (
                    <span className={styles.key} data-before="">
                      {length === 1 ? t("Am Tag davor") : t("{n} Tage davor", { n: length })}
                    </span>
                  ) : (
                    filters.compare && <span>{t("Weiter zurück reichen die gespeicherten Zahlen nicht.")}</span>
                  )}
                  {events.length > 0 && !filters.path && <span>{t("Bilder stehen für neue Beiträge.")}</span>}
                </>
              }
            />
          )}

          <div className={styles.columns} data-faded={loading || undefined}>
            <Block title={t("Was sie lesen")} hint={t("Aufrufe je Seite")}>
              <Bars
                rows={report!.pages}
                pictures
                name={titleOf}
                picture={path => <PageThumb place={placeOf(path)} aspect="16 / 10" className={styles.thumb} />}
                format={number.format}
                onPick={filters.path ? undefined : path => narrow({ path })}
              />
            </Block>
            <div className={styles.stack}>
              <Block title={t("Woher sie kommen")} hint={t("Besuche je Herkunft")}>
                <Bars
                  rows={report!.sources}
                  name={value => sourceName(value, t)}
                  title={value => value}
                  format={number.format}
                  onPick={filters.source ? undefined : value => narrow({ source: value })}
                />
              </Block>
              <Block title={t("Womit sie kommen")}>
                <Devices
                  rows={report!.devices}
                  onPick={filters.device ? undefined : value => narrow({ device: value })}
                />
              </Block>
            </div>
          </div>

          <div className={styles.columns} data-even="" data-faded={loading || undefined}>
            <Block title={t("Wie lange sie bleiben")}>
              <Facts
                rows={[
                  [
                    t("Verschiedene Besucher"),
                    number.format(current.visitors),
                    before(number.format(previous?.visitors ?? 0)),
                  ],
                  [
                    t("Seiten je Besuch"),
                    number.format(current.visitDepth),
                    before(number.format(previous?.visitDepth ?? 0)),
                  ],
                  [
                    t("Zeit je Besuch"),
                    spokenSeconds(current.engagedSeconds, t),
                    before(spokenSeconds(previous?.engagedSeconds ?? 0, t)),
                  ],
                  [
                    t("Mehr als einmal da"),
                    number.format(current.returningVisitors),
                    before(number.format(previous?.returningVisitors ?? 0)),
                  ],
                  [
                    t("Nach einer Seite unter zehn Sekunden wieder weg"),
                    spokenShare(current.bounceRate, 100, language),
                    before(spokenShare(previous?.bounceRate ?? 0, 100, language)),
                  ],
                ]}
              />
            </Block>
            <Block
              title={t("Was daraus wird")}
              action={
                settings!.goals.length > 0 && (
                  <Button variant="quiet" size="small" onClick={() => setOpen("setup")}>
                    {t("Ziele ändern")}
                  </Button>
                )
              }
            >
              <Outcomes
                answer={answer}
                goalNames={goalNames}
                format={number.format}
                share={count => spokenShare(count, current.visits, language)}
                onGoal={() => setOpen("setup")}
              />
            </Block>
          </div>

          <More report={report!} titleOf={titleOf} countryName={countryName} format={number.format} onPick={narrow} />
          <p className={styles.foot}>
            {t("Gezählt sind nur Besuche mit Zustimmung zur Statistik. Tage enden um Mitternacht nach Weltzeit (UTC).")}
          </p>
        </>
      )}

      {setup}
      {open === "filter" && (
        <VisitFilter
          filters={filters}
          report={report!}
          content={site?.content}
          names={{ source: spokenValue.source, country: countryName }}
          onClose={() => setOpen(null)}
          onApply={next => {
            setOpen(null);
            setFilters(next);
          }}
        />
      )}
      <UndoHint entry={undo.entry} onClose={undo.close} />
    </Area>
  );
}

function save(name: string, text: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function Chip({ label, remove, onRemove }: { label: string; remove: string; onRemove: () => void }) {
  return (
    <button type="button" className={styles.chip} aria-label={remove} title={remove} onClick={onRemove}>
      <span>{label}</span>
      <X size={15} strokeWidth={1.9} aria-hidden="true" />
    </button>
  );
}

function Block({
  title,
  hint,
  action,
  children,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={styles.block}>
      <header>
        <h2>{title}</h2>
        {hint && <span>{hint}</span>}
        {action}
      </header>
      {children}
    </section>
  );
}

/** The usual beginning of a list; the rest comes on request. */
const FIRST = 6;

/** A ranking: the name, a bar against the longest one and the number at its end. */
function Bars({
  rows,
  name,
  title,
  picture,
  pictures,
  format,
  onPick,
}: {
  rows: readonly AnalyticsBreakdown[];
  name: (value: string) => string;
  /** The exact value behind a friendly name. */
  title?: (value: string) => string;
  picture?: (value: string) => ReactNode;
  pictures?: boolean;
  format: (value: number) => string;
  onPick?: (value: string) => void;
}) {
  const { t } = useAdminLanguage();
  const [all, setAll] = useState(false);
  if (!rows.length) return <p className={styles.nothing}>{t("In diesem Zeitraum gibt es dazu nichts.")}</p>;
  const longest = Math.max(1, ...rows.map(row => row.value));
  const shown = all ? rows : rows.slice(0, FIRST);
  return (
    <>
      <ol className={styles.bars} data-pictures={pictures || undefined}>
        {shown.map(row => {
          const content = (
            <>
              {picture?.(row.name)}
              <span className={styles.barText}>
                <span className={styles.barName}>{name(row.name)}</span>
                <span className={styles.barLine}>
                  <i style={{ width: `${Math.max(1, (row.value / longest) * 100)}%` }} aria-hidden="true" />
                  <b>{format(row.value)}</b>
                </span>
              </span>
            </>
          );
          return (
            <li key={row.name}>
              {onPick ? (
                <button type="button" title={title?.(row.name)} onClick={() => onPick(row.name)}>
                  {content}
                </button>
              ) : (
                <div title={title?.(row.name)}>{content}</div>
              )}
            </li>
          );
        })}
      </ol>
      {rows.length > FIRST && (
        <Button variant="quiet" size="small" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? t("Weniger zeigen") : t("Alle {n} zeigen", { n: rows.length })}
        </Button>
      )}
    </>
  );
}

function Devices({ rows, onPick }: { rows: readonly AnalyticsBreakdown[]; onPick?: (value: string) => void }) {
  const { t, language } = useAdminLanguage();
  const whole = rows.reduce((sum, row) => sum + row.value, 0);
  if (!whole) return <p className={styles.nothing}>{t("In diesem Zeitraum gibt es dazu nichts.")}</p>;
  return (
    <>
      <div className={styles.split} aria-hidden="true">
        {rows.map((row, index) => (
          <i key={row.name} data-step={index} style={{ flexGrow: row.value }} />
        ))}
      </div>
      <ul className={styles.devices}>
        {rows.map((row, index) => {
          const device = deviceNames[row.name];
          const Icon = device?.icon ?? Monitor;
          const content = (
            <>
              <i data-step={index} aria-hidden="true" />
              <Icon size={18} strokeWidth={1.6} aria-hidden="true" />
              <span>{device ? t(device.label) : row.name}</span>
              <b>{spokenShare(row.value, whole, language)}</b>
            </>
          );
          return (
            <li key={row.name}>
              {onPick ? (
                <button type="button" onClick={() => onPick(row.name)}>
                  {content}
                </button>
              ) : (
                <div>{content}</div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Facts({ rows }: { rows: readonly (readonly [name: string, value: string, before?: string])[] }) {
  return (
    <dl className={styles.facts}>
      {rows.map(([name, value, before]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>
            <b>{value}</b>
            {before && <span>{before}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

const outcomeNames: Record<string, string> = {
  contact: "Kontaktanfragen",
  partnership: "Kooperationsanfragen",
  purchase: "Bestätigte Käufe",
  appointment: "Angenommene Termine",
  offer: "Angenommene Angebote",
};

function Outcomes({
  answer,
  goalNames,
  format,
  share,
  onGoal,
}: {
  answer: VisitAnswer;
  goalNames: Map<string, string>;
  format: (value: number) => string;
  share: (count: number) => string;
  onGoal: () => void;
}) {
  const { t } = useAdminLanguage();
  const { report, newsletter, settings } = answer;
  const goals = settings.goals.map(goal => ({
    name: goalNames.get(goal.id) ?? goal.id,
    value: report.goals.find(row => row.name === goal.id)?.value ?? 0,
  }));
  const rows: [string, string, string?][] = [
    ...goals.map((goal): [string, string, string?] => [
      goal.name,
      format(goal.value),
      goal.value ? t("{share} der Besuche", { share: share(goal.value) }) : undefined,
    ]),
    ...report.outcomes
      .filter(outcome => outcome.count > 0)
      .map((outcome): [string, string, string?] => [
        t(outcomeNames[outcome.kind] ?? outcome.kind),
        format(outcome.count),
        outcome.sources[0] ? t("meist über {source}", { source: sourceName(outcome.sources[0].name, t) }) : undefined,
      ]),
    ...(newsletter?.active
      ? ([
          [
            t("Anmeldungen zum Newsletter"),
            format(newsletter.totals.requested),
            t("{n} bestätigt", { n: format(newsletter.totals.confirmed) }),
          ],
          [t("Abmeldungen vom Newsletter"), format(newsletter.totals.unsubscribed)],
        ] as [string, string, string?][])
      : []),
  ];
  return (
    <>
      {rows.length > 0 && <Facts rows={rows} />}
      {!goals.length && (
        <div className={styles.goal}>
          <p>
            {t(
              "Legen Sie eine Zielseite fest, zum Beispiel die Danke-Seite nach einer Anfrage. Dann steht hier, wie viele Besuche sie erreichen.",
            )}
          </p>
          <Button size="small" onClick={onGoal}>
            {t("Ziel festlegen")}
          </Button>
        </div>
      )}
    </>
  );
}

/** Lists for a closer look, one at a time. */
function More({
  report,
  titleOf,
  countryName,
  format,
  onPick,
}: {
  report: AnalyticsReport;
  titleOf: (path: string) => string;
  countryName: (code: string) => string;
  format: (value: number) => string;
  onPick: (change: Partial<AnalyticsFilters>) => void;
}) {
  const { t } = useAdminLanguage();
  const [list, setList] = useState<"entries" | "exits" | "countries" | "browsers" | "campaigns">("entries");
  const same = (value: string) => value;
  const lists = {
    entries: { rows: report.entries, name: titleOf, pick: (path: string) => onPick({ path }) },
    exits: { rows: report.exits, name: titleOf, pick: (path: string) => onPick({ path }) },
    countries: { rows: report.countries, name: countryName, pick: (country: string) => onPick({ country }) },
    browsers: { rows: report.browsers, name: same, pick: undefined },
    campaigns: { rows: report.campaigns, name: same, pick: (campaign: string) => onPick({ campaign }) },
  };
  const { rows, name, pick } = lists[list];
  return (
    <Block title={t("Genauer hingesehen")}>
      <Segments
        label={t("Liste")}
        value={list}
        options={[
          { value: "entries", label: t("Erste Seite") },
          { value: "exits", label: t("Letzte Seite") },
          { value: "countries", label: t("Länder") },
          { value: "browsers", label: t("Browser") },
          { value: "campaigns", label: t("Kampagnen") },
        ]}
        onChange={setList}
      />
      <div className={styles.more}>
        <Bars key={list} rows={rows} name={name} format={format} onPick={pick} />
      </div>
    </Block>
  );
}

function DayTable({ report }: { report: AnalyticsReport }) {
  const { t, language } = useAdminLanguage();
  const number = new Intl.NumberFormat(localeOf(language));
  return (
    <div className={styles.table} tabIndex={0} role="region" aria-label={t("Zahlen je Tag")}>
      <table>
        <thead>
          <tr>
            <th scope="col">{t("Tag")}</th>
            <th scope="col">{t("Besuche")}</th>
            {report.previous && <th scope="col">{t("davor")}</th>}
            <th scope="col">{t("Aufrufe")}</th>
            {report.previous && <th scope="col">{t("davor")}</th>}
          </tr>
        </thead>
        <tbody>
          {[...report.days].reverse().map(day => (
            <tr key={day.date}>
              <th scope="row">{spokenDay(day.date, language)}</th>
              <td>{number.format(day.visits)}</td>
              {report.previous && <td>{number.format(day.previousVisits)}</td>}
              <td>{number.format(day.views)}</td>
              {report.previous && <td>{number.format(day.previousViews)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** What will stand here one day, drawn without numbers so that nobody takes it for real ones. */
function ExampleCurve({ label }: { label: string }) {
  return (
    <svg className={styles.example} viewBox="0 0 520 260" role="img" aria-label={label}>
      {[60, 120, 180].map(y => (
        <path key={y} data-grid="" d={`M0 ${y}H520`} />
      ))}
      <path
        data-area=""
        d="M12 196C46 190 62 150 98 156S150 204 186 178 236 88 276 96 330 168 368 150 430 52 508 44V232H12Z"
      />
      <path data-line="" d="M12 196C46 190 62 150 98 156S150 204 186 178 236 88 276 96 330 168 368 150 430 52 508 44" />
      <path data-grid="" d="M0 232H520" />
      {[98, 276, 430].map((x, index) => (
        <circle key={x} data-step={index} cx={x} cy={232} r={13} />
      ))}
    </svg>
  );
}
