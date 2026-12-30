"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Copy, Pause, Plus } from "lucide-react";
import type { McpKeyView, McpWorkspace } from "@/lib/agents/model";
import type { OAuthAppSummary } from "@/lib/agents/oauth";
import { AGENT_PROVIDERS, type AgentProviderId } from "@/lib/agents/providers";
import { useAdminLanguage } from "../admin-language";
import { StateLine, announce } from "../admin-kit";
import { Button, IconButton, api, errorMessage } from "../admin-ui";
import { Area, AreaHead, MoreMenu, UndoHint, useUndo } from "../area/area";
import { SidePanel } from "../area/side-panel";
import { useSiteContent } from "../area/site-context";
import { countWord } from "../area/words";
import { AppForm } from "./app-panel";
import { ConnectSteps } from "./connect-steps";
import { Developers, type Apps } from "./developers";
import { NewKey } from "./key-panel";
import { ProgramList } from "./program-list";
import styles from "./connections.module.css";

const API = "/api/admin/agents";
type Known = { data: McpWorkspace; apps: Apps | null };
type Panel = { kind: "key" } | { kind: "app"; app?: OAuthAppSummary; suggestion?: string };
/** What the last visit showed, so the page stands there at once; it is read again every time. */
let known: Known | undefined;

const anchor = () => decodeURIComponent(window.location.hash.slice(1));
const providerIn = (id: string) => AGENT_PROVIDERS.find(entry => entry.id === id)?.id;
const isLive = (key: McpKeyView) => key.status === "active" || key.status === "paused";

/**
 * Which AI may work on this website. With nothing connected the way in comes first, otherwise the programs that have
 * access. Addresses: /admin/agents#claude, #chatgpt, #gemini, #copilot, #entwickler and #verbunden. No polling: the
 * data is read again when the page becomes visible, for example after the permission in another tab.
 */
