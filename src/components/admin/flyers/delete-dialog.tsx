"use client";

// The question before something goes for good: the same one for a design and for an own template.

import { useState } from "react";
import { Button, Modal, Notice, errorMessage } from "../admin-ui";
import { useFlyerText } from "./i18n";

export function DeleteDialog({
  title,
  description,
  onDelete,
  onClose,
}: {
  title: string;
  /** What is lost and what stays. */
  description: string;
  /** Deletes it. When that fails, the dialog stays and says why. */
  onDelete: () => Promise<void>;
  onClose: () => void;
}) {
  const { t } = useFlyerText();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function remove() {
    setBusy(true);
    setError("");
    try {
      await onDelete();
    } catch (problem) {
      setError(errorMessage(problem, t));
      setBusy(false);
    }
  }
  return (
    <Modal
      title={title}
      description={description}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <Button onClick={onClose}>{t("Abbrechen")}</Button>
          <Button variant="danger" busy={busy} onClick={() => void remove()}>
            {t("Endgültig löschen")}
          </Button>
        </>
      }
    >
      {error && <Notice tone="error">{error}</Notice>}
    </Modal>
  );
}
