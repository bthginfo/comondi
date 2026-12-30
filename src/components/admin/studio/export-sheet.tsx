"use client";

// One sheet for everything that leaves the CMS as a file: on the left what it will look like, on the right what it is
// for, one button, and afterwards the finished file with "open" and "share".

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Check, Download, ExternalLink, FileCheck2, Share, type LucideIcon } from "lucide-react";
import { useAdminLanguage } from "../admin-language";
import { Button, Modal, Notice } from "../admin-ui";
import styles from "./export-sheet.module.css";

export interface ExportChoice {
  id: string;
  /** What it is for: "Für Instagram und Facebook". */
  label: string;
  /** File and size in plain words. */
  note: string;
  icon?: LucideIcon;
  disabled?: boolean;
  data?: Record<`data-${string}`, string | undefined>;
}
export interface ExportRun {
  /** 0 … 1 */
  fraction: number;
  label: string;
}
export interface ExportDone {
  name: string;
  /** What was saved, to open or share it. Empty when the browser has already taken the file. */
  files?: File[];
}

/** 1.2 MB, 340 KB in the language of the interface. */
export function fileSize(bytes: number, language: string) {
  const mega = bytes >= 1_000_000;
  const value = mega ? bytes / 1_000_000 : Math.max(1, bytes / 1000);
  return `${value.toLocaleString(language === "en" ? "en-GB" : "de-DE", { maximumFractionDigits: mega && value < 10 ? 1 : 0 })} ${mega ? "MB" : "KB"}`;
}
export function saveFile(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function ExportSheet({
  title,
  description,
  preview,
  previewLabel,
  label,
  choices,
  value,
  onChoose,
  children,
  note,
  action,
  onStart,
  run,
  onStop,
  error,
  done,
  after,
  onAgain,
  onClose,
  help,
  data,
  startData,
}: {
  title: string;
  description?: string;
  preview: ReactNode;
  /** Names a view one can use, e.g. to choose pages. Without a name it is a picture and hidden from screen readers. */
  previewLabel?: string;
  /** Name of the group of choices for screen readers. */
  label: string;
  choices: readonly ExportChoice[];
  value: string;
  onChoose: (id: string) => void;
  /** Finer settings below the choices, closed at first. */
  children?: ReactNode;
  /** One sentence about the chosen file. */
  note?: ReactNode;
  action: string;
  onStart: () => void;
  run: ExportRun | null;
  onStop?: () => void;
  error?: string;
  done: ExportDone | null;
  /** Below the finished file: what was noticed while it was made, or what comes next. */
  after?: ReactNode;
  onAgain: () => void;
  onClose: () => void;
  /** Name of the sheet for the pictures of the Help guides. */
  help?: string;
  data?: Record<`data-${string}`, string | undefined>;
  startData?: Record<`data-${string}`, string | undefined>;
}) {
  const { t, language } = useAdminLanguage();
  const files = done?.files;
  const shareable = useMemo(() => {
    if (!files?.length || typeof navigator === "undefined" || !navigator.canShare) return false;
    try {
      return navigator.canShare({ files });
    } catch {
      return false;
    }
  }, [files]);
  const [address, setAddress] = useState("");
  const single = files?.length === 1 && /^(?:image|video)\/|pdf$/.test(files[0].type) ? files[0] : null;
  useEffect(() => {
    if (!single) return;
    const url = URL.createObjectURL(single);
    setAddress(url);
    return () => URL.revokeObjectURL(url);
  }, [single]);
  async function share() {
    try {
      await navigator.share({ files });
    } catch {
      /* Closing the share sheet is an answer, too. */
    }
  }
  const busy = Boolean(run);
  return (
    <Modal title={title} description={description} wide busy={busy} help={help} onClose={onClose}>
      <div {...data} className={styles.sheet} data-done={done ? "" : undefined}>
        <div
          className={styles.view}
          {...(previewLabel ? { role: "group", "aria-label": previewLabel } : { "aria-hidden": true })}
        >
          {preview}
        </div>
        <div className={styles.side}>
          {done ? (
            <div className={styles.done} role="status">
              <Check size={30} strokeWidth={1.75} aria-hidden="true" />
              <h3>{t("Fertig")}</h3>
              <p>
                <span>{done.name}</span>
                {files?.length ? (
                  <small>
                    {fileSize(
                      files.reduce((sum, file) => sum + file.size, 0),
                      language,
                    )}
                  </small>
                ) : null}
              </p>
              <p className={styles.hint}>{t("Die Datei liegt bei Ihren Downloads.")}</p>
              <div className={styles.actions}>
                {shareable && (
                  <Button variant="primary" onClick={() => void share()}>
                    <Share size={17} strokeWidth={1.75} aria-hidden="true" />
                    {t("Teilen")}
                  </Button>
                )}
                {single && address && (
                  <a className="cms-button" href={address} target="_blank" rel="noreferrer">
                    <ExternalLink size={17} strokeWidth={1.75} aria-hidden="true" />
                    {t("Öffnen")}
                  </a>
                )}
                {files?.length === 1 && (
                  <Button onClick={() => saveFile(files[0])}>
                    <Download size={17} strokeWidth={1.75} aria-hidden="true" />
                    {t("Noch einmal sichern")}
                  </Button>
                )}
                <Button variant="quiet" onClick={onAgain}>
                  {t("Andere Datei")}
                </Button>
              </div>
              {after}
            </div>
          ) : (
            <>
              <div className={styles.choices} role="radiogroup" aria-label={label}>
                {choices.map(choice => {
                  const Icon = choice.icon ?? FileCheck2;
                  return (
                    <label key={choice.id} data-on={choice.id === value || undefined} {...choice.data}>
                      <input
                        type="radio"
                        name="export-choice"
                        value={choice.id}
                        checked={choice.id === value}
                        disabled={busy || choice.disabled}
                        onChange={() => onChoose(choice.id)}
                      />
                      <Icon size={20} strokeWidth={1.6} aria-hidden="true" />
                      <span>
                        <strong>{choice.label}</strong>
                        <small>{choice.note}</small>
                      </span>
                    </label>
                  );
                })}
              </div>
              {children}
              {note && <p className={styles.hint}>{note}</p>}
              {error && <Notice tone="error">{t(error)}</Notice>}
              <div className={styles.foot}>
                {run ? (
                  <div className={styles.run} role="status">
                    <progress max={1} value={run.fraction} aria-label={t("Fortschritt")} />
                    <span>{run.label}</span>
                    {onStop && <Button onClick={onStop}>{t("Abbrechen")}</Button>}
                  </div>
                ) : (
                  <Button {...startData} variant="primary" onClick={onStart}>
                    <Download size={18} strokeWidth={1.75} aria-hidden="true" />
                    {action}
                  </Button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}
