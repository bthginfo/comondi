import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { AppError, deleteRecord, getDraftConfig, getRecord, listRecords, mutateRecord, recordsByKeyRange, setRecord, updateExistingRecord } from "../db";
import { digest } from "../security";
import { noteActivity } from "../team/activity";
import type { AdminRole } from "../auth-session";
import type { StaffAccount } from "../team/model";
import { presentationStudioEnabledIn } from "./enabled";
import { readAsset, removeAssets, storeAsset, toDataUrl } from "./assets";
import { deckFacts, mergeScripts, normalizeScript, slideLabel } from "./merge";
import { validateDeck } from "./validate";
import { pinnedConfigOf, currentLogo } from "./studio";
import {
  AUTO_VERSION_MS, MAX_ASSETS, MAX_COMMENTS, MAX_LINKS, MAX_PRESENTATION_ASSET_BYTES, MAX_SLIDES, MAX_THUMBNAIL_BYTES, MAX_VERSIONS, MERGE_BASES, PRESENCE_TTL_MS,
  atLeast, titleSchema, type AssetRef, type ConflictChoice, type MergeConflict, type Person, type PresenceEntry, type PresentationAccess, type PresentationComment,
  type PresentationRecord, type PresentationRole, type PresentationSummary, type PresentationVersion, type PresentationView, type ShareLink, type StoredShareLink,
  type VersionKind, type VersionSummary,
} from "./model";

// Storage of the Presentation Studio: one record per presentation in ws_records (collection "presentations"), merge
// bases per revision ("presentation-revs"), versions ("presentation-versions"), presence and comments per presentation,
// private files by content (assets.ts). No schema change, no migration. Every function checks that the module is on
// and what the person may do with this presentation; the routes check session or share link, origin and size.

const COLLECTION = "presentations";
const REVS = "presentation-revs";
const VERSIONS = "presentation-versions";
const PRESENCE = "presentation-presence";
const COMMENTS = "presentation-comments";
const idPattern = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const secretPattern = /^[A-Za-z0-9_-]{43}$/;
const now = () => new Date().toISOString();
const revKey = (id: string, revision: number) => `${id}:${String(revision).padStart(9, "0")}`;
const assetRefs = (script: string) => new Set([...script.matchAll(/asset:([A-Za-z0-9_-]{1,40})/g)].map(match => match[1]));

export type Actor =
  | { kind: "admin"; person: Person; siteRole: AdminRole }
  | { kind: "guest"; person: Person; linkId: string; role: "view" | "edit" };

type Stats = { comments?: number; mentions?: Record<string, number>; knownAssets?: string[] };
type Stored = PresentationRecord & Stats;

function missing(): never {
  throw new AppError("Diese Präsentation ist nicht mehr vorhanden oder nicht freigegeben.", 404);
}

export async function requirePresentationStudio() {
  const config = await getDraftConfig();
  if (!presentationStudioEnabledIn(config)) throw new AppError("Das Präsentations-Studio ist für diese Website nicht aktiviert.", 404);
  return config;
}

/** What this person may do with this presentation (null: nothing, the presentation does not exist for them). */
export function roleOf(record: Pick<PresentationRecord, "access" | "links">, actor: Actor): PresentationRole | null {
  if (actor.kind === "guest") return record.links.some(link => link.id === actor.linkId && !link.revokedAt && Date.parse(link.expiresAt) > Date.now()) ? actor.role : null;
  if (actor.siteRole === "owner") return "owner";
  if (actor.siteRole !== "editor") return null;
  const member = record.access.members[actor.person.id];
  return member ?? (record.access.restricted ? null : "edit");
}

async function load(id: string): Promise<Stored> {
  if (!idPattern.test(id)) missing();
  return (await getRecord<Stored>(COLLECTION, id)) ?? missing();
}

async function loadFor(id: string, actor: Actor, wanted: PresentationRole) {
  const record = await load(id);
  const role = roleOf(record, actor);
  if (!role) missing();
  if (!atLeast(role, wanted)) throw new AppError(wanted === "owner" ? "Das darf nur, wer diese Präsentation verwaltet." : "Mit Ihrem Zugang können Sie diese Präsentation nur ansehen.", 403);
  return { record, role };
}

function summary(record: Stored, role: PresentationRole, person: string): PresentationSummary {
  return {
    id: record.id, title: record.title, revision: record.revision, slides: record.slides, lang: record.lang, createdAt: record.createdAt, updatedAt: record.updatedAt,
    createdBy: record.createdBy, updatedBy: record.updatedBy, archivedAt: record.archivedAt ?? null, thumbnail: record.thumbnail, role,
    brand: record.brand.mode, restricted: record.access.restricted, comments: record.comments ?? 0, mentions: record.mentions?.[person] ?? 0,
    links: record.links.filter(link => !link.revokedAt && Date.parse(link.expiresAt) > Date.now()).length,
  };
}

