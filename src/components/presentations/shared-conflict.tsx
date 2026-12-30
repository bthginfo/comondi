"use client";

import { useEffect, useRef, useState } from "react";
import { safeChoice, type Conflict, type ConflictEntry as Entry, type Choice } from "./studio-bridge";
import styles from "./shared.module.css";

/**
 * The same decision as in the CMS editor, for people with a share link: which version of a slide counts when someone else
 * changed it at the same time. Saving stays paused until it is answered.
 */
export function SharedConflict({
  conflict,
  onResolve,
  t,
  message,
}: {
  conflict: Conflict;
  onResolve: (choices: Record<string, Choice>) => Promise<unknown>;
  t: (german: string, english: string) => string;
  /** A message of the server in the reader's language. */
  message: (text: string) => string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [chosen, setChosen] = useState<Record<string, Choice>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  const preset = (entry: Entry): Choice => (entry.kind === "both" ? "both" : "mine");
  async function apply(choose: (entry: Entry) => Choice) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await onResolve(Object.fromEntries(conflict.conflicts.map(entry => [entry.id, choose(entry)])));
    } catch (problem) {
      setError(
        problem instanceof Error && problem.message
          ? message(problem.message)
          : t("Speichern fehlgeschlagen", "Saving failed"),
      );
    } finally {
      setBusy(false);
    }
  }
  const { by } = conflict;
  const describe = (entry: Entry) =>
    entry.kind === "head"
      ? t("Titel, Sprache oder Einstellungen der Präsentation", "Title, language or settings of the presentation")
      : entry.kind === "mine-deleted"
        ? t(`Sie haben diese Folie gelöscht, ${by} hat sie geändert.`, `You deleted this slide, ${by} changed it.`)
        : entry.kind === "theirs-deleted"
          ? t(`${by} hat diese Folie gelöscht, Sie haben sie geändert.`, `${by} deleted this slide, you changed it.`)
          : t(`Sie und ${by} haben dieselbe Folie geändert.`, `You and ${by} changed the same slide.`);
  const named = (text: string, label: string, deleted: boolean) =>
    label ? `${text} (${label})` : deleted ? `${text} (${t("gelöscht", "deleted")})` : text;
  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby="shared-conflict-title"
      onCancel={event => {
        event.preventDefault();
        void apply(safeChoice);
      }}
      onClose={() => {
        // Browsers close a dialog on repeated Escape without asking; saving is paused until the decision is stored.
        if (dialog.current && !dialog.current.open) dialog.current.showModal();
      }}
    >
      <h2 id="shared-conflict-title">{t("Gleichzeitig geändert", "Changed at the same time")}</h2>
      <p>
        {t(
          "Alle anderen Änderungen wurden zusammengeführt. Entscheiden Sie für diese Folien, welche Fassung gilt. „Beide behalten“ verliert nichts: Ihre Fassung steht dann als neue Folie direkt dahinter.",
          "All other changes were merged. Decide which version of these slides counts. “Keep both” loses nothing: your version then follows as a new slide right behind.",
        )}
      </p>
      {conflict.conflicts.map(entry => {
        const options: [Choice, string][] = [
          ["mine", named(t("Meine Fassung", "My version"), entry.mineLabel, entry.kind === "mine-deleted")],
          [
            "theirs",
            named(t(`Fassung von ${by}`, `Version by ${by}`), entry.theirsLabel, entry.kind === "theirs-deleted"),
          ],
          ...(entry.kind === "head" ? [] : ([["both", t("Beide behalten", "Keep both")]] as [Choice, string][])),
        ];
        return (
          <fieldset key={entry.id} disabled={busy}>
            <legend>
              {entry.kind === "head"
                ? t("Allgemein", "General")
                : t(`Folie ${entry.index + 1}`, `Slide ${entry.index + 1}`)}
            </legend>
            <p>{describe(entry)}</p>
            {options.map(([value, label]) => (
              <label key={value}>
                <input
                  type="radio"
                  name={`conflict-${entry.id}`}
                  checked={(chosen[entry.id] ?? preset(entry)) === value}
                  onChange={() => setChosen(current => ({ ...current, [entry.id]: value }))}
                />
                {label}
              </label>
            ))}
          </fieldset>
        );
      })}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <footer>
        <button
          type="button"
          className={styles.button}
          disabled={busy}
          onClick={() => void apply(entry => chosen[entry.id] ?? preset(entry))}
        >
          {busy ? t("Wird gespeichert …", "Saving …") : t("Übernehmen", "Apply")}
        </button>
      </footer>
    </dialog>
  );
}
