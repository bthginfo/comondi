import { CLUB_TIME_ZONE, dayIndex } from "./clock";
import type { ClubMessage } from "./messages-model";

/**
 * The mailbox as conversations. The server delivers two lists, received and sent; people remember who they talked to.
 * Private messages with one person form one conversation, announcements to a team, a role or the whole club form one
 * notice board each. Nothing is stored for this: the lists are only read differently.
 */
export type ClubConversation = {
  key: string;
  kind: "person" | "group";
  name: string;
  /** Set while the other person has an active account and can be answered. */
  personId?: string;
  /** Oldest first. */
  messages: ClubMessage[];
  last: ClubMessage;
  unread: number;
};

// The server names these groups itself, in the language of the request (messages.ts).
const groupLabels = new Set([
  "Gesamter Verein",
  "Whole club",
  "Alle Mitglieder",
  "All members",
  "Alle Trainer",
  "All coaches",
  "Gesamter Vorstand",
  "All board members",
  "Alle Admins",
  "All admins",
]);
const officeLabels = new Set(["Vereinsbüro", "Club office"]);
export const CLUB_OFFICE = "cms-owner";

function isAnnouncement(message: ClubMessage, own: string, teams: ReadonlySet<string>) {
  const label = message.audienceLabel;
  if (message.sent)
    return !message.replyToPerson && (groupLabels.has(label) || teams.has(label) || (message.recipientCount ?? 1) > 1);
  // Answers always go to one person. A person may share a name with a team; the own name and the club office decide.
  if (message.replyTo || label === own || officeLabels.has(label)) return false;
  return groupLabels.has(label) || teams.has(label);
}

export function clubConversations(
  messages: readonly ClubMessage[],
  { ownName, teamNames }: { ownName: string; teamNames: readonly string[] },
): ClubConversation[] {
  const teams = new Set(teamNames);
  const found = new Map<string, ClubConversation>();
  const byTime = [...new Map(messages.map(message => [message.id, message])).values()].sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
  );
  // A sent message names a former member only by the label it carried. If that person wrote as well, the id is known.
  const known = new Map<string, string>();
  for (const message of byTime) if (!message.sent) known.set(message.senderName, message.senderId);

  for (const message of byTime) {
    const group = isAnnouncement(message, ownName, teams);
    const id = group
      ? undefined
      : message.sent
        ? (message.replyToPerson?.id ?? known.get(message.audienceLabel))
        : message.senderId;
    const name = group
      ? message.audienceLabel
      : (message.replyToPerson?.name ?? (message.sent ? message.audienceLabel : message.senderName));
    const key = group ? "group:" + name : id ? "person:" + id : "name:" + name;
    const conversation = found.get(key);
    const unread = !message.sent && !message.read ? 1 : 0;
    if (!conversation)
      found.set(key, {
        key,
        kind: group ? "group" : "person",
        name,
        personId: group ? undefined : message.replyToPerson?.id,
        messages: [message],
        last: message,
        unread,
      });
    else {
      conversation.messages.push(message);
      conversation.last = message;
      conversation.name = name;
      conversation.personId ??= group ? undefined : message.replyToPerson?.id;
      conversation.unread += unread;
    }
  }
  return [...found.values()].sort((a, b) => b.last.createdAt.localeCompare(a.last.createdAt));
}

export type MailboxList = { messages: readonly ClubMessage[]; nextBefore?: string };

/**
 * Received and sent messages arrive in pages of their own. Where one list ends earlier than the other, everything
 * older would show only one side of a conversation, so it waits until the missing page has been loaded.
 */
export function completeMessages(inbox: MailboxList, sent: MailboxList) {
  const oldest = (page: MailboxList) => (page.nextBefore ? (page.messages.at(-1)?.createdAt ?? "") : "");
  const horizon = [oldest(inbox), oldest(sent)].sort().at(-1)!;
  return {
    messages: [...inbox.messages, ...sent.messages].filter(message => message.createdAt >= horizon),
    /** The list to continue with for older messages. */
    older: horizon ? ((oldest(inbox) === horizon ? "inbox" : "sent") as "inbox" | "sent") : undefined,
  };
}

const plainSubject = (subject: string) => subject.replace(/^(?:(?:re|aw|fwd|wg):\s*)+/iu, "").trim();

/** The subject of a private message typed in the conversation view: its first words. The server requires one. */
export function firstWords(body: string, limit = 60) {
  const line = body.trim().split(/\n/u)[0].replace(/\s+/gu, " ");
  const letters = Array.from(line);
  if (letters.length <= limit) return line;
  const cut = letters.slice(0, limit - 1).join("");
  return cut.replace(/\s+\S*$/u, "") + "…";
}

/** A subject is worth showing when somebody wrote one: not for answers, and not if it repeats the text. */
export function spokenSubject(message: ClubMessage, previous?: ClubMessage) {
  const subject = plainSubject(message.subject);
  if (!subject || message.replyTo) return "";
  if (message.body.replace(/\s+/gu, " ").startsWith(subject.replace(/…$/u, "").trim())) return "";
  return previous && plainSubject(previous.subject) === subject ? "" : subject;
}

/** The newest page joined with what is already there. Without a common message there may be a gap: start over. */
export function joinNewest(prior: MailboxList | undefined, page: MailboxList): MailboxList {
  const known = new Set(prior?.messages.map(message => message.id));
  if (!prior || !page.nextBefore || !page.messages.some(message => known.has(message.id))) return page;
  const fresh = new Set(page.messages.map(message => message.id));
  const rest = prior.messages.filter(message => !fresh.has(message.id));
  return { messages: [...page.messages, ...rest], nextBefore: rest.length ? prior.nextBefore : page.nextBefore };
}

export function joinOlder(prior: MailboxList, page: MailboxList): MailboxList {
  const known = new Set(prior.messages.map(message => message.id));
  return {
    messages: [...prior.messages, ...page.messages.filter(message => !known.has(message.id))],
    nextBefore: page.nextBefore,
  };
}

/** `first` and `last` mark a run: messages of one person that follow each other within a few minutes. */
export type ThreadEntry = { message: ClubMessage; first: boolean; last: boolean };
const RUN = 5 * 60_000;

/** A conversation by days on the club's calendar. */
export function threadDays(messages: readonly ClubMessage[], timeZone = CLUB_TIME_ZONE) {
  const days: { day: number; entries: ThreadEntry[] }[] = [];
  const follows = (previous: ClubMessage | undefined, next: ClubMessage | undefined) =>
    Boolean(
      previous &&
      next &&
      previous.senderId === next.senderId &&
      Date.parse(next.createdAt) - Date.parse(previous.createdAt) < RUN &&
      dayIndex(previous.createdAt, timeZone) === dayIndex(next.createdAt, timeZone),
    );
  messages.forEach((message, index) => {
    const day = dayIndex(message.createdAt, timeZone);
    const entry = {
      message,
      first: !follows(messages[index - 1], message),
      last: !follows(message, messages[index + 1]),
    };
    if (days.at(-1)?.day === day) days.at(-1)!.entries.push(entry);
    else days.push({ day, entries: [entry] });
  });
  return days;
}