function view(record: Stored, role: PresentationRole, person: string): PresentationView {
  return { ...summary(record, role, person), script: record.script, assets: record.assets, access: record.access, ...(record.brand.mode === "pinned" ? { pinnedAt: record.brand.at } : {}) };
}

export async function listPresentations(actor: Actor): Promise<PresentationSummary[]> {
  const records = await listRecords<Stored>(COLLECTION);
  return records.flatMap(record => { const role = roleOf(record, actor); return role ? [summary(record, role, actor.person.id)] : []; })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 1000);
}

export async function getPresentation(id: string, actor: Actor): Promise<PresentationView> {
  const { record, role } = await loadFor(id, actor, "view");
  return view(record, role, actor.person.id);
}

/** The stored record for the studio route (role already checked by the caller through getPresentation). */
export async function presentationRecord(id: string) {
  return load(id);
}

// ---- Start decks ---------------------------------------------------------------------------------------------------

/** A short start in the website's name: title, agenda, three content slides with different layouts, closing. */
export function startDeck(title: string, lang: "de" | "en", brand: { name: string; domain?: string }): string {
  const de = lang === "de";
  const t = (german: string, english: string) => (de ? german : english);
  return `---
title: ${title}
lang: ${lang}
---
layout: title
eyebrow: ${brand.name}
title: ${title}
subtitle: ${t("Worum es heute geht – in einem Satz.", "What today is about – in one sentence.")}
notes: ${t("Begrüßung und Ziel des Termins.", "Welcome and the goal of the meeting.")}

---
layout: agenda
title: ${t("Ablauf", "Agenda")}
items:
  - ${t("Ausgangslage", "Starting point")}
  - ${t("Unser Vorschlag", "Our proposal")}
  - ${t("Nächste Schritte", "Next steps")}
notes: ${t("Kurz den roten Faden zeigen.", "Show the thread in a few words.")}

---
layout: statement
eyebrow: ${t("Ausgangslage", "Starting point")}
title: ${t("Die wichtigste Erkenntnis als ganzer Satz.", "The key insight as a full sentence.")}
notes: ${t("Eine Aussage, die hängen bleibt.", "One statement people remember.")}

---
layout: cards
eyebrow: ${t("Unser Vorschlag", "Our proposal")}
title: ${t("Drei Bausteine, die zusammen wirken.", "Three parts that work together.")}
items:
  - title: ${t("Erster Baustein", "First part")}
    text: ${t("Was er bringt, in einem Satz.", "What it brings, in one sentence.")}
    icon: bolt
  - title: ${t("Zweiter Baustein", "Second part")}
    text: ${t("Was er bringt, in einem Satz.", "What it brings, in one sentence.")}
    icon: layers
  - title: ${t("Dritter Baustein", "Third part")}
    text: ${t("Was er bringt, in einem Satz.", "What it brings, in one sentence.")}
    icon: check
notes: ${t("Je Baustein ein Beispiel nennen.", "Give one example per part.")}

---
layout: process
eyebrow: ${t("Nächste Schritte", "Next steps")}
title: ${t("So geht es weiter.", "How we continue.")}
items:
  - title: ${t("Abstimmen", "Agree")}
    text: ${t("Ziele und Rahmen festlegen.", "Set goals and scope.")}
  - title: ${t("Umsetzen", "Deliver")}
    text: ${t("In kurzen Schritten mit Rückmeldung.", "In short steps with feedback.")}
  - title: ${t("Prüfen", "Review")}
    text: ${t("Ergebnisse gemeinsam ansehen.", "Look at the results together.")}
notes: ${t("Termine und Verantwortliche nennen.", "Name dates and owners.")}

---
layout: closing
title: ${t("Danke.", "Thank you.")}
subtitle: ${brand.domain || brand.name}
notes: ${t("Fragen aufnehmen, nächsten Termin vereinbaren.", "Take questions, agree on the next meeting.")}
`;
}

export const blankDeck = (title: string, lang: "de" | "en") => `---\ntitle: ${title}\nlang: ${lang}\n---\nlayout: title\ntitle: ${title}\n`;

// ---- Create, save, rename, archive, delete ---------------------------------------------------------------------------

function facts(script: string) {
  const deck = deckFacts(script);
  if (!deck.slides) throw new AppError("Die Präsentation enthält keine Folie.", 422);
  if (deck.slides > MAX_SLIDES) throw new AppError(`Eine Präsentation hat höchstens ${MAX_SLIDES} Folien.`, 422);
  return deck;
}

