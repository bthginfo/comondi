import type { AdminRole, StaffRole } from "@/lib/auth-session";
import type { AdminActivity, StaffView } from "@/lib/team/model";

/** What somebody does here, as the sentence behind the name. */
export const taskSentences: Record<StaffRole, string> = {
  editor: "Schreibt Seiten und Beiträge und lädt Bilder hoch.",
  shop: "Bearbeitet Bestellungen und öffnet Belege.",
};

/** The same as a choice, short enough for the narrow column beside the drawing. */
export const taskChoices: Record<StaffRole, string> = {
  editor: "Texte, Beiträge und Bilder",
  shop: "Bestellungen und Belege",
};

/** The drawing says what somebody sees; this sentence says who decides. */
export const viewSentences: Record<AdminRole, string> = {
  owner: "Sie sehen alles und entscheiden, was online geht.",
  editor: "Das ist alles, was {name} sieht. Online geht die Website nur durch Sie.",
  shop: "Das ist alles, was {name} sieht. Inhalte und Einstellungen bleiben verborgen.",
};

/** Two letters for the face: the first ones of the first and the last word. */
export function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = [words[0], words.length > 1 ? words[words.length - 1] : ""].map(word => Array.from(word)[0] ?? "");
  return letters.join("").toLocaleUpperCase("de") || "?";
}

/** How a sentence calls somebody: by the first name, or by the whole name where that would be a title or a letter. */
export function calledName(name: string) {
  const words = name.trim().split(/\s+/);
  const first = words[0] ?? "";
  return words.length < 2 || first.length < 3 || /[.:]$/.test(first) || /^(frau|herr|team|mrs|miss)$/i.test(first)
    ? name.trim()
    : first;
}

/** "Jörg Müller-Lüdenscheidt" becomes "joerg.mueller-luedenscheidt": a user name the server accepts, to be changed freely. */
export function suggestedLogin(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, ".")
    .replace(/[^a-z0-9._-]/g, "")
    .replace(/\.{2,}/g, ".")
    .replace(/^[._-]+|[._-]+$/g, "")
    .slice(0, 64);
}

/** The latest thing somebody did. The list of the server holds the newest entries only, so there may be none. */
export const lastWork = (account: StaffView, activity: readonly AdminActivity[]) =>
  activity.find(entry => entry.actor === account.name);
