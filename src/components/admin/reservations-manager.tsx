"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Armchair, ChevronDown, ChevronLeft } from "lucide-react";
import {
  emptyReservationSettings,
  reservationClock,
  reservationSettingsProblems,
  type Booking,
  type ReservationsModule,
} from "@/lib/reservations/model";
import { viewAddress } from "@/lib/workspace-views";
import { useAdminLanguage } from "./admin-language";
import { announce, Skeleton } from "./admin-kit";
import { api, ApiError, Button, errorMessage, Notice, Toggle } from "./admin-ui";
import { Area, AreaEmpty, AreaHead, UndoHint, useUndo } from "./area/area";
import { SidePanel } from "./area/side-panel";
import { useSiteContent } from "./area/site-context";
import { useStep } from "./area/use-step";
import { countWord } from "./area/words";
import { AllReservations } from "./day/all-reservations";
import { addDays, daysBetween, dayTitle, spokenDay } from "./day/clock";
import { AboveBar } from "./day/draft-bar";
import { Evening, EveningBars } from "./day/evening";
import { untold } from "./day/reservation-mail";
import { ReservationDetail } from "./day/reservation-detail";
import { ReservationRequests } from "./day/reservation-requests";
import {
  closureOn,
  guestsOf,
  holdText,
  reservationHeadline,
  serviceRows,
  waiting,
  windowsOf,
  type BookingAction,
} from "./day/reservations";
import { useHeld, type Held } from "./day/use-held";
import { useNow, useReturn } from "./day/use-now";
import { useRefocus } from "./day/use-refocus";
import { useUnpublished } from "./day/use-unpublished";
import { ViewSwitch } from "./day/view-switch";
import { VisitorTable } from "./day/visitor-table";
import { WeekStrip } from "./day/week-strip";
import { HospitalityDraftActions, type DraftActions } from "./hospitality-draft-actions";
import { ReservationSettingsForm } from "./reservation-settings";
import styles from "./reservations-manager.module.css";

type BookingsResponse = { date: string; bookings: Booking[]; smtp: boolean; smtpVerified?: boolean };
const ADDRESS = "/api/admin/reservations";

/** A broken time zone in the draft must not take the whole evening with it. */
function clockIn(timeZone: string) {
  return (instant: Date) => {
    try {
      return reservationClock(instant, timeZone);
    } catch {
      return reservationClock(instant, emptyReservationSettings.timeZone);
    }
  };
}
/** What the list looks like once a decision that still waits has gone out. */
const decided = (booking: Booking, held?: Held<BookingAction>): Booking =>
  !held || held.decision === "retry-email"
    ? booking
    : {
        ...booking,
        status: held.decision === "confirm" ? "confirmed" : held.decision === "decline" ? "declined" : "cancelled",
      };

