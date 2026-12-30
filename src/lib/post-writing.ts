import type { BlogPost, ContentItem, ImageValue, Section } from "./types";

/**
 * The text model of the writer (src/components/admin/area/post-writer.tsx). A post is stored as sections; the writer
 * shows them as one running text. Every step below takes the sections and returns new ones, together with the place
 * where the writer goes on. Fields the writer does not show (links, buttons, colours) always stay as they are.
 */

/** One text of a post: a heading, a paragraph field, a quote or the words below a picture. */
export interface TextPlace {
  section: string;
  item?: string;
  field: "heading" | "subheading" | "text" | "quote" | "attribution" | "caption";
}
export interface WritingStep {
  sections: Section[];
  focus?: { place: TextPlace; offset: number } | { section: string };
}
/** Makes a new section or entry; the caller brings the identifiers and the defaults of the section library. */
export interface WritingTools {
  id: () => string;
  section: (type: "richtext" | "quote" | "gallery") => Section;
}

export const placeKey = (place: TextPlace) => [place.section, place.item ?? "", place.field].join("/");

/** Running text. */
export const isProse = (section: Section) => section.type === "richtext";
/** A quote without a portrait or a heading of its own. */
export const isPlainQuote = (section: Section) =>
  section.type === "quote" && !section.content.image && !section.content.heading && !section.content.text;
/** Pictures without words around them. */
export const isPictures = (section: Section) =>
  section.type === "gallery" &&
  !section.content.heading &&
  !section.content.text &&
  !section.content.primaryLabel &&
  !section.content.secondaryLabel;
/** What the writer edits in place; every other section appears as a picture of itself. */
export const isWritten = (section: Section) => isProse(section) || isPlainQuote(section) || isPictures(section);

const blank = (value: string | undefined) => !value?.trim();
/** An entry of a text section that holds more than its words (a picture, a link, details). */
const isRich = (item: ContentItem) => Boolean(item.image || item.href || item.details?.length || item.icon);
const isEmptyProse = (section: Section) => {
  const { heading, subheading, text, image, items, primaryLabel, secondaryLabel } = section.content;
  return (
    isProse(section) &&
    [heading, subheading, text, primaryLabel, secondaryLabel].every(blank) &&
    !image &&
    !(items ?? []).some(item => !blank(item.title) || !blank(item.text) || isRich(item))
  );
};
const patch = (section: Section, content: Partial<Section["content"]>): Section => ({
  ...section,
  content: { ...section.content, ...content },
});
const replaceSection = (sections: Section[], id: string, next: Section[]) =>
  sections.flatMap(section => (section.id === id ? next : [section]));
const paragraphs = (...parts: (string | undefined)[]) =>
  parts
    .map(part => (part ?? "").trim())
    .filter(Boolean)
    .join("\n\n");

export function readPlace(sections: Section[], place: TextPlace): string {
  const section = sections.find(candidate => candidate.id === place.section);
  if (!section) return "";
  const { content } = section;
  if (place.field === "caption") return content.images?.[0]?.caption ?? "";
  if (!place.item) return content[place.field] ?? "";
  const item = content.items?.find(candidate => candidate.id === place.item);
  return (place.field === "heading" ? item?.title : item?.text) ?? "";
}

export function writePlace(sections: Section[], place: TextPlace, value: string): Section[] {
  if (readPlace(sections, place) === value) return sections;
  return sections.map(section => {
    if (section.id !== place.section) return section;
    if (place.field === "caption")
      return patch(section, {
        images: section.content.images?.map((image, index) =>
          index ? image : { ...image, caption: value || undefined },
        ),
      });
    if (!place.item) return patch(section, { [place.field]: value });
    return patch(section, {
      items: section.content.items?.map(item =>
        item.id === place.item ? { ...item, [place.field === "heading" ? "title" : "text"]: value } : item,
      ),
    });
  });
}

/** The whole lines a selection touches, and what stands before and after them. */
export function linesAround(text: string, start: number, end: number) {
  const from = text.lastIndexOf("\n", start - 1) + 1;
  const found = text.indexOf("\n", Math.max(from, end > start && text[end - 1] === "\n" ? end - 1 : end));
  const to = found < 0 ? text.length : found;
  return { before: text.slice(0, from).trimEnd(), lines: text.slice(from, to).trim(), after: text.slice(to).trim() };
}

