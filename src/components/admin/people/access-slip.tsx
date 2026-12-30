"use client";

import { useEffect, useRef, useState } from "react";
import { Copy, Share } from "lucide-react";
import type { StaffView } from "@/lib/team/model";
import { useAdminLanguage } from "../admin-language";
import { Button } from "../admin-ui";
import { useConfirmed } from "../admin-kit";
import { calledName } from "./words";
import styles from "./people.module.css";

/** What a new access consists of. The password is shown once: the server only keeps its hash. */
export function AccessSlip({
  account,
  password,
  onDone,
}: {
  account: StaffView;
  password: string;
  onDone: () => void;
}) {
  const { t } = useAdminLanguage();
  const [copied, confirm] = useConfirmed();
  const [failed, setFailed] = useState(false);
  const [shares, setShares] = useState(false);
  const copy = useRef<HTMLDivElement>(null);
  const address = new URL("/admin/login", window.location.origin);
  address.searchParams.set("konto", account.login);
  const text = `${t("CMS-Zugang")}\n${address.href}\n${t("Benutzername")} ${account.login}\n${t("Passwort")} ${password}`;
  useEffect(() => {
    // The form is gone; the keyboard goes on at the next step.
    copy.current?.querySelector("button")?.focus({ preventScroll: true });
    setShares(typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches);
  }, []);
  return (
    <div className={styles.slip}>
      <p>
        {t(
          "Das Passwort steht nur hier, solange diese Seite offen ist. Geben Sie es persönlich oder über einen geschützten Weg weiter. {name} ändert es danach unter „Mein Zugang“.",
          { name: calledName(account.name) },
        )}
      </p>
      <dl>
        <div>
          <dt>{t("Anmelden unter")}</dt>
          <dd>{address.host + address.pathname}</dd>
        </div>
        <div>
          <dt>{t("Benutzername")}</dt>
          <dd>{account.login}</dd>
        </div>
        <div>
          <dt>{t("Passwort")}</dt>
          <dd data-password="">{password}</dd>
        </div>
      </dl>
      {failed && (
        <p className={styles.problem} role="alert">
          {t("Die Zugangsdaten lassen sich hier markieren und manuell kopieren.")}
        </p>
      )}
      <div className={styles.steps} ref={copy}>
        <Button
          variant="primary"
          done={copied}
          doneLabel={t("Kopiert")}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              setFailed(false);
              confirm(t("Zugangsdaten kopiert"));
            } catch {
              setFailed(true);
            }
          }}
        >
          <Copy size={16} aria-hidden="true" />
          {t("Zugangsdaten kopieren")}
        </Button>
        {shares && (
          <Button onClick={() => void navigator.share({ text }).catch(() => {})}>
            <Share size={16} aria-hidden="true" />
            {t("Teilen …")}
          </Button>
        )}
        <Button variant="quiet" onClick={onDone}>
          {t("Fertig")}
        </Button>
      </div>
    </div>
  );
}
