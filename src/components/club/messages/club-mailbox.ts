"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  clubConversations,
  completeMessages,
  joinNewest,
  joinOlder,
  type ClubConversation,
  type MailboxList,
} from "@/lib/club/conversations";
import type { ClubAudience, ClubMessage, ClubMessageChoices, ClubMessagePage } from "@/lib/club/messages-model";
import { clubPost, type ClubLetter } from "@/lib/club/outgoing";
import { ClubMessageRequestError, messageRequest, type MailboxTab, type MessageLanguage } from "./club-messages-data";

/** A message on its way. It stands in the conversation at once and stays there until it has arrived. */
export type OutgoingMessage = {
  id: string;
  talk: string;
  subject: string;
  body: string;
  audience: ClubAudience;
  replyTo?: string;
  error?: unknown;
};
export type NewClubMessage = ClubLetter;

export type ClubMailbox = {
  status: "loading" | "ready" | "failed";
  /** Why loading failed. */
  error?: unknown;
  conversations: ClubConversation[];
  choices?: ClubMessageChoices;
  unread: number;
  outbox: OutgoingMessage[];
  /** Set while older messages can be loaded. */
  loadOlder?: () => Promise<void>;
  loadingOlder: boolean;
  refresh: () => Promise<void>;
  /** Refreshes what is older than this many milliseconds. For opening and coming back; there is no timer. */
  freshen: (age: number) => void;
  mark: (messages: readonly ClubMessage[], read: boolean) => void;
  /** Sends into a conversation. The text is safe in the outbox until the server has confirmed it. */
  send: (talk: string, message: NewClubMessage) => void;
  resend: (id: string) => void;
  discard: (id: string) => void;
  /** Sends an announcement and returns it as the server stored it. */
  announce: (message: NewClubMessage) => Promise<ClubMessage>;
  /** Half-written lines by conversation. */
  drafts: Map<string, string>;
  /** The announcement that is being answered in a private conversation. */
  answer?: { talk: string; message: ClubMessage };
  setAnswer: (answer?: { talk: string; message: ClubMessage }) => void;
};

let counter = 0;
const pageOf = ({ messages, nextBefore }: ClubMessagePage): MailboxList => ({ messages, nextBefore });

/**
 * The mailbox of the signed-in person. How many messages are unread is known from the start (one request), the other
 * half follows when somebody opens the messages. Opening, sending and coming back load; nothing asks on its own.
 */
