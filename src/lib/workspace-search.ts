const normalize = (value: string) =>
  value
    .toLocaleLowerCase("de")
    .replaceAll("ß", "ss")
    .normalize("NFKD")
    .replace(/\p{Mark}/gu, "")
    .replace(/[^\p{Letter}\p{Number}]+/gu, " ")
    .trim();
const wordsOf = (value: string) => normalize(value).split(" ").filter(Boolean);

export function findWorkspaceAreas<T extends { label: string }>(items: readonly T[], query: string): T[] {
  const terms = wordsOf(query);
  if (!terms.length) return [...items];
  return items.filter(item => {
    const label = normalize(item.label);
    return terms.every(term => label.includes(term));
  });
}

export type WorkspaceResult = {
  id: string;
  label: string;
  group: string;
  /** Other words somebody may use for it. */
  terms?: string;
  /** What is written there, piece by piece, for the search over the whole website. */
  texts?: readonly string[];
  /** Its place among equal matches: below 0 further up, above 0 further down. */
  rank?: number;
};

/** The line asks "Was möchten Sie ändern?"; people answer in sentences. These words say nothing about the place. */
const fillers = new Set(
  wordsOf(
    "ändern ändere bearbeiten anpassen austauschen aktualisieren die der das den dem ein eine einen mein meine meinen unser unsere unseren ich möchte will bitte wo wie ist sind auf im in zu zur für und von change edit update adjust the my our a an please where how is are to of for and i want",
  ),
);
export function searchTerms(query: string): string[] {
  const all = wordsOf(query);
  const meaning = all.filter(word => !fillers.has(word));
  return meaning.length ? meaning : all;
}

/** One letter wrong, missing, added or swapped (two in long words). */
function near(term: string, word: string) {
  const allowed = term.length >= 9 ? 2 : 1;
  if (Math.abs(term.length - word.length) > allowed) return false;
  let before: number[] = [];
  let row = Array.from({ length: word.length + 1 }, (_, index) => index);
  for (let i = 1; i <= term.length; i++) {
    const next = [i];
    for (let j = 1; j <= word.length; j++) {
      const cost = term[i - 1] === word[j - 1] ? 0 : 1;
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + cost);
      if (i > 1 && j > 1 && term[i - 1] === word[j - 2] && term[i - 2] === word[j - 1])
        next[j] = Math.min(next[j], before[j - 2] + 1);
    }
    before = row;
    row = next;
  }
  return row[word.length] <= allowed;
}

type Prepared = { label: string; labelWords: string[]; terms: string; termWords: string[]; text: string };
/** The same results are searched again with every letter. */
const known = new WeakMap<WorkspaceResult, Prepared>();
function prepare(item: WorkspaceResult): Prepared {
  let words = known.get(item);
  if (words) return words;
  const label = normalize(item.label),
    terms = normalize(item.terms ?? "");
  words = {
    label,
    labelWords: label.split(" "),
    terms,
    termWords: terms.split(" ").filter(Boolean),
    text: item.texts ? " " + normalize(item.texts.join(" ")) : "",
  };
  known.set(item, words);
  return words;
}
/** From here on a result is only related: it begins like the word, or the word was spelled wrong. */
const RELATED = 8;
/** Where a word stands: in the name first, then among the other words for it, then in what is written there. */
function place(term: string, { label, labelWords, terms, termWords, text }: Prepared, loose: boolean) {
  if (labelWords[0] === term) return 0;
  if (labelWords.includes(term)) return 0.3;
  if (labelWords[0]?.startsWith(term)) return 0.6;
  if (labelWords.some(word => word.startsWith(term))) return 1;
  if (label.includes(term)) return 2;
  if (termWords.includes(term)) return 2.5;
  if (termWords.some(word => word.startsWith(term))) return 3;
  if (terms.includes(term)) return 4;
  if (text.includes(" " + term)) return 5;
  if (text.includes(term)) return 6;
  // "Kontaktdaten" finds "Kontakt".
  if ([...labelWords, ...termWords].some(word => word.length >= 5 && term.startsWith(word))) return RELATED;
  if (loose && term.length >= 4 && [...labelWords, ...termWords].some(word => near(term, word))) return RELATED + 1;
  return null;
}
type Rated<T> = { item: T; score: number };
function rate<T extends WorkspaceResult>(items: readonly T[], terms: readonly string[], loose: boolean): Rated<T>[] {
  const whole = terms.join(" ");
  return items
    .flatMap(item => {
      const words = prepare(item);
      const places = terms.map(term => place(term, words, loose));
      if (places.some(value => value === null)) return [];
      const sum = (places as number[]).reduce((total, value) => total + value, 0) / terms.length;
      return [{ item, score: sum + (item.rank ?? 0) - (words.label === whole ? 1 : 0) }];
    })
    .sort((a, b) => a.score - b.score);
}
/**
 * Areas, pages, sections, fields and actions in one list, best match first. Without a query the areas. Spelling
 * mistakes only count when nothing is written the way it was typed.
 */
