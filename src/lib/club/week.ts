import { clubEvents, MATCH_LENGTH, type ClubEvent } from "./agenda";
import {
  CLUB_TIME_ZONE,
  clockTime,
  clubFormat,
  dayIndex,
  daysUntil,
  spokenCount,
  spokenDay,
  upperFirst,
  type ClubLanguage,
} from "./clock";
import type { ClubInvite, ClubMatch, ClubTeam, ClubTraining, ClubWorkspace } from "./model";
import { clubAttention, teamOnWebsite, trainingReadiness } from "./records";

/**
 * "This week in the club": the next seven days with what every entry still needs, one sentence about it, and exactly
 * one next step. The other areas get a title in the same voice. Everything is calculated from the workspace and
 * follows the club's clock.
 */

/** What an entry still needs, the most urgent first. */
export type ClubGap =
  { kind: "result" } | { kind: "coach" } | { kind: "place" } | { kind: "answers"; open: number; total: number };

export type ClubWeekEntry = { event: ClubEvent; gaps: ClubGap[]; going?: { yes: number; total: number } };
export type ClubWeekDay = { index: number; offset: number; entries: ClubWeekEntry[] };

/** Somebody has to do something. `rank` decides which of them is the next step. */
export type ClubTask = { rank: number } & (
  | { kind: "result"; match: ClubMatch }
  | { kind: "answers"; training: ClubTraining; open: number; total: number }
  | { kind: "people" }
  | { kind: "coach"; team: ClubTeam }
  | { kind: "renew"; invite: ClubInvite }
  | { kind: "publish"; match: ClubMatch }
  | { kind: "invited"; invites: ClubInvite[] }
);

/** What the signed-in person may do; the administration knows it from the role. */
export type ClubReach = { wide: boolean; manages: (teamId: string) => boolean };

const starts = (entry: { startsAt: string }) => Date.parse(entry.startsAt);
export const matchOver = (match: ClubMatch, now: number) => starts(match) + MATCH_LENGTH <= now;
const uncoached = (team: ClubTeam | undefined) => team !== undefined && !team.managerIds.length;

function gapsOf(event: ClubEvent, workspace: ClubWorkspace, now: number): ClubWeekEntry {
  const gaps: ClubGap[] = [];
  if (event.kind === "match") {
    const { value: match } = event;
    if (match.status === "scheduled") {
      if (matchOver(match, now)) gaps.push({ kind: "result" });
      else if (!match.venue) gaps.push({ kind: "place" });
    }
    return { event, gaps };
  }
  const { value: training } = event;
  if (starts(training) <= now) return { event, gaps };
  if (uncoached(workspace.teams.find(team => team.id === training.teamId))) gaps.push({ kind: "coach" });
  if (!training.location) gaps.push({ kind: "place" });
  if (!training.attendance) return { event, gaps };
  const { counts, total } = trainingReadiness(workspace, training);
  if (counts.awaiting) gaps.push({ kind: "answers", open: counts.awaiting, total });
  return { event, gaps, going: total ? { yes: counts.yes, total } : undefined };
}

/** Today and the six days after it. Days without an entry stay in the row: free days are news as well. */
export function clubWeek(workspace: ClubWorkspace, now: number, timeZone = CLUB_TIME_ZONE): ClubWeekDay[] {
  const today = dayIndex(now, timeZone);
  const days = Array.from({ length: 7 }, (_, offset): ClubWeekDay => ({ index: today + offset, offset, entries: [] }));
  for (const event of clubEvents(workspace)) {
    const day = days[dayIndex(event.startsAt, timeZone) - today];
    day?.entries.push(gapsOf(event, workspace, now));
  }
  return days;
}