async function writeBase(id: string, revision: number, script: string, assets: Record<string, AssetRef>) {
  await setRecord(REVS, revKey(id, revision), { id, revision, script, assets, at: now() });
  if (revision > MERGE_BASES) await deleteRecord(REVS, revKey(id, revision - MERGE_BASES)).catch(() => {});
}

async function writeVersion(record: Pick<Stored, "id" | "revision" | "title" | "script" | "assets" | "slides">, kind: VersionKind, label: string, by: Person) {
  const at = now();
  const version: PresentationVersion = { id: `${at}-${randomBytes(3).toString("hex")}`, presentationId: record.id, revision: record.revision, title: record.title, script: record.script, assets: record.assets, label: label.slice(0, 80), kind, at, by, slides: record.slides };
  await setRecord(VERSIONS, `${record.id}:${version.id}`, version);
  const all = await versionRecords(record.id);
  if (all.length > MAX_VERSIONS) {
    // Automatic versions go first; named ones stay as long as possible.
    const surplus = all.length - MAX_VERSIONS;
    const order = [...all.filter(entry => entry.kind === "auto"), ...all.filter(entry => entry.kind !== "auto")];
    for (const entry of order.slice(0, surplus)) await deleteRecord(VERSIONS, `${record.id}:${entry.id}`);
  }
  return version;
}

async function versionRecords(id: string): Promise<PresentationVersion[]> {
  return (await recordsByKeyRange<PresentationVersion>(VERSIONS, `${id}:`, `${id}:￿`)).sort((a, b) => a.at.localeCompare(b.at));
}

type CreateInput = { title: string; source: "blank" | "start" | "script" | "pptx" | "ai" | "agent" | "duplicate"; script?: string; lang?: "de" | "en"; assets?: Record<string, AssetRef> };

/** The record of a new presentation (not stored yet). */
export async function buildPresentation(input: CreateInput, actor: Actor & { kind: "admin" }, id: string = randomUUID()): Promise<Stored> {
  const config = await requirePresentationStudio();
  const title = titleSchema.parse(input.title);
  const lang = input.lang ?? (config.defaultWebsiteLanguage === "en" ? "en" : "de");
  let script: string;
  if (input.source === "start") script = startDeck(title, lang, { name: config.name || "Website" });
  else if (input.source === "script" || input.source === "ai" || input.source === "agent" || input.source === "duplicate") {
    const checked = validateDeck(input.script ?? "", { tidy: input.source !== "duplicate" });
    if (!checked.ok) throw new AppError(checked.issues.filter(issue => issue.severity === "error").map(issue => issue.message).join(" "), 422);
    script = checked.title ? checked.script : rewriteTitle(checked.script, title);
  } else script = blankDeck(title, lang);
  const normalized = normalizeScript(script).script;
  const deck = facts(normalized);
  const at = now();
  return {
    id, title, script: normalized, assets: input.assets ?? {}, revision: 1, slides: deck.slides, lang: deck.lang || lang,
    createdAt: at, updatedAt: at, createdBy: actor.person, updatedBy: actor.person, archivedAt: null, brand: { mode: "live" },
    access: { restricted: false, members: actor.siteRole === "owner" ? {} : { [actor.person.id]: "owner" } }, links: [], source: input.source,
    lastVersion: { at, by: actor.person.id }, knownAssets: Object.values(input.assets ?? {}).map(ref => ref.hash),
  };
}

/** Merge base, first version and activity entry of a stored presentation. */
export async function finishPresentation(record: Stored, label: string, actor: Actor & { kind: "admin" }, kind: VersionKind = "created") {
  await writeBase(record.id, record.revision, record.script, record.assets);
  await writeVersion(record, kind, label, actor.person);
  if (kind === "created") await noteActivity({ name: actor.person.name }, "presentation.created", record.id);
}

export async function createPresentation(input: CreateInput, actor: Actor & { kind: "admin" }) {
  const record = await buildPresentation(input, actor);
  await setRecord(COLLECTION, record.id, record);
  await finishPresentation(record, input.source === "duplicate" ? "Kopie angelegt" : "Angelegt", actor);
  return view(record, "owner", actor.person.id);
}

/** Merge base of a revision written by another path (MCP). */
export const presentationBase = (record: Pick<Stored, "id" | "revision" | "script" | "assets">) => writeBase(record.id, record.revision, record.script, record.assets);

/** For tools that write in one guarded step (MCP): the stored record, or null. */
export const storedPresentation = (id: string) => idPattern.test(id) ? getRecord<Stored>(COLLECTION, id) : Promise.resolve(null);

