/* Template catalogue: the library of slide templates as one Markdown section of the AI guide.
   The build writes it from kit/library/*.json; the engine, the AI helper in the guide and the server read it back,
   so every template exists once in the offline file (readable for people and assistants, parsed on first use).
   No DOM, no Node APIs: the build strips the export keywords when it bundles this file into the engine. */

export const CATALOGUE_START = '<!-- kn:catalogue -->';
export const CATALOGUE_END = '<!-- /kn:catalogue -->';

const FENCE = '```';
const usageLines = text => String(text || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);

/** Markdown of all categories: `## Name · English {#theme}`, then per template heading, usage, English and script. */
export function renderCatalogue(categories) {
  const out = [CATALOGUE_START, ''];
  for (const category of categories) {
    out.push(`## ${category.category} · ${category.categoryEn} {#${category.theme}}`, '');
    for (const item of category.templates) {
      if (/`/.test(item.id) || /\n/.test(item.title) || /\n/.test(item.titleEn)) throw new Error(`Template ${item.id}: id or title not on one line`);
      if (new RegExp(`^${FENCE}`, 'm').test(item.script)) throw new Error(`Template ${item.id}: script contains a code fence`);
      out.push(`### \`${item.id}\` · ${item.title}`, '');
      out.push(`Layout \`${item.layout}\`.`, ...usageLines(item.usage), '');
      out.push(`*English:* ${item.titleEn}`, ...usageLines(item.usageEn), '');
      out.push(`${FENCE}text`, item.script.replace(/\s+$/, ''), FENCE, '');
    }
  }
  out.push(CATALOGUE_END);
  return out.join('\n');
}

/** Short overview (one line per template) for the first part of the guide. */
export function renderOverview(categories) {
  const out = [];
  for (const category of categories) {
    out.push(`### ${category.category}`);
    for (const item of category.templates) {
      const when = usageLines(item.usage)[0] || '';
      out.push(`- \`${item.id}\` (${item.layout}) – ${when.replace(/^(WANN|WHEN):\s*/, '')}`);
    }
    out.push('');
  }
  return out.join('\n').trim();
}

/** Reads the catalogue back: [{ id, layout, theme, category, categoryEn, title, titleEn, usage, usageEn, script }]. */
export function parseCatalogue(markdown) {
  const text = String(markdown || '').replace(/\r\n?/g, '\n');
  // The catalogue is the last section of the guide; earlier mentions of the markers (e.g. in code samples) do not count.
  const start = text.lastIndexOf(CATALOGUE_START);
  const end = text.lastIndexOf(CATALOGUE_END);
  if (start < 0 || end < start) return [];
  const lines = text.slice(start + CATALOGUE_START.length, end).split('\n');
  const slides = [];
  let category = null;
  let i = 0;
  const blankRun = () => {
    while (i < lines.length && !lines[i].trim()) i += 1;
  };
  const block = () => {
    const taken = [];
    while (i < lines.length && lines[i].trim()) taken.push(lines[i++].trim());
    return taken;
  };
  while (i < lines.length) {
    const line = lines[i];
    const head = line.match(/^## (.+?) · (.+?) \{#([a-z0-9-]+)\}\s*$/);
    if (head) {
      category = { category: head[1], categoryEn: head[2], theme: head[3] };
      i += 1;
      continue;
    }
    const entry = line.match(/^### `([^`]+)` · (.*)$/);
    if (!entry || !category) {
      i += 1;
      continue;
    }
    i += 1;
    blankRun();
    const de = block();
    const layout = (de.shift() || '').match(/^Layout `([^`]+)`\.$/);
    blankRun();
    const en = block();
    const titleEn = (en.shift() || '').replace(/^\*English:\*\s*/, '');
    blankRun();
    if (!layout || !lines[i] || lines[i].trim() !== `${FENCE}text`) continue;
    i += 1;
    const script = [];
    while (i < lines.length && lines[i] !== FENCE) script.push(lines[i++]);
    i += 1;
    slides.push({ id: entry[1], layout: layout[1], theme: category.theme, category: category.category, categoryEn: category.categoryEn, title: entry[2], titleEn, usage: de.join('\n'), usageEn: en.join('\n'), script: script.join('\n') });
  }
  return slides;
}
