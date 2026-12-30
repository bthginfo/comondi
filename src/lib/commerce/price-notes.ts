import type { CommerceProduct, SiteLanguage, SiteModules } from "../types";
import { canShip, type ProductMeasure } from "./pricing";

type Config = NonNullable<SiteModules["commerce"]>;
const locale = (language: SiteLanguage) => (language === "en" ? "en-GB" : "de-DE");
const euro = (cents: number, language: SiteLanguage) =>
  new Intl.NumberFormat(locale(language), { style: "currency", currency: "EUR" }).format(cents / 100);

/** The unit a price is compared in, and how many of the entered unit it holds (§ 5 PAngV). */
const COMPARED: Record<ProductMeasure["unit"], [string, number]> = {
  ml: ["l", 1000],
  l: ["l", 1],
  g: ["kg", 1000],
  kg: ["kg", 1],
  cm: ["m", 100],
  m: ["m", 1],
  m2: ["m²", 1],
};
export const measureUnit = (unit: ProductMeasure["unit"]) => (unit === "m2" ? "m²" : unit);
export const measureText = ({ amount, unit }: ProductMeasure, language: SiteLanguage) =>
  amount.toLocaleString(locale(language), { maximumFractionDigits: 3 }) + " " + measureUnit(unit);

/** The price per litre, kilogram, metre or square metre. Below 10 g or 10 ml and for a content of exactly one unit
 * it is not required (§ 4 PAngV). */
type Priced = Pick<CommerceProduct, "kind" | "measure" | "priceCents">;
export function basePrice({ kind, measure, priceCents }: Priced) {
  if (
    kind !== "physical" ||
    !measure ||
    !Number.isFinite(measure.amount) ||
    measure.amount <= 0 ||
    !Number.isFinite(priceCents)
  )
    return null;
  const [unit, size] = COMPARED[measure.unit];
  if ((measure.unit === "ml" || measure.unit === "g") && measure.amount < 10) return null;
  if ((measure.unit === "l" || measure.unit === "kg") && measure.amount < 0.01) return null;
  if (measure.amount === size) return null;
  return { cents: Math.round((priceCents * size) / measure.amount), unit };
}
export function basePriceNote(product: Priced, language: SiteLanguage) {
  const base = basePrice(product);
  return base ? euro(base.cents, language) + (language === "en" ? " per " : " pro ") + base.unit : "";
}

/** Says that the price holds the tax. A product without tax carries the note of its rule instead. */
export function taxNote(product: Pick<CommerceProduct, "taxRuleId">, { taxRules }: Config, language: SiteLanguage) {
  const rule = taxRules?.find(entry => entry.id === product.taxRuleId);
  if (rule && rule.rate > 0) return language === "en" ? "incl. VAT" : "inkl. MwSt.";
  // The note is written in German.
  if (language === "de" && rule?.note?.trim()) return rule.note.trim();
  return language === "en" ? "total price" : "Gesamtpreis";
}

/** What shipping costs, to stand next to a price (§ 6 PAngV). */
export function shippingNote(config: Config, language: SiteLanguage): string {
  const english = language === "en";
  const zones = config.shippingZones?.filter(zone => zone.active) ?? [];
  if (config.shippingZones?.length && !zones.length) return "";
  const costs = zones.length ? zones.map(zone => zone.shippingCents) : [config.shippingCents];
  const lowest = Math.min(...costs),
    highest = Math.max(...costs);
  if (!highest) return english ? "free shipping" : "Versand kostenlos";
  if (lowest === highest)
    return english ? `plus ${euro(lowest, language)} shipping` : `zzgl. ${euro(lowest, language)} Versand`;
  return english ? `plus shipping from ${euro(lowest, language)}` : `zzgl. Versand ab ${euro(lowest, language)}`;
}

/** Everything that has to stand beside the price of a product, in one line. */
export const priceNote = (product: CommerceProduct, config: Config, language: SiteLanguage) =>
  [
    basePriceNote(product, language),
    taxNote(product, config, language),
    canShip(product) && shippingNote(config, language),
  ]
    .filter(Boolean)
    .join(", ");