export function useClubMailbox({
  owner,
  ownName,
  teamNames,
  language,
  open,
}: {
  owner: boolean;
  ownName: string;
  teamNames: readonly string[];
  language: MessageLanguage;
  open: boolean;
}): ClubMailbox {
  const [boxes, setBoxes] = useState<{ inbox?: MailboxList; sent?: MailboxList }>({});
  const [choices, setChoices] = useState<ClubMessageChoices>();
  const [error, setError] = useState<unknown>();
  const [outbox, setOutbox] = useState<OutgoingMessage[]>([]);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [answer, setAnswer] = useState<ClubMailbox["answer"]>();
  const [drafts] = useState(() => new Map<string, string>());
  const requests = useRef<Partial<Record<MailboxTab, AbortController>>>({});
  const loadedAt = useRef<Record<MailboxTab, number>>({ inbox: 0, sent: 0 });
  // Marks set here win over a page that was requested before them, and they reach the server one after the other.
  const marks = useRef(new Map<string, { version: number; read: boolean }>());
  const version = useRef(0);
  const marking = useRef(Promise.resolve());
  const sending = useRef(new Set<string>());

  const load = useCallback(
    async (tab: MailboxTab, before?: string) => {
      requests.current[tab]?.abort();
      const controller = new AbortController();
      requests.current[tab] = controller;
      const asked = version.current;
      try {
        const search = new URLSearchParams({ tab, ...(before ? { before } : {}) });
        const page = await messageRequest<ClubMessagePage>("?" + search, owner, language, {
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        const messages = page.messages.map(message => {
          const mark = marks.current.get(message.id);
          return tab === "inbox" && mark && mark.version > asked ? { ...message, read: mark.read } : message;
        });
        const next = pageOf({ ...page, messages });
        setChoices(page.choices);
        setError(undefined);
        if (!before) loadedAt.current[tab] = Date.now();
        setBoxes(current => ({
          ...current,
          [tab]: before && current[tab] ? joinOlder(current[tab], next) : joinNewest(current[tab], next),
        }));
      } catch (problem) {
        if (!controller.signal.aborted) setError(problem);
      } finally {
        if (requests.current[tab] === controller) delete requests.current[tab];
      }
    },
    [owner, language],
  );

  // The names of groups come from the server in the language of the page, so a new language starts over.
  useEffect(() => {
    const running = requests.current;
    setBoxes({});
    loadedAt.current = { inbox: 0, sent: 0 };
    void load("inbox");
    return () => {
      // Forgotten at once, so whoever loads next does not wait for a request that has just been stopped.
      for (const tab of ["inbox", "sent"] as const) {
        running[tab]?.abort();
        delete running[tab];
      }
    };
  }, [load]);

  const freshen = useCallback(
    (age: number) => {
      for (const tab of ["inbox", ...(open ? (["sent"] as const) : [])] as const)
        if (!requests.current[tab] && Date.now() - loadedAt.current[tab] > age) void load(tab);
    },
    [load, open],
  );
  useEffect(() => {
    if (open) freshen(15_000);
  }, [open, freshen]);

  const mark = useCallback(
    (messages: readonly ClubMessage[], read: boolean) => {
      const changed = messages.filter(message => !message.sent && message.read !== read).map(message => message.id);
      if (!changed.length) return;
      const show = (ids: readonly string[], value: boolean) => {
        const next = ++version.current;
        for (const id of ids) marks.current.set(id, { version: next, read: value });
        setBoxes(current => ({
          ...current,
          inbox: current.inbox && {
            ...current.inbox,
            messages: current.inbox.messages.map(message =>
              ids.includes(message.id) ? { ...message, read: value } : message,
            ),
          },
        }));
      };
      show(changed, read);
      marking.current = marking.current.then(async () => {
        for (const [index, id] of changed.entries())
          try {
            if (marks.current.get(id)?.read === read)
              await messageRequest("/" + encodeURIComponent(id), owner, language, {
                method: "PATCH",
                body: JSON.stringify({ read }),
                // Whoever reads and closes the app at once has read it all the same.
                keepalive: true,
              });
          } catch {
            // Nothing is lost: the rest stays the way the server knows it and is tried again with the next visit.
            show(changed.slice(index), !read);
            return;
          }
      });
    },
    [owner, language],
  );

  const [once] = useState(() =>
    clubPost(problem => problem instanceof ClubMessageRequestError && problem.status < 500),
  );
  const post = useCallback(
    (letter: NewClubMessage) => {
      const { subject, body, audience, replyTo } = letter;
      return once(letter, {
        send: async () => {
          const { message } = await messageRequest<{ message: ClubMessage }>("", owner, language, {
            method: "POST",
            body: JSON.stringify({ subject, body, audience, replyTo }),
          });
          return message;
        },
        sent: async () => (await messageRequest<ClubMessagePage>("?tab=sent", owner, language)).messages,
      });
    },
    [once, owner, language],
  );
  const stored = useCallback((message: ClubMessage) => {
    setBoxes(current => ({
      ...current,
      sent: {
        nextBefore: current.sent?.nextBefore,
        messages: [message, ...(current.sent?.messages ?? []).filter(entry => entry.id !== message.id)],
      },
    }));
  }, []);

  const deliver = useCallback(
    async (entry: OutgoingMessage) => {
      if (sending.current.has(entry.id)) return;
      sending.current.add(entry.id);
      setOutbox(current => [...current.filter(item => item.id !== entry.id), { ...entry, error: undefined }]);
      try {
        stored(await post(entry));
        setOutbox(current => current.filter(item => item.id !== entry.id));
      } catch (problem) {
        setOutbox(current => current.map(item => (item.id === entry.id ? { ...item, error: problem } : item)));
      } finally {
        sending.current.delete(entry.id);
      }
    },
    [post, stored],
  );

  const complete = useMemo(
    () => (boxes.inbox && boxes.sent ? completeMessages(boxes.inbox, boxes.sent) : undefined),
    [boxes],
  );
  // The list of teams is made anew with every render; its names decide.
  const teamKey = teamNames.join("\n");
  const conversations = useMemo(
    () => (complete ? clubConversations(complete.messages, { ownName, teamNames: teamKey.split("\n") }) : []),
    [complete, ownName, teamKey],
  );
  const older = complete?.older;

  return {
    status: complete ? "ready" : error ? "failed" : "loading",
    error,
    conversations,
    choices,
    unread: boxes.inbox?.messages.filter(message => !message.read).length ?? 0,
    outbox,
    loadingOlder,
    loadOlder: older
      ? async () => {
          setLoadingOlder(true);
          await load(older, boxes[older]?.nextBefore);
          setLoadingOlder(false);
        }
      : undefined,
    refresh: async () => {
      setError(undefined);
      await Promise.all([load("inbox"), load("sent")]);
    },
    freshen,
    mark,
    send: (talk, message) => void deliver({ ...message, talk, id: "outgoing-" + ++counter }),
    resend: id => {
      const entry = outbox.find(item => item.id === id);
      if (entry) void deliver(entry);
    },
    discard: id => setOutbox(current => current.filter(item => item.id !== id)),
    announce: async message => {
      const result = await post(message);
      stored(result);
      return result;
    },
    drafts,
    answer,
    setAnswer,
  };
}