export function findWorkspaceResults<T extends WorkspaceResult>(items: readonly T[], query: string, limit = 12): T[] {
  const terms = searchTerms(query);
  if (!terms.length) return items.filter(item => item.group === "area").slice(0, limit);
  const strict = rate(items, terms, false);
  return (strict.length ? strict : rate(items, terms, true)).slice(0, limit).map(entry => entry.item);
}
/**
 * The same with things that are not there yet and could be added (`offers`): they stand below what is there, two at
 * most. Only when nothing fits the word itself they come first.
 */
export function findWithOffers<T extends WorkspaceResult>(
  items: readonly T[],
  offers: readonly T[],
  query: string,
  limit = 24,
): T[] {
  const terms = searchTerms(query);
  if (!terms.length) return [];
  const strict = rate(items, terms, false);
  const exact = strict.some(entry => entry.score < RELATED - 1);
  const offered = query.trim().length > 2 ? rate(offers, terms, false) : [];
  if (!strict.length && !offered.length)
    return [...rate(items, terms, true), ...rate(offers, terms, true).slice(0, 3)]
      .slice(0, limit)
      .map(entry => entry.item);
  const there = strict.slice(0, limit).map(entry => entry.item);
  return exact
    ? [...there, ...offered.slice(0, 2).map(entry => entry.item)]
    : [...offered.slice(0, 3).map(entry => entry.item), ...there];
}

/** Words of a question that name no place in the workspace. */
const asking = new Set(
  wordsOf(
    "welche welcher welches was wer wann warum wieso kann können könnte darf soll muss gibt geht gehen macht machen mache mach finde finden sehe sehen zeige zeig habe haben hat wurde wurden werden noch schon neue neuen neuer neues alle allen aktuell heute gestern letzte letzten viele viel mehr nicht kein keine jemand jemanden bei aus nach über sich eingegangen what which who when why can could should does have has new all show find there any many today last",
  ),
);
/** "Besucht" and "Besucher" are both about "Besuche". */
function stem(term: string) {
  const short = term.replace(/(?:ungen|ung|ern|ten|en|er|em|es|te|e|n|s|t)$/, "");
  return short.length >= 4 ? short : term;
}
/**
 * The places a whole question is about: not every word has to fit, and a word that is only written somewhere on the
 * website does not count.
 */
export function findRelated<T extends WorkspaceResult>(items: readonly T[], question: string, limit = 3): T[] {
  const found = new Map<T, number>();
  for (const term of searchTerms(question)) {
    if (term.length < 3 || asking.has(term)) continue;
    const hits = items.flatMap(item => {
      const words = prepare(item);
      const at = Math.min(place(term, words, false) ?? Infinity, (place(stem(term), words, false) ?? Infinity) + 0.2);
      return at <= 3 ? [{ item, at }] : [];
    });
    // A word that fits many places says little about any of them.
    for (const { item, at } of hits) found.set(item, (found.get(item) ?? 0) + (4 - at) / hits.length);
  }
  const best = Math.max(0, ...found.values());
  return [...found]
    .filter(([, weight]) => weight > best * 0.4)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([item]) => item);
}
/** The results by group, in the order of their best match. */
export function groupResults<T extends WorkspaceResult>(results: readonly T[], perGroup = 4) {
  const groups: { group: string; items: T[] }[] = [];
  for (const item of results) {
    const known = groups.find(entry => entry.group === item.group);
    if (known) known.items.push(item);
    else groups.push({ group: item.group, items: [item] });
  }
  // One kind of result alone may use the whole list.
  return groups.length < 2 ? groups : groups.map(entry => ({ ...entry, items: entry.items.slice(0, perGroup) }));
}

/** The place in the text that made it a match, for the second line of a result. */
export function excerptFor(texts: readonly string[] | undefined, query: string, room = 84) {
  const terms = searchTerms(query);
  if (!texts || !terms.length) return;
  for (const text of texts) {
    const lower = text.toLocaleLowerCase("de");
    // Lower case may change the length of single letters; then the place would be a wrong one.
    if (lower.length !== text.length) continue;
    const spoken = query.trim().toLocaleLowerCase("de");
    const wanted = [spoken, ...spoken.split(/\s+/)].find(term => term && lower.includes(term));
    if (!wanted || (wanted !== spoken && fillers.has(normalize(wanted)))) continue;
    const at = lower.indexOf(wanted);
    let from = Math.max(0, at - Math.floor((room - wanted.length) / 3));
    if (from > 0) from = Math.min(at, text.indexOf(" ", from) + 1 || from);
    let to = Math.min(text.length, from + room);
    if (to < text.length) to = Math.max(at + wanted.length, text.lastIndexOf(" ", to));
    return {
      before: (from > 0 ? "… " : "") + text.slice(from, at),
      match: text.slice(at, at + wanted.length),
      after: text.slice(at + wanted.length, to) + (to < text.length ? " …" : ""),
    };
  }
}
