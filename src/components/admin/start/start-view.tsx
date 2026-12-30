"use client";

/**
 * "Heute", the first view of the workspace. The frame stays open here: its ground, the dark brand colour of the
 * website, runs on behind the headline, and the sheet with the daily work begins lower. The home page lies across both.
 *
 *   state as a headline · the home page as the way into the editor · the one thing that comes next
 *   inquiries · pages to go on with · visits · what is coming up · what is missing before the launch
 *
 * Publishing has its one button in the frame; the start view says what it would bring online.
 */
import { ArrowUpRight } from "lucide-react";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { DEFAULT_INQUIRY_SUBJECT } from "@/lib/inquiry-subject";
import type { OperationAction } from "@/lib/operations/model";
import type { AdminBootstrap, WebsiteContent } from "@/lib/types";
import { hasBilingualHomepage, publishedPagePath } from "@/lib/site-languages";
import type { AdminView } from "../admin-app";
import { useMedia } from "../admin-kit";
import { useAdminLanguage } from "../admin-language";
import { countWord, daysAgo, shortTime, spokenTime } from "../area/words";
import type { SettingTab } from "../setting-tabs";
import { SiteMiniature } from "../site-miniature";
import type { PublishStatus } from "../workspace-frame";
import { BeforeLaunch } from "./before-launch";
import { ComingUpBlock } from "./coming-up";
import { Deck } from "./deck";
import { readRecentPages } from "./recent-pages";
import { Stage } from "./stage";
import styles from "./start.module.css";
import {
  launchPoints,
  nextStep,
  startHeadline,
  startPages,
  startState,
  waitingChanges,
  type StartTarget,
} from "./state";
import { VisitsBlock } from "./visits";
import { Workings } from "./workings";

export type StartViewProps = {
  data: AdminBootstrap;
  content: WebsiteContent;
  /** The same state the frame shows (workspace-frame.tsx). */
  status: PublishStatus;
  tourComplete: boolean;
  onNavigate: (view: AdminView) => void;
  onOpenPage: (pageId: string, options?: { sectionId?: string; device?: "desktop" | "mobile" }) => void;
  onOpenInquiry: (id: string) => void;
  onOpenSettings: (tab: SettingTab) => void;
  onOperation: (action: OperationAction) => void;
  onSave: () => void;
  /** Opens the comparison with what is online. */
  onReview?: () => void;
  onStartTour: () => void;
  onSkipTour: () => void;
};

const SEEN = "ws-admin-start-seen";
/** "E-Mail-Adresse" stays in one piece; a browser would break it after its first letter. */
const unbroken = (text: string) =>
  text.split(/(E-Mail(?:-\p{L}+)?)/u).map((part, index) =>
    index % 2 ? (
      <span key={index} className={styles.unbroken}>
        {part}
      </span>
    ) : (
      part
    ),
  );

