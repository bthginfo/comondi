/**
 * Shortens the four search texts that the search results cut since the length rule of 1.53
 * (src/lib/search-readiness.mjs: titles in full up to about 580 px, descriptions ideal at 120–155 characters):
 *
 *   /kontakt                              description  156 characters
 *   /leistungen/hybride-zusammenarbeit    title        about 594 px
 *   /aktuelles/outdoor-agile-survivor     description  160 characters
 *   /aktuelles/abschluss-und-dann         description  158 characters
 *
 * A text is only replaced while it is still the former one; a text changed in the CMS stays and is reported. Pages are
 * found by their address; a post of the blog collection with that address (blog address + post address) is changed in
 * the collection. Share texts stay coupled: without own share texts the shared link follows the shorter search text,
 * own share texts stay as they are. Draft and published version are saved together through the app's own store
 * function (saveSnapshots), with a revision and an entry in the version history. Running it again changes nothing.
 *
 *   npm run content:comondi-search-texts                                  dry run, nothing is written
 *   npm run content:comondi-search-texts -- --apply --backup <Ordner>     backup first, then save
 *
 * Without WS_USE_REMOTE_DATABASE=1 the script works on the local .data store, even when a DATABASE_URL is present.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import type { CmsState, PageContent, WebsiteContent } from "../../src/lib/types";
import { defaultBlog } from "../../src/lib/site-config";
import { SEARCH_SNIPPET_LIMITS, textWidth, titleFits } from "../../src/lib/search-readiness.mjs";
import { websiteSchema } from "../../src/lib/validation";
import { routeMetadata } from "./comondi-share-default-migration";

export const SEARCH_TEXTS_LABEL = "Suchtexte gekürzt: Kontakt, Hybride Zusammenarbeit, zwei Beiträge";

type Field = "title" | "description";
export interface SearchTextChange {
  /** Address without leading slash. */
  route: string;
  field: Field;
  /** The texts this replaces (as the subpages migration wrote them). Any other text was written in the CMS and stays. */
  from: readonly string[];
  to: string;
}

export const SEARCH_TEXT_CHANGES: readonly SearchTextChange[] = [
  {
    route: "kontakt",
    field: "description",
    from: [
      "Kontaktiert Eva Lohmüller und Sebastian Kunerl bei co:mondi. Unternehmensberatung für Projekte, agile Transformation und Veränderung. München und Stuttgart.",
    ],
    to: "Kontaktiert Eva Lohmüller und Sebastian Kunerl: co:mondi berät aus München und Stuttgart zu Projekten, agiler Transformation und Veränderung.",
  },
  {
    route: "leistungen/hybride-zusammenarbeit",
    field: "title",
    from: ["Hybride Zusammenarbeit und Organisationsentwicklung | co:mondi"],
    to: "Hybride Zusammenarbeit & Organisationsentwicklung | co:mondi",
  },
  {
    route: "aktuelles/outdoor-agile-survivor",
    field: "description",
    from: [
      "Outdoor Agile Survivor: agile Methoden draußen gemeinsam erleben und die Erfahrungen in den Arbeitsalltag übertragen. Mit den Modulen Scrum, Team, Eco und Live.",
    ],
    to: "Outdoor Agile Survivor: agile Methoden draußen gemeinsam erleben und in den Arbeitsalltag übertragen. Mit den Modulen Scrum, Team, Eco und Live.",
  },
  {
    route: "aktuelles/abschluss-und-dann",
    field: "description",
    from: [
      "Abschluss – und dann? Ein zweitägiger Kurs mit Methoden der systemischen Beratung, um die eigene Situation zu reflektieren und den nächsten Schritt zu finden.",
    ],
    to: "Abschluss – und dann? Ein zweitägiger Kurs mit Methoden der systemischen Beratung: die eigene Situation reflektieren, den nächsten Schritt finden.",
  },
];

const clean = (value?: string) =>
  String(value ?? "")
    .trim()
    .replace(/\s+/g, " ");
const fieldName = (field: Field) => (field === "title" ? "Titel" : "Beschreibung");
const size = (field: Field, text: string) =>
  field === "title" ? `${text.length} Zeichen, etwa ${textWidth(text)} px` : `${text.length} Zeichen`;
const stillLong = (field: Field, text: string) =>
  field === "title" ? !titleFits(text) : text.length > SEARCH_SNIPPET_LIMITS.description.max;

interface Owner {
  label: string;
  seo: PageContent["seo"];
  fallback?: Partial<Record<Field, string>>;
}

