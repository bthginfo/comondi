"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { SecondFactorForm } from "./second-factor";
import type { MediaAsset, SiteConfig, SiteLanguage, SiteSettings } from "@/lib/types";
import type { MediaActions } from "./media-manager";
import { Button, Eye, EyeOff, Field, Input, Notice, Select, ShieldCheck, api, errorMessage } from "./admin-ui";
import { useConfirmed } from "./admin-kit";
import { ThemeEditor } from "./theme-editor";
import { ConsentPreview, ConsentSettings } from "./consent-settings";
import { useAdminLanguage } from "@/components/admin/admin-language";
import { WorkspaceAppSettings } from "@/components/workspace-app/workspace-app-settings";
import { settingFields } from "@/lib/admin-settings-search";
import { equal } from "@/lib/publication-changes";
import { viewAddress } from "@/lib/workspace-views";
import { BrandIconSettings } from "./brand-icon-settings";
import { CMS_SCHEME_EVENT, CmsSchemeSetting, readCmsScheme, type CmsScheme } from "./cms-scheme";
import { reachField } from "./command/reach";
import { ownerSettingTabs, settingTabs, type SettingTab } from "./setting-tabs";
import { Area, AreaHead, SINGLE_PANE, UndoHint, useMedia, useUndo } from "./area/area";
import { DataSettings } from "./area/setting-data";
import { DesignPreview } from "./area/setting-design";
import { SettingList, type SettingLink } from "./area/setting-list";
import { MailSettings } from "./area/setting-mail";
import { ModuleSettings } from "./area/setting-modules";
import { NavigationSettings, type ConfigChange } from "./area/setting-navigation";
import { SaveBar, Setting, SettingBlock, SettingTopic, SitePreview } from "./area/setting-parts";
import { changedSettings, keepTyped, openSettings, settingValue } from "./area/setting-values";
import { ContactPreview, ContactSettings, GeneralSettings, type FieldChange } from "./area/setting-website";
import { useStep } from "./area/use-step";
import styles from "./site-settings.module.css";

const settingTab = (value: unknown) => settingTabs.find(tab => tab.id === value)?.id;

/**
 * The settings: a list with what is set, and one subject. Side by side on a wide screen; on a phone the list comes
 * first and a subject opens in its place, with its own address and the way back. Nothing is saved while typing: one bar
 * at the lower edge saves everything that was changed, whichever subject it belongs to.
 */
