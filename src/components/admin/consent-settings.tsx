"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Plus, Trash2 } from "lucide-react";
import { useAdminLanguage } from "./admin-language";
import { Button, Field, Input, Notice, Select, Textarea, Toggle } from "./admin-ui";
import { MoreMenu, Segments } from "./area/area";
import { insertedAt } from "./area/link-order";
import { siteFace } from "./area/post-face";
import type { ConfigChange } from "./area/setting-navigation";
import { Setting, SettingBlock } from "./area/setting-parts";
import {
  configuredConsentBanner,
  consentBanner,
  defaultConsentBanner,
  maxConsentScripts,
  scriptCategories,
  secureScriptUrl,
  type ConsentScript,
  type ConsentScriptCategory,
} from "@/lib/consent/model";
import { paletteFor } from "@/lib/theme";
import type { SiteConfig, SiteLanguage } from "@/lib/types";
import styles from "./consent-settings.module.css";

const categoryLabels: Record<ConsentScriptCategory, string> = {
  analytics: "Statistik",
  external: "Externe Medien",
  marketing: "Marketing",
};
const bannerLanguages = [
  { value: "de", label: "Deutsch" },
  { value: "en", label: "English" },
] as const;

/** The banner as it stands in the corner of a wide screen, with the words being typed. Same texts as consent.tsx. */
export function ConsentPreview({ config, language }: { config: SiteConfig; language: SiteLanguage }) {
  const { t } = useAdminLanguage();
  const copy = consentBanner(config, language);
  const { background, text } = paletteFor(config, config.designVariant ?? 1);
  const words = (de: string, en: string) => (language === "de" ? de : en);
  return (
    <figure className={styles.preview} data-off={config.consent.enabled ? undefined : ""}>
      <div
        className={styles.banner}
        lang={language}
        role="img"
        aria-label={`${copy.title}. ${copy.text}`}
        style={{ ...siteFace(config), "--banner-paper": background, "--banner-ink": text } as React.CSSProperties}
      >
        <strong>{copy.title}</strong>
        <p>{copy.text}</p>
        <div>
          <span>{words("Nur notwendige", "Essential only")}</span>
          <span>{words("Alle akzeptieren", "Accept all")}</span>
          <i>{words("Einstellungen", "Settings")}</i>
        </div>
      </div>
      <figcaption>
        {config.consent.enabled
          ? t("So fragt Ihre Website beim ersten Besuch. Auf dem Handy steht dort nur der Text.")
          : t("Das Banner ist ausgeschaltet. Optionale Dienste werden dann nicht geladen.")}
      </figcaption>
    </figure>
  );
}

