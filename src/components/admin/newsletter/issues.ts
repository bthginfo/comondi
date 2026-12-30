import {
  defaultDesign,
  newsletterLink,
  type Block,
  type Brand,
  type CampaignDraft,
  type CampaignView,
  type Design,
  type SubscriberView,
  type Workspace,
} from "@/lib/newsletter/model";
import { contrastRatio, paletteFor } from "@/lib/theme";
import type { SiteConfig, WebsiteContent } from "@/lib/types";

/** What the workspace knows about an issue without asking the server. */

export type BlockKind = Block["type"];
export const blockNames: Record<BlockKind, string> = { text: "Text", image: "Bild", button: "Knopf", rule: "Linie" };
export const MOST_BLOCKS = 24;

const hex = (value?: string) => (/^#[\da-f]{6}$/i.test(value ?? "") ? value!.toLowerCase() : undefined);

/** The colours a new issue begins with: those of the website, as far as they can be read on the paper of a letter. */
export function siteDesign(config?: SiteConfig): Design {
  if (!config) return { ...defaultDesign };
  const palette = paletteFor(config, config.designVariant ?? 1);
  const readable = (value: string, least: number) => {
    const colour = hex(value);
    return colour && contrastRatio(colour, defaultDesign.paper) >= least ? colour : undefined;
  };
  const around = hex(palette.background);
  return {
    ...defaultDesign,
    accent: readable(palette.primary, 3) ?? readable(palette.accent, 3) ?? defaultDesign.accent,
    ink: readable(palette.text, 7) ?? defaultDesign.ink,
    // Something light around the paper, but not the white of the paper itself.
    background:
      around && around !== defaultDesign.paper && contrastRatio(around, "#000000") > 14
        ? around
        : defaultDesign.background,
  };
}

export function newBlock(type: BlockKind, label = ""): Block {
  const id = crypto.randomUUID();
  if (type === "text") return { id, type, heading: "", body: "" };
  if (type === "image") return { id, type, src: "", alt: "" };
  if (type === "button") return { id, type, label, href: "" };
  return { id, type };
}
export const newIssue = (design: Design): CampaignDraft => ({
  id: crypto.randomUUID(),
  revision: 0,
  subject: "",
  preview: "",
  design,
  blocks: [newBlock("text")],
  groupIds: [],
  tagLinks: true,
});
/** The part of a stored issue that is written here. */
export function draftOf(issue: CampaignView): CampaignDraft {
  const { id, revision, subject, preview, design, blocks, groupIds, tagLinks } = issue;
  return structuredClone({ id, revision, subject, preview, design, blocks, groupIds, tagLinks });
}
/** The same words, pictures and colours for somebody else to continue: a new issue with new blocks. */
export function copyOf(issue: CampaignDraft, groups: readonly string[]): CampaignDraft {
  return {
    ...structuredClone(issue),
    id: crypto.randomUUID(),
    revision: 0,
    blocks: issue.blocks.map(block => ({ ...block, id: crypto.randomUUID() })),
    groupIds: issue.groupIds.filter(id => groups.includes(id)),
  };
}

/** Two drafts with the same signature say the same; the version of the server is left out. */
export function signature({ subject, preview, design, blocks, groupIds, tagLinks }: CampaignDraft) {
  const { accent, background, paper, ink, font, radius } = design;
  return JSON.stringify([
    subject.trim(),
    preview,
    [accent, background, paper, ink, font, radius],
    blocks.map(block =>
      block.type === "text"
        ? [block.id, block.heading, block.body]
        : block.type === "image"
          ? [block.id, block.src.trim(), block.alt]
          : block.type === "button"
            ? [block.id, block.label, block.href.trim()]
            : [block.id],
    ),
    [...groupIds].sort(),
    tagLinks,
  ]);
}
/** Nothing was written or chosen yet, so nothing is lost when it goes. */
export const untouched = ({ revision, subject, preview, blocks }: CampaignDraft) =>
  !revision &&
  !subject.trim() &&
  !preview.trim() &&
  blocks.every(block => block.type === "text" && !block.heading.trim() && !block.body.trim());

/** Everybody a choice of groups reaches: confirmed, and in one of the groups if there are any. */
export const readersOf = (people: readonly SubscriberView[], groupIds: readonly string[]) =>
  people.filter(
    person => person.status === "confirmed" && (!groupIds.length || person.groupIds.some(id => groupIds.includes(id))),
  );

/** What the server answers to a command. `wakePending`: the issue is released, but the sending could not be started. */
export type Answer = Workspace & { wakePending?: boolean };
/** How many mails of the released issues have gone out. */
export const goneOut = (issues: readonly CampaignView[]) =>
  issues.reduce((sum, issue) => sum + (issue.status === "queued" ? issue.counts.sent : 0), 0);
/**
 * Released, and for a while no mail of any of them was tried nor is one due: the run broke off, or it never started.
 * Usually the first mail leaves within moments and the others follow. `woken` is when the sending was last started here.
 */
export function standsStill(issues: readonly CampaignView[], woken = 0, now = Date.now()) {
  const released = issues.filter(issue => issue.status === "queued");
  const last = ({ queuedAt, updatedAt, movedAt, dueAt }: CampaignView) =>
    Math.max(woken, ...[queuedAt ?? updatedAt, movedAt, dueAt].map(time => (time ? Date.parse(time) : 0)));
  return released.length > 0 && released.every(issue => now - last(issue) > 10 * 60_000);
}

/** The first words of an issue, which a mailbox shows behind the subject when there is no text of its own for that. */
export const firstWords = ({ preview, blocks }: CampaignDraft, brand: Brand) =>
  (
    preview.trim() ||
    [brand.name, ...blocks.flatMap(block => (block.type === "text" ? [block.heading, block.body] : []))].join(" ")
  )
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 175);