export function ReservationsManager({
  module,
  onChange,
  actions,
  brand,
  onOpenMailSettings,
}: {
  module: ReservationsModule;
  onChange: (value: ReservationsModule) => void;
  actions: DraftActions;
  brand: string;
  onOpenMailSettings?: () => void;
}) {
  const { t, language } = useAdminLanguage();
  const draft = module.settings ?? emptyReservationSettings;
  const live = useSiteContent()?.published?.config.modules?.reservations;
  // The evening follows the tables and times that hold on the website, the form the ones that are being written.
  const settings = live?.settings ?? draft;
  const now = useNow();
  const clock = useMemo(() => clockIn(settings.timeZone), [settings.timeZone]);
  const present = clock(new Date(now)),
    today = present.date;
  const [level, openLevel] = useStep("ebene");
  const [view, setView] = useState<"requests" | "all">("requests");
  const [day, setDay] = useState(today);
  const [first, setFirst] = useState(today);
  const [data, setData] = useState<BookingsResponse>();
  const [former, setFormer] = useState<ReadonlyMap<string, Booking[]>>(new Map());
  const [error, setError] = useState("");
  const [missing, setMissing] = useState(false);
  const [problem, setProblem] = useState<{ id: string; text: string }>();
  const [picked, setPicked] = useState<string | null>(null);
  const [mailing, setMailing] = useState<string>();
  const [told, setTold] = useState<ReadonlySet<string>>(new Set());
  const [past, setPast] = useState(false);
  const undo = useUndo();
  const place = useRef<HTMLDivElement>(null);
  const refocus = useRefocus(place, "data-reservation");
  // Only somebody who may publish is reminded of it.
  const unpublished = useUnpublished("reservations", module) && Boolean(actions.onPublish);

  /* ---------- Server ---------- */
  const load = useCallback(async () => {
    try {
      setData(await api<BookingsResponse>(ADDRESS));
      setError("");
      setMissing(false);
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 404) setMissing(true);
      else setError(errorMessage(reason, t));
    }
  }, [t]);
  useEffect(() => void load(), [load]);
  useReturn(() => void load());
  // Days that are over are only asked for when somebody turns back to them.
  useEffect(() => {
    if (day >= today || former.has(day)) return;
    const controller = new AbortController();
    api<BookingsResponse>(ADDRESS + "?date=" + encodeURIComponent(day), { signal: controller.signal })
      .then(({ bookings }) => setFormer(known => new Map(known).set(day, bookings)))
      .catch(reason => {
        if (!controller.signal.aborted) setError(errorMessage(reason, t));
      });
    return () => controller.abort();
  }, [day, today, former, t]);

  /* ---------- Decisions ---------- */
  const change = (booking: Booking) =>
    setData(
      current =>
        current && {
          ...current,
          bookings: current.bookings.map(entry => (entry.id === booking.id ? booking : entry)),
        },
    );
  /** Resolves with a sentence of its own when it failed, for somebody who has left the area meanwhile. */
  async function send(id: string, action: BookingAction, leaving = false) {
    const booking = data?.bookings.find(entry => entry.id === id);
    if (!booking) return;
    try {
      const { booking: changed } = await api<{ booking: Booking }>(ADDRESS, {
        method: "POST",
        body: JSON.stringify({ date: booking.date, id, version: booking.version, action }),
        keepalive: leaving,
      });
      change(changed);
      // Nobody has written to the guest yet: the entry stays on top until somebody has.
      if (untold(changed)) setTold(known => new Set(known).add(id));
      else setTold(known => new Set([...known].filter(entry => entry !== id)));
      announce(
        action === "retry-email"
          ? changed.delivery?.status === "sent"
            ? t("Die E-Mail an {p1} ist raus.", { p1: changed.name })
            : t("Die E-Mail an {p1} kam nicht an.", { p1: changed.name })
          : changed.status === "confirmed"
            ? t("{p1} hat eine Zusage.", { p1: changed.name })
            : t("{p1} hat eine Absage.", { p1: changed.name }),
      );
      if (action === "retry-email" && changed.delivery?.status !== "sent")
        setProblem({ id, text: t("Die E-Mail kam nicht an. Schreiben Sie dem Gast am besten selbst.") });
    } catch (reason) {
      const text = errorMessage(reason, t);
      setProblem({ id, text });
      return action === "confirm"
        ? t("Die Zusage an {p1} ging nicht hinaus. {p2}", { p1: booking.name, p2: text })
        : t("Die Absage an {p1} ging nicht hinaus. {p2}", { p1: booking.name, p2: text });
    } finally {
      refocus(id);
    }
  }
  const { held: deciding, decide: hold, undo: keep, missed } = useHeld<BookingAction>("reservations", send);
  const held = useMemo(
    () =>
      mailing
        ? new Map(deciding).set(mailing, { decision: "retry-email" as BookingAction, state: "sending" as const })
        : deciding,
    [deciding, mailing],
  );
  function decide(booking: Booking, action: BookingAction) {
    setProblem(undefined);
    if (action !== "retry-email") return hold(booking.id, action);
    setMailing(booking.id);
    void send(booking.id, action).finally(() => setMailing(undefined));
  }

  /* ---------- What is shown ---------- */
  function show(next: string) {
    const ahead = daysBetween(first, next);
    if (ahead < 0 || ahead > 6) setFirst(addDays(today, Math.floor(daysBetween(today, next) / 7) * 7));
    setDay(next);
    setPicked(null);
  }
  const bookings = useMemo(
    () => (data?.bookings ?? []).map(booking => decided(booking, deciding.get(booking.id))),
    [data, deciding],
  );
  const moment = useMemo(() => new Date(now), [now]);
  const rowsOf = useCallback(
    (date: string) => serviceRows(settings, former.get(date) ?? bookings, date, moment),
    [settings, former, bookings, moment],
  );
  const chosen =
    picked &&
    (data?.bookings.find(entry => entry.id === picked) ?? former.get(day)?.find(entry => entry.id === picked));
  const holdOf = (booking: Booking) => holdText(booking, moment, instant => clock(new Date(instant)), language, t);

  const problems = reservationSettingsProblems(draft).length;
  const [saveBlocked, setSaveBlocked] = useState(false);
  // The server would refuse a draft with an empty number or overlapping windows and could only say so in general
  // terms. The form names each problem under its field, so saving leads there instead.
  const guardedActions: DraftActions = {
    ...actions,
    onSave: async () => {
      if (!problems) return actions.onSave();
      setSaveBlocked(true);
      openLevel("tische");
      requestAnimationFrame(() =>
        requestAnimationFrame(() =>
          document.querySelector<HTMLElement>('.cms-hospitality-settings [aria-invalid="true"]')?.focus(),
        ),
      );
    },
  };
  const bar = <HospitalityDraftActions {...guardedActions} waiting={unpublished} />;
  const hint = (
    <AboveBar lifted={actions.dirty || unpublished}>
      <UndoHint entry={undo.entry} onClose={undo.close} />
    </AboveBar>
  );

  /* ---------- Tables and times ---------- */
  if (level)
    return (
      <Area>
        <button type="button" className={styles.back} data-tab="requests" onClick={() => openLevel(null)}>
          <ChevronLeft size={20} strokeWidth={1.8} aria-hidden="true" />
          {t("Reservierungen")}
        </button>
        <AreaHead title={t("Tische und Zeiten")}>
          <p>{roomText(draft, language, t)}</p>
        </AreaHead>
        {saveBlocked && problems > 0 && (
          <Notice tone="error">
            {t("Bitte korrigieren Sie die markierten Angaben. Danach lässt sich der Entwurf speichern.")}
          </Notice>
        )}
        <div className={styles.layout}>
          <div className={styles.form}>
            <div className={styles.online}>
              <Toggle
                label={t("Gäste können online reservieren")}
                checked={module.enabled}
                onChange={enabled => onChange({ ...module, enabled })}
                hint={t("Ihre bestehenden Reservierungen bleiben in jedem Fall erhalten.")}
              />
            </div>
            <ReservationSettingsForm
              help="reservation-settings"
              settings={draft}
              onChange={next => onChange({ ...module, settings: next })}
              onRemoved={undo.show}
            />
          </div>
          <aside className={styles.visitors}>
            <VisitorTable settings={draft} enabled={module.enabled} now={now} />
          </aside>
        </div>
        {bar}
        {hint}
      </Area>
    );

  const toTables = (
    <Button data-tab="settings" onClick={() => openLevel("tische")}>
      <Armchair size={17} strokeWidth={1.8} aria-hidden="true" />
      {t("Tische und Zeiten")}
    </Button>
  );
  if (missing || (data && !data.bookings.length && !settings.tables.some(table => table.active)))
    return (
      <Area>
        <AreaEmpty
          level="h1"
          title={t("Noch kann niemand online einen Tisch reservieren.")}
          action={
            <Button variant="primary" data-tab="settings" onClick={() => openLevel("tische")}>
              {t("Tische und Zeiten eintragen")}
            </Button>
          }
          figure={<VisitorTable settings={draft} enabled={module.enabled} now={now} />}
        >
          <p>
            {t(
              "Tragen Sie Ihre Tische und Öffnungszeiten ein. Danach schlägt die Website Gästen nur Zeiten vor, zu denen ein Tisch frei ist.",
            )}
          </p>
        </AreaEmpty>
        {bar}
      </Area>
    );
  if (!data)
    return (
      <Area>
        <AreaHead title={t("Reservierungen")} actions={toTables} />
        {error ? (
          <div className={styles.failed}>
            <Notice tone="error">{error}</Notice>
            <Button onClick={() => void load()}>{t("Erneut versuchen")}</Button>
          </div>
        ) : (
          <div className={styles.loading} role="status" aria-label={t("Reservierungen")}>
            <Skeleton block lines={6} />
          </div>
        )}
      </Area>
    );

  const headline = reservationHeadline(settings, bookings, present, language, t);
  const open = waiting(data.bookings).filter(booking => booking.date >= today);
  const unheard = data.bookings.filter(booking => told.has(booking.id) && untold(booking));
  const rows = rowsOf(day);
  const step = Math.max(5, settings.interval);
  const minute = day === today ? present.time : day < today ? 48 * 60 : -1;
  // Today begins with what is still to come; the hours before wait behind one line.
  const over = day === today ? rows.filter(row => row.minute + step <= minute) : [];
  const drawn = past || over.length < 2 ? rows : rows.filter(row => !over.includes(row));
  const agreed = (former.get(day) ?? bookings).filter(entry => entry.date === day && entry.status === "confirmed");
  const off = (former.get(day) ?? data.bookings).filter(
    entry => entry.date === day && (entry.status === "declined" || entry.status === "cancelled"),
  );
  const closure = closureOn(settings, day);
  const setUpMail = onOpenMailSettings ? (
    <button type="button" onClick={onOpenMailSettings}>
      {data.smtp ? t("Testnachricht senden") : t("E-Mail-Versand einrichten")}
    </button>
  ) : (
    <a href={viewAddress("settings", { tab: "email" })}>
      {data.smtp ? t("Testnachricht senden") : t("E-Mail-Versand einrichten")}
    </a>
  );
  return (
    <Area>
      <AreaHead title={headline.title} actions={toTables}>
        <p>{headline.state}</p>
        {live && !live.enabled && <p>{t("Online nimmt die Website gerade keine Reservierungen an.")}</p>}
        {(!data.smtp || !data.smtpVerified) && (
          <p>
            {data.smtp
              ? t("Der E-Mail-Versand ist eingetragen, aber noch nicht geprüft.")
              : t("Gäste bekommen noch keine E-Mails, Sie schreiben ihnen selbst.")}{" "}
            {setUpMail}
          </p>
        )}
      </AreaHead>
      {error && <Notice tone="error">{error}</Notice>}
      {missed && <Notice tone="error">{missed}</Notice>}
      <div ref={place}>
        {open.length + unheard.length > 0 && (
          <ReservationRequests
            bookings={open}
            told={unheard}
            settings={settings}
            today={today}
            now={now}
            smtp={data.smtp}
            brand={brand}
            held={held}
            problem={problem}
            hold={holdOf}
            onOpen={booking => {
              show(booking.date);
              setPicked(booking.id);
            }}
            onDecide={decide}
            onUndo={keep}
            onDone={id => {
              setTold(known => new Set([...known].filter(entry => entry !== id)));
              refocus("");
            }}
          />
        )}
        <WeekStrip
          first={first}
          today={today}
          value={view === "requests" ? day : null}
          onChange={next => {
            setView("requests");
            show(next);
          }}
          onTurn={next => {
            setFirst(next);
            setView("requests");
            setPicked(null);
            const days = Array.from({ length: 7 }, (_, index) => addDays(next, index));
            setDay(days.includes(today) ? today : (days.find(entry => rowsOf(entry).some(row => row.taken)) ?? next));
          }}
          dayOf={date => {
            const list = rowsOf(date);
            const guests = guestsOf(
              (former.get(date) ?? bookings).filter(entry => entry.date === date && entry.status === "confirmed"),
            );
            const people = guests === 1 ? t("1 Gast") : t("{p1} Gäste", { p1: guests });
            const shut = closureOn(settings, date);
            return {
              text: guests
                ? people
                : shut
                  ? t("zu")
                  : !windowsOf(settings, date).length
                    ? t("Ruhetag")
                    : date < today && !former.has(date)
                      ? ""
                      : t("frei"),
              spoken: guests
                ? people
                : shut
                  ? shut.name || t("Geschlossen")
                  : list.length
                    ? t("Noch alles frei")
                    : t("Ruhetag"),
              figure: <EveningBars rows={list} />,
              quiet: !list.length,
            };
          }}
          end={
            <ViewSwitch
              label={t("Ansicht")}
              value={view}
              help="reservation-tabs"
              options={[
                { value: "requests", label: t("Tag") },
                { value: "all", label: t("Alle"), count: data.bookings.length },
              ]}
              onChange={next => {
                setView(next);
                setPicked(null);
              }}
            />
          }
        />
        <div className={styles.board}>
          {view === "all" ? (
            <AllReservations
              bookings={data.bookings}
              settings={settings}
              today={today}
              selected={picked}
              held={held}
              onSelect={booking => setPicked(booking.id)}
            />
          ) : (
            <section aria-labelledby="reservation-day">
              <header className={styles.day}>
                <h2 id="reservation-day">{dayTitle(day, today, language)}</h2>
                <p>
                  {closure
                    ? closure.name || t("Geschlossen")
                    : agreed.length
                      ? agreed.length === 1
                        ? t("Eine Reservierung, {p1} Gäste", { p1: guestsOf(agreed) })
                        : t("{p1} Reservierungen, {p2} Gäste", { p1: agreed.length, p2: guestsOf(agreed) })
                      : ""}
                </p>
              </header>
              {over.length > 1 && (
                <button type="button" className={styles.over} aria-expanded={past} onClick={() => setPast(!past)}>
                  {past ? t("Vergangenes ausblenden") : t("Die Stunden davor zeigen")}
                  <ChevronDown size={16} strokeWidth={1.9} aria-hidden="true" />
                </button>
              )}
              {drawn.length ? (
                <Evening
                  rows={drawn}
                  settings={settings}
                  step={step}
                  minute={minute}
                  selected={picked}
                  held={held}
                  onSelect={booking => setPicked(booking.id)}
                />
              ) : (
                <p className={styles.nothing}>
                  {day < today && !former.has(day)
                    ? t("Wird geladen")
                    : rows.length
                      ? t("Für heute kommt niemand mehr.")
                      : closure
                        ? t("An diesem Tag ist geschlossen.")
                        : t("{p1} ist Ruhetag.", { p1: capitalDay(day, today, language) })}
                </p>
              )}
              {off.length > 0 && (
                <ul className={styles.off}>
                  {off.map(booking => (
                    <li key={booking.id}>
                      <button type="button" onClick={() => setPicked(booking.id)}>
                        {booking.status === "declined"
                          ? t("{p1}, {p2} ist abgesagt.", { p1: booking.time, p2: booking.name })
                          : t("{p1}, {p2} ist storniert.", { p1: booking.time, p2: booking.name })}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      </div>
      {chosen && (
        <SidePanel title={chosen.name} onClose={() => setPicked(null)}>
          <ReservationDetail
            key={chosen.id}
            booking={chosen}
            settings={settings}
            today={today}
            now={now}
            past={chosen.date < today}
            smtp={data.smtp}
            brand={brand}
            held={held.get(chosen.id)}
            problem={problem?.id === chosen.id ? problem.text : undefined}
            hold={holdOf(chosen)}
            onDecide={action => decide(chosen, action)}
            onUndo={() => keep(chosen.id)}
          />
        </SidePanel>
      )}
      {(actions.dirty || unpublished) && bar}
      {hint}
    </Area>
  );
}

/** "Am Montag", "Heute": the day at the beginning of a sentence. */
function capitalDay(day: string, today: string, language: "de" | "en") {
  const text = spokenDay(day, today, language);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function roomText(
  settings: NonNullable<ReservationsModule["settings"]>,
  language: "de" | "en",
  t: ReturnType<typeof useAdminLanguage>["t"],
) {
  const tables = settings.tables.filter(table => table.active);
  const seats = tables.reduce((sum, table) => sum + (Number.isFinite(table.capacity) ? table.capacity : 0), 0);
  const days = new Set(settings.windows.map(window => window.day)).size;
  if (!tables.length) return t("Tragen Sie zuerst einen Tisch ein.");
  if (!days) return t("Jetzt fehlen noch die Zeiten, zu denen Gäste kommen können.");
  const house =
    tables.length === 1
      ? t("Ein Tisch mit {p1} Plätzen", { p1: seats })
      : t("{p1} Tische mit {p2} Plätzen", { p1: capitalWord(countWord(tables.length, language)), p2: seats });
  return days === 7
    ? t("{p1}, jeden Tag buchbar.", { p1: house })
    : days === 1
      ? t("{p1}, an einem Tag in der Woche buchbar.", { p1: house })
      : t("{p1}, an {p2} Tagen in der Woche buchbar.", { p1: house, p2: countWord(days, language).toLowerCase() });
}
const capitalWord = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
