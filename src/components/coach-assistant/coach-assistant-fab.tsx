"use client";

import { ArrowUp, Check, LoaderCircle } from "lucide-react";
import { useEffect, useId, useImperativeHandle, useRef, useState } from "react";
import type { FormEvent, Ref } from "react";
import { useAdminLanguage } from "@/components/admin/admin-language";
import { CoachMotionPitch } from "@/components/coach/coach-motion-pitch";
import { useCoachPlayback } from "@/components/coach/coach-playback";
import { Action, CoachDialog } from "@/components/coach/coach-ui";
import type { CoachAssistantResult } from "@/lib/coach/assistant";
import type { CoachPlay } from "@/lib/coach/model";
import styles from "./coach-assistant.module.css";

export interface CoachAssistantHandle {
  open: () => void;
}
interface CoachAssistantFabProps {
  ref?: Ref<CoachAssistantHandle>;
  available: boolean;
  playId?: string;
  draft?: CoachPlay;
  phaseId?: string;
  onApply: (next: CoachPlay, captured?: CoachPlay) => boolean | Promise<boolean>;
  /** The studio opens the assistant from its own menu; nothing floats above the field. */
  hidden?: boolean;
}

/** Asks the assistant in plain words. What it proposes plays here first and only then goes into the draft. */
export function CoachAssistantFab({ ref, available, playId, draft, phaseId, onApply }: CoachAssistantFabProps) {
  const { language, t } = useAdminLanguage(draft?.locale);
  const copy = (de: string, english: string) => (language === "en" ? english : de);
  const id = useId();
  const input = useRef<HTMLTextAreaElement>(null);
  const request = useRef<AbortController | null>(null);
  const captured = useRef<CoachPlay | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [proposal, setProposal] = useState<CoachAssistantResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState("");

  useImperativeHandle(ref, () => ({ open: () => available && setOpen(true) }), [available]);
  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);
  useEffect(() => () => request.current?.abort(), []);

  function close() {
    request.current?.abort();
    request.current = null;
    setBusy(false);
    setOpen(false);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!available || request.current || message.trim().length < 3) return;
    const controller = new AbortController();
    request.current = controller;
    captured.current = draft;
    setBusy(true);
    setError("");
    setProposal(null);
    try {
      const response = await fetch("/api/coach/assistant", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, language, playId, phaseId, draft }),
      });
      const payload = await response.json().catch(() => ({}));
      if (controller.signal.aborted) return;
      if (response.ok && payload.result) setProposal(payload.result);
      else
        setError(
          payload.error
            ? t(payload.error)
            : copy("Der Assistent ist gerade nicht erreichbar.", "The assistant is temporarily unavailable."),
        );
    } catch {
      if (!controller.signal.aborted)
        setError(
          copy(
            "Keine Verbindung. Deine Anfrage steht noch da, versuche es gleich noch einmal.",
            "No connection. Your request is still here, try again in a moment.",
          ),
        );
    } finally {
      if (request.current === controller) {
        request.current = null;
        setBusy(false);
      }
    }
  }

  async function apply() {
    if (!proposal?.play || applying) return;
    setApplying(true);
    setError("");
    try {
      if (!(await onApply(proposal.play, captured.current))) {
        setError(
          copy(
            "Die Taktik hat sich inzwischen geändert. Erstelle einen neuen Vorschlag.",
            "The play has changed. Generate a new suggestion.",
          ),
        );
        return;
      }
      setProposal(null);
      setMessage("");
      setOpen(false);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? t(reason.message)
          : copy("Die Taktik konnte nicht übernommen werden.", "The play could not be applied."),
      );
    } finally {
      setApplying(false);
    }
  }

  if (!open) return null;
  const examples = draft
    ? [
        copy("Mach den Pass in dieser Phase schneller", "Make the pass quicker in this phase"),
        copy("Ergänze die nächste Phase", "Add the next phase"),
      ]
    : [
        copy("Lege eine Übung für 3 gegen 2 an", "Set up a 3 v 2 drill"),
        copy("Zeig einen einfachen Spielaufbau", "Show a simple build-up"),
      ];
  return (
    <CoachDialog
      locale={language}
      title={copy("Was soll auf den Platz?", "What should happen on the field?")}
      intro={
        draft
          ? copy(
              "Der Vorschlag spielt erst hier. In deinen Entwurf kommt er, wenn du ihn übernimmst.",
              "The suggestion plays here first. It only goes into your draft when you accept it.",
            )
          : copy(
              "Beschreibe die Übung. Du bekommst Aufstellung, Phasen und Notizen als Entwurf.",
              "Describe the drill. You get the set-up, phases and notes as a draft.",
            )
      }
      close={close}
    >
      <form className={styles.form} onSubmit={submit}>
        <textarea
          id={id}
          ref={input}
          aria-label={copy("Deine Anfrage", "Your request")}
          value={message}
          onChange={event => setMessage(event.target.value)}
          onKeyDown={event => {
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }}
          rows={2}
          maxLength={1200}
          placeholder={copy("Zum Beispiel: Ecke kurz mit Doppelpass", "For example: short corner with a one-two")}
        />
        <button
          type="submit"
          disabled={busy || applying || message.trim().length < 3}
          aria-label={busy ? copy("Wird vorbereitet", "Preparing") : copy("Vorschlag erstellen", "Generate suggestion")}
        >
          {busy ? (
            <LoaderCircle className={styles.spin} size={19} aria-hidden="true" />
          ) : (
            <ArrowUp size={19} strokeWidth={2} aria-hidden="true" />
          )}
        </button>
      </form>
      {!proposal && !busy && (
        <div className={styles.examples}>
          {examples.map(example => (
            <button
              type="button"
              key={example}
              onClick={() => {
                setMessage(example);
                input.current?.focus();
              }}
            >
              {example}
            </button>
          ))}
        </div>
      )}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <p className={styles.reply} role="status">
        {busy ? copy("Der Vorschlag entsteht …", "Working on a suggestion …") : proposal?.reply}
      </p>
      {proposal?.play && (
        <section className={styles.result} aria-label={copy("Vorschlag", "Suggestion")}>
          <Proposal play={proposal.play} language={language} />
          <Action variant="primary" icon={Check} disabled={applying} onClick={() => void apply()}>
            {draft ? copy("In den Entwurf übernehmen", "Put into the draft") : copy("Damit anfangen", "Start with it")}
          </Action>
        </section>
      )}
    </CoachDialog>
  );
}

function Proposal({ play, language }: { play: CoachPlay; language: "de" | "en" }) {
  const playback = useCoachPlayback(play, { quiet: true });
  const { toggle, setLoop } = playback;
  const started = useRef(false);
  useEffect(() => {
    if (started.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    started.current = true;
    setLoop("all");
    toggle();
  }, [setLoop, toggle]);
  return (
    <CoachMotionPitch
      className={styles.picture}
      play={play}
      time={playback.time}
      clock={playback.clock}
      locale={language}
      fitField
    />
  );
}
