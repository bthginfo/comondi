"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useSheetGesture } from "@/components/admin/sheet-gesture";
import { wayOut, type WayOut } from "@/lib/club/closing";
import { useVisibleArea } from "./club-viewport";
import styles from "./club-dialog.module.css";

/** Whether the fields still say what they said when the form was opened. Whoever undoes a change has changed nothing. */
export function useChanged(values: readonly unknown[]) {
  const state = JSON.stringify(values);
  const [before] = useState(state);
  return state !== before;
}

/**
 * The one dialog of the member area and the club administration: on phones a sheet from below that a finger pulls
 * down again, on wide screens a quiet window. With `dirty` it asks before it closes, so nothing typed is ever lost to a
 * tap beside it; with `once` it leaves only through its cross or its own button (rules: lib/club/closing.ts). A button
 * inside with `data-leave` closes like the cross.
 */
export function ClubDialog({
  title,
  intro,
  language,
  busy = false,
  dirty = false,
  once = false,
  size = "normal",
  help,
  onClose,
  children,
}: {
  title: ReactNode;
  intro?: ReactNode;
  language: "de" | "en";
  /** Something is on its way: the dialog waits for the answer. */
  busy?: boolean;
  /** Something is typed or chosen and not saved yet. */
  dirty?: boolean;
  /** What it shows cannot be opened a second time. */
  once?: boolean;
  size?: "normal" | "wide";
  /** Its name for the picture guides of the Help page (scripts/help-guides/recipes.mjs). */
  help?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const id = useId();
  const element = useRef<HTMLDialogElement>(null);
  const [asking, setAsking] = useState(false);
  /** Where the typing goes on after the question. */
  const typing = useRef<HTMLElement | null>(null);
  const t = (de: string, en: string) => (language === "en" ? en : de);
  const leave = (way: WayOut) => {
    const next = wayOut(way, { busy, dirty, once, asking });
    if (next === "close") onClose();
    if (next === "back") setAsking(false);
    if (next !== "ask") return;
    typing.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setAsking(true);
  };
  const { handlers } = useSheetGesture(() => leave("pull"));
  useVisibleArea(true);

  useEffect(() => {
    const dialog = element.current;
    if (!dialog) return;
    const opener = document.activeElement;
    const { overflow } = document.body.style;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
      requestAnimationFrame(() => {
        if (opener instanceof HTMLElement && opener.isConnected && !document.querySelector("dialog[open]"))
          opener.focus({ preventScroll: true });
      });
    };
  }, []);

  // The question gets the focus on its harmless button; afterwards typing goes on where it stopped.
  useEffect(() => {
    (asking ? element.current?.querySelector<HTMLElement>("[data-keep]") : typing.current)?.focus();
  }, [asking]);
  useEffect(() => {
    if (!dirty) return;
    const keep = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", keep);
    return () => window.removeEventListener("beforeunload", keep);
  }, [dirty]);

  return (
    <dialog
      ref={element}
      className={styles.dialog}
      data-sheet
      data-help={help}
      data-size={size}
      data-asking={asking || undefined}
      data-once={once || undefined}
      lang={language}
      aria-labelledby={id}
      aria-describedby={asking || intro ? id + "-intro" : undefined}
      onCancel={event => {
        // A file picker inside the dialog reports its own "cancel" up here too.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        leave("escape");
      }}
      onClose={event => {
        // On a second Escape or back browsers close a dialog without asking. It would stay here, only out of sight.
        const dialog = element.current;
        if (!dialog || event.target !== dialog || dialog.open) return;
        dialog.showModal();
        (dialog.querySelector<HTMLElement>("[data-keep]") ?? typing.current)?.focus();
      }}
      onClick={event => {
        if (event.target instanceof Element && event.target.closest("[data-leave]")) leave("cross");
      }}
      onMouseDown={event => {
        if (event.target !== event.currentTarget) return;
        // The focus stays in the field or goes to the question, not to the page behind.
        event.preventDefault();
        leave("beside");
      }}
    >
      <div className={styles.inner}>
        <header className={styles.head} {...handlers}>
          <span className={styles.grabber} aria-hidden="true" />
          <div>
            <h2 id={id}>{asking ? t("Eingaben verwerfen?", "Discard your entries?") : title}</h2>
            {(asking || intro) && (
              <p id={id + "-intro"}>
                {asking ? t("Was du eingetragen hast, ist dann weg.", "What you entered will be gone.") : intro}
              </p>
            )}
          </div>
          <button
            type="button"
            className={styles.close}
            hidden={asking}
            disabled={busy}
            aria-label={t("Schließen", "Close")}
            onClick={() => leave("cross")}
          >
            <X size={20} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </header>
        {asking && (
          <div
            role="group"
            aria-labelledby={id}
            aria-describedby={id + "-intro"}
            className={styles.foot + " " + styles.question}
          >
            <button type="button" className="club-member-button" onClick={() => onClose()}>
              {t("Verwerfen", "Discard")}
            </button>
            <button
              type="button"
              className="club-member-button club-member-button-primary"
              data-keep
              onClick={() => setAsking(false)}
            >
              {t("Weiter bearbeiten", "Keep editing")}
            </button>
          </div>
        )}
        {children}
      </div>
    </dialog>
  );
}

/** The part of a dialog that scrolls. */
export function ClubDialogBody({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={(styles.body + " " + className).trim()}>{children}</div>;
}

/** The last row of a dialog: always in reach, above the keyboard and above the home bar of a phone. */
export function ClubDialogFoot({ children }: { children: ReactNode }) {
  return <footer className={styles.foot}>{children}</footer>;
}