export function clubTasks(
  workspace: ClubWorkspace,
  { wide, manages }: ClubReach,
  now: number,
  timeZone = CLUB_TIME_ZONE,
): ClubTask[] {
  const { capabilities, teams, trainings } = workspace;
  if (!capabilities.manage) return [];
  const { missingResults, unpublishedResults, expiredInvites, pendingInvites } = clubAttention(workspace, now);
  const tasks: ClubTask[] = [];
  for (const match of missingResults) if (manages(match.teamId)) tasks.push({ rank: 1, kind: "result", match });
  const next = trainings
    .filter(training => training.attendance && manages(training.teamId) && starts(training) > now)
    .sort((a, b) => starts(a) - starts(b));
  const asked = new Set<string>();
  for (const training of next) {
    // Only the next training of a team is worth asking for. Nobody answers for a day in three weeks.
    if (asked.has(training.teamId) || daysUntil(training.startsAt, now, timeZone) > 6) continue;
    asked.add(training.teamId);
    const { counts, total } = trainingReadiness(workspace, training);
    const today = daysUntil(training.startsAt, now, timeZone) === 0;
    if (counts.awaiting) tasks.push({ rank: today ? 2 : 7, kind: "answers", training, open: counts.awaiting, total });
  }
  if (capabilities.invite && teams.length && !clubStart(workspace)[1].done) tasks.push({ rank: 3, kind: "people" });
  if (wide) for (const team of teams) if (uncoached(team)) tasks.push({ rank: 4, kind: "coach", team });
  for (const invite of expiredInvites) tasks.push({ rank: 5, kind: "renew", invite });
  for (const match of unpublishedResults) {
    // A result may stay in the club on purpose. It is only worth a word where this team shows matches on the website.
    if (
      teamOnWebsite(workspace, match.teamId) &&
      manages(match.teamId) &&
      daysUntil(match.startsAt, now, timeZone) > -14
    )
      tasks.push({ rank: 6, kind: "publish", match });
  }
  if (pendingInvites.length) tasks.push({ rank: 8, kind: "invited", invites: pendingInvites });
  return tasks.sort((a, b) => a.rank - b.rank);
}

type Spoken = { now: number; language: ClubLanguage; timeZone?: string };

/** The first half of the headline: what lies ahead. */
function ahead(week: readonly ClubWeekDay[], { now, language, timeZone }: Spoken) {
  const english = language === "en";
  const events = week.flatMap(day => day.entries.map(entry => ({ offset: day.offset, event: entry.event })));
  const open = events.filter(({ event }) =>
    event.kind === "match"
      ? event.value.status === "scheduled" && !matchOver(event.value, now)
      : Date.parse(event.value.endsAt) > now,
  );
  const matches = open.filter(({ event }) => event.kind === "match");
  if (matches.length) {
    const day = matches.filter(({ offset }) => offset === matches[0].offset).map(({ event }) => event);
    const when = upperFirst(spokenDay(day[0].startsAt, now, language, timeZone));
    const [first] = day;
    if (day.length === 1 && first.kind === "match")
      return english ? `${when} you play ${first.value.opponent}.` : `${when} geht es gegen ${first.value.opponent}.`;
    const teams = new Set(day.map(event => event.teamId)).size;
    if (teams < day.length)
      return english
        ? `${when} there are ${spokenCount(day.length, "en")} matches.`
        : `${when} stehen ${spokenCount(day.length, "de")} Spiele an.`;
    return english
      ? `${when} ${spokenCount(teams, "en")} teams play.`
      : `${when} spielen ${spokenCount(teams, "de")} Teams.`;
  }
  if (open.length === 1) {
    const when = upperFirst(spokenDay(open[0].event.startsAt, now, language, timeZone));
    return english ? `${when} there is one training.` : `${when} ist ein Training.`;
  }
  if (open.length)
    return english
      ? `${upperFirst(spokenCount(open.length, "en"))} training sessions this week.`
      : `Diese Woche stehen ${spokenCount(open.length, "de")} Trainings an.`;
  return english ? "Nothing is planned this week." : "Diese Woche ist nichts geplant.";
}

