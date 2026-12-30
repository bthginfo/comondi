"use client";

import { Archive, KeyRound, MessageCircle, Trash2, Undo2, UserPlus } from "lucide-react";
import { useState, type ReactNode } from "react";
import { clockTime, spokenDay } from "@/lib/club/clock";
import type { ClubPerson, ClubRsvp, ClubTeam, ClubTraining, ClubWorkspace } from "@/lib/club/model";
import { firstName, splitName } from "@/lib/club/names";
import { trainingReadiness } from "@/lib/club/records";
import { ClubDialog as Dialog, ClubDialogBody, ClubDialogFoot } from "../club-dialog";
import { MemberShirts } from "../member/member-day";
import { useMemberTimeZone } from "../member/member-shared";
import {
  isClubAdmin,
  isClubWide,
  responseLabels,
  roleLabels,
  textFilter,
  type ClubDialog,
  type Copy,
  type Language,
  type SaveResource,
  type Text,
} from "./club-admin-data";
import type { FormContext } from "./club-admin-forms";
import { readinessText } from "./club-admin-trainings";
import { Action, ClubAvatar, DialogForm, paint, Problem, RecordLink, SearchField } from "./club-admin-ui";
import styles from "./club-admin.module.css";

const byLastName = (language: Language) => (a: ClubPerson, b: ClubPerson) =>
  splitName(a.name).sort.localeCompare(splitName(b.name).sort, language) || a.name.localeCompare(b.name, language);

export type Answers = {
  training: ClubTraining;
  workspace: ClubWorkspace;
  language: Language;
  now: number;
  t: Text;
  busy: boolean;
  respond: (training: ClubTraining, response: ClubRsvp | null) => void;
  /** Opens the conversation with somebody who has not replied, with the question already written. */
  ask: (person: ClubPerson, training: ClubTraining) => void;
};

/**
 * Who is coming. Whoever has not replied stands first, because that is what the page is opened for; one tap opens the
 * conversation with the question in it.
 */
