"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { PenLine, RefreshCw } from "lucide-react";
import type { CampaignDraft, CampaignView, NewsletterCommand, Workspace } from "@/lib/newsletter/model";
import type { MediaAsset } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { Skeleton } from "../admin-kit";
import { Button, api, errorMessage } from "../admin-ui";
import { Area, AreaEmpty, AreaHead, AreaTools, Segments, UndoHint, useUndo } from "../area/area";
import { useSiteContent } from "../area/site-context";
import { useStep } from "../area/use-step";
import { countWord, spokenTime } from "../area/words";
import type { MediaActions } from "../media-manager";
import { IssueEditor } from "./issue-editor";
import { IssueList, IssueThumb } from "./issue-list";
import { IssueSent } from "./issue-sent";
import {
  copyOf,
  draftOf,
  goneOut,
  newIssue,
  standsStill,
  openPoints,
  signature,
  siteDesign,
  untouched,
  type Answer,
} from "./issues";
import { Readers } from "./readers";
import { Setup } from "./setup";
import styles from "./newsletter.module.css";

const API = "/api/admin/newsletter";
type Tab = "issues" | "readers" | "setup";

/** Written but not saved: stays in this window while somebody looks at another area, and the window asks before it closes. */
const open = new Map<string, CampaignDraft>();
const stay = (event: BeforeUnloadEvent) => event.preventDefault();

/**
 * The newsletter: issues as letters, the people who read them, and what it needs to run. Nothing is saved while
 * somebody types and nothing is asked for on a timer; every answer of the server brings the whole state.
 */
