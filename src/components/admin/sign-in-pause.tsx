"use client";

import { useEffect, useState } from "react";
import { signInWait, waitLabel, waitUntil } from "@/lib/sign-in-wait";
import { useAdminLanguage } from "./admin-language";
import { ApiError, Notice } from "./admin-ui";

/**
 * The pause after too many attempts, for the sign-in page and the sign-in dialog. `begin(error)` starts it when the
 * error is such a refusal and says whether it was; `left` holds the seconds that remain and stands on the button.
 */
export function useSignInPause() {
  const [pause, setPause] = useState<{ until: number; left: number }>();
  const { t } = useAdminLanguage();
  const until = pause?.until;
  useEffect(() => {
    if (!until) return;
    const timer = setInterval(() => {
      const left = Math.ceil((until - Date.now()) / 1000);
      setPause(left > 0 ? { until, left } : undefined);
    }, 1000);
    return () => clearInterval(timer);
  }, [until]);
  const label = pause && waitLabel(pause.left);
  return {
    until,
    label: label && t(label.message, label.values),
    begin(error: unknown) {
      const left = error instanceof ApiError ? signInWait(error.status, error.data) : 0;
      if (left) setPause({ until: Date.now() + left * 1000, left });
      return left > 0;
    },
  };
}

/** Says when it goes on. The time of day stands still, so a screen reader hears it once; the button counts down. */
export function SignInPauseNotice({ until }: { until: number }) {
  const { t, language } = useAdminLanguage();
  return (
    <Notice tone="warning">
      {t("Das waren zu viele Versuche. Ab {p1} Uhr können Sie sich wieder anmelden, Ihre Eingabe bleibt stehen.", {
        p1: waitUntil(until, language),
      })}
    </Notice>
  );
}
