"use client";

import { Plus } from "lucide-react";
import { spokenCount, spokenDay } from "@/lib/club/clock";
import type { ClubPerson, ClubTeam } from "@/lib/club/model";
import { teamSquad } from "@/lib/club/roster";
import { MemberShirt, clubTime, useMemberTimeZone } from "../member/member-shared";
import { isClubWide, managesTeam, textFilter, type ViewProps } from "./club-admin-data";
import { Action, Empty, paint, RecordLink } from "./club-admin-ui";
import styles from "./club-admin.module.css";

/** Who is on the sheet with a number; whoever leads the team without playing stands above it. */
export function teamPeople(people: readonly ClubPerson[], team: ClubTeam) {
  const leads = people.filter(person => team.managerIds.includes(person.id));
  const squad = teamSquad(people, team.id).filter(
    person => person.jersey !== null || !team.managerIds.includes(person.id),
  );
  const invited = people.filter(person => person.status === "invited" && person.teamIds.includes(team.id));
  return { leads, squad, invited };
}

export function Squad({ people, most = Infinity, t }: { people: ClubPerson[]; most?: number; t: ViewProps["t"] }) {
  const shown = people.length > most ? people.slice(0, most - 1) : people;
  const rest = people.length - shown.length;
  return (
    <ul className={styles.squad}>
      {shown.map(person => (
        <li key={person.id}>
          <RecordLink kind="people" id={person.id}>
            <b>
              {person.jersey !== null && (
                <>
                  <span className="club-member-sr">{t("Nummer ", "Number ")}</span>
                  {person.jersey}
                </>
              )}
            </b>
            <span>{person.name}</span>
          </RecordLink>
        </li>
      ))}
      {rest > 0 && (
        <li className={styles.squadRest}>
          <b />
          <span>{t(`und ${rest} mehr`, `and ${rest} more`)}</span>
        </li>
      )}
    </ul>
  );
}

function TeamSheet({ team, ...props }: ViewProps & { team: ClubTeam }) {
  const { workspace, language, now, t, open, saved } = props;
  const zone = useMemberTimeZone();
  const { actor, people, capabilities } = workspace;
  const wide = isClubWide(actor);
  const { leads, squad, invited } = teamPeople(people, team);
  const next = workspace.matches
    .filter(match => match.teamId === team.id && match.status === "scheduled" && Date.parse(match.startsAt) > now)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0];
  const facts = [team.category, team.competition, team.season].filter(Boolean).join(", ");
  const manages = capabilities.manage && managesTeam(actor, team.id);
  return (
    <article className={styles.team} data-saved={saved === team.id || undefined} {...paint(team)}>
      <div className={styles.teamHead}>
        <MemberShirt text={team.shortName} />
        <div className={styles.teamCopy}>
          <h2>
            <RecordLink kind="teams" id={team.id}>
              {team.name}
            </RecordLink>
          </h2>
          {facts && <p>{facts}</p>}
          {leads.length > 0 && (
            <p>
              {t("Trainer ", leads.length === 1 ? "Coach " : "Coaches ")}
              {leads.map((person, index) => (
                <span key={person.id}>
                  {index > 0 && ", "}
                  <RecordLink kind="people" id={person.id}>
                    {person.name}
                  </RecordLink>
                </span>
              ))}
            </p>
          )}
          {next && (
            <p>
              <RecordLink kind="matches" id={next.id}>
                {next.home ? t("Heimspiel gegen ", "Home match vs ") : t("Auswärts gegen ", "Away at ")}
                {next.opponent}
              </RecordLink>{" "}
              {spokenDay(next.startsAt, now, language, zone)} {t("um", "at")} {clubTime(next.startsAt, language, zone)}
            </p>
          )}
          {!team.managerIds.length && wide && (
            <Action onClick={() => open({ kind: "leads", id: team.id })}>
              {t("Trainer festlegen", "Choose a coach")}
            </Action>
          )}
        </div>
      </div>
      <div className={styles.teamSquad}>
        {squad.length ? (
          <Squad people={squad} most={20} t={t} />
        ) : (
          <Empty
            title={t("Noch niemand im Team.", "Nobody in the team yet.")}
            action={
              manages &&
              (capabilities.invite ? (
                <Action onClick={() => open({ kind: "invite", teamIds: [team.id] })}>
                  {t("Person einladen", "Invite someone")}
                </Action>
              ) : (
                wide && (
                  <Action onClick={() => open({ kind: "roster", id: team.id })}>
                    {t("Kader zusammenstellen", "Put the squad together")}
                  </Action>
                )
              ))
            }
          />
        )}
        {invited.length > 0 && (
          <p className="club-member-muted">
            {invited.length === 1
              ? t(`${invited[0].name} ist eingeladen.`, `${invited[0].name} has been invited.`)
              : t(
                  `${spokenCount(invited.length, "de")} weitere sind eingeladen.`,
                  `${spokenCount(invited.length, "en")} more have been invited.`,
                )}
          </p>
        )}
      </div>
    </article>
  );
}

/** Every team as a page of the match programme: the shirt, who leads it, and the squad by number. */
export function TeamsView(props: ViewProps) {
  const { workspace, language, t, open, query, clearFilters } = props;
  const { teams, people, capabilities } = workspace;
  const fits = textFilter(language, query);
  const wanted = teams.filter(team =>
    fits(
      team.name,
      team.shortName,
      team.category,
      team.competition,
      ...people
        .filter(person => person.teamIds.includes(team.id) || team.managerIds.includes(person.id))
        .map(person => person.name),
    ),
  );
  if (!teams.length)
    return (
      <Empty
        title={t("Lege das erste Team an.", "Create the first team.")}
        action={
          capabilities.manage && (
            <Action tone="primary" icon={Plus} onClick={() => open({ kind: "teams" })}>
              {t("Team anlegen", "Add a team")}
            </Action>
          )
        }
      >
        {t(
          "Name und Farbe genügen. Trainings, Spiele und Personen kommen danach dazu.",
          "A name and a colour are enough. Trainings, matches and people follow.",
        )}
      </Empty>
    );
  if (!wanted.length)
    return (
      <Empty
        title={t("Kein Team passt dazu.", "No team fits.")}
        action={<Action onClick={clearFilters}>{t("Alle Teams zeigen", "Show all teams")}</Action>}
      />
    );
  return (
    <div className={styles.teams}>
      {wanted.map(team => (
        <TeamSheet key={team.id} team={team} {...props} />
      ))}
    </div>
  );
}
