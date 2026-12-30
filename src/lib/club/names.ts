/** Two or three letters for the crest: "TSV Musterstadt" is TSV, "Ruderclub Beispielsee" is RB. */
export function clubMonogram(name: string) {
  const words = name
    .trim()
    .split(/[\s.-]+/u)
    .filter(Boolean);
  const [first = ""] = words;
  if (/^\p{Lu}[\p{Lu}\d]{1,3}$/u.test(first)) return first;
  const initials = words
    .filter(word => /^[\p{L}\d]/u.test(word) && !/^(?:und|and|der|die|das|the|of|e|v)$/iu.test(word))
    .slice(0, words.length > 2 ? 3 : 2)
    .map(word => Array.from(word)[0].toLocaleUpperCase());
  return initials.join("") || "·";
}

export function personInitials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/u)
      .slice(0, 2)
      .map(word => Array.from(word)[0] ?? "")
      .join("")
      .toLocaleUpperCase() || "·"
  );
}

export const firstName = (name: string) => name.trim().split(/\s+/u)[0] || "";

/**
 * First and last name of a person for a list by last names. "von der Heide" stays together and is found under H, as in
 * a phone book; a single word is taken as the last name.
 */
export function splitName(name: string): { first: string; last: string; sort: string } {
  const words = name.trim().split(/\s+/u);
  const particle = words.findIndex((word, index) => index > 0 && index < words.length - 1 && /^\p{Ll}/u.test(word));
  const cut = particle < 0 ? words.length - 1 : particle;
  const last = words.slice(cut);
  const sort = last.slice(
    Math.max(
      0,
      last.findIndex(word => !/^\p{Ll}/u.test(word)),
    ),
  );
  return { first: words.slice(0, cut).join(" "), last: last.join(" "), sort: sort.join(" ") };
}

/** The letter a last name stands under: Ö with O, Ş with S. */
export const nameLetter = (sort: string) =>
  (Array.from(sort.normalize("NFD"))[0] ?? "").toLocaleUpperCase("de").replace(/[^\p{L}]/u, "") || "#";

/**
 * A place somebody can be guided to: "Sportplatz Am Mühlbach" or an address. "Kunstrasen" is a word everybody in the
 * club understands and no map does. The link opens the route in the map app; nothing is loaded before the tap.
 */
export function placeHref(place: string) {
  const text = place.trim();
  const words = text.split(/\s+/u).filter(Boolean);
  if (words.length < 2 && !/\d/u.test(text)) return undefined;
  if (
    /^(?:kleines|großes|unteres|oberes|main|lower|upper)?\s*(?:platz|feld|halle|pitch|field|hall)\s*\d*$/iu.test(text)
  )
    return undefined;
  return "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(text);
}
