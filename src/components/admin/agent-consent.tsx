"use client";
import type React from "react";
import { useState } from "react";
import { MCP_LIFETIMES, MCP_SCOPE_LABELS, type McpLifetime, type McpScope } from "@/lib/agents/model";
import type { AgentConsentView } from "@/lib/agents/oauth";
import { AdminLanguageSwitch, useAdminLanguage } from "./admin-language";
import { Button, Field, Input, Notice, Select, ShieldCheck, Toggle } from "./admin-ui";
import styles from "./agent-consent.module.css";

function Frame({ siteName = "Website", accentStyle, children }: { siteName?: string; accentStyle?: Record<string, string>; children: React.ReactNode }) {
  const { t } = useAdminLanguage();
  return <main className="cms-root cms-login cms-app--glass" data-scheme="auto" style={accentStyle as React.CSSProperties | undefined}>
    <span className="cms-login-brand">{siteName} <span>CMS</span><span className="cms-brand-sub">{t("Verwaltung")}</span></span>
    <AdminLanguageSwitch className="cms-login-language" />
    <section className={`cms-login-panel ${styles.panel}`}>
      <div className="cms-login-mark"><ShieldCheck size={27} strokeWidth={1.4} /></div>
      {children}
    </section>
  </main>;
}

/** A message instead of the consent: a client or redirect address that cannot be trusted, or the hop that brings the session cookie along. */
export function AgentConsentNotice({ siteName, accentStyle, message, detail, continueUrl }: { siteName?: string; accentStyle?: Record<string, string>; message?: string; detail?: string; continueUrl?: string }) {
  const { t } = useAdminLanguage();
  return <Frame siteName={siteName} accentStyle={accentStyle}>
    <h1>{t("KI-Agent verbinden")}</h1>
    {message ? <Notice tone="error">{t(message)}{detail && <><br /><small lang="en">{detail}</small></>}</Notice> : <p>{t("Die Freigabe wird geöffnet …")}</p>}
    {continueUrl ? <a className="cms-text-link" href={continueUrl}>{t("Weiter zur Freigabe")}</a> : <a className="cms-text-link" href="/admin/agents">{t("Zu „KI & Agenten“")}</a>}
  </Frame>;
}

