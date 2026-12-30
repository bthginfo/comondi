import type { AdminLanguage, AdminTranslator } from "@/lib/admin-i18n/locale";
import type { CommerceOrder } from "@/lib/commerce/model";
import type { CommerceProduct, SiteModules } from "@/lib/types";
import { latestMail, uncorrectedRefund, waitsForUs } from "@/lib/commerce/contracts";
import { canShip } from "@/lib/commerce/pricing";
import { shippingName } from "../commerce-admin-model";
import { countWord, localeOf, spokenTime } from "../area/words";

/** What the shop says about money, orders and stock, in whole sentences. */

export const shopMoney = (cents: number, language: AdminLanguage) =>
  Number.isFinite(cents)
    ? new Intl.NumberFormat(language === "en" ? "en-IE" : "de-DE", { style: "currency", currency: "EUR" }).format(
        cents / 100,
      )
    : "–";

/** A half-typed rate is not a number yet; say so instead of showing "NaN %". */
export const rateText = (rate: number | undefined, language: AdminLanguage, t: AdminTranslator) =>
  rate !== undefined && Number.isFinite(rate) ? `${rate.toLocaleString(localeOf(language))} %` : t("Satz prüfen");

export const buyerName = (order: CommerceOrder) =>
  shippingName(order.shipping) || order.billing?.name.trim() || order.email || "";
/** Something has to go into a parcel. */
export const isSent = (order: CommerceOrder) => !order.pickup && order.items.some(item => item.kind === "physical");

export type OrderStep = "send" | "ready" | "done" | "release" | "mail" | "document" | "open";
const DAY = 86_400_000;
/** The one thing that is to be done next with an order. Somebody may still be paying, so an open one gets a day. */
export function nextStep(order: CommerceOrder, now = Date.now()): OrderStep {
  if (order.status === "pending") return now - Date.parse(order.createdAt) > DAY ? "release" : "open";
  if (order.status !== "paid" && order.status !== "refunded") return "open";
  const waiting = waitsForUs(order);
  if (waiting && order.pickup) return "ready";
  if (waiting && isSent(order)) return "send";
  // Without goods the message is the delivery: it carries the download.
  if (latestMail(order).status === "failed") return "mail";
  return waiting ? "done" : "document";
}
export { waitsForUs };

export function orderState(order: CommerceOrder, language: AdminLanguage, t: AdminTranslator, now = new Date()) {
  const at = (value?: string) => (value ? spokenTime(value, language, now) : "");
  const goods = isSent(order);
  const files = order.items.every(item => item.kind === "digital");
  const back = order.refundedCents ?? 0;
  const parts: string[] = [];
  if (order.status === "pending") parts.push(t("Die Zahlung steht noch aus."));
  else if (order.status === "processing") parts.push(t("Die Zahlung wird gerade bestätigt."));
  else if (order.status === "expired") parts.push(t("Nicht bezahlt, die Kasse ist abgelaufen."));
  else if (order.status === "failed") parts.push(t("Die Zahlung hat nicht geklappt."));
  else if (order.status === "refunded") parts.push(t("Vollständig erstattet."));
  else if (order.fulfillment === "fulfilled")
    parts.push(
      order.pickup
        ? t("Abholbereit seit {p1}.", { p1: at(order.fulfilledAt) })
        : goods
          ? t("Verschickt {p1}.", { p1: at(order.fulfilledAt) })
          : t("Erledigt {p1}.", { p1: at(order.fulfilledAt) }),
    );
  else
    parts.push(
      order.pickup
        ? t("Bezahlt, wird abgeholt.")
        : goods
          ? t("Bezahlt und bereit zum Verschicken.")
          : files
            ? t("Bezahlt, der Download ist freigegeben.")
            : t("Bezahlt, noch nicht erledigt."),
    );
  if (order.status === "paid" && back) parts.push(t("{p1} sind erstattet.", { p1: shopMoney(back, language) }));
  if (uncorrectedRefund(order) > 0) parts.push(t("Der Korrekturbeleg fehlt noch."));
  if (order.mail.status === "failed") parts.push(t("Die Bestellmail kam nicht an."));
  else if (order.pickupMail?.status === "failed") parts.push(t("Die Mail zur Abholung kam nicht an."));
  return parts.join(" ");
}

export type Stock = { text: string; tone?: "low" | "out" };
/** How many are left, as somebody at the shelf would say it. */
export function stockOf(
  product: CommerceProduct,
  available: number | undefined,
  t: AdminTranslator,
): Stock | undefined {
  if (product.kind === "digital") return { text: t("Download") };
  if (product.stock === undefined) return undefined;
  const left = available ?? product.stock;
  if (!Number.isFinite(left)) return { text: t("Stückzahl prüfen"), tone: "low" };
  if (left <= 0) return { text: t("Ausverkauft"), tone: "out" };
  if (left <= 3) return { text: t("Nur noch {p1}", { p1: left }), tone: "low" };
  return { text: t("{p1} Stück da", { p1: left }) };
}