export function AnswerList({ training, workspace, language, now, t, busy, respond, ask }: Answers) {
  const { actor } = workspace;
  const { rows, counts, total } = trainingReadiness(workspace, training);
  const closed = Date.parse(training.startsAt) <= now;
  const answers = !actor.owner && actor.teamIds.includes(training.teamId) && !closed;
  if (!training.attendance)
    return (
      <p className="club-member-muted">
        {t("Wer kommt, sehen hier nur die Trainer des Teams.", "Only the coaches of this team see who is coming.")}
      </p>
    );
  const groups: { key: ClubRsvp | "open"; label: string }[] = [
    { key: "open", label: closed ? t("Ohne Antwort", "No reply") : t("Noch offen", "Still open") },
    { key: "maybe", label: t(...responseLabels.maybe) },
    { key: "yes", label: t(...responseLabels.yes) },
    { key: "no", label: t(...responseLabels.no) },
  ];
  return (
    <div className={styles.answers} {...paint(workspace.teams.find(team => team.id === training.teamId))}>
      {total > 0 && (
        <div className={styles.turnoutLarge}>
          <MemberShirts going={counts.yes} squad={total} mine={false} />
          <p>{readinessText(counts, closed, t)}</p>
        </div>
      )}
      {answers && (
        <div className={styles.ownAnswer}>
          <h3>{t("Und du?", "And you?")}</h3>
          <div role="group" className="club-member-segments" aria-label={t("Deine Antwort", "Your reply")}>
            {(["yes", "maybe", "no"] as const).map(value => (
              <button
                key={value}
                type="button"
                aria-pressed={training.response === value}
                disabled={busy}
                onClick={() => respond(training, training.response === value ? null : value)}
              >
                {t(...responseLabels[value])}
              </button>
            ))}
          </div>
        </div>
      )}
      {groups.map(({ key, label }) => {
        const people = rows
          .filter(row => (row.response ?? "open") === key)
          .map(row => row.person)
          .sort(byLastName(language));
        if (!people.length) return null;
        return (
          <section key={key} className={styles.answerGroup} data-answer={key}>
            <h3>
              {label} <span>{people.length}</span>
            </h3>
            <ul>
              {people.map(person => (
                <li key={person.id}>
                  <RecordLink kind="people" id={person.id}>
                    <ClubAvatar person={person} size={36} />
                    <span>{person.name}</span>
                  </RecordLink>
                  {key === "open" && !closed && person.id !== actor.id && (
                    <Action icon={MessageCircle} tone="quiet" onClick={() => ask(person, training)}>
                      {t("Fragen", "Ask")}
                      <span className="club-member-sr">: {person.name}</span>
                    </Action>
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {!total && (
        <p className="club-member-muted">
          {t("In diesem Team ist noch niemand mit einem aktiven Zugang.", "Nobody in this team has an active account.")}
        </p>
      )}
    </div>
  );
}

/** The question that stands ready in the conversation: "Hallo Jonas, bist du heute um 18:30 beim Training dabei?" */
export function attendanceQuestion(
  person: ClubPerson,
  training: ClubTraining,
  now: number,
  language: Language,
  zone: string,
) {
  const name = firstName(person.name);
  const day = spokenDay(training.startsAt, now, language, zone);
  const time = clockTime(training.startsAt, language, zone);
  return language === "en"
    ? `Hi ${name}, are you coming to ${training.title} ${day} at ${time}?`
    : `Hallo ${name}, bist du ${day} um ${time} dabei (${training.title})?`;
}

export function AttendanceSheet({
  training,
  problem,
  close,
  reload,
  ...props
}: Answers & Pick<FormContext, "problem" | "close" | "reload">) {
  const { workspace, language, now, t, busy } = props;
  const zone = useMemberTimeZone();
  const team = workspace.teams.find(entry => entry.id === training.teamId);
  const over = Date.parse(training.startsAt) <= now;
  const when = `${spokenDay(training.startsAt, now, language, zone)} ${t("um", "at")} ${clockTime(training.startsAt, language, zone)}`;
  return (
    <Dialog
      title={over ? t("Wer war da?", "Who was there?") : t("Wer kommt?", "Who is coming?")}
      intro={[team?.shortName || team?.name, training.title + " " + when].filter(Boolean).join(", ")}
      language={language}
      busy={busy}
      onClose={close}
    >
      <ClubDialogBody>
        <AnswerList training={training} {...props} />
        <Problem problem={problem} reload={reload} busy={busy} t={t} />
      </ClubDialogBody>
      <ClubDialogFoot>
        <RecordLink
          kind="trainings"
          id={training.id}
          className={"club-member-button " + styles.button + " " + styles.quiet}
        >
          {t("Zum Training", "To the training")}
        </RecordLink>
        <Action onClick={close} disabled={busy}>
          {t("Fertig", "Done")}
        </Action>
      </ClubDialogFoot>
    </Dialog>
  );
}

/** A person as a line that can be ticked. */
function PickRow({
  person,
  checked,
  disabled,
  note,
  onChange,
}: {
  person: ClubPerson;
  checked: boolean;
  disabled?: boolean;
  note?: ReactNode;
  onChange: () => void;
}) {
  return (
    <li>
      <label>
        <ClubAvatar person={person} size={38} />
        <span>
          <strong>{person.name}</strong>
          {note && <small>{note}</small>}
        </span>
        <input type="checkbox" checked={checked} disabled={disabled} onChange={onChange} />
      </label>
    </li>
  );
}

/** Who leads a team. Only active coaches and admins can; without any, the way on is an invitation. */
export function LeadsSheet({
  team,
  workspace,
  save,
  open,
  t,
  language,
  busy,
  problem,
  close,
  reload,
}: FormContext & {
  team: ClubTeam;
  workspace: ClubWorkspace;
  save: SaveResource;
  open: (dialog: ClubDialog) => void;
}) {
  const eligible = workspace.people
    .filter(person => person.status === "active" && (person.role === "coach" || person.role === "admin"))
    .sort(byLastName(language));
  const before = team.managerIds.filter(id => eligible.some(person => person.id === id));
  const [chosen, setChosen] = useState(before);
  const changed = chosen.length !== before.length || chosen.some(id => !before.includes(id));
  const invites = workspace.capabilities.invite;
  return (
    <Dialog
      title={t("Wer trainiert das Team?", "Who coaches the team?")}
      intro={team.name}
      language={language}
      busy={busy}
      dirty={changed}
      onClose={close}
    >
      <DialogForm
        submit={() => {
          if (busy || !changed) return;
          const { name, shortName, description, color, category, competition, season, homeVenue } = team;
          save(
            "teams",
            { name, shortName, description, color, category, competition, season, homeVenue, managerIds: chosen },
            team,
          );
        }}
        foot={
          <>
            {invites && !changed && (
              <Action
                tone={eligible.length ? "quiet" : "primary"}
                icon={UserPlus}
                disabled={busy}
                onClick={() => open({ kind: "invite", teamIds: [team.id], role: "coach" })}
              >
                {t("Trainer einladen", "Invite a coach")}
              </Action>
            )}
            {eligible.length > 0 && (
              <Action tone="primary" type="submit" busy={busy} disabled={busy || !changed}>
                {t("Speichern", "Save")}
              </Action>
            )}
          </>
        }
      >
        {eligible.length ? (
          <ul className={styles.picks}>
            {eligible.map(person => (
              <PickRow
                key={person.id}
                person={person}
                note={t(...roleLabels[person.role])}
                checked={chosen.includes(person.id)}
                disabled={busy || (chosen.length >= 20 && !chosen.includes(person.id))}
                onChange={() =>
                  setChosen(ids => (ids.includes(person.id) ? ids.filter(id => id !== person.id) : [...ids, person.id]))
                }
              />
            ))}
          </ul>
        ) : (
          <p>{t("Noch hat niemand im Verein die Rolle Trainer.", "Nobody in the club has the role of a coach yet.")}</p>
        )}
        <p className="club-member-muted">
          {isClubAdmin(workspace.actor)
            ? t(
                "Jemand fehlt in der Liste? Gib der Person unter „Personen“ die Rolle Trainer.",
                "Somebody is missing? Give them the role of a coach under “People”.",
              )
            : t(
                "Jemand fehlt in der Liste? Die Rolle Trainer vergibt ein Vereinsadmin.",
                "Somebody is missing? A club admin gives out the role of a coach.",
              )}
        </p>
        <Problem problem={problem} reload={reload} busy={busy} t={t} />
      </DialogForm>
    </Dialog>
  );
}

/** Everybody in the club with a tick for this team. Each tick is saved at once. */
export function TeamRosterSheet({
  team,
  workspace,
  update,
  t,
  language,
  busy,
  problem,
  close,
  reload,
}: FormContext & {
  team: ClubTeam;
  workspace: ClubWorkspace;
  update: (person: ClubPerson, teamIds: string[]) => void;
}) {
  const [query, setQuery] = useState("");
  const { people, teams, actor } = workspace;
  const known = new Set(teams.map(item => item.id));
  // The order of the moment it was opened: nobody jumps away under the finger.
  const [order] = useState(() =>
    [...people]
      .sort(
        (a, b) =>
          Number(b.teamIds.includes(team.id)) - Number(a.teamIds.includes(team.id)) || byLastName(language)(a, b),
      )
      .map(person => person.id),
  );
  const fits = textFilter(language, query);
  const rows = order
    .flatMap(id => people.filter(person => person.id === id))
    .filter(person => fits(person.name, person.position));
  const count = people.filter(person => person.teamIds.includes(team.id)).length;
  return (
    <Dialog
      title={t("Wer gehört zum Team?", "Who is on the team?")}
      intro={
        team.name + ", " + (count === 1 ? t("eine Person", "one person") : t(`${count} Personen`, `${count} people`))
      }
      language={language}
      busy={busy}
      onClose={close}
    >
      <ClubDialogBody>
        {people.length > 8 && (
          <SearchField value={query} onChange={setQuery} label={t("Namen suchen", "Find a name")} t={t} />
        )}
        <Problem problem={problem} reload={reload} busy={busy} t={t} />
        {rows.length ? (
          <ul className={styles.picks} aria-busy={busy || undefined}>
            {rows.map(person => {
              const member = person.teamIds.includes(team.id);
              const others = teams.filter(item => item.id !== team.id && person.teamIds.includes(item.id));
              return (
                <PickRow
                  key={person.id}
                  person={person}
                  note={others.map(item => item.shortName || item.name).join(", ")}
                  checked={member}
                  disabled={
                    busy || !isClubWide(actor) || (!member && person.teamIds.filter(id => known.has(id)).length >= 20)
                  }
                  onChange={() =>
                    update(person, member ? person.teamIds.filter(id => id !== team.id) : [...person.teamIds, team.id])
                  }
                />
              );
            })}
          </ul>
        ) : (
          <p className="club-member-muted">{t("Niemand mit diesem Namen.", "Nobody with this name.")}</p>
        )}
      </ClubDialogBody>
      <ClubDialogFoot>
        <Action onClick={close} disabled={busy}>
          {t("Fertig", "Done")}
        </Action>
      </ClubDialogFoot>
    </Dialog>
  );
}

const confirmations: Record<
  "revoke" | "reset" | "archive" | "delete",
  { icon: typeof Archive; title: Copy; text: Copy; action: Copy }
> = {
  revoke: {
    icon: Undo2,
    title: ["Einladung zurückziehen?", "Withdraw the invitation?"],
    text: ["Der Link gilt dann sofort nicht mehr.", "The link stops working at once."],
    action: ["Zurückziehen", "Withdraw"],
  },
  reset: {
    icon: KeyRound,
    title: ["Zugang zurücksetzen?", "Reset the access?"],
    text: [
      "Das bisherige Passwort und alle angemeldeten Geräte gelten sofort nicht mehr. Du bekommst einen neuen Link, mit dem die Person ein eigenes Passwort wählt. Profil, Rolle und Teams bleiben.",
      "The current password and all signed-in devices stop working at once. You get a new link with which the person chooses a new password. Profile, role and teams stay.",
    ],
    action: ["Zurücksetzen", "Reset"],
  },
  archive: {
    icon: Archive,
    title: ["Team archivieren?", "Archive the team?"],
    text: [
      "Es verschwindet aus den Teams, aus dem Kalender und mit seinen Spielen von der Website. Die Personen bleiben im Verein.",
      "It disappears from the teams, from the calendar and with its matches from the website. The people stay in the club.",
    ],
    action: ["Archivieren", "Archive"],
  },
  delete: {
    icon: Trash2,
    title: ["Endgültig löschen?", "Delete for good?"],
    text: ["Das lässt sich nicht zurückholen.", "This cannot be brought back."],
    action: ["Löschen", "Delete"],
  },
};

/** The few steps that cannot be taken back ask once. */
export function ConfirmSheet({
  kind,
  subject,
  confirm,
  t,
  language,
  busy,
  problem,
  close,
  reload,
}: Omit<FormContext, "now"> & {
  kind: keyof typeof confirmations;
  subject: string;
  confirm: () => void;
}) {
  const { icon, title, text, action } = confirmations[kind];
  return (
    <Dialog title={t(...title)} intro={subject} language={language} busy={busy} onClose={close}>
      <ClubDialogBody>
        <p>{t(...text)}</p>
        <Problem problem={problem} reload={reload} busy={busy} t={t} />
      </ClubDialogBody>
      <ClubDialogFoot>
        <Action onClick={close} disabled={busy}>
          {t("Abbrechen", "Cancel")}
        </Action>
        <Action tone="danger" icon={icon} busy={busy} disabled={busy} onClick={confirm}>
          {t(...action)}
        </Action>
      </ClubDialogFoot>
    </Dialog>
  );
}
