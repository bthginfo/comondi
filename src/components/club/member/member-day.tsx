"use client";

import Link from "next/link";
import { Check, CloudOff, X } from "lucide-react";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import type { ClubEvent } from "@/lib/club/agenda";
import { spokenDay, upperFirst } from "@/lib/club/clock";
import { eventSentence, momentPoster, type ClubMoment } from "@/lib/club/moment";
import type { ClubMatch, ClubRsvp, ClubTeam, ClubTraining } from "@/lib/club/model";
import { CalendarFile, eventTransitionName, PlaceLink, responseText, type RsvpHandler } from "./member-calendar";
import { MemberScreen, type StageTone } from "./member-screen";
import {
  clubDate,
  clubTime,
  MemberPoster,
  useMemberTimeZone,
  useUnsentAnswer,
  type MemberLanguage,
} from "./member-shared";

/**
 * The day on the stage. The poster names it, underneath stands what is needed right now: the question of a training,
 * meeting point and way of a match, or simply what comes next.
 */
function DayPoster({
  moment,
  now,
  language,
  welcome,
  team,
}: {
  moment: ClubMoment;
  now: number;
  language: MemberLanguage;
  welcome: string;
  team?: string;
}) {
  const zone = useMemberTimeZone();
  const event = moment.kind === "training" ? moment.training : moment.kind === "match" ? moment.match : undefined;
  return (
    <MemberPoster
      rows={momentPoster(moment, { language, now, timeZone: zone, welcome, team }).rows}
      mark={event && { text: clubTime(event.startsAt, language, zone), name: eventTransitionName(event.id) }}
    />
  );
}

/** Two rows of shirts can still be taken in at a glance. */
const MOST_SHIRTS = 36;

/** One small shirt for each player of the squad. Whoever comes has pulled it on, the own one last. */
export function MemberShirts({ going, squad, mine }: { going: number; squad: number; mine: boolean }) {
  if (squad > MOST_SHIRTS)
    return (
      <span className="club-member-share" aria-hidden="true">
        <i style={{ width: Math.min(100, (going / squad) * 100) + "%" }} />
      </span>
    );
  const columns = squad <= 18 ? squad : Math.ceil(squad / 2);
  return (
    <span className="club-member-shirts" style={{ "--columns": columns } as CSSProperties} aria-hidden="true">
      {Array.from({ length: squad }, (_, index) => (
        <i key={index} data-on={index < going || undefined} data-mine={(mine && index === going - 1) || undefined} />
      ))}
    </span>
  );
}

export function turnoutText(training: ClubTraining, language: MemberLanguage) {
  if (training.going === undefined || training.squad === undefined) return "";
  if (language === "en") return `${training.going} of ${training.squad} are coming.`;
  return training.going === 1
    ? `Einer von ${training.squad} kommt.`
    : `${training.going || "Keiner"} von ${training.squad} ${training.going ? "kommen" : "kommt"}.`;
}

export function answerTone(training: ClubTraining): StageTone {
  return training.response === "yes" ? "yes" : training.response === "no" ? "no" : "club";
}

/** Two areas for the thumb. The answer becomes the state of the stage and can be changed as long as it counts. */
function StageAnswer({
  training,
  language,
  onRsvp,
  coach,
}: {
  training: ClubTraining;
  language: MemberLanguage;
  onRsvp: RsvpHandler;
  coach?: { name: string; onWrite: () => void };
}) {
  const t = (de: string, en: string) => (language === "en" ? en : de);
  const group = useRef<HTMLDivElement>(null);
  const answered = useRef(false);
  const zone = useMemberTimeZone();
  const decided = training.response === "yes" || training.response === "no";
  const coming = training.response === "yes";
  const unsent = useUnsentAnswer(training.id) && (
    <p className="club-member-unsent" role="status">
      <CloudOff size={18} strokeWidth={1.75} aria-hidden="true" />
      {t(
        "Noch nicht angekommen. Geht raus, sobald du wieder Netz hast.",
        "Not delivered yet. It goes out as soon as you’re back online.",
      )}
    </p>
  );

  // The areas make room for the state. Keyboard and screen reader stay where the answer was given.
  useEffect(() => {
    if (!answered.current) return;
    answered.current = false;
    group.current?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
  }, [training.response]);

  const answer = (response: ClubRsvp) => (event: { currentTarget: HTMLElement }) => {
    if (onRsvp(training, response, event.currentTarget.getBoundingClientRect())) answered.current = true;
  };
  return (
    <div
      ref={group}
      className="club-member-answer"
      data-decided={decided || undefined}
      role="group"
      aria-label={
        t("Rückmeldung: ", "Your reply: ") + training.title + ", " + clubTime(training.startsAt, language, zone)
      }
    >
      {decided ? (
        <>
          {training.squad !== undefined && training.going !== undefined && (
            <div className="club-member-turnout">
              <MemberShirts going={training.going} squad={training.squad} mine={coming} />
              <p>{turnoutText(training, language)}</p>
            </div>
          )}
          {unsent}
          <button type="button" className="club-member-change" onClick={answer(coming ? "no" : "yes")}>
            {coming ? t("Doch nicht dabei", "Can’t make it after all") : t("Doch dabei", "I’m in after all")}
          </button>
          {!coming && coach && (
            <button type="button" className="club-member-change" data-quiet onClick={coach.onWrite}>
              {t(`${coach.name} schreiben`, `Write to ${coach.name}`)}
            </button>
          )}
        </>
      ) : (
        <>
          <button type="button" className="club-member-choice" data-response="yes" onClick={answer("yes")}>
            <Check size={30} strokeWidth={2.4} aria-hidden="true" />
            {t("Dabei", "I’m in")}
          </button>
          <button type="button" className="club-member-choice" data-response="no" onClick={answer("no")}>
            <X size={30} strokeWidth={2.4} aria-hidden="true" />
            {t("Nicht dabei", "I’m out")}
          </button>
          {training.response === "maybe" ? (
            <p className="club-member-undecided">
              {t("Sag Bescheid, sobald du es weißt.", "Let the team know once you’re sure.")}
            </p>
          ) : (
            <button type="button" className="club-member-undecided" onClick={answer("maybe")}>
              {t("Weiß ich noch nicht", "Not sure yet")}
            </button>
          )}
          {unsent}
        </>
      )}
    </div>
  );
}