/** The next state of a presentation after an agent's change (not stored yet); the previous state becomes a version. */
export async function nextAgentState(record: Stored, script: string, actor: Actor & { kind: "admin" }): Promise<Stored> {
  const deck = facts(script);
  const used = assetRefs(script);
  const at = now();
  const title = deckFacts(script).title;
  await writeVersion(record, "agent", "Vor der Änderung durch einen KI-Agenten", actor.person);
  return { ...record, script, slides: deck.slides, lang: deck.lang || record.lang, title: title && titleSchema.safeParse(title).success ? title.trim() : record.title,
    assets: Object.fromEntries(Object.entries(record.assets).filter(([name]) => used.has(name))), revision: record.revision + 1, updatedAt: at, updatedBy: actor.person, lastVersion: { at, by: actor.person.id } };
}

export type SaveResult =
  | { ok: true; revision: number; merged?: string; by?: string; updatedAt: string }
  | { ok: false; conflict: true; reason: "slides" | "base"; conflicts: (MergeConflict & { mineLabel: string; theirsLabel: string })[]; revision: number; by: string };

/**
 * Saves the browser's version. Based on the stored revision it is written as it is; based on an older one it is merged
 * slide by slide with what others saved meanwhile. Same slide changed on both sides: a conflict the person decides
 * (`resolve.choices`), nothing is overwritten silently. `force` writes the browser's version over the stored one.
 */
export async function savePresentation(input: { id: string; base: number; script: string; assets: string[]; resolve?: { expect: number; choices: Record<string, ConflictChoice> }; force?: boolean }, actor: Actor): Promise<SaveResult> {
  await requirePresentationStudio();
  const mine = normalizeScript(input.script).script;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const { record } = await loadFor(input.id, actor, "edit");
    let script = mine;
    if (!input.force && input.base !== record.revision) {
      const base = input.base > 0 ? await getRecord<{ script: string }>(REVS, revKey(input.id, input.base)) : null;
      if (!base) return { ok: false, conflict: true, reason: "base", conflicts: [], revision: record.revision, by: record.updatedBy.name };
      const merged = mergeScripts(base.script, mine, record.script, input.resolve?.choices ?? {});
      if (merged.conflicts.length) {
        return { ok: false, conflict: true, reason: "slides", revision: record.revision, by: record.updatedBy.name,
          conflicts: merged.conflicts.map(conflict => ({ ...conflict, mineLabel: slideLabel(conflict.mine), theirsLabel: slideLabel(conflict.theirs) })) };
      }
      script = merged.script;
    }
    const deck = facts(script);
    const used = assetRefs(script);
    const assets = Object.fromEntries(Object.entries(record.assets).filter(([name]) => used.has(name)));
    const unknown = [...used].filter(name => !record.assets[name] && input.assets.includes(name));
    if (unknown.length) throw new AppError("Ein Bild dieser Präsentation fehlt noch auf dem Server. Bitte erneut speichern.", 409);
    if (script === record.script && !input.force) return { ok: true, revision: record.revision, updatedAt: record.updatedAt, ...(script !== mine ? { merged: script, by: record.updatedBy.name } : {}) };
    const at = now();
    const autoVersion = !record.lastVersion || Date.parse(at) - Date.parse(record.lastVersion.at) >= AUTO_VERSION_MS || record.lastVersion.by !== actor.person.id;
    const title = deckFacts(script).title || record.title;
    let changed = false;
    const saved = await updateExistingRecord<Stored>(COLLECTION, input.id, current => {
      if (current.revision !== record.revision) return current;
      changed = true;
      return { ...current, script, assets, slides: deck.slides, lang: deck.lang || current.lang, title: titleSchema.safeParse(title).success ? title.trim() : current.title,
        revision: current.revision + 1, updatedAt: at, updatedBy: actor.person, ...(autoVersion ? { lastVersion: { at, by: actor.person.id } } : {}) };
    });
    if (!saved) missing();
    if (!changed) continue;
    await writeBase(saved.id, saved.revision, saved.script, saved.assets);
    if (autoVersion) await writeVersion(saved, "auto", "Automatisch gesichert", actor.person);
    return { ok: true, revision: saved.revision, updatedAt: saved.updatedAt, ...(script !== mine ? { merged: script, by: record.updatedBy.name } : {}) };
  }
  throw new AppError("Die Präsentation wurde gerade gleichzeitig gespeichert. Bitte erneut versuchen.", 409);
}