export function Connections() {
  const { t, language } = useAdminLanguage();
  const content = useSiteContent()?.content;
  const site = content?.config.name || t("Ihre Website");
  const [state, setState] = useState(known);
  const [failure, setFailure] = useState("");
  const [provider, setProvider] = useState<AgentProviderId>(() => providerIn(anchor()) ?? "claude");
  const [adding, setAdding] = useState(false);
  const [developers, setDevelopers] = useState(false);
  const [panel, setPanel] = useState<Panel>();
  const [switching, setSwitching] = useState(false);
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());
  const { entry: hint, show, close } = useUndo();
  const alive = useRef(true);
  const readAt = useRef(0);

  const load = useCallback(async () => {
    try {
      const [workspace, apps] = await Promise.all([
        api<{ result: McpWorkspace }>(API),
        api<{ result: Apps }>(`${API}/apps`).catch(() => null),
      ]);
      const before = known?.data.keys;
      known = { data: workspace.result, apps: apps?.result ?? null };
      readAt.current = Date.now();
      if (!alive.current) return;
      if (before)
        setFresh(
          new Set(workspace.result.keys.filter(key => !before.some(old => old.id === key.id)).map(key => key.id)),
        );
      setState(known);
      setFailure("");
    } catch (reason) {
      if (alive.current) setFailure(errorMessage(reason, t));
    }
  }, [t]);
  useEffect(() => {
    alive.current = true;
    void load();
    const visible = () => {
      if (document.visibilityState === "visible" && Date.now() - readAt.current > 5000) void load();
    };
    document.addEventListener("visibilitychange", visible);
    return () => {
      alive.current = false;
      document.removeEventListener("visibilitychange", visible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- read when the page opens and when it is seen again
  }, []);

  // A link to a part of the page: once the data is there, and whenever the anchor changes.
  const ready = Boolean(state);
  useEffect(() => {
    if (!ready) return;
    const go = () => {
      const id = anchor();
      const chosen = providerIn(id);
      if (chosen) setProvider(chosen);
      if (chosen === "entwickler") setDevelopers(true);
      else if (chosen) setAdding(true);
      if (chosen || id === "verbunden")
        requestAnimationFrame(() =>
          document
            .getElementById(id === "verbunden" || id === "entwickler" ? id : "verbinden")
            ?.scrollIntoView({ block: "start" }),
        );
    };
    go();
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, [ready]);

  const data = state?.data;
  const live = data?.keys.filter(isLive).reverse() ?? [];
  const ended = data?.keys.filter(key => !isLive(key)).reverse() ?? [];
  const endpoint = data?.endpoint ?? "https://…/api/mcp";

  const send = <T,>(payload: Record<string, unknown>, path = "") =>
    api<{ result: T }>(API + path, { method: "POST", body: JSON.stringify(payload) }).then(answer => answer.result);
  /** The settings and keys are saved with the version they were read in. */
  const change = <T,>(payload: Record<string, unknown>) =>
    send<T>({ ...payload, baseRevision: known?.data.revision ?? 0 });

  async function allow(enabled: boolean) {
    setSwitching(true);
    try {
      await change({ action: "settings", enabled });
      await load();
      if (enabled) announce(t("Der Zugang ist eingeschaltet."));
      else
        show(
          t("Der Zugang ist aus. Keine KI liest oder schreibt hier noch etwas."),
          () => void allow(true),
          false,
          t("Wieder einschalten"),
        );
    } catch (reason) {
      show(errorMessage(reason, t), undefined, true);
    } finally {
      setSwitching(false);
    }
  }
  async function revoke(payload: Record<string, unknown>, path = "") {
    try {
      await (path ? send(payload, path) : change(payload));
      await load();
    } catch (reason) {
      show(errorMessage(reason, t), undefined, true);
    }
  }
  function openDevelopers() {
    setDevelopers(true);
    requestAnimationFrame(() => document.getElementById("entwickler")?.scrollIntoView({ block: "start" }));
  }

  const title = !data
    ? t("KI & Agenten")
    : !data.enabled
      ? live.length
        ? t("Der Zugang ist pausiert.")
        : t("Noch hat keine KI Zugang.")
      : !live.length
        ? t("Noch ist keine KI verbunden.")
        : live.length === 1
          ? t("Eine KI hat Zugang.")
          : t("{count} KIs haben Zugang.", { count: countWord(live.length, language) });
  const pages = content?.pages.filter(page => page.title.trim()) ?? [];
  const page = (pages[1] ?? pages[0])?.title;
  const steps = data && (
    <ConnectSteps
      provider={provider}
      onProvider={id => {
        setProvider(id);
        window.history.replaceState(
          window.history.state,
          "",
          `${window.location.pathname}${window.location.search}#${id}`,
        );
      }}
      enabled={data.enabled}
      endpoint={endpoint}
      site={site}
      busy={switching}
      onEnable={() => void allow(true)}
      onNewApp={suggestion => setPanel({ kind: "app", suggestion })}
      onDevelopers={openDevelopers}
    />
  );

  return (
    <Area className={styles.connections}>
      <AreaHead
        title={title}
        inline={!live.length}
        actions={
          data?.enabled && !live.length ? (
            <MoreMenu
              label={t("Mehr")}
              disabled={switching}
              items={[{ label: t("Zugang ausschalten"), icon: Pause, onSelect: () => void allow(false) }]}
            />
          ) : data?.enabled ? (
            <Button variant="quiet" busy={switching} onClick={() => void allow(false)}>
              <Pause size={16} aria-hidden="true" />
              {t("Alle pausieren")}
            </Button>
          ) : live.length ? (
            <Button variant="primary" busy={switching} onClick={() => void allow(true)}>
              {t("Wieder einschalten")}
            </Button>
          ) : undefined
        }
      >
        <p>
          {data && !data.enabled && live.length > 0
            ? t("Solange lesen und schreiben verbundene KIs nichts. Ihre Verbindungen bleiben erhalten.")
            : t("Eine verbundene KI liest Ihre Seiten und schreibt Entwürfe. Veröffentlicht wird weiterhin nur hier.")}
        </p>
      </AreaHead>
      {failure && (
        <div className={styles.failure} role="alert">
          <StateLine tone="problem">{failure}</StateLine>
          <Button size="small" onClick={() => void load()}>
            {t("Noch einmal")}
          </Button>
        </div>
      )}
      {!data && !failure && (
        <div className={styles.steps} aria-hidden="true">
          {[0, 1, 2].map(index => (
            <span key={index} className="cms-skeleton">
              <span style={{ height: 212 }} />
              <span style={{ width: "46%" }} />
              <span style={{ width: "88%" }} />
            </span>
          ))}
        </div>
      )}
      {data && (
        <>
          {!live.length && steps}
          <section className={styles.connected} id="verbunden">
            <h2>{t("Verbundene KIs")}</h2>
            {live.length > 0 ? (
              <ProgramList keys={live} fresh={fresh} onRevoke={key => revoke({ action: "revoke", id: key.id })} />
            ) : (
              <p>{t("Hier steht danach, wer Zugang hat und was er darf. Zum Beispiel können Sie dann schreiben:")}</p>
            )}
            {!live.length && page && <Examples page={page} />}
            {live.length > 0 && !adding && (
              <Button onClick={() => setAdding(true)}>
                <Plus size={16} aria-hidden="true" />
                {t("Weitere KI verbinden")}
              </Button>
            )}
          </section>
          {live.length > 0 && adding && steps}
          <div className={styles.more}>
            {ended.length > 0 && (
              <details className="cms-details">
                <summary>{t("Getrennte und abgelaufene Verbindungen ({0})", { 0: ended.length })}</summary>
                <ProgramList keys={ended} fresh={fresh} />
              </details>
            )}
            <details className="cms-details">
              <summary>{t("Was darf eine verbundene KI genau?")}</summary>
              <ul className={styles.plain}>
                {data.capabilities.map(text => (
                  <li key={text}>{t(text)}</li>
                ))}
              </ul>
              <p>
                {t(
                  "Änderungen bleiben Entwürfe. Veröffentlichung, Versand, Zahlungen, Erstattungen, Zugangsdaten und OAuth-Freigaben werden weiterhin bewusst im CMS bzw. beim jeweiligen Anbieter vorgenommen.",
                )}
              </p>
            </details>
            <details className="cms-details">
              <summary>{t("Was wird an die KI übertragen?")}</summary>
              <p>
                {t(
                  "Nur die Inhalte, die sie mit ihren Rechten abruft. Ihr KI-Anbieter kann diese Daten verarbeiten; prüfen Sie dessen Datenschutzbedingungen und geben Sie nur die benötigten Rechte frei. Das CMS speichert nur Hashes von Schlüsseln und Tokens und ein technisches Nutzungsprotokoll ohne Werkzeugargumente.",
                )}
              </p>
            </details>
            <details
              className="cms-details"
              id="entwickler"
              open={developers}
              onToggle={event => setDevelopers(event.currentTarget.open)}
            >
              <summary>{t("Für Entwickler (Claude Code, API, eigene Agenten)")}</summary>
              <Developers
                endpoint={endpoint}
                enabled={data.enabled}
                apps={state.apps}
                onNewKey={() => setPanel({ kind: "key" })}
                onNewApp={() => setPanel({ kind: "app", suggestion: t("Meine Anwendung") })}
                onEditApp={app => setPanel({ kind: "app", app })}
                onRevokeApp={app => revoke({ action: "revoke", clientId: app.clientId }, "/apps")}
              />
            </details>
          </div>
          <p className={styles.note}>
            {data.apiAssistant.configured
              ? t(
                  "Zusätzlich antwortet der Assistent in dieser Verwaltung selbst. Verfügbarkeit und Kosten richten sich nach Ihrem KI-Anbieter.",
                )
              : t(
                  "Optional: KI direkt im CMS – benötigt einen eigenen KI-Anbieter, Einrichtung durch Ihre Websitebetreuung.",
                )}
          </p>
        </>
      )}
      {panel && (
        <SidePanel
          title={
            panel.kind === "key"
              ? t("Neuer Schlüssel")
              : panel.app
                ? t("Rückleitungsadressen bearbeiten")
                : t("Client-ID und Secret")
          }
          onClose={() => setPanel(undefined)}
        >
          {panel.kind === "key" && data ? (
            <NewKey
              data={data}
              onCreate={payload =>
                change<{ key: string | null; replayed: boolean }>(payload).then(async result => {
                  await load();
                  return result;
                })
              }
              onDone={() => setPanel(undefined)}
            />
          ) : panel.kind === "app" ? (
            <AppForm
              key={panel.app?.clientId ?? "new"}
              app={panel.app}
              suggestion={panel.suggestion}
              onSave={payload =>
                send<{ app: OAuthAppSummary; clientSecret?: string | null }>(payload, "/apps").then(async result => {
                  await load();
                  return result;
                })
              }
              onDone={() => setPanel(undefined)}
            />
          ) : null}
        </SidePanel>
      )}
      <UndoHint entry={hint} onClose={close} />
    </Area>
  );
}

/** What can be asked once something is connected, with a page of this website. */
function Examples({ page }: { page: string }) {
  const { t } = useAdminLanguage();
  const [copied, setCopied] = useState("");
  const examples = [
    t("Lies die Seite „{page}“ und schlage kürzere Überschriften vor.", { page }),
    t("Bereite eine Seite mit häufigen Fragen vor. Nimm nur Antworten, die schon auf der Website stehen."),
    t("Welche Seiten haben noch keine Beschreibung für Suchmaschinen?"),
  ];
  return (
    <ul className={styles.examples}>
      {examples.map(text => (
        <li key={text}>
          <q>{text}</q>
          <IconButton
            label={copied === text ? t("Kopiert") : t("Satz kopieren")}
            data-done={copied === text || undefined}
            onClick={() =>
              void navigator.clipboard.writeText(text).then(
                () => {
                  setCopied(text);
                  announce(t("Kopiert"));
                },
                () => {},
              )
            }
          >
            <Copy size={16} strokeWidth={1.7} aria-hidden="true" />
          </IconButton>
        </li>
      ))}
    </ul>
  );
}
