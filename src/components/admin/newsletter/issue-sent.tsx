"use client";

import { useState } from "react";
import { ChevronLeft, Copy, RefreshCw } from "lucide-react";
import type { CampaignView, NewsletterCommand, Workspace } from "@/lib/newsletter/model";
import { viewAddress } from "@/lib/workspace-views";
import { useAdminLanguage } from "../admin-language";
import { Button, Modal, errorMessage } from "../admin-ui";
import { Area, AreaHead } from "../area/area";
import { countWord, spokenTime } from "../area/words";
import { openInPlace } from "../safety/in-place";
import { IssuePhone } from "./issue-phone";
import { draftOf, type Answer } from "./issues";
import styles from "./newsletter.module.css";

/** An issue that is on its way or has arrived: how many have it, what happened to the rest, and the mail itself. */
export function IssueSent({
  data,
  issue,
  stands,
  run,
  reload,
  say,
  onBack,
  onCopy,
  onSetup,
  late,
}: {
  data: Workspace;
  issue: CampaignView;
  /** The sending was not started, or nothing has gone out for a while. */
  stands: boolean;
  run: (command: NewsletterCommand) => Promise<Answer>;
  reload: () => Promise<Workspace | null>;
  say: (text: string, action?: () => void, error?: boolean, label?: string) => void;
  onBack: () => void;
  onCopy: () => void;
  onSetup: () => void;
  /** Words written here that were not saved before somebody else sent the issue. */
  late?: { keep: () => void; drop: () => void };
}) {
  const { t, language } = useAdminLanguage();
  const [busy, setBusy] = useState<"stop" | "pump" | "load" | null>(null);
  const [asking, setAsking] = useState(false);
  const { counts, audience, status } = issue;
  const open = counts.queued + counts.sending;
  const running = status === "queued";
  // Without both of them the server sends nothing at all, however often it is asked.
  const off = !data.mailReady || !data.settings.enabled;
  const held = off || stands || Boolean(data.pausedUntil);
  const number = (value: number) => countWord(value, language);
  async function act(kind: "stop" | "pump" | "load") {
    setBusy(kind);
    try {
      if (kind === "load") await reload();
      else if (kind === "stop") await run({ action: "stop", id: issue.id, revision: issue.revision });
      else {
        const { wakePending } = await run({ action: "pump" });
        say(
          wakePending ? t("Der Versand ließ sich nicht anstoßen.") : t("Versand angestoßen."),
          undefined,
          wakePending,
        );
      }
    } catch (error) {
      say(errorMessage(error, t), undefined, true);
      void reload();
    } finally {
      setBusy(null);
      setAsking(false);
    }
  }
  /** What became of the others, each in one sentence. */
  const rest = [
    counts.failed &&
      (counts.failed === 1
        ? t("Eine Adresse hat der Mailserver abgewiesen. Vermutlich gibt es sie nicht mehr.")
        : t("{count} Adressen hat der Mailserver abgewiesen. Vermutlich gibt es sie nicht mehr.", {
            count: number(counts.failed),
          })),
    counts.uncertain &&
      (counts.uncertain === 1
        ? t(
            "Bei einer Adresse riss die Verbindung ab. Damit niemand die Mail doppelt bekommt, bleibt es bei dem einen Versuch.",
          )
        : t(
            "Bei {count} Adressen riss die Verbindung ab. Damit niemand die Mail doppelt bekommt, bleibt es bei dem einen Versuch.",
            {
              count: number(counts.uncertain).toLowerCase(),
            },
          )),
    counts.skipped &&
      (status === "stopped"
        ? counts.skipped === 1
          ? t("Eine Adresse bekommt sie nicht mehr.")
          : t("{count} Adressen bekommen sie nicht mehr.", { count: number(counts.skipped) })
        : counts.skipped === 1
          ? t("Eine Person hatte sich vorher abgemeldet und bekam nichts.")
          : t("{count} Menschen hatten sich vorher abgemeldet und bekamen nichts.", {
              count: number(counts.skipped),
            })),
  ].filter(Boolean);
  return (
    <Area wide className={styles.editor}>
      <button type="button" className={styles.back} onClick={onBack}>
        <ChevronLeft size={18} strokeWidth={1.9} aria-hidden="true" />
        {t("Alle Ausgaben")}
      </button>
      <div className={styles.work} data-view="both">
        <div className={styles.report}>
          <AreaHead
            title={
              running
                ? counts.sent === 0
                  ? held
                    ? t("Noch ist nichts hinausgegangen.")
                    : t("Der Versand beginnt gerade.")
                  : counts.sent === 1
                    ? t("Eine von {0} ist verschickt.", { 0: audience })
                    : t("{0} von {1} sind verschickt.", { 0: number(counts.sent), 1: audience })
                : status === "stopped"
                  ? t("Nach {0} von {1} angehalten.", { 0: counts.sent, 1: audience })
                  : counts.sent === 0
                    ? t("Niemand hat diese Ausgabe bekommen.")
                    : counts.sent === 1
                      ? t("Ein Mensch hat Post von Ihnen.")
                      : t("{count} Menschen haben Post von Ihnen.", { count: number(counts.sent) })
            }
          >
            <p>
              {t("„{subject}“, freigegeben {time}.", {
                subject: issue.subject,
                time: spokenTime(issue.queuedAt ?? issue.updatedAt, language),
              })}
            </p>
            {late && (
              <p className={styles.said}>
                <span>{t("Ihre letzten Änderungen kamen nicht mehr mit.")}</span>
                <button type="button" onClick={late.keep}>
                  {t("Als neue Ausgabe behalten")}
                </button>
                <button type="button" onClick={late.drop}>
                  {t("Verwerfen")}
                </button>
              </p>
            )}
          </AreaHead>
          {running && (
            <progress
              className={styles.progress}
              max={audience}
              value={audience - open}
              aria-label={t("Fortschritt")}
            />
          )}
          {running &&
            (off ? (
              <p>
                {data.mailReady
                  ? t("Der Newsletter ist ausgeschaltet. Solange geht nichts hinaus.")
                  : t("Der E-Mail-Versand ist nicht eingerichtet. Solange geht nichts hinaus.")}
              </p>
            ) : data.pausedUntil ? (
              <p>
                {t("Der Mailserver nimmt gerade nichts an. Der nächste Versuch folgt {time} von selbst.", {
                  time: spokenTime(data.pausedUntil, language),
                })}{" "}
                <a href={viewAddress("settings", { tab: "email" })} onClick={openInPlace}>
                  {t("E-Mail-Versand prüfen")}
                </a>
              </p>
            ) : (
              <p>
                {stands
                  ? t(
                      "Der Versand steht still. Von selbst geht es erst in der Nacht weiter, „Jetzt weitersenden“ versucht es sofort.",
                    )
                  : t(
                      "Es geht von selbst weiter, auch wenn Sie dieses Fenster schließen. Tut sich länger nichts, stößt „Jetzt weitersenden“ den Versand neu an.",
                    )}
              </p>
            ))}
          {rest.map(text => (
            <p key={text as string}>{text}</p>
          ))}
          <div className={styles.row}>
            {running && (
              <>
                {!held && (
                  <Button busy={busy === "load"} onClick={() => void act("load")}>
                    {busy !== "load" && <RefreshCw size={16} strokeWidth={1.8} aria-hidden="true" />}
                    {t("Stand neu laden")}
                  </Button>
                )}
                {off ? (
                  <Button variant="primary" onClick={onSetup}>
                    {data.mailReady ? t("Einschalten") : t("Einrichten")}
                  </Button>
                ) : (
                  <Button
                    variant={held ? "primary" : "default"}
                    busy={busy === "pump"}
                    onClick={() => void act("pump")}
                  >
                    {t("Jetzt weitersenden")}
                  </Button>
                )}
                <Button variant="quiet" onClick={() => setAsking(true)}>
                  {t("Anhalten")}
                </Button>
              </>
            )}
            {!running && (
              <Button onClick={onCopy}>
                <Copy size={16} strokeWidth={1.7} aria-hidden="true" />
                {t("Als neue Ausgabe kopieren")}
              </Button>
            )}
          </div>
        </div>
        <aside className={styles.side} aria-label={t("Die Mail am Handy")}>
          <IssuePhone draft={draftOf(issue)} brand={data.brand} />
        </aside>
      </div>
      {asking && (
        <Modal
          title={t("Versand anhalten?")}
          busy={busy === "stop"}
          onClose={() => setAsking(false)}
          footer={
            <>
              <Button disabled={busy === "stop"} onClick={() => setAsking(false)}>
                {t("Weitersenden")}
              </Button>
              <Button variant="danger" busy={busy === "stop"} onClick={() => void act("stop")}>
                {t("Anhalten")}
              </Button>
            </>
          }
        >
          <p>
            {t(
              "Wer die Ausgabe noch nicht hat, bekommt sie dann auch nicht mehr. Verschickte Mails bleiben im Postfach der Empfänger.",
            )}
          </p>
        </Modal>
      )}
    </Area>
  );
}
