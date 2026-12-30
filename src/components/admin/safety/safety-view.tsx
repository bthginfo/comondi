"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, Copy } from "lucide-react";
import type { DependencyReport } from "@/lib/server/dependency-audit";
import { viewAddress } from "@/lib/workspace-views";
import { useAdminLanguage } from "../admin-language";
import { useConfirmed } from "../admin-kit";
import { Button, api } from "../admin-ui";
import { Area, AreaHead } from "../area/area";
import { useSiteContent } from "../area/site-context";
import { countWord, localeOf, spokenTime } from "../area/words";
import { openInPlace } from "./in-place";
import { Mark, type MarkState } from "./mark";
import { affectedParts, severityLabels, sourceOf, type AffectedPart } from "./words";
import styles from "./safety.module.css";

type Parts = { report: DependencyReport | null; workflow: string | null; asked: string };
type SignIn = { enabled: boolean; recoveryCodes: number };
/** The answers of the last visit: the page stands there at once and is read again. */
let known: { parts?: Parts; signIn?: SignIn } = {};

const SIGN_IN = viewAddress("settings", { tab: "security" });
const BACKUP = viewAddress("settings", { tab: "data" });

/**
 * How safe the CMS is, in everyday words: the heading is the result, below it four checks. Names of packages, severity
 * and source stay in the fold of their check. What could not be checked never looks like a passed check.
 */
