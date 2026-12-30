"use client";

import { Link2, UserPlus } from "lucide-react";
import { daysUntil, spokenDay } from "@/lib/club/clock";
import type { ClubInvite, ClubPerson } from "@/lib/club/model";
import { nameLetter, splitName } from "@/lib/club/names";
import { MemberShirt, useMemberTimeZone } from "../member/member-shared";
import { roleLabels, statusLabels, textFilter, type ViewProps } from "./club-admin-data";
import { Action, ClubAvatar, Empty, paint, RecordLink } from "./club-admin-ui";
import styles from "./club-admin.module.css";

/** So many invitations stand above the names, the ones that run out first. The rest is one tap away. */
const INVITES = 3;
/** A squad or a search fits on one screen without them; from this many names on, letters help to find somebody. */
const LETTERS_FROM = 30;
/** Filters next to the teams. */
export const PEOPLE_FILTERS = { loose: "ohne-team", invited: "eingeladen" } as const;

function InvitationRow({ invite, ...props }: ViewProps & { invite: ClubInvite }) {
  const { language, now, t, open } = props;
  const zone = useMemberTimeZone();
  const expired = Date.parse(invite.expiresAt) <= now;
  const until = spokenDay(invite.expiresAt, now, language, zone);
  const state = expired
    ? daysUntil(invite.expiresAt, now, zone) === 0
      ? t("heute abgelaufen", "expired today")
      : t(`${until} abgelaufen`, `expired ${until}`)
    : t(`gilt bis ${until.replace(/^am /u, "")}`, `valid until ${until.replace(/^on /u, "")}`);
  return (
    <li data-expired={expired || undefined}>
      <span className={styles.inviteCopy}>
        <strong>{invite.name}</strong>
        <span>
          {t(...roleLabels[invite.role])}, {invite.email}
        </span>
      </span>
      <span className={styles.inviteState}>{state}</span>
      <span className={styles.inviteActions}>
        <Action icon={Link2} onClick={() => open({ kind: "invite", previous: invite })}>
          {expired ? t("Neu einladen", "Invite again") : t("Neuer Link", "New link")}
        </Action>
        <Action tone="quiet" onClick={() => open({ kind: "revoke", invite })}>
          {t("Zurückziehen", "Withdraw")}
        </Action>
      </span>
    </li>
  );
}

function PersonLink({ person, workspace, t, saved }: ViewProps & { person: ClubPerson }) {
  const { first, last } = splitName(person.name);
  const teams = workspace.teams.filter(team => person.teamIds.includes(team.id) || team.managerIds.includes(person.id));
  const notes = [
    person.role !== "member" && t(...roleLabels[person.role]),
    person.status === "invited" && t(...statusLabels.invited),
    person.position,
  ].filter(Boolean);
  return (
    <li data-saved={saved === person.id || undefined}>
      <RecordLink kind="people" id={person.id} className={styles.person}>
        <ClubAvatar person={person} size={38} />
        <span className={styles.personCopy}>
          <span>
            {first} <strong>{last}</strong>
          </span>
          {notes.length > 0 && <small>{notes.join(", ")}</small>}
        </span>
        <span className={styles.personTeams}>
          {teams.slice(0, 3).map((team, index) => (
            <span key={team.id} title={team.name} {...paint(team)}>
              <MemberShirt text={index === 0 && person.jersey !== null ? String(person.jersey) : ""} />
              <span className="club-member-sr">{team.name}</span>
            </span>
          ))}
        </span>
      </RecordLink>
    </li>
  );
}

