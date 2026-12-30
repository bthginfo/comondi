"use client";

import { Check, Copy, Share } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { CoachLink, CoachPlay } from "@/lib/coach/model";
import { CoachMotionPitch } from "./coach-motion-pitch";
import { useCoachPlayback } from "./coach-playback";
import { Action, CoachDialog, Segments, coachError, coachRequest, coachText } from "./coach-ui";
import type { CoachLocale } from "./coach-ui";
import studio from "./studio.module.css";
import views from "./views.module.css";

/** The code is drawn here in the browser; the address goes to nobody. The path fills a unit square. */
async function codeFor(url: string): Promise<string | null> {
  const { qrMatrix, qrPath } = await import("@/lib/flyers/qr");
  const matrix = qrMatrix({ kind: "url", url });
  return matrix && qrPath(matrix).d;
}

export function CoachShare({
  id,
  play,
  locale,
  dirty,
  save,
  close,
}: {
  id: string;
  /** The version the link shows. */
  play?: CoachPlay;
  locale: CoachLocale;
  dirty: boolean;
  /** Offered when there are changes the link would not show yet. */
  save?: () => Promise<boolean>;
  close: () => void;
}) {
  const t = (de: string, en: string) => coachText(locale, de, en);
  const path = "/api/coach/plays/" + encodeURIComponent(id) + "/links";
  const [role, setRole] = useState<CoachLink["role"]>("view");
  const [days, setDays] = useState(7);
  const [name, setName] = useState("");
  const [links, setLinks] = useState<CoachLink[] | null>(null);
  const [created, setCreated] = useState<{ link: CoachLink; url: string; code: string | null } | null>(null);
  const [copied, setCopied] = useState(false);
  const [asking, setAsking] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const result = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const date = new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "en-GB", {
    dateStyle: "long",
    timeZone: "Europe/Berlin",
  });

  useEffect(() => {
    let current = true;
    coachRequest<{ links: CoachLink[] }>(path)
      .then(({ links }) => {
        if (current) setLinks(links);
      })
      .catch(caught => {
        if (current) setError(coachError(caught, locale));
      });
    return () => {
      current = false;
    };
  }, [path, locale]);
  // What comes next is sending it; the button that was pressed is gone.
  useEffect(() => {
    if (created) result.current?.querySelector("button")?.focus({ preventScroll: true });
  }, [created]);

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      return true;
    } catch {
      return false;
    }
  }
  async function createLink() {
    if (busy) return;
    setBusy(true);
    setError("");
    setCopied(false);
    try {
      const { link, url } = await coachRequest<{ link: CoachLink; url: string }>(path, "POST", {
        role,
        name: name.trim() || (role === "view" ? t("Team", "Team") : t("Co-Trainer", "Assistant coach")),
        days,
      });
      const address = new URL(url, window.location.origin).href;
      setLinks(existing => [link, ...(existing ?? [])]);
      setCreated({ link, url: address, code: await codeFor(address).catch(() => null) });
      setName("");
      await copy(address);
    } catch (caught) {
      setError(coachError(caught, locale));
    } finally {
      setBusy(false);
    }
  }
  async function revoke(link: CoachLink) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await coachRequest(path, "DELETE", { id: link.id });
      setLinks(
        existing =>
          existing?.map(entry => (entry.id === link.id ? { ...entry, revokedAt: new Date().toISOString() } : entry)) ??
          [],
      );
      if (created?.link.id === link.id) setCreated(null);
      setAsking(null);
      heading.current?.focus({ preventScroll: true });
    } catch (caught) {
      setError(coachError(caught, locale));
    } finally {
      setBusy(false);
    }
  }

  const active = (link: CoachLink) => !link.revokedAt && Date.parse(link.expiresAt) > Date.now();
  const open = links?.filter(active) ?? [];
  const over = links?.filter(link => !active(link)) ?? [];
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  return (
    <CoachDialog title={t("Taktik teilen", "Share this play")} locale={locale} close={close} className={views.share}>
      {play && <SharePreview play={play} locale={locale} />}
      {dirty && (
        <div className={views.shareDirty}>
          <p>
            {t(
              "Der Link zeigt den zuletzt gesicherten Stand, noch nicht deine neuen Änderungen.",
              "The link shows the last saved version, not your new changes yet.",
            )}
          </p>
          {save && (
            <Action
              disabled={busy}
              onClick={() => {
                setBusy(true);
                void save().finally(() => setBusy(false));
              }}
            >
              {t("Jetzt sichern", "Save now")}
            </Action>
          )}
        </div>
      )}
      {!created && (
        <form
          className={views.shareForm}
          onSubmit={event => {
            event.preventDefault();
            void createLink();
          }}
        >
          <div className={views.shareChoice}>
            <span>{t("Wer den Link hat, darf", "Whoever has the link may")}</span>
            <Segments
              label={t("Was darf man mit dem Link?", "What does the link allow?")}
              value={role}
              onChange={setRole}
              options={[
                { value: "view", label: t("Nur ansehen", "Only watch") },
                { value: "edit", label: t("Mit bearbeiten", "Also edit") },
              ]}
            />
          </div>
          <div className={views.shareChoice}>
            <span>{t("Er gilt", "It works for")}</span>
            <Segments
              label={t("Wie lange gilt der Link?", "How long does the link work?")}
              value={days}
              onChange={setDays}
              options={[
                { value: 1, label: t("1 Tag", "1 day") },
                { value: 7, label: t("1 Woche", "1 week") },
                { value: 30, label: t("1 Monat", "1 month") },
              ]}
            />
          </div>
          <label className={studio.field}>
            {t("Für wen? Nur du siehst das.", "Who is it for? Only you see this.")}
            <input
              maxLength={80}
              placeholder={role === "view" ? t("Team", "Team") : t("Co-Trainer", "Assistant coach")}
              value={name}
              onChange={event => setName(event.target.value)}
            />
          </label>
          <Action type="submit" variant="live" disabled={busy || (!links && !error)}>
            {busy ? t("Einen Moment …", "One moment …") : t("Link erstellen", "Create link")}
          </Action>
        </form>
      )}
      {error && (
        <p className={studio.error} role="alert">
          {error}
        </p>
      )}
      {created && (
        <div ref={result} className={views.shareResult} role="status">
          {created.code && (
            <svg
              viewBox="0 0 1 1"
              role="img"
              aria-label={t("QR-Code, der die Taktik öffnet", "QR code that opens the play")}
              shapeRendering="crispEdges"
            >
              <rect width="1" height="1" fill="#fff" />
              <path d={created.code} fill="#000" />
            </svg>
          )}
          <div>
            <strong>
              {created.link.role === "view"
                ? t("Bereit zum Verschicken", "Ready to send")
                : t("Bereit zum gemeinsamen Zeichnen", "Ready to draw together")}
            </strong>
            <p>
              {t("Gilt bis ", "Works until ") + date.format(new Date(created.link.expiresAt)) + "."}{" "}
              {t("In der Kabine reicht der Code zum Scannen.", "In the changing room the code is enough.")}
            </p>
            <input
              ref={input}
              type="url"
              readOnly
              aria-label={t("Link", "Link")}
              value={created.url}
              onFocus={event => event.currentTarget.select()}
            />
            <div>
              <Action
                variant="primary"
                icon={copied ? Check : Copy}
                onClick={() => {
                  void copy(created.url).then(done => {
                    if (!done) input.current?.focus();
                  });
                }}
              >
                {copied ? t("Kopiert", "Copied") : t("Kopieren", "Copy")}
              </Action>
              {canShare && (
                <Action
                  icon={Share}
                  onClick={() => void navigator.share({ title: play?.title, url: created.url }).catch(() => {})}
                >
                  {t("Verschicken", "Send")}
                </Action>
              )}
            </div>
          </div>
        </div>
      )}
      {created && (
        <Action variant="ghost" className={views.shareAgain} onClick={() => setCreated(null)}>
          {t("Weiteren Link erstellen", "Create another link")}
        </Action>
      )}
      <section className={views.shareLinks} aria-labelledby="coach-links">
        <h3 id="coach-links" ref={heading} tabIndex={-1}>
          {t("Schon unterwegs", "Already out there")}
        </h3>
        {!links && !error && <p className={studio.quiet}>{t("Links werden geladen …", "Loading links …")}</p>}
        {links && !open.length && (
          <p className={studio.quiet}>
            {over.length
              ? t("Gerade gilt kein Link.", "No link works right now.")
              : t("Diese Taktik hast bisher nur du.", "So far only you have this play.")}
          </p>
        )}
        {open.length > 0 && (
          <ul>
            {open.map(link => (
              <li key={link.id}>
                <span>
                  <strong>{link.name}</strong>
                  <small>
                    {(link.role === "view" ? t("Nur ansehen", "Only watch") : t("Mit bearbeiten", "Also edit")) +
                      t(", bis ", ", until ") +
                      date.format(new Date(link.expiresAt))}
                  </small>
                </span>
                {asking === link.id ? (
                  <span className={views.shareAsk}>
                    <Action onClick={() => setAsking(null)} disabled={busy}>
                      {t("Behalten", "Keep")}
                    </Action>
                    <Action variant="danger" onClick={() => void revoke(link)} disabled={busy} autoFocus>
                      {t("Sperren", "Block")}
                    </Action>
                  </span>
                ) : (
                  <Action
                    variant="ghost"
                    onClick={() => setAsking(link.id)}
                    aria-label={t("Link sperren: ", "Block link: ") + link.name}
                  >
                    {t("Sperren", "Block")}
                  </Action>
                )}
              </li>
            ))}
          </ul>
        )}
        {over.length > 0 && (
          <details>
            <summary>
              {over.length === 1 ? t("1 alter Link", "1 old link") : over.length + t(" alte Links", " old links")}
            </summary>
            <ul>
              {over.map(link => (
                <li key={link.id}>
                  <span>
                    <strong>{link.name}</strong>
                    <small>{link.revokedAt ? t("Gesperrt", "Blocked") : t("Abgelaufen", "Expired")}</small>
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
    </CoachDialog>
  );
}

function SharePreview({ play, locale }: { play: CoachPlay; locale: CoachLocale }) {
  const playback = useCoachPlayback(play, { quiet: true });
  const { toggle, setLoop } = playback;
  const started = useRef(false);
  useEffect(() => {
    if (started.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    started.current = true;
    setLoop("all");
    toggle();
  }, [setLoop, toggle]);
  return (
    <CoachMotionPitch
      className={views.sharePicture}
      play={play}
      time={playback.time}
      clock={playback.clock}
      locale={locale}
    />
  );
}
