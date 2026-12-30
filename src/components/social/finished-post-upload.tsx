"use client";

import { useEffect, useRef, useState } from "react";
import { Upload } from "lucide-react";
import { api, Button, Field, Input, Modal, Notice } from "@/components/admin/admin-ui";
import { localeOf } from "@/components/admin/area/words";
import type { PublicationRecord } from "@/lib/social/publishing/model";
import { useAdminLanguage } from "@/components/admin/admin-language";
import styles from "./planner.module.css";

export type UploadTarget = { id: string; baseRevision: number; title: string };
export function FinishedPostUpload({
  target,
  onStored,
  onClose,
  onDirtyChange,
}: {
  target: UploadTarget;
  onStored: (entry: PublicationRecord) => void;
  onClose: () => void;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const { t, language } = useAdminLanguage();
  const [file, setFile] = useState<File | null>(null),
    [title, setTitle] = useState(target.title),
    [key, setKey] = useState(() => crypto.randomUUID()),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [preview, setPreview] = useState("");
  const abort = useRef<AbortController | null>(null),
    replacement = target.baseRevision > 0;
  useEffect(() => {
    onDirtyChange(Boolean(file || title !== target.title || busy));
    return () => onDirtyChange(false);
  }, [file, title, busy, target.title, onDirtyChange]);
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  useEffect(() => () => abort.current?.abort(), []);
  function choose(next: File | undefined) {
    if (!next || busy) return;
    setFile(next);
    setKey(crypto.randomUUID());
    setError("");
    if (!title || title === file?.name.replace(/\.[^.]+$/, ""))
      setTitle(next.name.replace(/\.[^.]+$/, "").slice(0, 140));
    if (next.size > 4 * 1024 * 1024) setError("Diese Datei ist größer als 4 MB. Bitte eine kleinere Fassung wählen.");
    else if (!["image/jpeg", "image/png", "video/mp4"].includes(next.type))
      setError("Bitte JPEG, PNG oder MP4 wählen. Andere Formate wandelt der Planer nicht um.");
  }
  async function save() {
    if (!file || !title.trim() || busy) return;
    setBusy(true);
    setError("");
    const controller = new AbortController();
    abort.current = controller;
    try {
      const form = new FormData();
      for (const [name, value] of Object.entries({
        id: target.id,
        baseRevision: String(target.baseRevision),
        idempotencyKey: key,
        brandKey: "default",
        title: title.trim(),
      }))
        form.set(name, value);
      form.set("file", file);
      const result = await api<{ ok: true; result: PublicationRecord }>("/api/admin/social/planner/upload", {
        method: "POST",
        body: form,
        signal: controller.signal,
      });
      onStored(result.result);
    } catch (reason) {
      setError(
        controller.signal.aborted
          ? "Abgebrochen. Datei und Titel sind noch da, Sie können es erneut versuchen."
          : reason instanceof Error
            ? reason.message
            : "Die Datei konnte nicht gespeichert werden. Bitte erneut versuchen.",
      );
    } finally {
      abort.current = null;
      setBusy(false);
    }
  }
  return (
    <Modal
      title={replacement ? t("Datei ersetzen") : t("Datei planen")}
      description={
        replacement
          ? t("Text und Termin bleiben. Eine Freigabe gilt danach nicht mehr.")
          : t("Ein fertiges Bild oder ein kurzes Video. Gesendet wird dabei nichts.")
      }
      dirty={Boolean(file || title !== target.title)}
      busy={busy}
      onClose={onClose}
      footer={
        <>
          <Button onClick={() => (busy ? abort.current?.abort() : onClose())}>{t("Abbrechen")}</Button>
          <Button
            variant="primary"
            busy={busy}
            disabled={
              busy ||
              !file ||
              !title.trim() ||
              file.size > 4 * 1024 * 1024 ||
              !["image/jpeg", "image/png", "video/mp4"].includes(file.type)
            }
            onClick={() => void save()}
          >
            {replacement ? t("Ersetzen") : t("Weiter")}
          </Button>
        </>
      }
    >
      <div className={styles.upload}>
        {error && <Notice tone="error">{t(error)}</Notice>}
        <label className={styles.dropFile}>
          {file && preview ? (
            file.type.startsWith("image/") ? (
              <img src={preview} alt={t("Ausgewählte Datei")} />
            ) : (
              <video src={preview} muted playsInline preload="metadata" />
            )
          ) : (
            <Upload size={26} strokeWidth={1.5} aria-hidden="true" />
          )}
          <strong>{file ? t("Andere Datei wählen") : t("Datei wählen")}</strong>
          <span>
            {file
              ? `${file.name}, ${(file.size / 1024 / 1024).toLocaleString(localeOf(language), { maximumFractionDigits: 1 })} MB`
              : t("JPEG, PNG oder MP4, bis 4 MB")}
          </span>
          <input
            type="file"
            aria-label={t("Fertigen Beitrag auswählen")}
            accept="image/jpeg,image/png,video/mp4"
            disabled={busy}
            onChange={event => choose(event.target.files?.[0])}
          />
        </label>
        <Field label={t("Titel im Planer")} hint={t("Nur für Sie, zum Wiederfinden.")}>
          <Input
            maxLength={140}
            value={title}
            disabled={busy}
            onChange={event => {
              setTitle(event.target.value);
              setKey(crypto.randomUUID());
            }}
            placeholder={t("Zum Beispiel: Neues Angebot im November")}
          />
        </Field>
        <details className="cms-details">
          <summary>{t("Welche Maße passen?")}</summary>
          <p>
            {t("Bilder von 4:5 über quadratisch bis 1,91:1, Videos im Format 9:16 mit 3 bis 90 Sekunden.") + " "}
            {t("Bilder speichert der Planer als JPEG, ohne sie zuzuschneiden. Videos bleiben unverändert.")}
          </p>
        </details>
      </div>
    </Modal>
  );
}