/** One image or video of the presentation, stored privately before the save that uses it. */
export async function uploadPresentationAsset(input: { id: string; name: string; data: string }, actor: Actor) {
  await requirePresentationStudio();
  const { record } = await loadFor(input.id, actor, "edit");
  if (Object.keys(record.assets).length >= MAX_ASSETS && !record.assets[input.name]) throw new AppError(`Eine Präsentation enthält höchstens ${MAX_ASSETS} Bilder und Videos.`, 413);
  const ref = await storeAsset(input.data);
  const total = Object.values(record.assets).reduce((sum, item) => sum + item.size, 0) + ref.size;
  if (total > MAX_PRESENTATION_ASSET_BYTES) throw new AppError(`Bilder und Videos einer Präsentation dürfen zusammen höchstens ${MAX_PRESENTATION_ASSET_BYTES / 1048576} MB groß sein.`, 413);
  await updateExistingRecord<Stored>(COLLECTION, input.id, current => ({
    ...current, assets: { ...current.assets, [input.name]: ref }, knownAssets: [...new Set([...(current.knownAssets ?? []), ref.hash])].slice(-2000),
  }));
  return { name: input.name, ...ref };
}

/** Images and videos of a presentation (or of one of its versions) as data: URLs for the studio. */
export async function presentationAssets(id: string, names: string[], actor: Actor, version?: string) {
  const { record } = await loadFor(id, actor, "view");
  let refs = record.assets;
  if (version) refs = (await getRecord<PresentationVersion>(VERSIONS, `${id}:${version}`))?.assets ?? {};
  const result: Record<string, string> = {};
  let bytes = 0;
  for (const name of names.slice(0, 40)) {
    const ref = refs[name];
    if (!ref) continue;
    const file = await readAsset(ref.hash);
    if (!file) continue;
    bytes += file.bytes.length;
    result[name] = toDataUrl(file.type, file.bytes);
    // A response stays below the platform limit; the studio asks again for the rest.
    if (bytes > 3_000_000) break;
  }
  return result;
}

export async function updatePresentation(input: { id: string; title?: string; archived?: boolean; brand?: "live" | "pinned"; thumbnail?: { data: string; revision: number } }, actor: Actor & { kind: "admin" }) {
  await requirePresentationStudio();
  const wanted: PresentationRole = input.archived !== undefined || input.brand !== undefined ? "owner" : "edit";
  const { record } = await loadFor(input.id, actor, wanted);
  let brand = record.brand;
  if (input.brand === "pinned" && record.brand.mode !== "pinned") {
    const config = await getDraftConfig();
    brand = { mode: "pinned", at: now(), by: actor.person.name, config: pinnedConfigOf(config), logo: await currentLogo(config) };
  } else if (input.brand === "live") brand = { mode: "live" };
  if (input.thumbnail && (input.thumbnail.data.length > MAX_THUMBNAIL_BYTES * 1.4 || !/^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(input.thumbnail.data))) throw new AppError("Das Vorschaubild ist zu groß.", 413);
  const saved = await updateExistingRecord<Stored>(COLLECTION, input.id, current => {
    const next: Stored = { ...current };
    if (input.title !== undefined) {
      next.title = titleSchema.parse(input.title);
      // The title is part of the deck's head block, so the studio shows it as well.
      next.script = rewriteTitle(current.script, next.title);
      next.revision = current.revision + 1; next.updatedAt = now(); next.updatedBy = actor.person;
    }
    if (input.archived !== undefined) next.archivedAt = input.archived ? now() : null;
    if (input.brand !== undefined) next.brand = brand;
    if (input.thumbnail && input.thumbnail.revision >= (current.thumbnailRevision ?? 0)) { next.thumbnail = input.thumbnail.data; next.thumbnailRevision = input.thumbnail.revision; }
    return next;
  });
  if (!saved) missing();
  if (input.title !== undefined) await writeBase(saved.id, saved.revision, saved.script, saved.assets);
  return view(saved, roleOf(saved, actor) ?? "view", actor.person.id);
}

/** Sets `title:` in the head block (adds the head block when there is none). */
function rewriteTitle(script: string, title: string): string {
  const clean = title.replace(/\s+/g, " ").trim();
  const head = /^---\n([\s\S]*?)\n---\n/.exec(script);
  if (!head) return `---\ntitle: ${clean}\n---\n${script}`;
  const lines = head[1].split("\n");
  const at = lines.findIndex(line => /^title\s*:/.test(line));
  if (at >= 0) {
    // A multi-line title ("title: |") keeps nothing of the old text.
    let end = at + 1;
    while (end < lines.length && /^\s+/.test(lines[end]) && /\|\s*$/.test(lines[at])) end += 1;
    lines.splice(at, end - at, `title: ${clean}`);
  } else lines.unshift(`title: ${clean}`);
  return `---\n${lines.join("\n")}\n---\n${script.slice(head[0].length)}`;
}

