"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import type { SiteSettings, SmtpSettings } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { StateLine } from "../admin-kit";
import { Button, Field, IconButton, Input, Notice, Select, Toggle } from "../admin-ui";
import { SettingBlock } from "./setting-parts";
import { mailReady } from "./setting-values";
import styles from "./setting-parts.module.css";

/** The outgoing servers of common mail providers, so nobody has to look up host and port. */
const providers = [
  { id: "ionos", name: "IONOS", host: "smtp.ionos.de", port: 465, secure: true },
  { id: "strato", name: "STRATO", host: "smtp.strato.de", port: 465, secure: true },
  { id: "hetzner", name: "Hetzner", host: "mail.your-server.de", port: 465, secure: true },
  { id: "gmx", name: "GMX", host: "mail.gmx.net", port: 465, secure: true },
  { id: "webde", name: "WEB.DE", host: "smtp.web.de", port: 587, secure: false },
  { id: "tonline", name: "T-Online", host: "securesmtp.t-online.de", port: 465, secure: true },
  { id: "google", name: "Google", host: "smtp.gmail.com", port: 465, secure: true },
] as const;

/**
 * Mail for new messages. The state stands first, then the account in the order in which people have it at hand:
 * provider, user name, password; from and to; and a real mail as the proof.
 */
