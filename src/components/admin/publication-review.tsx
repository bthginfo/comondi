"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ArrowLeft, Monitor, Smartphone } from "lucide-react";
import type { AdminTranslator } from "@/lib/admin-i18n/locale";
import { searchHints } from "@/lib/publish-hints";
import type { CmsState, PageContent, WebsiteContent } from "@/lib/types";
import { useAdminLanguage } from "./admin-language";
import { useMedia } from "./admin-kit";
import { Button } from "./admin-ui";
import { countWord } from "./area/words";
import { StageDialog } from "./editor/stage-dialog";
import type { PreviewScreen as PreviewDevice } from "./preview-viewport";
import type { PublicationFailure } from "./publication-failure";
import {
  publicationBlocks,
  publicationPlaceholders,
  publicationReview,
  type ReviewArea,
  type ReviewEntry,
  type ReviewNote,
} from "./publication/publication-model";
import { PublicationStage, type StageDevice, type StageMoment, type StageSide } from "./publication/publication-stage";
import { PublishedWords, ReviewWords } from "./publication/publication-words";
import { useHold } from "./use-hold";
import styles from "./publication/publication-review.module.css";

export { publicationFailure, type PublicationFailure } from "./publication-failure";

/** The whole moment is for the first time in a session; after that the line closes and the work goes on. */
let publishedBefore = false;

/**
 * The last look before something goes online, and the moment it does: the changes as sentences, the real page with
 * what is new, and a line around it that runs until the server has answered.
 */