export async function duplicatePresentation(id: string, label: string, actor: Actor & { kind: "admin" }) {
  const { record } = await loadFor(id, actor, "view");
  const title = `${record.title} (${label})`.slice(0, 140);
  return createPresentation({ title, source: "duplicate", script: rewriteTitle(record.script, title), lang: record.lang === "en" ? "en" : "de", assets: record.assets }, actor);
}

export async function deletePresentation(id: string, confirmTitle: string, actor: Actor & { kind: "admin" }) {
  await requirePresentationStudio();
  const { record } = await loadFor(id, actor, "owner");
  if (confirmTitle.trim() !== record.title.trim()) throw new AppError("Bitte den Titel der Präsentation zur Bestätigung genau eingeben.", 422);
  await deleteRecord(COLLECTION, id);
  for (const version of await versionRecords(id)) await deleteRecord(VERSIONS, `${id}:${version.id}`);
  for (const base of await recordsByKeyRange<{ revision: number }>(REVS, `${id}:`, `${id}:￿`)) await deleteRecord(REVS, revKey(id, base.revision));
  await deleteRecord(PRESENCE, id);
  await deleteRecord(COMMENTS, id);
  // Files only this presentation used go as well.
  const others = new Set((await listRecords<Stored>(COLLECTION)).flatMap(other => [...(other.knownAssets ?? []), ...Object.values(other.assets).map(ref => ref.hash)]));
  await removeAssets([...new Set([...(record.knownAssets ?? []), ...Object.values(record.assets).map(ref => ref.hash)])], others);
  await noteActivity({ name: actor.person.name }, "presentation.deleted", id);
}

// ---- Versions ------------------------------------------------------------------------------------------------------

export async function listVersions(id: string, actor: Actor): Promise<VersionSummary[]> {
  await loadFor(id, actor, "view");
  return (await versionRecords(id)).reverse().map(({ script: _script, assets: _assets, ...rest }) => rest);
}

export async function getVersion(id: string, versionId: string, actor: Actor) {
  await loadFor(id, actor, "view");
  if (!/^[0-9TZ:.-]{20,30}-[a-f0-9]{6}$/.test(versionId)) missing();
  return (await getRecord<PresentationVersion>(VERSIONS, `${id}:${versionId}`)) ?? missing();
}

export async function saveVersion(id: string, label: string, actor: Actor) {
  const { record } = await loadFor(id, actor, "edit");
  const version = await writeVersion(record, "manual", label.trim() || "Version", actor.person);
  await updateExistingRecord<Stored>(COLLECTION, id, current => ({ ...current, lastVersion: { at: version.at, by: actor.person.id } }));
  const { script: _script, assets: _assets, ...rest } = version;
  return rest;
}

/** Restores a version as a new revision; the replaced state is kept as a version first. */
export async function restoreVersion(id: string, versionId: string, base: number, actor: Actor) {
  const { record } = await loadFor(id, actor, "edit");
  if (record.revision !== base) throw new AppError("Die Präsentation wurde inzwischen geändert. Bitte die Versionen neu laden.", 409);
  const version = await getVersion(id, versionId, actor);
  await writeVersion(record, "restore", "Vor dem Wiederherstellen", actor.person);
  const at = now();
  const saved = await updateExistingRecord<Stored>(COLLECTION, id, current => {
    if (current.revision !== base) throw new AppError("Die Präsentation wurde inzwischen geändert. Bitte die Versionen neu laden.", 409);
    return { ...current, script: version.script, assets: version.assets, slides: version.slides, title: version.title, revision: current.revision + 1, updatedAt: at, updatedBy: actor.person, lastVersion: { at, by: actor.person.id } };
  });
  if (!saved) missing();
  await writeBase(id, saved.revision, saved.script, saved.assets);
  return { revision: saved.revision, script: saved.script, assets: Object.keys(saved.assets) };
}

// ---- Presence --------------------------------------------------------------------------------------------------------

/**
 * Presence without polling: the studio reports when someone opens it, comes back to the tab, saves, moves to another
 * slide (bundled) or leaves. The answer carries the others and the stored revision, so changes become visible at the
 * next event. Entries without an event for PRESENCE_TTL_MS count as gone.
 */
