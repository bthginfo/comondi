"use client";

import { useMemo, useRef, useState } from "react";
import { ChevronLeft, Plus, X } from "lucide-react";
import type { AppointmentSlot } from "@/lib/consultations/format";
import { useAdminLanguage } from "../admin-language";
import { Ring } from "../admin-kit";
import { Button, Field, IconButton, Input } from "../admin-ui";
import { AreaHead, Segments } from "../area/area";
import { countWord } from "../area/words";
import { planSlots, usual, type DayEntry, type Plan, type PlannedSlot } from "./appointments";
import { addDays, clockOf, dayText, minutesOf, spokenDay, weekdayOf } from "./clock";
import { VisitorWindow } from "./visitor-window";
import styles from "./open-times.module.css";

/** A first suggestion from the times the house already has: their length, their break, their days. */
function firstPlan(entries: readonly DayEntry[], today: string): Plan {
  const days = [...new Set(entries.map(entry => entry.day))];
  const ends = days.map(day => entries.filter(entry => entry.day === day));
  const gaps = ends.flatMap(list => list.slice(1).map((entry, index) => entry.from - list[index].to));
  const last = entries.filter(entry => !entry.booking).at(-1)?.day;
  const known = entries.length > 0;
  return {
    weekdays: known ? [...new Set(days.map(weekdayOf))].sort() : [0, 1, 2, 3, 4],
    spans: [
      {
        from: clockOf((known && usual(ends.map(list => list[0].from))) || 9 * 60),
        to: clockOf((known && usual(ends.map(list => list.at(-1)!.to))) || 12 * 60),
      },
    ],
    minutes: usual(entries.map(entry => entry.slot.minutes)) ?? 30,
    pause: usual(gaps.filter(gap => gap <= 30)) ?? 0,
    start: addDays(last && last > today ? last : today, 1),
    weeks: 4,
  };
}
const withCurrent = (values: readonly number[], current: number) =>
  [...new Set([...values, current])].sort((a, b) => a - b);

export type OpeningProgress = { done: number; all: number };

/**
 * The regular times of the house: which days, from when to when, how long, with how much room in between. The sentence
 * at the end counts them before anything is opened, and the window beside it shows what visitors will see.
 */
