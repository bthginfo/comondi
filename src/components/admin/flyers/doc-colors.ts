// Farben für den Farbwähler: die Farben, die im offenen Design schon vorkommen (vom Editor bereitgestellt),
// und die zuletzt gewählten Farben (im Browser gemerkt).

import { createContext, useContext, useSyncExternalStore } from "react";

export const DocColorsContext = createContext<string[]>([]);
export const useDocColors = () => useContext(DocColorsContext);

const KEY = "design-studio:recent-colors";
const listeners = new Set<() => void>();
let recent: string[] = (() => {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(value) ? value.filter(item => typeof item === "string").slice(0, 10) : [];
  } catch {
    return [];
  }
})();

export function rememberColor(color: string) {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return;
  const value = color.toLowerCase();
  recent = [value, ...recent.filter(item => item !== value)].slice(0, 10);
  try {
    localStorage.setItem(KEY, JSON.stringify(recent));
  } catch {
    /* privater Modus */
  }
  listeners.forEach(listener => listener());
}
export function useRecentColors(): string[] {
  return useSyncExternalStore(
    listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => recent,
  );
}