/** The second half: what is missing most. */
function missing(tasks: readonly ClubTask[], { now, language, timeZone }: Spoken) {
  const [first] = tasks;
  if (!first) return language === "en" ? "Everything is done." : "Alles ist erledigt.";
  const same = tasks.filter(task => task.rank === first.rank).length;
  const count = (value: number, one: string) => upperFirst(spokenCount(value, language, one));
  switch (first.kind) {
    case "result":
      if (language === "en") return same === 1 ? "One result is missing." : `${count(same, "")} results are missing.`;
      return same === 1 ? "Ein Ergebnis fehlt." : `${count(same, "")} Ergebnisse fehlen.`;
    case "answers": {
      const day = spokenDay(first.training.startsAt, now, language, timeZone).replace(/^(?:am|on) /u, "");
      const open = spokenCount(first.open, language, "eine");
      if (language === "en") return `${upperFirst(open)} ${first.open === 1 ? "reply" : "replies"} missing for ${day}.`;
      return first.open === 1 ? `Für ${day} fehlt noch eine Antwort.` : `Für ${day} fehlen noch ${open} Antworten.`;
    }
    case "people":
      return language === "en" ? "Nobody has been invited yet." : "Noch ist niemand eingeladen.";
    case "coach":
      if (language === "en") return same === 1 ? "One team has no coach." : `${count(same, "")} teams have no coach.`;
      return same === 1 ? "Ein Team hat keinen Trainer." : `${count(same, "")} Teams haben keinen Trainer.`;
    case "renew":
      if (language === "en")
        return same === 1 ? "One invitation has expired." : `${count(same, "")} invitations have expired.`;
      return same === 1 ? "Eine Einladung ist abgelaufen." : `${count(same, "")} Einladungen sind abgelaufen.`;
    case "publish":
      if (language === "en")
        return same === 1 ? "One result isn’t online yet." : `${count(same, "")} results aren’t online yet.`;
      return same === 1
        ? "Ein Ergebnis ist noch nicht online."
        : `${count(same, "")} Ergebnisse sind noch nicht online.`;
    case "invited": {
      const { length } = first.invites;
      if (language === "en")
        return length === 1 ? "One invitation is open." : `${count(length, "")} invitations are open.`;
      return length === 1 ? "Eine Einladung ist offen." : `${count(length, "")} Einladungen sind offen.`;
    }
  }
}

/** "Am Samstag spielen drei Teams. Ein Ergebnis fehlt." */
export const weekHeadline = (week: readonly ClubWeekDay[], tasks: readonly ClubTask[], spoken: Spoken) =>
  ahead(week, spoken) + " " + missing(tasks, spoken);