export function SecurityCenter() {
  const { t, language } = useAdminLanguage();
  const site = useSiteContent()?.content.config.name ?? "";
  const [parts, setParts] = useState(known.parts);
  const [checking, setChecking] = useState(true);
  const [signIn, setSignIn] = useState<SignIn | null | undefined>(known.signIn);
  const [link, setLink] = useState<"https" | "local" | "open">();
  const [copied, confirm] = useConfirmed();
  const alive = useRef(true);

  const check = useCallback(async () => {
    setChecking(true);
    const asked = () => new Date().toISOString();
    let next: Parts;
    try {
      const response = await fetch("/api/admin/security", { cache: "no-store" });
      const data = (await response.json()) as { report?: DependencyReport | null; workflow?: string | null };
      next = { report: (response.ok && data.report) || null, workflow: data.workflow ?? null, asked: asked() };
    } catch {
      next = { report: null, workflow: null, asked: asked() };
    }
    known = { ...known, parts: next };
    if (!alive.current) return;
    setParts(next);
    setChecking(false);
  }, []);
  useEffect(() => {
    alive.current = true;
    setLink(
      window.location.protocol === "https:"
        ? "https"
        : /^(localhost|127\.|\[::1\])/.test(window.location.hostname)
          ? "local"
          : "open",
    );
    void check();
    api<SignIn>("/api/admin/second-factor")
      .then(status => {
        known = { ...known, signIn: status };
        if (alive.current) setSignIn(status);
      })
      .catch(() => alive.current && setSignIn(null));
    return () => {
      alive.current = false;
    };
  }, [check]);

  const report = parts?.report;
  const affected = report ? affectedParts(report.findings) : [];
  const failed = Boolean(parts) && !report && !checking;
  const number = (value: number) => value.toLocaleString(localeOf(language));
  const title =
    link === "open"
      ? t("Die Verbindung ist nicht geschützt.")
      : affected.length > 1
        ? t("{count} Bausteine brauchen ein Update.", { count: countWord(affected.length, language, false) })
        : affected.length
          ? t("Ein Baustein braucht ein Update.")
          : failed
            ? t("Die Bausteine konnten nicht geprüft werden.")
            : report?.partial
              ? t("Die Prüfung ist unvollständig.")
              : report && signIn === null
                ? t("Ihre Anmeldung konnte nicht geprüft werden.")
                : report
                  ? t("Alles in Ordnung.")
                  : t("Sicherheit");

  async function copyReport() {
    if (!report) return;
    const lines = affected.map(part =>
      [
        part.name,
        part.versions.join(", "),
        part.severity && t(severityLabels[part.severity]),
        part.notes.map(note => sourceOf(note.id)).join(" "),
      ]
        .filter(Boolean)
        .join(", "),
    );
    try {
      await navigator.clipboard.writeText(
        [`${t("Sicherheitsprüfung")} ${site}, ${spokenTime(report.checkedAt, language)}`, ...lines].join("\n"),
      );
      confirm(t("Bericht kopiert"));
    } catch {
      /* The list stands in the fold below and can be marked by hand. */
    }
  }

  return (
    <Area className={styles.safety}>
      <AreaHead title={title}>
        <p role="status">
          {report
            ? t("Zuletzt geprüft {time}.", { time: spokenTime(report.checkedAt, language) })
            : failed
              ? t("Zuletzt versucht {time}. Der Prüfdienst hat nicht geantwortet.", {
                  time: spokenTime(parts!.asked, language),
                })
              : t("Die Bausteine der Website werden gerade geprüft.")}
        </p>
      </AreaHead>
      <ul className={styles.checks}>
        <Check
          state={link === "https" ? "whole" : link === "open" ? "problem" : "open"}
          title={
            link === "https"
              ? t("Die Verbindung ist verschlüsselt")
              : link === "open"
                ? t("Die Verbindung ist nicht verschlüsselt")
                : t("Diese Verwaltung läuft gerade nur auf Ihrem Rechner")
          }
          action={
            link === "open" && (
              <a className="cms-button cms-button--primary" href={window.location.href.replace(/^http:/, "https:")}>
                {t("Verschlüsselt öffnen")}
              </a>
            )
          }
        >
          {link === "https"
            ? t("Niemand kann unterwegs mitlesen, was Sie hier schreiben.")
            : link === "open"
              ? t("Wer im selben Netz ist, könnte mitlesen, auch Ihr Passwort.")
              : t("Im Netz läuft sie über eine verschlüsselte Verbindung.")}
        </Check>
        <Check
          state={signIn === undefined ? "busy" : signIn === null ? "open" : signIn.enabled ? "whole" : "half"}
          title={
            signIn === null
              ? t("Ihre Anmeldung konnte nicht geprüft werden")
              : signIn?.enabled
                ? t("Ihre Anmeldung ist doppelt gesichert")
                : t("Ihre Anmeldung hat ein Passwort, aber keinen zweiten Schritt")
          }
          hidden={signIn === undefined}
          action={
            signIn && !signIn.enabled ? (
              <a className="cms-button cms-button--primary" href={SIGN_IN} onClick={openInPlace}>
                {t("Zweiten Schritt einschalten")}
              </a>
            ) : (
              <a className="cms-button cms-button--quiet" href={SIGN_IN} onClick={openInPlace}>
                {t("Zugang öffnen")}
              </a>
            )
          }
        >
          {signIn === null
            ? t("Laden Sie die Seite neu oder sehen Sie direkt beim Zugang nach.")
            : signIn?.enabled
              ? signIn.recoveryCodes > 0
                ? t("Passwort und ein Code vom Handy. Unbenutzte Notfallcodes: {count}.", {
                    count: signIn.recoveryCodes,
                  })
                : t("Passwort und ein Code vom Handy. Alle Notfallcodes sind verbraucht, erzeugen Sie neue.")
              : t(
                  "Fragt die Anmeldung zusätzlich nach einem Code vom Handy, reicht ein gestohlenes Passwort nicht aus.",
                )}
        </Check>
        <Check
          state={
            checking && !report ? "busy" : affected.length ? "problem" : failed || report?.partial ? "open" : "whole"
          }
          title={
            affected.length > 1
              ? t("{count} von {total} Bausteinen haben eine bekannte Schwachstelle", {
                  count: number(affected.length),
                  total: number(report!.packageVersions),
                })
              : affected.length
                ? t("Einer von {total} Bausteinen hat eine bekannte Schwachstelle", {
                    total: number(report!.packageVersions),
                  })
                : failed
                  ? t("Die Bausteine konnten nicht geprüft werden")
                  : report?.partial
                    ? t("Nur ein Teil der Bausteine wurde geprüft")
                    : report
                      ? t("Keine bekannte Schwachstelle in {total} Bausteinen", {
                          total: number(report.packageVersions),
                        })
                      : t("Die Bausteine werden geprüft")
          }
          action={
            affected.length ? (
              <Button variant="primary" done={copied} doneLabel={t("Kopiert")} onClick={() => void copyReport()}>
                <Copy size={16} aria-hidden="true" />
                {t("Bericht kopieren")}
              </Button>
            ) : (
              (failed || report) && (
                <Button variant={failed ? "primary" : "quiet"} busy={checking} onClick={() => void check()}>
                  {t("Noch einmal prüfen")}
                </Button>
              )
            )
          }
          more={report && <Details report={report} parts={affected} workflow={parts!.workflow} number={number} />}
        >
          {affected.length
            ? t("Schicken Sie den Bericht an die Person, die Ihre Website betreut. Ein Update schließt die Lücke.") +
              (report?.partial
                ? " " + t("Der Prüfdienst hat nicht alles geliefert. Versuchen Sie es später noch einmal.")
                : "")
            : failed
              ? t("Das sagt nichts über Ihre Website aus, nur dass die Auskunft gerade fehlt.")
              : report?.partial
                ? t("Der Prüfdienst hat nicht alles geliefert. Versuchen Sie es später noch einmal.")
                : t("Bausteine sind die fertigen Programmteile, aus denen Ihre Website besteht.")}
        </Check>
        <Check
          state="open"
          title={t("Ihre Inhalte können Sie jederzeit als Datei sichern")}
          action={
            <a className="cms-button cms-button--quiet" href={BACKUP} onClick={openInPlace}>
              {t("Daten & Sicherung")}
            </a>
          }
        >
          {t("Ob und wann Sie zuletzt eine Sicherung geladen haben, merkt sich das CMS nicht.")}
        </Check>
      </ul>
    </Area>
  );
}