/** Cuts a text section in two at one of its texts. The second part takes the following entries along. */
function cut(section: Section, place: TextPlace, before: string, after: string, tools: WritingTools) {
  const items = section.content.items ?? [];
  const at = place.item ? items.findIndex(item => item.id === place.item) : -1;
  const first: Section = patch(section, {
    ...(place.item ? {} : { text: before }),
    ...(section.content.items
      ? { items: items.slice(0, at + 1).map((item, index) => (index === at ? { ...item, text: before } : item)) }
      : {}),
  });
  const rest = items.slice(at + 1);
  const second = tools.section("richtext");
  second.name = section.name;
  second.design = { ...section.design };
  second.content = { heading: "", text: after, ...(rest.length ? { items: rest } : {}) };
  return { first, second };
}

/**
 * The lines from `start` to `end` become a heading. `large` opens a new part of the post, otherwise the heading stands
 * inside the running text. What follows the lines becomes the text of the heading.
 */
export function makeHeading(
  sections: Section[],
  place: TextPlace,
  start: number,
  end: number,
  large: boolean,
  tools: WritingTools,
): WritingStep {
  const section = sections.find(candidate => candidate.id === place.section);
  if (!section || !isProse(section) || place.field !== "text") return { sections };
  const { before, lines, after } = linesAround(readPlace(sections, place), start, end);
  const title = lines.replace(/^#{1,6}\s*/, "").replace(/\s*\n\s*/g, " ");
  const focusOn = (target: TextPlace): WritingStep["focus"] => ({ place: target, offset: title.length });
  if (large) {
    // At the top of a part without a heading the lines become its heading.
    if (!place.item && !before && blank(section.content.heading))
      return {
        sections: replaceSection(sections, section.id, [patch(section, { heading: title, text: after })]),
        focus: focusOn({ section: section.id, field: "heading" }),
      };
    const { first, second } = cut(section, place, before, after, tools);
    second.content.heading = title;
    return {
      sections: replaceSection(sections, section.id, isEmptyProse(first) ? [second] : [first, second]),
      focus: focusOn({ section: second.id, field: "heading" }),
    };
  }
  const items = section.content.items ?? [];
  const at = place.item ? items.findIndex(item => item.id === place.item) : -1;
  const added: ContentItem = { id: tools.id(), title, text: after };
  const next = [...items.slice(0, at + 1), added, ...items.slice(at + 1)].map(item =>
    item.id === place.item ? { ...item, text: before } : item,
  );
  return {
    sections: replaceSection(sections, section.id, [
      patch(section, { ...(place.item ? {} : { text: before }), items: next }),
    ]),
    focus: focusOn({ section: section.id, item: added.id, field: "heading" }),
  };
}

/** A heading becomes the first line of the text around it again. */
export function makeText(sections: Section[], place: TextPlace): WritingStep {
  const section = sections.find(candidate => candidate.id === place.section);
  if (!section || !isProse(section) || place.field !== "heading") return { sections };
  if (!place.item) {
    const { heading, text } = section.content;
    return {
      sections: replaceSection(sections, section.id, [
        patch(section, { heading: "", text: paragraphs(heading, text) }),
      ]),
      focus: { place: { section: section.id, field: "text" }, offset: 0 },
    };
  }
  const items = section.content.items ?? [];
  const at = items.findIndex(item => item.id === place.item);
  // A heading with a link or a picture keeps its place: its words alone cannot carry them.
  if (at < 0 || isRich(items[at])) return { sections };
  const target: TextPlace = at
    ? { section: section.id, item: items[at - 1].id, field: "text" }
    : { section: section.id, field: "text" };
  const before = readPlace(sections, target).trim();
  const joined = paragraphs(before, items[at].title, items[at].text);
  const rest = replaceSection(sections, section.id, [
    patch(section, { items: items.filter(item => item.id !== place.item) }),
  ]);
  return {
    sections: writePlace(rest, target, joined),
    focus: { place: target, offset: before ? Math.min(joined.length, before.length + 2) : 0 },
  };
}

/** Backspace at the very beginning of a text: to the heading above, or on to the part before. */
export function joinBackwards(sections: Section[], place: TextPlace): WritingStep {
  const index = sections.findIndex(candidate => candidate.id === place.section);
  const section = sections[index];
  if (!section || !isProse(section) || place.field !== "text") return { sections };
  const heading: TextPlace = { section: section.id, item: place.item, field: "heading" };
  if (place.item || !blank(section.content.heading))
    return { sections, focus: { place: heading, offset: readPlace(sections, heading).length } };
  const above = sections[index - 1];
  if (!above) return { sections };
  if (!isProse(above) || section.content.image || !blank(section.content.subheading))
    return isEmptyProse(section) && sections.length > 1
      ? { sections: sections.filter(candidate => candidate !== section), focus: { section: above.id } }
      : { sections, focus: { section: above.id } };
  const last = above.content.items?.at(-1);
  const target: TextPlace = { section: above.id, ...(last ? { item: last.id } : {}), field: "text" };
  const before = readPlace(sections, target).trimEnd();
  const joined = paragraphs(before, section.content.text);
  const items = section.content.items ?? [];
  const merged = writePlace(
    sections.filter(candidate => candidate !== section),
    target,
    joined,
  ).map(candidate =>
    candidate.id === above.id && items.length
      ? patch(candidate, { items: [...(candidate.content.items ?? []), ...items] })
      : candidate,
  );
  return {
    sections: merged,
    focus: { place: target, offset: before ? Math.min(joined.length, before.length + 2) : 0 },
  };
}

/** Puts a block into the running text. The words from `start` to `end` give way to it. */
export function insertBlock(
  sections: Section[],
  place: TextPlace,
  start: number,
  end: number,
  block: Section,
  tools: WritingTools,
): WritingStep {
  const section = sections.find(candidate => candidate.id === place.section);
  if (!section || !isProse(section) || place.field !== "text") return insertAfter(sections, place.section, block);
  const text = readPlace(sections, place);
  const { first, second } = cut(section, place, text.slice(0, start).trimEnd(), text.slice(end).trim(), tools);
  return {
    sections: replaceSection(sections, section.id, [
      ...(isEmptyProse(first) ? [] : [first]),
      block,
      ...(isEmptyProse(second) ? [] : [second]),
    ]),
    focus: { section: block.id },
  };
}

/** The chosen words become a quote of their own. */
export function makeQuote(
  sections: Section[],
  place: TextPlace,
  start: number,
  end: number,
  tools: WritingTools,
): WritingStep {
  const chosen = readPlace(sections, place).slice(start, end).trim();
  const quote = tools.section("quote");
  quote.content = {
    ...quote.content,
    heading: "",
    quote: chosen.replace(/^[„“"»«‚‘']+|[“”"«»‘’']+$/gu, "").trim(),
    attribution: "",
  };
  const step = insertBlock(sections, place, start, end, quote, tools);
  return {
    ...step,
    focus: { place: { section: quote.id, field: chosen ? "attribution" : "quote" }, offset: 0 },
  };
}

/** `null` puts the block before everything else. */
export function insertAfter(sections: Section[], id: string | null, block: Section): WritingStep {
  const index = id === null ? -1 : sections.findIndex(section => section.id === id);
  const next = [...sections];
  if (id !== null && index < 0) next.push(block);
  else next.splice(index + 1, 0, block);
  return { sections: next, focus: { section: block.id } };
}

/** A place to go on writing below a section: the text that follows, or a new one. */
export function writeAfter(sections: Section[], id: string | null, tools: WritingTools): WritingStep {
  const index = id === null ? -1 : sections.findIndex(section => section.id === id);
  const next = sections[index + 1];
  if (next && isProse(next) && blank(next.content.heading))
    return { sections, focus: { place: { section: next.id, field: "text" }, offset: 0 } };
  const text = tools.section("richtext");
  text.content = { heading: "", text: "" };
  return { ...insertAfter(sections, id, text), focus: { place: { section: text.id, field: "text" }, offset: 0 } };
}

export const pictureBlock = (images: ImageValue[], tools: WritingTools): Section => {
  const block = tools.section("gallery");
  return { ...block, content: { heading: "", images } };
};

/** Parts of a pasted document: headings keep their rank, everything else is text. */
export interface PastedPart {
  heading?: string;
  large?: boolean;
  text: string;
}
/** Puts several parts into the text at once, so headings of a pasted document stay headings. */
export function insertParts(
  sections: Section[],
  place: TextPlace,
  start: number,
  end: number,
  parts: readonly PastedPart[],
  tools: WritingTools,
): WritingStep {
  const section = sections.find(candidate => candidate.id === place.section);
  if (!section || !isProse(section) || place.field !== "text" || !parts.length) return { sections };
  const text = readPlace(sections, place);
  const head = parts[0].heading ? undefined : parts[0];
  const rest = head ? parts.slice(1) : parts;
  const before = paragraphs(text.slice(0, start), head?.text);
  const after = text.slice(end).trim();
  const { first, second } = cut(section, place, before, "", tools);
  const chain = [first];
  let last: { section: Section; item?: string } = { section: first, item: place.item };
  for (const part of rest) {
    if (part.large) {
      const chapter = tools.section("richtext");
      chapter.name = section.name;
      chapter.design = { ...section.design };
      chapter.content = { heading: part.heading ?? "", text: part.text };
      chain.push(chapter);
      last = { section: chapter };
    } else {
      const item = { id: tools.id(), title: part.heading ?? "", text: part.text };
      const current = chain[chain.length - 1];
      chain[chain.length - 1] = patch(current, { items: [...(current.content.items ?? []), item] });
      last = { section: chain[chain.length - 1], item: item.id };
    }
  }
  const target: TextPlace = { section: last.section.id, ...(last.item ? { item: last.item } : {}), field: "text" };
  let next = replaceSection(sections, section.id, chain);
  const offset = readPlace(next, target).length;
  if (after) next = writePlace(next, target, paragraphs(readPlace(next, target), after));
  const items = second.content.items ?? [];
  if (items.length)
    next = next.map(candidate =>
      candidate.id === target.section
        ? patch(candidate, { items: [...(candidate.content.items ?? []), ...items] })
        : candidate,
    );
  return { sections: next.filter(candidate => !isEmptyProse(candidate)), focus: { place: target, offset } };
}

/** Empty texts a finished post does not need. One stays, so there is always a place to write. */
export function withoutEmptyText(sections: Section[]): Section[] {
  const kept = sections.filter(section => !isEmptyProse(section));
  if (kept.length === sections.length) return sections;
  return kept.length ? kept : sections.slice(0, 1);
}

/* ---------- What single keys do ---------- */

/** Which characters give way and what takes their place. */
export interface TextChange {
  from: number;
  to: number;
  insert: string;
}
const lineStart = (text: string, offset: number) => text.lastIndexOf("\n", offset - 1) + 1;
const lineEnd = (text: string, offset: number) => {
  const found = text.indexOf("\n", offset);
  return found < 0 ? text.length : found;
};
const listMark = /^(\s*)([–•*-]|\d{1,3}[.)])[ \u00a0]+/;

/** Enter begins a new paragraph. In a list it begins the next point, and an empty point ends the list. */
export function enterAt(text: string, start: number, end = start): TextChange {
  const begin = lineStart(text, start);
  const line = text.slice(begin, lineEnd(text, end));
  const mark = listMark.exec(line);
  if (mark && start >= begin + mark[0].length) {
    if (!line.slice(mark[0].length).trim())
      return { from: begin, to: lineEnd(text, end), insert: begin && text[begin - 2] !== "\n" ? "\n" : "" };
    const number = parseInt(mark[2], 10);
    const next = Number.isNaN(number) ? mark[2] : number + 1 + mark[2].slice(-1);
    return { from: start, to: end, insert: `\n${mark[1]}${next} ` };
  }
  // An empty paragraph is enough; a second one would only be a hole in the text.
  if (start === end && !line.trim()) return { from: start, to: end, insert: "" };
  const spaces = /^[ \u00a0]*/.exec(text.slice(end))![0].length;
  return { from: start, to: end + spaces, insert: "\n\n" };
}

/** Backspace at the beginning of a paragraph joins it with the one before. Otherwise the browser deletes. */
export function backspaceAt(text: string, offset: number): TextChange | null {
  const gap = /\n[ \t\n]*\n$/.exec(text.slice(0, offset));
  return gap ? { from: offset - gap[0].length, to: offset, insert: "" } : null;
}

/** "## " or "> " typed at the beginning of a line names what the line is. */
export function lineShortcut(text: string, offset: number) {
  const begin = lineStart(text, offset);
  const typed = text.slice(begin, offset);
  const kind = { "# ": "heading", "## ": "heading", "### ": "subheading", "> ": "quote" }[typed.replace("\u00a0", " ")];
  return kind ? { kind: kind as "heading" | "subheading" | "quote", from: begin, to: offset } : null;
}

/** Quotation marks, dashes and dots as a typesetter would set them, right after the last character was typed. */
export function setType(text: string, offset: number): TextChange | null {
  const before = text.slice(0, offset);
  if (before.endsWith('"')) {
    const opens = /(?:^|[\s([{–—/„‚])"$/u.test(before);
    return { from: offset - 1, to: offset, insert: opens ? "„" : "“" };
  }
  if (/[^.]\.\.\.$/.test(before)) return { from: offset - 3, to: offset, insert: "…" };
  if (/\S -- $/.test(before)) return { from: offset - 3, to: offset, insert: "– " };
  if (/\S - $/.test(before)) return { from: offset - 2, to: offset, insert: "– " };
  if (/(?:^|\n)- $/.test(before)) return { from: offset - 2, to: offset, insert: "– " };
  return null;
}

/** A finished text: no blank lines at the ends, never more than one between two paragraphs. */
export const tidyText = (text: string) =>
  text
    .replace(/[ \t\u00a0]+(?=\n|$)/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
/** Titles, names and captions have one line. */
export const oneLine = (text: string) => text.replace(/\s+/g, " ");

/** A pasted document as its blocks, in the order they stand. */
export interface PastedBlock {
  /** Name of the element in lower case: "h2", "p", "li" … */
  tag: string;
  text: string;
}
/** Headings of the document open parts of the post, everything else becomes paragraphs and list points. */
export function partsFromBlocks(blocks: readonly PastedBlock[]): PastedPart[] {
  const headings = blocks.filter(({ tag, text }) => /^h[1-6]$/.test(tag) && text.trim());
  // The highest rank that is used opens the large parts, a lone title above everything else counts as one, too.
  const top = Math.min(...headings.map(({ tag }) => Number(tag[1])), 9);
  const parts: PastedPart[] = [];
  let list = false;
  for (const { tag, text } of blocks) {
    const words = text.replace(/[ \t\u00a0]+/g, " ").trim();
    if (!words) continue;
    if (/^h[1-6]$/.test(tag)) {
      const large = Number(tag[1]) === top;
      parts.push({ heading: oneLine(words), ...(large ? { large } : {}), text: "" });
      list = false;
      continue;
    }
    const part = parts.at(-1) ?? { text: "" };
    if (!parts.length) parts.push(part);
    const point = tag === "li";
    const line = point ? `– ${words}` : words;
    part.text = part.text ? part.text + (point && list ? "\n" : "\n\n") + line : line;
    list = point;
  }
  return parts;
}

/** Every word a reader sees, for the length of a post. */
export function postWords(post: Pick<BlogPost, "excerpt" | "sections">): number {
  const texts = [post.excerpt];
  for (const { content, visible } of post.sections) {
    if (!visible) continue;
    texts.push(content.heading, content.subheading ?? "", content.text ?? "", content.quote ?? "");
    for (const item of content.items ?? []) texts.push(item.title, item.text);
  }
  return texts.join(" ").match(/[\p{L}\p{N}][\p{L}\p{N}’'-]*/gu)?.length ?? 0;
}
/** A sheet nobody has written on: no title, no words, no picture, no part that was added on purpose. */
export const isUntouched = ({ title, excerpt, cover, sections, seo }: BlogPost) =>
  [title, excerpt, seo.title, seo.description].every(blank) && !cover && sections.every(isEmptyProse);

/**
 * Takes a part out of the post. `back` puts it into the post as it stands by then, so nothing written since is lost:
 * in front of the part it stood before, else behind the one it followed, else at its old place in the count.
 */
export function takeOut(sections: Section[], id: string) {
  const index = sections.findIndex(section => section.id === id);
  if (index < 0) return null;
  const part = sections[index],
    before = sections[index - 1],
    next = sections[index + 1];
  return {
    sections: sections.toSpliced(index, 1),
    /** The part above it, where the writing goes on. */
    before,
    back(now: Section[]) {
      const at = (neighbour: Section | undefined) => now.findIndex(section => section.id === neighbour?.id);
      if (at(part) >= 0) return now;
      const follower = next ? at(next) : now.length;
      const place = follower >= 0 ? follower : before && at(before) >= 0 ? at(before) + 1 : Math.min(index, now.length);
      return now.toSpliced(place, 0, part);
    },
  };
}
/** Minutes at 200 words a minute, at least one. */
export const readingMinutes = (words: number) => Math.max(1, Math.round(words / 200));

/** The first lines of a post, for its picture in the overview. */
export function postOpening(post: Pick<BlogPost, "excerpt" | "sections">, length = 420): string {
  const parts: string[] = [];
  for (const { content, visible, type } of post.sections) {
    if (!visible) continue;
    if (type === "richtext") {
      parts.push(content.heading, content.text ?? "");
      for (const item of content.items ?? []) parts.push(item.title, item.text);
    } else if (type === "quote") parts.push(content.quote ?? "");
    if (parts.join("").length > length) break;
  }
  return paragraphs(...parts).slice(0, length);
}
