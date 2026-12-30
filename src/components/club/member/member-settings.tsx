"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { WorkspaceAppSettings } from "@/components/workspace-app/workspace-app-settings";
import { useClubScheme } from "../club-scheme";
import { MemberLanguageToggle, type MemberLanguage } from "./member-shared";
import { MemberSection } from "./member-screen";

const schemes = [
  { value: "auto", de: "Automatisch", en: "Automatic", icon: Monitor },
  { value: "light", de: "Hell", en: "Light", icon: Sun },
  { value: "dark", de: "Dunkel", en: "Dark", icon: Moon },
] as const;

/** Everything on this page belongs to the device in the hand, not to the account. */
export function MemberSettings({ language, onRestartTour }: { language: MemberLanguage; onRestartTour: () => void }) {
  const t = (de: string, en: string) => (language === "en" ? en : de);
  const { scheme, setScheme } = useClubScheme();
  return (
    <div className="club-member-settings">
      <MemberSection title={t("Darstellung", "Appearance")}>
        <div className="club-member-segments" role="group" aria-label={t("Darstellung", "Appearance")}>
          {schemes.map(entry => (
            <button
              key={entry.value}
              type="button"
              aria-pressed={scheme === entry.value}
              onClick={() => setScheme?.(entry.value)}
            >
              <entry.icon size={18} strokeWidth={1.75} aria-hidden="true" />
              {entry[language]}
            </button>
          ))}
        </div>
        <p className="club-member-muted">
          {t(
            "„Automatisch“ richtet sich nach deinem Gerät. Die Farben gehören deinem Verein.",
            "“Automatic” follows your device. The colours are your club’s.",
          )}
        </p>
      </MemberSection>
      <MemberSection title={t("Sprache", "Language")}>
        <MemberLanguageToggle />
      </MemberSection>
      <div className="club-member-app-settings">
        <WorkspaceAppSettings scope="member" language={language} onRestartTour={onRestartTour} />
      </div>
    </div>
  );
}
