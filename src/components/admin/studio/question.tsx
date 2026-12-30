"use client";

// The question before something is lost: one dialog for all four tools, in the words of the action, in place of the
// browser's own box.

import { useCallback, useState, type ReactNode } from "react";
import { useAdminLanguage } from "../admin-language";
import { Button, Modal } from "../admin-ui";

export interface Question {
  title: string;
  /** What is lost and what stays. */
  description: string;
  /** The action in its own words, never "OK". */
  action: string;
  /** The way back, when there is a better word than "Abbrechen". */
  stay?: string;
  /** Something goes for good. */
  danger?: boolean;
}

/** Asks and waits: `if (!(await ask({ … }))) return;`. The second value is the dialog, to be rendered by the caller. */
export function useQuestion(): [(question: Question) => Promise<boolean>, ReactNode] {
  const { t } = useAdminLanguage();
  const [open, setOpen] = useState<(Question & { answer: (yes: boolean) => void }) | null>(null);
  const ask = useCallback(
    (question: Question) =>
      new Promise<boolean>(resolve =>
        setOpen({
          ...question,
          answer: yes => {
            setOpen(null);
            resolve(yes);
          },
        }),
      ),
    [],
  );
  return [
    ask,
    open && (
      <Modal
        title={open.title}
        description={open.description}
        onClose={() => open.answer(false)}
        footer={
          <>
            <Button onClick={() => open.answer(false)}>{open.stay ?? t("Abbrechen")}</Button>
            <Button variant={open.danger ? "danger" : "primary"} onClick={() => open.answer(true)}>
              {open.action}
            </Button>
          </>
        }
      >
        {null}
      </Modal>
    ),
  ];
}