/** Whether a block has a part in the finished message; the mail leaves out what is not complete. */
export function appears(block: Block, origin: string) {
  if (block.type === "text") return Boolean(block.heading.trim() || block.body.trim());
  if (block.type === "image") return Boolean(newsletterLink(block.src, origin, true) && block.alt.trim());
  if (block.type === "button") return Boolean(newsletterLink(block.href, origin) && block.label.trim());
  return true;
}

/** Where something is missing: the subject, the text in the mailbox or one of the blocks. */
export type Spot = "subject" | "preview" | (string & {});
export interface Gap {
  spot: Spot;
  text: string;
  /** Without it the server does not send the issue. */
  needed: boolean;
}
export function gapsOf(draft: CampaignDraft, origin: string): Gap[] {
  const gaps: Gap[] = [];
  const add = (spot: Spot, text: string, needed = true) => gaps.push({ spot, text, needed });
  if (!draft.subject.trim()) add("subject", "Der Betreff fehlt.");
  if (!draft.preview.trim())
    add("preview", "Der Vorschautext ist leer. Im Postfach stehen dann die ersten Worte der Ausgabe.", false);
  if (!draft.blocks.some(block => block.type === "text" && appears(block, origin)))
    add(draft.blocks.find(block => block.type === "text")?.id ?? "subject", "Es steht noch kein Text darin.");
  for (const block of draft.blocks) {
    if (block.type === "image") {
      if (!block.src) add(block.id, "Ein Bild ist noch nicht ausgewählt.");
      else if (!newsletterLink(block.src, origin, true)) add(block.id, "Ein Bild liegt nicht in Ihren Medien.");
      else if (!block.alt.trim()) add(block.id, "Einem Bild fehlt die Beschreibung.");
    }
    if (block.type === "button") {
      if (!block.label.trim()) add(block.id, "Ein Knopf hat keine Beschriftung.");
      else if (!newsletterLink(block.href, origin)) add(block.id, "Ein Knopf führt noch nirgendwohin.");
    }
  }
  return gaps;
}

/** What is missing before anything can be sent, seen from the details of the sender. */
export const missingBrand = (brand: Brand) =>
  (
    [
      ["Name der Website", brand.name],
      ["Firmenname", brand.legalName],
      ["Anschrift", brand.address],
      ["E-Mail-Adresse", brand.email],
    ] as const
  )
    .filter(([, value]) => !value)
    .map(([name]) => name);

/** The page where visitors can sign up. */
export const signupPage = (content: WebsiteContent) =>
  content.pages.find(page =>
    page.sections.some(section => section.type === "newsletter-signup" && section.visible !== false),
  );
/** What the newsletter still needs, in the order of its page: the heading counts exactly what is open there. */
export function openPoints(
  { brand, mailReady, settings }: Pick<Workspace, "brand" | "mailReady" | "settings">,
  site?: { content: WebsiteContent; published?: WebsiteContent } | null,
) {
  const points = {
    sender: missingBrand(brand).length > 0,
    mail: !mailReady,
    provider: !settings.provider,
    switch: !settings.enabled,
    // What is only in the draft helps no visitor.
    signup: Boolean(site) && !signupPage(site!.published ?? site!.content),
  };
  return (Object.keys(points) as (keyof typeof points)[]).filter(point => points[point]);
}
