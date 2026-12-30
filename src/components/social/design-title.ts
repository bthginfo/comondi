// The name of a design. The studio names a new one by itself; what a person has typed stays.

import type { NewDesign } from "./studio-start";

export const NEW_TITLES: Record<NewDesign, string> = {
  post: "Neuer Beitrag",
  carousel: "Neues Karussell",
  square: "Neuer Beitrag",
  story: "Neue Story",
  reel: "Neues Reel",
  landscape: "Neuer Beitrag",
};

/** Whether the studio gave this name: that of a new design, the one of an unnamed design or that of a template. */
export function givenTitle(
  title: string,
  templates: readonly { title: string }[],
  t: (text: string) => string,
): boolean {
  return [...Object.values(NEW_TITLES), "Ohne Namen", ...templates.map(template => template.title)].some(
    name => title === name || title === t(name),
  );
}
