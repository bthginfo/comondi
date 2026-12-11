/**
 * Makes `/comondi/og.png` the default sharing image of the website (config.seo.shareImage) and removes it as the own
 * image of pages, posts and templates that only repeat it, in the draft and in the published version. Afterwards
 * "Standard-Vorschaubild" in Settings › General changes the image of every page that uses it.
 *
 * The Open Graph and Twitter output of every public route stays byte-identical: a removal is only kept when the
 * metadata of all routes is unchanged (e.g. a post with a cover keeps its own image, because without it the cover
 * would be shown). Running it again changes nothing. The store functions are passed in, so the same run works against
 * the local .data store, the database and tests.
 */
import { isDeepStrictEqual } from "node:util";
import type { CmsState, PageContent, WebsiteContent } from "../../src/lib/types";
import { publicPages, resolvePage } from "../../src/lib/blog";
import { alternateShopPage } from "../../src/lib/commerce/route-pages";
import { pageMetadata } from "../../src/lib/metadata";
import { projectPublicContent } from "../../src/lib/public-projection";
import { websiteSchema } from "../../src/lib/validation";

export const COMONDI_SHARE_IMAGE = "/comondi/og.png";
export const SHARE_DEFAULT_LABEL = "Standard-Vorschaubild eingerichtet";

export interface ShareDefaultStore {
  getState(): Promise<CmsState>;
  saveSnapshots(draft: WebsiteContent, published: WebsiteContent, revision: number, label: string): Promise<CmsState>;
}
export interface SnapshotMigration {
  content: WebsiteContent;
  /** What changes, in words. Empty when the snapshot is already migrated. */
  changes: string[];
  /** Own images equal to the default that stay, because removing them would change the output. */
  kept: string[];
  /** Routes whose head metadata would differ from before (must be empty). */
  changedRoutes: string[];
}
export interface ShareDefaultOptions {
  apply?: boolean;
  base: string;
  source?: string;
  log?: (line: string) => void;
  /** Writes the complete backup before anything is saved; returns where it was written. */
  backup?: (state: CmsState) => Promise<string>;
}

/** The head metadata of every public route, built like the website does it (published page snapshot, shared index). */
export function routeMetadata(content: WebsiteContent, base: string): Map<string, string> {
  const index = projectPublicContent(content);
  const routes = new Map<string, string>();
  for (const { slug } of publicPages(content)) {
    const snapshot = projectPublicContent(content, slug);
    const page = resolvePage(snapshot, slug);
    if (!page) continue;
    const alternate = alternateShopPage(page, index);
    routes.set(
      slug,
      JSON.stringify(pageMetadata(page, snapshot, base, alternate ? [...index.pages, page, alternate] : index.pages)),
    );
  }
  return routes;
}

function differences(before: Map<string, string>, after: Map<string, string>) {
  return [...new Set([...before.keys(), ...after.keys()])]
    .filter(slug => before.get(slug) !== after.get(slug))
    .map(slug => "/" + slug);
}

type Owner = { label: string; seo: (content: WebsiteContent) => PageContent["seo"] | undefined };

function owners(content: WebsiteContent): Owner[] {
  return [
    ...content.pages.map(page => ({
      label: `Seite „${page.title}“ (/${page.slug})`,
      seo: (snapshot: WebsiteContent) => snapshot.pages.find(entry => entry.id === page.id)?.seo,
    })),
    ...(content.posts ?? []).map(post => ({
      label: `Beitrag „${post.title}“`,
      seo: (snapshot: WebsiteContent) => snapshot.posts?.find(entry => entry.id === post.id)?.seo,
    })),
    ...Object.keys(content.templates ?? {}).map(key => ({
      label: `Vorlage ${key}`,
      seo: (snapshot: WebsiteContent) => snapshot.templates?.[key as keyof typeof snapshot.templates]?.seo,
    })),
  ];
}

