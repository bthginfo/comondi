import type { ClubAudience, ClubMessage } from "./messages-model";

/** What somebody wants to send. */
export type ClubLetter = {
  subject: string;
  body: string;
  audience: ClubAudience;
  replyTo?: string;
  /** The name of the group the way the server writes it, so two teams with the same announcement stay apart. */
  group?: string;
};

type Connection = {
  send: () => Promise<ClubMessage>;
  /** The newest messages of the sender, from the server. */
  sent: () => Promise<readonly ClubMessage[]>;
};

/**
 * The clock of a phone and the one of the server never agree to the second. Being generous costs nothing: whoever is
 * taken for the recipient of this message got the very same words just before.
 */
const CLOCKS = 120_000;

/** Whether this is the message that was sent: the same words, to the same people, not older than the first attempt. */
export function isLetter(message: ClubMessage, letter: ClubLetter, since: number) {
  const { audience, group } = letter;
  const partner = message.replyToPerson?.id;
  return (
    message.subject === letter.subject &&
    message.body === letter.body &&
    (message.replyTo ?? "") === (letter.replyTo ?? "") &&
    Date.parse(message.createdAt) > since - CLOCKS &&
    (audience.kind === "person"
      ? !partner || partner === audience.id
      : !partner && (!group || message.audienceLabel === group))
  );
}

/**
 * Sends every message once, also over a bad connection. A lost answer does not mean a lost message: before the same
 * words go to the same people again, the list of sent messages is asked, and if it cannot be read nothing goes out.
 */
export function clubPost(
  /** The server has said no. Everything else leaves open whether the message arrived. */
  refused: (problem: unknown) => boolean,
  now: () => number = Date.now,
) {
  /** Attempts nobody knows the end of, and when the first one began. */
  const open = new Map<string, number>();
  /** Messages that already belong to an attempt: the next one with the same words is another one. */
  const taken = new Set<string>();

  return async (letter: ClubLetter, { send, sent }: Connection): Promise<ClubMessage> => {
    const { subject, body, audience, replyTo } = letter;
    const key = JSON.stringify([subject, body, Object.values(audience), replyTo]);
    const find = (messages: readonly ClubMessage[], since: number) =>
      messages.find(message => !taken.has(message.id) && isLetter(message, letter, since));
    const done = (message: ClubMessage) => {
      taken.add(message.id);
      open.delete(key);
      return message;
    };
    const before = open.get(key);
    if (before !== undefined) {
      const arrived = find(await sent(), before);
      if (arrived) return done(arrived);
    }
    const since = before ?? now();
    try {
      return done(await send());
    } catch (problem) {
      if (refused(problem)) throw problem;
      open.set(key, since);
      const arrived = find(await sent().catch(() => []), since);
      if (!arrived) throw problem;
      return done(arrived);
    }
  };
}
