"use client";

import { Archive, ChevronDown, Trash2 } from "lucide-react";
import { useState, type CSSProperties, type ReactNode } from "react";
import { clockInput, clockInstant, clubFormat, dayIndex, daysUntil, upperFirst } from "@/lib/club/clock";
import { dayValue, trainingIdeas, usualTimes, type TrainingIdea } from "@/lib/club/ideas";
import type { ClubMatch, ClubPerson, ClubTeam, ClubTraining, ClubWorkspace } from "@/lib/club/model";
import { teamOnWebsite } from "@/lib/club/records";
import { ClubDialog, useChanged } from "../club-dialog";
import { MemberShirt, clubTime, useMemberTimeZone } from "../member/member-shared";
import {
  isClubAdmin,
  isClubWide,
  managesTeam,
  matchLabels,
  statusLabels,
  type Copy,
  type EditDialog,
  type Fields,
  type Language,
  type SaveResource,
  type Text,
} from "./club-admin-data";
import { RoleChoice, TeamChoices } from "./club-admin-invite";
import { Action, DialogForm, Field, paint, Problem, Segments, Toggle } from "./club-admin-ui";
import styles from "./club-admin.module.css";

export type FormContext = {
  t: Text;
  language: Language;
  now: number;
  busy: boolean;
  problem: Copy | null;
  close: () => void;
  reload?: () => void;
};

type EditorContext = FormContext & { workspace: ClubWorkspace; save: SaveResource };

/** The dialog around every form: title, fields, and one button that says what happens. */
function Form({
  title,
  intro,
  wide,
  submit,
  label,
  remove,
  archive,
  disabled,
  head,
  values,
  children,
  t,
  language,
  busy,
  problem,
  close,
  reload,
}: FormContext & {
  title: string;
  intro?: string;
  wide?: boolean;
  /** Everything that can be typed or chosen here. As soon as it differs, closing asks first. */
  values: readonly unknown[];
  submit: () => void;
  label?: string;
  remove?: () => void;
  archive?: boolean;
  disabled?: boolean;
  /** Stands above the fields, outside the grid. */
  head?: ReactNode;
  children: ReactNode;
}) {
  const dirty = useChanged(values);
  return (
    <ClubDialog
      title={title}
      intro={intro}
      language={language}
      busy={busy}
      dirty={dirty}
      help="club-form"
      size={wide ? "wide" : "normal"}
      onClose={close}
    >
      <DialogForm
        submit={() => {
          if (!disabled && !busy) submit();
        }}
        foot={
          <>
            {remove && (
              <Action
                tone="quiet"
                className={styles.remove}
                icon={archive ? Archive : Trash2}
                onClick={remove}
                disabled={busy}
              >
                {archive ? t("Archivieren", "Archive") : t("Löschen", "Delete")}
              </Action>
            )}
            <Action tone="primary" type="submit" busy={busy} disabled={busy || disabled}>
              {label ?? t("Speichern", "Save")}
            </Action>
          </>
        }
      >
        {head}
        <fieldset disabled={busy} className={styles.formGrid}>
          {children}
        </fieldset>
        <Problem problem={problem} reload={reload} busy={busy} t={t} />
      </DialogForm>
    </ClubDialog>
  );
}

/** Everything that is rarely needed waits here, open as soon as something is written in it. */
function More({ open, label, t, children }: { open: boolean; label?: string; t: Text; children: ReactNode }) {
  return (
    <details className={styles.moreFields} open={open || undefined} data-wide>
      <summary>
        {label ?? t("Mehr angeben", "Add more")}
        <ChevronDown size={18} strokeWidth={1.75} aria-hidden="true" />
      </summary>
      <div className={styles.formGrid}>{children}</div>
    </details>
  );
}