export const countries = (codes: readonly string[], language: AdminLanguage) => {
  const names = new Intl.DisplayNames([localeOf(language)], { type: "region" });
  return codes.map(code => names.of(code) ?? code);
};

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export interface Headline {
  title: string;
  state: string;
}
/** What is to be done with the orders, and what came in this month. */
export function ordersHeadline(
  orders: readonly CommerceOrder[],
  language: AdminLanguage,
  t: AdminTranslator,
  now = new Date(),
): Headline {
  const waiting = orders.filter(waitsForUs),
    paid = orders.filter(order => order.status === "paid" || order.status === "refunded");
  const goods = waiting.every(isSent);
  const title = !waiting.length
    ? !paid.length
      ? t("Noch keine Bestellung.")
      : paid.some(isSent) && !paid.some(order => order.pickup)
        ? t("Alles ist verschickt.")
        : t("Alles ist erledigt.")
    : waiting.length === 1
      ? goods
        ? t("Eine Bestellung wartet auf den Versand.")
        : t("Eine Bestellung ist noch zu erledigen.")
      : goods
        ? t("{p1} Bestellungen warten auf den Versand.", { p1: countWord(waiting.length, language) })
        : t("{p1} Bestellungen sind noch zu erledigen.", { p1: countWord(waiting.length, language) });
  const monthOf = (value: string | Date) =>
    new Intl.DateTimeFormat(localeOf(language), { timeZone: "Europe/Berlin", month: "long", year: "numeric" }).format(
      new Date(value),
    );
  const recent = paid.filter(order => monthOf(order.createdAt) === monthOf(now));
  const sum = recent.reduce((total, order) => total + order.totalCents - (order.refundedCents ?? 0), 0);
  const month = new Intl.DateTimeFormat(localeOf(language), { timeZone: "Europe/Berlin", month: "long" }).format(now);
  return {
    title,
    state: !recent.length
      ? ""
      : recent.length === 1
        ? t("Im {p1} bisher eine Bestellung für {p2}.", { p1: month, p2: shopMoney(sum, language) })
        : t("Im {p1} bisher {p2} Bestellungen für zusammen {p3}.", {
            p1: month,
            p2: countWord(recent.length, language).toLocaleLowerCase(localeOf(language)),
            p3: shopMoney(sum, language),
          }),
  };
}

/** What stands on the shelf, and what runs out. */
export function productsHeadline(
  products: readonly CommerceProduct[],
  leftOf: (product: CommerceProduct) => number | undefined,
  language: AdminLanguage,
  t: AdminTranslator,
): Headline {
  const offered = products.filter(product => product.active);
  const counted = offered.filter(
    product => product.kind !== "digital" && Number.isFinite(leftOf(product) ?? Number.NaN),
  );
  const samples = offered.filter(product => product.sample).length;
  const out = counted.filter(product => leftOf(product)! <= 0),
    low = counted.filter(product => leftOf(product)! > 0 && leftOf(product)! <= 3);
  const names = (list: readonly CommerceProduct[]) =>
    new Intl.ListFormat(localeOf(language), { type: "conjunction" }).format(
      list.slice(0, 3).map(product => product.title.trim() || t("Ohne Namen")),
    );
  return {
    title: !products.length
      ? t("Das Regal ist noch leer.")
      : !offered.length
        ? t("Noch ist nichts im Angebot.")
        : offered.length === 1
          ? products.length === 1
            ? t("Ein Produkt ist im Angebot.")
            : t("Eins von {p1} Produkten ist im Angebot.", { p1: countWord(products.length, language).toLowerCase() })
          : offered.length === products.length
            ? t("{p1} Produkte sind im Angebot.", { p1: capital(countWord(offered.length, language)) })
            : t("{p1} von {p2} Produkten sind im Angebot.", {
                p1: capital(countWord(offered.length, language)),
                p2: countWord(products.length, language).toLowerCase(),
              }),
    state: [
      out.length && t("Ausverkauft: {p1}.", { p1: names(out) }),
      low.length && t("Bald ausverkauft: {p1}.", { p1: names(low) }),
      // Visitors can look at a sample and put it in the cart, but not pay for it.
      samples > 0 &&
        (samples === offered.length
          ? t("Das sind Beispiele, bezahlen lassen sie sich nicht.")
          : samples === 1
            ? t("Eins davon ist ein Beispiel und lässt sich nicht bezahlen.")
            : t("{p1} davon sind Beispiele und lassen sich nicht bezahlen.", {
                p1: capital(countWord(samples, language)),
              })),
    ]
      .filter(Boolean)
      .join(" "),
  };
}

export function rulesHeadline(
  config: NonNullable<SiteModules["commerce"]>,
  language: AdminLanguage,
  t: AdminTranslator,
) {
  const zones = (config.shippingZones ?? []).filter(zone => zone.active);
  const codes = new Set(zones.flatMap(zone => zone.countries));
  if (!config.products.some(canShip)) return t("Nichts muss verschickt werden.");
  if (codes.size === 1) return t("Geliefert wird nach {p1}.", { p1: countries([...codes], language)[0] });
  if (codes.size) return t("Geliefert wird in {p1} Länder.", { p1: countWord(codes.size, language).toLowerCase() });
  if (config.shippingZones?.length) return t("Gerade wird nirgendwohin geliefert.");
  return config.shippingCents
    ? t("Der Versand kostet überall {p1}.", { p1: shopMoney(config.shippingCents, language) })
    : t("Der Versand ist überall kostenlos.");
}
