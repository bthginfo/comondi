"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Download, RefreshCw, ShieldCheck } from "lucide-react";
import { allowedCheckoutUrl, type CheckoutResult, type PublicCommerceOrder } from "@/lib/commerce/contracts";
import { COMMERCE_MESSAGES_EN } from "@/lib/commerce/messages-en";
import { shopRequest, ShopRequestError } from "@/lib/commerce/shop-request";
import { clearCheckoutAttempt } from "@/lib/commerce/checkout-attempt";
import { reportConfirmedOutcome } from "@/lib/analytics/client";
import styles from "./commerce.module.css";

const statusEnglish = {
  pending: "Payment open",
  processing: "Payment being confirmed",
  paid: "Paid",
  expired: "Checkout expired",
  failed: "Payment failed",
  refunded: "Fully refunded",
};
export function CommerceReceipt({
  initial,
  accessKey,
  canceled,
  returned = false,
  withdrawalHref,
  language = "de",
}: {
  initial: PublicCommerceOrder;
  accessKey: string;
  canceled: boolean;
  /** The customer has just agreed to the payment at PayPal. The money is taken with the next check. */
  returned?: boolean;
  withdrawalHref?: string;
  language?: "de" | "en";
}) {
  const english = language === "en";
  const locale = english ? "en-GB" : "de-DE";
  const t = (de: string, en: string) => (english ? en : de);
  const money = (cents: number) =>
    new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" }).format(cents / 100);
  const [order, setOrder] = useState(initial),
    [busy, setBusy] = useState(""),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const inFlight = useRef(false);
  useEffect(() => {
    void reportConfirmedOutcome(order.statisticsProof);
  }, [order.statisticsProof]);
  useEffect(() => {
    if (["paid", "refunded"].includes(order.status))
      try {
        clearCheckoutAttempt(sessionStorage, order.id, true);
      } catch {}
  }, [order.id, order.status]);
  async function action(value: "refresh" | "resume" | "cancel") {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(value);
    setError("");
    setNotice("");
    try {
      const result = await shopRequest<{ order: PublicCommerceOrder; checkout: CheckoutResult }>("order", {
        order: order.id,
        key: accessKey,
        action: value,
      }).catch(({ reason }: ShopRequestError) => {
        throw new Error(
          english
            ? COMMERCE_MESSAGES_EN[reason ?? ""] ||
                "The status could not be checked yet. Please try again or contact the shop with your order number."
            : reason || "Der Status konnte noch nicht geprüft werden. Bitte versuche es gleich noch einmal.",
        );
      });
      setOrder(result.order);
      if (value === "resume" && result.checkout.url) {
        const url = allowedCheckoutUrl(result.checkout.url);
        if (!url)
          throw new Error(
            t("Die Checkout-Adresse konnte nicht geprüft werden.", "The checkout address could not be verified."),
          );
        window.location.assign(url);
        return;
      }
      setNotice(
        value === "cancel" && result.order.status === "expired"
          ? t(
              "Die Kasse ist beendet. Eine neue Bestellung ist jetzt möglich.",
              "The checkout is closed. You can place a new order now.",
            )
          : t("Der Bestellstatus wurde geprüft.", "The order status has been checked."),
      );
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : t("Der Bestellstatus ist gerade nicht erreichbar.", "The order status is not available right now."),
      );
    } finally {
      setBusy("");
      inFlight.current = false;
    }
  }
  const confirm = useRef(returned && ["pending", "processing"].includes(initial.status));
  useEffect(() => {
    if (!confirm.current) return;
    confirm.current = false;
    void action("refresh");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, right after the way back from PayPal
  }, []);
  const paid = order.status === "paid",
    full = order.status === "refunded",
    pending = order.status === "pending",
    processing = order.status === "processing";
  const title = full
    ? t("Deine Bestellung wurde erstattet.", "Your order has been refunded.")
    : paid
      ? order.refundStatus === "partial"
        ? t("Deine Bestellung wurde teilweise erstattet.", "Your order has been partially refunded.")
        : t("Deine Zahlung ist bestätigt.", "Your payment is confirmed.")
      : processing
        ? t("Deine Zahlung wird noch bestätigt.", "Your payment is still being confirmed.")
        : pending && canceled
          ? t("Du bist aus der Kasse zurück.", "You are back from the checkout.")
          : pending
            ? t("Deine Zahlung ist noch offen.", "Your payment is still open.")
            : order.status === "expired"
              ? t("Diese Kasse ist abgelaufen.", "This checkout has expired.")
              : t("Diese Zahlung wurde nicht abgeschlossen.", "This payment was not completed.");
  const explanation = full
    ? t(
        "Der vollständige Bestellbetrag wurde als erstattet gemeldet. Digitale Downloadrechte sind gesperrt.",
        "The full amount has been reported as refunded. Digital downloads are no longer available.",
      )
    : paid
      ? order.refundStatus === "partial"
        ? t(
            "Der angezeigte Teilbetrag wurde erstattet. Die übrigen bezahlten Leistungen und digitalen Downloadrechte bleiben bestehen.",
            "The amount shown has been refunded. The remaining paid items and digital downloads stay available.",
          )
        : t(
            "Vielen Dank. Hier findest du die bestätigte Bestellung und deine freigegebenen Dateien.",
            "Thank you. Here you can find your confirmed order and the files available to you.",
          )
      : processing
        ? t(
            "Der Zahlungsanbieter bearbeitet die Zahlung noch. Bitte starte keine zweite Bestellung. Prüfe den Status hier erneut.",
            "The payment provider is still processing the payment. Please do not place a second order. Check the status here again.",
          )
        : pending && canceled
          ? t(
              "Die Rückkehr beendet die Zahlung noch nicht. Du kannst dieselbe Kasse fortsetzen oder sie beenden.",
              "Coming back does not end the payment. You can continue the same checkout or close it.",
            )
          : pending
            ? t(
                "Eine Rückkehr vom Zahlungsanbieter allein bestätigt keine Zahlung. Prüfe den Status oder öffne dieselbe Kasse erneut.",
                "Returning from the payment provider does not confirm a payment. Check the status or open the same checkout again.",
              )
            : t(
                "Du kannst zum Shop zurückkehren und ausdrücklich eine neue Kasse starten. Für diese Bestellung sind keine Downloads freigegeben.",
                "You can return to the shop and start a new checkout. No downloads are available for this order.",
              );
  return (
    <main className={styles.receiptPage} id="hauptinhalt">
      <div className={styles.receiptContent}>
        <header className={styles.receiptHeader}>
          {paid || full ? <CheckCircle2 size={28} aria-hidden="true" /> : <ShieldCheck size={28} aria-hidden="true" />}
          <h1>{title}</h1>
          <p>{explanation}</p>
        </header>
        <dl className={styles.orderFacts}>
          <div>
            <dt>{t("Bestellnummer", "Order number")}</dt>
            <dd>{order.id}</dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd>
              {!english
                ? order.statusLabel
                : paid && order.refundedCents > 0
                  ? "Partially refunded"
                  : statusEnglish[order.status]}
            </dd>
          </div>
        </dl>
        <section aria-labelledby="order-items">
          <h2 id="order-items">{t("Deine Bestellung", "Your order")}</h2>
          <ul className={styles.receiptItems}>
            {order.items.map((item, index) => (
              <li key={index}>
                <div>
                  <strong>
                    {item.quantity} × {item.title}
                  </strong>
                  {item.variant && <span>{item.variant}</span>}
                </div>
                <span>{money(item.quantity * item.unitPriceCents)}</span>
              </li>
            ))}
          </ul>
          <dl className={styles.receiptTotals}>
            <div>
              <dt>{t("Zwischensumme", "Subtotal")}</dt>
              <dd>{money(order.subtotalCents)}</dd>
            </div>
            <div>
              <dt>{order.pickup ? t("Abholung", "Collection") : t("Versand", "Shipping")}</dt>
              <dd>{order.pickup ? t("Kostenlos", "Free") : money(order.shippingCents)}</dd>
            </div>
            {order.taxCents !== undefined && (
              <div>
                <dt>{t("Enthaltene Umsatzsteuer", "Included VAT")}</dt>
                <dd>{money(order.taxCents)}</dd>
              </div>
            )}
            <div className={styles.total}>
              <dt>{t("Bestellsumme", "Order total")}</dt>
              <dd>{money(order.totalCents)}</dd>
            </div>
            {order.refundedCents > 0 && (
              <>
                <div>
                  <dt>{t("Insgesamt erstattet", "Total refunded")}</dt>
                  <dd>{money(order.refundedCents)}</dd>
                </div>
                <div>
                  <dt>{t("Verbleibender Betrag", "Remaining amount")}</dt>
                  <dd>{money(Math.max(0, order.totalCents - order.refundedCents))}</dd>
                </div>
              </>
            )}
          </dl>
        </section>
        {order.downloads.length > 0 && (
          <section aria-labelledby="order-downloads">
            <h2 id="order-downloads">{t("Deine Downloads", "Your downloads")}</h2>
            <ul className={styles.downloadList}>
              {order.downloads.map(download => (
                <li key={download.id}>
                  <div>
                    <strong>{download.title}</strong>
                    <p>
                      {download.state === "ready"
                        ? t("Bis ", "Until ") +
                          new Date(download.expiresAt).toLocaleDateString(locale, { timeZone: "Europe/Berlin" }) +
                          t(" · noch ", " · ") +
                          download.remaining +
                          t(" Abrufe", " downloads left")
                        : download.state === "expired"
                          ? t(
                              "Die siebentägige Freigabe ist abgelaufen. Bitte wende dich für Unterstützung an den Shop.",
                              "The seven-day access has expired. Please contact the shop for help.",
                            )
                          : download.state === "exhausted"
                            ? t(
                                "Die 20 freigegebenen Abrufe sind ausgeschöpft. Bitte wende dich für Unterstützung an den Shop.",
                                "All 20 downloads have been used. Please contact the shop for help.",
                              )
                            : t(
                                "Nach vollständiger Erstattung ist diese Datei nicht mehr freigegeben.",
                                "This file is no longer available after a full refund.",
                              )}
                    </p>
                  </div>
                  {download.state === "ready" && download.url && (
                    <a href={download.url} className={styles.downloadLink}>
                      <Download size={17} aria-hidden="true" />
                      {t("Datei herunterladen", "Download file")}
                      <span className={styles.srOnly}>: {download.title}</span>
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
        {paid && order.items.some(i => i.kind === "physical") && (
          <section aria-labelledby="order-fulfillment">
            <h2 id="order-fulfillment">{order.pickup ? t("Abholung", "Collection") : t("Lieferung", "Delivery")}</h2>
            {order.pickup && (
              <p>
                <strong>{order.pickup.place}</strong>
                {order.pickup.note && (
                  <>
                    <br />
                    {order.pickup.note}
                  </>
                )}
              </p>
            )}
            <p>
              {order.pickup
                ? order.fulfillment === "fulfilled"
                  ? t("Deine Bestellung liegt zur Abholung bereit.", "Your order is ready for collection.")
                  : t(
                      "Der Shop bereitet deine Bestellung vor. Sobald du sie abholen kannst, bekommst du eine E-Mail.",
                      "The shop is preparing your order. You will get an email as soon as you can collect it.",
                    )
                : order.fulfillment === "fulfilled"
                  ? t(
                      "Der Shop hat deine Bestellung als ausgeliefert markiert.",
                      "The shop has marked your order as shipped.",
                    ) +
                    (order.fulfilledAt
                      ? t(" Lieferdatum: ", " Date of delivery: ") +
                        new Date(order.fulfilledAt).toLocaleDateString(locale, { timeZone: "Europe/Berlin" })
                      : "")
                  : t("Die Auslieferung wird vom Shop vorbereitet.", "The shop is preparing your delivery.")}
            </p>
            {order.tracking && (
              <p>
                {order.pickup ? t("Hinweis:", "Note:") : t("Versandhinweis:", "Shipping note:")} {order.tracking}
              </p>
            )}
          </section>
        )}
        <div className={styles.receiptActions}>
          {order.documentUrl && (
            <a className={styles.downloadLink} href={order.documentUrl}>
              <Download size={17} aria-hidden="true" />
              {t("Bestellbeleg als PDF", "Receipt as PDF")}
            </a>
          )}
          {order.cancellations.map(entry => (
            <a key={entry.number} className={styles.downloadLink} href={entry.url}>
              <Download size={17} aria-hidden="true" />
              {t("Rechnungskorrektur", "Credit note")} {entry.number}
            </a>
          ))}
          {(pending || processing) && (
            <button type="button" disabled={!!busy} onClick={() => void action("refresh")}>
              <RefreshCw size={17} aria-hidden="true" />
              {busy === "refresh"
                ? t("Status wird geprüft …", "Checking status…")
                : t("Zahlungsstatus prüfen", "Check payment status")}
            </button>
          )}
          {order.checkout.canResume && (
            <button type="button" disabled={!!busy} onClick={() => void action("resume")}>
              {busy === "resume"
                ? t("Kasse wird geprüft …", "Checking checkout…")
                : t("Dieselbe Kasse fortsetzen", "Continue the same checkout")}
            </button>
          )}
          {order.checkout.canResume && (
            <button
              className={styles.secondaryButton}
              type="button"
              disabled={!!busy}
              onClick={() => void action("cancel")}
            >
              {busy === "cancel"
                ? t("Kasse wird beendet …", "Closing checkout…")
                : t("Kasse beenden", "Close checkout")}
            </button>
          )}
          <a
            href={order.shopUrl}
            onClick={() => {
              if (order.checkout.canRestart)
                try {
                  clearCheckoutAttempt(sessionStorage, order.id);
                } catch {}
            }}
          >
            {order.checkout.canRestart
              ? t("Zum Shop und neu starten", "Back to the shop to start again")
              : t("Zur Website", "Go to the website")}
          </a>
          {withdrawalHref && (
            <a className="ws-withdrawal-link" href={withdrawalHref}>
              {t("Vertrag widerrufen", "Withdraw from contract")}
            </a>
          )}
        </div>
        {notice && (
          <p className={styles.notice} role="status">
            {notice}
          </p>
        )}
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        <p className={styles.receiptPrivacy}>
          {t(
            "Bewahre diesen persönlichen Bestelllink auf. Er ermöglicht Zugriff auf deinen Status und die freigegebenen Dateien.",
            "Keep this personal order link. It gives access to your order status and the files available to you.",
          )}
        </p>
      </div>
    </main>
  );
}
