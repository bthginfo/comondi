import type { ClubLanguage } from "./clock";
import type { ClubPerson } from "./model";

/** The squad the way a match programme prints it: by position, inside by shirt number. */
export type RosterGroup = { title: string; people: ClubPerson[] };

// Positions are free text. Known words decide the order of the groups, from the own goal forward.
const ORDER = [
  /tor|keeper|goal/iu,
  /abwehr|verteid|defen[cs]|back|libero/iu,
  /mittel|midfield|centre|center|sechser|zehner/iu,
  /sturm|stürm|angriff|angreif|forward|strik|wing|flügel|außen/iu,
];
const rank = (position: string) => {
  const index = ORDER.findIndex(word => word.test(position));
  return index < 0 ? ORDER.length : index;
};

export const byShirt = (a: ClubPerson, b: ClubPerson) =>
  (a.jersey ?? 1_000) - (b.jersey ?? 1_000) || a.name.localeCompare(b.name, "de");

export function teamSquad(people: readonly ClubPerson[], teamId: string) {
  return people.filter(person => person.status === "active" && person.teamIds.includes(teamId)).sort(byShirt);
}

/**
 * Groups only where they help: at least two positions, each with more than one player on average. A rugby fifteen with
 * its fifteen different positions stays one list in the order of the numbers.
 */
export function rosterGroups(squad: readonly ClubPerson[], language: ClubLanguage): RosterGroup[] {
  const groups = new Map<string, RosterGroup>();
  const rest: ClubPerson[] = [];
  for (const person of squad) {
    const title = person.position.trim();
    if (!title) {
      rest.push(person);
      continue;
    }
    const key = title.toLocaleLowerCase("de");
    const group = groups.get(key);
    if (group) group.people.push(person);
    else groups.set(key, { title, people: [person] });
  }
  const named = [...groups.values()];
  const placed = squad.length - rest.length;
  if (named.length < 2 || named.length > 6 || placed < named.length * 2) return [{ title: "", people: [...squad] }];
  named.sort((a, b) => rank(a.title) - rank(b.title) || byShirt(a.people[0], b.people[0]));
  return rest.length
    ? [...named, { title: language === "en" ? "No position yet" : "Ohne Position", people: rest }]
    : named;
}