export function SiteSettingsPanel({
  onOpenDesign,
  initialTab = "general",
  onOpenCommerce,
  contentOnly = false,
  savedClubManagementEnabled = false,
  onExport,
  config,
  savedConfig,
  settings,
  onConfigChange,
  onSaveConfig,
  configDirty,
  configBusy,
  onSaveSettings,
  onDirtyChange,
  onStartTour,
  media,
  onUpload,
}: {
  media?: MediaAsset[];
  onUpload?: MediaActions["onUpload"];
  onOpenDesign?: () => void;
  initialTab?: SettingTab;
  onOpenCommerce?: () => void;
  contentOnly?: boolean;
  savedPublishingEnabled?: boolean;
  savedAiEnabled?: boolean;
  savedSocialEnabled?: boolean;
  savedFlyerEnabled?: boolean;
  savedPresentationEnabled?: boolean;
  savedClubManagementEnabled?: boolean;
  onExport?: () => void;
  config: SiteConfig;
  /** The draft as it is stored. Without it, what stood here when nothing was unsaved counts as stored. */
  savedConfig?: SiteConfig;
  settings: SiteSettings;
  onConfigChange: (config: SiteConfig) => void;
  onSaveConfig: () => Promise<void>;
  configDirty: boolean;
  configBusy: boolean;
  onSaveSettings: (settings: SiteSettings) => Promise<SiteSettings>;
  onDirtyChange: (dirty: boolean) => void;
  onStartTour?: () => void;
}) {
  const { t, language } = useAdminLanguage();
  const single = useMedia(SINGLE_PANE);
  const tabs = useMemo(
    () => settingTabs.map(tab => tab.id).filter(id => !contentOnly || !ownerSettingTabs.has(id)),
    [contentOnly],
  );
  const [step, go] = useStep("tab", single, initialTab === "general" ? null : initialTab);
  const chosen = settingTab(step);
  const current: SettingTab | null = chosen && tabs.includes(chosen) ? chosen : single ? null : "general";
  const root = useRef<HTMLDivElement>(null);

  /* ---------- What is typed and what is stored ---------- */
  const [local, setLocal] = useState(settings);
  /** What the fields were last filled with or sent as. Whatever differs from it was typed since. */
  const filled = useRef(settings);
  const adopt = useCallback((next: SiteSettings) => {
    const before = filled.current;
    if (before === next) return;
    filled.current = next;
    setLocal(now => keepTyped(now, before, next));
  }, []);
  useEffect(() => adopt(settings), [settings, adopt]);
  const [lastSaved, setLastSaved] = useState(config);
  if (!savedConfig && !configDirty && lastSaved !== config) setLastSaved(config);
  const stored = savedConfig ?? lastSaved;
  const settingsDirty = !equal(local, settings);
  const changed = useMemo(
    () => changedSettings(config, configDirty ? stored : config, local, settings),
    [config, configDirty, stored, local, settings],
  );
  const websiteChanged = configDirty && changedSettings(config, stored, settings, settings).length > 0;
  // The frame forgets the mark with every step of the history, so it is renewed with every subject.
  useEffect(() => {
    onDirtyChange(settingsDirty);
    return () => onDirtyChange(false);
  }, [settingsDirty, current, onDirtyChange]);

  const [busy, setBusy] = useState(false);
  const [saved, confirmSaved] = useConfirmed();
  const [fault, setFault] = useState<{ field?: string; text: string } | null>(null);
  const [saving, setSaving] = useState<"asked" | "sent" | null>(null);
  const { entry: undo, show: showUndo, close: closeUndo } = useUndo();
  const updateLocal = (next: SiteSettings) => {
    setFault(null);
    setLocal(next);
  };

  // Every change starts from what stands there now, also one that comes later: an undo keeps what was written since.
  const latest = useRef({ config, onConfigChange });
  useLayoutEffect(() => {
    latest.current = { config, onConfigChange };
  });
  const changeConfig = useCallback<ConfigChange>(make => {
    const next = make(latest.current.config);
    latest.current.config = next;
    latest.current.onConfigChange(next);
  }, []);
  const field = useCallback<FieldChange>(
    (key, value) => changeConfig(now => ({ ...now, [key]: typeof value === "function" ? value(now[key]) : value })),
    [changeConfig],
  );

  /* ---------- Moving around ---------- */
  const listPosition = useRef(0);
  const open = useCallback(
    (tab: SettingTab, field?: string) => {
      if (!tabs.includes(tab)) return;
      if (single && !current) listPosition.current = window.scrollY;
      go(tab);
      const entry = field && settingFields.find(item => item.id === field && item.tab === tab);
      if (entry) reachField({ id: entry.id, label: t(entry.label) });
    },
    [tabs, single, current, go, t],
  );
  const openRef = useRef(open);
  openRef.current = open;
  // Somebody was sent to a subject while the settings were already open: tour, help, search of the workspace.
  useEffect(() => {
    const select = (value: unknown) => {
      const tab = settingTab(value);
      if (tab) openRef.current(tab);
    };
    const onTourSettings = (event: Event) => select((event as CustomEvent).detail);
    select(document.querySelector<HTMLElement>(".cms-app")?.dataset.tourSettings);
    window.addEventListener("hp:tour-settings", onTourSettings);
    return () => window.removeEventListener("hp:tour-settings", onTourSettings);
  }, []);
  const sentTo = useRef(initialTab);
  useEffect(() => {
    if (sentTo.current === initialTab) return;
    sentTo.current = initialTab;
    openRef.current(initialTab);
  }, [initialTab]);
  // Beside the list the address follows the subject without a step of its own.
  useEffect(() => {
    if (single || !current) return;
    const address = viewAddress("settings", { tab: current });
    if (window.location.pathname === "/admin" && window.location.pathname + window.location.search !== address)
      window.history.replaceState(null, "", address);
  }, [single, current]);
  const shown = useRef(current);
  useLayoutEffect(() => {
    const before = shown.current;
    if (before === current) return;
    shown.current = current;
    setFault(null);
    if (!single) {
      if (before) window.scrollTo({ top: 0, behavior: "instant" });
      return;
    }
    window.scrollTo({ top: current ? 0 : listPosition.current, behavior: "instant" });
    const target = current ? "[data-topic-title]" : `[data-area="${before}"]`;
    root.current?.querySelector<HTMLElement>(target)?.focus({ preventScroll: true });
  }, [current, single]);

  /* ---------- What the list says ---------- */
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const [scheme, setScheme] = useState<CmsScheme>("auto");
  useEffect(() => {
    const read = () => setScheme(readCmsScheme());
    read();
    window.addEventListener(CMS_SCHEME_EVENT, read);
    return () => window.removeEventListener(CMS_SCHEME_EVENT, read);
  }, []);
  const [twoSteps, setTwoSteps] = useState<boolean>();
  useEffect(() => {
    if (contentOnly) return;
    api<{ enabled: boolean }>("/api/admin/second-factor").then(
      status => setTwoSteps(status.enabled),
      () => undefined,
    );
  }, [contentOnly]);
  const values = Object.fromEntries(
    tabs.map(id => [id, settingValue(id, { config, settings: local, now, language, scheme, twoSteps }, t)]),
  ) as Partial<Record<SettingTab, string>>;
  const links: SettingLink[] =
    single && !contentOnly
      ? [
          { id: "team", title: t("Team & Zugänge"), href: viewAddress("team") },
          { id: "agents", title: t("KI & Agenten"), href: viewAddress("agents") },
          { id: "security", title: t("Sicherheit"), href: viewAddress("security") },
        ]
      : [];
  const missing = openSettings(config, settings, !contentOnly);

  /* ---------- Saving ---------- */
  async function saveSettings() {
    let place: { tab: SettingTab; field: string } | undefined;
    try {
      place = { tab: "general", field: "site-url" };
      if (local.siteUrl && !/^https?:\/\//.test(local.siteUrl))
        throw new Error("Bitte geben Sie die vollständige Website-Adresse mit https:// an.");
      place = { tab: "data", field: "retention" };
      if (!Number.isInteger(local.retentionDays) || local.retentionDays < 7 || local.retentionDays > 3650)
        throw new Error("Bitte wählen Sie für die Aufbewahrung der Anfragen 7 bis 3650 Tage.");
      place = undefined;
      const before = filled.current;
      filled.current = local;
      try {
        adopt(await onSaveSettings(local));
      } catch (error) {
        filled.current = before;
        throw error;
      }
      return true;
    } catch (error) {
      if (place) open(place.tab, place.field);
      setFault({ field: place?.field, text: errorMessage(error) });
      return false;
    }
  }
  async function save() {
    if (busy) return;
    setFault(null);
    setBusy(true);
    if (!settingsDirty || (await saveSettings())) {
      if (websiteChanged) {
        setSaving("asked");
        await onSaveConfig();
        setSaving("sent");
        return;
      }
      confirmSaved();
    }
    setBusy(false);
  }
  // The frame answers with the stored draft; only what is really stored is confirmed.
  useEffect(() => {
    if (saving !== "sent" || configBusy) return;
    setSaving(null);
    setBusy(false);
    if (!configDirty) confirmSaved();
  }, [saving, configBusy, configDirty, confirmSaved]);
  function discard() {
    setFault(null);
    if (websiteChanged) onConfigChange(stored);
    filled.current = settings;
    setLocal(settings);
  }

  const [testing, setTesting] = useState(false);
  const [test, setTest] = useState({ result: "", error: "" });
  async function testEmail() {
    setTesting(true);
    setTest({ result: "", error: "" });
    try {
      const result = await api<{ ok: boolean; message: string }>("/api/admin/settings/test", {
        method: "POST",
        body: JSON.stringify({ to: settings.smtp.to }),
      });
      setTest({ result: result.message || "Die Test-E-Mail wurde versendet.", error: "" });
    } catch (error) {
      setTest({ result: "", error: errorMessage(error) });
    } finally {
      setTesting(false);
    }
  }
  const [bannerLanguage, setBannerLanguage] = useState<SiteLanguage>(language);

  const faultAt = (id: string) => (fault?.field === id ? t(fault.text) : undefined);
  const title = t(settingTabs.find(tab => tab.id === current)?.title ?? "Einstellungen");
  const topic = { title, onBack: single ? () => go(null) : undefined };

  return (
    <Area ref={root} className={`cms-settings-page ${styles.page}`} data-topic={(single && current) || undefined}>
      {!(single && current) && (
        <AreaHead title={t("Einstellungen")}>
          <p>
            {missing.length ? (
              <>
                {t("Noch offen:")}{" "}
                {missing.map((item, index) => (
                  <span key={item.field}>
                    {index > 0 && ", "}
                    <button type="button" onClick={() => open(item.tab, item.field)}>
                      {t(item.label)}
                    </button>
                  </span>
                ))}
              </>
            ) : (
              t("Alles Nötige ist eingetragen.")
            )}
          </p>
        </AreaHead>
      )}
      <div className={styles.layout}>
        {!(single && current) && (
          <div className={styles.list}>
            <SettingList
              tabs={tabs}
              current={current}
              values={values}
              swatches={[config.theme.primary, config.theme.accent, config.theme.background]}
              changed={changed}
              links={links}
              single={single}
              onSelect={open}
            />
          </div>
        )}
        <div className={styles.topic}>
          {current === "general" && (
            <SettingTopic
              {...topic}
              intro={t("Name und Adresse Ihrer Website.")}
              aside={<SitePreview caption={t("So beginnt Ihre Startseite auf dem Handy.")} />}
            >
              <GeneralSettings
                config={config}
                onChange={field}
                siteUrl={local.siteUrl}
                onSiteUrl={contentOnly ? undefined : siteUrl => updateLocal({ ...local, siteUrl })}
                siteUrlError={faultAt("site-url")}
                media={media}
                onUpload={onUpload}
              />
            </SettingTopic>
          )}
          {current === "contact" && (
            <SettingTopic
              {...topic}
              intro={t("Steht in Kontaktbereichen und am Seitenende. Google liest dieselben Angaben.")}
              aside={<ContactPreview config={config} />}
            >
              <ContactSettings config={config} onChange={field} onRemoved={showUndo} />
            </SettingTopic>
          )}
          {current === "navigation" && (
            <SettingTopic {...topic} wide intro={t("Menü und Seitenende stehen auf jeder Seite.")}>
              <NavigationSettings config={config} onChange={changeConfig} onRemoved={showUndo} onOpen={open} />
            </SettingTopic>
          )}
          {current === "design" && (
            <SettingTopic {...topic} intro={t("Farben, Schriften und Stil gelten für die ganze Website.")}>
              <SettingBlock id="design">
                <DesignPreview config={config} onOpen={onOpenDesign} />
              </SettingBlock>
              <details className={styles.more} open={!onOpenDesign} data-setting="radius">
                <summary>
                  {t("Farben je Entwurf, Grundschrift und Ecken")}
                  <ChevronDown size={18} strokeWidth={1.8} aria-hidden="true" />
                </summary>
                <SettingBlock>
                  <Field label={t("Grundschrift")}>
                    <Select
                      value={config.theme.font}
                      onChange={event =>
                        field("theme", { ...config.theme, font: event.target.value as SiteConfig["theme"]["font"] })
                      }
                    >
                      <option value="manrope">Manrope</option>
                      <option value="dm-sans">DM Sans</option>
                    </Select>
                  </Field>
                  <Field label={t("Eckenradius: {0} px", { 0: config.theme.radius })}>
                    <input
                      type="range"
                      className="cms-range"
                      min="0"
                      max="32"
                      step="2"
                      value={config.theme.radius}
                      onChange={event => field("theme", { ...config.theme, radius: Number(event.target.value) })}
                    />
                  </Field>
                </SettingBlock>
                <ThemeEditor config={config} onChange={onConfigChange} />
              </details>
            </SettingTopic>
          )}
          {current === "modules" && (
            <SettingTopic
              {...topic}
              intro={t(
                "Schalten Sie ein, was Sie brauchen. Ausgeschaltetes verschwindet aus dem Menü, Ihre Daten bleiben.",
              )}
            >
              <ModuleSettings
                config={config}
                savedConfig={stored}
                onConfigChange={onConfigChange}
                onOpenCommerce={onOpenCommerce}
              />
            </SettingTopic>
          )}
          {current === "privacy" && (
            <SettingTopic
              {...topic}
              intro={t("Was Ihre Website fragt, bevor sie etwas misst oder von anderen Anbietern lädt.")}
              aside={<ConsentPreview config={config} language={bannerLanguage} />}
            >
              <ConsentSettings
                config={config}
                onChange={changeConfig}
                copyLanguage={bannerLanguage}
                onCopyLanguage={setBannerLanguage}
                onRemoved={showUndo}
              />
            </SettingTopic>
          )}
          {current === "email" && (
            <SettingTopic
              {...topic}
              intro={t("Damit Sie von neuen Anfragen erfahren, auch wenn die Verwaltung zu ist.")}
            >
              <MailSettings
                settings={local}
                saved={settings}
                dirty={settingsDirty}
                onChange={updateLocal}
                onTest={() => void testEmail()}
                testing={testing}
                testResult={test.result}
                testError={test.error}
              />
            </SettingTopic>
          )}
          {current === "app" && (
            <SettingTopic {...topic} intro={t("Wie die Verwaltung auf diesem Gerät aussieht und sich meldet.")}>
              <Setting id="scheme">
                <CmsSchemeSetting />
              </Setting>
              <div className="cms-workspace-app-settings" data-setting="push">
                <WorkspaceAppSettings scope="cms" language={language} onRestartTour={onStartTour} />
              </div>
              <Setting id="icons">
                <BrandIconSettings language={language} showMember={savedClubManagementEnabled} />
              </Setting>
            </SettingTopic>
          )}
          {current === "data" && (
            <SettingTopic
              {...topic}
              intro={t("Wo Ihre Daten liegen, wie lange sie bleiben und wie Sie sie mitnehmen.")}
            >
              <DataSettings
                settings={local}
                saved={settings}
                onChange={updateLocal}
                error={faultAt("retention")}
                onExport={onExport}
              />
            </SettingTopic>
          )}
          {current === "security" && (
            <SettingTopic {...topic} intro={t("Womit Sie sich in dieser Verwaltung anmelden.")}>
              <Setting id="password">
                <PasswordForm />
              </Setting>
              <Setting id="second-factor">
                <SecondFactorForm />
              </Setting>
            </SettingTopic>
          )}
        </div>
      </div>
      <SaveBar
        shown={changed.length > 0 || busy || saved}
        where={changed.map(id => t(settingTabs.find(tab => tab.id === id)!.title)).join(", ")}
        busy={busy}
        done={saved}
        error={fault ? t(fault.text) : undefined}
        onSave={() => void save()}
        onDiscard={discard}
      />
      <div className={styles.undo} data-raised={changed.length > 0 || busy || saved || undefined}>
        <UndoHint entry={undo} onClose={closeUndo} />
      </div>
    </Area>
  );
}

function PasswordForm() {
  const { t } = useAdminLanguage();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [agentKeysEnded, setAgentKeysEnded] = useState(0);
  async function save() {
    setError("");
    setSuccess(false);
    if (!currentPassword) {
      setError("Bitte geben Sie Ihr aktuelles Passwort ein.");
      return;
    }
    if (newPassword.length < 12) {
      setError("Das neue Passwort muss mindestens 12 Zeichen enthalten.");
      return;
    }
    if (newPassword !== confirmation) {
      setError("Die neuen Passwörter stimmen nicht überein.");
      return;
    }
    setBusy(true);
    try {
      const result = await api<{ agentKeysEnded?: number }>("/api/admin/password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setAgentKeysEnded(result?.agentKeysEnded ?? 0);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmation("");
      setSuccess(true);
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      className="cms-form-section"
      data-help="password-form"
      method="post"
      noValidate
      onSubmit={event => {
        event.preventDefault();
        void save();
      }}
    >
      <h3>{t("Passwort ändern")}</h3>
      <Field label={t("Aktuelles Passwort")}>
        <Input
          type={visible ? "text" : "password"}
          autoComplete="current-password"
          required
          value={currentPassword}
          onChange={event => setCurrentPassword(event.target.value)}
        />
      </Field>
      <Field
        label={t("Neues Passwort")}
        hint={t("Mindestens 12 Zeichen. Eine längere, gut merkbare Wortfolge eignet sich gut.")}
      >
        <Input
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          required
          minLength={12}
          value={newPassword}
          onChange={event => setNewPassword(event.target.value)}
        />
      </Field>
      <Field label={t("Neues Passwort wiederholen")}>
        <Input
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          required
          minLength={12}
          value={confirmation}
          onChange={event => setConfirmation(event.target.value)}
        />
      </Field>
      <div className="cms-row">
        <Button
          type="submit"
          variant="primary"
          busy={busy}
          disabled={!currentPassword || !newPassword || !confirmation}
        >
          <ShieldCheck size={16} aria-hidden="true" />
          {t("Passwort ändern")}
        </Button>
        <Button onClick={() => setVisible(!visible)} variant="quiet">
          {visible ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
          {visible ? t("Passwörter verbergen") : t("Passwörter anzeigen")}
        </Button>
      </div>
      {error && <Notice tone="error">{t(error)}</Notice>}
      {success && (
        <Notice tone="success">
          {t("Das Passwort wurde geändert.")}
          {agentKeysEnded > 0
            ? " " +
              t(
                "Alle KI-Verbindungen und API-Schlüssel wurden getrennt. Verbinden Sie Ihre KI bei Bedarf unter „KI & Agenten“ neu.",
              )
            : ""}
        </Notice>
      )}
    </form>
  );
}
