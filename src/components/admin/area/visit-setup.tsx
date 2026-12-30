"use client";

import { useId, useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { equal } from "@/lib/publication-changes";
import type { WebsiteContent } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { Button, Field, IconButton, Input, Modal, Notice, Select, Toggle, api, errorMessage } from "../admin-ui";
import { publicPlaces } from "./visit-filter";
import type { VisitSettings } from "./visits";
import styles from "./visit-forms.module.css";

const elsewhere = "…";

/** Whether visits are counted, for how long the numbers stay, and which pages count as reached. */
export function VisitSetup({
  settings,
  content,
  onSaved,
  onClose,
}: {
  settings: VisitSettings;
  content?: WebsiteContent;
  onSaved: (text: string) => void;
  onClose: () => void;
}) {
  const { t } = useAdminLanguage();
  // Somebody who comes here for the first time wants to switch it on.
  const [enabled, setEnabled] = useState(settings.enabled || !settings.everEnabled);
  const [days, setDays] = useState(String(settings.retentionDays));
  const [goals, setGoals] = useState(() => settings.goals.map(goal => ({ ...goal })));
  const [erasing, setErasing] = useState(false);
  const [busy, setBusy] = useState<"save" | "erase" | null>(null);
  const [error, setError] = useState("");
  const form = useId();
  const places = publicPlaces(content);
  const dirty =
    enabled !== settings.enabled || days !== String(settings.retentionDays) || !equal(goals, settings.goals);
  const setGoal = (id: string, change: Partial<(typeof goals)[number]>) =>
    setGoals(before => before.map(goal => (goal.id === id ? { ...goal, ...change } : goal)));

  async function send(kind: "save" | "erase", request: RequestInit, done: string) {
    setBusy(kind);
    setError("");
    try {
      await api("/api/admin/analytics", request);
      onSaved(done);
    } catch (reason) {
      setError(errorMessage(reason));
      setBusy(null);
    }
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (goals.some(goal => !goal.label.trim() || !/^\/[a-zA-Z0-9/_-]*$/.test(goal.path)))
      return setError(t("Jedes Ziel braucht einen Namen und eine Seite Ihrer Website."));
    void send(
      "save",
      {
        method: "POST",
        body: JSON.stringify({
          baseRevision: settings.revision,
          enabled,
          retentionDays: Number(days),
          goals: goals.map(goal => ({ id: goal.id, label: goal.label.trim(), path: goal.path.trim() })),
        }),
      },
      enabled ? t("Gesichert. Besuche werden gezählt.") : t("Gesichert. Besuche werden nicht mehr gezählt."),
    );
  }

  return (
    <Modal
      title={t("Statistik einrichten")}
      onClose={onClose}
      dirty={dirty && settings.everEnabled}
      busy={busy !== null}
      footer={
        <Button type="submit" form={form} variant="primary" busy={busy === "save"} disabled={busy !== null}>
          {t("Sichern")}
        </Button>
      }
    >
      <form id={form} className={styles.form} onSubmit={submit} noValidate>
        {error && <Notice tone="error">{t(error)}</Notice>}
        <Toggle
          checked={enabled}
          onChange={setEnabled}
          label={t("Besuche zählen")}
          hint={t(
            "Nur wer im Banner zustimmt, wird gezählt. Banner und Hinweis in der Datenschutzerklärung passen sich sofort an.",
          )}
        />
        <Field
          label={t("Zahlen aufbewahren")}
          hint={t(
            "Danach werden sie von selbst gelöscht. Eine Änderung fragt alle Besucher erneut nach ihrer Zustimmung.",
          )}
        >
          <Select value={days} onChange={event => setDays(event.target.value)}>
            {["30", "90", "180", "365"].map(value => (
              <option key={value} value={value}>
                {t("{0} Tage", { 0: value })}
              </option>
            ))}
          </Select>
        </Field>
        <section className={styles.goals}>
          <h3>{t("Ziele")}</h3>
          <p>{t("Seiten, die nur erreicht, wer etwas getan hat, zum Beispiel die Danke-Seite nach einer Anfrage.")}</p>
          {goals.map(goal => {
            const listed = places.some(place => place.path === goal.path);
            return (
              <div key={goal.id} className={styles.goal}>
                <Input
                  aria-label={t("Name des Ziels")}
                  placeholder={t("Name, zum Beispiel Anfrage gesendet")}
                  maxLength={80}
                  value={goal.label}
                  onChange={event => setGoal(goal.id, { label: event.target.value })}
                />
                <Select
                  aria-label={t("Seite des Ziels")}
                  value={listed ? goal.path : elsewhere}
                  onChange={event =>
                    setGoal(goal.id, { path: event.target.value === elsewhere ? "/" : event.target.value })
                  }
                >
                  {places.map(place => (
                    <option key={place.path} value={place.path}>
                      {place.title}
                    </option>
                  ))}
                  <option value={elsewhere}>{t("Andere Adresse")}</option>
                </Select>
                <IconButton
                  label={t("Ziel „{p1}“ entfernen", { p1: goal.label || t("ohne Namen") })}
                  type="button"
                  onClick={() => setGoals(before => before.filter(entry => entry.id !== goal.id))}
                >
                  <Trash2 size={17} strokeWidth={1.7} aria-hidden="true" />
                </IconButton>
                {!listed && (
                  <Input
                    className={styles.address}
                    aria-label={t("Adresse des Ziels")}
                    placeholder="/danke"
                    maxLength={200}
                    value={goal.path}
                    onChange={event => setGoal(goal.id, { path: event.target.value })}
                  />
                )}
              </div>
            );
          })}
          {goals.length < 12 && (
            <Button
              type="button"
              variant="quiet"
              size="small"
              onClick={() =>
                setGoals(before => [
                  ...before,
                  { id: crypto.randomUUID().slice(0, 12), label: "", path: places.at(-1)?.path ?? "/danke" },
                ])
              }
            >
              <Plus size={16} strokeWidth={1.8} aria-hidden="true" />
              {t("Ziel hinzufügen")}
            </Button>
          )}
        </section>
        {settings.everEnabled && (
          <section className={styles.erase}>
            {erasing ? (
              <>
                <p>
                  {t(
                    "Alle gezählten Besuche werden gelöscht. Das lässt sich nicht zurücknehmen. Zahlen des Newsletters bleiben.",
                  )}
                </p>
                <div>
                  <Button
                    type="button"
                    variant="danger"
                    busy={busy === "erase"}
                    disabled={busy !== null}
                    onClick={() =>
                      void send(
                        "erase",
                        {
                          method: "DELETE",
                          body: JSON.stringify({ baseRevision: settings.revision, confirm: "Statistik löschen" }),
                        },
                        t("Alle gezählten Besuche sind gelöscht."),
                      )
                    }
                  >
                    {t("Endgültig löschen")}
                  </Button>
                  <Button type="button" variant="quiet" onClick={() => setErasing(false)}>
                    {t("Behalten")}
                  </Button>
                </div>
              </>
            ) : (
              <Button type="button" variant="quiet" onClick={() => setErasing(true)}>
                {t("Alle Zahlen löschen …")}
              </Button>
            )}
          </section>
        )}
      </form>
    </Modal>
  );
}
