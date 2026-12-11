/**
 * Switches the Presentation Studio on for co:mondi: `modules.presentationStudio.enabled: true` in the draft (which the
 * module reads) and in the published version, so both stay alike and the CMS shows no unpublished change for it.
 * Every other part of both snapshots stays as it is; pending draft changes are not published.
 *
 * The public website does not change: the switch never reaches public pages (projectPublicSiteConfig removes it), which
 * the run checks for every public route before anything is saved. Running it again changes nothing. The store
 * functions are passed in, so the same run works against the local .data store, the database and tests.
 */
import { isDeepStrictEqual } from "node:util";
import type { CmsState, WebsiteContent } from "../../src/lib/types";
import { publicPages } from "../../src/lib/blog";
import { projectPublicContent } from "../../src/lib/public-projection";
import { websiteSchema } from "../../src/lib/validation";

export const PRESENTATION_STUDIO_LABEL = "Präsentations-Studio aktiviert";

export interface PresentationStudioStore {
  getState(): Promise<CmsState>;
  saveSnapshots(draft: WebsiteContent, published: WebsiteContent, revision: number, label: string): Promise<CmsState>;
}
export interface PresentationStudioOptions {
  apply?: boolean;
  /** Revision seen in the dry run; the run stops when the stored state has moved on since. */
  revision?: number;
  source?: string;
  log?: (line: string) => void;
  /** Writes the complete backup before anything is saved; returns where it was written. */
  backup?: (state: CmsState) => Promise<string>;
}

/** The snapshot with the module switched on; `changed` is false when it already was. */
export function enablePresentationStudio(content: WebsiteContent): { content: WebsiteContent; changed: boolean } {
  if (content.config.modules?.presentationStudio?.enabled === true) return { content, changed: false };
  const next = structuredClone(content);
  next.config.modules = { ...next.config.modules, presentationStudio: { enabled: true } };
  websiteSchema.parse(next);
  return { content: next, changed: true };
}

/** What visitors get: the public projection of the shared index and of every public route. */
export function publicOutput(content: WebsiteContent): string {
  return JSON.stringify([
    projectPublicContent(content),
    ...publicPages(content).map(({ slug }) => projectPublicContent(content, slug)),
  ]);
}

export function presentationStudioReport({
  state,
  draft,
  published,
  source,
  apply,
}: {
  state: CmsState;
  draft: boolean;
  published: boolean;
  source: string;
  apply: boolean;
}): string {
  return [
    `co:mondi · Präsentations-Studio ${apply ? "(wird gespeichert)" : "(Trockenlauf, es wird nichts gespeichert)"}`,
    `Quelle: ${source}`,
    `Stand: Revision ${state.revision}${state.updatedAt ? `, gespeichert ${state.updatedAt}` : ""}${state.publishedAt ? `, veröffentlicht ${state.publishedAt}` : ""}`,
    `Entwurf und veröffentlichte Fassung ${isDeepStrictEqual(state.draft, state.published) ? "sind gleich" : "unterscheiden sich (offene Entwurfsänderungen bleiben unveröffentlicht)"}.`,
    `Entwurf: ${draft ? "modules.presentationStudio.enabled wird true" : "bereits eingeschaltet"}`,
    `Veröffentlichte Fassung: ${published ? "modules.presentationStudio.enabled wird true" : "bereits eingeschaltet"}`,
    "Öffentliche Seiten: unverändert (der Schalter erreicht keine öffentliche Seite)",
  ].join("\n");
}

export async function runPresentationStudioActivation(
  store: PresentationStudioStore,
  options: PresentationStudioOptions = {},
) {
  const { apply = false, revision, source = "unbekannt", log = () => {}, backup } = options;
  const state = await store.getState();
  if (revision !== undefined && revision !== state.revision)
    throw new Error(
      `Abbruch: Gespeichert ist Revision ${state.revision}, erwartet war ${revision}. Bitte den Trockenlauf wiederholen.`,
    );
  const draft = enablePresentationStudio(state.draft),
    published = enablePresentationStudio(state.published);
  log(presentationStudioReport({ state, draft: draft.changed, published: published.changed, source, apply }));
  for (const [name, before, after] of [
    ["Entwurf", state.draft, draft.content],
    ["Veröffentlichte Fassung", state.published, published.content],
  ] as const) {
    if (publicOutput(before) !== publicOutput(after))
      throw new Error(`Abbruch: ${name}: die öffentliche Ausgabe würde sich ändern.`);
  }
  const pending = draft.changed || published.changed;
  if (!apply) {
    log(
      pending
        ? `\nZum Speichern erneut mit --apply --backup <Ordner> --revision ${state.revision} starten.`
        : "\nNichts zu tun.",
    );
    return { state, draft, published, saved: false };
  }
  if (!pending) {
    log("\nNichts zu tun: Das Präsentations-Studio ist bereits eingeschaltet.");
    return { state, draft, published, saved: false };
  }
  if (!backup) throw new Error("Ohne Sicherung wird nichts gespeichert: --backup <Ordner> angeben.");
  const file = await backup(state);
  log(`\nSicherung geschrieben: ${file}`);
  const after = await store.saveSnapshots(draft.content, published.content, state.revision, PRESENTATION_STUDIO_LABEL);
  log(
    `Gespeichert: Revision ${after.revision} („${PRESENTATION_STUDIO_LABEL}“ im Versionsverlauf). „Präsentationen“ steht jetzt im CMS unter „Tagesgeschäft“; die öffentlichen Seiten bleiben gleich.`,
  );
  return { state, draft, published, saved: true, after };
}
