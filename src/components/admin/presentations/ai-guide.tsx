"use client";

import { ChevronDown } from "lucide-react";
import { useId, useState, type MouseEvent, type ReactNode } from "react";
import type { AiConnection } from "@/lib/presentations/model";
import { Button } from "../admin-ui";
import { usePresentationText } from "./i18n";
import styles from "./presentations.module.css";

export const OFFLINE_STUDIO_URL = "/api/admin/presentations/offline";
/** "KI & Agenten" keeps this address; its anchors open one provider's guide or the list of connected AIs. */
export const AGENTS_URL = "/admin/agents";
const PROVIDERS = [
  { id: "claude", name: "Claude" },
  { id: "chatgpt", name: "ChatGPT" },
  { id: "gemini", name: "Gemini" },
  { id: "copilot", name: "Copilot" },
] as const;
const STORAGE_KEY = "cms-presentations-ai-guide";

function storedOpen(): boolean | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === "open" ? true : value === "closed" ? false : null;
  } catch {
    return null;
  }
}
function storeOpen(open: boolean) {
  try {
    window.localStorage.setItem(STORAGE_KEY, open ? "open" : "closed");
  } catch {
    /* private mode or blocked storage: open state stays for this visit */
  }
}

/** Download link of the offline studio (start deck or a blank title slide), styled as a CMS button. */
export function OfflineStudioLink({
  deck = "start",
  variant = "default",
  children,
}: {
  deck?: "start" | "blank";
  variant?: "default" | "quiet";
  children: ReactNode;
}) {
  return (
    <a
      className={`cms-button cms-button--${variant}`}
      href={`${OFFLINE_STUDIO_URL}?deck=${deck}`}
      download
      data-offline-studio={deck}
    >
      {children}
    </a>
  );
}

/**
 * A link into "KI & Agenten" (/admin/agents#…). A plain click stays in the CMS (the page saves first and keeps its state);
 * a new tab or window opens the address itself.
 */
function AgentsLink({
  anchor,
  onOpenAgents,
  className,
  children,
}: {
  anchor?: string;
  onOpenAgents: (anchor?: string) => void;
  className?: string;
  children: ReactNode;
}) {
  const open = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onOpenAgents(anchor);
  };
  return (
    <a
      className={className}
      href={anchor ? `${AGENTS_URL}#${anchor}` : AGENTS_URL}
      onClick={open}
      data-agents-link={anchor ?? ""}
    >
      {children}
    </a>
  );
}

/** Turns the names of the providers into a sentence of links: "Claude, ChatGPT, Gemini und Copilot". */
function ProviderLinks({ onOpenAgents }: { onOpenAgents: (anchor?: string) => void }) {
  const { t } = usePresentationText();
  return PROVIDERS.map((provider, index) => (
    <span key={provider.id}>
      {index > 0 && (index === PROVIDERS.length - 1 ? ` ${t("und")} ` : ", ")}
      <AgentsLink anchor={provider.id} onOpenAgents={onOpenAgents}>
        {provider.name}
      </AgentsLink>
    </span>
  ));
}

/**
 * Three ways to slides written by an AI: connected, by copying in and out of the studio, or with the offline file. The
 * same ways, names and order as both "Mit KI" dialogs. It stays closed until someone wants it (open while there is no
 * presentation yet), and this browser remembers the choice. Only people who may manage AI connections (the owner) get
 * the way into them.
 */
export function AiGuide({
  ai,
  empty,
  onOpenAgents,
  onImport,
}: {
  ai?: AiConnection;
  empty: boolean;
  onOpenAgents?: (anchor?: string) => void;
  onImport: () => void;
}) {
  const { t } = usePresentationText();
  const id = useId();
  const site = ai?.site || "Website";
  const [open, setOpen] = useState(() => storedOpen() ?? empty);
  const toggle = () =>
    setOpen(value => {
      storeOpen(!value);
      return !value;
    });

  return (
    <section className={styles.guide} aria-labelledby={`${id}-title`} data-ai-guide={open ? "open" : "closed"}>
      <h2>
        <button
          type="button"
          id={`${id}-title`}
          aria-expanded={open}
          aria-controls={open ? `${id}-body` : undefined}
          onClick={toggle}
        >
          {t("Folien von einer KI schreiben lassen")}
          <ChevronDown size={18} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </h2>
      <p>
        {t(
          "Direkt aus Ihrem KI-Chat, durch Kopieren oder mit einer Datei. Das Aussehen kommt immer von Ihrer Website.",
        )}
      </p>
      {open && (
        <div id={`${id}-body`} className={styles.ways}>
          <article data-way="connected">
            <header>
              <h3>{t("Verbundene KI")}</h3>
              <p>{t("Sie schreiben im Chat, was Sie brauchen. Die Präsentation liegt danach hier.")}</p>
            </header>
            <div>
              <ol>
                <li>{t("Ihre KI einmal mit dem CMS verbinden. Sie erlauben den Zugriff hier im CMS.")}</li>
                <li>
                  {t(
                    "Im Chat schreiben, zum Beispiel: „Erstelle in {site} eine Präsentation für den Kundentermin am Freitag.“",
                    { site },
                  )}
                </li>
              </ol>
              {onOpenAgents ? (
                <>
                  <p className={styles.wayActions}>
                    <AgentsLink
                      className="cms-button cms-button--default"
                      anchor={ai?.connected ? "verbunden" : undefined}
                      onOpenAgents={onOpenAgents}
                    >
                      {ai?.connected ? t("Verbundene KIs ansehen") : t("KI verbinden")}
                    </AgentsLink>
                  </p>
                  <p className={styles.wayNote}>
                    {t("Schritt für Schritt für")} <ProviderLinks onOpenAgents={onOpenAgents} />
                  </p>
                </>
              ) : (
                <p className={styles.wayNote}>
                  {ai?.connected
                    ? t("Eine KI ist verbunden und darf Präsentationen anlegen.")
                    : t("Eine KI verbinden kann die Inhaberin oder der Inhaber der Website.")}
                </p>
              )}
            </div>
          </article>
          <article data-way="studio">
            <header>
              <h3>{t("Kopieren und einfügen")}</h3>
              <p>{t("Geht mit jeder KI, auch mit einer internen.")}</p>
            </header>
            <ol>
              <li>{t("„Mit KI erstellen“ wählen, das Thema beschreiben und die Anleitung kopieren.")}</li>
              <li>{t("In der KI einfügen und abschicken.")}</li>
              <li>{t("Die Antwort hier einfügen. Daraus werden Folien im Aussehen von {site}.", { site })}</li>
            </ol>
          </article>
          <article data-way="offline">
            <header>
              <h3>{t("Mit einer Datei")}</h3>
              <p>{t("Für KI-Chats, die Dateien lesen, und für alte PowerPoints. Geht auch ohne Internet.")}</p>
            </header>
            <div>
              <ol>
                <li>{t("Die Datei herunterladen und in den Chat ziehen, gern zusammen mit einer PowerPoint.")}</li>
                <li>{t("Das Ergebnis der KI hier wieder einlesen.")}</li>
              </ol>
              <p className={styles.wayActions}>
                <OfflineStudioLink>{t("Datei herunterladen")}</OfflineStudioLink>
                <Button onClick={onImport}>{t("Ergebnis einlesen")}</Button>
              </p>
              <p className={styles.wayNote}>
                <a href={`${OFFLINE_STUDIO_URL}?deck=blank`} download data-offline-studio="blank">
                  {t("Dieselbe Datei ohne Beispielfolien")}
                </a>
              </p>
            </div>
          </article>
        </div>
      )}
    </section>
  );
}