export function ConsentSettings({
  config,
  onChange,
  copyLanguage,
  onCopyLanguage,
  onRemoved,
}: {
  config: SiteConfig;
  onChange: ConfigChange;
  /** The language whose banner is being written; the preview beside it shows the same one. */
  copyLanguage: SiteLanguage;
  onCopyLanguage: (language: SiteLanguage) => void;
  /** A script is gone; the caller offers the way back. */
  onRemoved?: (text: string, undo: () => void) => void;
}) {
  const { t } = useAdminLanguage();
  const [openScript, setOpenScript] = useState<string | null>(null);
  const copy = configuredConsentBanner(config, copyLanguage);
  const fallback = defaultConsentBanner[copyLanguage];
  const scripts = config.consent.scripts ?? [];
  const active = scripts.filter(script => script.enabled).length;
  const updateConsent = (make: (consent: SiteConfig["consent"]) => Partial<SiteConfig["consent"]>) =>
    onChange(now => ({ ...now, consent: { ...now.consent, ...make(now.consent) } }));
  const updateScripts = (make: (scripts: ConsentScript[]) => ConsentScript[]) =>
    updateConsent(now => ({ scripts: make(now.scripts ?? []) }));
  const updateAnalytics = (change: Partial<SiteConfig["analytics"]>) =>
    onChange(now => ({ ...now, analytics: { ...now.analytics, ...change } }));
  const write = (change: Partial<typeof copy>) => {
    const next = { ...copy, ...change };
    updateConsent(() => (copyLanguage === "de" ? next : { english: next }));
  };

  function addScript() {
    const id = crypto.randomUUID();
    updateScripts(now => [
      ...now,
      { id, name: "", enabled: false, category: "analytics", context: "sandbox", kind: "url", source: "" },
    ]);
    setOpenScript(id);
  }

  const moveScript = (id: string, direction: -1 | 1) =>
    updateScripts(now => {
      const from = now.findIndex(script => script.id === id);
      const script = now[from];
      if (!script) return now;
      const rest = now.filter(entry => entry !== script);
      return insertedAt(rest, Math.max(0, Math.min(rest.length, from + direction)), script);
    });

  return (
    <>
      <SettingBlock id="banner">
        <Toggle
          label={t("Einwilligungsbanner anzeigen")}
          checked={config.consent.enabled}
          onChange={enabled => updateConsent(() => ({ enabled }))}
          hint={t("Besucher wählen, welche optionalen Dienste geladen werden dürfen.")}
        />
        <Segments
          label={t("Sprache des Bannertexts")}
          value={copyLanguage}
          options={bannerLanguages}
          onChange={onCopyLanguage}
        />
        <Field label={t("Titel des Banners")}>
          <Input
            value={copy.title}
            maxLength={500}
            placeholder={fallback.title}
            onChange={event => write({ title: event.target.value })}
          />
        </Field>
        <Field
          label={t("Text des Banners")}
          hint={t("Leere Felder verwenden den Standardtext in der jeweiligen Seitensprache.")}
        >
          <Textarea
            value={copy.text}
            rows={5}
            maxLength={30000}
            placeholder={fallback.text}
            onChange={event => write({ text: event.target.value })}
          />
        </Field>
      </SettingBlock>
      <SettingBlock
        title={t("Statistikdienste")}
        hint={t("Besuche zählt diese Verwaltung schon selbst. Ein weiterer Dienst ist freiwillig.")}
      >
        <Setting id="google">
          <Field
            label={t("Mess-ID für Google Analytics 4")}
            hint={t("Zum Beispiel G-XXXXXXXXXX. Leer lassen, wenn Google Analytics nicht verwendet wird.")}
          >
            <Input
              value={config.analytics.googleId}
              placeholder="G-XXXXXXXXXX"
              autoCapitalize="characters"
              spellCheck={false}
              onChange={event => updateAnalytics({ googleId: event.target.value })}
            />
          </Field>
        </Setting>
        <div className={styles.matomo} data-setting="matomo">
          <Field label={t("Matomo-Server")} hint={t("Vollständige HTTPS-Adresse Ihres eigenen Matomo-Servers.")}>
            <Input
              type="url"
              inputMode="url"
              value={config.analytics.matomoUrl}
              placeholder="https://statistik.ihre-domain.de"
              onChange={event => updateAnalytics({ matomoUrl: event.target.value })}
            />
          </Field>
          <Field label={t("Website-ID")}>
            <Input
              inputMode="numeric"
              value={config.analytics.matomoSiteId}
              onChange={event => updateAnalytics({ matomoSiteId: event.target.value })}
            />
          </Field>
        </div>
        {(config.analytics.googleId || config.analytics.matomoUrl) && (
          <p className="cms-hint">
            {t(
              "Prüfen Sie nach dem Einrichten eines Statistikdienstes auch die Angaben in Ihrer Datenschutzerklärung.",
            )}
          </p>
        )}
      </SettingBlock>
      <SettingBlock
        id="scripts"
        title={t("Zusätzliche Skripte")}
        hint={t("Aktive Skripte laden nach Veröffentlichung und Einwilligung in ihren Zweck.")}
      >
        {active > 0 && !config.consent.enabled && (
          <Notice>{t("Aktivieren Sie das Einwilligungsbanner, um diese Skripte nach Zustimmung zu laden.")}</Notice>
        )}
        {scripts.length > 0 && (
          <ol className={styles.scripts}>
            {scripts.map((script, index) => {
              const expanded = openScript === script.id;
              const panel = "consent-script-" + script.id;
              const name = script.name.trim() || t("Unbenanntes Skript");
              const invalidSource =
                script.kind === "url"
                  ? (script.enabled || Boolean(script.source.trim())) && !secureScriptUrl(script.source.trim())
                  : script.enabled && !script.source.trim();
              const update = (changes: Partial<ConsentScript>) =>
                updateScripts(now => now.map(item => (item.id === script.id ? { ...item, ...changes } : item)));
              return (
                <li key={script.id}>
                  <div className={styles.bar}>
                    <button
                      className={styles.open}
                      type="button"
                      aria-expanded={expanded}
                      aria-controls={panel}
                      onClick={() => setOpenScript(expanded ? null : script.id)}
                    >
                      <span>
                        <strong>{name}</strong>
                        <small>
                          {script.enabled
                            ? t("Eingeschaltet, Zweck: {p1}", { p1: t(categoryLabels[script.category]) })
                            : t("Ausgeschaltet, Zweck: {p1}", { p1: t(categoryLabels[script.category]) })}
                        </small>
                      </span>
                      <ChevronDown size={17} strokeWidth={1.8} aria-hidden="true" />
                    </button>
                    <MoreMenu
                      label={t("Mehr zu {p1}", { p1: name })}
                      items={[
                        index > 0 && {
                          label: t("Nach oben"),
                          icon: ArrowUp,
                          onSelect: () => moveScript(script.id, -1),
                        },
                        index < scripts.length - 1 && {
                          label: t("Nach unten"),
                          icon: ArrowDown,
                          onSelect: () => moveScript(script.id, 1),
                        },
                        {
                          label: t("Entfernen"),
                          icon: Trash2,
                          danger: true,
                          separated: true,
                          onSelect: () => {
                            updateScripts(now => now.filter(item => item.id !== script.id));
                            onRemoved?.(t("„{p1}“ ist entfernt.", { p1: name }), () =>
                              updateScripts(now => insertedAt(now, Math.min(index, now.length), script)),
                            );
                          },
                        },
                      ]}
                    />
                  </div>
                  {expanded && (
                    <div id={panel} className={styles.script}>
                      <Toggle
                        label={t("Skript aktivieren")}
                        checked={script.enabled}
                        onChange={enabled => update({ enabled })}
                      />
                      <Field
                        label={t("Name des Dienstes")}
                        hint={t("Dieser Name ist in den Datenschutzeinstellungen sichtbar.")}
                        error={
                          script.enabled && !script.name.trim() ? t("Geben Sie dem Dienst einen Namen.") : undefined
                        }
                      >
                        <Input
                          value={script.name}
                          maxLength={120}
                          onChange={event => update({ name: event.target.value })}
                        />
                      </Field>
                      <div className={styles.pair}>
                        <Field label={t("Zweck")}>
                          <Select
                            value={script.category}
                            onChange={event => update({ category: event.target.value as ConsentScriptCategory })}
                          >
                            {scriptCategories.map(category => (
                              <option key={category} value={category}>
                                {t(categoryLabels[category])}
                              </option>
                            ))}
                          </Select>
                        </Field>
                        <Field label={t("Skriptquelle")}>
                          <Select
                            value={script.kind}
                            onChange={event => update({ kind: event.target.value === "inline" ? "inline" : "url" })}
                          >
                            <option value="url">{t("HTTPS-Adresse")}</option>
                            <option value="inline">{t("JavaScript-Code")}</option>
                          </Select>
                        </Field>
                      </div>
                      {script.kind === "url" ? (
                        <Field
                          label={t("HTTPS-Skriptadresse")}
                          error={invalidSource ? t("Geben Sie eine vollständige HTTPS-Skriptadresse ein.") : undefined}
                        >
                          <Input
                            type="url"
                            inputMode="url"
                            value={script.source}
                            maxLength={2000}
                            placeholder="https://example.com/service.js"
                            autoComplete="off"
                            spellCheck={false}
                            onChange={event => update({ source: event.target.value })}
                          />
                        </Field>
                      ) : (
                        <Field
                          label={t("JavaScript-Code")}
                          error={
                            invalidSource ? t("Geben Sie den JavaScript-Code für das aktive Skript ein.") : undefined
                          }
                          hint={t("Nur JavaScript einfügen. Die umgebenden script-Tags sind nicht erforderlich.")}
                        >
                          <Textarea
                            className={styles.code}
                            value={script.source}
                            rows={6}
                            maxLength={20000}
                            spellCheck={false}
                            onChange={event => update({ source: event.target.value })}
                          />
                        </Field>
                      )}
                      <Field
                        label={t("Ausführungskontext")}
                        hint={
                          script.context === "sandbox"
                            ? t("Separater Rahmen ohne Zugriff auf die Seite oder ihre Cookies.")
                            : t(
                                "Kann auf die öffentliche Seite und ihre Cookies zugreifen. Verwenden Sie nur Code, dem Sie vertrauen. In angemeldeten CMS-Sitzungen bleibt er aus.",
                              )
                        }
                      >
                        <Select
                          value={script.context}
                          onChange={event => update({ context: event.target.value === "page" ? "page" : "sandbox" })}
                        >
                          <option value="sandbox">{t("Isoliert")}</option>
                          <option value="page">{t("Vertrauenswürdig im Seitenkontext")}</option>
                        </Select>
                      </Field>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        )}
        <div className={styles.foot}>
          <Button size="small" disabled={scripts.length >= maxConsentScripts} onClick={addScript}>
            <Plus size={16} strokeWidth={1.8} aria-hidden="true" />
            {t("Skript hinzufügen")}
          </Button>
          {scripts.length > 1 && <span className="cms-hint">{t("Die Reihenfolge gilt je Ausführungskontext.")}</span>}
        </div>
      </SettingBlock>
    </>
  );
}