/** The one entrance of the day: the first time the start view opens in this window. */
function firstVisit() {
  try {
    if (window.sessionStorage.getItem(SEEN)) return false;
    window.sessionStorage.setItem(SEEN, "1");
    return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

export function StartView({
  data,
  content,
  status,
  tourComplete,
  onNavigate,
  onOpenPage,
  onOpenInquiry,
  onOpenSettings,
  onOperation,
  onSave,
  onReview,
  onStartTour,
  onSkipTour,
}: StartViewProps) {
  const { t, language } = useAdminLanguage();
  const phone = useMedia("(max-width: 760px)");
  const { published, publishedAt } = data.state;
  const home = content.pages.find(page => page.slug === "") ?? content.pages[0];
  const launch = useRef<HTMLElement>(null);

  // The pictures come up once they are there; nobody waits longer than a moment for them.
  const [arriving, setArriving] = useState(firstVisit);
  const arrive = useCallback(() => setArriving(false), []);
  useEffect(() => {
    if (!arriving) return;
    const timer = setTimeout(arrive, 1400);
    return () => clearTimeout(timer);
  }, [arriving, arrive]);

  const waiting = useMemo(() => waitingChanges(published, content), [published, content]);
  const points = useMemo(
    () => launchPoints({ draft: content, published, siteUrl: data.settings.siteUrl }),
    [content, published, data.settings.siteUrl],
  );
  const open = points.filter(point => point.state !== "done").length;
  const launched = process.env.NEXT_PUBLIC_DESIGN_REVIEW === "false";
  const state = startState({ status: status.kind, launched, everPublished: Boolean(publishedAt), open });
  const number = (count: number) => {
    const word = countWord(count, language);
    return language === "en" || count > 12 ? word.toLowerCase() : word.toLocaleLowerCase("de");
  };
  const headline = startHeadline(state, { changes: waiting.length, open }, number);
  const step = useMemo(
    () => nextStep({ points, tourComplete, smtpReady: data.system.smtp, media: data.media, published }),
    [points, tourComplete, data.system.smtp, data.media, published],
  );
  const [recent] = useState(readRecentPages);
  const pages = useMemo(
    () => startPages({ content, home, waiting, recent, limit: phone ? 5 : 3 }),
    [content, home, waiting, recent, phone],
  );
  const changed = useMemo(
    () => new Set(waiting.flatMap(change => (change.pageId === home?.id && change.sectionId) || [])),
    [waiting, home?.id],
  );
  const working = pages.some(entry => entry.changes > 0 || entry.at);
  const modules = data.state.draft.config.modules;
  const bilingual = hasBilingualHomepage(content.pages);
  const titleOf = (path: string) =>
    content.pages.find(page => publishedPagePath(page.slug, bilingual) === path)?.title ?? path;

  function openTarget(target: StartTarget) {
    if (target.kind === "page") onOpenPage(target.pageId, { sectionId: target.sectionId });
    else if (target.kind === "settings") onOpenSettings(target.tab);
    else if (target.kind === "tour") onStartTour();
    else onNavigate(target.view);
  }
  function showLaunch() {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    launch.current?.scrollIntoView({ block: "start", behavior: reduced ? "auto" : "smooth" });
    launch.current?.focus({ preventScroll: true });
  }

  const unsaved = status.kind === "waiting" ? status.unsaved : 0;
  const first = waiting[0] && t(waiting[0].message, waiting[0].values);
  const line: ReactNode =
    state === "publishing" ? (
      t("Das dauert nur einen Moment.")
    ) : state === "published" ? (
      t("Besucher sehen ab jetzt den neuen Stand.")
    ) : state === "waiting" ? (
      <>
        {waiting.length === 1
          ? first + "."
          : waiting.length === 2
            ? t("{p1} und eine weitere.", { p1: first })
            : waiting.length > 2 && t("{p1} und {p2} weitere.", { p1: first, p2: number(waiting.length - 1) })}{" "}
        {unsaved > 0 ? (
          <button type="button" onClick={onSave}>
            {t("Jetzt sichern")}
          </button>
        ) : (
          onReview && (
            <button type="button" onClick={onReview}>
              {t("Vergleichen")}
            </button>
          )
        )}
      </>
    ) : publishedAt ? (
      t("Zuletzt veröffentlicht {p1}.", { p1: spokenTime(publishedAt, language) })
    ) : (
      t("Was Sie hier sehen, ist Ihr Entwurf. Besucher sehen ihn erst nach dem Start.")
    );

  return (
    <div className={styles.start} data-state={state} data-arriving={arriving || undefined}>
      <div className={styles.grid}>
        <div className={styles.paper} aria-hidden="true" />
        <header className={styles.head} data-help="dashboard-status">
          <h1 className={styles.headline}>{t(headline.message, headline.values)}</h1>
          <p
            className={styles.line}
            data-tone={state === "waiting" ? "waiting" : state === "countdown" ? "draft" : "online"}
          >
            <i aria-hidden="true" />
            <span>{line}</span>
          </p>
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.primary}
              onClick={() => onNavigate(unsaved > 0 ? "editor" : "pages")}
            >
              {t("Website bearbeiten")}
            </button>
            <button type="button" className={styles.secondary} onClick={() => onNavigate("design")}>
              {t("Design ändern")}
            </button>
            <a className={styles.secondary} href="/" target="_blank" rel="noopener noreferrer">
              {t("Ansehen")}
              <ArrowUpRight size={16} strokeWidth={1.9} aria-hidden="true" />
            </a>
          </div>
        </header>

        <div className={styles.picture}>
          {home &&
            (phone ? (
              <Deck
                content={content}
                pages={[{ page: home, changes: waiting.filter(change => change.pageId === home.id).length }, ...pages]}
                celebrating={state === "published"}
                onOpen={id => onOpenPage(id)}
                onShown={arrive}
              />
            ) : (
              <Stage
                content={content}
                page={home}
                changed={changed}
                celebrating={state === "published"}
                onOpen={(sectionId, device) => onOpenPage(home.id, { sectionId, device })}
                onShown={arrive}
              />
            ))}
        </div>

        {step && (
          <section className={styles.next} aria-labelledby="cms-start-next" data-help="dashboard-tasks">
            <h2 id="cms-start-next">
              <span>{t("Als Nächstes")}</span> {unbroken(t(step.step.message, step.step.values))}
            </h2>
            <p>{t(step.why.message, step.why.values)}</p>
            <div>
              {step.target && (
                <button type="button" className={styles.do} onClick={() => openTarget(step.target!)}>
                  {t(step.action)}
                </button>
              )}
              {step.id === "tour" ? (
                <button type="button" className={styles.aside} onClick={onSkipTour}>
                  {t("Nicht jetzt")}
                </button>
              ) : (
                open > 1 && (
                  <button type="button" className={styles.aside} onClick={showLaunch}>
                    {t("Alle {p1} Punkte", { p1: open })}
                  </button>
                )
              )}
            </div>
          </section>
        )}

        <div className={styles.side}>
          <InquiriesBlock data={data} onOpen={onOpenInquiry} onShowAll={() => onNavigate("inquiries")} />
          {!phone && pages.length > 0 && (
            <section className={styles.block} aria-labelledby="cms-start-pages">
              <header className={styles.blockHead}>
                <h2 id="cms-start-pages">{working ? t("Weiterarbeiten") : t("Weitere Seiten")}</h2>
                <button type="button" className={styles.blockLink} onClick={() => onNavigate("pages")}>
                  {t("Alle {p1}", { p1: content.pages.length })}
                </button>
              </header>
              <ul className={styles.rows}>
                {pages.map(({ page, changes, at }) => (
                  <li key={page.id}>
                    <button type="button" className={styles.pageRow} onClick={() => onOpenPage(page.id)}>
                      <span className={styles.thumb}>
                        <SiteMiniature content={content} pageId={page.id} device="desktop" aspect="16 / 10" />
                      </span>
                      <span>
                        <strong>{page.title}</strong>
                        <small>
                          {changes === 1
                            ? t("1 Änderung wartet")
                            : changes > 1
                              ? t("{p1} Änderungen warten", { p1: changes })
                              : at
                                ? daysAgo(at) === 0
                                  ? t("Heute geöffnet")
                                  : daysAgo(at) === 1
                                    ? t("Gestern geöffnet")
                                    : t("Vor {p1} Tagen geöffnet", { p1: daysAgo(at) })
                                : "/" + page.slug}
                        </small>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <VisitsBlock titleOf={titleOf} onOpen={() => onNavigate("analytics")} />
          <ComingUpBlock
            consultations={modules?.consultations?.enabled === true}
            planner={modules?.socialStudio?.enabled === true && modules?.socialPublishing?.enabled === true}
            onOpen={onNavigate}
          />
        </div>

        <div className={styles.rest}>
          {open > 0 && <BeforeLaunch ref={launch} points={points} onOpen={openTarget} />}
          <Workings
            data={data}
            onOperation={onOperation}
            onOpenPages={() => onNavigate("pages")}
            onOpenSettings={() => onNavigate("settings")}
          />
        </div>
      </div>
    </div>
  );
}

/** New messages first, at most three. Without a new one the last ones stand there, without a mark. */
function InquiriesBlock({
  data,
  onOpen,
  onShowAll,
}: {
  data: AdminBootstrap;
  onOpen: (id: string) => void;
  onShowAll: () => void;
}) {
  const { t, language } = useAdminLanguage();
  const heading = useId();
  const fresh = data.inquiries.filter(inquiry => inquiry.status === "new").length;
  const list = data.inquiries
    .filter(inquiry => inquiry.status !== "spam")
    .sort((a, b) => Number(b.status === "new") - Number(a.status === "new") || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 3);
  return (
    <section className={styles.block} aria-labelledby={heading}>
      <header className={styles.blockHead}>
        <h2 id={heading}>{t("Anfragen")}</h2>
        {list.length > 0 && (
          <button type="button" className={styles.blockLink} onClick={onShowAll}>
            {fresh ? t("{p1} neu", { p1: fresh }) : t("Alle ansehen")}
          </button>
        )}
      </header>
      {list.length ? (
        <ul className={styles.rows}>
          {list.map(inquiry => (
            <li key={inquiry.id}>
              <button
                type="button"
                className={styles.message}
                data-new={inquiry.status === "new" || undefined}
                onClick={() => onOpen(inquiry.id)}
              >
                <strong>{inquiry.name}</strong>
                {/* The inbox groups by day; here the day has to stand in the row. */}
                <time dateTime={inquiry.createdAt}>
                  {daysAgo(inquiry.createdAt) === 1 ? t("Gestern") : shortTime(inquiry.createdAt, language)}
                </time>
                {/* The form's own subject says nothing; then the first words of the message do. */}
                <span>
                  {inquiry.subject && inquiry.subject !== DEFAULT_INQUIRY_SUBJECT ? inquiry.subject : inquiry.message}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.quiet}>{t("Was Besucher Ihnen schreiben, steht hier zuerst.")}</p>
      )}
    </section>
  );
}
