import { openingState } from "@/lib/opening-status";
import { equal } from "@/lib/publication-changes";
import { cmsTitleType } from "@/lib/cms-title";
import type { AdminLanguage } from "@/lib/admin-i18n/locale";
import type { SiteConfig, SiteModules, SiteSettings } from "@/lib/types";
import type { CmsScheme } from "../cms-scheme";
import type { SettingTab } from "../setting-tabs";

/** What is set right now, in the few words that stand beside the name of an area. */
type Translate = (text: string, values?: Record<string, string | number>) => string;

export interface SettingFacts {
  config: SiteConfig;
  settings: SiteSettings;
  now: Date;
  language: AdminLanguage;
  scheme: CmsScheme;
  /** Whether this account signs in in two steps; undefined while that is not known. */
  twoSteps?: boolean;
}

/** The functions that can be switched on, in the order of their list. */
export const switchableModules = [
  "restaurantMenu",
  "reservations",
  "consultations",
  "commerce",
  "scroll3d",
  "proposals",
  "clubManagement",
  "coachStudio",
  "socialStudio",
  "socialPublishing",
  "flyerStudio",
  "presentationStudio",
  "aiAssistant",
] as const satisfies readonly (keyof SiteModules)[];
export type SwitchableModule = (typeof switchableModules)[number];

export const moduleOn = (config: SiteConfig, id: SwitchableModule) => config.modules?.[id]?.enabled === true;

/** "18:00" becomes "18", "08:30" becomes "8:30": the way the time is said. */
const spoken = (text: string) => text.replace(/\b0(?=\d:)/g, "").replace(/(\d):00(?=\s*Uhr)/g, "$1");

/** "heute bis 18 Uhr", "morgen ab 9 Uhr"; undefined when the hours name no times. */
export function openingValue(config: SiteConfig, now: Date, language: AdminLanguage) {
  const state = openingState(config.openingHours, now, language);
  if (!state) return;
  if (state.open) return (language === "en" ? "today " : "heute ") + spoken(state.detail);
  return spoken(state.detail)
    .replace(/^öffnet (.+) um /, "$1 ab ")
    .replace(/^opens (.+) at /, "$1 from ");
}

/** The typeface the headings of the website really have, chosen or brought along by the design, by its plain name. */
export const headingFace = (config: SiteConfig) =>
  (cmsTitleType(config)?.family ?? "").replace(/^"?([^",]+).*$/, "$1").replace(/^CMS | Variable$/g, "");

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * What stands in the fields once the server has answered: the stored value where nothing was typed since `sent` was
 * sent, the typed one everywhere else.
 */
export function keepTyped<T>(now: T, sent: T, stored: T): T {
  if (equal(now, sent)) return stored;
  if (!isRecord(now) || !isRecord(sent) || !isRecord(stored)) return now;
  // The order of the stored fields stays, so that equal contents also read equal.
  const next: Record<string, unknown> = { ...stored };
  for (const key of new Set([...Object.keys(sent), ...Object.keys(now)]))
    next[key] = keepTyped(now[key], sent[key], stored[key]);
  return next as T;
}

export const mailReady = (settings: SiteSettings) =>
  Boolean(settings.smtp.host && settings.smtp.from && settings.smtp.to);

export function settingValue(tab: SettingTab, facts: SettingFacts, t: Translate): string {
  const { config, settings } = facts;
  switch (tab) {
    case "general":
      return config.name.trim() || t("ohne Namen");
    case "contact":
      return (
        openingValue(config, facts.now, facts.language) ?? (config.phone || config.email || t("nichts eingetragen"))
      );
    case "navigation": {
      const count = config.navigation.length;
      return count === 1 ? t("1 Menüpunkt") : t("{n} Menüpunkte", { n: count });
    }
    case "design":
      return headingFace(config);
    case "modules": {
      const count = switchableModules.filter(id => moduleOn(config, id)).length;
      return count ? t("{n} eingeschaltet", { n: count }) : t("keine eingeschaltet");
    }
    case "privacy": {
      const services = [config.analytics.googleId && "Google Analytics", config.analytics.matomoUrl && "Matomo"].filter(
        Boolean,
      );
      const banner = config.consent.enabled ? t("Banner an") : t("Banner aus");
      return services.length ? `${banner}, ${services.join(", ")}` : banner;
    }
    case "email":
      return !mailReady(settings)
        ? t("nicht eingerichtet")
        : settings.smtp.enabled
          ? t("eingerichtet")
          : t("ausgeschaltet");
    case "app":
      return facts.scheme === "light" ? t("Hell") : facts.scheme === "dark" ? t("Dunkel") : t("Automatisch");
    case "data":
      return t("{n} Tage", { n: settings.retentionDays });
    case "security":
      return facts.twoSteps === undefined ? t("Passwort") : facts.twoSteps ? t("in zwei Schritten") : t("nur Passwort");
  }
}

/** What the website or the inbox is still waiting for, each with the field it is entered in. */
export interface OpenSetting {
  tab: SettingTab;
  field: string;
  label: string;
}
export function openSettings(config: SiteConfig, settings: SiteSettings, owner: boolean): OpenSetting[] {
  const list: OpenSetting[] = [];
  if (!config.name.trim()) list.push({ tab: "general", field: "name", label: "Name der Website" });
  if (!config.email.trim() && !config.phone.trim())
    list.push({ tab: "contact", field: "email", label: "Kontaktadresse" });
  if (owner && !settings.siteUrl.trim()) list.push({ tab: "general", field: "site-url", label: "Website-Adresse" });
  if (owner && !(settings.smtp.enabled && mailReady(settings)))
    list.push({ tab: "email", field: "smtp", label: "E-Mail-Versand" });
  return list;
}

const configFields: Partial<Record<keyof SiteConfig, SettingTab>> = {
  name: "general",
  legalName: "general",
  tagline: "general",
  seo: "general",
  defaultWebsiteLanguage: "general",
  defaultAdminLanguage: "general",
  phone: "contact",
  fax: "contact",
  email: "contact",
  address: "contact",
  postalCode: "contact",
  city: "contact",
  openingHours: "contact",
  navigation: "navigation",
  footer: "navigation",
  footerText: "navigation",
  theme: "design",
  designVariant: "design",
  modules: "modules",
  consent: "privacy",
  analytics: "privacy",
};
/** The areas with entries that are not saved yet: the website part against its saved state, the technical part too. */
export function changedSettings(
  config: SiteConfig,
  savedConfig: SiteConfig,
  settings: SiteSettings,
  savedSettings: SiteSettings,
): SettingTab[] {
  const tabs = new Set<SettingTab>();
  if (config !== savedConfig)
    for (const [key, tab] of Object.entries(configFields) as [keyof SiteConfig, SettingTab][])
      if (!equal(config[key], savedConfig[key])) tabs.add(tab);
  // The English version holds texts of two areas: the banner, and everything on the ends of the website.
  const { consent: banner, ...english } = config.locales?.en ?? {};
  const { consent: savedBanner, ...savedEnglish } = savedConfig.locales?.en ?? {};
  if (!equal(banner, savedBanner)) tabs.add("privacy");
  if (!equal(english, savedEnglish)) tabs.add("navigation");
  if (settings !== savedSettings) {
    if (settings.siteUrl !== savedSettings.siteUrl) tabs.add("general");
    if (settings.retentionDays !== savedSettings.retentionDays) tabs.add("data");
    if (!equal(settings.smtp, savedSettings.smtp)) tabs.add("email");
  }
  return [...tabs];
}
