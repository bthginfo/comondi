// Vorlagen als Dateien im Ordner vorlagen/ – fertige Designs mit eigenen Farben, die Sie oder eine KI selbst
// speichern können. Aufbau einer Datei vorlagen/<id>.json:
//
//   { "name": "Sommer-Sale", "group": "Angebot", "description": "Kräftiger Rabatt-Post", "tags": ["sale"],
//     "mine": false, "doc": { …dasselbe wie "doc" in designs/<id>.json… } }
//
// Eingebaute Vorlagen (templates.ts) übernehmen automatisch Farben und Schriften der Marke; Datei-Vorlagen behalten
// ihre eigenen Farben und lassen sich beim Anlegen per Klick auf die Marke umfärben.

import { z } from "zod";
import { documentSchema, type FlyerDocument } from "./schema";
import type { FlyerTemplate } from "./templates";

export const TEMPLATE_FILE_GROUPS = [
  "Meine Vorlagen",
  "Social Media",
  "Angebot",
  "Veranstaltung",
  "Unternehmen",
  "Karriere",
  "Essen & Trinken",
  "Feier & Anlass",
  "Tipps & Wissen",
  "Zitat",
  "Präsentation",
  "Poster",
  "Karte",
  "Aushang",
] as const;

export const templateFileSchema = z.object({
  name: z.string().trim().min(1).max(80),
  group: z.string().trim().min(1).max(40).default("Meine Vorlagen"),
  description: z.string().trim().max(200).default(""),
  tags: z.array(z.string().max(30)).max(20).default([]),
  /** Selbst gespeichert („Als Vorlage speichern“) – steht oben unter „Meine Vorlagen“ und lässt sich löschen. */
  mine: z.boolean().default(false),
  doc: documentSchema,
});
export type TemplateFile = z.infer<typeof templateFileSchema> & { id: string };

export interface FileTemplate extends FlyerTemplate {
  file: true;
  mine: boolean;
  tags: string[];
}

export function fileTemplate(entry: TemplateFile): FileTemplate {
  const doc = entry.doc as FlyerDocument;
  return {
    id: `datei:${entry.id}`,
    name: entry.name,
    nameEn: entry.name,
    description: entry.description,
    descriptionEn: entry.description,
    group: entry.group as FlyerTemplate["group"],
    type: doc.type,
    orientation: doc.orientation,
    build: () => structuredClone(doc),
    file: true,
    mine: entry.mine,
    tags: entry.tags,
  };
}

export const isFileTemplate = (template: FlyerTemplate): template is FileTemplate =>
  (template as Partial<FileTemplate>).file === true;
