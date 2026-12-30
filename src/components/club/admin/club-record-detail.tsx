"use client";

import { ArrowLeft, Globe, KeyRound, Mail, MessageCircle, Pencil, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { clubFormat, daysUntil, dayIndex, dayTitle, spokenDay, upperFirst } from "@/lib/club/clock";
import type { ClubMatch, ClubPerson, ClubTeam, ClubTraining } from "@/lib/club/model";
import { clubManagementHref, trainingReadiness, type ClubRecordRef } from "@/lib/club/records";
import { rosterGroups } from "@/lib/club/roster";
import { matchOver } from "@/lib/club/week";
import { MemberShirts } from "../member/member-day";
import { PlaceLink } from "../member/member-calendar";
import { useScreenHeader, useStage } from "../member/member-screen";
import { clubDate, clubTime, MemberShirt, useMemberTimeZone } from "../member/member-shared";
import {
  editsPerson,
  isClubAdmin,
  isClubWide,
  managesTeam,
  responseLabels,
  roleLabels,
  statusLabels,
  viewLabels,
  type ViewProps,
} from "./club-admin-data";
import { AnswerList, type Answers } from "./club-admin-details";
import { AdminScreen } from "./club-admin-frame";
import { MatchRow } from "./club-admin-matches";
import { Squad, teamPeople } from "./club-admin-teams";
import { readinessText } from "./club-admin-trainings";
import { Action, ClubAvatar, DateBadge, paint, plainClick, RecordLink, TeamTag } from "./club-admin-ui";
import base from "./club-admin.module.css";
import styles from "./club-record-detail.module.css";

type Props = ViewProps & {
  record: ClubRecordRef;
  back: () => void;
  answers: Omit<Answers, "training">;
  onWrite: (person: ClubPerson) => void;
};
type Of<T> = Omit<Props, "record"> & T;

const lists = { teams: "teams", people: "people", trainings: "trainings", matches: "fixtures" } as const;
const wayBack = (kind: ClubRecordRef["kind"], { workspace, back, t }: Pick<Props, "workspace" | "back" | "t">) => ({
  href: clubManagementHref(workspace.actor.owner) + "?view=" + lists[kind],
  label: t(...viewLabels[lists[kind]]),
  onClick: back,
});

/** The name of a place, and the way there as soon as a map can find it. */
function Place({ place, language }: { place: string; language: ViewProps["language"] }) {
  return (
    <>
      <span>{place}</span>
      <PlaceLink place={place} language={language} />
    </>
  );
}

/** A heading, what belongs under it, and at most one way on. */
function Part({ title, action, children }: { title: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <section className={base.section}>
      <div className={base.sectionHead}>
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** The next training of a team with the answers, for everybody who only looks in for a second. */
function NextTraining({ training, ...props }: Of<{ training: ClubTraining }>) {
  const { workspace, language, now, t, open } = props;
  const zone = useMemberTimeZone();
  const { counts, total } = trainingReadiness(workspace, training);
  return (
    <div className={styles.next}>
      <DateBadge index={dayIndex(training.startsAt, zone)} today={dayIndex(now, zone)} language={language} />
      <div>
        <RecordLink kind="trainings" id={training.id}>
          <strong>{training.title}</strong>
          <span>
            {upperFirst(spokenDay(training.startsAt, now, language, zone))} {t("um", "at")}{" "}
            {clubTime(training.startsAt, language, zone)}
            {training.location && ", " + training.location}
          </span>
        </RecordLink>
        {training.attendance && total > 0 && (
          <button
            type="button"
            className={base.turnout}
            aria-label={t("Wer kommt? ", "Who is coming? ") + readinessText(counts, false, t)}
            onClick={() => open({ kind: "attendance", id: training.id })}
          >
            <MemberShirts going={counts.yes} squad={total} mine={false} />
            <span>{readinessText(counts, false, t)}</span>
          </button>
        )}
      </div>
    </div>
  );
}

/** What lies ahead for somebody, each with the reply: the question a coach opens this page with. */
function OwnTrainings({ person, ...props }: Of<{ person: ClubPerson }>) {
  const { workspace, language, now, t, answers } = props;
  const zone = useMemberTimeZone();
  const today = dayIndex(now, zone);
  // The server sends the replies only to those who look after the team.
  const ahead = workspace.trainings
    .filter(item => item.attendance && person.teamIds.includes(item.teamId) && Date.parse(item.startsAt) > now)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    .slice(0, 3);
  if (person.status !== "active" || !ahead.length) return null;
  const several = person.teamIds.filter(id => workspace.teams.some(team => team.id === id)).length > 1;
  return (
    <Part title={t("Nächste Trainings", "Next trainings")}>
      <ul className={styles.ahead}>
        {ahead.map(training => {
          const reply = training.attendance?.find(entry => entry.personId === person.id)?.response;
          const team = several && workspace.teams.find(entry => entry.id === training.teamId);
          return (
            <li key={training.id} className={styles.next} data-reply={reply ?? "open"}>
              <DateBadge index={dayIndex(training.startsAt, zone)} today={today} language={language} />
              <div>
                <RecordLink kind="trainings" id={training.id}>
                  <strong>{training.title}</strong>
                  <span>
                    {[
                      clubTime(training.startsAt, language, zone),
                      team && (team.shortName || team.name),
                      training.location,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                  <em>{reply ? t(...responseLabels[reply]) : t("Noch offen", "Still open")}</em>
                </RecordLink>
              </div>
              {!reply && person.id !== workspace.actor.id && (
                <Action icon={MessageCircle} tone="quiet" onClick={() => answers.ask(person, training)}>
                  {t("Fragen", "Ask")}
                </Action>
              )}
            </li>
          );
        })}
      </ul>
    </Part>
  );
}

function TeamPage({ team, ...props }: Of<{ team: ClubTeam }>) {
  const { workspace, language, now, t, open, navigate } = props;
  const zone = useMemberTimeZone();
  const { actor, people, capabilities } = workspace;
  const manages = capabilities.manage && managesTeam(actor, team.id);
  const wide = isClubWide(actor);
  const { leads, squad, invited } = teamPeople(people, team);
  const mine = <T extends { teamId: string; startsAt: string }>(list: readonly T[]) =>
    list.filter(item => item.teamId === team.id).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const trainings = mine(workspace.trainings).filter(item => Date.parse(item.endsAt) > now);
  const matches = mine(workspace.matches);
  const ahead = matches.filter(item => item.status !== "final" && Date.parse(item.startsAt) > now);
  const behind = matches.filter(item => !ahead.includes(item)).reverse();
  const facts = [team.category, team.competition, team.season].filter(Boolean).join(", ");
  const when = (match: ClubMatch) => clubDate(match.startsAt, language, { day: "numeric", month: "numeric" }, zone);
  const more = (view: "trainings" | "fixtures", label: string) => (
    <a
      href={clubManagementHref(actor.owner) + "?view=" + view + "&team=" + encodeURIComponent(team.id)}
      className="club-member-more-link"
      onClick={event => {
        if (!plainClick(event)) return;
        event.preventDefault();
        navigate(view, team.id);
      }}
    >
      {label}
    </a>
  );
  return (
    <AdminScreen
      back={wayBack("teams", props)}
      title={team.name}
      intro={facts && <p>{facts}</p>}
      mark={
        <span className={styles.shirt} {...paint(team)}>
          <MemberShirt text={team.shortName} />
        </span>
      }
      actions={
        manages && (
          <Action icon={Pencil} onClick={() => open({ kind: "teams", item: team })}>
            {t("Ändern", "Edit")}
          </Action>
        )
      }
    >
      <div className={styles.columns} {...paint(team)}>
        <div className={styles.aside}>
          <Part
            title={t("Nächstes Training", "Next training")}
            action={trainings.length > 1 && more("trainings", t("Alle", "All"))}
          >
            {trainings[0] ? (
              <NextTraining training={trainings[0]} {...props} />
            ) : (
              <p className="club-member-muted">{t("Gerade ist keins geplant.", "None is planned right now.")}</p>
            )}
            {manages && (
              <Action
                icon={Plus}
                className={styles.create}
                onClick={() => open({ kind: "trainings", teamId: team.id })}
              >
                {t("Training eintragen", "Add a training")}
              </Action>
            )}
          </Part>
          <Part title={t("Spiele", "Matches")} action={matches.length > 4 && more("fixtures", t("Alle", "All"))}>
            {matches.length > 0 ? (
              <ul className={base.matches} data-compact>
                {[...ahead.slice(0, 2), ...behind.slice(0, 2)].map(match => (
                  <MatchRow key={match.id} match={match} when={when(match)} {...props} />
                ))}
              </ul>
            ) : (
              <p className="club-member-muted">{t("Noch ist kein Spiel eingetragen.", "No match has been added.")}</p>
            )}
            {manages && (
              <Action icon={Plus} className={styles.create} onClick={() => open({ kind: "matches", teamId: team.id })}>
                {t("Spiel eintragen", "Add a match")}
              </Action>
            )}
          </Part>
        </div>
        <div className={styles.main}>
          {team.description && <p className="club-member-event-text">{team.description}</p>}
          <Part
            title={leads.length > 1 ? t("Trainer", "Coaches") : t("Trainer", "Coach")}
            action={
              wide && (
                <Action tone="quiet" onClick={() => open({ kind: "leads", id: team.id })}>
                  {team.managerIds.length ? t("Ändern", "Change") : t("Festlegen", "Choose")}
                </Action>
              )
            }
          >
            {leads.length ? (
              <ul className={styles.leads}>
                {leads.map(person => (
                  <li key={person.id}>
                    <RecordLink kind="people" id={person.id}>
                      <ClubAvatar person={person} size={44} />
                      <span>
                        <strong>{person.name}</strong>
                        {person.position && <small>{person.position}</small>}
                      </span>
                    </RecordLink>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="club-member-muted">{t("Noch niemand festgelegt.", "Nobody has been chosen yet.")}</p>
            )}
          </Part>
          <Part
            title={
              <>
                {t("Kader", "Squad")} <span className={base.count}>{squad.length}</span>
              </>
            }
            action={
              <span className={styles.partActions}>
                {capabilities.invite && (
                  <Action tone="quiet" onClick={() => open({ kind: "invite", teamIds: [team.id] })}>
                    {t("Einladen", "Invite")}
                  </Action>
                )}
                {wide && (
                  <Action tone="quiet" onClick={() => open({ kind: "roster", id: team.id })}>
                    {t("Einteilen", "Assign")}
                  </Action>
                )}
              </span>
            }
          >
            {squad.length ? (
              <div className={styles.squad}>
                {rosterGroups(squad, language).map(group => (
                  <div key={group.title}>
                    {group.title && <h3>{group.title}</h3>}
                    <Squad people={group.people} t={t} />
                  </div>
                ))}
              </div>
            ) : (
              <p className="club-member-muted">{t("Noch niemand im Team.", "Nobody in the team yet.")}</p>
            )}
            {invited.length > 0 && (
              <p className="club-member-muted">
                {t("Eingeladen, noch ohne Zugang: ", "Invited, no account yet: ")}
                {invited.map(person => person.name).join(", ")}
              </p>
            )}
          </Part>
        </div>
      </div>
    </AdminScreen>
  );
}

function PersonPage({ person, ...props }: Of<{ person: ClubPerson }>) {
  const { workspace, language, now, t, open, onWrite } = props;
  const zone = useMemberTimeZone();
  const { actor, teams, invites } = workspace;
  const own = teams.filter(team => person.teamIds.includes(team.id) || team.managerIds.includes(person.id));
  const invite = invites.find(entry => entry.id === person.id);
  const expired = invite && Date.parse(invite.expiresAt) <= now;
  const admin = isClubAdmin(actor);
  const invitedNow = person.status === "invited";
  return (
    <AdminScreen
      back={wayBack("people", props)}
      title={person.name}
      intro={
        <p>
          {t(...roleLabels[person.role])}
          {person.position && ", " + person.position}
          {person.status !== "active" && (
            <>
              , <em>{invitedNow ? t("noch nicht dabei", "not in yet") : t(...statusLabels[person.status])}</em>
            </>
          )}
        </p>
      }
      mark={<ClubAvatar person={person} size={76} />}
      actions={
        <>
          {person.id !== actor.id && person.status === "active" && (
            <Action icon={MessageCircle} onClick={() => onWrite(person)}>
              {t("Schreiben", "Message")}
            </Action>
          )}
          {editsPerson(actor, person) && (
            <Action icon={Pencil} onClick={() => open({ kind: "people", item: person })}>
              {t("Ändern", "Edit")}
            </Action>
          )}
        </>
      }
    >
      <div className={styles.columns}>
        <div className={styles.main}>
          {invite && (
            <div className={base.notice}>
              <p>
                {expired
                  ? t("Die Einladung ist abgelaufen.", "The invitation has expired.")
                  : t(
                      `Die Einladung gilt bis ${clubFormat(invite.expiresAt, language, { weekday: "long", day: "numeric", month: "long" }, zone)}.`,
                      `The invitation is valid until ${clubFormat(invite.expiresAt, language, { weekday: "long", day: "numeric", month: "long" }, zone)}.`,
                    )}
              </p>
              {admin && (
                <Action onClick={() => open({ kind: "invite", previous: invite })}>
                  {expired ? t("Neu einladen", "Invite again") : t("Neuer Link", "New link")}
                </Action>
              )}
            </div>
          )}
          {own.length > 0 && (
            <ul className={styles.teams}>
              {own.map(team => (
                <li key={team.id} {...paint(team)}>
                  <RecordLink kind="teams" id={team.id}>
                    <MemberShirt
                      text={
                        person.teamIds.includes(team.id) && person.jersey !== null
                          ? String(person.jersey)
                          : team.shortName
                      }
                    />
                    <span>
                      <strong>{team.name}</strong>
                      {team.managerIds.includes(person.id) && <small>{t("Leitet das Team", "Leads the team")}</small>}
                    </span>
                  </RecordLink>
                </li>
              ))}
            </ul>
          )}
          {person.bio && <p className="club-member-event-text">{person.bio}</p>}
          {!own.length && !person.bio && (
            <p className="club-member-muted">{t("Gehört noch zu keinem Team.", "Isn’t on a team yet.")}</p>
          )}
          <OwnTrainings person={person} {...props} />
        </div>
        <div className={styles.aside}>
          {person.email && (
            <Part title={t("Kontakt", "Contact")}>
              <a href={"mailto:" + person.email} className={styles.mail}>
                <Mail size={18} strokeWidth={1.75} aria-hidden="true" />
                <span>{person.email}</span>
              </a>
            </Part>
          )}
          {admin && person.id !== actor.id && person.status === "active" && (
            <Part title={t("Zugang", "Access")}>
              <p className="club-member-muted">
                {t(
                  "Passwort vergessen? Mit einem neuen Link wählt die Person ein neues.",
                  "Password forgotten? With a new link they choose a new one.",
                )}
              </p>
              <Action icon={KeyRound} className={styles.create} onClick={() => open({ kind: "reset", person })}>
                {t("Zugang zurücksetzen", "Reset the access")}
              </Action>
            </Part>
          )}
        </div>
      </div>
    </AdminScreen>
  );
}

function TrainingPage({ training, ...props }: Of<{ training: ClubTraining }>) {
  const { workspace, language, now, t, open, answers } = props;
  const zone = useMemberTimeZone();
  const team = workspace.teams.find(entry => entry.id === training.teamId);
  const day = dayIndex(training.startsAt, zone);
  const nights = dayIndex(training.endsAt, zone) - day;
  const over = Date.parse(training.startsAt) <= now;
  return (
    <AdminScreen
      back={wayBack("trainings", props)}
      title={training.title}
      intro={
        <p>
          {dayTitle(training.startsAt, now, language, zone)},{" "}
          <span className={styles.hours}>
            <time dateTime={training.startsAt}>{clubTime(training.startsAt, language, zone)}</time> {t("bis", "to")}{" "}
            <time dateTime={training.endsAt}>
              {nights > 0 &&
                clubFormat(training.endsAt, language, { weekday: "long", day: "numeric", month: "long" }, zone) + ", "}
              {clubTime(training.endsAt, language, zone)}
            </time>
          </span>
        </p>
      }
      mark={<DateBadge index={day} today={dayIndex(now, zone)} language={language} />}
      actions={
        managesTeam(workspace.actor, training.teamId) && (
          <Action icon={Pencil} onClick={() => open({ kind: "trainings", item: training })}>
            {t("Ändern", "Edit")}
          </Action>
        )
      }
    >
      <div className={styles.columns}>
        <div className={styles.main}>
          <Part title={over ? t("Wer war da?", "Who was there?") : t("Wer kommt?", "Who is coming?")}>
            <AnswerList training={training} {...answers} />
          </Part>
        </div>
        <dl className={styles.facts}>
          {team && (
            <div>
              <dt>{t("Team", "Team")}</dt>
              <dd>
                <RecordLink kind="teams" id={team.id}>
                  <TeamTag team={team} />
                </RecordLink>
              </dd>
            </div>
          )}
          <div>
            <dt>{t("Ort", "Venue")}</dt>
            <dd>
              {training.location ? (
                <Place place={training.location} language={language} />
              ) : (
                <em>{t("fehlt noch", "still missing")}</em>
              )}
            </dd>
          </div>
          {training.equipment && (
            <div>
              <dt>{t("Mitbringen", "To bring")}</dt>
              <dd>{training.equipment}</dd>
            </div>
          )}
          {training.details && (
            <div>
              <dt>{t("Ablauf und Hinweise", "Plan and notes")}</dt>
              <dd className={styles.long}>{training.details}</dd>
            </div>
          )}
        </dl>
      </div>
    </AdminScreen>
  );
}

/** The scoreboard. Names and numbers stand where they stand in the ground: the home side first. */
function MatchPage({ match, ...props }: Of<{ match: ClubMatch }>) {
  const { workspace, language, now, t, open } = props;
  const zone = useMemberTimeZone();
  const header = useScreenHeader();
  const stage = useStage();
  const team = workspace.teams.find(entry => entry.id === match.teamId);
  const manages = managesTeam(workspace.actor, match.teamId);
  const scored = match.status === "final" && match.ourScore !== null && match.theirScore !== null;
  const cancelled = match.status === "cancelled";
  const waiting = match.status === "scheduled" && matchOver(match, now);
  const ahead = match.status === "scheduled" && !waiting;
  const past = daysUntil(match.startsAt, now, zone) < -300;
  const day = past
    ? clubFormat(match.startsAt, language, { weekday: "long", day: "numeric", month: "long", year: "numeric" }, zone)
    : dayTitle(match.startsAt, now, language, zone);
  const own = {
    own: true,
    name: team?.name ?? t("Unser Team", "Our team"),
    goals: match.ourScore,
  };
  const other = { own: false, name: match.opponent, goals: match.theirScore };
  const sides = match.home ? [own, other] : [other, own];
  const link = wayBack("matches", props);
  const shown = match.public && !cancelled;
  return (
    <>
      <header ref={stage} className={"club-member-stage " + styles.stage} {...paint(team)}>
        <div className="club-member-stage-top">{header}</div>
        <a
          href={link.href}
          className={styles.stageBack}
          onClick={event => {
            if (!plainClick(event)) return;
            event.preventDefault();
            link.onClick();
          }}
        >
          <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
          {link.label}
        </a>
        <h1 className={styles.scoreboard} data-cancelled={cancelled || undefined} data-scored={scored || undefined}>
          {sides.map((side, index) => (
            <span key={index} className={styles.side}>
              <span className={styles.name}>
                {side.own && <MemberShirt />}
                {side.name}
              </span>
              {scored ? (
                <b>
                  <span className="club-member-sr"> </span>
                  {side.goals}
                </b>
              ) : (
                index === 0 && <span className="club-member-sr"> {t("gegen", "versus")} </span>
              )}
            </span>
          ))}
        </h1>
        <div className={styles.stageFoot}>
          <div>
            {cancelled && <strong>{t("Abgesagt", "Cancelled")}</strong>}
            {/* Until there is a result the time stands where the goals will be. */}
            <time dateTime={match.startsAt} data-ahead={ahead || undefined}>
              <span>
                {day}
                <span className={ahead ? "club-member-sr" : undefined}>, </span>
              </span>
              <b>{clubTime(match.startsAt, language, zone)}</b>
            </time>
            {match.venue && <span>{match.venue}</span>}
          </div>
          <span className={styles.stageActions}>
            {ahead && match.venue && <PlaceLink place={match.venue} language={language} />}
            {manages &&
              (waiting ? (
                <Action tone="stage" onClick={() => open({ kind: "matches", item: match, finish: true })}>
                  {t("Ergebnis eintragen", "Enter the result")}
                </Action>
              ) : (
                scored && (
                  <Action onClick={() => open({ kind: "matches", item: match, finish: true })}>
                    {t("Ergebnis ändern", "Change the result")}
                  </Action>
                )
              ))}
            {manages && (
              <Action icon={Pencil} onClick={() => open({ kind: "matches", item: match })}>
                {t("Ändern", "Edit")}
              </Action>
            )}
          </span>
        </div>
      </header>
      <div className={"club-member-sheet " + base.sheet}>
        <div className={styles.columns}>
          <div className={styles.main}>
            <Part title={t("Für das Team", "For the team")}>
              {match.notes ? (
                <p className="club-member-event-text">{match.notes}</p>
              ) : (
                <p className="club-member-muted">
                  {!manages || cancelled
                    ? t("Noch keine Hinweise.", "No notes yet.")
                    : ahead
                      ? t(
                          "Wo ist Treffpunkt, wer fährt, wer spielt? Das Team liest den Hinweis im Mitgliederbereich.",
                          "Where do you meet, who drives, who plays? The team reads the note in the member area.",
                        )
                      : t(
                          "Wie war das Spiel? Ein paar Sätze für das Team stehen dann im Mitgliederbereich.",
                          "How was the match? The team reads a few sentences about it in the member area.",
                        )}
                </p>
              )}
              {manages && !match.notes && !cancelled && (
                <Action className={styles.create} onClick={() => open({ kind: "matches", item: match, notes: true })}>
                  {t("Hinweis schreiben", "Write a note")}
                </Action>
              )}
            </Part>
          </div>
          <div className={styles.aside}>
            <Part title={t("Website", "Website")}>
              <p className={styles.shown}>
                <Globe size={18} strokeWidth={1.75} aria-hidden="true" />
                {shown
                  ? t("Steht auf der Website.", "Is on the website.")
                  : cancelled
                    ? t("Abgesagte Spiele stehen nicht auf der Website.", "Cancelled matches aren’t on the website.")
                    : t("Steht nur im Mitgliederbereich.", "Is only in the member area.")}
              </p>
              {manages && scored && !shown && (
                <Action
                  className={styles.create}
                  onClick={() => open({ kind: "matches", item: match, finish: true, publish: true })}
                >
                  {t("Auf der Website zeigen", "Show on the website")}
                </Action>
              )}
            </Part>
            {team && (
              <Part title={t("Team", "Team")}>
                <RecordLink kind="teams" id={team.id} className={styles.team}>
                  <TeamTag team={team} />
                </RecordLink>
              </Part>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

/** Every entry has a page with its own address. */
export function ClubRecordDetail({ record: { kind, id }, ...props }: Props) {
  const { workspace, t } = props;
  if (kind === "teams") {
    const team = workspace.teams.find(item => item.id === id);
    if (team) return <TeamPage team={team} {...props} />;
  }
  if (kind === "people") {
    const person = workspace.people.find(item => item.id === id);
    if (person) return <PersonPage person={person} {...props} />;
  }
  if (kind === "trainings") {
    const training = workspace.trainings.find(item => item.id === id);
    if (training) return <TrainingPage training={training} {...props} />;
  }
  if (kind === "matches") {
    const match = workspace.matches.find(item => item.id === id);
    if (match) return <MatchPage match={match} {...props} />;
  }
  return (
    <AdminScreen back={wayBack(kind, props)} title={t("Diesen Eintrag gibt es nicht mehr", "This entry is gone")}>
      <p className="club-member-muted">
        {t(
          "Jemand hat ihn gelöscht oder du hast keinen Zugriff darauf.",
          "It was deleted, or you have no access to it.",
        )}
      </p>
    </AdminScreen>
  );
}
