import type { AdminLanguage, AdminMessageValues } from "../admin-i18n/locale";
import type { WorkspaceActionInfo, WorkspaceField, WorkspaceRow } from "./workspace";

/**
 * How the records behind an answer of the assistant read for a person: states, amounts and lists in words instead of
 * keys and JSON, and which actions a record offers. Shared by the conversation in the command panel
 * (components/admin/command/talk.tsx) and the floating assistant (workspace-panel.ts).
 */
export type EvidenceCopy = {
  language: AdminLanguage;
  t: (message: string, values?: AdminMessageValues) => string;
};
/** `figure`: a number that is the point of the record. */
export type EvidenceLine = { label: string; value: string; figure?: boolean };

export const statusLabels: Record<string, string> = {
  new: "Neu",
  "in-progress": "In Arbeit",
  done: "Erledigt",
  spam: "Spam",
  converted: "Übernommen",
  draft: "Entwurf",
  issued: "Ausgestellt",
  partially_paid: "Teilbezahlt",
  paid: "Bezahlt",
  accepted: "Angenommen",
  declined: "Abgelehnt",
  cancelled: "Storniert",
  archived: "Archiviert",
  active: "Aktiv",
  inactive: "Inaktiv",
  pending: "Offen",
  fulfilled: "Ausgeliefert",
  failed: "Fehlgeschlagen",
  published: "Veröffentlicht",
  refunded: "Erstattet",
  visible: "Sichtbar",
  hidden: "Ausgeblendet",
  sent: "Gesendet",
  sending: "Wird gesendet",
  "not-configured": "Versand nicht eingerichtet",
  discovery: "Erstgespräch",
  planning: "Planung",
  development: "Umsetzung",
  review: "Prüfung",
  completed: "Abgeschlossen",
};

/* ---------- Actions of a record ----------------------------------------------------------------------------------- */

export type RecordField = {
  key: string;
  label: string;
  type?: "date" | "amount" | "textarea";
  values?: string[];
  required?: boolean;
};
export type RecordAction = { statuses?: string[]; fields?: RecordField[] };
export const recordActions: Record<string, RecordAction> = {
  "lead.convert": { statuses: ["new"] },
  "offer.issue": { statuses: ["draft"] },
  "invoice.issue": { statuses: ["draft"] },
  "invoice.payment": {
    statuses: ["issued", "partially_paid"],
    fields: [
      { key: "amountCents", label: "Eingegangener Betrag in Euro", type: "amount", required: true },
      { key: "paidAt", label: "Zahlungsdatum", type: "date", required: true },
      { key: "note", label: "Notiz (optional)" },
    ],
  },
  "invoice.cancel": {
    statuses: ["issued", "partially_paid", "paid"],
    fields: [{ key: "reason", label: "Stornogrund", type: "textarea", required: true }],
  },
  "portal.revoke": { statuses: ["active"] },
  "social.archive": {},
  "planner.approve": { statuses: ["draft", "paused", "failed"] },
  "planner.cancel": { statuses: ["scheduled", "scheduling", "processing"] },
  "planner.complete": { statuses: ["draft", "manual", "manual-planned", "planned"] },
  "delivery.retry": { statuses: ["failed"] },
  "inquiry.update": {
    fields: [
      { key: "status", label: "Status", values: ["new", "in-progress", "done", "spam"] },
      { key: "note", label: "Interne Notiz (optional)", type: "textarea" },
    ],
  },
  "order.fulfill": { statuses: ["paid"], fields: [{ key: "tracking", label: "Sendungsverfolgung (optional)" }] },
  "order.retry-mail": { statuses: ["paid", "refunded"] },
  "media.alt": { fields: [{ key: "alt", label: "Alternativtext", type: "textarea" }] },
  "cms.restore": {},
  "cms.post.publish": { statuses: ["draft"] },
  "cms.post.unpublish": { statuses: ["published"] },
  "cms.post.delete": {},
};

/** The actions that can be prepared for a record without asking for more than a few details. */
export function actionsFor(
  area: string,
  row: Pick<WorkspaceRow, "status">,
  actions: readonly WorkspaceActionInfo[],
): (WorkspaceActionInfo & { fields: RecordField[] })[] {
  return actions.flatMap(action => {
    const settings = recordActions[action.id.replace(/^creator\./, "")];
    if (action.area !== area || !settings) return [];
    if (settings.statuses && !settings.statuses.includes(row.status || "")) return [];
    return [{ ...action, fields: settings.fields ?? [] }];
  });
}

