"use client";

import { useEffect, useRef, useState } from "react";
import { useAdminLanguage } from "./admin-language";
import { Field, Input } from "./admin-ui";

/**
 * The second step in the sign-in page and in the sign-in dialog: six digits from the app, sent by themselves once they
 * are complete, or one of the recovery codes. Changing the second step itself asks for the same code
 * (second-factor.tsx), without sending it alone when something gets lost by it.
 */
export function SignInCode({
  code,
  onCode,
  onComplete,
  recovery: offered = true,
}: {
  code: string;
  onCode: (code: string) => void;
  onComplete?: () => void;
  /** Whether a recovery code can take the place of the app. There is none before the app is set up. */
  recovery?: boolean;
}) {
  const { t } = useAdminLanguage();
  const [recovery, setRecovery] = useState(false);
  const complete = useRef(onComplete);
  useEffect(() => {
    complete.current = onComplete;
  });
  const full = !recovery && /^\d{6}$/.test(code);
  useEffect(() => {
    if (!full) return;
    // A breath, so the last digit is seen before the field locks.
    const timer = window.setTimeout(() => complete.current?.(), 180);
    return () => window.clearTimeout(timer);
  }, [full, code]);
  return (
    <>
      <Field
        label={recovery ? t("Notfallcode") : t("Code aus der App")}
        hint={
          recovery
            ? t("Einer der Codes, die Sie beim Einrichten aufbewahrt haben. Jeder gilt einmal.")
            : t("Sechs Ziffern aus Ihrer Authenticator-App.")
        }
      >
        <Input
          key={recovery ? "recovery" : "app"}
          name="code"
          className="cms-login-code"
          required
          autoFocus
          autoComplete="one-time-code"
          inputMode={recovery ? "text" : "numeric"}
          autoCapitalize="none"
          spellCheck={false}
          minLength={6}
          maxLength={40}
          value={code}
          onChange={event =>
            onCode(recovery ? event.target.value : event.target.value.replace(/^\s*(\d{3})\s(\d{3})\s*$/, "$1$2"))
          }
        />
      </Field>
      {offered && (
        <button
          type="button"
          className="cms-text-link"
          onClick={() => {
            onCode("");
            setRecovery(!recovery);
          }}
        >
          {recovery ? t("Code aus der App eingeben") : t("Notfallcode verwenden")}
        </button>
      )}
    </>
  );
}