export function MailSettings({
  settings,
  saved,
  dirty,
  onChange,
  onTest,
  testing,
  testResult,
  testError,
}: {
  settings: SiteSettings;
  saved: SiteSettings;
  /** The test always uses the saved account. */
  dirty: boolean;
  onChange: (settings: SiteSettings) => void;
  onTest: () => void;
  testing: boolean;
  testResult: string;
  testError: string;
}) {
  const { t } = useAdminLanguage();
  const [visible, setVisible] = useState(false);
  const smtp = settings.smtp;
  const set = (change: Partial<SmtpSettings>) => onChange({ ...settings, smtp: { ...smtp, ...change } });
  const provider = providers.find(entry => entry.host === smtp.host.trim().toLowerCase());
  const [own, setOwn] = useState(Boolean(smtp.host) && !provider);
  const ready = mailReady(saved) && saved.smtp.enabled;
  // Another account needs its own password: the server never sends the stored one elsewhere.
  const otherAccount =
    saved.smtp.passwordSet && !smtp.password && (smtp.host !== saved.smtp.host || smtp.user !== saved.smtp.user);
  return (
    <>
      <SettingBlock id="smtp">
        <p className={styles.state}>
          <StateLine tone={ready ? "online" : "idle"}>
            {ready
              ? t("Eingerichtet. Neue Anfragen gehen zusätzlich an {p1}.", { p1: saved.smtp.to })
              : t("Noch nicht eingerichtet. Neue Anfragen finden Sie im Bereich „Anfragen“.")}
          </StateLine>
        </p>
        <Toggle
          label={t("Neue Anfragen per E-Mail melden")}
          checked={smtp.enabled}
          onChange={enabled => set({ enabled })}
          hint={t("Die Anfrage selbst bleibt immer im Postfach dieser Verwaltung.")}
        />
      </SettingBlock>
      <SettingBlock
        id="smtp-host"
        title={t("Ihr E-Mail-Konto")}
        hint={t(
          "Die Verwaltung verschickt über das Konto, das Sie auch sonst benutzen. Die Angaben nennt Ihnen Ihr E-Mail-Anbieter.",
        )}
      >
        <Field
          label={t("E-Mail-Anbieter")}
          hint={
            provider?.id === "google"
              ? t("Google verlangt hier ein App-Passwort statt Ihres normalen Passworts.")
              : provider?.id === "gmx" || provider?.id === "webde"
                ? t(
                    "Erlauben Sie im Postfach den Zugriff über POP3 und IMAP, sonst lehnt der Anbieter die Anmeldung ab.",
                  )
                : undefined
          }
        >
          <Select
            value={own ? "other" : (provider?.id ?? "")}
            onChange={event => {
              const next = providers.find(entry => entry.id === event.target.value);
              setOwn(event.target.value === "other");
              if (next) set({ host: next.host, port: next.port, secure: next.secure });
              else if (provider) set({ host: "" });
            }}
          >
            <option value="" disabled>
              {t("Bitte wählen")}
            </option>
            {providers.map(entry => (
              <option value={entry.id} key={entry.id}>
                {entry.name}
              </option>
            ))}
            <option value="other">{t("Anderer Anbieter")}</option>
          </Select>
        </Field>
        {own && (
          <>
            <div className={styles.pair} data-split="server">
              <Field label={t("SMTP-Server")}>
                <Input
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={smtp.host}
                  placeholder="smtp.ihre-domain.de"
                  onChange={event => set({ host: event.target.value })}
                />
              </Field>
              <Field label="Port">
                <Input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="65535"
                  value={smtp.port || ""}
                  onChange={event => set({ port: Number(event.target.value) })}
                />
              </Field>
            </div>
            <Toggle
              label={t("Direkte TLS-Verbindung")}
              checked={smtp.secure}
              onChange={secure => set({ secure })}
              hint={t("Üblicherweise für Port 465. Bei Port 587 wird STARTTLS verwendet.")}
            />
          </>
        )}
        <div className={styles.pair} data-setting="smtp-user">
          <Field label={t("Benutzername")}>
            <Input
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              value={smtp.user}
              placeholder="name@ihre-domain.de"
              onChange={event => set({ user: event.target.value })}
            />
          </Field>
          <Field
            label={t("SMTP-Passwort")}
            hint={
              otherAccount
                ? t("Für dieses Konto bitte neu eingeben.")
                : saved.smtp.passwordSet
                  ? t("Passwort gespeichert. Leer lassen, um es beizubehalten.")
                  : t("Noch kein Passwort hinterlegt.")
            }
          >
            <span className="cms-password">
              <Input
                type={visible ? "text" : "password"}
                autoComplete="new-password"
                value={smtp.password || ""}
                onChange={event => set({ password: event.target.value })}
              />
              <IconButton
                label={visible ? t("SMTP-Passwort verbergen") : t("SMTP-Passwort anzeigen")}
                onClick={() => setVisible(!visible)}
              >
                {visible ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
              </IconButton>
            </span>
          </Field>
        </div>
      </SettingBlock>
      <SettingBlock id="smtp-from" title={t("Absender und Empfänger")}>
        <div className={styles.pair}>
          <Field label={t("Absender-Adresse")} hint={t("Meist dieselbe Adresse wie der Benutzername.")}>
            <Input
              type="email"
              autoComplete="off"
              value={smtp.from}
              placeholder={smtp.user.includes("@") ? smtp.user : undefined}
              onFocus={() => {
                if (!smtp.from && /^\S+@\S+\.\S+$/.test(smtp.user)) set({ from: smtp.user });
              }}
              onChange={event => set({ from: event.target.value })}
            />
          </Field>
          <Field label={t("Empfängeradresse für Benachrichtigungen")} hint={t("Hier kommen neue Anfragen an.")}>
            <Input
              type="email"
              autoComplete="off"
              value={smtp.to}
              onChange={event => set({ to: event.target.value })}
            />
          </Field>
        </div>
      </SettingBlock>
      <SettingBlock
        id="smtp-test"
        title={t("Verbindung prüfen")}
        hint={
          saved.smtp.to
            ? t("Schickt eine echte E-Mail an {p1}. Sehen Sie danach auch im Spam-Ordner nach.", {
                p1: saved.smtp.to,
              })
            : t("Schickt eine echte E-Mail an die Empfängeradresse.")
        }
      >
        <div className={styles.actions}>
          <Button
            busy={testing}
            disabled={dirty || !saved.smtp.to || !saved.smtp.host || !saved.smtp.enabled}
            onClick={onTest}
          >
            {t("Test-E-Mail senden")}
          </Button>
          {dirty && <span className="cms-hint">{t("Sichern Sie zuerst Ihre Änderungen.")}</span>}
        </div>
        {testResult && <Notice tone="success">{t(testResult)}</Notice>}
        {testError && <Notice tone="error">{t(testError)}</Notice>}
      </SettingBlock>
    </>
  );
}