/** One team out of a few shirts, or out of a list as soon as there are many. */
function TeamPick({
  teams,
  value,
  onChange,
  everyone,
  t,
}: {
  teams: ClubTeam[];
  value: string;
  onChange: (value: string) => void;
  /** The whole club may be meant as well. */
  everyone?: string;
  t: Text;
}) {
  if (!everyone && teams.length === 1) return null;
  if (teams.length > 6)
    return (
      <Field label={everyone ? t("Für wen", "For whom") : t("Team", "Team")} wide>
        <select value={value} onChange={event => onChange(event.target.value)} required={!everyone}>
          <option value="">{everyone ?? t("Team auswählen", "Choose a team")}</option>
          {teams.map(team => (
            <option value={team.id} key={team.id}>
              {team.name}
            </option>
          ))}
        </select>
      </Field>
    );
  return (
    <fieldset className={styles.choices} data-wide>
      <legend>{everyone ? t("Für wen", "For whom") : t("Team", "Team")}</legend>
      <div>
        {everyone && (
          <label className={styles.teamChoice} data-chosen={!value || undefined}>
            <input
              type="radio"
              name="club-team"
              className="club-member-sr"
              checked={!value}
              onChange={() => onChange("")}
            />
            <span>{everyone}</span>
          </label>
        )}
        {teams.map(team => (
          <label
            key={team.id}
            className={styles.teamChoice}
            data-chosen={team.id === value || undefined}
            {...paint(team)}
          >
            <input
              type="radio"
              name="club-team"
              className="club-member-sr"
              required={!everyone}
              checked={team.id === value}
              onChange={() => onChange(team.id)}
            />
            <MemberShirt />
            <span>{team.shortName || team.name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const useManagedTeams = ({ workspace }: Pick<EditorContext, "workspace">) =>
  workspace.teams.filter(team => managesTeam(workspace.actor, team.id));

function PersonForm({ item, workspace, save, ...props }: EditorContext & { item: ClubPerson }) {
  const { t } = props;
  const [name, setName] = useState(item.name);
  const [position, setPosition] = useState(item.position);
  const [jersey, setJersey] = useState(item.jersey === null ? "" : String(item.jersey));
  const [bio, setBio] = useState(item.bio);
  const activeTeamIds = item.teamIds.filter(id => workspace.teams.some(team => team.id === id));
  const [teamIds, setTeamIds] = useState(activeTeamIds);
  const [role, setRole] = useState(item.role);
  const [status, setStatus] = useState(item.status);
  const canSetRole = isClubAdmin(workspace.actor);
  const canSetTeams = isClubWide(workspace.actor);
  return (
    <Form
      {...props}
      title={item.name}
      intro={item.email}
      values={[name, position, jersey, bio, [...teamIds].sort(), role, status]}
      submit={() =>
        save(
          "people",
          {
            name: name.trim(),
            position: position.trim(),
            jersey: jersey === "" ? null : Number(jersey),
            bio: bio.trim(),
            ...(canSetTeams &&
              (teamIds.length !== activeTeamIds.length || teamIds.some(id => !activeTeamIds.includes(id))) && {
                teamIds,
              }),
            ...(canSetRole && role !== item.role && { role }),
            ...(canSetRole && status !== item.status && { status }),
          },
          item,
        )
      }
    >
      <Field label={t("Name", "Name")} wide>
        <input value={name} onChange={event => setName(event.target.value)} required maxLength={120} />
      </Field>
      <Field label={t("Position", "Position")}>
        <input value={position} onChange={event => setPosition(event.target.value)} maxLength={240} />
      </Field>
      <Field label={t("Trikotnummer", "Shirt number")}>
        <input
          value={jersey}
          onChange={event => setJersey(event.target.value)}
          type="number"
          min={0}
          max={99}
          step={1}
          inputMode="numeric"
        />
      </Field>
      {canSetTeams && <TeamChoices teams={workspace.teams} selected={teamIds} onChange={setTeamIds} t={t} />}
      {canSetRole && <RoleChoice value={role} onChange={setRole} t={t} />}
      <More open={Boolean(item.bio) || status !== "active"} t={t}>
        <Field label={t("Kurz über die Person", "A few words about them")} wide>
          <textarea value={bio} onChange={event => setBio(event.target.value)} maxLength={800} rows={3} />
        </Field>
        {canSetRole && (
          <Field
            label={t("Zugang", "Access")}
            hint={t(
              "Deaktiviert heißt: Anmelden geht nicht mehr, das Profil bleibt.",
              "Disabled means: no more signing in, the profile stays.",
            )}
            wide
          >
            <select value={status} onChange={event => setStatus(event.target.value as ClubPerson["status"])}>
              {item.status === "invited" && <option value="invited">{t(...statusLabels.invited)}</option>}
              <option value="active">{t(...statusLabels.active)}</option>
              <option value="disabled">{t(...statusLabels.disabled)}</option>
            </select>
          </Field>
        )}
      </More>
    </Form>
  );
}

/** Shirt colours that differ clearly from each other; any other colour is one tap away. */
const SHIRTS = [
  "#14573a",
  "#2f8f4e",
  "#0c4a80",
  "#3d8fd1",
  "#5a3286",
  "#b3203a",
  "#e2572b",
  "#f2c230",
  "#f4f4f1",
  "#1d1f21",
];

function TeamForm({
  item,
  workspace,
  save,
  remove,
  ...props
}: EditorContext & { item?: ClubTeam; remove?: () => void }) {
  const { t } = props;
  const [name, setName] = useState(item?.name ?? "");
  const [shortName, setShortName] = useState(item?.shortName ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [color, setColor] = useState(
    () => item?.color ?? SHIRTS.find(shirt => !workspace.teams.some(team => team.color === shirt)) ?? SHIRTS[0],
  );
  const [category, setCategory] = useState(item?.category ?? "");
  const [competition, setCompetition] = useState(item?.competition ?? "");
  const [season, setSeason] = useState(item?.season ?? "");
  const [homeVenue, setHomeVenue] = useState(item?.homeVenue ?? "");
  const canSetLeads = isClubWide(workspace.actor);
  const eligible = workspace.people
    .filter(person => person.status === "active" && (person.role === "coach" || person.role === "admin"))
    .sort((a, b) => a.name.localeCompare(b.name));
  const existingLeads = (item?.managerIds ?? []).filter(id => eligible.some(person => person.id === id));
  const [managerIds, setManagerIds] = useState(existingLeads);
  const leadsChanged = managerIds.length !== existingLeads.length || managerIds.some(id => !existingLeads.includes(id));
  return (
    <Form
      {...props}
      title={item ? item.name : t("Ein neues Team", "A new team")}
      label={item ? undefined : t("Team anlegen", "Add the team")}
      values={[name, shortName, description, color, category, competition, season, homeVenue, [...managerIds].sort()]}
      remove={remove}
      archive
      head={
        <div className={styles.shirtHead} {...paint({ color })}>
          <MemberShirt text={shortName.trim() || name} />
          <div role="radiogroup" aria-label={t("Trikotfarbe", "Shirt colour")}>
            {SHIRTS.map(shirt => (
              <button
                key={shirt}
                type="button"
                role="radio"
                aria-checked={shirt === color.toLowerCase()}
                aria-label={shirt}
                style={{ "--swatch": shirt } as CSSProperties}
                disabled={props.busy}
                onClick={() => setColor(shirt)}
              />
            ))}
            <label data-own={!SHIRTS.includes(color.toLowerCase()) || undefined}>
              <span className="club-member-sr">{t("Eigene Farbe", "Another colour")}</span>
              <input
                type="color"
                value={color}
                disabled={props.busy}
                onChange={event => setColor(event.target.value)}
              />
            </label>
          </div>
        </div>
      }
      submit={() =>
        save(
          "teams",
          {
            name: name.trim(),
            shortName: shortName.trim(),
            description: description.trim(),
            color,
            category: category.trim(),
            competition: competition.trim(),
            season: season.trim(),
            homeVenue: homeVenue.trim(),
            ...(canSetLeads && (!item || leadsChanged) && { managerIds }),
          },
          item,
        )
      }
    >
      <Field label={t("Name", "Name")}>
        <input
          value={name}
          onChange={event => setName(event.target.value)}
          required
          maxLength={120}
          autoFocus={!item}
          placeholder={t("Erste Mannschaft", "First team")}
        />
      </Field>
      <Field label={t("Kurz, fürs Trikot", "Short, for the shirt")}>
        <input
          value={shortName}
          onChange={event => setShortName(event.target.value)}
          maxLength={35}
          placeholder={t("Erste", "First")}
        />
      </Field>
      {canSetLeads && eligible.length > 0 && (
        <fieldset className={styles.choices} data-wide>
          <legend>{t("Trainer", "Coaches")}</legend>
          <div>
            {eligible.map(person => {
              const chosen = managerIds.includes(person.id);
              return (
                <label key={person.id} className={styles.teamChoice} data-chosen={chosen || undefined}>
                  <input
                    type="checkbox"
                    className="club-member-sr"
                    checked={chosen}
                    disabled={managerIds.length >= 20 && !chosen}
                    onChange={() =>
                      setManagerIds(ids => (chosen ? ids.filter(id => id !== person.id) : [...ids, person.id]))
                    }
                  />
                  <span>{person.name}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}
      <Field
        label={t("Heimplatz", "Home ground")}
        hint={t("Steht dann bei neuen Terminen schon drin.", "Filled in for you in new entries.")}
        wide
      >
        <input value={homeVenue} onChange={event => setHomeVenue(event.target.value)} maxLength={240} />
      </Field>
      <More open={Boolean(category || competition || season || description)} t={t}>
        <Field label={t("Altersklasse", "Age group")}>
          <input value={category} onChange={event => setCategory(event.target.value)} maxLength={100} />
        </Field>
        <Field label={t("Liga oder Wettbewerb", "League or competition")}>
          <input value={competition} onChange={event => setCompetition(event.target.value)} maxLength={140} />
        </Field>
        <Field label={t("Saison", "Season")}>
          <input value={season} onChange={event => setSeason(event.target.value)} maxLength={80} />
        </Field>
        <Field label={t("Über das Team", "About the team")} wide>
          <textarea
            value={description}
            onChange={event => setDescription(event.target.value)}
            maxLength={6000}
            rows={4}
          />
        </Field>
      </More>
    </Form>
  );
}

type EntryKind = "trainings" | "matches";
/** Training or match: the same dialog as long as nobody has decided. */
function KindSwitch({ kind, onChange, t }: { kind: EntryKind; onChange: (kind: EntryKind) => void; t: Text }) {
  return (
    <Segments
      label={t("Was steht an?", "What is it?")}
      value={kind}
      options={[
        { value: "trainings", label: t("Training", "Training") },
        { value: "matches", label: t("Spiel", "Match") },
      ]}
      onChange={onChange}
    />
  );
}

const plusMinutes = (time: string, minutes: number) => {
  const [hour, minute] = time.split(":").map(Number);
  const total = (hour * 60 + minute + minutes) % 1440;
  return [Math.floor(total / 60), total % 60].map(value => String(value).padStart(2, "0")).join(":");
};

function TrainingForm({
  item,
  teamId: chosenTeam,
  day: chosenDay,
  onKind,
  workspace,
  save,
  remove,
  ...props
}: EditorContext & {
  item?: ClubTraining;
  teamId?: string;
  day?: number;
  onKind?: (kind: EntryKind) => void;
  remove?: () => void;
}) {
  const { t, language, now } = props;
  const zone = useMemberTimeZone();
  const teams = useManagedTeams({ workspace });
  const first = teams.find(team => team.id === chosenTeam) ?? (teams.length === 1 ? teams[0] : undefined);
  const start = clockInput(item?.startsAt, zone);
  const end = clockInput(item?.endsAt, zone);
  const usual = first && !item ? usualTimes(workspace.trainings, first.id, zone) : undefined;
  const [teamId, setTeamId] = useState(item?.teamId ?? first?.id ?? "");
  const [title, setTitle] = useState(item?.title ?? "Training");
  const [day, setDay] = useState(start.slice(0, 10) || (chosenDay ? dayValue(chosenDay) : ""));
  const [from, setFrom] = useState(start.slice(11) || (chosenDay && usual ? usual.from : ""));
  const [to, setTo] = useState(end.slice(11) || (chosenDay && usual ? usual.to : ""));
  const [timed, setTimed] = useState(Boolean(item || to));
  const [lastDay, setLastDay] = useState(() => {
    const until = end.slice(0, 10);
    const nextDay = item ? dayValue(dayIndex(item.startsAt, zone) + 1) : "";
    return until && until !== start.slice(0, 10) && !(until === nextDay && end.slice(11) <= start.slice(11))
      ? until
      : "";
  });
  const [location, setLocation] = useState(item?.location ?? usual?.location ?? first?.homeVenue ?? "");
  const [details, setDetails] = useState(item?.details ?? "");
  const [equipment, setEquipment] = useState(item?.equipment ?? "");
  const [wrong, setWrong] = useState<Copy | null>(null);
  const ideas = item ? [] : trainingIdeas(workspace.trainings, teamId, now, zone);

  function chooseTeam(id: string) {
    setTeamId(id);
    const venue = teams.find(team => team.id === id)?.homeVenue ?? "";
    const before = teams.find(team => team.id === teamId)?.homeVenue ?? "";
    const habits = usualTimes(workspace.trainings, id, zone);
    // What somebody has typed stays; what was filled in for the other team goes.
    if (!location || location === before) setLocation(habits?.location ?? venue);
    if (day && !from && habits) {
      setFrom(habits.from);
      setTo(habits.to);
    }
  }
  function take(idea: TrainingIdea) {
    const [begins, ends] = [clockInput(idea.startsAt, zone), clockInput(idea.endsAt, zone)];
    setTitle(idea.title);
    setDay(begins.slice(0, 10));
    setFrom(begins.slice(11));
    setTo(ends.slice(11));
    setTimed(true);
    setLastDay("");
    setLocation(idea.location);
    setWrong(null);
  }
  function submit() {
    // Untouched times keep the very moment they were saved with.
    const startsAt = item && day + "T" + from === start ? item.startsAt : clockInstant(day + "T" + from, zone);
    const over = to <= from;
    const until = lastDay || (over && startsAt ? dayValue(dayIndex(startsAt, zone) + 1) : day);
    const endsAt = item && until + "T" + to === end ? item.endsAt : clockInstant(until + "T" + to, zone);
    if (!startsAt || !endsAt || Date.parse(endsAt) <= Date.parse(startsAt)) {
      setWrong(["Beginn und Ende passen nicht zusammen.", "Start and end don’t fit together."]);
      return;
    }
    setWrong(null);
    save(
      "trainings",
      {
        teamId,
        title: title.trim(),
        startsAt,
        endsAt,
        location: location.trim(),
        details: details.trim(),
        equipment: equipment.trim(),
      },
      item,
    );
  }
  return (
    <Form
      {...props}
      problem={wrong ?? props.problem}
      title={item ? t("Training ändern", "Edit the training") : t("Was steht an?", "What’s on?")}
      label={item ? undefined : t("Training eintragen", "Add the training")}
      values={[teamId, title, day, from, to, lastDay, location, details, equipment]}
      remove={remove}
      submit={submit}
      disabled={!teams.length}
      head={onKind && <KindSwitch kind="trainings" onChange={onKind} t={t} />}
    >
      <TeamPick teams={teams} value={teamId} onChange={chooseTeam} t={t} />
      {ideas.length > 0 && (
        <div className={styles.ideas} data-wide>
          <span>{t("Wie sonst auch", "As usual")}</span>
          <div>
            {ideas.map(idea => (
              <button key={idea.startsAt} type="button" onClick={() => take(idea)}>
                <strong>
                  {upperFirst(
                    clubFormat(
                      idea.startsAt,
                      language,
                      daysUntil(idea.startsAt, now, zone) < 7
                        ? { weekday: "long" }
                        : { weekday: "short", day: "numeric", month: "numeric" },
                      zone,
                    ),
                  )}
                </strong>
                <span>
                  {clubTime(idea.startsAt, language, zone)} {t("bis", "to")} {clubTime(idea.endsAt, language, zone)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
      <Field label={t("Tag", "Day")} wide>
        <input
          type="date"
          value={day}
          onChange={event => {
            setDay(event.target.value);
            setWrong(null);
          }}
          required
        />
      </Field>
      <Field label={t("Von", "From")}>
        <input
          type="time"
          value={from}
          onChange={event => {
            const { value } = event.target;
            setFrom(value);
            setWrong(null);
            if (!timed && value) setTo(plusMinutes(value, 90));
          }}
          required
        />
      </Field>
      <Field label={t("Bis", "To")}>
        <input
          type="time"
          value={to}
          onChange={event => {
            setTo(event.target.value);
            setTimed(Boolean(event.target.value));
            setWrong(null);
          }}
          required
        />
      </Field>
      <Field label={t("Wo", "Where")} wide>
        <input value={location} onChange={event => setLocation(event.target.value)} maxLength={240} />
      </Field>
      <More open={Boolean(details || equipment || lastDay || (item && item.title !== "Training"))} t={t}>
        <Field label={t("Titel", "Title")} wide>
          <input value={title} onChange={event => setTitle(event.target.value)} required maxLength={120} />
        </Field>
        <Field label={t("Ablauf und Hinweise", "Plan and notes")} wide>
          <textarea value={details} onChange={event => setDetails(event.target.value)} maxLength={6000} rows={3} />
        </Field>
        <Field label={t("Mitbringen", "To bring")}>
          <input value={equipment} onChange={event => setEquipment(event.target.value)} maxLength={240} />
        </Field>
        <Field label={t("Letzter Tag, falls mehrere", "Last day, if several")}>
          <input type="date" value={lastDay} min={day} onChange={event => setLastDay(event.target.value)} />
        </Field>
      </More>
    </Form>
  );
}

function MatchForm({
  item,
  startAtNotes = false,
  teamId: chosenTeam,
  day: chosenDay,
  onKind,
  workspace,
  save,
  remove,
  ...props
}: EditorContext & {
  item?: ClubMatch;
  startAtNotes?: boolean;
  teamId?: string;
  day?: number;
  onKind?: (kind: EntryKind) => void;
  remove?: () => void;
}) {
  const { t } = props;
  const zone = useMemberTimeZone();
  const teams = useManagedTeams({ workspace });
  const first = teams.find(team => team.id === chosenTeam) ?? (teams.length === 1 ? teams[0] : undefined);
  const start = clockInput(item?.startsAt, zone);
  const [teamId, setTeamId] = useState(item?.teamId ?? first?.id ?? "");
  const [opponent, setOpponent] = useState(item?.opponent ?? "");
  const [day, setDay] = useState(start.slice(0, 10) || (chosenDay ? dayValue(chosenDay) : ""));
  const [time, setTime] = useState(start.slice(11));
  const [venue, setVenue] = useState(item?.venue ?? first?.homeVenue ?? "");
  const [home, setHome] = useState(item?.home ?? true);
  const [status, setStatus] = useState<ClubMatch["status"]>(item?.status ?? "scheduled");
  const [ourScore, setOurScore] = useState(item?.ourScore == null ? "" : String(item.ourScore));
  const [theirScore, setTheirScore] = useState(item?.theirScore == null ? "" : String(item.theirScore));
  const [chosenPublic, setChosenPublic] = useState(item?.public);
  const onWebsite = chosenPublic ?? teamOnWebsite(workspace, teamId);
  const [notes, setNotes] = useState(item?.notes ?? "");
  const [wrong, setWrong] = useState<Copy | null>(null);
  const ground = (id: string) => teams.find(team => team.id === id)?.homeVenue ?? "";

  function submit() {
    const startsAt = item && day + "T" + time === start ? item.startsAt : clockInstant(day + "T" + time, zone);
    if (!startsAt) {
      setWrong(["Diese Uhrzeit gibt es an dem Tag nicht.", "This time doesn’t exist on that day."]);
      return;
    }
    setWrong(null);
    save(
      "matches",
      {
        teamId,
        opponent: opponent.trim(),
        startsAt,
        venue: venue.trim(),
        home,
        status,
        public: onWebsite,
        notes: notes.trim(),
        ourScore: status === "final" ? Number(ourScore) : null,
        theirScore: status === "final" ? Number(theirScore) : null,
      },
      item,
    );
  }
  const scores = [
    {
      key: "own",
      label: teams.find(team => team.id === teamId)?.shortName || t("Wir", "Us"),
      value: ourScore,
      set: setOurScore,
    },
    { key: "other", label: opponent || t("Gegner", "Opponent"), value: theirScore, set: setTheirScore },
  ];
  return (
    <Form
      {...props}
      problem={wrong ?? props.problem}
      title={item ? t("Spiel ändern", "Edit the match") : t("Was steht an?", "What’s on?")}
      label={item ? undefined : t("Spiel eintragen", "Add the match")}
      values={[teamId, opponent, day, time, venue, home, status, ourScore, theirScore, onWebsite, notes]}
      remove={remove}
      submit={submit}
      disabled={!teams.length}
      head={onKind && <KindSwitch kind="matches" onChange={onKind} t={t} />}
    >
      <TeamPick
        teams={teams}
        value={teamId}
        onChange={id => {
          if (home && (!venue || venue === ground(teamId))) setVenue(ground(id));
          // "On" was said for the other team. "Off" stays off for every team.
          if (chosenPublic) setChosenPublic(undefined);
          setTeamId(id);
        }}
        t={t}
      />
      <Field label={t("Gegen", "Against")} wide>
        <input
          value={opponent}
          onChange={event => setOpponent(event.target.value)}
          required
          maxLength={120}
          autoFocus={!item && Boolean(teamId)}
        />
      </Field>
      <div data-wide>
        <Segments
          label={t("Heim oder auswärts", "Home or away")}
          value={home ? "home" : "away"}
          options={[
            { value: "home", label: t("Heimspiel", "Home") },
            { value: "away", label: t("Auswärts", "Away") },
          ]}
          onChange={value => {
            const here = value === "home";
            setHome(here);
            if (!here && venue === ground(teamId)) setVenue("");
            if (here && !venue) setVenue(ground(teamId));
          }}
        />
      </div>
      <Field label={t("Tag", "Day")}>
        <input
          type="date"
          value={day}
          onChange={event => {
            setDay(event.target.value);
            setWrong(null);
          }}
          required
        />
      </Field>
      <Field label={t("Beginn", "Kick-off")}>
        <input
          type="time"
          value={time}
          onChange={event => {
            setTime(event.target.value);
            setWrong(null);
          }}
          required
        />
      </Field>
      <Field label={t("Wo", "Where")} wide>
        <input value={venue} onChange={event => setVenue(event.target.value)} maxLength={240} />
      </Field>
      {item && (
        <div data-wide>
          <Segments
            label={t("Stand des Spiels", "State of the match")}
            value={status}
            options={(["scheduled", "final", "cancelled"] as const).map(value => ({
              value,
              label: t(...matchLabels[value]),
            }))}
            onChange={setStatus}
          />
        </div>
      )}
      {status === "final" &&
        (home ? scores : [...scores].reverse()).map(({ key, label, value, set }) => (
          <Field key={key} label={label}>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={999}
              step={1}
              required
              value={value}
              onChange={event => set(event.target.value)}
            />
          </Field>
        ))}
      <Toggle
        label={t("Auf der Website zeigen", "Show on the website")}
        detail={t("Termin und Ergebnis, ohne Hinweise.", "Date and result, without the notes.")}
        checked={onWebsite}
        onChange={setChosenPublic}
      />
      <More open={startAtNotes || Boolean(notes)} label={t("Hinweise fürs Team", "Notes for the team")} t={t}>
        <Field label={t("Treffpunkt, Anreise, Aufstellung", "Meeting point, travel, line-up")} wide>
          <textarea
            value={notes}
            onChange={event => setNotes(event.target.value)}
            maxLength={6000}
            rows={3}
            autoFocus={startAtNotes}
          />
        </Field>
      </More>
    </Form>
  );
}

function NewsForm({
  item,
  workspace,
  save,
  remove,
  ...props
}: EditorContext & { item?: Extract<EditDialog, { kind: "news" }>["item"]; remove?: () => void }) {
  const { t } = props;
  const wide = isClubWide(workspace.actor);
  const teams = useManagedTeams({ workspace });
  const [teamId, setTeamId] = useState(item?.teamId ?? (!wide && teams.length === 1 ? teams[0].id : ""));
  const [title, setTitle] = useState(item?.title ?? "");
  const [body, setBody] = useState(item?.body ?? "");
  const [titleEn, setTitleEn] = useState(item?.titleEn ?? "");
  const [bodyEn, setBodyEn] = useState(item?.bodyEn ?? "");
  const [pinned, setPinned] = useState(item?.pinned ?? false);
  const [published, setPublished] = useState(item?.published ?? true);
  return (
    <Form
      {...props}
      wide
      title={item ? t("Neuigkeit ändern", "Edit the news") : t("Was gibt es Neues?", "What’s new?")}
      label={
        item?.published || !published
          ? published
            ? undefined
            : t("Als Entwurf speichern", "Save as a draft")
          : t("Veröffentlichen", "Publish")
      }
      values={[teamId, title, body, titleEn, bodyEn, pinned, published]}
      remove={remove}
      disabled={!wide && !teams.length}
      submit={() =>
        save(
          "news",
          {
            teamId: teamId || null,
            title: title.trim(),
            body: body.trim(),
            titleEn: titleEn.trim(),
            bodyEn: bodyEn.trim(),
            pinned,
            published,
          },
          item,
        )
      }
    >
      <TeamPick
        teams={teams}
        value={teamId}
        onChange={setTeamId}
        everyone={wide ? t("Alle im Verein", "Everybody in the club") : undefined}
        t={t}
      />
      <Field label={t("Überschrift", "Headline")} wide>
        <input
          lang="de"
          value={title}
          onChange={event => setTitle(event.target.value)}
          maxLength={120}
          required
          autoFocus={!item}
        />
      </Field>
      <Field label={t("Text", "Text")} wide>
        <textarea
          lang="de"
          value={body}
          onChange={event => setBody(event.target.value)}
          maxLength={6000}
          rows={6}
          required
        />
      </Field>
      <More open={Boolean(titleEn || bodyEn)} label={t("Auch auf Englisch", "In English as well")} t={t}>
        <Field label={t("Überschrift auf Englisch", "Headline in English")} wide>
          <input lang="en" value={titleEn} onChange={event => setTitleEn(event.target.value)} maxLength={120} />
        </Field>
        <Field label={t("Text auf Englisch", "Text in English")} wide>
          <textarea
            lang="en"
            value={bodyEn}
            onChange={event => setBodyEn(event.target.value)}
            maxLength={6000}
            rows={5}
          />
        </Field>
      </More>
      <Toggle
        label={t("Im Mitgliederbereich zeigen", "Show in the member area")}
        detail={t("Ausgeschaltet bleibt es ein Entwurf.", "Switched off it stays a draft.")}
        checked={published}
        onChange={setPublished}
      />
      <Toggle label={t("Oben anheften", "Pin to the top")} checked={pinned} onChange={setPinned} />
    </Form>
  );
}

function AssignmentForm({
  dialog,
  workspace,
  save,
  remove,
  ...props
}: EditorContext & { dialog: Extract<EditDialog, { kind: "assignments" }>; remove?: () => void }) {
  const { t } = props;
  const { item } = dialog;
  const plays = workspace.plays.filter(play => play.canAssign);
  const teams = useManagedTeams({ workspace });
  const people = workspace.people.filter(
    person =>
      person.status !== "disabled" &&
      (person.id === workspace.actor.id ||
        isClubWide(workspace.actor) ||
        person.teamIds.some(id => managesTeam(workspace.actor, id))),
  );
  const [playId, setPlayId] = useState(item?.playId ?? dialog.playId ?? (plays.length === 1 ? plays[0].id : ""));
  const [targetType, setTargetType] = useState<Fields["assignments"]["targetType"]>(
    item?.targetType ?? (teams.length || !people.length ? "team" : "person"),
  );
  const [targetId, setTargetId] = useState(item?.targetId ?? "");
  const [access, setAccess] = useState<Fields["assignments"]["access"]>(item?.access ?? "view");
  const [instructions, setInstructions] = useState(item?.instructions ?? "");
  const targets = targetType === "team" ? teams : people;
  return (
    <Form
      {...props}
      title={item ? t("Zuweisung ändern", "Edit the assignment") : t("Wer soll das üben?", "Who should practise this?")}
      label={item ? undefined : t("Taktik zuweisen", "Assign the play")}
      values={[playId, targetType, targetId, access, instructions]}
      remove={remove}
      disabled={!plays.some(play => play.id === playId) || !targets.some(target => target.id === targetId)}
      submit={() =>
        save("assignments", { playId, targetType, targetId, access, instructions: instructions.trim() }, item)
      }
    >
      <Field label={t("Taktik", "Play")} wide>
        <select value={playId} onChange={event => setPlayId(event.target.value)} required>
          <option value="">{t("Taktik auswählen", "Choose a play")}</option>
          {plays.map(play => (
            <option value={play.id} key={play.id}>
              {play.copy ? t(play.copy.de.title, play.copy.en.title) : play.title}
            </option>
          ))}
        </select>
      </Field>
      <div data-wide>
        <Segments
          label={t("Zuweisen an", "Assign to")}
          value={targetType}
          options={[
            { value: "team", label: t("Ein Team", "A team") },
            { value: "person", label: t("Eine Person", "One person") },
          ]}
          onChange={value => {
            setTargetType(value);
            setTargetId("");
          }}
        />
      </div>
      <Field
        label={targetType === "team" ? t("Team", "Team") : t("Person", "Person")}
        hint={targets.length ? undefined : t("Hier gibt es noch niemanden.", "There is nobody here yet.")}
        wide
      >
        <select value={targetId} onChange={event => setTargetId(event.target.value)} required>
          <option value="">{t("Auswählen", "Choose")}</option>
          {targets.map(target => (
            <option value={target.id} key={target.id}>
              {target.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t("Hinweis dazu", "A note with it")} wide>
        <textarea
          value={instructions}
          onChange={event => setInstructions(event.target.value)}
          maxLength={800}
          rows={3}
        />
      </Field>
      <Toggle
        label={t("Darf mitzeichnen", "May draw along")}
        detail={t("Sonst nur ansehen.", "Otherwise only to look at.")}
        checked={access === "edit"}
        onChange={checked => setAccess(checked ? "edit" : "view")}
      />
    </Form>
  );
}

function EntryForm({
  dialog,
  remove,
  ...context
}: EditorContext & {
  dialog: Extract<EditDialog, { kind: "trainings" | "matches" }>;
  remove?: () => void;
}) {
  const [kind, setKind] = useState<EntryKind>(dialog.kind);
  const shared = { teamId: dialog.teamId, day: dialog.day, onKind: dialog.choose ? setKind : undefined, remove };
  return kind === "trainings" ? (
    <TrainingForm item={dialog.kind === "trainings" ? dialog.item : undefined} {...shared} {...context} />
  ) : (
    <MatchForm
      {...(dialog.kind === "matches" && { item: dialog.item, startAtNotes: dialog.notes })}
      {...shared}
      {...context}
    />
  );
}

export function EditForm({ dialog, remove, ...context }: EditorContext & { dialog: EditDialog; remove?: () => void }) {
  switch (dialog.kind) {
    case "people":
      return <PersonForm item={dialog.item} {...context} />;
    case "teams":
      return <TeamForm item={dialog.item} remove={remove} {...context} />;
    case "trainings":
    case "matches":
      return <EntryForm dialog={dialog} remove={remove} {...context} />;
    case "news":
      return <NewsForm item={dialog.item} remove={remove} {...context} />;
    case "assignments":
      return <AssignmentForm dialog={dialog} remove={remove} {...context} />;
  }
}
