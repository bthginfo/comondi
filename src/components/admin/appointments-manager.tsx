"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CalendarPlus, ChevronDown, Copy, CopyX } from "lucide-react";
import { appointmentWallTime, type AppointmentSlot } from "@/lib/consultations/format";
import { viewAddress } from "@/lib/workspace-views";
import { useAdminLanguage } from "./admin-language";
import { announce, Skeleton } from "./admin-kit";
import { api, Button, errorMessage, Notice } from "./admin-ui";
import { Area, AreaEmpty, AreaHead, MoreMenu, UndoHint, useMedia, useUndo } from "./area/area";
import { SidePanel } from "./area/side-panel";
import { useStep } from "./area/use-step";
import { countWord } from "./area/words";
import { AddTime } from "./day/add-time";
import { AllBookings } from "./day/all-bookings";
import { AppointmentNews } from "./day/appointment-news";
import {
  appointmentHeadline,
  bookingEntry,
  entriesOf,
  patternDay,
  usual,
  type AppointmentSnapshot,
  type Booking,
  type DayEntry,
  type PlannedSlot,
} from "./day/appointments";
import { BookingDetail } from "./day/booking-detail";
import { addDays, clockOf, dayText, dayTitle, daysBetween, minutesOf } from "./day/clock";
import { DayAxis, DayTrack } from "./day/day-axis";
import { OpenTimes, type OpeningProgress } from "./day/open-times";
import { useHeld } from "./day/use-held";
import { useNow, useReturn } from "./day/use-now";
import { ViewSwitch } from "./day/view-switch";
import { VisitorWindow } from "./day/visitor-window";
import { WeekStrip } from "./day/week-strip";
import styles from "./appointments-manager.module.css";

type Change =
  | { action: "add"; slot: PlannedSlot }
  | { action: "remove" | "seen"; id: string }
  | { action: "cancel"; id: string; version: number };
/** What went wrong is said where it was tried: at the form, in the calendar or at the booking. */
type Problem = { place: "form" | "slots" | "bookings"; text: string; id?: string };

const ADDRESS = "/api/admin/consultations";
const planned = (slot: AppointmentSlot): PlannedSlot => ({
  time: appointmentWallTime(slot.start),
  minutes: slot.minutes,
});

