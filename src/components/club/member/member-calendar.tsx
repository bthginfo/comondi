"use client";

import { CalendarPlus, Check, ChevronLeft, ChevronRight, MapPin, X } from "lucide-react";
import { ViewTransition, type CSSProperties, type MouseEvent } from "react";
import {
  agendaWeeks,
  clubEvents,
  eventEnd,
  openQuestions,
  upcomingEvents,
  type AgendaDay,
  type ClubEvent,
} from "@/lib/club/agenda";
import {
  clubFormat,
  dayIndex,
  dayNoon,
  daysUntil,
  mondayOf,
  spokenCount,
  spokenDay,
  upperFirst,
} from "@/lib/club/clock";
import type { ClubMatch, ClubRsvp, ClubTeam, ClubTraining } from "@/lib/club/model";
import { placeHref } from "@/lib/club/names";
import { teamVariables } from "@/lib/club/palette";
import { wordStretch } from "@/lib/club/poster";
import { MemberScreen, MemberSection } from "./member-screen";
import {
  MemberEmpty,
  clubDate,
  clubTime,
  useMemberTimeZone,
  useUnsentAnswer,
  type MemberLanguage,
} from "./member-shared";

/** False: the tap came right after another one for the same training and does not count. */
export type RsvpHandler = (training: ClubTraining, response: ClubRsvp | null, from?: DOMRect) => boolean;
export type EventContext = {
  teams: ClubTeam[];
  teamIds: string[];
  now: number;
  language: MemberLanguage;
  onRsvp: RsvpHandler;
  onOpen: (event: ClubEvent) => void;
};

export function memberTeamStyle(color?: string): CSSProperties {
  return teamVariables(color) as CSSProperties;
}

/** The time of an event is the same object in every list and on its own poster. */
export const eventTransitionName = (id: string) => "club-event-" + id.replace(/[^\w-]/gu, "-");
export const eventHref = (event: Pick<ClubEvent, "kind" | "id">) => `/members#${event.kind}-${event.id}`;

export const responseText = (response: ClubRsvp, language: MemberLanguage) =>
  ({
    yes: ["Du bist dabei", "You’re in"],
    no: ["Du bist nicht dabei", "You’re out"],
    maybe: ["Vielleicht dabei", "Maybe in"],
  })[response][language === "en" ? 1 : 0];

export function CalendarFile({
  kind,
  id,
  language,
}: {
  kind: "training" | "match";
  id: string;
  language: MemberLanguage;
}) {
  return (
    <a
      href={`/api/club/calendar?kind=${kind}&event=${encodeURIComponent(id)}`}
      download
      className="club-member-button club-member-event-export"
    >
      <CalendarPlus size={18} aria-hidden="true" />
      {language === "en" ? "Add to my calendar" : "In meinen Kalender"}
    </a>
  );
}

export function PlaceLink({ place, language }: { place: string; language: MemberLanguage }) {
  const href = placeHref(place);
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="club-member-button">
      <MapPin size={18} aria-hidden="true" />
      {language === "en" ? "Get directions" : "Weg zeigen"}
      <span className="club-member-sr">{language === "en" ? " (opens the map)" : " (öffnet die Karte)"}</span>
    </a>
  );
}

