"use client";

import { ArrowDown, Mail, Megaphone, SendHorizontal, X } from "lucide-react";
import {
  Fragment,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  clockTime,
  clubFormat,
  dayNoon,
  daysUntil,
  dayTitle,
  spokenCount,
  upperFirst,
  dayIndex,
} from "@/lib/club/clock";
import {
  CLUB_OFFICE,
  firstWords,
  spokenSubject,
  threadDays,
  type ClubConversation,
  type ThreadEntry,
} from "@/lib/club/conversations";
import type { ClubMessage } from "@/lib/club/messages-model";
import { firstName } from "@/lib/club/names";
import type { ClubMailbox, OutgoingMessage } from "./club-mailbox";
import {
  bodyLimit,
  messageGroups,
  messageName,
  replySubject,
  requestProblem,
  type MessageGroup,
  type MessageLanguage,
  type MessageText,
} from "./club-messages-data";
import { ClubMessageCompose, ClubNotice } from "./club-message-compose";
import styles from "./club-messages.module.css";

export { messageName };

/** Picture of a person, shirt of a team, crest of the club. Member area and administration bring their own. */
export type FaceRenderer = (face: { personId?: string; name: string; group?: boolean }, size: number) => ReactNode;

export type TalkPartner = {
  key: string;
  kind: "person" | "group";
  name: string;
  /** Missing if this person cannot be written to (any more). */
  personId?: string;
  conversation?: ClubConversation;
};
type Known = readonly { id: string; name: string }[];

const textFor =
  (language: MessageLanguage): MessageText =>
  (de, en) =>
    language === "de" ? de : en;
const personIn = (key: string) => (key.startsWith("person:") ? key.slice(7) : undefined);

/** Who a conversation is with, also before the first message. `people` helps with names nobody has written to yet. */
export function talkPartner(
  mailbox: ClubMailbox,
  key: string | undefined,
  language: MessageLanguage,
  people: Known = [],
): TalkPartner | undefined {
  if (!key) return undefined;
  const t = textFor(language);
  // Whoever sent an announcement may be answered, also by somebody who could not write to them first.
  const answered = mailbox.answer?.talk === key ? mailbox.answer.message : undefined;
  const conversation = mailbox.conversations.find(entry => entry.key === key);
  const id = personIn(key);
  const allowed = mailbox.choices?.people.find(entry => entry.id === id);
  const personId = conversation?.personId ?? allowed?.id ?? answered?.replyToPerson?.id;
  if (conversation) {
    const { kind, name } = conversation;
    return { key, kind, conversation, name: messageName(id, name, t), personId };
  }
  if (id) {
    const name = allowed?.name ?? answered?.senderName ?? people.find(entry => entry.id === id)?.name ?? "";
    return name || id === CLUB_OFFICE ? { key, kind: "person", name: messageName(id, name, t), personId } : undefined;
  }
  return key.startsWith("group:") ? { key, kind: "group", name: key.slice(6) } : undefined;
}

/** The state of the mailbox is its title. */
export function mailboxTitle(mailbox: ClubMailbox, language: MessageLanguage) {
  const { unread, status, conversations } = mailbox;
  if (unread)
    return language === "en"
      ? upperFirst(spokenCount(unread, "en")) + (unread === 1 ? " new message" : " new messages")
      : upperFirst(spokenCount(unread, "de", "eine")) + (unread === 1 ? " neue Nachricht" : " neue Nachrichten");
  if (status === "ready" && conversations.length) return language === "en" ? "All caught up" : "Alles gelesen";
  return language === "en" ? "Messages" : "Nachrichten";
}

/** Today the time, then the day: "18:04", "Gestern", "Montag", "3. Dez." */
function listTime(value: string, now: number, language: MessageLanguage, zone: string) {
  const days = -daysUntil(value, now, zone);
  if (days <= 0) return clockTime(value, language, zone);
  if (days === 1) return language === "en" ? "Yesterday" : "Gestern";
  return clubFormat(value, language, days < 7 ? { weekday: "long" } : { day: "numeric", month: "short" }, zone);
}

