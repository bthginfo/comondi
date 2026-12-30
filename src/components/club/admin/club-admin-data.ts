import type {
  ClubActor,
  ClubAssignment,
  ClubInvite,
  ClubMatch,
  ClubNews,
  ClubPerson,
  ClubRole,
  ClubRsvp,
  ClubStatus,
  ClubTeam,
  ClubTraining,
  ClubWorkspace,
} from "@/lib/club/model";

export type Language = "de" | "en";
export type Text = (de: string, en: string) => string;
export type Copy = readonly [string, string];

export const clubViews = [
  "overview",
  "people",
  "teams",
  "trainings",
  "fixtures",
  "news",
  "messages",
  "tactics",
  "appearance",
] as const;
export type ClubView = (typeof clubViews)[number];

export const viewLabels: Record<ClubView, Copy> = {
  overview: ["Woche", "This week"],
  people: ["Personen", "People"],
  teams: ["Teams", "Teams"],
  trainings: ["Trainings", "Training"],
  fixtures: ["Spiele", "Matches"],
  news: ["Neuigkeiten", "News"],
  messages: ["Nachrichten", "Messages"],
  tactics: ["Taktiken", "Tactics"],
  appearance: ["Darstellung", "Appearance"],
};

export const roleLabels: Record<ClubRole, Copy> = {
  member: ["Mitglied", "Member"],
  coach: ["Trainer", "Coach"],
  board: ["Vorstand", "Board"],
  admin: ["Vereinsadmin", "Club admin"],
};

/** What somebody may do with a role, for the moment in which it is chosen. */
export const roleNotes: Record<ClubRole, Copy> = {
  member: [
    "Sagt zu oder ab, sieht Termine und Ergebnisse, liest und schreibt Nachrichten.",
    "Replies to training, sees dates and results, reads and writes messages.",
  ],
  coach: [
    "Trägt für die eigenen Teams Trainings, Spiele und Ergebnisse ein und sieht, wer kommt.",
    "Enters training, matches and results for their own teams and sees who is coming.",
  ],
  board: [
    "Pflegt alle Teams, Termine und Neuigkeiten und legt fest, wer welches Team leitet.",
    "Looks after all teams, dates and news, and decides who leads which team.",
  ],
  admin: [
    "Darf alles im Verein, auch einladen, Rollen vergeben und den Mitgliederbereich gestalten.",
    "May do everything in the club, including invitations, roles and the look of the member area.",
  ],
};

export const statusLabels: Record<ClubStatus, Copy> = {
  invited: ["Eingeladen", "Invited"],
  active: ["Aktiv", "Active"],
  disabled: ["Deaktiviert", "Disabled"],
};

export const matchLabels: Record<ClubMatch["status"], Copy> = {
  scheduled: ["Geplant", "Scheduled"],
  final: ["Gespielt", "Played"],
  cancelled: ["Abgesagt", "Cancelled"],
};

export const responseLabels: Record<ClubRsvp, Copy> = {
  yes: ["Dabei", "Going"],
  maybe: ["Vielleicht", "Maybe"],
  no: ["Nicht dabei", "Not going"],
};

export type Records = {
  people: ClubPerson;
  teams: ClubTeam;
  trainings: ClubTraining;
  matches: ClubMatch;
  news: ClubNews;
  assignments: ClubAssignment;
};

export type Fields = {
  people: Partial<Pick<ClubPerson, "name" | "position" | "jersey" | "bio" | "teamIds" | "role" | "status">>;
  teams: Pick<
    ClubTeam,
    "name" | "shortName" | "description" | "color" | "category" | "competition" | "season" | "homeVenue"
  > & { managerIds?: string[] };
  trainings: Pick<ClubTraining, "teamId" | "title" | "startsAt" | "endsAt" | "location" | "details" | "equipment">;
  matches: Omit<ClubMatch, "id" | "revision">;
  news: Omit<ClubNews, "id" | "revision" | "updatedAt">;
  assignments: Omit<ClubAssignment, "id" | "revision" | "updatedAt">;
};