export function OpenTimes({
  entries,
  slots,
  now,
  progress,
  problem,
  onOpen,
  onStop,
  onBack,
}: {
  entries: readonly DayEntry[];
  slots: readonly AppointmentSlot[];
  /** The present as "2027-01-15T14:00" in Berlin. */
  now: string;
  progress?: OpeningProgress;
  problem?: string;
  onOpen: (slots: PlannedSlot[]) => void;
  onStop: () => void;
  onBack: () => void;
}) {
  const { language, t } = useAdminLanguage();
  const today = now.slice(0, 10);
  const [plan, setPlan] = useState(() => firstPlan(entries, today));
  const change = (values: Partial<Plan>) => setPlan(current => ({ ...current, ...values }));
  const spans = useRef<HTMLUListElement>(null);
  const minute = now.slice(0, 16);
  const result = useMemo(() => planSlots(plan, entries, minute), [plan, entries, minute]);
  const [first] = result.slots,
    last = result.slots.at(-1);
  const planned = useMemo(
    () => [
      ...slots.map(slot => ({ ...slot, wall: "" })),
      // The planned times as if they were open. Berlin has a whole number of hours, so the offset of the day is enough.
      ...result.slots.map(slot => ({ id: slot.time, start: berlin(slot.time), minutes: slot.minutes })),
    ],
    [slots, result.slots],
  );
  const reversed = plan.spans.some(span => span.from && span.to && minutesOf(span.to) <= minutesOf(span.from));
  const spoken = (slot: PlannedSlot) =>
    t("{p1} um {p2}", { p1: spokenDay(slot.time.slice(0, 10), today, language), p2: slot.time.slice(11) });
  return (
    <>
      <button type="button" className={styles.back} onClick={onBack}>
        <ChevronLeft size={20} strokeWidth={1.8} aria-hidden="true" />
        {t("Termine")}
      </button>
      <AreaHead title={t("Zeiten freigeben")}>
        <p>{t("Legen Sie einmal fest, wann Sie da sind. Gäste können die Zeiten danach sofort buchen.")}</p>
      </AreaHead>
      <div className={styles.layout}>
        <form
          className={styles.plan}
          onSubmit={event => {
            event.preventDefault();
            if (result.slots.length && !progress) onOpen(result.slots);
          }}
        >
          <fieldset disabled={Boolean(progress)}>
            <legend>{t("An diesen Tagen")}</legend>
            <div className={styles.weekdays}>
              {Array.from({ length: 7 }, (_, index) => {
                // 4 January 2027 is a Monday.
                const name = (weekday: "short" | "long") =>
                  dayText(addDays("2027-01-04", index), language, { weekday });
                const on = plan.weekdays.includes(index);
                return (
                  <button
                    key={index}
                    type="button"
                    aria-pressed={on}
                    aria-label={name("long")}
                    onClick={() =>
                      change({ weekdays: on ? plan.weekdays.filter(day => day !== index) : [...plan.weekdays, index] })
                    }
                  >
                    {name("short").replace(".", "")}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <fieldset disabled={Boolean(progress)}>
            <legend>{t("Von wann bis wann")}</legend>
            <ul ref={spans} className={styles.spans}>
              {plan.spans.map((span, index) => (
                <li key={index}>
                  <Input
                    type="time"
                    step={300}
                    required
                    aria-label={t("Von")}
                    value={span.from}
                    onChange={event =>
                      change({
                        spans: plan.spans.map((entry, at) =>
                          at === index ? { ...entry, from: event.target.value } : entry,
                        ),
                      })
                    }
                  />
                  <span aria-hidden="true">{t("bis")}</span>
                  <Input
                    type="time"
                    step={300}
                    required
                    aria-label={t("Bis")}
                    value={span.to}
                    onChange={event =>
                      change({
                        spans: plan.spans.map((entry, at) =>
                          at === index ? { ...entry, to: event.target.value } : entry,
                        ),
                      })
                    }
                  />
                  {plan.spans.length > 1 && (
                    <IconButton
                      label={t("Zeitraum {p1} bis {p2} entfernen", { p1: span.from, p2: span.to })}
                      onClick={() => change({ spans: plan.spans.filter((_, at) => at !== index) })}
                    >
                      <X size={18} strokeWidth={1.8} aria-hidden="true" />
                    </IconButton>
                  )}
                </li>
              ))}
            </ul>
            {plan.spans.length < 4 && (
              <Button
                variant="quiet"
                className={styles.more}
                onClick={() => {
                  const end = Math.max(...plan.spans.map(span => (span.to ? minutesOf(span.to) : 0)));
                  const from = Math.min(end + 60, 21 * 60);
                  change({ spans: [...plan.spans, { from: clockOf(from), to: clockOf(from + 120) }] });
                  requestAnimationFrame(() =>
                    spans.current?.querySelector<HTMLInputElement>("li:last-child input")?.focus(),
                  );
                }}
              >
                <Plus size={17} strokeWidth={1.8} aria-hidden="true" />
                {t("Nach einer Pause weiter")}
              </Button>
            )}
            {reversed && (
              <p className={styles.problem} role="alert">
                {t("Das Ende liegt vor dem Anfang.")}
              </p>
            )}
          </fieldset>
          <fieldset disabled={Boolean(progress)}>
            <legend>{t("So lange dauert ein Termin")}</legend>
            <Segments
              label={t("So lange dauert ein Termin")}
              value={String(plan.minutes)}
              options={withCurrent([15, 20, 30, 45, 60, 90], plan.minutes).map(value => ({
                value: String(value),
                label: String(value),
              }))}
              onChange={value => change({ minutes: Number(value) })}
            />
            <span className={styles.unit}>{t("Minuten")}</span>
          </fieldset>
          <fieldset disabled={Boolean(progress)}>
            <legend>{t("Luft zwischen zwei Terminen")}</legend>
            <Segments
              label={t("Luft zwischen zwei Terminen")}
              value={String(plan.pause)}
              options={withCurrent([0, 5, 10, 15, 30], plan.pause).map(value => ({
                value: String(value),
                label: value ? String(value) : t("Keine"),
              }))}
              onChange={value => change({ pause: Number(value) })}
            />
            <span className={styles.unit}>{t("Minuten")}</span>
          </fieldset>
          <div className={styles.pair}>
            <Field label={t("Ab")}>
              <Input
                type="date"
                required
                min={today}
                value={plan.start}
                onChange={event => event.target.value && change({ start: event.target.value })}
              />
            </Field>
            <fieldset disabled={Boolean(progress)}>
              <legend>{t("Für so viele Wochen")}</legend>
              <Segments
                label={t("Für so viele Wochen")}
                value={String(plan.weeks)}
                options={[1, 2, 4, 8, 12].map(value => ({ value: String(value), label: String(value) }))}
                onChange={value => change({ weeks: Number(value) })}
              />
            </fieldset>
          </div>
          <div className={styles.result}>
            <p>
              <strong>
                {!result.slots.length
                  ? t("Das ergibt noch keine neue Zeit.")
                  : result.slots.length === 1
                    ? t("Das ergibt eine Zeit, {p1}.", { p1: spoken(first) })
                    : t("Das ergibt {p1} Zeiten, die erste {p2}, die letzte {p3}.", {
                        p1: result.slots.length,
                        p2: spoken(first),
                        p3: spoken(last!),
                      })}
              </strong>
              {result.existing > 0 && (
                <span>
                  {result.existing === 1
                    ? t("Eine Zeit ist schon vergeben oder eingetragen und bleibt, wie sie ist.")
                    : t("{p1} Zeiten sind schon vergeben oder eingetragen und bleiben, wie sie sind.", {
                        p1: countWord(result.existing, language),
                      })}
                </span>
              )}
              {result.beyond > 0 && (
                <span>
                  {t("Mehr als 180 kommende Zeiten gehen nicht auf einmal, {p1} fallen am Ende weg.", {
                    p1: result.beyond,
                  })}
                </span>
              )}
            </p>
            {problem && (
              <p className={styles.problem} role="alert">
                {problem}
              </p>
            )}
            {progress ? (
              <div className={styles.running} role="status">
                <Ring value={progress.done / progress.all} size={22} />
                <span>{t("{p1} von {p2} freigegeben", { p1: progress.done, p2: progress.all })}</span>
                <Button onClick={onStop}>{t("Anhalten")}</Button>
              </div>
            ) : (
              <Button type="submit" variant="live" disabled={!result.slots.length || reversed}>
                {result.slots.length > 1
                  ? t("{p1} Zeiten freigeben", { p1: result.slots.length })
                  : t("Zeit freigeben")}
              </Button>
            )}
          </div>
        </form>
        <aside className={styles.aside}>
          <VisitorWindow
            slots={[...planned].sort((a, b) => a.start.localeCompare(b.start))}
            day={first?.time.slice(0, 10)}
            caption={t("So sehen Gäste Ihre Zeiten auf der Kontaktseite.")}
          />
        </aside>
      </div>
    </>
  );
}

/** The instant of a wall time in Berlin, for the preview only; the server decides the real one. */
function berlin(time: string) {
  const guess = new Date(time + ":00Z");
  const shown = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Berlin",
    dateStyle: "short",
    timeStyle: "short",
  }).format(guess);
  const offset = Date.parse(shown.replace(" ", "T") + ":00Z") - guess.getTime();
  return new Date(guess.getTime() - offset).toISOString();
}