/** What somebody entered for an action, in the shape the server expects; a sentence when something does not fit. */
export function actionInput(id: string, entries: Iterable<[string, unknown]>): Record<string, unknown> | string {
  const input: Record<string, unknown> = { id };
  for (const [key, value] of entries) {
    const text = String(value).trim();
    // An empty description of a picture is a statement of its own: the picture is decoration.
    if (!text && key !== "alt") continue;
    if (key === "amountCents") {
      if (!/^\d{1,10}(?:[,.]\d{1,2})?$/.test(text))
        return "Geben Sie den Betrag als Euro mit höchstens zwei Nachkommastellen ein.";
      const [whole, decimal = ""] = text.replace(",", ".").split(".");
      input[key] = Number(whole) * 100 + Number(decimal.padEnd(2, "0"));
    } else input[key] = text;
  }
  return input;
}

/* ---------- Values ------------------------------------------------------------------------------------------------ */

const locale = (language: AdminLanguage) => (language === "en" ? "en-GB" : "de-DE");
const euros = (cents: number, language: AdminLanguage) =>
  new Intl.NumberFormat(locale(language), { style: "currency", currency: "EUR" }).format(cents / 100);
function parsed(value: string): unknown {
  if (!/^\s*[[{]/.test(value)) return undefined;
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

/** The items of an order, one per line. */
export function displayPositions(value: string, { language, t }: EvidenceCopy): string {
  const lines = parsed(value);
  if (!Array.isArray(lines)) return value;
  const labels = lines.map(line => {
    if (!line || typeof line !== "object") return "";
    const title = line.produkt ?? line.description ?? line.title;
    const quantity = line.menge ?? line.quantity;
    const cents = line.einzelpreisCent ?? line.unitPriceCents;
    if (typeof title !== "string" || typeof quantity !== "number") return "";
    return (
      quantity +
      " × " +
      title +
      (typeof line.variante === "string" && line.variante ? " · " + line.variante : "") +
      (typeof cents === "number" ? " · " + t("{price} pro Stück", { price: euros(cents, language) }) : "")
    );
  });
  return labels.every(Boolean) ? labels.join("\n") : value;
}

/** "2026-11-25" and "2026-11-25 bis 2026-12-24" as somebody would write them. */
function displayDates(value: string, { language }: EvidenceCopy): string | undefined {
  const range = /^(\d{4}-\d{2}-\d{2})(?:\s+bis\s+(\d{4}-\d{2}-\d{2}))?$/.exec(value);
  const moment =
    !range && /^\d{4}-\d{2}-\d{2}T[\d:.]+(?:Z|[+-]\d{2}:?\d{2})$/.test(value) ? new Date(value) : undefined;
  if (moment && !Number.isNaN(moment.getTime()))
    return new Intl.DateTimeFormat(locale(language), { dateStyle: "long", timeStyle: "short" }).format(moment);
  if (!range) return;
  const [from, to] = [range[1], range[2]].map(day => (day ? new Date(day + "T12:00:00") : undefined));
  if (!from || Number.isNaN(from.getTime()) || (to && Number.isNaN(to.getTime()))) return;
  const format = new Intl.DateTimeFormat(locale(language), { day: "numeric", month: "long", year: "numeric" });
  return to ? format.formatRange(from, to) : format.format(from);
}

const visitNumbers: Record<string, string> = { visits: "Besuche", visitors: "Besucher", views: "Seitenaufrufe" };
const states = new Set(["Status", "Bisheriger Status", "Neuer Status", "Auslieferung", "Mailstatus"]);

/** The fields of a record as somebody reads them. Internal numbers and stored structures stay out. */
export function evidenceLines(fields: readonly WorkspaceField[], copy: EvidenceCopy): EvidenceLine[] {
  const { language, t } = copy;
  return fields.flatMap(({ label, value }): EvidenceLine[] => {
    if (value === null || value === "") return [];
    if (/-ID$/.test(label) || ["Version", "Revision", "Stand", "Typ"].includes(label)) return [];
    // The usual case says nothing; only its opposite is worth a line.
    if (label === "Messung aktiv" && value === true) return [];
    if (typeof value === "boolean") return [{ label: t(label), value: t(value ? "Ja" : "Nein") }];
    if (label === "Preis (Cent)") return [{ label: t("Preis"), value: euros(Number(value), language) }];
    if (label === "Bytes")
      return [
        {
          label: t("Größe"),
          value: new Intl.NumberFormat(locale(language), {
            style: "unit",
            unit: Number(value) < 1_000_000 ? "kilobyte" : "megabyte",
            maximumFractionDigits: Number(value) < 1_000_000 ? 0 : 1,
          }).format(Number(value) / (Number(value) < 1_000_000 ? 1000 : 1_000_000)),
        },
      ];
    if (typeof value === "number")
      return [{ label: t(label), value: new Intl.NumberFormat(locale(language)).format(value) }];
    if (states.has(label)) return [{ label: t(label), value: t(statusLabels[value] ?? value) }];
    if (label === "Positionen") return [{ label: t(label), value: displayPositions(value, copy) }];
    const content = parsed(value);
    if (content === undefined) return [{ label: t(label), value: displayDates(value, copy) ?? value }];
    if (label === "Abschnitte" && Array.isArray(content))
      return [{ label: t(label), value: content.map(entry => entry?.name || entry?.type).join(", ") }];
    if (label === "Kennzahlen")
      return Object.entries(visitNumbers).flatMap(([key, name]) => {
        const count = (content as Record<string, unknown>)[key];
        return typeof count === "number"
          ? [{ label: t(name), value: new Intl.NumberFormat(locale(language)).format(count), figure: true }]
          : [];
      });
    return [];
  });
}

/** The line below the name of a record: what tells it apart from the others. */
const lead: Record<string, string[]> = {
  pages: ["Adresse"],
  posts: ["Kurztext", "Adresse"],
  inquiries: ["Von"],
  media: ["Alternativtext"],
  orders: ["Gesamtbetrag"],
  documents: ["Gesamtbetrag", "Anbieter"],
  products: ["Preis (Cent)", "Bestand"],
  emails: ["Betreff"],
  settings: ["Website"],
  analytics: ["Zeitraum"],
  publications: ["Kanal"],
  social: ["Format"],
};
export function leadLine(area: string, row: Pick<WorkspaceRow, "fields">, copy: EvidenceCopy): string {
  const wanted = lead[area.replace(/^creator-/, "")];
  const fields = wanted
    ? wanted.flatMap(label => row.fields.find(field => field.label === label) ?? [])
    : row.fields.slice(0, 1);
  return evidenceLines(fields, copy)
    .map(line => line.value)
    .join(", ")
    .slice(0, 160);
}

/** Every field of a prepared action, nothing left out: this is what somebody agrees to. */
export function approvalLines(fields: readonly WorkspaceField[], { t }: EvidenceCopy): EvidenceLine[] {
  return fields.flatMap(({ label, value }) =>
    value === null
      ? []
      : [
          {
            label: t(label),
            value:
              value === true
                ? t("Ja")
                : value === false
                  ? t("Nein")
                  : value === ""
                    ? t("Leer")
                    : states.has(label)
                      ? t(statusLabels[String(value)] ?? String(value))
                      : String(value),
          },
        ],
  );
}

/** Some areas carry another name in the workspace than on the server. */
const areaNames: Record<string, string> = {
  analytics: "Besuche",
  "creator-analytics": "Besuche",
  documents: "Vorlagen",
};
export const areaName = (area: { id: string; label: string }, { t }: Pick<EvidenceCopy, "t">) =>
  t(areaNames[area.id] ?? area.label);

/* ---------- Text of an answer ------------------------------------------------------------------------------------- */

export type AnswerPiece = { text: string; strong?: boolean };
export type AnswerBlock = { kind: "text"; pieces: AnswerPiece[] } | { kind: "list"; entries: AnswerPiece[][] };

function pieces(line: string): AnswerPiece[] {
  return line
    .split(/\*\*(.+?)\*\*/g)
    .map((text, index) => (index % 2 ? { text, strong: true } : { text }))
    .filter(piece => piece.text);
}
/** Paragraphs and lists of an answer. Models write light Markdown even when nobody asks for it. */
export function answerBlocks(answer: string): AnswerBlock[] {
  const blocks: AnswerBlock[] = [];
  for (const part of answer.trim().split(/\n\s*\n/)) {
    let text: string[] = [];
    const flush = () => {
      if (text.length) blocks.push({ kind: "text", pieces: pieces(text.join("\n")) });
      text = [];
    };
    for (const line of part.split("\n")) {
      const entry = /^\s*(?:[-*•]|\d{1,2}[.)])\s+(.*)$/.exec(line);
      if (!entry) {
        text.push(line.replace(/^#{1,6}\s+/, ""));
        continue;
      }
      flush();
      const last = blocks.at(-1);
      if (last?.kind === "list") last.entries.push(pieces(entry[1]));
      else blocks.push({ kind: "list", entries: [pieces(entry[1])] });
    }
    flush();
  }
  return blocks;
}
/** The same on one line, for a turn further back in the conversation. */
export const answerLine = (answer: string) =>
  answerBlocks(answer)
    .flatMap(block => (block.kind === "list" ? block.entries.map(entry => entry) : [block.pieces]))
    .map(line => line.map(piece => piece.text).join(""))
    .join(" ");