const names = (...parts: (string | undefined | false)[]) => parts.filter(Boolean).join(", ");

function MatchNotes({
  match,
  team,
  language,
  now,
}: {
  match: ClubMatch;
  team?: ClubTeam;
  language: MemberLanguage;
  now: number;
}) {
  const english = language === "en";
  const ahead = match.status === "scheduled" && Date.parse(match.startsAt) > now;
  return (
    <div className="club-member-stage-meta">
      {match.notes && <p className="club-member-stage-note">{match.notes}</p>}
      <p>
        {names(
          team?.name,
          match.home ? (english ? "home" : "Heimspiel") : english ? "away" : "Auswärtsspiel",
          match.venue,
        )}
      </p>
      {ahead && (
        <div className="club-member-stage-actions">
          <PlaceLink place={match.venue} language={language} />
          <CalendarFile kind="match" id={match.id} language={language} />
        </div>
      )}
    </div>
  );
}

export type DayStage = {
  title: ReactNode;
  stage: ReactNode;
  tone: StageTone;
  /** The poster is the greeting itself, because nothing is planned. */
  greets?: boolean;
};

/** Title, stage and colour for a moment of the day. Used on the first screen and on the page of one entry. */
export function dayStage({
  moment,
  teams,
  now,
  language,
  zone,
  welcome,
  onRsvp,
  onDetails,
  coachFor,
  teamIds,
}: {
  moment: ClubMoment;
  teams: ClubTeam[];
  now: number;
  language: MemberLanguage;
  zone: string;
  welcome: string;
  onRsvp: RsvpHandler;
  /** Opens the page of the training; left out on that page itself. */
  onDetails?: (training: ClubTraining) => void;
  coachFor?: (teamId: string) => { name: string; onWrite: () => void } | undefined;
  teamIds: string[];
}): DayStage {
  const english = language === "en";
  const findTeam = (id: string) => teams.find(team => team.id === id);
  const several = moment.kind === "training" && teams.filter(team => teamIds.includes(team.id)).length > 1;
  const title = (
    <DayPoster
      moment={moment}
      now={now}
      language={language}
      welcome={welcome}
      team={several ? findTeam(moment.training.teamId)?.name : undefined}
    />
  );
  if (moment.kind === "training") {
    const { training } = moment;
    const until = (english ? "until " : "bis ") + clubTime(training.endsAt, language, zone);
    return {
      title,
      tone: moment.running ? "club" : answerTone(training),
      stage: (
        <>
          {moment.asks && (
            <StageAnswer training={training} language={language} onRsvp={onRsvp} coach={coachFor?.(training.teamId)} />
          )}
          <div className="club-member-stage-meta">
            <p>{names(findTeam(training.teamId)?.name, training.location, until)}</p>
            {moment.running && training.response && <p>{responseText(training.response, language)}.</p>}
            {onDetails && (training.details || training.equipment) && (
              <button type="button" className="club-member-stage-link" onClick={() => onDetails(training)}>
                {training.equipment
                  ? (english ? "Bring: " : "Mitbringen: ") + training.equipment
                  : english
                    ? "Read the details"
                    : "Hinweise lesen"}
              </button>
            )}
          </div>
        </>
      ),
    };
  }
  if (moment.kind === "match")
    return {
      title,
      tone: "club",
      stage: <MatchNotes match={moment.match} team={findTeam(moment.match.teamId)} language={language} now={now} />,
    };
  if (moment.kind === "result") {
    const { match } = moment;
    const day = upperFirst(spokenDay(match.startsAt, now, language, zone));
    return {
      title,
      tone: "club",
      stage: (
        <div className="club-member-stage-meta">
          <p>{names(findTeam(match.teamId)?.name, day, match.venue)}</p>
        </div>
      ),
    };
  }
  const { next } = moment;
  const response = next?.kind === "training" ? next.value.response : undefined;
  return {
    title,
    tone: "club",
    greets: momentPoster(moment, { language, now, timeZone: zone, welcome }).sentence === welcome,
    stage: (
      <div className="club-member-stage-meta">
        {next ? (
          <p className="club-member-stage-note">
            {eventSentence(next, now, language, zone) + "."}
            {response && " " + responseText(response, language) + "."}
          </p>
        ) : (
          <p className="club-member-stage-note">
            {english ? "Nothing is planned right now." : "Gerade steht nichts an."}
          </p>
        )}
      </div>
    ),
  };
}