export function PublicationReview({
  state,
  onClose,
  onConfirm,
  busy,
  done = false,
  error,
  onReload,
  t: translate,
  pathFor,
  siteUrl,
  onPreview,
  onOpenSettings,
}: {
  state: CmsState;
  /** A failed publication is reported here, above everything else. A plain text counts as retryable. */
  error?: string | PublicationFailure | null;
  /** Loads the current draft after a conflict, before publishing again. */
  onReload?: () => void;
  onClose: () => void;
  onConfirm: () => void;
  /** The server has not answered yet. */
  busy: boolean;
  /** It is online. The dialog shows it and closes itself. */
  done?: boolean;
  t?: AdminTranslator;
  pathFor?: (page: PageContent, snapshot: WebsiteContent) => string;
  /** Address of the website, for the link to pass on. */
  siteUrl?: string;
  /** Opens a place of the draft in the editor. */
  onPreview?: (pageId: string | undefined, device: PreviewDevice, sectionId?: string) => void;
  onOpenSettings?: (area: ReviewArea) => void;
}) {
  const { t: ownTranslator, language } = useAdminLanguage();
  const t = translate ?? ownTranslator;
  const title = useId();
  const phone = useMedia("(max-width: 760px)");
  const wide = useMedia("(min-width: 1240px)");
  const [device, setDevice] = useState<StageDevice>("desktop");
  const [selected, setSelected] = useState<string>();
  const [wish, setWish] = useState<StageSide>("after");
  const [slider, setSlider] = useState(50);
  const [alike, setAlike] = useState<string>();
  const [closed, setClosed] = useState(false);
  // What was published is no longer a difference: the list stays as it was when the button was pressed.
  const [sent, setSent] = useState<CmsState | null>(null);

  const moment: StageMoment = done ? (closed ? "done" : "closing") : busy ? "running" : "review";
  const looking = moment === "review";
  const { draft, published, publishedAt } = (!looking && sent) || state;
  const first = !publishedAt;
  const review = useMemo(() => publicationReview(published, draft, first), [published, draft, first]);
  const blocks = useMemo(() => publicationBlocks(draft), [draft]);
  const placeholders = useMemo(() => publicationPlaceholders(draft), [draft]);
  const hints = useMemo(() => searchHints(draft, published), [draft, published]);
  const failure: PublicationFailure | null =
    typeof error === "string" ? { message: error, kind: "retry" } : (error ?? null);

  const all = useMemo(() => review.groups.flatMap(group => group.entries), [review]);
  const onlyLooks = all.length > 0 && all.every(entry => entry.change?.kind === "look");
  const current = all.find(entry => entry.key === selected) ?? (onlyLooks || first ? all[0] : undefined);
  const home = review.views.get(review.home);
  const chosen = review.views.get(current?.view ?? review.start);
  // A page that is gone is no picture for "online".
  const view = !looking && !chosen?.after ? home : chosen;
  const here = useMemo(() => all.filter(entry => entry.view === view?.id), [all, view?.id]);
  const both = Boolean(view?.after && view.before);
  const side: StageSide = !view?.after ? "before" : !both || !looking ? "after" : wish;
  const change = current?.change;
  const unseen = change?.kind === "search" || Boolean(change?.message.startsWith("Bildbeschreibung"));
  // Two pictures that match exactly are compared best at their border.
  const wipe =
    both &&
    (change?.kind === "look" || change?.kind === "image") &&
    !unseen &&
    alike !== undefined &&
    alike === view?.id;
  const comparable = both && !wipe && !unseen;
  const hold = useHold(side === "before", shown => setWish(shown ? "before" : "after"));

  const blocked = blocks.length > 0 || failure?.kind === "conflict";
  const confirm = () => {
    if (!looking || blocked) return;
    setSent(state);
    setClosed(false);
    setWish("after");
    onConfirm();
  };
  const finish = () => {
    if (publishedBefore) onClose();
    else {
      publishedBefore = true;
      setClosed(true);
    }
  };
  const select = (entry: ReviewEntry) => {
    setSelected(entry.key);
    // What disappears is to be seen where it still stands.
    setWish(entry.change?.removedId ? "before" : "after");
    setSlider(50);
  };
  const shownDevice: PreviewDevice = phone ? "mobile" : wide ? "desktop" : device;
  const fix = (note: ReviewNote) =>
    note.pageId
      ? onPreview?.(note.pageId, shownDevice, note.sectionId)
      : note.settings && onOpenSettings?.(note.settings);
  const reachable = (note: ReviewNote): ReviewNote => ({
    ...note,
    pageId: onPreview && note.pageId,
    settings: onOpenSettings && note.settings,
  });
  const root = useRef<HTMLDivElement>(null);
  const failed = Boolean(failure) && looking;
  // Sending has taken the focus away; after a failure it stands on the way out.
  useEffect(() => {
    if (!failed) return;
    setSent(null);
    root.current
      ?.querySelector<HTMLElement>('[role="alert"] button, [data-help="publish-now"]:enabled')
      ?.focus({ preventScroll: true });
  }, [failed]);

  /* The end of the sentence "Drei Änderungen …" and the page that opens. */
  const places = [...new Set(all.map(entry => entry.view))].map(id => review.views.get(id)!);
  const single = places.length === 1 && places[0].after ? places[0] : undefined;
  const everywhere = all.some(({ change }) => change && !change.pageId && !change.postId && !change.template);
  const where =
    everywhere || !places.every(place => place.pageId)
      ? t("auf Ihrer Website")
      : places.length > 1
        ? t("auf {p1} Seiten", { p1: countWord(places.length, language).toLocaleLowerCase(language) })
        : single?.id === review.home
          ? t("auf der Startseite")
          : t("auf „{p1}“", { p1: single?.after?.page.title ?? "" });
  const target = (single && !single.id.startsWith("template-") ? single : home)?.after?.page;
  const path = target ? (pathFor?.(target, draft) ?? "/" + target.slug) : "/";

  const caption = !view?.after
    ? t("Diese Seite geht offline")
    : !view.before
      ? first
        ? t("So geht Ihre Website online")
        : t("Diese Seite ist neu")
      : unseen
        ? t("Auf der Seite selbst ist davon nichts zu sehen")
        : wipe
          ? t("Links bisher, rechts neu")
          : side === "before"
            ? change?.removedId
              ? t("Dieser Abschnitt fällt weg")
              : t("So steht es bisher online")
            : review.count
              ? t("Was neu ist, ist getönt")
              : t("So steht es im Entwurf");
  const publishButton = (
    <Button
      variant="live"
      className={styles.online}
      data-help="publish-now"
      disabled={!looking || blocked}
      onClick={confirm}
    >
      {failure?.kind === "retry" ? t("Erneut versuchen") : t("Jetzt veröffentlichen")}
    </Button>
  );
  return (
    <StageDialog labelledBy={title} help="publication-review" onClose={onClose}>
      <div
        ref={root}
        className={styles.review}
        data-moment={moment}
        onKeyDown={(event: KeyboardEvent) => {
          if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey)) return;
          event.preventDefault();
          confirm();
        }}
      >
        <h1 id={title} className="cms-visually-hidden">
          {t("Veröffentlichung prüfen")}
        </h1>
        <p className="cms-visually-hidden" role="status">
          {moment === "running" ? t("Geht online …") : moment === "done" ? t("Jetzt online.") : ""}
        </p>
        <header className={styles.head}>
          <button
            type="button"
            className={styles.back}
            onClick={onClose}
            data-away={moment === "done" || undefined}
            inert={moment === "done"}
          >
            <ArrowLeft size={18} aria-hidden="true" />
            {t("Weiter bearbeiten")}
          </button>
          {!phone && (
            <>
              <div className={styles.compare} data-away={!looking || undefined} inert={!looking}>
                {!wide && (
                  <>
                    {(["desktop", "mobile"] as const).map(option => (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={device === option}
                        aria-label={option === "desktop" ? t("Computer") : t("Handy")}
                        title={option === "desktop" ? t("Computer") : t("Handy")}
                        onClick={() => setDevice(option)}
                      >
                        {option === "desktop" ? <Monitor size={17} /> : <Smartphone size={17} />}
                      </button>
                    ))}
                    <i aria-hidden="true" className={comparable ? undefined : styles.caption} />
                  </>
                )}
                <span className={styles.caption}>{caption}</span>
                {comparable && (
                  <>
                    <i aria-hidden="true" className={styles.caption} />
                    <button type="button" className={styles.hold} {...hold}>
                      {t("Bisher online zeigen")}
                    </button>
                  </>
                )}
              </div>
              <div data-away={!looking || undefined} inert={!looking}>
                {publishButton}
              </div>
            </>
          )}
        </header>
        <div className={styles.words} data-away={!looking || undefined} inert={!looking}>
          <ReviewWords
            review={review}
            first={first}
            blocks={blocks.map(reachable)}
            placeholders={placeholders.map(reachable)}
            hints={hints}
            failure={failure}
            current={current}
            onSelect={select}
            onFix={fix}
            onEdit={
              onPreview && ((entry, from) => onPreview(from.pageId, shownDevice, entry.change?.sectionId ?? undefined))
            }
            onArea={onOpenSettings}
            onReload={onReload}
            language={language}
            t={t}
          />
          {phone && (
            <footer className={styles.foot}>
              {comparable && (
                <button type="button" className={styles.hold} {...hold}>
                  {t("Bisher")}
                </button>
              )}
              {publishButton}
            </footer>
          )}
        </div>
        {!looking && (
          <PublishedWords
            done={moment === "done"}
            count={first ? 0 : review.count}
            first={first}
            where={where}
            path={path}
            siteUrl={siteUrl}
            phone={phone}
            onClose={onClose}
            language={language}
            t={t}
          />
        )}
        <div className={styles.scene}>
          <PublicationStage
            view={view}
            entries={here}
            current={current}
            devices={phone ? phoneOnly : wide ? bothDevices : device === "desktop" ? desktopOnly : phoneOnly}
            side={side}
            slider={wipe ? slider : undefined}
            onSlider={setSlider}
            onAlike={same => setAlike(same ? view?.id : undefined)}
            moment={moment}
            held={Boolean(failure)}
            phone={phone}
            onClosed={finish}
          />
        </div>
      </div>
    </StageDialog>
  );
}
const phoneOnly: readonly StageDevice[] = ["mobile"];
const desktopOnly: readonly StageDevice[] = ["desktop"];
const bothDevices: readonly StageDevice[] = ["desktop", "mobile"];
