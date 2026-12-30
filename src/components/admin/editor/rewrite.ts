"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { assistantRequestSchema, mockAssistantProposal, type AssistantRequest } from "@/lib/assistant/model";
import { useAdminLanguage } from "../admin-language";

/**
 * Named requests for the text that is selected: shorter, friendlier, without mistakes. The suggestion stands in the
 * place of the text and is only taken over by hand; that is one step back like every other change.
 */
export type RewriteWish = "shorter" | "friendlier" | "correct";
export const REWRITE_WISHES: { value: RewriteWish; label: string }[] = [
  { value: "shorter", label: "Kürzer" },
  { value: "friendlier", label: "Freundlicher" },
  { value: "correct", label: "Fehler prüfen" },
];
const PROMPTS: Record<RewriteWish, string> = {
  shorter:
    "Kürze den Text auf das Wesentliche, höchstens zwei Drittel der Länge. Behalte Aussage, Namen und Zahlen. Füge nichts hinzu. Antworte in der Sprache des Textes.",
  friendlier:
    "Formuliere den Text freundlicher und persönlicher, etwa gleich lang. Behalte Aussage, Namen und Zahlen. Füge nichts hinzu. Antworte in der Sprache des Textes.",
  correct:
    "Korrigiere nur Rechtschreibung, Grammatik und Zeichensetzung. Lass alles andere unverändert. Antworte in der Sprache des Textes.",
};

type Suggestion = { wish: RewriteWish; before: string; text?: string; error?: string };

export function useRewrite({
  mode,
  brandName,
  pageTitle,
  addressing,
  show,
}: {
  mode?: "demo" | "real";
  brandName: string;
  pageTitle: string;
  addressing: "sie" | "du";
  /** Shows a text in the place of the selected one, `undefined` puts the stored text back. */
  show: (text: string | undefined) => void;
}) {
  const { t } = useAdminLanguage();
  const [suggestion, setSuggestion] = useState<Suggestion>();
  const request = useRef<AbortController | undefined>(undefined);
  const display = useRef(show);
  useEffect(() => {
    display.current = show;
  });
  useEffect(() => () => request.current?.abort(), []);

  const end = useCallback((restore = true) => {
    request.current?.abort();
    request.current = undefined;
    setSuggestion(undefined);
    if (restore) display.current(undefined);
  }, []);

  const ask = useCallback(
    async (wish: RewriteWish, before: string) => {
      request.current?.abort();
      const abort = new AbortController();
      request.current = abort;
      setSuggestion({ wish, before });
      const input: AssistantRequest = {
        kind: "rewrite",
        prompt: PROMPTS[wish],
        context: {
          brandName: brandName.slice(0, 160) || "Website",
          pageTitle: pageTitle.slice(0, 240),
          text: before,
          addressing,
        },
      };
      const finish = (next: Omit<Suggestion, "wish" | "before">) => {
        if (abort.signal.aborted) return;
        if (next.text === before)
          next = { error: wish === "correct" ? t("Keine Fehler gefunden.") : t("Der Text passt schon so.") };
        setSuggestion({ wish, before, ...next });
        if (next.text) display.current(next.text);
      };
      const checked = assistantRequestSchema.safeParse(input);
      if (!checked.success) return finish({ error: checked.error.issues[0]?.message });
      if (mode === "demo") {
        const proposal = mockAssistantProposal(checked.data, addressing);
        await new Promise(resolve => window.setTimeout(resolve, 450));
        return finish({ text: proposal.kind === "rewrite" ? proposal.text : before });
      }
      try {
        const response = await fetch("/api/admin/assistant", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(checked.data),
          signal: abort.signal,
        });
        const answer = (await response.json().catch(() => ({}))) as {
          result?: { proposal?: { kind?: string; text?: string } };
          error?: string;
        };
        const text = answer.result?.proposal?.kind === "rewrite" ? answer.result.proposal.text?.trim() : undefined;
        finish(
          text
            ? { text }
            : { error: answer.error || t("Es kam kein Vorschlag zurück. Bitte versuchen Sie es noch einmal.") },
        );
      } catch {
        finish({ error: t("Keine Verbindung. Ihr Text ist unverändert.") });
      }
    },
    [mode, brandName, pageTitle, addressing, t],
  );
  return { suggestion, ask, end };
}