/** Migrates one snapshot (draft or published). */
export function migrateSnapshot(content: WebsiteContent, base: string): SnapshotMigration {
  const before = routeMetadata(content, base);
  let next = structuredClone(content);
  const changes: string[] = [],
    kept: string[] = [];
  const standard = next.config.seo?.shareImage || COMONDI_SHARE_IMAGE;
  if (!next.config.seo?.shareImage) {
    next.config.seo = { ...next.config.seo, shareImage: standard };
    changes.push(`Standard-Vorschaubild gesetzt: ${standard}`);
  }
  // Each removal is judged on its own effect, after the default is in place.
  const reference = routeMetadata(next, base);
  for (const owner of owners(next)) {
    if (owner.seo(next)?.image !== standard) continue;
    const trial = structuredClone(next);
    delete owner.seo(trial)!.image;
    if (differences(reference, routeMetadata(trial, base)).length) {
      kept.push(owner.label);
      continue;
    }
    next = trial;
    changes.push(`${owner.label}: eigenes Bild ${standard} entfernt, nutzt das Standard-Vorschaubild`);
  }
  websiteSchema.parse(next);
  return { content: next, changes, kept, changedRoutes: differences(before, routeMetadata(next, base)) };
}

export function shareDefaultReport({
  state,
  draft,
  published,
  source,
  apply,
}: {
  state: CmsState;
  draft: SnapshotMigration;
  published: SnapshotMigration;
  source: string;
  apply: boolean;
}): string {
  const lines = [
    `co:mondi · Standard-Vorschaubild ${apply ? "(wird gespeichert)" : "(Trockenlauf, es wird nichts gespeichert)"}`,
    `Quelle: ${source}`,
    `Stand: Revision ${state.revision}${state.updatedAt ? `, gespeichert ${state.updatedAt}` : ""}${state.publishedAt ? `, veröffentlicht ${state.publishedAt}` : ""}`,
    `Entwurf und veröffentlichte Fassung ${isDeepStrictEqual(state.draft, state.published) ? "sind gleich" : "unterscheiden sich"}.`,
  ];
  for (const [name, result] of [
    ["Veröffentlichte Fassung", published],
    ["Entwurf", draft],
  ] as const) {
    if (
      result === draft &&
      draft.changes.length &&
      isDeepStrictEqual(draft.changes, published.changes) &&
      isDeepStrictEqual(draft.changedRoutes, published.changedRoutes) &&
      isDeepStrictEqual(draft.kept, published.kept)
    ) {
      lines.push("", `Entwurf: dieselben ${draft.changes.length} Änderungen wie in der veröffentlichten Fassung`);
      continue;
    }
    lines.push(
      "",
      `${name}: ${result.changes.length ? `${result.changes.length} Änderungen` : "bereits umgestellt, keine Änderungen"}`,
    );
    for (const change of result.changes) lines.push(`  · ${change}`);
    for (const label of result.kept) lines.push(`  · ${label}: eigenes Bild bleibt (ohne es änderte sich die Ausgabe)`);
    lines.push(
      `  Kopfdaten (og:/twitter:, Titel, Beschreibung) aller öffentlichen Adressen: ${result.changedRoutes.length ? `ändern sich bei ${result.changedRoutes.join(", ")}` : "byte-gleich"}`,
    );
  }
  return lines.join("\n");
}

export async function runShareDefaultMigration(store: ShareDefaultStore, options: ShareDefaultOptions) {
  const { apply = false, base, source = "unbekannt", log = () => {}, backup } = options;
  const state = await store.getState();
  const draft = migrateSnapshot(state.draft, base),
    published = migrateSnapshot(state.published, base);
  log(shareDefaultReport({ state, draft, published, source, apply }));
  const changed = [...published.changedRoutes, ...draft.changedRoutes];
  if (changed.length)
    throw new Error(
      `Abbruch: Die Kopfdaten würden sich ändern (${[...new Set(changed)].join(", ")}). Bitte die betroffenen Seiten im CMS prüfen.`,
    );
  const pending = draft.changes.length + published.changes.length > 0;
  if (!apply) {
    log(pending ? "\nZum Speichern erneut mit --apply --backup <Ordner> starten." : "\nNichts zu tun.");
    return { state, draft, published, saved: false };
  }
  if (!pending) {
    log("\nNichts zu tun: Entwurf und veröffentlichte Fassung sind bereits umgestellt.");
    return { state, draft, published, saved: false };
  }
  if (!backup) throw new Error("Ohne Sicherung wird nichts gespeichert: --backup <Ordner> angeben.");
  const file = await backup(state);
  log(`\nSicherung geschrieben: ${file}`);
  const after = await store.saveSnapshots(draft.content, published.content, state.revision, SHARE_DEFAULT_LABEL);
  log(
    `Gespeichert: Revision ${after.revision} („${SHARE_DEFAULT_LABEL}“ im Versionsverlauf). Die öffentlichen Seiten bleiben gleich; der Cache muss dafür nicht erneuert werden.`,
  );
  return { state, draft, published, saved: true, after };
}