/** Pages with the address, and posts of the blog collection whose blog address + post address is the address. */
function owners(content: WebsiteContent, route: string): Owner[] {
  const blogSlug = (content.config.blog ?? defaultBlog).slug.replace(/^\/+|\/+$/g, "");
  return [
    ...content.pages
      .filter(page => page.slug === route)
      .map(page => ({ label: `Seite „${page.title}“`, seo: page.seo })),
    ...(content.posts ?? [])
      .filter(post => `${blogSlug}/${post.slug}` === route)
      // A post without its own description shows its short text in the results.
      .map(post => ({
        label: `Beitrag „${post.title}“ (Blog-Sammlung)`,
        seo: post.seo,
        fallback: { description: post.excerpt },
      })),
  ];
}

export interface SnapshotResult {
  content: WebsiteContent;
  changes: string[];
  /** Texts written in the CMS that stay, and addresses that were not found. */
  kept: string[];
  /** Addresses whose head metadata (title, description, og:/twitter:) differs from before. */
  changedRoutes: string[];
}

/** Applies the changes to a copy of one snapshot (draft or published). */
export function shortenSearchTexts(content: WebsiteContent, base: string): SnapshotResult {
  const next = structuredClone(content);
  const changes: string[] = [],
    kept: string[] = [],
    expected = new Set<string>();
  for (const change of SEARCH_TEXT_CHANGES) {
    const where = `/${change.route} ${fieldName(change.field)}`;
    const found = owners(next, change.route);
    if (!found.length) {
      kept.push(`${where}: Adresse nicht gefunden, nichts geändert`);
      continue;
    }
    for (const owner of found) {
      const own = clean(owner.seo[change.field]);
      const current = own || clean(owner.fallback?.[change.field]);
      if (current === change.to) continue;
      if (!change.from.includes(current)) {
        kept.push(
          `${where} (${owner.label}): abweichender Text (etwa im CMS geändert), bleibt – „${current}“ (${size(change.field, current)}${stillLong(change.field, current) ? ", weiterhin zu lang" : ""})`,
        );
        continue;
      }
      owner.seo[change.field] = change.to;
      expected.add("/" + change.route);
      const share = clean(owner.seo.share?.[change.field]);
      changes.push(
        `${where} (${owner.label}): ${size(change.field, current)} → ${size(change.field, change.to)}${own ? "" : " (bisher aus dem Kurztext)"}\n      „${change.to}“\n      Teilen-Text: ${share ? "eigener Teilen-Text bleibt" : "folgt dem Suchtext"}`,
      );
    }
  }
  websiteSchema.parse(next);
  const before = routeMetadata(content, base),
    after = routeMetadata(next, base);
  const changedRoutes = [...new Set([...before.keys(), ...after.keys()])]
    .filter(slug => before.get(slug) !== after.get(slug))
    .map(slug => "/" + slug);
  const unexpected = changedRoutes.filter(route => !expected.has(route));
  if (unexpected.length)
    throw new Error(
      `Abbruch: Die Kopfdaten würden sich auch bei ${unexpected.join(", ")} ändern. Es wurde nichts gespeichert.`,
    );
  return { content: next, changes, kept, changedRoutes };
}

export function searchTextsReport({
  state,
  draft,
  published,
  source,
  apply,
}: {
  state: CmsState;
  draft: SnapshotResult;
  published: SnapshotResult;
  source: string;
  apply: boolean;
}) {
  const lines = [
    `co:mondi · Suchtexte kürzen ${apply ? "(wird gespeichert)" : "(Trockenlauf, es wird nichts gespeichert)"}`,
    `Quelle: ${source}`,
    `Stand: Revision ${state.revision}${state.updatedAt ? `, gespeichert ${state.updatedAt}` : ""}${state.publishedAt ? `, veröffentlicht ${state.publishedAt}` : ""}`,
  ];
  for (const [name, result] of [
    ["Veröffentlichte Fassung", published],
    ["Entwurf", draft],
  ] as const) {
    if (
      result === draft &&
      draft.changes.length &&
      isDeepStrictEqual(draft.changes, published.changes) &&
      isDeepStrictEqual(draft.kept, published.kept)
    ) {
      lines.push("", `Entwurf: dieselben ${draft.changes.length} Änderungen wie in der veröffentlichten Fassung`);
      continue;
    }
    lines.push("", `${name}: ${result.changes.length ? `${result.changes.length} Änderungen` : "keine Änderungen"}`);
    for (const line of [...result.changes, ...result.kept]) lines.push(`  · ${line}`);
    if (result.changes.length) lines.push(`  Kopfdaten ändern sich nur bei ${result.changedRoutes.join(", ")}`);
  }
  return lines.join("\n");
}

export interface SearchTextsStore {
  getState(): Promise<CmsState>;
  saveSnapshots(draft: WebsiteContent, published: WebsiteContent, revision: number, label: string): Promise<CmsState>;
}
export interface SearchTextsOptions {
  apply?: boolean;
  base: string;
  source?: string;
  log?: (line: string) => void;
  /** Writes the complete backup before anything is saved; returns where it was written. */
  backup?: (state: CmsState) => Promise<string>;
}

