import { SquarePlus } from "lucide-react";
import { forPage, libraryEntries, ownEntries } from "../editor/library-model";
import { availableSectionLibrary } from "@/lib/section-library";
import { sectionKind } from "@/lib/section-kinds";
import type { AdminLanguage, AdminMessageValues } from "@/lib/admin-i18n/locale";
import type { PageContent, Section, WebsiteContent } from "@/lib/types";
import type { WorkspaceCommand } from "./commands";

/**
 * The section library in the command panel: whoever looks for something the website does not have yet ("Preise") can
 * insert it from here, and the words the library knows for a form also find the sections that are there already.
 * Loaded when the panel opens (command-panel.tsx); it brings the samples of all forms.
 */
export type InsertTarget = { page: PageContent; insert: (section: Section, index: number, name: string) => void };

/** Words of the library for the sections of the website, by the id of their command. */
export function wordsForSections(content: WebsiteContent): Map<string, string> {
  return new Map(ownEntries(content).map(entry => ["section:" + entry.id, entry.search.find]));
}

export function insertCommands(
  content: WebsiteContent,
  { page, insert }: InsertTarget,
  language: AdminLanguage,
  t: (message: string, values?: AdminMessageValues) => string,
): WorkspaceCommand[] {
  return libraryEntries(availableSectionLibrary(content.config), content, language, t).map(entry => {
    const name = t(entry.name);
    return {
      id: "insert:" + entry.id,
      group: "insert",
      // "Großer Auftakt" is inserted as "Großen Auftakt einfügen".
      label: t("{p1} einfügen", {
        p1: language === "de" ? name.replace(/^(\p{Lu}\p{Ll}+)er (?=\p{Lu})/u, "$1en ") : name,
      }),
      terms:
        entry.search.find + " " + sectionKind(entry.type) + " abschnitt baustein einfügen hinzufügen neu section add",
      hint: t("Neuer Abschnitt auf „{p1}“", { p1: page.title }),
      icon: SquarePlus,
      block: entry.section,
      run: () => insert(forPage(entry), placeFor(page, entry.section), name),
    };
  });
}

const closing = new Set(["Aufruf", "Kontakt", "Newsletter"]);
/** A new section stands above the last call to act; an opening stands first. */
function placeFor(page: PageContent, section: Section): number {
  if (sectionKind(section.type) === "Einstieg") return 0;
  let index = page.sections.length;
  while (index > 1 && closing.has(sectionKind(page.sections[index - 1].type))) index--;
  return index;
}
