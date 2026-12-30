import type { MenuCategory, MenuItem } from "@/lib/restaurant-menu/model";

/** The card as one list: every heading followed by what stands under it. */
export const cardRows = (categories: readonly MenuCategory[]) =>
  categories.flatMap(category => [category.id, ...category.items.map(item => item.id)]);

export const LIMIT = { categories: 24, items: 120, total: 500, prices: 8 };

/**
 * Puts a row to its new place in the list. An entry that lands under another heading belongs to it from then on; a
 * heading takes everything under it along and goes one place up or down.
 */
export function movedRow(categories: readonly MenuCategory[], id: string, index: number): MenuCategory[] {
  const rows = cardRows(categories);
  const from = rows.indexOf(id);
  const heading = categories.findIndex(category => category.id === id);
  if (heading >= 0) {
    const target = heading + (index > from ? 1 : -1);
    if (target < 0 || target >= categories.length) return [...categories];
    const next = [...categories];
    [next[heading], next[target]] = [next[target], next[heading]];
    return next;
  }
  const item = categories.flatMap(category => category.items).find(entry => entry.id === id);
  if (!item) return [...categories];
  const order = rows.filter(row => row !== id);
  // Nothing stands above the first heading.
  order.splice(Math.max(1, index), 0, id);
  const items = new Map(categories.flatMap(category => category.items.map(entry => [entry.id, entry] as const)));
  const groups = new Map<string, MenuItem[]>(categories.map(category => [category.id, []]));
  let current = categories[0].id;
  for (const row of order) {
    if (groups.has(row)) current = row;
    else groups.get(current)!.push(items.get(row)!);
  }
  if ([...groups.values()].some(list => list.length > LIMIT.items)) return [...categories];
  return categories.map(category => ({ ...category, items: groups.get(category.id)! }));
}

export const patchedItem = (categories: readonly MenuCategory[], id: string, change: Partial<MenuItem>) =>
  categories.map(category =>
    category.items.some(item => item.id === id)
      ? { ...category, items: category.items.map(item => (item.id === id ? { ...item, ...change } : item)) }
      : category,
  );
export const patchedCategory = (categories: readonly MenuCategory[], id: string, change: Partial<MenuCategory>) =>
  categories.map(category => (category.id === id ? { ...category, ...change } : category));
export function insertedItem(categories: readonly MenuCategory[], categoryId: string, index: number, item: MenuItem) {
  const home = categories.some(category => category.id === categoryId) ? categoryId : categories[0]?.id;
  return categories.map(category =>
    category.id === home
      ? { ...category, items: [...category.items.slice(0, index), item, ...category.items.slice(index)] }
      : category,
  );
}
