"use client";

import { useRef } from "react";
import { Check, Copy } from "lucide-react";
import { useAdminLanguage } from "../admin-language";
import { useConfirmed } from "../admin-kit";
import { Button, IconButton } from "../admin-ui";
import styles from "./connections.module.css";

/** Copies a text; where the browser refuses, the text beside the button is marked, so it can be copied by hand. */
export function useCopy(text: string): [boolean, () => Promise<boolean>, React.RefObject<HTMLElement | null>] {
  const { t } = useAdminLanguage();
  const [done, confirm] = useConfirmed();
  const source = useRef<HTMLElement>(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      confirm(t("Kopiert"));
      return true;
    } catch {
      if (source.current) window.getSelection()?.selectAllChildren(source.current);
      return false;
    }
  }
  return [done, copy, source];
}

/** One value that is needed somewhere else, with its name in front and a button that copies it. */
export function CopyLine({ label, value }: { label: string; value: string }) {
  const { t } = useAdminLanguage();
  const [done, copy, source] = useCopy(value);
  return (
    <div className={styles.copyLine}>
      <span>{label}</span>
      <code ref={source}>{value}</code>
      <IconButton label={t("{0} kopieren", { 0: label })} onClick={() => void copy()} data-done={done || undefined}>
        {done ? <Check size={17} aria-hidden="true" /> : <Copy size={16} strokeWidth={1.7} aria-hidden="true" />}
      </IconButton>
    </div>
  );
}

/** A command or a file for people who write programs. */
export function Snippet({ label, code }: { label: string; code: string }) {
  const { t } = useAdminLanguage();
  const [done, copy, source] = useCopy(code);
  return (
    <div className={styles.snippet}>
      <strong>{label}</strong>
      <Button size="small" variant="quiet" done={done} doneLabel={t("Kopiert")} onClick={() => void copy()}>
        {t("Kopieren")}
      </Button>
      <pre tabIndex={0}>
        <code ref={source}>{code}</code>
      </pre>
    </div>
  );
}

/** A secret that is shown once: hidden until somebody asks for it, gone when the panel closes. */
export function SecretLine({ label, value, shown }: { label: string; value: string; shown: boolean }) {
  return (
    <div className={styles.secret}>
      <span>{label}</span>
      <code data-hidden={!shown || undefined}>{shown ? value : "•".repeat(28)}</code>
    </div>
  );
}
