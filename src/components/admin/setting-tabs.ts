// The areas of „Einstellungen“ in the order of the list. The workspace frame lists them in its search without loading
// the settings themselves.
export const settingTabs = [
  { id: "general", title: "Allgemein" },
  { id: "contact", title: "Kontakt & Öffnungszeiten" },
  { id: "navigation", title: "Navigation & Fußbereich" },
  { id: "design", title: "Gestaltung" },
  { id: "modules", title: "Funktionen" },
  { id: "privacy", title: "Cookies & Statistik" },
  { id: "email", title: "E-Mail-Versand" },
  { id: "app", title: "App & Benachrichtigungen" },
  { id: "data", title: "Daten & Sicherung" },
  { id: "security", title: "Zugang" },
] as const;
export type SettingTab = (typeof settingTabs)[number]["id"];
/** What belongs together stands together; between the groups there is room, not a heading. */
export const settingGroups: readonly (readonly SettingTab[])[] = [
  ["general", "contact", "navigation", "design"],
  ["modules", "privacy", "email"],
  ["app", "data", "security"],
];
/** Areas about the workspace itself: whoever may only edit content does not see them. */
export const ownerSettingTabs: ReadonlySet<SettingTab> = new Set<SettingTab>([
  "modules",
  "app",
  "email",
  "data",
  "security",
]);