export function AppointmentsManager({ onOpenMailSettings }: { onOpenMailSettings?: () => void }) {
  const { language, t } = useAdminLanguage();
  const [data, setData] = useState<AppointmentSnapshot>();
  const [error, setError] = useState("");
  const [problem, setProblem] = useState<Problem>();
  const [adding, setAdding] = useState(false);
  const [progress, setProgress] = useState<OpeningProgress>();
  const stopped = useRef(false);
  const undo = useUndo();
  const now = useNow();
  const wall = appointmentWallTime(now),
    today = wall.slice(0, 10);
  const [level, openLevel] = useStep("ebene");
  const [view, setView] = useState<"slots" | "bookings">("slots");
  const [day, setDay] = useState(today);
  const [first, setFirst] = useState(today);
  const [picked, setPicked] = useState<string | null>(null);
  const [past, setPast] = useState(false);
  const beside = useMedia("(min-width: 1180px)");
  const timeInput = useRef<HTMLInputElement>(null);
  const place = useRef<HTMLDivElement>(null);

  /* ---------- Server ---------- */
  const load = useCallback(async () => {
    try {
      setData(await api<AppointmentSnapshot>(ADDRESS));
      setError("");
    } catch (reason) {
      setError(errorMessage(reason, t));
    }
  }, [t]);
  useEffect(() => void load(), [load]);
  useReturn(() => void load());
  // One change after the other: every answer brings the whole calendar, and an older one must not cover a newer one.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const post = useCallback((change: Change, leaving = false) => {
    const run = async () => {
      const snapshot = await api<AppointmentSnapshot>(ADDRESS, {
        method: "POST",
        body: JSON.stringify(change),
        keepalive: leaving,
      });
      setData(snapshot);
      return snapshot;
    };
    if (leaving) return run();
    const next = queue.current.then(run, run);
    queue.current = next.catch(() => undefined);
    return next;
  }, []);

  /* ---------- Decisions ---------- */
  const {
    held,
    decide,
    undo: keep,
    missed,
  } = useHeld<"cancel">("appointments", async (id, _decision, leaving) => {
    const booking = data?.bookings.find(item => item.id === id);
    if (booking?.status !== "confirmed") return;
    try {
      await post({ action: "cancel", id, version: booking.version }, leaving);
      announce(t("Der Termin mit {p1} ist abgesagt.", { p1: booking.name }));
    } catch (reason) {
      const text = errorMessage(reason, t);
      setProblem({ place: "bookings", id, text });
      return t("Die Absage an {p1} ging nicht hinaus. {p2}", { p1: booking.name, p2: text });
    }
  });
  const cancel = (booking: Booking) => {
    setProblem(undefined);
    decide(booking.id, "cancel");
  };
  async function seen(list: readonly Booking[]) {
    const ids = new Set(list.map(booking => booking.id));
    setProblem(undefined);
    setData(
      current =>
        current && {
          ...current,
          bookings: current.bookings.map(item => (ids.has(item.id) ? { ...item, unread: false } : item)),
        },
    );
    announce(list.length === 1 ? t("Gesehen: {p1}", { p1: list[0].name }) : t("Alles gesehen"));
    try {
      for (const id of ids) await post({ action: "seen", id });
    } catch (reason) {
      setProblem({ place: "bookings", text: errorMessage(reason, t) });
      void load();
    }
  }

  /* ---------- Times ---------- */
  const focusTime = () => requestAnimationFrame(() => timeInput.current?.focus({ preventScroll: true }));
  async function add(slot: PlannedSlot, from: "form" | "slots" = "form") {
    setAdding(true);
    setProblem(undefined);
    try {
      await post({ action: "add", slot });
      show(slot.time.slice(0, 10));
      announce(t("{p1} ist jetzt frei.", { p1: slot.time.slice(11) }));
    } catch (reason) {
      setProblem({ place: from, text: errorMessage(reason, t) });
    } finally {
      setAdding(false);
      if (from === "form") focusTime();
    }
  }
  async function addAll(slots: readonly PlannedSlot[]) {
    const added: PlannedSlot[] = [];
    let snapshot: AppointmentSnapshot | undefined, failure: string | undefined;
    stopped.current = false;
    setProblem(undefined);
    setProgress({ done: 0, all: slots.length });
    for (const slot of slots) {
      if (stopped.current) break;
      try {
        snapshot = await post({ action: "add", slot });
        added.push(slot);
        setProgress({ done: added.length, all: slots.length });
      } catch (reason) {
        failure = errorMessage(reason, t);
        break;
      }
    }
    setProgress(undefined);
    if (failure) setProblem({ place: "form", text: failure });
    if (!added.length || !snapshot) return false;
    const times = new Set(added.map(slot => slot.time));
    const opened = snapshot.slots.filter(slot => times.has(appointmentWallTime(slot.start)));
    show(added[0].time.slice(0, 10));
    undo.show(
      added.length === 1
        ? t("Eine Zeit ist jetzt frei.")
        : t("{p1} Zeiten sind jetzt frei.", { p1: countWord(added.length, language) }),
      () => void removeAll(opened, false),
    );
    return !failure;
  }
  async function removeAll(slots: readonly AppointmentSlot[], offer = true) {
    const ids = new Set(slots.map(slot => slot.id));
    setProblem(undefined);
    setData(current => current && { ...current, slots: current.slots.filter(slot => !ids.has(slot.id)) });
    if (offer)
      undo.show(
        slots.length === 1
          ? t("{p1} ist nicht mehr frei.", { p1: planned(slots[0]).time.slice(11) })
          : t("{p1} Zeiten sind nicht mehr frei.", { p1: countWord(slots.length, language) }),
        () => void addAll(slots.map(planned)),
      );
    try {
      for (const id of ids) await post({ action: "remove", id });
    } catch (reason) {
      undo.close();
      setProblem({ place: "slots", text: errorMessage(reason, t) });
      void load();
    }
  }
  function remove(entry: DayEntry) {
    // The next cross takes the place of the pressed one, so several times go one after the other from the keyboard.
    const crosses = [...(place.current?.querySelectorAll<HTMLElement>("[data-remove]") ?? [])];
    const index = crosses.findIndex(cross => cross.dataset.remove === entry.id);
    const next = (crosses[index + 1] ?? crosses[index - 1])?.dataset.remove;
    void removeAll([entry.slot]);
    requestAnimationFrame(() => {
      const target = next && place.current?.querySelector<HTMLElement>(`[data-remove="${CSS.escape(next)}"]`);
      (target || timeInput.current)?.focus({ preventScroll: true });
    });
  }

  /* ---------- What is shown ---------- */
  function show(next: string) {
    const ahead = daysBetween(first, next);
    if (ahead < 0 || ahead > 6) setFirst(addDays(today, Math.floor(daysBetween(today, next) / 7) * 7));
    setDay(next);
    setPicked(null);
  }
  function open(booking: Booking) {
    show(bookingEntry(booking).day);
    setView("slots");
    setPicked(booking.id);
  }
  const entries = useMemo(() => (data ? entriesOf(data) : []), [data]);
  const standing = entries.filter(entry => !held.has(entry.id));
  const byDay = useMemo(() => {
    const days = new Map<string, DayEntry[]>();
    for (const entry of entries) days.set(entry.day, [...(days.get(entry.day) ?? []), entry]);
    return days;
  }, [entries]);
  const range = useMemo(() => {
    const week = entries.filter(entry => entry.day >= first && entry.day <= addDays(first, 6));
    const from = Math.min(9 * 60, ...week.map(entry => entry.from));
    return { from, to: Math.max(from + 8 * 60, ...week.map(entry => entry.to)) };
  }, [entries, first]);
  const list = byDay.get(day) ?? [];
  const minute = day === today ? minutesOf(wall.slice(11)) : day < today ? 24 * 60 : -1;
  const length = usual(entries.map(entry => entry.slot.minutes)) ?? 30;
  // Today starts with what is still to come; what is over waits behind one line.
  const over = day === today ? list.filter(entry => entry.to <= minute) : [];
  const drawn = past ? list : list.filter(entry => !over.includes(entry));
  const guests = list.filter(entry => entry.booking);
  const auto =
    beside && view === "slots" ? (guests.find(entry => entry.to > minute) ?? guests.at(-1))?.booking : undefined;
  const chosen = (picked && data?.bookings.find(booking => booking.id === picked)) || auto;
  const unread = (data?.bookings ?? [])
    .filter(booking => booking.unread)
    .sort((a, b) => a.slot.start.localeCompare(b.slot.start));
  const off = (data?.bookings ?? []).filter(
    booking => booking.status === "cancelled" && bookingEntry(booking).day === day,
  );
  const model = patternDay(day, entries);
  const pattern = (model && byDay.get(model)) || [];
  // The next time of the day that is worth suggesting: after the last one, otherwise when the house usually starts.
  const suggestion = (() => {
    const target = day < today ? today : day;
    const known = byDay.get(target);
    const usualStart = usual([...byDay.values()].map(entry => entry[0].from)) ?? 9 * 60;
    const from = Math.max(
      known?.at(-1)?.to ?? usualStart,
      target === today ? Math.ceil((minutesOf(wall.slice(11)) + 10) / 30) * 30 : 0,
    );
    return `${target}T${clockOf(Math.min(from, 23 * 60 + 30))}`;
  })();

  const mailHint = data && !data.smtp && (
    <p>
      {t("Gäste bekommen noch keine E-Mails, sie sehen nur ihren Terminlink.")}{" "}
      {onOpenMailSettings ? (
        <button type="button" onClick={onOpenMailSettings}>
          {t("E-Mail-Versand einrichten")}
        </button>
      ) : (
        <a href={viewAddress("settings", { tab: "email" })}>{t("E-Mail-Versand einrichten")}</a>
      )}
    </p>
  );

  /* ---------- The regular times ---------- */
  // While they are being opened the plan stands still and only the ring moves.
  const still = useRef({ entries, slots: data?.slots ?? [] });
  if (!progress) still.current = { entries, slots: data?.slots ?? [] };
  if (level && data)
    return (
      <Area>
        <OpenTimes
          entries={still.current.entries}
          slots={still.current.slots}
          now={wall}
          progress={progress}
          problem={problem?.place === "form" ? problem.text : undefined}
          onOpen={slots =>
            void addAll(slots).then(done => {
              if (done) openLevel(null);
            })
          }
          onStop={() => {
            stopped.current = true;
          }}
          onBack={() => {
            setProblem(undefined);
            openLevel(null);
          }}
        />
        <UndoHint entry={undo.entry} onClose={undo.close} />
      </Area>
    );

  if (!data)
    return (
      <Area>
        <AreaHead title={t("Termine")} />
        {error ? (
          <div className={styles.failed}>
            <Notice tone="error">{error}</Notice>
            <Button onClick={() => void load()}>{t("Erneut versuchen")}</Button>
          </div>
        ) : (
          <div className={styles.loading} role="status" aria-label={t("Termine")}>
            <Skeleton block lines={5} />
          </div>
        )}
      </Area>
    );

  const addTime = (
    <AddTime
      suggestion={suggestion}
      minutes={length}
      busy={adding}
      problem={problem?.place === "form" ? problem.text : undefined}
      timeInput={timeInput}
      onAdd={slot => void add(slot)}
      onEdit={() => {
        if (problem?.place === "form") setProblem(undefined);
      }}
    />
  );
  if (!data.slots.length && !data.bookings.length)
    return (
      <Area>
        <AreaEmpty
          level="h1"
          title={t("Noch kann niemand einen Termin buchen.")}
          action={
            <Button variant="primary" onClick={() => openLevel("zeiten")}>
              {t("Zeiten freigeben")}
            </Button>
          }
          figure={<VisitorWindow slots={[]} caption={t("Das sehen Gäste im Moment auf der Kontaktseite.")} />}
        >
          <p>{t("Geben Sie Zeiten frei, dann wählen Gäste auf der Kontaktseite selbst eine aus.")}</p>
        </AreaEmpty>
        {addTime}
        <UndoHint entry={undo.entry} onClose={undo.close} />
      </Area>
    );

  const headline = appointmentHeadline(standing, wall, language, t);
  const detail = chosen && (
    <BookingDetail
      key={chosen.id}
      booking={chosen}
      bookings={data.bookings}
      now={now}
      smtp={data.smtp}
      held={held.get(chosen.id)}
      problem={problem?.id === chosen.id ? problem.text : undefined}
      heading={beside}
      onCancel={() => cancel(chosen)}
      onUndo={() => keep(chosen.id)}
      onSeen={() => void seen([chosen])}
    />
  );
  const free = list.filter(entry => !entry.booking && entry.from > minute);
  return (
    <Area>
      <AreaHead
        title={headline.title}
        actions={
          <Button onClick={() => openLevel("zeiten")}>
            <CalendarPlus size={17} strokeWidth={1.8} aria-hidden="true" />
            {t("Zeiten freigeben")}
          </Button>
        }
      >
        <p>{headline.state}</p>
        {mailHint}
      </AreaHead>
      {error && <Notice tone="error">{error}</Notice>}
      {missed && <Notice tone="error">{missed}</Notice>}
      {problem?.place === "bookings" && !problem.id && <Notice tone="error">{problem.text}</Notice>}
      {unread.length > 0 && (
        <AppointmentNews
          bookings={unread}
          slots={data.slots}
          today={today}
          now={now}
          smtp={data.smtp}
          held={held}
          problem={problem?.place === "bookings" ? problem : undefined}
          onOpen={open}
          onSeen={bookings => void seen(bookings)}
          onCancel={cancel}
          onUndo={keep}
        />
      )}
      <WeekStrip
        first={first}
        today={today}
        value={view === "slots" ? day : null}
        onChange={next => {
          setView("slots");
          show(next);
        }}
        onTurn={next => {
          setFirst(next);
          setView("slots");
          setPicked(null);
          const days = Array.from({ length: 7 }, (_, index) => addDays(next, index));
          setDay(days.includes(today) ? today : (days.find(entry => byDay.has(entry)) ?? next));
        }}
        dayOf={current => {
          const all = byDay.get(current) ?? [];
          const booked = all.filter(entry => entry.booking && !held.has(entry.id)).length;
          const open = all.filter(entry => !entry.booking).length;
          const people = booked === 1 ? t("1 Termin") : t("{p1} Termine", { p1: booked });
          const room = t("{p1} frei", { p1: open });
          return {
            text: booked ? people : open ? room : "",
            spoken: booked ? (open ? `${people}, ${room}` : people) : open ? room : t("Nichts eingetragen"),
            figure: <DayTrack entries={all} {...range} />,
            quiet: !all.length,
          };
        }}
        end={
          <ViewSwitch
            label={t("Ansicht")}
            value={view}
            help="appointments-tabs"
            options={[
              { value: "slots", label: t("Tag") },
              { value: "bookings", label: t("Alle Buchungen"), count: data.bookings.length },
            ]}
            onChange={next => {
              setView(next);
              setPicked(null);
            }}
          />
        }
      />
      <div className={styles.board} data-help={view === "bookings" ? "appointments-bookings" : undefined}>
        {view === "bookings" ? (
          <AllBookings
            bookings={data.bookings}
            today={today}
            now={now}
            selected={chosen?.id}
            leaving={id => held.has(id)}
            onSelect={booking => setPicked(booking.id)}
          />
        ) : (
          <section ref={place} className={styles.day} aria-labelledby="appointment-day">
            <header>
              <h2 id="appointment-day">{dayTitle(day, today, language)}</h2>
              {free.length > 0 && (
                <MoreMenu
                  label={t("Mehr zu diesem Tag")}
                  items={[
                    {
                      label:
                        free.length === 1
                          ? t("Die freie Zeit zurücknehmen")
                          : t("Alle {p1} freien Zeiten zurücknehmen", { p1: free.length }),
                      icon: CopyX,
                      onSelect: () => void removeAll(free.map(entry => entry.slot)),
                    },
                  ]}
                />
              )}
            </header>
            {problem?.place === "slots" && <Notice tone="error">{problem.text}</Notice>}
            {over.length > 0 && (
              <button type="button" className={styles.over} aria-expanded={past} onClick={() => setPast(!past)}>
                {past
                  ? t("Vergangenes ausblenden")
                  : over.length === 1
                    ? t("Ein Termin ist schon vorbei")
                    : t("{p1} Termine sind schon vorbei", { p1: countWord(over.length, language) })}
                <ChevronDown size={16} strokeWidth={1.9} aria-hidden="true" />
              </button>
            )}
            {list.length && !drawn.length ? (
              <p className={styles.nothing}>{t("Für heute kommt nichts mehr.")}</p>
            ) : list.length ? (
              <DayAxis
                entries={drawn}
                minute={minute}
                selected={chosen?.id}
                leaving={id => held.has(id)}
                usual={length}
                busy={adding}
                onSelect={entry => setPicked(entry.id)}
                onRemove={remove}
                onAdd={(from, minutes) => void add({ time: `${day}T${clockOf(from)}`, minutes }, "slots")}
              />
            ) : (
              <div className={styles.nothing}>
                <p>
                  {day < today ? t("An diesem Tag war nichts eingetragen.") : t("An diesem Tag kann niemand buchen.")}
                </p>
                {day >= today && pattern.length > 0 && model && (
                  <Button
                    busy={Boolean(progress)}
                    onClick={() =>
                      void addAll(
                        pattern
                          .filter(entry => entry.from > minute)
                          .map(entry => ({ time: `${day}T${clockOf(entry.from)}`, minutes: entry.slot.minutes })),
                      )
                    }
                  >
                    <Copy size={16} strokeWidth={1.8} aria-hidden="true" />
                    {t("Zeiten vom {p1} übernehmen", {
                      p1: dayText(model, language, { day: "numeric", month: "long" }),
                    })}
                  </Button>
                )}
              </div>
            )}
            {off.length > 0 && (
              <ul className={styles.off}>
                {off.map(booking => (
                  <li key={booking.id}>
                    <button type="button" onClick={() => setPicked(booking.id)}>
                      {t("{p1}, {p2} ist abgesagt.", {
                        p1: clockOf(bookingEntry(booking).from),
                        p2: booking.name,
                      })}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {day >= today && addTime}
          </section>
        )}
        {beside && (
          <aside className={styles.beside}>
            {detail || (
              <VisitorWindow
                slots={data.slots}
                day={day}
                caption={t("So sehen Gäste Ihre Zeiten auf der Kontaktseite.")}
              />
            )}
          </aside>
        )}
      </div>
      {!beside && detail && (
        <SidePanel title={chosen.name} onClose={() => setPicked(null)}>
          {detail}
        </SidePanel>
      )}
      <UndoHint entry={undo.entry} onClose={undo.close} />
    </Area>
  );
}