export async function reportPresence(input: { id: string; tab: string; event: "open" | "focus" | "slide" | "save" | "leave"; slide?: string; index?: number; editing?: boolean }, actor: Actor) {
  const { record } = await loadFor(input.id, actor, "view");
  const at = now();
  const limit = Date.now() - PRESENCE_TTL_MS;
  const saved = await mutateRecord<{ entries: PresenceEntry[] }>(PRESENCE, input.id, { entries: [] }, current => {
    const entries = current.entries.filter(entry => entry.tab !== input.tab && Date.parse(entry.at) > limit).slice(-40);
    if (input.event !== "leave") entries.push({ tab: input.tab, person: actor.person.id, name: actor.person.name, slide: input.slide ?? "", index: input.index ?? 0, editing: Boolean(input.editing), at, ...(actor.kind === "guest" ? { guest: true } : {}) });
    return { entries };
  });
  return {
    // One entry per person (their latest event), without this tab.
    presence: [...new Map(saved.entries.filter(entry => entry.tab !== input.tab).sort((a, b) => a.at.localeCompare(b.at)).map(({ tab: _tab, ...entry }) => [entry.person, entry])).values()],
    revision: record.revision, updatedAt: record.updatedAt, updatedBy: record.updatedBy.name,
  };
}

// ---- Comments --------------------------------------------------------------------------------------------------------

type CommentStore = { comments: PresentationComment[] };
function commentStats(comments: PresentationComment[]) {
  const open = comments.filter(comment => !comment.resolvedAt && !comment.parent);
  const mentions: Record<string, number> = {};
  for (const comment of comments) if (!comment.resolvedAt && !(comment.parent && comments.find(parent => parent.id === comment.parent)?.resolvedAt)) for (const person of comment.mentions) mentions[person] = (mentions[person] ?? 0) + 1;
  return { comments: open.length, mentions };
}
async function updateStats(id: string, comments: PresentationComment[]) {
  const stats = commentStats(comments);
  await updateExistingRecord<Stored>(COLLECTION, id, current => ({ ...current, ...stats }));
}

export async function listComments(id: string, actor: Actor) {
  await loadFor(id, actor, "view");
  return (await getRecord<CommentStore>(COMMENTS, id))?.comments ?? [];
}

export async function addComment(input: { id: string; slide: string; parent?: string; text: string; mentions?: string[] }, actor: Actor) {
  await loadFor(input.id, actor, "view");
  const people = new Set((await peopleOf()).map(person => person.id));
  const comment: PresentationComment = {
    id: randomUUID(), slide: input.slide, ...(input.parent ? { parent: input.parent } : {}), text: input.text.trim(), author: actor.person,
    mentions: [...new Set(input.mentions ?? [])].filter(person => people.has(person) && person !== actor.person.id), createdAt: now(), resolvedAt: null,
  };
  const saved = await mutateRecord<CommentStore>(COMMENTS, input.id, { comments: [] }, current => {
    if (current.comments.length >= MAX_COMMENTS) throw new AppError(`Eine Präsentation hat höchstens ${MAX_COMMENTS} Kommentare. Bitte erledigte löschen.`, 409);
    if (input.parent && !current.comments.some(entry => entry.id === input.parent && !entry.parent)) throw new AppError("Dieser Kommentar ist nicht mehr vorhanden.", 404);
    return { comments: [...current.comments, comment] };
  });
  await updateStats(input.id, saved.comments);
  return comment;
}

export async function changeComment(input: { id: string; comment: string; resolved?: boolean; remove?: boolean }, actor: Actor) {
  const { role } = await loadFor(input.id, actor, "view");
  const saved = await mutateRecord<CommentStore>(COMMENTS, input.id, { comments: [] }, current => {
    const target = current.comments.find(entry => entry.id === input.comment);
    if (!target) throw new AppError("Dieser Kommentar ist nicht mehr vorhanden.", 404);
    if (input.remove) {
      if (target.author.id !== actor.person.id && !atLeast(role, "owner")) throw new AppError("Nur eigene Kommentare lassen sich löschen.", 403);
      return { comments: current.comments.filter(entry => entry.id !== target.id && entry.parent !== target.id) };
    }
    return { comments: current.comments.map(entry => entry.id === target.id ? { ...entry, resolvedAt: input.resolved ? now() : null, ...(input.resolved ? { resolvedBy: actor.person.name } : {}) } : entry) };
  });
  await updateStats(input.id, saved.comments);
  return saved.comments;
}

// ---- People and access -------------------------------------------------------------------------------------------------

/** The CMS people who can work with presentations: the owner and the enabled editorial accounts. */
export async function peopleOf(): Promise<Person[]> {
  const owner = await getRecord<{ name?: string }>("auth", "admin");
  const staff = (await listRecords<StaffAccount>("staff-accounts")).filter(account => account.enabled && account.role === "editor");
  return [{ id: "owner", name: owner?.name || "Inhaber" }, ...staff.map(account => ({ id: `staff:${account.login}`, name: account.name }))];
}