export function deliveryTimeNote({ deliveryDays }: Pick<Config, "deliveryDays">, language: SiteLanguage): string {
  if (!deliveryDays) return "";
  const { min, max } = deliveryDays;
  if (language === "en")
    return `Delivery time: ${min === max ? "" : min + " to "}${max} working ${max === 1 ? "day" : "days"}`;
  return `Lieferzeit: ${min === max ? "" : min + " bis "}${max} ${max === 1 ? "Werktag" : "Werktage"}`;
}

/**
 * The notice of the EU on the legal guarantee for goods (Implementing Regulation (EU) 2025/1960). The pictures are the
 * unchanged files of the European Commission; nothing in them may be edited. The text is the same wording, for reading
 * it aloud and on small screens.
 */
export const GUARANTEE_NOTICE = {
  de: {
    src: "/legal/eu-gewaehrleistung-de.svg",
    title: "Gesetzliche Gewährleistung",
    link: "https://europa.eu/youreurope/garantien",
    more: "Mehr zu deinen Rechten bei Your Europe",
    read: "Mitteilung als Text lesen",
    open: "Mitteilung in voller Größe öffnen",
    source: "Quelle: Europäische Kommission",
    text: [
      "Mindestens zwei Jahre gesetzliche Gewährleistung der Vertragsmäßigkeit für Waren, die in der Europäischen Union verkauft werden.",
      "Verbraucherinnen und Verbraucher können ihre Rechte im Rahmen des gesetzlichen Gewährleistungsrechts geltend machen, z. B. wenn die Waren nicht der Beschreibung entsprechen, nicht bestimmungsgemäß funktionieren.",
      "Verkäufer haften für jede Vertragswidrigkeit, die zum Zeitpunkt der Lieferung der Waren bestand und innerhalb des Zeitraums der gesetzlichen Gewährleistung erkennbar wird. Verkäufer müssen in solchen Fällen Folgendes anbieten: kostenlose Nachbesserung oder kostenlose Ersatzlieferung, in bestimmten Fällen eine Preisminderung oder eine vollständige Erstattung des Kaufpreises.",
      "In einigen Ländern gilt ein längerer Zeitraum für die gesetzliche Gewährleistung. Für gebrauchte Waren kann ein kürzerer Zeitraum gelten, jedoch nicht weniger als ein Jahr.",
      "Was ist zu tun, wenn Sie vertragswidrige Waren erhalten? 1. Melden Sie dem Verkäufer das Problem so bald wie möglich. 2. Legen Sie einen Kaufnachweis vor, z. B. die Quittung, Rechnung oder einen Kontoauszug.",
      "Verkäufer und Hersteller können auch gewerbliche Garantien gewähren, die unabhängig von der gesetzlichen Gewährleistung gelten. Diese GARAN-Kennzeichnung zeigt beispielsweise, dass der Hersteller eine gewerbliche Haltbarkeitsgarantie ohne zusätzliche Kosten gewährt, die die gesamte Ware abdeckt.",
    ],
  },
  en: {
    src: "/legal/eu-legal-guarantee-en.svg",
    title: "Legal guarantee",
    link: "https://europa.eu/youreurope/guarantees",
    more: "More about your rights on Your Europe",
    read: "Read the notice as text",
    open: "Open the notice in full size",
    source: "Source: European Commission",
    text: [
      "Minimum two-year legal guarantee protection for goods sold in the European Union.",
      "Consumers can claim their rights under the legal guarantee of conformity, for example if goods: do not match the description; do not function as intended.",
      "Sellers are liable for any lack of conformity which existed when the goods were delivered, and which becomes apparent within the legal guarantee period. Sellers in such a situation are required to offer: free repair or free replacement; in some cases, a price reduction or full reimbursement.",
      "Some countries have a longer legal guarantee period. For second-hand goods, a shorter period may apply, but not less than one year.",
      "What to do if you receive non-conforming goods: 1. Contact the seller as soon as possible to report the issue; 2. Provide proof of purchase, such as a receipt, invoice, or bank statement.",
      "Sellers and producers may also offer commercial guarantees, which apply independently from the legal guarantee. For example, you may see this GARAN label representing a commercial guarantee of durability offered by the producer at no additional cost and covering the entire good.",
    ],
  },
} as const;