/** One check: the ring, what it says, what it means and the one thing to do about it. */
function Check({
  state,
  title,
  children,
  action,
  more,
  hidden,
}: {
  state: MarkState;
  title: string;
  children: ReactNode;
  action?: ReactNode;
  more?: ReactNode;
  /** The answer is still on the way; the words keep their place. */
  hidden?: boolean;
}) {
  return (
    <li className={styles.check} data-hidden={hidden || undefined}>
      <Mark state={state} />
      <div className={styles.words}>
        <h2>{title}</h2>
        <p>{children}</p>
      </div>
      {action && <div className={styles.action}>{action}</div>}
      {more && <div className={styles.more}>{more}</div>}
    </li>
  );
}

/** For the person who looks after the website: names, versions, severity and the source of each note. */
function Details({
  report,
  parts,
  workflow,
  number,
}: {
  report: DependencyReport;
  parts: AffectedPart[];
  workflow: string | null;
  number: (value: number) => string;
}) {
  const { t } = useAdminLanguage();
  return (
    <details className="cms-details">
      <summary>{parts.length ? t("Welche Bausteine das sind") : t("Was genau geprüft wurde")}</summary>
      {parts.length > 0 && (
        <ul className={styles.parts}>
          {parts.map(part => (
            <li key={part.name}>
              <strong>{part.name}</strong>
              <span>{t("eingebaut: {version}", { version: part.versions.join(", ") })}</span>
              {part.severity && <span data-severity={part.severity}>{t(severityLabels[part.severity])}</span>}
              <span className={styles.notes}>
                {part.notes.map(note => (
                  <a key={note.id} href={sourceOf(note.id)} target="_blank" rel="noreferrer">
                    {note.id}
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </a>
                ))}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p>
        {t(
          "Verglichen wurden {count} fest eingebaute Versionen aus package-lock.json mit der öffentlichen Datenbank OSV. Dort steht bei jedem Eintrag auch, ab welcher Version die Lücke geschlossen ist.",
          { count: number(report.packageVersions) },
        )}
      </p>
      <p>
        <a href="https://osv.dev" target="_blank" rel="noreferrer">
          {t("Datenbank OSV öffnen")}
          <ArrowUpRight size={14} aria-hidden="true" />
        </a>
        {workflow && (
          <a href={workflow} target="_blank" rel="noreferrer">
            {t("Wöchentliche Prüfläufe auf GitHub")}
            <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        )}
      </p>
    </details>
  );
}