export async function setAccess(input: { id: string; restricted: boolean; members: Record<string, PresentationRole> }, actor: Actor & { kind: "admin" }) {
  await loadFor(input.id, actor, "owner");
  const people = new Set((await peopleOf()).map(person => person.id));
  const members = Object.fromEntries(Object.entries(input.members).filter(([person]) => people.has(person) && person !== "owner"));
  // Whoever changes the access keeps managing it.
  if (actor.person.id !== "owner") members[actor.person.id] = "owner";
  const access: PresentationAccess = { restricted: input.restricted, members };
  const saved = await updateExistingRecord<Stored>(COLLECTION, input.id, current => ({ ...current, access }));
  if (!saved) missing();
  return access;
}

// ---- Share links -------------------------------------------------------------------------------------------------------

const publicLink = ({ hash: _hash, ...link }: StoredShareLink): ShareLink => link;

export async function listLinks(id: string, actor: Actor) {
  const { record } = await loadFor(id, actor, "owner");
  return record.links.map(publicLink);
}

/** Expiring link to view and present, or to edit along. Only its hash is stored; the address is shown once. */
export async function createLink(input: { id: string; role: "view" | "edit"; name: string; days: number }, actor: Actor & { kind: "admin" }) {
  await loadFor(input.id, actor, "owner");
  const secret = randomBytes(32).toString("base64url");
  const created = Date.now();
  const link: StoredShareLink = { id: randomUUID(), role: input.role, name: input.name.trim(), hash: digest(secret), createdAt: new Date(created).toISOString(), expiresAt: new Date(created + input.days * 86_400_000).toISOString(), createdBy: actor.person.name };
  await updateExistingRecord<Stored>(COLLECTION, input.id, current => {
    const active = current.links.filter(entry => !entry.revokedAt && Date.parse(entry.expiresAt) > created);
    if (active.length >= MAX_LINKS) throw new AppError(`Es sind ${MAX_LINKS} Links aktiv. Bitte zuerst einen widerrufen.`, 409);
    return { ...current, links: [link, ...active, ...current.links.filter(entry => !active.includes(entry)).slice(0, 20)] };
  });
  return { link: publicLink(link), path: `/praesentation/zugang#${input.id}.${secret}` };
}

export async function revokeLink(id: string, linkId: string, actor: Actor & { kind: "admin" }) {
  await loadFor(id, actor, "owner");
  const saved = await updateExistingRecord<Stored>(COLLECTION, id, current => {
    if (!current.links.some(link => link.id === linkId)) throw new AppError("Dieser Link ist nicht mehr vorhanden.", 404);
    return { ...current, links: current.links.map(link => link.id === linkId && !link.revokedAt ? { ...link, revokedAt: now() } : link) };
  });
  if (!saved) missing();
}

/** A share link's secret → the presentation and the role, or null. */
export async function linkGrant(id: string, secret: string): Promise<{ link: StoredShareLink; seconds: number } | null> {
  if (!idPattern.test(id) || !secretPattern.test(secret)) return null;
  const record = await getRecord<Stored>(COLLECTION, id);
  if (!record) return null;
  const hash = digest(secret);
  const link = record.links.find(entry => entry.hash === hash && !entry.revokedAt && Date.parse(entry.expiresAt) > Date.now());
  return link ? { link, seconds: Math.max(1, Math.ceil((Date.parse(link.expiresAt) - Date.now()) / 1000)) } : null;
}

// ---- Exports -----------------------------------------------------------------------------------------------------------

/** The deck script as a file: plain (.txt) or as Markdown with a short note on how to bring it back (.md). */
export async function scriptExport(id: string, format: "txt" | "md", actor: Actor) {
  const { record } = await loadFor(id, actor, "view");
  const name = record.title.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "praesentation";
  if (format === "txt") return { name: `${name}.txt`, type: "text/plain; charset=utf-8", body: record.script };
  const facts = deckFacts(record.script);
  const fence = record.script.includes("```") ? "~~~" : "```";
  const body = `# ${record.title}\n\nFolienskript des Präsentations-Studios (${facts.slides} Folien, Stand ${record.updatedAt.slice(0, 10)}). Zurück ins Studio: im CMS „Präsentationen → Neu → Folienskript“ oder im Studio mit Strg+V einfügen. Bilder stehen als \`asset:name\` im Skript und sind nicht Teil dieser Datei.\n\n## Gliederung\n\n${facts.outline.map((slide, index) => `${index + 1}. ${slide.title || slide.layout} (${slide.layout})`).join("\n")}\n\n## Skript\n\n${fence}text\n${record.script}${fence}\n`;
  return { name: `${name}.md`, type: "text/markdown; charset=utf-8", body };
}

/** The guest's name for presence and the version history: "Name (Link)". */
export const guestPerson = (link: StoredShareLink): Person => ({ id: `link:${link.id}`, name: `${link.name} (Link)` });
