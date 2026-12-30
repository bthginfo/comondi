// What the overviews of the creative tools have in common, as far as it needs no page to be right.

/** Few works need no search. While one is typed or a filter is chosen, the tools stay: they are the way back. */
export const needsTools = (works: number, query: string, filtered: boolean) =>
  works > 6 || filtered || query.trim() !== "";

/** Fetches a work as soon as the pointer is on it, so the click finds it there. */
export function nearby<Work>(load: (id: string) => Promise<Work>, keep = 8000) {
  const known = new Map<string, { at: number; work: Promise<Work> }>();
  return {
    get(id: string): Promise<Work> {
      const found = known.get(id);
      if (found && Date.now() - found.at < keep) return found.work;
      const entry = { at: Date.now(), work: load(id) };
      known.set(id, entry);
      // Only this answer is dropped: a newer one may have taken its place meanwhile.
      entry.work.catch(() => {
        if (known.get(id) === entry) known.delete(id);
      });
      return entry.work;
    },
    /** It has changed: the next look fetches it again. */
    forget(id: string) {
      known.delete(id);
    },
  };
}