export type InviteFields = Pick<ClubInvite, "name" | "email" | "role"> & { teamIds: string[]; deliver: boolean };
export type Invitation = {
  invite: ClubInvite;
  link: string;
  delivery: "sent" | "link" | "unavailable" | "failed";
};

export type Resource = keyof Records;
export type EditDialog =
  | { kind: "people"; item: ClubPerson }
  | { kind: "teams"; item?: ClubTeam }
  | { kind: "trainings"; item?: ClubTraining; teamId?: string; day?: number; choose?: boolean }
  | {
      kind: "matches";
      item?: ClubMatch;
      teamId?: string;
      /** Opens the two big numbers instead of the form. */
      finish?: boolean;
      /** The result is known, the website is what is missing. */
      publish?: boolean;
      /** The notes for the team are what somebody came for: the form starts there. */
      notes?: boolean;
      /** A day of the week that was tapped, counted by dayIndex. */
      day?: number;
      /** Training or match is still open. */
      choose?: boolean;
    }
  | { kind: "news"; item?: ClubNews }
  | { kind: "assignments"; item?: ClubAssignment; playId?: string };

export type SaveResource = <K extends Resource>(kind: K, fields: Fields[K], item?: Records[K]) => void;
export type ClubDialog =
  | EditDialog
  | { kind: "invite"; previous?: ClubInvite; teamIds?: string[]; role?: ClubRole }
  | { kind: "invited"; result: Invitation }
  | { kind: "revoke"; invite: ClubInvite }
  | { kind: "reset"; person: ClubPerson }
  | { kind: "leads"; id: string }
  | { kind: "roster"; id: string }
  | { kind: "attendance"; id: string }
  | { kind: "remove"; resource: Exclude<Resource, "people">; id: string; revision: number; label: string };

/** What every area of the administration gets from the shell. */
export type ViewProps = {
  workspace: ClubWorkspace;
  language: Language;
  now: number;
  t: Text;
  query: string;
  teamId: string;
  /** The entry that has just been saved; it lights up for a moment. */
  saved?: string;
  open: (dialog: ClubDialog) => void;
  navigate: (view: ClubView, teamId?: string) => void;
  clearFilters: () => void;
};

export function clubView(value: string | null | undefined): ClubView {
  return clubViews.find(view => view === value) ?? "overview";
}

export function isClubAdmin(actor: ClubActor) {
  return actor.owner || actor.role === "admin";
}

export function isClubWide(actor: ClubActor) {
  return isClubAdmin(actor) || actor.role === "board";
}

export function managesTeam(actor: ClubActor, teamId: string) {
  return isClubWide(actor) || actor.teamIds.includes(teamId);
}

export function canAssignClubPlays(workspace: ClubWorkspace) {
  return workspace.capabilities.coachStudio && workspace.capabilities.assign;
}

export function editsPerson(actor: ClubActor, person: ClubPerson) {
  return isClubWide(actor) || actor.id === person.id || person.teamIds.some(id => managesTeam(actor, id));
}

export function textFilter(language: Language, query: string) {
  const normalize = (value: string) =>
    value
      .toLocaleLowerCase(language)
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "");
  const needle = normalize(query.trim());
  return (...values: (string | null | undefined)[]) =>
    !needle || values.some(value => value && normalize(value).includes(needle));
}

export class ClubRequestError extends Error {
  constructor(
    readonly status: number,
    message = "",
  ) {
    super(message);
  }
}

const revisionMessage = "This entry changed. Refresh it before saving.";

export function isRevisionConflict(error: unknown) {
  return error instanceof ClubRequestError && error.status === 409 && error.message === revisionMessage;
}