export function Newsletter({ media = [], onUpload }: { media?: MediaAsset[]; onUpload?: MediaActions["onUpload"] }) {
  const { t, language } = useAdminLanguage();
  const site = useSiteContent();
  const [data, setData] = useState<Workspace | null>(null);
  const [failure, setFailure] = useState("");
  const [tab, setTab] = useState<Tab>("issues");
  const [issueId, openIssue] = useStep("ausgabe");
  const [, redraw] = useReducer((count: number) => count + 1, 0);
  const { entry, show, close } = useUndo();
  const alive = useRef(true);
  const readAt = useRef(0);
  const colours = useMemo(() => siteDesign(site?.content.config), [site?.content.config]);

  const take = useCallback((next: Workspace) => {
    readAt.current = Date.now();
    if (!alive.current) return next;
    setData(next);
    setFailure("");
    return next;
  }, []);
  const reload = useCallback(async () => {
    try {
      return take(await api<Workspace>(API));
    } catch (error) {
      if (alive.current) setFailure(errorMessage(error, t));
      return null;
    }
  }, [take, t]);
  // The answer to a command says whether the sending could be started. If not, that counts until more has gone out.
  const [asleep, setAsleep] = useState<number | null>(null);
  const [woken, setWoken] = useState(0);
  const run = useCallback(
    async (command: NewsletterCommand) => {
      const next = await api<Answer>(API, { method: "POST", body: JSON.stringify(command) });
      const wakes =
        command.action === "queue" ||
        command.action === "pump" ||
        (command.action === "settings" && command.settings.enabled);
      if (wakes && alive.current) {
        setAsleep(next.wakePending ? goneOut(next.campaigns) : null);
        if (!next.wakePending) setWoken(Date.now());
      }
      take(next);
      return next;
    },
    [take],
  );
  const running = data?.campaigns.some(issue => issue.status === "queued") ?? false;
  const watching = useRef(running);
  watching.current = running;
  useEffect(() => {
    alive.current = true;
    void reload();
    // Back in this window: how far an issue on its way has come.
    const visible = () => {
      if (document.visibilityState === "visible" && watching.current && Date.now() - readAt.current > 5000)
        void reload();
    };
    document.addEventListener("visibilitychange", visible);
    return () => {
      alive.current = false;
      document.removeEventListener("visibilitychange", visible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- read when the area opens, not with every language change
  }, []);

  const find = (id: string | null) => data?.campaigns.find(issue => issue.id === id);
  const differs = (draft: CampaignDraft) => {
    const stored = find(draft.id);
    return stored ? signature(draft) !== signature(draftOf(stored)) : !untouched(draft);
  };
  const unsaved = (id: string) => {
    const draft = open.get(id);
    return Boolean(draft && differs(draft));
  };
  const keep = (id: string, draft: CampaignDraft | null) => {
    if (draft) open.set(id, draft);
    else open.delete(id);
    redraw();
  };
  // Not known before the server has answered; stays as it is when somebody goes to another area.
  const anyUnsaved = data ? [...open.keys()].some(unsaved) : undefined;
  useEffect(() => {
    if (anyUnsaved) window.addEventListener("beforeunload", stay);
    else if (anyUnsaved === false) window.removeEventListener("beforeunload", stay);
  }, [anyUnsaved]);

  const issue = find(issueId);
  const draft = issueId ? (open.get(issueId) ?? (issue?.status === "draft" ? draftOf(issue) : undefined)) : undefined;
  // An address of an issue that is gone leads to the list.
  const lost = Boolean(data && issueId && !issue && !draft);
  useEffect(() => {
    if (lost) openIssue(null);
  }, [lost, openIssue]);

  function begin(next: CampaignDraft) {
    keep(next.id, next);
    openIssue(next.id);
    window.scrollTo(0, 0);
  }
  const copy = (from: CampaignDraft) => begin(copyOf(from, data?.groups.map(group => group.id) ?? []));
  function leave() {
    if (draft && !differs(draft)) keep(draft.id, null);
    openIssue(null);
  }
  /** A draft goes at once and can come back; the server takes the same issue again. */
  async function remove(gone: CampaignDraft, stored?: CampaignView) {
    const words = open.get(gone.id) ?? (stored?.status === "draft" ? draftOf(stored) : undefined);
    if (issueId === gone.id) openIssue(null);
    try {
      if (stored) await run({ action: "remove-campaign", id: stored.id, revision: stored.revision });
      keep(gone.id, null);
      if (!words) return show(t("Aus der Liste gelöscht."));
      show(t("Entwurf gelöscht."), () => {
        const again = { ...words, revision: 0 };
        if (!stored) return begin(again);
        void run({ action: "campaign", campaign: again }).catch(error => show(errorMessage(error, t), undefined, true));
      });
    } catch (error) {
      show(errorMessage(error, t), undefined, true);
    }
  }

  const people = data?.subscribers ?? [];
  const readers = people.filter(person => person.status === "confirmed").length;
  const waiting = people.filter(person => person.status === "pending").length;
  const left = people.filter(person => person.status === "unsubscribed").length;
  const number = (count: number) => countWord(count, language, false);
  const sent = (data?.campaigns ?? [])
    .filter(item => item.status !== "draft")
    .sort((first, second) => (second.queuedAt ?? "").localeCompare(first.queuedAt ?? ""));

  const stands = data !== null && (asleep === goneOut(data.campaigns) || standsStill(data.campaigns, woken));

  const hint = <UndoHint entry={entry} onClose={close} />;
  if (!data)
    return (
      <Area wide>
        <AreaHead title={t("Newsletter")}>
          {failure && (
            <p role="alert">
              {failure}{" "}
              <button type="button" onClick={() => void reload()}>
                {t("Erneut versuchen")}
              </button>
            </p>
          )}
        </AreaHead>
        {!failure && (
          <div className={styles.waiting} role="status" aria-label={t("Wird geladen …")}>
            {[0, 1, 2].map(line => (
              <div key={line}>
                <i />
                <Skeleton lines={2} />
              </div>
            ))}
          </div>
        )}
      </Area>
    );

  if (issue && issue.status !== "draft")
    return (
      <>
        <IssueSent
          key={issue.id}
          data={data}
          issue={issue}
          stands={stands}
          run={run}
          reload={reload}
          say={show}
          onBack={leave}
          onSetup={() => {
            setTab("setup");
            openIssue(null);
          }}
          onCopy={() => copy(draftOf(issue))}
          late={
            unsaved(issue.id)
              ? {
                  keep: () => {
                    const words = open.get(issue.id)!;
                    open.delete(issue.id);
                    copy(words);
                  },
                  drop: () => keep(issue.id, null),
                }
              : undefined
          }
        />
        {hint}
      </>
    );
  if (draft)
    return (
      <>
        <IssueEditor
          key={draft.id}
          data={data}
          draft={draft}
          dirty={differs(draft)}
          site={colours}
          media={media}
          onUpload={onUpload}
          onDraft={next => keep(draft.id, next)}
          run={run}
          reload={reload}
          say={show}
          onBack={leave}
          onCopy={copy}
          onRemove={() => void remove(draft, issue)}
          onLast={
            sent[0] &&
            (() =>
              keep(draft.id, {
                ...copyOf(
                  draftOf(sent[0]),
                  data.groups.map(group => group.id),
                ),
                id: draft.id,
              }))
          }
          onSetup={() => {
            setTab("setup");
            openIssue(null);
          }}
          onReaders={() => {
            setTab("readers");
            openIssue(null);
          }}
        />
        <div className={styles.raised}>{hint}</div>
      </>
    );

  const undone = openPoints(data, site);
  const title = {
    issues:
      readers === 0
        ? t("Noch liest niemand Ihren Newsletter.")
        : readers === 1
          ? t("Ein Mensch liest Ihren Newsletter.")
          : t("{count} Menschen lesen Ihren Newsletter.", { count: number(readers) }),
    readers:
      readers === 0
        ? t("Noch liest niemand mit.")
        : readers === 1
          ? t("Ein Mensch liest mit.")
          : t("{count} Menschen lesen mit.", { count: number(readers) }),
    setup:
      undone.length === 0
        ? t("Alles ist eingerichtet.")
        : undone.length > 1
          ? t("{count} Dinge fehlen noch.", { count: number(undone.length) })
          : undone[0] === "signup"
            ? t("Es fehlt nur noch die Anmeldung auf der Website.")
            : undone[0] === "switch"
              ? t("Alles bereit, nur noch einschalten.")
              : t("Eine Sache fehlt noch."),
  }[tab];
  const toSetup = (label: string) => (
    <button type="button" onClick={() => setTab("setup")}>
      {t(label)}
    </button>
  );
  const onItsWay = sent.find(item => item.status === "queued");
  const state = {
    issues: onItsWay ? (
      <p>
        {t(
          stands || data.pausedUntil || !data.settings.enabled || !data.mailReady
            ? "Der Versand von „{subject}“ steht still, bei {0} von {1}."
            : "„{subject}“ ist unterwegs: {0} von {1} sind verschickt.",
          { subject: onItsWay.subject, 0: onItsWay.counts.sent, 1: onItsWay.audience },
        )}{" "}
        <button type="button" onClick={() => openIssue(onItsWay.id)}>
          {t("Ansehen")}
        </button>
      </p>
    ) : !data.mailReady ? (
      <p>
        {t("Schreiben können Sie schon. Zum Verschicken fehlt noch der Versand.")} {toSetup("Einrichten")}
      </p>
    ) : !data.settings.enabled ? (
      <p>
        {t("Anmeldung und Versand sind ausgeschaltet.")} {toSetup("Einschalten")}
      </p>
    ) : sent[0] ? (
      <p>
        {t("Zuletzt ging „{subject}“ hinaus, {time}.", {
          subject: sent[0].subject,
          time: spokenTime(sent[0].queuedAt ?? sent[0].updatedAt, language),
        })}
      </p>
    ) : null,
    readers:
      waiting || left ? (
        <p>
          {[
            waiting === 1
              ? t("Eine Anmeldung wartet auf die Bestätigung.")
              : waiting > 1 &&
                t("{count} Anmeldungen warten auf die Bestätigung.", { count: countWord(waiting, language) }),
            left === 1
              ? t("Eine Person hat sich abgemeldet.")
              : left > 1 && t("{count} Personen haben sich abgemeldet.", { count: countWord(left, language) }),
          ]
            .filter(Boolean)
            .join(" ")}
        </p>
      ) : null,
    setup: null,
  }[tab];
  const picture = media.find(asset => asset.type?.startsWith("image/") && !/svg/.test(asset.type));
  const create = () => begin(newIssue(colours));
  const written = data.campaigns.length + [...open.keys()].filter(id => !find(id) && unsaved(id)).length;
  // The list shows what was written here last, also of drafts that were never saved.
  const asWritten = (item: CampaignDraft) => ({ ...item, subject: item.subject.trim() || t("Ohne Betreff") });
  const listed = [
    ...[...open.values()]
      .filter(item => !find(item.id) && unsaved(item.id))
      .map((item): CampaignView => ({
        ...asWritten(item),
        status: "draft",
        updatedAt: new Date().toISOString(),
        counts: { queued: 0, sending: 0, sent: 0, skipped: 0, failed: 0, uncertain: 0 },
        audience: 0,
      })),
    ...data.campaigns.map(item =>
      item.status === "draft" && unsaved(item.id) ? { ...item, ...asWritten(open.get(item.id)!) } : item,
    ),
  ];
  return (
    <Area wide className={styles.overview}>
      <AreaHead
        title={title}
        actions={
          tab === "issues" &&
          written > 0 && (
            <Button variant="primary" data-help="newsletter-new" onClick={create}>
              <PenLine size={17} strokeWidth={1.8} aria-hidden="true" />
              {t("Neue Ausgabe")}
            </Button>
          )
        }
      >
        {state}
      </AreaHead>
      <AreaTools
        help="newsletter-tabs"
        end={
          running && (
            <Button variant="quiet" onClick={() => void reload()}>
              <RefreshCw size={16} strokeWidth={1.8} aria-hidden="true" />
              {t("Stand neu laden")}
            </Button>
          )
        }
      >
        <Segments
          label={t("Newsletter-Bereiche")}
          value={tab}
          options={[
            { value: "issues", label: t("Ausgaben") },
            { value: "readers", label: t("Leser") },
            { value: "setup", label: t("Einrichtung") },
          ]}
          onChange={setTab}
        />
      </AreaTools>
      {tab === "issues" &&
        (written > 0 ? (
          <IssueList
            issues={listed}
            brand={data.brand.name}
            unsaved={unsaved}
            onOpen={openIssue}
            onCopy={item => copy(open.get(item.id) ?? draftOf(item))}
            onRemove={item => void remove(item, find(item.id))}
          />
        ) : (
          <AreaEmpty
            title={t("Der erste Brief an Ihre Leser")}
            action={
              <Button variant="primary" data-help="newsletter-new" onClick={create}>
                <PenLine size={17} strokeWidth={1.8} aria-hidden="true" />
                {t("Erste Ausgabe schreiben")}
              </Button>
            }
            figure={
              <IssueThumb
                className={styles.big}
                design={colours}
                brand={data.brand.name}
                blocks={[
                  { id: "1", type: "text", heading: "–", body: "–" },
                  ...(picture ? [{ id: "2", type: "image" as const, src: picture.url, alt: "" }] : []),
                  { id: "3", type: "text", heading: "", body: "–" },
                  { id: "4", type: "button", label: "", href: "" },
                ]}
              />
            }
          >
            <p>
              {t(
                "Ein paar Zeilen, ein Bild, ein Knopf auf Ihre Website. Die Farben sind schon die Ihrer Website, und verschickt wird erst, wenn Sie die Empfänger gesehen haben.",
              )}
            </p>
          </AreaEmpty>
        ))}
      {tab === "readers" && <Readers data={data} run={run} say={show} onSetup={() => setTab("setup")} />}
      {tab === "setup" && <Setup data={data} run={run} say={show} />}
      {hint}
    </Area>
  );
}
