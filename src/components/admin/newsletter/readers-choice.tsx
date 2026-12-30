"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import type { CampaignDraft, Workspace } from "@/lib/newsletter/model";
import { useAdminLanguage } from "../admin-language";
import { Button, Toggle } from "../admin-ui";
import { localeOf } from "../area/words";
import { readersOf } from "./issues";
import styles from "./newsletter.module.css";

const AT_ONCE = 60;

/** Who gets this issue: everybody or some groups, and every single address before anything is sent. */
export function ReadersChoice({
  data,
  draft,
  busy,
  onChange,
  onConfirm,
  onReaders,
}: {
  data: Workspace;
  draft: CampaignDraft;
  busy: boolean;
  onChange: (part: Pick<Partial<CampaignDraft>, "groupIds" | "tagLinks">) => void;
  /** The list was looked at and is right. */
  onConfirm: () => void;
  /** To the place where readers and groups are kept. */
  onReaders: () => void;
}) {
  const { t, language } = useAdminLanguage();
  const [all, setAll] = useState(false);
  const readers = readersOf(data.subscribers, draft.groupIds);
  const everybody = readersOf(data.subscribers, []).length;
  const number = new Intl.NumberFormat(localeOf(language));
  const shown = all ? readers : readers.slice(0, AT_ONCE);
  const toggle = (id: string) =>
    onChange({
      groupIds: draft.groupIds.includes(id) ? draft.groupIds.filter(item => item !== id) : [...draft.groupIds, id],
    });
  return (
    <div className={styles.choice}>
      {data.groups.length > 0 && (
        <div className={styles.chips} role="group" aria-label={t("Wer diese Ausgabe bekommt")}>
          <button type="button" aria-pressed={!draft.groupIds.length} onClick={() => onChange({ groupIds: [] })}>
            {!draft.groupIds.length && <Check size={15} strokeWidth={2.2} aria-hidden="true" />}
            {t("Alle")} <small>{number.format(everybody)}</small>
          </button>
          {data.groups.map(group => {
            const chosen = draft.groupIds.includes(group.id);
            return (
              <button key={group.id} type="button" aria-pressed={chosen} onClick={() => toggle(group.id)}>
                {chosen && <Check size={15} strokeWidth={2.2} aria-hidden="true" />}
                {group.name} <small>{number.format(readersOf(data.subscribers, [group.id]).length)}</small>
              </button>
            );
          })}
        </div>
      )}
      <p>
        {readers.length === 0
          ? everybody
            ? t("In dieser Auswahl liest noch niemand mit.")
            : t("Noch hat niemand eine Anmeldung bestätigt. Sobald sich jemand anmeldet, steht die Adresse hier.")
          : readers.length === 1
            ? t("Diese Adresse hat ihre Anmeldung bestätigt:")
            : t("Diese {count} Adressen haben ihre Anmeldung bestätigt:", { count: number.format(readers.length) })}
      </p>
      {readers.length > 0 && (
        <ul className={styles.addresses}>
          {shown.map(person => (
            <li key={person.id}>{person.email}</li>
          ))}
        </ul>
      )}
      {shown.length < readers.length && (
        <Button size="small" onClick={() => setAll(true)}>
          {t("Alle {count} zeigen", { count: number.format(readers.length) })}
        </Button>
      )}
      <Toggle
        label={t("Besuche dieser Ausgabe zählen")}
        hint={t(
          "So sehen Sie unter Besuche, welche Ausgabe Leser auf die Website bringt. Einzelne Personen erkennt niemand.",
        )}
        checked={draft.tagLinks}
        onChange={tagLinks => onChange({ tagLinks })}
      />
      <div className={styles.row}>
        {readers.length > 0 ? (
          <Button variant="primary" busy={busy} onClick={onConfirm}>
            {readers.length === 1
              ? t("Diese Adresse stimmt")
              : t("Diese {count} stimmen", { count: number.format(readers.length) })}
          </Button>
        ) : (
          <Button onClick={onReaders}>{t("Zu den Lesern")}</Button>
        )}
      </div>
    </div>
  );
}
