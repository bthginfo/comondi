"use client";

import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { commerceStatusLabel, latestMail, uncorrectedRefund } from "@/lib/commerce/contracts";
import type { CommerceOrder } from "@/lib/commerce/model";
import type { CommerceProduct } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { useConfirmed } from "../admin-kit";
import { Button, Field, Input } from "../admin-ui";
import { keepNote, noteOf } from "./parcel-note";
import { countries, isSent, nextStep, orderState, shopMoney, waitsForUs } from "./shop-text";
import { shippingAddressLines } from "../commerce-admin-model";
import styles from "./order-detail.module.css";

const mailLabels: Record<string, string> = {
  pending: "Versand ausstehend",
  sending: "Wird versendet",
  sent: "Versand bestätigt",
  failed: "Versand fehlgeschlagen",
  "not-configured": "E-Mail-Versand nicht eingerichtet",
};
export type OrderAction = "fulfill" | "reopen" | "retry-mail" | "release";

/**
 * One order as it lies on the packing table: the label with the address, what belongs into the parcel, what was paid,
 * and the papers.
 */
export function OrderDetail({
  order,
  products,
  sender,
  busy,
  problem,
  onAction,
  onOpenSettings,
}: {
  order: CommerceOrder;
  products: readonly CommerceProduct[];
  /** The own address in one line, as it stands small above the recipient. */
  sender: string;
  busy?: string;
  problem?: string;
  onAction: (order: CommerceOrder, action: OrderAction, tracking?: string) => void;
  onOpenSettings?: () => void;
}) {
  const { language, t } = useAdminLanguage();
  const [tracking, setTracking] = useState(() => noteOf(order));
  const sent = order.fulfillment === "fulfilled";
  useEffect(() => {
    if (sent) keepNote(order.id);
  }, [sent, order.id]);
  const [copied, confirmCopied] = useConfirmed();
  const goods = isSent(order);
  const mail = latestMail(order);
  const lines = shippingAddressLines(order.shipping);
  const country = lines.at(-1);
  const address =
    country && /^[A-Z]{2}$/.test(country)
      ? [...lines.slice(0, -1), ...(country === "DE" ? [] : countries([country], language))]
      : lines;
  const money = (cents: number) => shopMoney(cents, language);
  const papers = "/api/admin/business-documents/order/" + encodeURIComponent(order.id);
  const paid = order.status === "paid" || order.status === "refunded";
  // The same single step as in the list; everything else stays quiet.
  const toMail = nextStep(order) === "mail";
  return (
    <div className={styles.detail}>
      <p className={styles.state}>{orderState(order, language, t)}</p>
      {order.pickup && (
        <div className={styles.label}>
          <small>{t("Abholung")}</small>
          <address>
            <span>{order.pickup.place}</span>
          </address>
        </div>
      )}
      {address.length > 0 && !order.pickup && (
        <div className={styles.label}>
          {sender && <small>{sender}</small>}
          <address>
            {address.map((line, index) => (
              <span key={index}>{line}</span>
            ))}
          </address>
          <Button
            variant="quiet"
            done={copied}
            doneLabel={t("Kopiert")}
            onClick={() =>
              void navigator.clipboard.writeText(address.join("\n")).then(
                () => confirmCopied(t("Anschrift kopiert")),
                () => undefined,
              )
            }
          >
            <Copy size={16} strokeWidth={1.8} aria-hidden="true" />
            {t("Anschrift kopieren")}
          </Button>
        </div>
      )}
      <ul className={styles.items}>
        {order.items.map((item, index) => {
          const image = products.find(product => product.id === item.productId)?.image?.src;
          return (
            <li key={index}>
              {image ? (
                // eslint-disable-next-line @next/next/no-img-element -- small picture from the own media store
                <img src={image} alt="" loading="lazy" />
              ) : (
                <span className={styles.blank} aria-hidden="true" />
              )}
              <span>
                <strong>{item.quantity > 1 ? `${item.quantity} × ${item.title}` : item.title}</strong>
                {item.variant && <small>{item.variant}</small>}
              </span>
              <span>{money(item.unitPriceCents * item.quantity)}</span>
            </li>
          );
        })}
      </ul>
      {toMail && (
        <Button
          variant="primary"
          busy={busy === "retry-mail"}
          disabled={Boolean(busy)}
          onClick={() => onAction(order, "retry-mail")}
        >
          {t("Mail erneut senden")}
        </Button>
      )}
      {waitsForUs(order) && (
        <form
          className={styles.send}
          onSubmit={event => {
            event.preventDefault();
            onAction(order, "fulfill", tracking);
          }}
        >
          <Field
            label={
              order.pickup ? t("Hinweis zur Abholung") : goods ? t("Sendungsnummer oder Hinweis") : t("Notiz dazu")
            }
            hint={
              order.pickup
                ? t("Kann leer bleiben. Er steht in der Mail, die jetzt an den Kunden geht.")
                : t("Kann leer bleiben. Sie steht danach bei der Bestellung.")
            }
          >
            <Input
              maxLength={500}
              value={tracking}
              disabled={Boolean(busy)}
              onChange={event => {
                setTracking(event.target.value);
                keepNote(order.id, event.target.value);
              }}
            />
          </Field>
          <Button
            variant={toMail ? undefined : "primary"}
            type="submit"
            busy={busy === "fulfill"}
            disabled={Boolean(busy)}
          >
            <Check size={17} strokeWidth={2} aria-hidden="true" />
            {order.pickup ? t("Als abholbereit markieren") : goods ? t("Ist verschickt") : t("Ist erledigt")}
          </Button>
        </form>
      )}
      {problem && (
        <p className={styles.problem} role="alert">
          {problem}
        </p>
      )}
      {order.fulfillment === "fulfilled" && (
        <div className={styles.sent}>
          {order.tracking && (
            <p>
              <span>
                {order.pickup ? t("Hinweis zur Abholung") : goods ? t("Sendungsnummer oder Hinweis") : t("Notiz dazu")}
              </span>
              {order.tracking}
            </p>
          )}
          <Button busy={busy === "reopen"} disabled={Boolean(busy)} onClick={() => onAction(order, "reopen")}>
            {order.pickup
              ? t("Doch noch nicht abholbereit")
              : goods
                ? t("Doch noch nicht verschickt")
                : t("Doch noch nicht erledigt")}
          </Button>
        </div>
      )}
      {order.status === "pending" && (
        <div className={styles.sent}>
          <Button busy={busy === "release"} disabled={Boolean(busy)} onClick={() => onAction(order, "release")}>
            {t("Bestellung freigeben")}
          </Button>
          <p>
            {t(
              "Beendet die offene Bestellung und gibt reservierte Artikel wieder frei. Kann sie beim Zahlungsanbieter noch bezahlt werden, bleibt sie offen.",
            )}
          </p>
        </div>
      )}
      <dl className={styles.sums}>
        <div>
          <dt>{t("Zwischensumme")}</dt>
          <dd>{money(order.subtotalCents)}</dd>
        </div>
        {(goods || order.shippingCents > 0) && (
          <div>
            <dt>{order.shippingZoneName ? t("Versand nach {p1}", { p1: order.shippingZoneName }) : t("Versand")}</dt>
            <dd>{order.shippingCents ? money(order.shippingCents) : t("kostenlos")}</dd>
          </div>
        )}
        {order.pickup && (
          <div>
            <dt>{t("Abholung")}</dt>
            <dd>{t("kostenlos")}</dd>
          </div>
        )}
        <div data-total="">
          <dt>{t("Gesamt")}</dt>
          <dd>{money(order.totalCents)}</dd>
        </div>
        {order.taxGroups?.map(group => (
          <div key={group.rate} data-small="">
            <dt>
              {t("Enthaltene Umsatzsteuer {0} %", {
                0: group.rate.toLocaleString(language === "en" ? "en-GB" : "de-DE"),
              })}
            </dt>
            <dd>{money(group.taxCents)}</dd>
          </div>
        ))}
        {Boolean(order.refundedCents) && (
          <div>
            <dt>{order.refundStatus === "partial" ? t("Teilweise erstattet") : t("Erstattet")}</dt>
            <dd>{money(order.refundedCents!)}</dd>
          </div>
        )}
      </dl>
      {paid && (
        <div className={styles.papers}>
          <a className="cms-button cms-button--default" href={papers}>
            {t("Beleg als PDF")}
          </a>
          {order.cancellations?.map(entry => (
            <a
              key={entry.number}
              className="cms-button cms-button--default"
              href={papers + "?cancellation=" + encodeURIComponent(entry.number)}
            >
              {t("Rechnungskorrektur {0}", { 0: entry.number })}
            </a>
          ))}
          {uncorrectedRefund(order) > 0 && (
            <p>
              {t(
                "Für {0} der Erstattung gibt es keine automatische Rechnungskorrektur. Bitte erstellen Sie den Korrekturbeleg selbst.",
                { 0: money(uncorrectedRefund(order)) },
              )}
            </p>
          )}
        </div>
      )}
      <dl className={styles.facts}>
        <div>
          <dt>{t("Zahlung")}</dt>
          <dd>{t(commerceStatusLabel(order))}</dd>
        </div>
        <div>
          <dt>{t("E-Mail")}</dt>
          <dd>
            {order.email ? <a href={"mailto:" + order.email}>{order.email}</a> : t("Keine E-Mail-Adresse hinterlegt")}
          </dd>
        </div>
        {order.billing && (
          <div>
            <dt>{t("Rechnung an")}</dt>
            <dd>{[order.billing.name, ...order.billing.address.split("\n")].join(", ")}</dd>
          </div>
        )}
        {paid && (
          <div>
            <dt>{mail === order.pickupMail ? t("Mail zur Abholung") : t("Bestellmail")}</dt>
            <dd>
              {t(mailLabels[mail.status] ?? "Versandstatus prüfen")}
              {!toMail && mail.status !== "sent" && mail.status !== "sending" && (
                <button
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() =>
                    mail.status === "not-configured" && onOpenSettings
                      ? onOpenSettings()
                      : onAction(order, "retry-mail")
                  }
                >
                  {mail.status === "not-configured" && onOpenSettings
                    ? t("Versand einrichten")
                    : t("Mail erneut senden")}
                </button>
              )}
            </dd>
          </div>
        )}
        {order.documentNumber && (
          <div>
            <dt>{t("Belegnummer")}</dt>
            <dd>{order.documentNumber}</dd>
          </div>
        )}
        <div>
          <dt>{t("Bestellnummer")}</dt>
          <dd>
            <code>{order.id}</code>
          </dd>
        </div>
      </dl>
    </div>
  );
}