/** The page of one training or match: its poster on the stage, everything else worth knowing on the sheet. */
export function EventScreen({
  event,
  teams,
  teamIds,
  now,
  language,
  onRsvp,
  onBack,
  backLabel,
  coachFor,
  manageHref,
}: {
  event: ClubEvent;
  teams: ClubTeam[];
  teamIds: string[];
  now: number;
  language: MemberLanguage;
  onRsvp: RsvpHandler;
  onBack: () => void;
  backLabel: string;
  coachFor?: (teamId: string) => { name: string; onWrite: () => void } | undefined;
  /** For the people who run the team: the same entry in the club administration. */
  manageHref?: string;
}) {
  const zone = useMemberTimeZone();
  const t = (de: string, en: string) => (language === "en" ? en : de);
  const started = Date.parse(event.startsAt) <= now;
  const team = teams.find(entry => entry.id === event.teamId);
  const training = event.kind === "training" ? event.value : undefined;
  const match = event.kind === "match" ? event.value : undefined;
  const cancelled = match?.status === "cancelled";
  const moment: ClubMoment = training
    ? {
        kind: "training",
        training,
        running: started && Date.parse(training.endsAt) > now,
        asks: !started && teamIds.includes(event.teamId),
      }
    : match!.status === "final"
      ? { kind: "result", match: match! }
      : { kind: "match", match: match!, running: started && !cancelled };
  const { title, stage, tone } = dayStage({
    moment,
    teams,
    teamIds,
    now,
    language,
    zone,
    welcome: "",
    onRsvp,
    coachFor,
  });

  const facts: [string, ReactNode][] = [];
  const day = clubDate(event.startsAt, language, { weekday: "long", day: "numeric", month: "long" }, zone);
  facts.push([
    t("Wann", "When"),
    `${day}, ${clubTime(event.startsAt, language, zone)}` +
      (training ? t(" bis ", " to ") + clubTime(training.endsAt, language, zone) : ""),
  ]);
  const place = training ? training.location : match?.venue;
  if (place) facts.push([t("Wo", "Where"), place]);
  if (team) facts.push([t("Team", "Team"), team.name]);
  if (match) facts.push([t("Spielort", "Side"), match.home ? t("Zu Hause", "Home") : t("Auswärts", "Away")]);
  if (training?.equipment) facts.push([t("Mitbringen", "Bring"), training.equipment]);
  if (training?.response) facts.push([t("Deine Antwort", "Your reply"), responseText(training.response, language)]);
  return (
    <MemberScreen
      view="event"
      size="day"
      tone={tone}
      title={
        cancelled ? (
          <MemberPoster
            rows={[
              { text: t("Fällt aus", "Called off"), size: 24, max: 34 },
              { text: t("gegen ", "vs ") + match!.opponent, size: 14, min: 9.4, max: 24 },
            ]}
          />
        ) : (
          title
        )
      }
      stage={cancelled ? undefined : stage}
      back={{ label: backLabel, onClick: onBack }}
    >
      <div className="club-member-event-page">
        <dl className="club-member-facts">
          {facts.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {training?.details && <p className="club-member-event-text">{training.details}</p>}
        {(manageHref || (!started && training)) && (
          <div className="club-member-event-actions">
            {manageHref && (
              <Link href={manageHref} className="club-member-button club-member-button-primary">
                {training
                  ? t("Wer kommt?", "Who’s coming?")
                  : started && match?.status === "scheduled"
                    ? t("Ergebnis eintragen", "Enter the result")
                    : t("Spiel verwalten", "Manage the match")}
              </Link>
            )}
            {!started && training && (
              <>
                {place && <PlaceLink place={place} language={language} />}
                <CalendarFile kind="training" id={training.id} language={language} />
              </>
            )}
          </div>
        )}
      </div>
    </MemberScreen>
  );
}