/** One task as a sentence and the button that settles it. */
export function taskText(
  task: ClubTask,
  { teams }: Pick<ClubWorkspace, "teams">,
  { now, language, timeZone }: Spoken,
): { text: string; action: string } {
  const t = (de: string, en: string) => (language === "en" ? en : de);
  const team = (id: string) => teams.find(entry => entry.id === id)?.name ?? "";
  const day = (value: string) => {
    const days = -daysUntil(value, now, timeZone);
    if (days < 2) return spokenDay(value, now, language, timeZone);
    // "am Sonntag" is the one just gone; older ones need the date.
    const format = days < 7 ? ({ weekday: "long" } as const) : ({ day: "numeric", month: "long" } as const);
    return t("am ", "on ") + clubFormat(value, language, format, timeZone);
  };
  switch (task.kind) {
    case "result":
      return {
        text: t(
          `${team(task.match.teamId)} gegen ${task.match.opponent} ${day(task.match.startsAt)}: Wie\u00a0ging\u00a0es\u00a0aus?`,
          `${team(task.match.teamId)} v ${task.match.opponent} ${day(task.match.startsAt)}: how\u00a0did\u00a0it\u00a0end?`,
        ),
        action: t("Ergebnis eintragen", "Enter the result"),
      };
    case "answers": {
      const { training, open, total } = task;
      const when = day(training.startsAt) + t(" um ", " at ") + clockTime(training.startsAt, language, timeZone);
      return {
        text: t(
          `${team(training.teamId)}, ${training.title} ${when}: ${open}\u00a0von\u00a0${total} ${open === 1 ? "hat" : "haben"} noch nicht geantwortet.`,
          `${team(training.teamId)}, ${training.title} ${when}: ${open}\u00a0of\u00a0${total} ${open === 1 ? "hasn’t" : "haven’t"} replied yet.`,
        ),
        action: t("Ansehen, wer fehlt", "See who is missing"),
      };
    }
    case "people":
      return {
        text: t(
          "Lade die Leute ein, die trainieren und spielen. Sie antworten dann vom Handy aus.",
          "Invite the people who train and play. They reply from their phones.",
        ),
        action: t("Person einladen", "Invite someone"),
      };
    case "coach":
      return {
        text: t(`${task.team.name} hat noch keinen Trainer.`, `${task.team.name} has no coach yet.`),
        action: t("Trainer festlegen", "Choose a coach"),
      };
    case "renew":
      return {
        text: t(
          `Die Einladung an ${task.invite.name} ist abgelaufen.`,
          `The invitation for ${task.invite.name} has expired.`,
        ),
        action: t("Neu einladen", "Invite again"),
      };
    case "publish": {
      const { match } = task;
      return {
        text: t(
          `${team(match.teamId)} gegen ${match.opponent}, ${match.ourScore}:${match.theirScore}: steht noch nicht auf der Website.`,
          `${team(match.teamId)} v ${match.opponent}, ${match.ourScore}–${match.theirScore}: not on the website yet.`,
        ),
        action: t("Auf der Website zeigen", "Show on the website"),
      };
    }
    case "invited": {
      const [first, ...rest] = task.invites;
      return {
        text: rest.length
          ? t(
              `${first.name} und ${rest.length === 1 ? rest[0].name : spokenCount(rest.length, "de") + " weitere"} haben ihre Einladung noch nicht angenommen.`,
              `${first.name} and ${rest.length === 1 ? rest[0].name : spokenCount(rest.length, "en") + " more"} haven’t accepted their invitation yet.`,
            )
          : t(
              `${first.name} hat die Einladung noch nicht angenommen.`,
              `${first.name} hasn’t accepted the invitation yet.`,
            ),
        action: t("Einladungen ansehen", "See the invitations"),
      };
    }
  }
}

/** What is missing at one entry, as few words as fit under it. */
export function gapText(gap: ClubGap, language: ClubLanguage) {
  const t = (de: string, en: string) => (language === "en" ? en : de);
  switch (gap.kind) {
    case "result":
      return t("Ergebnis eintragen", "Enter the result");
    case "coach":
      return t("Trainer fehlt", "No coach");
    case "place":
      return t("Ort fehlt", "No venue");
    case "answers":
      return gap.open === 1
        ? t("1 Antwort offen", "1 reply open")
        : t(`${gap.open} Antworten offen`, `${gap.open} replies open`);
  }
}

/** The first steps of a new club. A step is done as soon as one entry of its kind exists. */
export type ClubStart = { step: "team" | "person" | "training" | "match"; done: boolean }[];
export function clubStart({ teams, people, invites, trainings, matches, actor }: ClubWorkspace): ClubStart {
  return [
    { step: "team", done: teams.length > 0 },
    { step: "person", done: invites.length > 0 || people.some(person => person.id !== actor.id) },
    { step: "training", done: trainings.length > 0 },
    { step: "match", done: matches.length > 0 },
  ];
}