/** Yes and no as two round controls at the end of a row. A second tap takes the answer back. */
export function EventAnswer({
  training,
  label,
  language,
  onRsvp,
}: {
  training: ClubTraining;
  label: string;
  language: MemberLanguage;
  onRsvp: RsvpHandler;
}) {
  const english = language === "en";
  return (
    <div
      className="club-member-event-answer"
      role="group"
      aria-label={(english ? "Your reply: " : "Rückmeldung: ") + label}
    >
      {(
        [
          ["yes", english ? "I’m in" : "Dabei", Check],
          ["no", english ? "I’m out" : "Nicht dabei", X],
        ] as const
      ).map(([value, name, Icon]) => (
        <button
          key={value}
          type="button"
          data-response={value}
          aria-pressed={training.response === value}
          aria-label={name}
          title={name}
          onClick={() => onRsvp(training, training.response === value ? null : value)}
        >
          <Icon size={20} strokeWidth={2.4} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}

export function MatchScore({ match, language }: { match: ClubMatch; language: MemberLanguage }) {
  return (
    <strong
      className="club-member-score"
      data-outcome={Math.sign((match.ourScore ?? 0) - (match.theirScore ?? 0))}
      aria-label={
        language === "en"
          ? `Score ${match.ourScore} to ${match.theirScore}`
          : `Ergebnis ${match.ourScore} zu ${match.theirScore}`
      }
    >
      {match.ourScore}:{match.theirScore}
    </strong>
  );
}

/** "Heute", "Morgen", "Di", "5. Jan." for the narrow column in front of an entry. */
function shortDay(value: string, now: number, language: MemberLanguage, zone: string) {
  const days = daysUntil(value, now, zone);
  if (days === 0) return language === "en" ? "Today" : "Heute";
  if (days === 1) return language === "en" ? "Tomorrow" : "Morgen";
  return clubFormat(
    value,
    language,
    days > 0 && days < 7 ? { weekday: "short" } : { day: "numeric", month: "short" },
    zone,
  ).replace(/^(\p{L}{2})\.$/u, "$1");
}

const hasScore = (match: ClubMatch) => match.status === "final" && match.ourScore !== null && match.theirScore !== null;

/** Long words get narrower letters first and a hyphen second. Titles are written in the language of the club. */
export function EventTitle({ text, own, language }: { text: string; own: boolean; language: MemberLanguage }) {
  const stretch = wordStretch(text, 10);
  return (
    <strong lang={own ? "de" : language} style={stretch ? { fontStretch: stretch + "%" } : undefined}>
      {text}
    </strong>
  );
}

/** One entry of a list. With `day` it carries its own day, for lists without a margin of dates. */
export function EventRow({
  event,
  teams,
  teamIds,
  now,
  language,
  onRsvp,
  onOpen,
  day: dated = false,
}: EventContext & { event: ClubEvent; day?: boolean }) {
  const english = language === "en";
  const zone = useMemberTimeZone();
  const team = teams.find(entry => entry.id === event.teamId);
  const training = event.kind === "training" ? event.value : undefined;
  const match = event.kind === "match" ? event.value : undefined;
  const cancelled = match?.status === "cancelled";
  const final = Boolean(match && hasScore(match));
  const asks = Boolean(training && teamIds.includes(event.teamId) && Date.parse(event.startsAt) > now);
  const running = !final && !cancelled && Date.parse(event.startsAt) <= now && eventEnd(event) > now;
  const title = training ? training.title : (english ? "vs " : "gegen ") + match!.opponent;
  const place = training ? training.location : match!.venue;
  const day = spokenDay(event.startsAt, now, language, zone);
  const unsent = useUnsentAnswer(training?.id);
  const details = [
    match && !final ? (match.home ? (english ? "Home" : "Heimspiel") : english ? "Away" : "Auswärts") : "",
    teams.length > 1 ? team?.name : "",
    place,
  ].filter(Boolean);
  const answered = training?.response
    ? responseText(training.response, language)
    : unsent
      ? english
        ? "Reply taken back"
        : "Antwort zurückgenommen"
      : "";
  const state = cancelled
    ? english
      ? "Called off"
      : "Abgesagt"
    : running
      ? english
        ? "On now"
        : "Läuft gerade"
      : answered + (unsent ? (english ? ", not delivered yet" : ", noch nicht angekommen") : "");
  return (
    <div
      className="club-member-event"
      data-kind={event.kind}
      data-response={training?.response ?? (asks ? "open" : undefined)}
      data-cancelled={cancelled || undefined}
      data-team-paint
      style={memberTeamStyle(team?.color)}
    >
      <a
        className="club-member-event-main"
        href={eventHref(event)}
        onClick={click => {
          if (click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return;
          click.preventDefault();
          onOpen(event);
        }}
      >
        <span className="club-member-event-when">
          {dated && <span>{shortDay(event.startsAt, now, language, zone)}</span>}
          <ViewTransition name={eventTransitionName(event.id)} default="none" share="club-event">
            <time dateTime={event.startsAt}>{clubTime(event.startsAt, language, zone)}</time>
          </ViewTransition>
        </span>
        <span className="club-member-event-copy">
          <EventTitle text={title} own={Boolean(training)} language={language} />
          {details.length > 0 && <span>{details.join(", ")}</span>}
          {state && <span className="club-member-event-state">{state}</span>}
        </span>
      </a>
      {asks && training && (
        <EventAnswer
          training={training}
          label={`${training.title} ${day}, ${clubTime(event.startsAt, language, zone)}`}
          language={language}
          onRsvp={onRsvp}
        />
      )}
      {match && final && <MatchScore match={match} language={language} />}
    </div>
  );
}

/** One day of an agenda: its number stands large at the edge, so a week can be read down the margin. */
export function AgendaDayRow({ day, today, ...context }: EventContext & { day: AgendaDay; today: number }) {
  const { language } = context;
  const noon = dayNoon(day.index);
  const isToday = day.index === today;
  const weekday = isToday
    ? language === "en"
      ? "Today"
      : "Heute"
    : clubFormat(noon, language, { weekday: "short" }, "UTC").replace(/\.$/u, "");
  return (
    <li className="club-member-day" data-today={isToday || undefined}>
      <h4 className="club-member-day-date">
        <span className="club-member-sr">
          {clubFormat(noon, language, { weekday: "long", day: "numeric", month: "long" }, "UTC")}
        </span>
        <span aria-hidden="true">{weekday}</span>
        <strong aria-hidden="true">{clubFormat(noon, language, { day: "numeric" }, "UTC")}</strong>
      </h4>
      <div className="club-member-day-events">
        {day.events.map(event => (
          <EventRow key={event.kind + event.id} event={event} {...context} />
        ))}
      </div>
    </li>
  );
}

function weekTitle(offset: number, monday: number, language: MemberLanguage) {
  if (offset === 0) return language === "en" ? "This week" : "Diese Woche";
  if (offset === 1) return language === "en" ? "Next week" : "Nächste Woche";
  if (offset === -1) return language === "en" ? "Last week" : "Letzte Woche";
  const from = dayNoon(monday),
    to = dayNoon(monday + 6);
  const sameMonth =
    clubFormat(from, "de", { month: "numeric" }, "UTC") === clubFormat(to, "de", { month: "numeric" }, "UTC");
  const start = clubFormat(from, language, sameMonth ? { day: "numeric" } : { day: "numeric", month: "short" }, "UTC");
  const end = clubFormat(to, language, { day: "numeric", month: sameMonth ? "long" : "short" }, "UTC");
  return language === "en" ? `${start} to ${end}` : `${start}${sameMonth ? "." : ""} bis ${end}`;
}

export function MemberAgenda({ events, ...context }: EventContext & { events: readonly ClubEvent[] }) {
  const zone = useMemberTimeZone();
  const today = dayIndex(context.now, zone);
  return (
    <div className="club-member-weeks">
      {agendaWeeks(events, context.now, zone).map(week => (
        <section key={week.monday} className="club-member-week">
          <h2>{weekTitle(week.offset, week.monday, context.language)}</h2>
          <ol role="list">
            {week.days.map(day => (
              <AgendaDayRow key={day.index} day={day} today={today} {...context} />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

function MonthSheet({
  events,
  now,
  language,
  chosen,
  onChoose,
  month,
  onMonth,
}: {
  events: readonly ClubEvent[];
  now: number;
  language: MemberLanguage;
  chosen?: number;
  onChoose: (day?: number) => void;
  month: Date;
  onMonth: (month: number) => void;
}) {
  const english = language === "en";
  const zone = useMemberTimeZone();
  const today = dayIndex(now, zone);
  const year = month.getUTCFullYear();
  const monthIndex = month.getUTCMonth();
  const first = Math.round(Date.UTC(year, monthIndex, 1) / 86_400_000);
  const last = Math.round(Date.UTC(year, monthIndex + 1, 0) / 86_400_000);
  const start = mondayOf(first);
  const cells = Array.from({ length: Math.ceil((last - start + 1) / 7) * 7 }, (_, index) => start + index);
  const byDay = new Map<number, ClubEvent[]>();
  for (const event of events) {
    const index = dayIndex(event.startsAt, zone);
    if (index >= first && index <= last) byDay.set(index, [...(byDay.get(index) ?? []), event]);
  }
  const shift = (amount: number) => onMonth(Date.UTC(year, monthIndex + amount, 1, 12));
  return (
    <section className="club-member-month" aria-label={english ? "Month" : "Monat"}>
      <div className="club-member-month-head">
        <h2 aria-live="polite">{clubFormat(month.getTime(), language, { month: "long", year: "numeric" }, "UTC")}</h2>
        <button
          type="button"
          className="club-member-icon-button"
          aria-label={english ? "Previous month" : "Vorheriger Monat"}
          onClick={() => shift(-1)}
        >
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="club-member-icon-button"
          aria-label={english ? "Next month" : "Nächster Monat"}
          onClick={() => shift(1)}
        >
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      </div>
      <div className="club-member-month-grid">
        {Array.from({ length: 7 }, (_, index) => (
          <span key={index} className="club-member-weekday" aria-hidden="true">
            {clubFormat(dayNoon(start + index), language, { weekday: "short" }, "UTC").replace(/\.$/u, "")}
          </span>
        ))}
        {cells.map(index => {
          if (index < first || index > last) return <span key={index} aria-hidden="true" />;
          const list = byDay.get(index) ?? [];
          const number = clubFormat(dayNoon(index), language, { day: "numeric" }, "UTC");
          const current = index === today ? ("date" as const) : undefined;
          if (!list.length)
            return (
              <span key={index} className="club-member-month-day" aria-current={current}>
                {number}
              </span>
            );
          const date = clubFormat(dayNoon(index), language, { weekday: "long", day: "numeric", month: "long" }, "UTC");
          return (
            <button
              type="button"
              key={index}
              className="club-member-month-day"
              aria-current={current}
              aria-pressed={chosen === index}
              aria-label={`${date}, ${list.length} ${english ? (list.length === 1 ? "event" : "events") : list.length === 1 ? "Termin" : "Termine"}`}
              onClick={() => onChoose(chosen === index ? undefined : index)}
            >
              {number}
              <span className="club-member-month-marks" aria-hidden="true">
                {list.slice(0, 3).map(event => (
                  <i key={event.kind + event.id} data-kind={event.kind} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <p className="club-member-month-legend" aria-hidden="true">
        <i data-kind="training" /> Training <i data-kind="match" /> {english ? "Match" : "Spiel"}
      </p>
    </section>
  );
}

/** What the calendar shows, kept by the portal, so the way back from an entry leads to the same place. */
export type CalendarLook = {
  mode: "agenda" | "month";
  scope: "mine" | "all";
  /** Noon of the first day of the shown month; empty is the current one. */
  month?: number;
  day?: number;
};

export function MemberCalendar({
  trainings,
  matches,
  look,
  onLook,
  ...context
}: EventContext & {
  trainings: ClubTraining[];
  matches: ClubMatch[];
  look: CalendarLook;
  onLook: (look: CalendarLook) => void;
}) {
  const { now, language, teamIds, teams } = context;
  const english = language === "en";
  const zone = useMemberTimeZone();
  const { mode, scope, day } = look;
  const month = new Date(look.month ?? dayNoon(dayIndex(now, zone)));
  const all = clubEvents({ trainings, matches });
  // Board and office see every team. Whoever plays in one starts with the own dates.
  const mixed = all.some(event => teamIds.includes(event.teamId)) && all.some(event => !teamIds.includes(event.teamId));
  const events = mixed && scope === "mine" ? all.filter(event => teamIds.includes(event.teamId)) : all;
  const ahead = upcomingEvents(events, now);
  const open = openQuestions(events, teamIds, now).length;
  const monthKey = month.getUTCFullYear() * 12 + month.getUTCMonth();
  const inMonth = events.filter(event => {
    const index = dayIndex(event.startsAt, zone);
    if (day !== undefined) return index === day;
    const date = new Date(dayNoon(index));
    return date.getUTCFullYear() * 12 + date.getUTCMonth() === monthKey;
  });
  const shown = mode === "agenda" ? ahead : inMonth;
  const title = open
    ? english
      ? `${open} ${open === 1 ? "reply" : "replies"} still open`
      : `Noch ${open === 1 ? "eine Antwort" : spokenCount(open, "de") + " Antworten"} offen`
    : ahead.length
      ? teamIds.length
        ? english
          ? "All replies given"
          : "Alles beantwortet"
        : english
          ? "What’s on in the club"
          : "Was im Verein ansteht"
      : english
        ? "Nothing planned"
        : "Gerade steht nichts an";

  return (
    <MemberScreen
      view="calendar"
      title={title}
      aside={
        <div className="club-member-segments" role="group" aria-label={english ? "Calendar view" : "Kalenderansicht"}>
          <button type="button" aria-pressed={mode === "agenda"} onClick={() => onLook({ mode: "agenda", scope })}>
            {english ? "List" : "Liste"}
          </button>
          <button type="button" aria-pressed={mode === "month"} onClick={() => onLook({ mode: "month", scope })}>
            {english ? "Month" : "Monat"}
          </button>
        </div>
      }
    >
      {mixed && (
        <div className="club-member-filter" role="group" aria-label={english ? "Whose dates" : "Wessen Termine"}>
          <button type="button" aria-pressed={scope === "mine"} onClick={() => onLook({ ...look, scope: "mine" })}>
            {teams.filter(team => teamIds.includes(team.id)).length === 1
              ? teams.find(team => teamIds.includes(team.id))?.name
              : english
                ? "My teams"
                : "Meine Teams"}
          </button>
          <button type="button" aria-pressed={scope === "all"} onClick={() => onLook({ ...look, scope: "all" })}>
            {english ? "Whole club" : "Ganzer Verein"}
          </button>
        </div>
      )}
      <div className="club-member-calendar" data-mode={mode}>
        {mode === "month" && (
          <MonthSheet
            events={events}
            now={now}
            language={language}
            chosen={day}
            onChoose={next => onLook({ ...look, day: next })}
            month={month}
            onMonth={next => onLook({ mode, scope, month: next })}
          />
        )}
        {shown.length ? (
          <MemberAgenda events={shown} {...context} />
        ) : (
          <MemberEmpty
            title={
              mode === "month"
                ? english
                  ? "Nothing in this month"
                  : "In diesem Monat steht nichts an"
                : english
                  ? "No dates yet"
                  : "Noch keine Termine"
            }
            description={
              english
                ? "As soon as a coach enters a training or a match, it appears here."
                : "Sobald ein Trainer ein Training oder ein Spiel einträgt, steht es hier."
            }
          />
        )}
      </div>
      {ahead.length > 0 && (
        <div className="club-member-sheet-foot">
          <a href="/api/club/calendar" download className="club-member-button">
            <CalendarPlus size={18} aria-hidden="true" />
            {english ? "All dates to my calendar" : "Alle Termine in meinen Kalender"}
          </a>
          <p>
            {english
              ? "You get a file your calendar app can open. Later changes are not transferred."
              : "Du bekommst eine Datei für deine Kalender-App. Spätere Änderungen kommen dort nicht an."}
          </p>
        </div>
      )}
    </MemberScreen>
  );
}

/** Two lines as they stand on every fixture list: the home team first, the own team set bold. */
export function MatchCard({
  match,
  team,
  language,
  now,
  onOpen,
}: {
  match: ClubMatch;
  team?: ClubTeam;
  language: MemberLanguage;
  now: number;
  onOpen: (event: ClubEvent) => void;
}) {
  const english = language === "en";
  const zone = useMemberTimeZone();
  const scored = hasScore(match);
  const cancelled = match.status === "cancelled";
  const days = daysUntil(match.startsAt, now, zone);
  const when =
    days === 0 || days === 1
      ? spokenDay(match.startsAt, now, language, zone)
      : clubDate(match.startsAt, language, { weekday: "short", day: "numeric", month: "short" }, zone);
  const own = { name: team?.name ?? (english ? "Us" : "Wir"), score: match.ourScore, own: true };
  const other = { name: match.opponent, score: match.theirScore, own: false };
  const event: ClubEvent = {
    kind: "match",
    id: match.id,
    startsAt: match.startsAt,
    teamId: match.teamId,
    value: match,
  };
  return (
    <a
      className="club-member-match"
      href={eventHref(event)}
      data-cancelled={cancelled || undefined}
      data-team-paint
      style={memberTeamStyle(team?.color)}
      onClick={(click: MouseEvent) => {
        if (click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return;
        click.preventDefault();
        onOpen(event);
      }}
    >
      <span className="club-member-match-when">
        <span>{when}</span>
        {scored ? null : (
          <ViewTransition name={eventTransitionName(match.id)} default="none" share="club-event">
            <time dateTime={match.startsAt}>{clubTime(match.startsAt, language, zone)}</time>
          </ViewTransition>
        )}
        {cancelled && <em>{english ? "Called off" : "Abgesagt"}</em>}
      </span>
      <span className="club-member-match-sides">
        {(match.home ? [own, other] : [other, own]).map(side => (
          <span key={String(side.own)} data-own={side.own || undefined}>
            <span>{side.name}</span>
            {scored && <strong>{side.score}</strong>}
          </span>
        ))}
      </span>
      {!scored && match.venue && <span className="club-member-match-venue">{match.venue}</span>}
    </a>
  );
}

export function MatchList({
  matches,
  teams,
  now,
  language,
  onOpen,
}: {
  matches: ClubMatch[];
  teams: ClubTeam[];
  now: number;
  language: MemberLanguage;
  onOpen: (event: ClubEvent) => void;
}) {
  const english = language === "en";
  const zone = useMemberTimeZone();
  const byTime = (a: ClubMatch, b: ClubMatch) => Date.parse(a.startsAt) - Date.parse(b.startsAt);
  const open = matches.filter(match => match.status !== "final").sort(byTime);
  // A match from last week without a result is no upcoming match any more.
  const ahead = open.filter(match => Date.parse(match.startsAt) > now - 3 * 3_600_000);
  const final = matches.filter(match => match.status === "final").sort((a, b) => byTime(b, a));
  const next = ahead.find(match => match.status === "scheduled");
  const list = (items: ClubMatch[]) => (
    <div className="club-member-matches">
      {items.map(match => (
        <MatchCard
          key={match.id}
          match={match}
          team={teams.find(team => team.id === match.teamId)}
          now={now}
          language={language}
          onOpen={onOpen}
        />
      ))}
    </div>
  );
  return (
    <MemberScreen
      view="scores"
      title={
        next
          ? (english ? "Next up: " : "Als Nächstes ") + (english ? "" : "gegen ") + next.opponent
          : final.length
            ? english
              ? "The season so far"
              : "Die Saison bis jetzt"
            : english
              ? "No matches yet"
              : "Noch keine Spiele"
      }
      intro={
        next
          ? upperFirst(spokenDay(next.startsAt, now, language, zone)) +
            (english ? " at " : " um ") +
            clubTime(next.startsAt, language, zone)
          : undefined
      }
    >
      <div className="club-member-columns">
        <MemberSection title={english ? "Fixtures" : "Nächste Spiele"}>
          {ahead.length ? (
            list(ahead)
          ) : (
            <MemberEmpty
              title={english ? "No fixtures" : "Kein Spiel angesetzt"}
              description={
                english ? "New matches of your teams appear here." : "Neue Spiele deiner Teams erscheinen hier."
              }
            />
          )}
        </MemberSection>
        <MemberSection title={english ? "Results" : "Ergebnisse"}>
          {final.length ? (
            list(final)
          ) : (
            <MemberEmpty
              title={english ? "No results yet" : "Noch kein Ergebnis"}
              description={
                english
                  ? "After the first match the score appears here."
                  : "Nach dem ersten Spiel steht der Endstand hier."
              }
            />
          )}
        </MemberSection>
      </div>
    </MemberScreen>
  );
}
