"use client";

import { MessageCircle } from "lucide-react";
import { clubEvents, upcomingEvents, type ClubEvent } from "@/lib/club/agenda";
import { spokenDay } from "@/lib/club/clock";
import type { ClubPerson, ClubWorkspace } from "@/lib/club/model";
import { rosterGroups, teamSquad } from "@/lib/club/roster";
import { eventHref, memberTeamStyle } from "./member-calendar";
import { MemberScreen } from "./member-screen";
import {
  MemberAvatar,
  MemberEmpty,
  MemberShirt,
  clubTime,
  useMemberTimeZone,
  type MemberLanguage,
} from "./member-shared";

/** One line of the squad: shirt number, name, and the way to a message. */
function SquadRow({
  person,
  own,
  language,
  onWrite,
}: {
  person: ClubPerson;
  own: boolean;
  language: MemberLanguage;
  onWrite: (personId: string) => void;
}) {
  const english = language === "en";
  const content = (
    <>
      <span className="club-member-jersey">
        {person.jersey !== null && (
          <>
            <span className="club-member-sr">{english ? "Number " : "Nummer "}</span>
            {person.jersey}
          </>
        )}
      </span>
      <span className="club-member-squad-name">
        {person.name}
        {own && <small>{english ? "You" : "Du"}</small>}
      </span>
      {person.avatar && <MemberAvatar person={person} name={person.name} size={32} lazy />}
    </>
  );
  return (
    <li data-own={own || undefined}>
      {own ? (
        <div className="club-member-squad-row">{content}</div>
      ) : (
        <button type="button" className="club-member-squad-row" onClick={() => onWrite(person.id)}>
          {content}
          <span className="club-member-sr">{english ? ", write a message" : ", Nachricht schreiben"}</span>
          <MessageCircle className="club-member-squad-mark" size={18} aria-hidden="true" />
        </button>
      )}
    </li>
  );
}

function NextEvent({
  event,
  now,
  language,
  onOpen,
}: {
  event: ClubEvent;
  now: number;
  language: MemberLanguage;
  onOpen: (event: ClubEvent) => void;
}) {
  const zone = useMemberTimeZone();
  const english = language === "en";
  const what =
    event.kind === "training"
      ? event.value.title
      : (event.value.home
          ? english
            ? "Home match vs "
            : "Heimspiel gegen "
          : english
            ? "Match at "
            : "Auswärts gegen ") + event.value.opponent;
  const when = `${spokenDay(event.startsAt, now, language, zone)} ${english ? "at" : "um"} ${clubTime(event.startsAt, language, zone)}`;
  return (
    <a
      href={eventHref(event)}
      className="club-member-stage-link"
      onClick={click => {
        if (click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return;
        click.preventDefault();
        onOpen(event);
      }}
    >
      {what} {when}
    </a>
  );
}

/** The team sheet: the shirt with the club's own abbreviation, who leads the team, and the squad by position. */
export function MemberTeams({
  workspace,
  now,
  language,
  chosen,
  onChoose,
  onOpen,
  onWrite,
}: {
  workspace: ClubWorkspace;
  now: number;
  language: MemberLanguage;
  chosen?: string;
  onChoose: (teamId: string) => void;
  onOpen: (event: ClubEvent) => void;
  onWrite: (personId: string) => void;
}) {
  const { actor, people } = workspace;
  const t = (de: string, en: string) => (language === "en" ? en : de);
  const teams = [...workspace.teams]
    .filter(team => !team.archived)
    .sort((a, b) => Number(actor.teamIds.includes(b.id)) - Number(actor.teamIds.includes(a.id)));
  const team = teams.find(entry => entry.id === chosen) ?? teams[0];
  if (!team)
    return (
      <MemberScreen view="teams" title={t("Noch kein Team", "No team yet")}>
        <MemberEmpty
          title={t("Du bist noch keinem Team zugeordnet", "You’re not on a team yet")}
          description={t(
            "Sobald dich dein Verein in eine Mannschaft aufnimmt, stehen hier Kader, Leitung und das nächste Spiel.",
            "As soon as your club adds you to a team, its squad, coaches and next match appear here.",
          )}
        />
      </MemberScreen>
    );
  const squad = teamSquad(people, team.id).filter(person => !team.managerIds.includes(person.id));
  const staff = team.managerIds.flatMap(id => people.filter(person => person.id === id && person.status === "active"));
  const groups = rosterGroups(squad, language);
  const next = upcomingEvents(clubEvents(workspace), now).find(
    event => event.teamId === team.id && !(event.kind === "match" && event.value.status === "cancelled"),
  );
  const facts = [team.category, team.competition, team.season].map(entry => entry?.trim()).filter(Boolean);
  return (
    <MemberScreen
      view="teams"
      title={team.name}
      intro={facts.join(", ") || undefined}
      stage={
        <div className="club-member-team-stage" data-team-paint style={memberTeamStyle(team.color)}>
          <MemberShirt text={team.shortName || team.name} />
          {next && <NextEvent event={next} now={now} language={language} onOpen={onOpen} />}
        </div>
      }
    >
      {teams.length > 1 && (
        <div className="club-member-filter" role="group" aria-label={t("Team wählen", "Choose a team")}>
          {teams.map(entry => (
            <button key={entry.id} type="button" aria-pressed={entry.id === team.id} onClick={() => onChoose(entry.id)}>
              <i aria-hidden="true" data-team-paint style={memberTeamStyle(entry.color)} />
              {entry.shortName || entry.name}
            </button>
          ))}
        </div>
      )}
      <div className="club-member-team-sheet" data-team-paint style={memberTeamStyle(team.color)}>
        {team.description && <p className="club-member-event-text">{team.description}</p>}
        <section className="club-member-staff">
          <h2>{t("Leitung", "Team staff")}</h2>
          {staff.length ? (
            <ul role="list">
              {staff.map(person => (
                <li key={person.id}>
                  <MemberAvatar person={person} name={person.name} size={44} lazy />
                  <span>
                    <strong>{person.name}</strong>
                    <span>{person.position || person.bio || t("Trainiert das Team", "Coaches the team")}</span>
                  </span>
                  {person.id !== actor.id && (
                    <button type="button" className="club-member-button" onClick={() => onWrite(person.id)}>
                      <MessageCircle size={18} aria-hidden="true" />
                      {t("Schreiben", "Message")}
                      <span className="club-member-sr">{t(` an ${person.name}`, ` ${person.name}`)}</span>
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="club-member-muted">{t("Noch niemand eingetragen.", "Nobody listed yet.")}</p>
          )}
        </section>
        {squad.length ? (
          <div className="club-member-squad">
            {groups.map(group => (
              <section key={group.title}>
                <h2>
                  {group.title || t("Kader", "Squad")}
                  <span>{group.people.length}</span>
                </h2>
                <ul role="list">
                  {group.people.map(person => (
                    <SquadRow
                      key={person.id}
                      person={person}
                      own={person.id === actor.id}
                      language={language}
                      onWrite={onWrite}
                    />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ) : (
          <MemberEmpty
            title={t("Noch kein Kader", "No squad yet")}
            description={t(
              "Hier stehen alle aktiven Mitglieder des Teams, sobald der Verein sie einträgt.",
              "All active members of the team appear here once the club adds them.",
            )}
          />
        )}
      </div>
    </MemberScreen>
  );
}
