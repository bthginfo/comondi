"use client";
import "@/lib/zod-csp";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { proposalZone, type ProposalView } from "@/lib/proposals/model";
import { reportConfirmedOutcome } from "@/lib/analytics/client";
import type { SiteLanguage } from "@/lib/types";
import styles from "@/components/creator/withdrawal.module.css";

/** Answers of the server that a visitor can meet here. */
const englishErrors: Record<string, string> = {
  "Dieser Freigabelink ist nicht verfügbar.": "This approval link is not available.",
  "Die Frist für diesen Vorschlag ist abgelaufen.": "The deadline for this proposal has passed.",
  "Für diesen Vorschlag wurde bereits entschieden.": "This proposal has already been answered.",
};

export function ProposalDecision({ language = "de" }: { language?: SiteLanguage }) {
  const english = language === "en";
  const say = (german: string, translated: string) => (english ? translated : german);
  const locale = english ? "en-GB" : "de-DE";
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: proposalZone });
  const time = (value: string) => date.format(new Date(value)) + (english ? " (Berlin time)" : " Uhr");
  const currency = new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" });
  const [proposal, setProposal] = useState<ProposalView>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  // A reply cannot be changed afterwards, so the first tap only asks; the second one sends it.
  const [intent, setIntent] = useState<"accept" | "decline" | null>(null);
  const confirmButton = useRef<HTMLButtonElement>(null);
  const key = useRef("");
  const pending = useRef(false);
  async function request(action: "read" | "accept" | "decline", signal?: AbortSignal) {
    if (!key.current) {
      setError(say("Öffnen Sie bitte den vollständigen Freigabelink.", "Please open the complete approval link."));
      setBusy(false);
      return;
    }
    try {
      const response = await fetch("/api/proposals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: key.current, action }),
        signal,
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          say(
            data.error || "Der Vorschlag konnte gerade nicht geladen werden.",
            englishErrors[data.error] ??
              (response.status === 400
                ? "Please open the complete approval link."
                : "This did not work just now. Please try again in a moment."),
          ),
        );
      if (signal?.aborted) return;
      setProposal(data.proposal);
      setError("");
      if (action === "accept") void reportConfirmedOutcome(data.statisticsProof);
    } catch (error) {
      if (!signal?.aborted)
        setError(
          error instanceof Error && !(error instanceof TypeError)
            ? error.message
            : say("Bitte versuchen Sie es erneut.", "Please try again."),
        );
    } finally {
      if (!signal?.aborted) {
        setBusy(false);
        pending.current = false;
      }
    }
  }
  const requestRef = useRef(request);
  requestRef.current = request;
  useEffect(() => {
    key.current = location.hash.slice(1);
    const controller = new AbortController();
    void requestRef.current("read", controller.signal);
    return () => controller.abort();
  }, []);
  function decide(action: "accept" | "decline") {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    setIntent(null);
    void request(action);
  }
  useEffect(() => {
    if (intent) confirmButton.current?.focus();
  }, [intent]);
  return (
    <section className={styles.form} aria-live="polite">
      {busy && !proposal && <p role="status">{say("Ihr Vorschlag wird geladen …", "Loading your proposal …")}</p>}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      {proposal && (
        <>
          <h2>{proposal.title}</h2>
          <p style={{ whiteSpace: "pre-wrap" }}>{proposal.description}</p>
          <dl className={styles.review}>
            {proposal.kind === "offer" ? (
              <div>
                <dt>{say("Gesamtpreis", "Total price")}</dt>
                <dd>{currency.format((proposal.priceCents ?? 0) / 100)}</dd>
              </div>
            ) : (
              <div>
                <dt>{say("Vorgeschlagener Termin", "Proposed appointment")}</dt>
                <dd>
                  {proposal.startsAt ? time(proposal.startsAt) : ""} · {proposal.minutes} {say("Minuten", "minutes")}
                </dd>
              </div>
            )}
            <div>
              <dt>{say("Antwort möglich bis", "Reply possible until")}</dt>
              <dd>{time(proposal.expiresAt)}</dd>
            </div>
          </dl>
          {proposal.status === "offered" && intent ? (
            <div role="group" aria-labelledby="proposal-confirm">
              <p id="proposal-confirm" style={{ margin: "0 0 14px" }}>
                <strong>
                  {intent === "decline"
                    ? say("Möchten Sie diesen Vorschlag ablehnen?", "Do you want to decline this proposal?")
                    : proposal.kind === "offer"
                      ? say("Möchten Sie dieses Angebot annehmen?", "Do you want to accept this offer?")
                      : say("Möchten Sie diesen Termin annehmen?", "Do you want to accept this appointment?")}
                </strong>{" "}
                {say(
                  "Ihre Antwort wird sofort übermittelt und lässt sich auf dieser Seite nicht mehr ändern.",
                  "Your reply is sent immediately and cannot be changed on this page afterwards.",
                )}
              </p>
              <div className={styles.actions}>
                <button
                  type="button"
                  ref={confirmButton}
                  className={styles.primary}
                  disabled={busy}
                  onClick={() => decide(intent)}
                >
                  {intent === "decline"
                    ? say("Ja, ablehnen", "Yes, decline")
                    : proposal.kind === "offer"
                      ? say("Ja, Angebot annehmen", "Yes, accept offer")
                      : say("Ja, Termin annehmen", "Yes, accept appointment")}
                </button>
                <button type="button" className={styles.secondary} disabled={busy} onClick={() => setIntent(null)}>
                  {say("Zurück", "Back")}
                </button>
              </div>
            </div>
          ) : proposal.status === "offered" ? (
            <div className={styles.actions}>
              <button type="button" className={styles.primary} disabled={busy} onClick={() => setIntent("accept")}>
                {proposal.kind === "offer"
                  ? say("Angebot annehmen", "Accept offer")
                  : say("Termin annehmen", "Accept appointment")}
              </button>
              <button type="button" className={styles.secondary} disabled={busy} onClick={() => setIntent("decline")}>
                {say("Ablehnen", "Decline")}
              </button>
            </div>
          ) : (
            <p role="status">
              <CheckCircle2 size={19} aria-hidden="true" />{" "}
              {proposal.status === "accepted"
                ? say("Ihre Annahme ist eingegangen.", "We have received your acceptance.")
                : say("Ihre Ablehnung ist eingegangen.", "We have received your reply that you decline.")}
            </p>
          )}
          <small>
            {say(
              "Bei Rückfragen wenden Sie sich bitte an Ihre Ansprechperson.",
              "If you have any questions, please contact the person you are in touch with.",
            )}
          </small>
        </>
      )}
    </section>
  );
}