export async function clubRequest<T>(path: string, owner: boolean, method = "GET", body?: object): Promise<T> {
  const headers = new Headers();
  if (owner) headers.set("x-club-workspace", "cms");
  if (body) headers.set("Content-Type", "application/json");
  const response = await fetch("/api/club" + path, {
    method,
    headers,
    cache: "no-store",
    credentials: "same-origin",
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok)
    throw new ClubRequestError(response.status, typeof payload?.error === "string" ? payload.error : "");
  if (!payload || typeof payload !== "object") throw new ClubRequestError(502);
  return payload as T;
}

export function requestProblem(error: unknown): Copy {
  if (!(error instanceof ClubRequestError))
    return [
      "Keine Verbindung. Was du eingegeben hast, steht noch hier. Versuch es gleich noch einmal.",
      "No connection. What you entered is still here. Try again in a moment.",
    ];
  const specific: Record<string, Copy> = {
    [revisionMessage]: [
      "Jemand anderes hat das inzwischen geändert. Lade den aktuellen Stand, deine Eingaben gehen dabei verloren.",
      "Somebody else has changed this in the meantime. Load the latest version; your entries will be lost.",
    ],
    "An account already exists for this email.": [
      "Für diese E-Mail-Adresse gibt es bereits ein Konto.",
      "An account already exists for this email.",
    ],
    "You cannot reset your own access.": [
      "Deinen eigenen Zugang kannst du nicht zurücksetzen.",
      "You cannot reset your own access.",
    ],
    "The club needs at least one active admin.": [
      "Der Verein braucht mindestens einen aktiven Admin. Gib zuerst einer anderen Person diese Rolle.",
      "The club needs at least one active admin. Give another person this role first.",
    ],
    "Only active accounts can be reset.": [
      "Nur aktive Konten lassen sich zurücksetzen.",
      "Only active accounts can be reset.",
    ],
    "The club directory has reached its capacity.": [
      "Das Mitgliederverzeichnis hat sein Limit erreicht.",
      "The club directory has reached its capacity.",
    ],
    "This list has reached its capacity.": [
      "Diese Liste hat ihr Limit erreicht.",
      "This list has reached its capacity.",
    ],
    "This person needs a valid invitation to activate their account.": [
      "Die Person benötigt zur Aktivierung eine gültige Einladung.",
      "This person needs a valid invitation to activate their account.",
    ],
    "Responses for this training are closed.": [
      "Die Rückmeldung zu diesem Training ist geschlossen.",
      "Responses for this training are closed.",
    ],
    "This play is already assigned to the selected audience.": [
      "Diese Taktik ist der ausgewählten Zielgruppe bereits zugewiesen.",
      "This play is already assigned to the selected audience.",
    ],
    "End time must be after the start time.": [
      "Das Ende muss nach dem Beginn liegen.",
      "End time must be after the start time.",
    ],
    "Enter both scores to mark the match as final.": [
      "Für ein Ergebnis fehlen noch beide Zahlen.",
      "Enter both scores to mark the match as final.",
    ],
    "Select active coaches or club admins as team leads.": [
      "Ein Team leiten können nur Trainer und Vereinsadmins mit aktivem Zugang.",
      "Select active coaches or club admins as team leads.",
    ],
  };
  if (Object.hasOwn(specific, error.message)) return specific[error.message];
  const details: Record<number, Copy> = {
    400: [
      "Etwas davon passt nicht. Prüf deine Eingaben noch einmal.",
      "Something doesn’t fit. Check your entries again.",
    ],
    401: ["Du bist nicht mehr angemeldet. Melde dich neu an.", "You’re no longer signed in. Sign in again."],
    403: ["Dein Zugang erlaubt diese Änderung nicht.", "Your account does not allow this change."],
    404: ["Diesen Eintrag gibt es nicht mehr.", "This entry is gone."],
    409: [
      "Das passt nicht zu einem Eintrag, den es schon gibt.",
      "This doesn’t fit with an entry that already exists.",
    ],
    429: ["Das waren viele Änderungen auf einmal. Warte einen Moment.", "That was a lot at once. Wait a moment."],
  };
  return (
    details[error.status] ?? [
      "Das hat gerade nicht geklappt. Versuch es gleich noch einmal.",
      "That didn’t work just now. Try again in a moment.",
    ]
  );
}
