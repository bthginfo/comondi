"use client";

import { Check } from "lucide-react";
import { useAdminLanguage } from "../admin-language";
import { Ring } from "../admin-kit";
import { Button } from "../admin-ui";
import styles from "./newsletter.module.css";

export interface PathStep {
  id: "test" | "readers" | "send";
  label: string;
  /** What stands there on a phone. */
  short: string;
  note: string;
  done: boolean;
}
export type Work = PathStep["id"] | "save";

/**
 * The way of an issue, at the lower edge while it is written: a test to oneself, a look at the readers, sending. What
 * is not saved yet stands beside it; on a phone it comes first, because the way goes on from the saved issue.
 */
export function SendPath({
  steps,
  dirty,
  saved,
  work,
  onStep,
  onSave,
  onDiscard,
}: {
  steps: readonly PathStep[];
  dirty: boolean;
  /** Just saved: the button says so before it goes. */
  saved: boolean;
  work: Work | null;
  onStep: (id: PathStep["id"]) => void;
  onSave: () => void;
  onDiscard: () => void;
}) {
  const { t } = useAdminLanguage();
  const next = steps.find(step => !step.done)?.id;
  const keep = dirty || saved;
  return (
    <div className={styles.pathPlace}>
      <div className={styles.path} data-keep={keep || undefined}>
        <ol aria-label={t("Der Weg bis zum Versand")}>
          {steps.map((step, index) => (
            <li key={step.id} data-done={step.done || undefined} data-next={step.id === next || undefined}>
              <button type="button" disabled={work !== null} onClick={() => onStep(step.id)}>
                <i aria-hidden="true">
                  {work === step.id ? <Ring /> : step.done ? <Check size={15} strokeWidth={2.6} /> : index + 1}
                </i>
                <span>
                  <strong>
                    <span className={styles.long}>{step.label}</span>
                    <span className={styles.short}>{step.short}</span>
                  </strong>
                  <small>{step.note}</small>
                </span>
              </button>
            </li>
          ))}
        </ol>
        {keep && (
          <div className={styles.keep}>
            <span>{t(saved ? "Gesichert" : "Noch nicht gesichert")}</span>
            {!saved && (
              <Button variant="quiet" disabled={work !== null} onClick={onDiscard}>
                {t("Verwerfen")}
              </Button>
            )}
            <Button variant="primary" busy={work === "save"} done={saved} doneLabel={t("Gesichert")} onClick={onSave}>
              {t("Sichern")}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