/** Consent of the CMS owner for an OAuth client (claude.ai and others): scopes, lifetime and name, as in the key dialog. */
export function AgentConsent({ view, accentStyle }: { view: AgentConsentView; accentStyle?: Record<string, string> }) {
  const { t } = useAdminLanguage();
  const [scopes, setScopes] = useState(() => new Set(view.scopes.filter(entry => entry.checked).map(entry => entry.scope)));
  const [lifetime, setLifetime] = useState<McpLifetime>(view.lifetime);
  const [label, setLabel] = useState(view.label);
  const [busy, setBusy] = useState<"approve" | "deny" | null>(null);
  const [error, setError] = useState("");
  const [leaving, setLeaving] = useState(false);
  const differentHosts = Boolean(view.client.metadataHost && !view.redirect.loopback && view.client.metadataHost !== view.redirect.host);
  function toggle(scope: McpScope, on: boolean) {
    const next = new Set(scopes);
    if (on) { next.add(scope); if (scope === "presentations:write") next.add("presentations:read"); }
    else { next.delete(scope); if (scope === "presentations:read") next.delete("presentations:write"); }
    setScopes(next);
  }
  async function decide(decision: "approve" | "deny") {
    setBusy(decision); setError("");
    try {
      const response = await fetch("/api/admin/agents/authorize", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ params: view.params, proof: view.proof, decision, ...(decision === "approve" ? { scopes: [...scopes], lifetime, label } : {}) }) });
      const result = await response.json().catch(() => ({})) as { redirect?: string; error?: string };
      if (response.status === 401) { window.location.assign("/admin/login?next=" + encodeURIComponent(window.location.pathname + window.location.search)); return; }
      if (!response.ok || typeof result.redirect !== "string") throw new Error(result.error || "Die Freigabe konnte nicht gespeichert werden. Bitte erneut versuchen.");
      setLeaving(true);
      window.location.assign(result.redirect);
    } catch (problem) {
      setError(problem instanceof TypeError ? "Die Verbindung konnte nicht hergestellt werden. Bitte prüfen Sie Ihr Netz und versuchen Sie es erneut." : (problem as Error).message);
      setBusy(null);
    }
  }
  return <Frame siteName={view.siteName} accentStyle={accentStyle}>
    <h1>{t("KI-Agent verbinden")}</h1>
    <p>{t("{client} möchte mit den unten gewählten Rechten auf das CMS von {site} zugreifen.", { client: view.client.name, site: view.siteName })}</p>
    <dl className={styles.facts}>
      <div><dt>{t("Weiterleitung an")}</dt><dd><strong className={styles.host}>{view.redirect.host}</strong><code className={styles.uri}>{view.redirect.uri}</code></dd></div>
      <div><dt>{t("Anwendung")}</dt><dd>{view.client.name}<small>{view.client.kind === "manual" ? t("Im CMS angelegte OAuth-App") : view.client.metadataHost ? t("Angaben geladen von {0}", { 0: view.client.metadataHost }) : t("Selbst registriert, Angaben nicht geprüft")}</small></dd></div>
    </dl>
    {view.redirect.loopback && <Notice tone="error">{t("Die Freigabe geht an ein Programm auf diesem Gerät ({0}). Erlauben Sie sie nur, wenn Sie die Verbindung gerade selbst gestartet haben.", { 0: view.redirect.host })}</Notice>}
    {differentHosts && <Notice tone="error">{t("Kennung ({0}) und Weiterleitung ({1}) gehören zu verschiedenen Adressen. Erlauben Sie die Freigabe nur, wenn Sie beiden vertrauen.", { 0: view.client.metadataHost!, 1: view.redirect.host })}</Notice>}
    <form className={styles.form} onSubmit={event => { event.preventDefault(); void decide("approve"); }}>
      <fieldset className={styles.scopes}>
        <legend>{t("Erlaubte Rechte")}</legend>
        {view.scopes.map(entry => <Toggle key={entry.scope} label={t(MCP_SCOPE_LABELS[entry.scope])} checked={scopes.has(entry.scope)} disabled={entry.locked || !view.canApprove || busy !== null} onChange={on => toggle(entry.scope, on)} />)}
      </fieldset>
      <Field label={t("Name unter „KI & Agenten“")}><Input value={label} maxLength={80} required disabled={!view.canApprove} onChange={event => setLabel(event.target.value)} /></Field>
      <Field label={t("Gültigkeit")}><Select value={lifetime} disabled={!view.canApprove} onChange={event => setLifetime(event.target.value as McpLifetime)}>
        {MCP_LIFETIMES.map(value => <option key={value} value={value}>{value === "endless" ? t("Endless – ohne Ablauf") : `${value} ${value === "1" ? t("Tag") : t("Tage")}`}</option>)}
      </Select></Field>
      <p className={styles.note}>{t("Die Verbindung erscheint unter „KI & Agenten“ und lässt sich dort jederzeit widerrufen. Der Agent arbeitet in Entwürfen; veröffentlicht wird weiterhin im CMS.")}</p>
      {!view.canApprove && <Notice tone="error">{t("Nur der Inhaber kann Agenten verbinden. Melden Sie sich mit dem Inhaber-Zugang an oder lehnen Sie ab.")}</Notice>}
      {error && <Notice tone="error">{t(error)}</Notice>}
      {leaving && <Notice tone="success">{t("Weiter zu {0} …", { 0: view.redirect.host })}</Notice>}
      <div className={styles.actions}>
        <Button type="submit" variant="primary" busy={busy === "approve"} disabled={!view.canApprove || busy !== null || leaving || !label.trim()}>{t("Zugriff erlauben")}</Button>
        <Button type="button" busy={busy === "deny"} disabled={busy !== null || leaving} onClick={() => void decide("deny")}>{t("Ablehnen")}</Button>
      </div>
    </form>
  </Frame>;
}
