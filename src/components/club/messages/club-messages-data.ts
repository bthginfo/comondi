import type { ClubRole } from "@/lib/club/model";
import type { ClubAudience, ClubMessageChoices } from "@/lib/club/messages-model";

export type MessageLanguage = "de" | "en";
export type MessageText = (de: string, en: string) => string;
export type MailboxTab = "inbox" | "sent";

export const subjectLimit = 120;
export const bodyLimit = 5_000;

export class ClubMessageRequestError extends Error {
  constructor(readonly status: number) {
    super("Club message request failed");
  }
}

export async function messageRequest<T>(
  path: string,
  owner: boolean,
  language: MessageLanguage,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Accept-Language", language);
  if (init.body) headers.set("Content-Type", "application/json");
  if (owner) headers.set("x-club-workspace", "cms");
  const response = await fetch("/api/club/messages" + path, { ...init, headers, cache: "no-store" });
  if (!response.ok) throw new ClubMessageRequestError(response.status);
  return response.json() as Promise<T>;
}

export function requestProblem(error: unknown, t: MessageText, fallback: string) {
  if (!(error instanceof ClubMessageRequestError)) return fallback;
  if (error.status === 401)
    return t("Deine Sitzung ist abgelaufen. Melde dich neu an.", "Your session has expired. Sign in again.");
  if (error.status === 403 || error.status === 404)
    return t("Darauf hast du gerade keinen Zugriff.", "You don’t have access to this right now.");
  if (error.status === 429) return t("Das war gerade zu oft. Warte kurz.", "That was too often. Wait a moment.");
  return fallback;
}

const roleNames: Record<ClubRole, readonly [string, string]> = {
  member: ["Alle Mitglieder", "All members"],
  coach: ["Alle Trainer", "All coaches"],
  board: ["Gesamter Vorstand", "All board members"],
  admin: ["Alle Admins", "All admins"],
};

export type MessageGroup = {
  name: string;
  audience: Exclude<ClubAudience, { kind: "person" }>;
};

/** Everybody this account may write to: people one by one, and groups that get an announcement. */
export function messageGroups(choices: ClubMessageChoices | undefined, t: MessageText): MessageGroup[] {
  return [
    ...(choices?.teams ?? []).map(({ id, name }) => ({ name, audience: { kind: "team", id } as const })),
    ...(choices?.club ? [{ name: t("Gesamter Verein", "Whole club"), audience: { kind: "club" } as const }] : []),
    ...(choices?.roles ?? []).map(role => ({ name: t(...roleNames[role]), audience: { kind: "role", role } as const })),
  ];
}

export function replySubject(subject: string) {
  return (/^(re|aw):/i.test(subject) ? subject : "Re: " + subject).slice(0, subjectLimit);
}

export function messageName(id: string | undefined, name: string, t: MessageText) {
  return id === "cms-owner" ? t("Vereinsbüro", "Club office") : name;
}