export async function runSearchTexts(store: SearchTextsStore, options: SearchTextsOptions) {
  const { apply = false, base, source = "unbekannt", log = () => {}, backup } = options;
  const state = await store.getState();
  const draft = shortenSearchTexts(state.draft, base),
    published = shortenSearchTexts(state.published, base);
  log(searchTextsReport({ state, draft, published, source, apply }));
  const pending = draft.changes.length + published.changes.length > 0;
  if (!pending) {
    log("\nNichts zu tun.");
    return { state, draft, published, saved: false };
  }
  if (!apply) {
    log("\nZum Speichern erneut mit --apply --backup <Ordner> starten.");
    return { state, draft, published, saved: false };
  }
  if (!backup) throw new Error("Ohne Sicherung wird nichts gespeichert: --backup <Ordner> angeben.");
  const file = await backup(state);
  log(`\nSicherung geschrieben: ${file}`);
  const after = await store.saveSnapshots(draft.content, published.content, state.revision, SEARCH_TEXTS_LABEL);
  log(
    `Gespeichert: Revision ${after.revision} („${SEARCH_TEXTS_LABEL}“ im Versionsverlauf). Die öffentlichen Seiten zeigen die neuen Suchtexte nach der nächsten Cache-Invalidierung (neues Deployment oder Veröffentlichung im CMS).`,
  );
  return { state, draft, published, saved: true, after };
}

async function main() {
  const argv = process.argv.slice(2);
  const usage =
    "Aufruf: npm run content:comondi-search-texts -- [--dry-run] [--apply --backup <Ordner>]\nOhne WS_USE_REMOTE_DATABASE=1 arbeitet das Skript mit den lokalen Daten in .data.";
  if (argv.includes("--help") || argv.includes("-h")) {
    console.log(usage);
    return;
  }
  let backupDir: string | undefined;
  const flags = new Set<string>();
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (arg === "--backup") {
      backupDir = argv[++index];
      if (!backupDir || backupDir.startsWith("--")) throw new Error("--backup braucht einen Ordner.");
    } else if (arg.startsWith("--backup=")) backupDir = arg.slice("--backup=".length);
    else if (arg === "--dry-run" || arg === "--apply") flags.add(arg);
    else throw new Error(`Unbekannte Option: ${arg}\n${usage}`);
  }
  if (flags.has("--dry-run") && flags.has("--apply")) throw new Error("--dry-run und --apply schließen sich aus.");
  const apply = flags.has("--apply");
  if (apply && !backupDir)
    throw new Error(
      "--apply braucht --backup <Ordner>: Vor dem Speichern wird eine vollständige Sicherung geschrieben.",
    );
  if (backupDir && !apply) throw new Error("--backup gilt nur zusammen mit --apply.");
  const remote = process.env.WS_USE_REMOTE_DATABASE === "1" && Boolean(process.env.DATABASE_URL);
  if (!remote) delete process.env.DATABASE_URL;
  if (process.env.WS_USE_REMOTE_DATABASE === "1" && !remote)
    throw new Error("WS_USE_REMOTE_DATABASE=1 ist gesetzt, aber DATABASE_URL fehlt.");
  const source = remote
    ? `Datenbank ${new URL(process.env.DATABASE_URL!).hostname}`
    : `lokale Daten (${path.join(process.cwd(), ".data", "cms.json")})`;
  const backup = async (state: CmsState) => {
    const folder = path.resolve(backupDir!);
    await mkdir(folder, { recursive: true });
    const file = path.join(
      folder,
      `comondi-search-texts-backup-r${state.revision}-${new Date().toISOString().replace(/[:.]/g, "-")}.json`,
    );
    await writeFile(
      file,
      JSON.stringify(
        {
          createdAt: new Date().toISOString(),
          source,
          revision: state.revision,
          updatedAt: state.updatedAt,
          publishedAt: state.publishedAt,
          draft: state.draft,
          published: state.published,
        },
        null,
        2,
      ),
      { mode: 0o600, flag: "wx" },
    );
    const check = JSON.parse(await readFile(file, "utf8"));
    if (!isDeepStrictEqual(check.draft, state.draft) || !isDeepStrictEqual(check.published, state.published))
      throw new Error(`Die Sicherung ${file} ist unvollständig. Es wurde nichts gespeichert.`);
    return file;
  };
  // The data source is chosen when db.ts is loaded, so it is imported after the checks above.
  const db = await import("../../src/lib/db");
  const { siteUrl } = await db.getSettings();
  await runSearchTexts(
    { getState: db.getState, saveSnapshots: db.saveSnapshots },
    {
      apply,
      base: (siteUrl || "http://localhost:3000").replace(/\/$/, ""),
      source,
      log: line => console.log(line),
      backup,
    },
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch(error => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