/** The phone book of the club: by last name, with the shirts of the teams somebody belongs to. */
export function PeopleView(props: ViewProps) {
  const { workspace, language, t, open, query, teamId, navigate, clearFilters } = props;
  const { people, invites, capabilities, teams } = workspace;
  const fits = textFilter(language, query);
  const teamNames = (person: ClubPerson) =>
    teams.filter(team => person.teamIds.includes(team.id)).map(team => team.name + " " + team.shortName);
  const known = new Set(teams.map(team => team.id));
  const belongs = (person: ClubPerson) =>
    !teamId ||
    (teamId === PEOPLE_FILTERS.loose
      ? !person.teamIds.some(id => known.has(id))
      : teamId !== PEOPLE_FILTERS.invited &&
        (person.teamIds.includes(teamId) ||
          teams.some(team => team.id === teamId && team.managerIds.includes(person.id))));
  // An invited person already has a profile; it stands in the list of invitations until the invitation is accepted.
  const waiting = new Set(invites.map(invite => invite.id));
  const listed = people
    .filter(
      person =>
        !waiting.has(person.id) &&
        belongs(person) &&
        fits(
          person.name,
          person.email,
          person.position,
          String(person.jersey ?? ""),
          t(...roleLabels[person.role]),
          ...teamNames(person),
        ),
    )
    .map(person => ({ person, name: splitName(person.name) }))
    .sort(
      (a, b) => a.name.sort.localeCompare(b.name.sort, language) || a.name.first.localeCompare(b.name.first, language),
    );
  const invited = invites
    .filter(invite => {
      const profile = people.find(person => person.id === invite.id);
      const fitsTeam = !teamId || teamId === PEOPLE_FILTERS.invited || (profile ? belongs(profile) : false);
      return capabilities.invite && fitsTeam && fits(invite.name, invite.email, t(...roleLabels[invite.role]));
    })
    .sort((a, b) => a.expiresAt.localeCompare(b.expiresAt));
  // One more than announced would only hide a single line behind a button.
  const shown = listed.length && invited.length > INVITES + 1 ? invited.slice(0, INVITES) : invited;
  const active = listed.filter(({ person }) => person.status !== "disabled");
  const disabled = listed.filter(({ person }) => person.status === "disabled");
  const letters = new Map<string, ClubPerson[]>();
  for (const { person, name } of active) {
    const letter = active.length < LETTERS_FROM ? "" : nameLetter(name.sort);
    letters.set(letter, [...(letters.get(letter) ?? []), person]);
  }
  if (!listed.length && !invited.length)
    return query || teamId ? (
      <Empty
        title={
          teamId === PEOPLE_FILTERS.loose && !query
            ? t("Alle gehören zu einem Team.", "Everybody belongs to a team.")
            : t("Niemand passt dazu.", "Nobody fits.")
        }
        action={<Action onClick={clearFilters}>{t("Alle zeigen", "Show everybody")}</Action>}
      />
    ) : (
      <Empty
        title={t("Lade die ersten Personen ein.", "Invite the first people.")}
        action={
          capabilities.invite && (
            <Action tone="primary" icon={UserPlus} data-help="club-add" onClick={() => open({ kind: "invite" })}>
              {t("Person einladen", "Invite someone")}
            </Action>
          )
        }
      >
        {t(
          "Du bekommst einen Link und einen QR-Code, den du zeigen oder verschicken kannst.",
          "You get a link and a QR code to show or to send.",
        )}
      </Empty>
    );
  return (
    <>
      {invited.length > 0 && (
        <section className={styles.section} id="club-invitations">
          <h2>{t("Eingeladen", "Invited")}</h2>
          <ul className={styles.invitations}>
            {shown.map(invite => (
              <InvitationRow key={invite.id} invite={invite} {...props} />
            ))}
          </ul>
          {shown.length < invited.length && (
            <Action className={styles.rest} onClick={() => navigate("people", PEOPLE_FILTERS.invited)}>
              {t(`Alle ${invited.length} Einladungen`, `All ${invited.length} invitations`)}
            </Action>
          )}
        </section>
      )}
      {active.length > 0 && (
        <div className={styles.book}>
          {[...letters].map(([letter, entries]) => {
            const names = (
              <ul key={letter}>
                {entries.map(person => (
                  <PersonLink key={person.id} person={person} {...props} />
                ))}
              </ul>
            );
            return letter ? (
              <section key={letter} aria-label={letter}>
                <h2 aria-hidden="true">{letter}</h2>
                {names}
              </section>
            ) : (
              names
            );
          })}
        </div>
      )}
      {disabled.length > 0 && (
        <section className={styles.section}>
          <h2>{t(...statusLabels.disabled)}</h2>
          <div className={styles.book}>
            <ul>
              {disabled.map(({ person }) => (
                <PersonLink key={person.id} person={person} {...props} />
              ))}
            </ul>
          </div>
        </section>
      )}
    </>
  );
}