type Shared = {
  mailbox: ClubMailbox;
  language: MessageLanguage;
  timeZone: string;
  now: number;
  face: FaceRenderer;
  people: Known;
};

function ConversationList({
  talk,
  onTalk,
  onCompose,
  ...shared
}: Shared & { talk?: string; onTalk: (talk: string) => void; onCompose: () => void }) {
  const { mailbox, language, timeZone, now, face, people } = shared;
  const t = textFor(language);
  if (mailbox.status === "failed")
    return (
      <div className={styles.empty} role="alert">
        <strong>
          {requestProblem(
            mailbox.error,
            t,
            t("Deine Nachrichten sind gerade nicht erreichbar.", "Your messages can’t be reached right now."),
          )}
        </strong>
        <button type="button" className={styles.button} onClick={() => void mailbox.refresh()}>
          {t("Noch einmal laden", "Load again")}
        </button>
      </div>
    );
  if (mailbox.status === "loading")
    return (
      <div className={styles.waiting} role="status">
        <span className={styles.sr}>{t("Nachrichten werden geladen", "Loading messages")}</span>
        {[0, 1, 2].map(row => (
          <i key={row} aria-hidden="true" />
        ))}
      </div>
    );
  // A conversation that so far only has a message on its way stands in the list as well.
  const keys = [
    ...new Set([
      ...mailbox.outbox.map(entry => entry.talk).filter(key => !mailbox.conversations.some(row => row.key === key)),
      ...mailbox.conversations.map(entry => entry.key),
    ]),
  ];
  if (!keys.length)
    return (
      <div className={styles.empty}>
        <strong>{t("Noch keine Nachrichten", "No messages yet")}</strong>
        <p>
          {t(
            "Hier landet, was dir dein Verein schreibt. Du kannst auch selbst anfangen.",
            "Everything your club writes to you arrives here. You can also start yourself.",
          )}
        </p>
        <button type="button" className={styles.primary} onClick={onCompose}>
          {t("Neue Nachricht", "New message")}
        </button>
      </div>
    );
  const you = t("Du: ", "You: ");
  return (
    <>
      <ul className={styles.list} role="list" aria-label={t("Gespräche", "Conversations")}>
        {keys.map(key => {
          const partner = talkPartner(mailbox, key, language, people);
          if (!partner) return null;
          const { conversation, name, kind } = partner;
          const last = conversation?.last;
          const unread = conversation?.unread ?? 0;
          const waiting = mailbox.outbox.findLast(entry => entry.talk === key);
          const sender = last && messageName(last.senderId, firstName(last.senderName), t) + ": ";
          const text = waiting
            ? (waiting.error ? t("Nicht gesendet: ", "Not sent: ") : you) + waiting.body
            : last &&
              (last.sent ? you : kind === "group" ? sender : "") + (kind === "group" ? last.subject : last.body);
          return (
            <li key={key}>
              <button
                type="button"
                className={styles.row}
                aria-current={talk === key || undefined}
                data-unread={unread > 0 || undefined}
                onClick={() => onTalk(key)}
              >
                {face({ personId: personIn(key), name, group: kind === "group" }, 48)}
                <span className={styles.rowText}>
                  <span>
                    <strong>{name}</strong>
                    {kind === "group" && (
                      <Megaphone size={16} strokeWidth={1.75} role="img" aria-label={t("Ansagen", "Announcements")} />
                    )}
                    {last && <time dateTime={last.createdAt}>{listTime(last.createdAt, now, language, timeZone)}</time>}
                  </span>
                  <span data-problem={Boolean(waiting?.error) || undefined}>
                    <span>{text}</span>
                    {unread > 0 && (
                      <b>
                        <span className={styles.sr}>{t("Ungelesen: ", "Unread: ")}</span>
                        {unread}
                      </b>
                    )}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {mailbox.loadOlder && (
        <button
          type="button"
          className={styles.button + " " + styles.older}
          disabled={mailbox.loadingOlder}
          onClick={() => void mailbox.loadOlder?.()}
        >
          {mailbox.loadingOlder
            ? t("Wird geladen …", "Loading…")
            : t("Ältere Nachrichten laden", "Load older messages")}
        </button>
      )}
    </>
  );
}

function Bubble({
  entry,
  previous,
  language,
  timeZone,
  known,
}: {
  entry: ThreadEntry;
  previous?: ClubMessage;
  language: MessageLanguage;
  timeZone: string;
  known: ReadonlySet<string>;
}) {
  const t = textFor(language);
  const { message, first, last } = entry;
  // An answer to an announcement says which one; answers inside the conversation speak for themselves.
  const context =
    message.replyTo && !known.has(message.replyTo) ? message.subject.replace(/^(?:(?:re|aw):\s*)+/iu, "") : "";
  const subject = spokenSubject(message, previous);
  return (
    <li className={styles.bubble} data-own={message.sent || undefined} data-first={first || undefined}>
      <div>
        {context && <small>{t("Zu: ", "About: ") + context}</small>}
        {subject && <strong>{subject}</strong>}
        <p>{message.body}</p>
      </div>
      <time className={last ? undefined : styles.sr} dateTime={message.createdAt}>
        {clockTime(message.createdAt, language, timeZone)}
      </time>
    </li>
  );
}

function OnItsWay({
  entry,
  mailbox,
  language,
}: {
  entry: OutgoingMessage;
  mailbox: ClubMailbox;
  language: MessageLanguage;
}) {
  const t = textFor(language);
  return (
    <li className={styles.bubble} data-own data-first data-failed={Boolean(entry.error) || undefined}>
      <div>
        <p>{entry.body}</p>
      </div>
      {entry.error ? (
        <div className={styles.failed} role="alert">
          <p>
            {requestProblem(
              entry.error,
              t,
              t("Nicht gesendet. Prüfe deine Verbindung.", "Not sent. Check your connection."),
            )}
          </p>
          <button type="button" onClick={() => mailbox.resend(entry.id)}>
            {t("Noch einmal senden", "Send again")}
          </button>
          <button type="button" onClick={() => mailbox.discard(entry.id)}>
            {t("Verwerfen", "Discard")}
          </button>
        </div>
      ) : (
        <span className={styles.sending}>{t("Wird gesendet …", "Sending…")}</span>
      )}
    </li>
  );
}

const finePointer = () => matchMedia("(pointer: fine)").matches;

/** The line at the bottom. It grows with the text, and what was typed is still there after a look at another screen. */
function Writer({
  partner,
  mailbox,
  language,
}: {
  partner: TalkPartner;
  mailbox: ClubMailbox;
  language: MessageLanguage;
}) {
  const t = textFor(language);
  const [body, setBody] = useState(() => mailbox.drafts.get(partner.key) ?? "");
  const field = useRef<HTMLTextAreaElement>(null);
  const answer = mailbox.answer?.talk === partner.key ? mailbox.answer.message : undefined;
  const text = body.trim();
  const left = bodyLimit - body.length;

  useEffect(() => {
    if (finePointer()) field.current?.focus({ preventScroll: true });
  }, []);

  function change(value: string) {
    setBody(value);
    if (value.trim()) mailbox.drafts.set(partner.key, value);
    else mailbox.drafts.delete(partner.key);
  }
  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (!text || !partner.personId) return;
    const parent = answer ?? partner.conversation?.messages.findLast(entry => entry.replyToPerson);
    mailbox.send(partner.key, {
      subject: parent ? replySubject(parent.subject) : firstWords(text),
      body: text,
      audience: { kind: "person", id: partner.personId },
      replyTo: parent?.id,
    });
    change("");
    if (answer) mailbox.setAnswer(undefined);
    field.current?.focus({ preventScroll: true });
  }
  function keys(event: KeyboardEvent<HTMLTextAreaElement>) {
    // With a real keyboard Enter sends, as everywhere. On a phone the key makes a new line.
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing || !finePointer()) return;
    event.preventDefault();
    submit();
  }
  const label = t("Nachricht an ", "Message to ");
  return (
    <form className={styles.writer} onSubmit={submit}>
      {answer && (
        <p className={styles.answering}>
          <span>{t("Antwort auf: ", "Reply to: ") + answer.subject}</span>
          <button
            type="button"
            aria-label={t("Bezug entfernen", "Remove the reference")}
            onClick={() => mailbox.setAnswer(undefined)}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </p>
      )}
      <div>
        <textarea
          ref={field}
          rows={1}
          value={body}
          maxLength={bodyLimit}
          aria-label={label + partner.name}
          placeholder={label + messageName(personIn(partner.key), firstName(partner.name), t)}
          onChange={event => change(event.target.value)}
          onKeyDown={keys}
        />
        <button type="submit" disabled={!text} aria-label={t("Senden", "Send")}>
          <SendHorizontal size={20} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
      {left < 300 && <small role="status">{t(`Noch ${left} Zeichen`, `${left} characters left`)}</small>}
    </form>
  );
}

const nothing: ClubMessage[] = [];

function Conversation({
  partner,
  onTalk,
  onAnnounce,
  ...shared
}: Shared & {
  partner: TalkPartner;
  onTalk: (talk: string) => void;
  onAnnounce: (group: MessageGroup) => void;
}) {
  const { mailbox, language, timeZone, now } = shared;
  const t = textFor(language);
  const { conversation, key, name } = partner;
  const board = partner.kind === "group";
  const messages = conversation?.messages ?? nothing;
  const waiting = mailbox.outbox.filter(entry => entry.talk === key);
  const known = new Set(messages.map(message => message.id));
  const scroller = useRef<HTMLDivElement>(null);
  const [away, setAway] = useState(false);
  // What was new when the conversation was opened keeps its mark while it stays open.
  const [fresh] = useState(() => messages.filter(message => !message.sent && !message.read).map(entry => entry.id));
  const group = board ? messageGroups(mailbox.choices, t).find(entry => entry.name === name) : undefined;

  // Reading is done by looking. Each message is reported once; without a connection the next visit tries again.
  const reported = useRef(new Set<string>());
  const { mark } = mailbox;
  useEffect(() => {
    const unread = messages.filter(message => !message.sent && !message.read && !reported.current.has(message.id));
    if (!unread.length) return;
    for (const { id } of unread) reported.current.add(id);
    mark(unread, true);
  }, [messages, mark]);

  // Opens at the first new message or at the end; afterwards it follows as long as the end is in view.
  const count = messages.length + waiting.length;
  const opened = useRef(false);
  const atEnd = useRef(true);
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element || !count) return;
    const start = opened.current ? null : element.querySelector<HTMLElement>("[data-new]");
    if (start) element.scrollTop = start.offsetTop - 16;
    else if (!opened.current || atEnd.current) element.scrollTop = element.scrollHeight;
    opened.current = true;
  }, [count]);

  let previous: ClubMessage | undefined;
  return (
    <div className={styles.conversation}>
      <div
        ref={scroller}
        className={styles.scroller}
        tabIndex={0}
        role="log"
        aria-label={(board ? t("Ansagen: ", "Announcements: ") : t("Gespräch mit ", "Conversation with ")) + name}
        onScroll={event => {
          const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
          atEnd.current = scrollHeight - scrollTop - clientHeight < 90;
          setAway(!atEnd.current);
        }}
      >
        <div className={styles.thread} data-board={board || undefined}>
          {mailbox.loadOlder && messages.length > 0 && (
            <button
              type="button"
              className={styles.button + " " + styles.older}
              disabled={mailbox.loadingOlder}
              onClick={() => {
                atEnd.current = false;
                void mailbox.loadOlder?.();
              }}
            >
              {mailbox.loadingOlder ? t("Wird geladen …", "Loading…") : t("Ältere laden", "Load older ones")}
            </button>
          )}
          {!count && mailbox.status === "ready" && (
            <div className={styles.empty}>
              <strong>
                {board
                  ? t("Noch keine Ansage", "No announcement yet")
                  : t("Noch nichts geschrieben", "Nothing written yet")}
              </strong>
              <p>
                {board
                  ? t(`Ansagen an „${name}“ stehen hier.`, `Announcements to “${name}” appear here.`)
                  : t("Nur ihr beide lest hier mit.", "Only the two of you can read this.")}
              </p>
            </div>
          )}
          {threadDays(messages, timeZone).map(({ day, entries }) => (
            <section key={day}>
              <h3 className={styles.day}>
                {day === dayIndex(now, timeZone) - 1
                  ? t("Gestern", "Yesterday")
                  : dayTitle(dayNoon(day), now, language, timeZone)}
              </h3>
              <ol role="list">
                {entries.map(entry => {
                  const { message } = entry;
                  const before = previous;
                  previous = message;
                  const start = message.id === fresh[0] || undefined;
                  const time = clockTime(message.createdAt, language, timeZone);
                  if (!board)
                    return (
                      <Fragment key={message.id}>
                        {start && (
                          <li className={styles.new} data-new>
                            {t("Neu", "New")}
                          </li>
                        )}
                        <Bubble entry={entry} previous={before} language={language} timeZone={timeZone} known={known} />
                      </Fragment>
                    );
                  const sender = message.sent ? t("Du", "You") : messageName(message.senderId, message.senderName, t);
                  return (
                    <li key={message.id} data-new={start}>
                      <ClubNotice
                        subject={message.subject}
                        body={message.body}
                        meta={sender + ", " + time}
                        fresh={fresh.includes(message.id) ? t("Neu", "New") : undefined}
                        action={
                          message.sent
                            ? message.recipientCount !== undefined && (
                                <span>
                                  {message.recipientCount === 1
                                    ? t("An eine Person gesendet", "Sent to one person")
                                    : t(
                                        `An ${message.recipientCount} Personen gesendet`,
                                        `Sent to ${message.recipientCount} people`,
                                      )}
                                </span>
                              )
                            : message.replyToPerson && (
                                <button
                                  type="button"
                                  className={styles.button}
                                  onClick={() => {
                                    const talk = "person:" + message.replyToPerson!.id;
                                    mailbox.setAnswer({ talk, message });
                                    onTalk(talk);
                                  }}
                                >
                                  {t("Privat antworten", "Reply privately")}
                                </button>
                              )
                        }
                      />
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
          {waiting.length > 0 && (
            <ol role="list">
              {waiting.map(entry => (
                <OnItsWay key={entry.id} entry={entry} mailbox={mailbox} language={language} />
              ))}
            </ol>
          )}
        </div>
      </div>
      {away && (
        <button
          type="button"
          className={styles.toEnd}
          aria-label={t("Zur neuesten Nachricht", "To the latest message")}
          onClick={() => scroller.current?.scrollTo({ top: scroller.current.scrollHeight })}
        >
          <ArrowDown size={20} aria-hidden="true" />
        </button>
      )}
      {!board && partner.personId ? (
        <Writer partner={partner} mailbox={mailbox} language={language} />
      ) : (
        mailbox.status === "ready" && (
          <div className={styles.foot}>
            {group ? (
              <button type="button" className={styles.primary} onClick={() => onAnnounce(group)}>
                {t("Neue Ansage", "New announcement")}
              </button>
            ) : (
              <p>
                {board
                  ? t(
                      "Ansagen schreibt, wer das Team oder den Verein leitet.",
                      "Announcements are written by the people who run the team or the club.",
                    )
                  : conversation
                    ? t(`${name} hat keinen Zugang mehr.`, `${name} no longer has an account.`)
                    : t(
                        `${name} kannst du hier nicht direkt schreiben.`,
                        `You can’t write to ${name} directly from here.`,
                      )}
              </p>
            )}
          </div>
        )
      )}
    </div>
  );
}

/** Keeps the last received message as a reminder. */
export function keepUnread(mailbox: ClubMailbox, partner: TalkPartner | undefined) {
  const last = partner?.conversation?.messages.findLast(message => !message.sent);
  if (last) mailbox.mark([last], false);
}
export const canKeepUnread = (partner: TalkPartner | undefined) =>
  Boolean(partner?.conversation?.messages.some(message => !message.sent));

/**
 * Conversations, and one conversation. On wide screens both stand next to each other; on phones each is a screen of
 * its own, and the page around provides the title and the way back.
 */
export function ClubMessages({
  talk,
  onTalk,
  wide,
  composing,
  onComposing,
  ownName,
  people = [],
  ...rest
}: Omit<Shared, "people"> & {
  talk?: string;
  onTalk: (talk: string | undefined) => void;
  wide: boolean;
  /** The dialog for a new message; its button stands in the title of the page. */
  composing: boolean;
  onComposing: (open: boolean) => void;
  ownName: string;
  people?: Known;
}) {
  const shared: Shared = { ...rest, people };
  const { mailbox, language, face } = shared;
  const t = textFor(language);
  const [group, setGroup] = useState<MessageGroup>();
  const heading = useId();
  const partner = talkPartner(mailbox, talk, language, people);
  const open = (next: string) => {
    if (mailbox.answer && mailbox.answer.talk !== next) mailbox.setAnswer(undefined);
    onTalk(next);
  };
  const conversation = partner ? (
    <Conversation
      key={partner.key + mailbox.status}
      partner={partner}
      onTalk={onTalk}
      onAnnounce={setGroup}
      {...shared}
    />
  ) : (
    <div className={styles.empty} data-center>
      <p>
        {talk && mailbox.status === "ready"
          ? t("Dieses Gespräch gibt es nicht mehr.", "This conversation no longer exists.")
          : !talk && mailbox.conversations.length > 0 && t("Wähle links ein Gespräch.", "Pick a conversation.")}
      </p>
    </div>
  );
  return (
    <div className={styles.messages} data-wide={wide || undefined} data-talk={Boolean(talk) || undefined}>
      {(wide || !talk) && (
        <div className={styles.listPane} data-member-tour-list>
          <ConversationList talk={talk} onTalk={open} onCompose={() => onComposing(true)} {...shared} />
        </div>
      )}
      {wide ? (
        <section className={styles.pane} aria-labelledby={partner && heading}>
          {partner && (
            <header>
              {face({ personId: personIn(partner.key), name: partner.name, group: partner.kind === "group" }, 36)}
              <h2 id={heading}>{partner.name}</h2>
              {canKeepUnread(partner) && (
                <button
                  type="button"
                  className={styles.quiet}
                  onClick={() => {
                    onTalk(undefined);
                    keepUnread(mailbox, partner);
                  }}
                >
                  <Mail size={18} strokeWidth={1.75} aria-hidden="true" />
                  {t("Als ungelesen merken", "Keep as unread")}
                </button>
              )}
            </header>
          )}
          {conversation}
        </section>
      ) : (
        talk && conversation
      )}
      {(composing || group) && (
        <ClubMessageCompose
          mailbox={mailbox}
          group={group}
          language={language}
          face={face}
          ownName={ownName}
          onTalk={open}
          onClose={() => {
            setGroup(undefined);
            onComposing(false);
          }}
        />
      )}
    </div>
  );
}
