"use client";

import { ChevronRight, Search } from "lucide-react";
import { useDeferredValue, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { tapGuard } from "@/lib/club/taps";
import { ClubDialog, ClubDialogBody, ClubDialogFoot } from "../club-dialog";
import type { ClubMailbox } from "./club-mailbox";
import {
  bodyLimit,
  ClubMessageRequestError,
  messageGroups,
  messageName,
  requestProblem,
  subjectLimit,
  type MessageGroup,
  type MessageLanguage,
  type MessageText,
} from "./club-messages-data";
import type { FaceRenderer } from "./club-messages";
import styles from "./club-messages.module.css";

/** An announcement the way everybody gets it. */
export function ClubNotice({
  subject,
  body,
  meta,
  action,
  fresh,
}: {
  subject: string;
  body: string;
  meta: string;
  action?: ReactNode;
  /** The word "new", as long as it is. */
  fresh?: string;
}) {
  return (
    <article className={styles.notice}>
      <h4>{subject}</h4>
      <p>{body}</p>
      <footer>
        <span>
          {fresh && <b>{fresh}</b>}
          {meta}
        </span>
        {action}
      </footer>
    </article>
  );
}

type Step = "to" | "write" | "review";

/**
 * A new message. A person opens the conversation with them; a group gets an announcement with a headline, and before
 * it goes out to many people at once it is shown the way they will see it.
 */
export function ClubMessageCompose({
  mailbox,
  group: preset,
  language,
  face,
  ownName,
  onTalk,
  onClose,
}: {
  mailbox: ClubMailbox;
  /** Announcement to this group; without it the dialog starts with the question who it is for. */
  group?: MessageGroup;
  language: MessageLanguage;
  face: FaceRenderer;
  ownName: string;
  onTalk: (talk: string) => void;
  onClose: () => void;
}) {
  const t: MessageText = (de, en) => (language === "de" ? de : en);
  const [group, setGroup] = useState(preset);
  const [step, setStep] = useState<Step>(preset ? "write" : "to");
  const [search, setSearch] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [problem, setProblem] = useState("");
  const [sending, setSending] = useState(false);
  const [taps] = useState(() => tapGuard());
  const first = useRef<HTMLInputElement>(null);
  const query = useDeferredValue(search).trim().toLocaleLowerCase(language);
  const fits = (name: string) => name.toLocaleLowerCase(language).includes(query);
  const groups = messageGroups(mailbox.choices, t).filter(entry => fits(entry.name));
  const people = (mailbox.choices?.people ?? [])
    .map(person => ({ ...person, name: messageName(person.id, person.name, t) }))
    .filter(person => fits(person.name));
  const dirty = Boolean(subject.trim() || body.trim());

  // The first field gets the focus with a keyboard. On a phone it would push the list behind the keys.
  useEffect(() => {
    if (step === "write" || matchMedia("(pointer: fine)").matches) first.current?.focus({ preventScroll: true });
  }, [step]);

  function change() {
    setProblem("");
    setStep("write");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Both steps share one button. The second half of a double click must not skip the look at the whole message.
    if (sending || !group || !taps("next")) return;
    if (step === "write") {
      setProblem("");
      setStep("review");
      return;
    }
    setSending(true);
    setProblem("");
    try {
      const { name, audience } = group;
      await mailbox.announce({ subject: subject.trim(), body: body.trim(), audience, group: name });
      onTalk("group:" + group.name);
      onClose();
    } catch (error) {
      setProblem(
        requestProblem(
          error,
          t,
          error instanceof ClubMessageRequestError && error.status === 400
            ? t(
                "In dieser Gruppe ist gerade niemand mit einem aktiven Zugang.",
                "Nobody in this group has an active account right now.",
              )
            : t(
                "Das hat nicht geklappt. Prüfe deine Verbindung und versuch es noch einmal.",
                "That didn’t work. Check your connection and try again.",
              ),
        ),
      );
      setSending(false);
    }
  }

  if (step === "to")
    return (
      <ClubDialog title={t("Wem schreibst du?", "Who are you writing to?")} language={language} onClose={onClose}>
        <div className={styles.search}>
          <Search size={18} aria-hidden="true" />
          <input
            ref={first}
            type="search"
            value={search}
            autoComplete="off"
            aria-label={t("Namen suchen", "Find a name")}
            placeholder={t("Namen suchen", "Find a name")}
            onChange={event => setSearch(event.target.value)}
          />
        </div>
        <ClubDialogBody>
          {groups.length > 0 && (
            <section className={styles.choices}>
              <h3>{t("Ansage an viele", "Announcement to many")}</h3>
              <ul role="list">
                {groups.map(entry => (
                  <li key={entry.name}>
                    <button
                      type="button"
                      onClick={() => {
                        setGroup(entry);
                        setStep("write");
                      }}
                    >
                      {face({ name: entry.name, group: true }, 40)}
                      <span>{entry.name}</span>
                      <ChevronRight size={18} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {people.length > 0 && (
            <section className={styles.choices}>
              <h3>{groups.length ? t("Nur an eine Person", "To one person") : t("Personen", "People")}</h3>
              <ul role="list">
                {people.map(person => (
                  <li key={person.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onTalk("person:" + person.id);
                        onClose();
                      }}
                    >
                      {face({ personId: person.id, name: person.name }, 40)}
                      <span>{person.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {!groups.length && !people.length && (
            <p className={styles.hint} role="status">
              {query
                ? t("Niemand mit diesem Namen.", "Nobody with this name.")
                : t("Gerade gibt es niemanden zum Anschreiben.", "There is nobody to write to right now.")}
            </p>
          )}
        </ClubDialogBody>
      </ClubDialog>
    );

  if (!group) return null;
  const name = group.name;
  return (
    <ClubDialog
      title={
        step === "write" ? t("Ansage an ", "Announcement to ") + name : t("So kommt es an", "This is what they get")
      }
      intro={
        step === "review"
          ? t(
              "Geht an alle mit Zugang: " + name + ". Antworten bekommst nur du.",
              "Goes to everyone with an account: " + name + ". Only you get the replies.",
            )
          : undefined
      }
      language={language}
      busy={sending}
      dirty={step === "write" && dirty}
      onClose={step === "review" ? change : onClose}
    >
      <form onSubmit={submit}>
        <ClubDialogBody>
          {step === "write" && (
            <div className={styles.fields}>
              <label>
                {t("Überschrift", "Headline")}
                <input
                  ref={first}
                  value={subject}
                  maxLength={subjectLimit}
                  required
                  placeholder={t("Worum geht es?", "What’s it about?")}
                  onChange={event => setSubject(event.target.value)}
                />
              </label>
              <label>
                {t("Text", "Text")}
                <textarea
                  value={body}
                  maxLength={bodyLimit}
                  required
                  rows={6}
                  onChange={event => setBody(event.target.value)}
                />
              </label>
            </div>
          )}
          {step === "review" && (
            <ClubNotice subject={subject.trim()} body={body.trim()} meta={ownName + t(", jetzt", ", now")} />
          )}
          {problem && (
            <p role="alert" className={styles.problem}>
              {problem}
            </p>
          )}
        </ClubDialogBody>
        <ClubDialogFoot>
          {step === "review" ? (
            <button type="button" className={styles.button} disabled={sending} onClick={change}>
              {t("Zurück", "Back")}
            </button>
          ) : !preset && !dirty ? (
            <button type="button" className={styles.button} onClick={() => setStep("to")}>
              {t("Zurück", "Back")}
            </button>
          ) : (
            <button type="button" className={styles.button} data-leave>
              {t("Abbrechen", "Cancel")}
            </button>
          )}
          <button type="submit" className={styles.primary} disabled={sending || (step === "write" && !dirty)}>
            {sending
              ? t("Wird gesendet …", "Sending…")
              : step === "write"
                ? t("Weiter", "Next")
                : t("An alle senden", "Send to everyone")}
          </button>
        </ClubDialogFoot>
      </form>
    </ClubDialog>
  );
}
