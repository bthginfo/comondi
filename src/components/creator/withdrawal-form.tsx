"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, CheckCircle2, Download } from "lucide-react";
import { WITHDRAWAL_DECLARATION, WITHDRAWAL_DECLARATION_EN } from "@/lib/commerce/withdrawal";
import type { SiteLanguage } from "@/lib/types";
import styles from "./withdrawal.module.css";

type Receipt = {
  id: string;
  receivedAt: string;
  confirmation: string;
  delivery: "sent" | "pending" | "failed" | "not-configured";
};

/** The server words its answers in German. */
const failure = (status?: number) =>
  status === 429
    ? "Please try again in a few minutes."
    : status === 400
      ? "Please check your name, contract details and email address."
      : status === 409
        ? "These details have already been submitted in a different form. Please reload the page."
        : "We could not confirm receipt right now. Please try again or contact the shop.";

export function WithdrawalForm({ language = "de" }: { language?: SiteLanguage }) {
  const english = language === "en";
  const t = (de: string, en: string) => (english ? en : de);
  const [details, setDetails] = useState({ name: "", contract: "", email: "", website: "" });
  const [reviewing, setReviewing] = useState(false);
  const [receipt, setReceipt] = useState<Receipt>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const requestId = useRef("");
  const nextHeading = useRef<HTMLHeadingElement>(null);
  const sending = useRef(false);
  useEffect(() => {
    if (reviewing || receipt) nextHeading.current?.focus();
  }, [reviewing, receipt]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current) return;
    if (!reviewing) {
      setReviewing(true);
      return;
    }
    sending.current = true;
    setBusy(true);
    setError("");
    requestId.current ||= crypto.randomUUID();
    try {
      const response = await fetch("/api/commerce/withdrawal", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...details, email: details.email.trim(), requestId: requestId.current, language }),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          english ? failure(response.status) : data.error || "Der Eingang konnte gerade nicht bestätigt werden.",
        );
      setReceipt(data);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : t("Der Eingang konnte gerade nicht bestätigt werden. Bitte versuchen Sie es erneut.", failure()),
      );
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  function download() {
    if (!receipt) return;
    const url = URL.createObjectURL(new Blob([receipt.confirmation], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = t("bestaetigung-", "confirmation-") + receipt.id + ".txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  if (receipt)
    return (
      <section className={styles.form} aria-labelledby="withdrawal-confirmed">
        <CheckCircle2 size={26} aria-hidden="true" />
        <h2 ref={nextHeading} tabIndex={-1} id="withdrawal-confirmed">
          {t("Ihr Widerruf ist eingegangen", "We have received your withdrawal")}
        </h2>
        <p>
          {receipt.delivery === "sent"
            ? t(
                "Die Eingangsbestätigung wurde an Ihre E-Mail-Adresse gesendet.",
                "The confirmation of receipt has been sent to your email address.",
              )
            : t(
                "Die Bestätigung konnte noch nicht per E-Mail zugestellt werden. Sie können sie hier speichern.",
                "The confirmation could not be delivered by email yet. You can save it here.",
              )}
        </p>
        <p>
          {t("Vorgang", "Reference")} <strong>{receipt.id}</strong>
        </p>
        <button type="button" className={styles.primary} onClick={download}>
          <Download size={18} aria-hidden="true" />
          {t("Bestätigung speichern", "Save confirmation")}
        </button>
      </section>
    );

  return (
    <form className={styles.form} onSubmit={submit}>
      {reviewing ? (
        <>
          <h2 ref={nextHeading} tabIndex={-1}>
            {t("Angaben prüfen", "Check your details")}
          </h2>
          <p>{t(WITHDRAWAL_DECLARATION, WITHDRAWAL_DECLARATION_EN)}</p>
          <dl className={styles.review}>
            <div>
              <dt>Name</dt>
              <dd>{details.name}</dd>
            </div>
            <div>
              <dt>{t("Vertrag oder Vertragsteil", "Contract or part of the contract")}</dt>
              <dd>{details.contract}</dd>
            </div>
            <div>
              <dt>{t("E-Mail für die Bestätigung", "Email for the confirmation")}</dt>
              <dd>{details.email}</dd>
            </div>
          </dl>
          <div className={styles.actions}>
            <button type="submit" className={styles.primary} disabled={busy}>
              {busy
                ? t("Widerruf wird gesendet …", "Sending your withdrawal…")
                : t("Widerruf bestätigen", "Confirm withdrawal")}
            </button>
            <button
              type="button"
              className={styles.secondary}
              disabled={busy}
              onClick={() => {
                setReviewing(false);
                setError("");
              }}
            >
              {t("Angaben ändern", "Change details")}
            </button>
          </div>
        </>
      ) : (
        <>
          <label>
            Name
            <input
              autoComplete="name"
              required
              minLength={2}
              maxLength={150}
              value={details.name}
              onChange={event => setDetails({ ...details, name: event.target.value })}
            />
          </label>
          <label>
            {t("Vertrag oder Vertragsteil", "Contract or part of the contract")}
            <textarea
              required
              minLength={2}
              maxLength={1800}
              rows={4}
              aria-describedby="withdrawal-contract-help"
              value={details.contract}
              onChange={event => setDetails({ ...details, contract: event.target.value })}
            />
            <small id="withdrawal-contract-help">
              {t(
                "Zum Beispiel Bestellnummer und die Artikel, auf die sich Ihr Widerruf bezieht.",
                "For example your order number and the items you are withdrawing from.",
              )}
            </small>
          </label>
          <label>
            {t("E-Mail für die Bestätigung", "Email for the confirmation")}
            <input
              autoComplete="email"
              type="email"
              required
              maxLength={254}
              value={details.email}
              onChange={event => setDetails({ ...details, email: event.target.value })}
            />
          </label>
          <label className={styles.honeypot} aria-hidden="true">
            Website
            <input
              autoComplete="off"
              tabIndex={-1}
              value={details.website}
              onChange={event => setDetails({ ...details, website: event.target.value })}
            />
          </label>
          <button type="submit" className={styles.primary}>
            {t("Angaben prüfen", "Check your details")}
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </>
      )}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