/** The title of an area says how things stand there. The week has its own headline above. */
export function areaTitle(
  area: "people" | "teams" | "trainings" | "fixtures" | "news" | "tactics",
  workspace: ClubWorkspace,
  spoken: Spoken,
): string {
  const { now, language, timeZone } = spoken;
  const english = language === "en";
  const count = (value: number, one: string, many: string, article = "Eine") =>
    value === 1 ? `${english ? "One" : article} ${one}` : `${upperFirst(spokenCount(value, language))} ${many}`;
  const day = (value: string) => upperFirst(spokenDay(value, now, language, timeZone));
  switch (area) {
    case "people": {
      const { pendingInvites, expiredInvites } = clubAttention(workspace, now);
      // Invited people are named separately, and whoever has left is still listed but no longer counted.
      const active = workspace.people.filter(person => person.status === "active").length;
      const people = english ? count(active, "person", "people") : count(active, "Person", "Personen");
      const open = pendingInvites.length || expiredInvites.length;
      if (!open) return people;
      const state = pendingInvites.length ? (english ? "open" : "offen") : english ? "expired" : "abgelaufen";
      const invitations = english
        ? `${spokenCount(open, "en")} ${open === 1 ? "invitation" : "invitations"}`
        : `${spokenCount(open, "de", "eine")} ${open === 1 ? "Einladung" : "Einladungen"}`;
      return `${people}, ${invitations} ${state}`;
    }
    case "teams": {
      const { teams } = workspace;
      if (!teams.length) return english ? "No teams yet" : "Noch keine Teams";
      const all = english ? count(teams.length, "team", "teams") : count(teams.length, "Team", "Teams", "Ein");
      const missing = teams.filter(uncoached).length;
      if (!missing) return all;
      return english
        ? `${all}, ${teams.length === 1 ? "" : spokenCount(missing, "en") + " "}without a coach`
        : `${all}, ${teams.length === 1 ? "" : spokenCount(missing, "de", "eins") + " "}ohne Trainer`;
    }
    case "trainings": {
      const [next, ...later] = workspace.trainings
        .filter(training => Date.parse(training.endsAt) > now)
        .sort((a, b) => starts(a) - starts(b));
      if (!next) return english ? "No training planned" : "Kein Training geplant";
      if (daysUntil(next.startsAt, now, timeZone) > 0)
        return english
          ? `${day(next.startsAt)} is the next training`
          : `${day(next.startsAt)} ist das nächste Training`;
      const today = 1 + later.filter(training => daysUntil(training.startsAt, now, timeZone) === 0).length;
      if (english) return today === 1 ? "Training today" : `${upperFirst(spokenCount(today, "en"))} trainings today`;
      return today === 1 ? "Heute ist Training" : `Heute sind ${spokenCount(today, "de")} Trainings`;
    }
    case "fixtures": {
      const { matches } = workspace;
      const next = matches
        .filter(match => match.status === "scheduled" && !matchOver(match, now))
        .sort((a, b) => starts(a) - starts(b))[0];
      if (!matches.length) return english ? "No matches yet" : "Noch keine Spiele";
      const soon = matches.filter(
        match => match.status === "scheduled" && !matchOver(match, now) && daysUntil(match.startsAt, now, timeZone) < 7,
      ).length;
      const first = soon
        ? english
          ? count(soon, "match this week", "matches this week")
          : count(soon, "Spiel diese Woche", "Spiele diese Woche", "Ein")
        : !next
          ? english
            ? "No match planned"
            : "Kein Spiel geplant"
          : english
            ? `Next match ${spokenDay(next.startsAt, now, "en", timeZone)}`
            : `Nächstes Spiel ${spokenDay(next.startsAt, now, "de", timeZone)}`;
      const missing = clubAttention(workspace, now).missingResults.length;
      if (!missing) return first;
      const results = english
        ? `${spokenCount(missing, "en")} ${missing === 1 ? "result" : "results"} missing`
        : `${spokenCount(missing, "de")} ${missing === 1 ? "Ergebnis fehlt" : "Ergebnisse fehlen"}`;
      return `${first}, ${results}`;
    }
    case "news": {
      const published = workspace.news.filter(article => article.published).length;
      const drafts = workspace.news.length - published;
      if (!workspace.news.length) return english ? "No news yet" : "Noch keine Neuigkeiten";
      const draft = english
        ? `${spokenCount(drafts, "en")} ${drafts === 1 ? "draft" : "drafts"}`
        : `${spokenCount(drafts, "de")} ${drafts === 1 ? "Entwurf" : "Entwürfe"}`;
      if (!published) return upperFirst(draft);
      const news = english
        ? count(published, "piece of news", "pieces of news")
        : count(published, "Neuigkeit", "Neuigkeiten");
      return drafts ? `${news}, ${draft}` : news;
    }
    case "tactics": {
      const { length } = workspace.assignments;
      if (!length) return english ? "No plays assigned yet" : "Noch keine Taktik zugewiesen";
      return english
        ? count(length, "play assigned", "plays assigned")
        : count(length, "Taktik zugewiesen", "Taktiken zugewiesen");
    }
  }
}
