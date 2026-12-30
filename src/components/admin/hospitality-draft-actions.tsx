"use client";

import { Redo2, Undo2 } from "lucide-react";
import { useAdminLanguage } from "./admin-language";
import { Button, IconButton } from "./admin-ui";
import { DraftBar } from "./day/draft-bar";

export type DraftActions = {
  dirty: boolean;
  busy: string | null;
  canUndo: boolean;
  canRedo: boolean;
  onSave: () => Promise<void>;
  onPublish?: () => Promise<void>;
  undo: () => void;
  redo: () => void;
};

/** One button at a time: first "Sichern", then "Veröffentlichen". */
export function HospitalityDraftActions({
  dirty,
  busy,
  canUndo,
  canRedo,
  onSave,
  onPublish,
  undo,
  redo,
  waiting = false,
}: DraftActions & {
  /** Saved, but the website still shows the former state. */
  waiting?: boolean;
}) {
  const { t } = useAdminLanguage();
  const save = dirty || busy === "save" || !onPublish;
  return (
    <DraftBar
      shown={dirty || waiting || Boolean(busy)}
      title={dirty ? t("Noch nicht gesichert") : t("Gesichert")}
      text={dirty ? t("Gäste sehen noch den alten Stand.") : t("Gäste sehen es nach dem Veröffentlichen.")}
      help="hospitality-actions"
      steps={
        <>
          <IconButton label={t("Rückgängig")} disabled={!canUndo || Boolean(busy)} onClick={undo}>
            <Undo2 size={18} strokeWidth={1.8} aria-hidden="true" />
          </IconButton>
          <IconButton label={t("Wiederholen")} disabled={!canRedo || Boolean(busy)} onClick={redo}>
            <Redo2 size={18} strokeWidth={1.8} aria-hidden="true" />
          </IconButton>
        </>
      }
    >
      {save ? (
        <Button
          variant="primary"
          data-step="save"
          disabled={!dirty || Boolean(busy)}
          busy={busy === "save"}
          onClick={() => void onSave()}
        >
          {t("Sichern")}
        </Button>
      ) : (
        <Button
          variant="live"
          data-step="publish"
          disabled={Boolean(busy)}
          busy={busy === "publish"}
          onClick={() => void onPublish?.()}
        >
          {t("Veröffentlichen")}
        </Button>
      )}
    </DraftBar>
  );
}
