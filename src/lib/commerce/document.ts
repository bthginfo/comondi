import type { CommerceOrder, OrderCancellation } from "./model";
import type { BusinessDocument } from "../business/pdf";
import type { DocumentDesign } from "../business/design";

/** Wording and dates of an order's documents, in the language the order was placed in. */
function wording(order: CommerceOrder) {
  const english = order.language === "en";
  return {
    t: (german: string, inEnglish: string) => (english ? inEnglish : german),
    date: (value: string) =>
      new Date(value).toLocaleDateString(english ? "en-GB" : "de-DE", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        timeZone: "Europe/Berlin",
      }),
  };
}

export function orderBusinessDocument(order: CommerceOrder, design: DocumentDesign): BusinessDocument {
  const { t, date } = wording(order);
  const profile = order.business?.profile,
    invoice = Boolean(order.documentNumber && profile && order.billing?.name && order.billing.address);
  const shipping = order.shippingCents
    ? [
        {
          description: t("Versand", "Shipping") + (order.shippingZoneName ? " · " + order.shippingZoneName : ""),
          quantity: 1,
          unitPriceCents: order.shippingCents,
          taxRate: order.shippingTaxRate || 0,
        },
      ]
    : [];
  const paidAt = order.paidAt || order.createdAt;
  // Files are released with the payment. Goods and services follow it: until then the invoice names the day the
  // money arrived, as required for payments in advance (§ 14 Abs. 4 Nr. 6 UStG).
  const performedAt = order.items.every(item => item.kind === "digital") ? paidAt : order.fulfilledAt;
  const notes = [
    t("Online-Zahlung bestätigt am ", "Online payment confirmed on ") + date(paidAt) + ".",
    ...(performedAt
      ? []
      : [
          t(
            "Vorauszahlung: Die Lieferung oder Leistung erfolgt nach dem Zahlungseingang.",
            "Payment in advance: delivery or service follows after receipt of the payment.",
          ),
        ]),
    ...new Set(order.items.map(i => i.taxNote).filter((n): n is string => Boolean(n))),
  ];
  return {
    kind: invoice ? "invoice" : "receipt",
    number: order.documentNumber || t("BESTELLUNG-", "ORDER-") + order.id,
    title: invoice
      ? t("Rechnung zu Ihrer Bestellung", "Invoice for your order")
      : t("Beleg zu Ihrer Bestellung", "Receipt for your order"),
    issuedAt: order.documentIssuedAt || paidAt,
    ...(order.language ? { language: order.language } : {}),
    ...(performedAt ? { serviceDate: date(performedAt) } : {}),
    priceMode: "gross",
    supplier: {
      name: profile?.name || design.brandName,
      address: profile?.address || "",
      email: profile?.email || "",
      phone: profile?.phone,
      taxId: profile?.taxId,
      iban: profile?.iban,
    },
    buyer: {
      name: order.billing?.name || t("Bestellung ", "Order ") + order.id,
      address: order.billing?.address || "",
    },
    items: [
      ...order.items.map(i => ({
        description: i.title + (i.variant ? " · " + i.variant : ""),
        quantity: i.quantity,
        unitPriceCents: i.unitPriceCents,
        taxRate: i.taxRate || 0,
      })),
      ...shipping,
    ],
    notes: order.pickup ? [...notes, t("Abholung: ", "Collection: ") + order.pickup.place] : notes,
    taxExemptNote:
      profile?.taxMode === "small_business"
        ? t(
            "Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.",
            "No VAT is charged under section 19 of the German VAT Act (small business).",
          )
        : order.taxCents === undefined
          ? t(
              "Steuerausweis nicht eingerichtet. Dieser Bestellbeleg ersetzt keine separate Steuerrechnung.",
              "VAT details are not set up. This receipt does not replace a separate tax invoice.",
            )
          : undefined,
  };
}

/** The correction for a refund: the whole invoice at once, otherwise the refunded amount per tax rate. */
export function orderCancellationDocument(
  order: CommerceOrder,
  entry: OrderCancellation,
  design: DocumentDesign,
): BusinessDocument {
  const { t, date } = wording(order);
  const invoice = orderBusinessDocument(order, design);
  const whole = entry.amountCents === order.totalCents;
  return {
    ...invoice,
    kind: "cancellation",
    partial: !whole,
    number: entry.number,
    title: t("Zur Rechnung ", "For invoice ") + invoice.number + t(" vom ", " dated ") + date(invoice.issuedAt),
    issuedAt: entry.issuedAt,
    serviceDate: undefined,
    supplier: { ...invoice.supplier, iban: undefined },
    items: whole
      ? invoice.items
      : entry.groups.map(group => ({
          description: t("Teilerstattung", "Partial refund"),
          quantity: 1,
          unitPriceCents: group.grossCents,
          taxRate: group.rate,
        })),
    notes: [
      whole
        ? t(
            "Diese Stornorechnung hebt die genannte Rechnung vollständig auf.",
            "This credit note cancels the invoice in full.",
          )
        : t(
            "Diese Rechnungskorrektur mindert den Betrag der genannten Rechnung.",
            "This credit note reduces the amount of the invoice.",
          ),
      t(
        "Der Betrag wurde über den Zahlungsanbieter erstattet.",
        "The amount has been refunded through the payment provider.",
      ),
    ],
  };
}
