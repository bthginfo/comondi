"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, ViewTransition, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileText,
  Trash2,
} from "lucide-react";
import { mediaPlaces, type MediaPlace } from "@/lib/media-usage";
import { hasBilingualHomepage, publishedPagePath } from "@/lib/site-languages";
import type { ImagePosition, MediaAsset, WebsiteContent } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { Button, errorMessage, formatBytes, formatDate } from "../admin-ui";
import { MoreMenu, SavedMark, typingElsewhere, useSaving } from "./area";
import { Crops, FocusPoint } from "./focus-point";
import { PageThumb, placeForPath } from "./page-thumb";
import { isPicture, mediaTransitionName, ratioOf } from "./picture-wall";
import { useSiteContent } from "./site-context";
import { countWord } from "./words";
import styles from "./media-view.module.css";

const pathOf = (content: WebsiteContent, place: MediaPlace) => {
  if (place.kind === "page") {
    const page = content.pages.find(item => item.id === place.id);
    return page && publishedPagePath(page.slug, hasBilingualHomepage(content.pages));
  }
  const post = content.posts?.find(item => item.id === place.id);
  return post && `/${content.config.blog?.slug ?? "blog"}/${post.slug}`;
};

/** Pages and posts a file is used on, one entry each, with the sections it stands in. */
function groupPlaces(places: MediaPlace[]) {
  const groups = new Map<string, MediaPlace & { details: string[] }>();
  for (const place of places) {
    const key = place.kind + place.id;
    const group = groups.get(key);
    if (group) {
      if (place.detail && !group.details.includes(place.detail)) group.details.push(place.detail);
      group.publishedOnly &&= place.publishedOnly;
    } else groups.set(key, { ...place, details: place.detail ? [place.detail] : [] });
  }
  return [...groups.values()];
}

/**
 * One file, large. The picture fills the room, the words about it stand next to it. Everything saves when it is
 * done: the description when the field is left, the spot when the ring is let go.
 *
 * `describing` is the short way through all pictures without a description: write, Enter, next picture.
 */
export function MediaView({
  asset,
  position,
  total,
  left,
  describing,
  usage,
  preview,
  onUpdate,
  onStep,
  onClose,
  onDescribed,
  onRemove,
}: {
  asset: MediaAsset;
  position: number;
  total: number;
  /** Pictures without a description that follow this one. */
  left: number;
  describing: boolean;
  /** Readable places from the frame, for the case that the content itself is not at hand. */
  usage?: string[];
  /** The local picture of a file uploaded a moment ago. */
  preview?: string;
  onUpdate: (asset: MediaAsset) => Promise<void>;
  onStep: (step: number) => void;
  onClose: () => void;
  onDescribed: () => void;
  onRemove?: () => void;
}) {
  const { language, t } = useAdminLanguage();
  const site = useSiteContent();
  const root = useRef<HTMLDivElement>(null);
  const picture = isPicture(asset);
  const [alt, setAlt] = useState(asset.alt);
  const [spot, setSpot] = useState<ImagePosition>(asset.position);
  const [altState, saveAlt, setAltState] = useSaving();
  const [spotState, saveSpot] = useSaving();
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const source = preview ?? asset.url;

  // What the server has. A step to another picture saves first and never waits for the answer.
  const latest = useRef(asset);
  latest.current = asset;
  const words = useRef(alt);
  words.current = alt;
  const update = useRef(onUpdate);
  update.current = onUpdate;
  const storeAlt = useCallback(async () => {
    const value = words.current.trim();
    if (value === latest.current.alt.trim()) return true;
    setError("");
    try {
      await saveAlt(() => update.current({ ...latest.current, alt: value }));
      return true;
    } catch (reason) {
      setError(errorMessage(reason, t));
      return false;
    }
  }, [saveAlt, t]);
  const leave = useRef(storeAlt);
  leave.current = storeAlt;
  useEffect(() => () => void leave.current(), []);

  async function storeSpot(next: ImagePosition) {
    setSpot(next);
    setError("");
    try {
      await saveSpot(() => update.current({ ...latest.current, alt: words.current.trim(), position: next }));
    } catch (reason) {
      setSpot(latest.current.position);
      setError(errorMessage(reason, t));
    }
  }

  const places = site ? mediaPlaces(asset.url, site.content, site.published) : null;
  const groups = places ? groupPlaces(places) : [];
  const used = places ? places.length > 0 : Boolean(usage?.length);

  // Arrow keys turn the pages, Escape and the space bar lead back to the wall.
  const keys = useRef<(event: KeyboardEvent) => void>(() => {});
  keys.current = event => {
    if (event.key === "Escape" && !event.defaultPrevented && root.current?.contains(document.activeElement)) {
      const target = document.activeElement as HTMLElement;
      if (document.querySelector("dialog[open], [popover]:popover-open")) return;
      event.preventDefault();
      if (target.matches("textarea")) target.blur();
      onClose();
      return;
    }
    if (typingElsewhere(event, root.current)) return;
    if (event.key === "ArrowRight" && position < total - 1) onStep(1);
    else if (event.key === "ArrowLeft" && position > 0) onStep(-1);
    else if (event.key === " " && !(event.target as Element).closest?.("button, a, summary")) onClose();
    else return;
    event.preventDefault();
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => keys.current(event);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // The view takes the focus, so the arrow keys work at once and screen readers hear which picture is open.
  const heading = useRef<HTMLHeadingElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    if (describing && picture) field.current?.focus({ preventScroll: true });
    else if (!root.current?.contains(document.activeElement)) heading.current?.focus({ preventScroll: true });
  }, [describing, picture]);

  // A flick to the side turns the page on a touch screen.
  const swipe = useRef<{ id: number; x: number; y: number } | null>(null);

  return (
    <div ref={root} className={styles.view} data-help="media-dialog" data-describing={describing || undefined}>
      <header className={styles.bar}>
        <button type="button" className={styles.back} onClick={onClose}>
          <ArrowLeft size={18} strokeWidth={1.8} aria-hidden="true" />
          {t("Alle Bilder")}
        </button>
        <span className={styles.spacer} />
        <span className={styles.count}>{t("{n} von {total}", { n: position + 1, total })}</span>
        <button
          type="button"
          className="cms-icon-button"
          aria-label={t("Voriges Bild")}
          title={t("Voriges Bild")}
          disabled={position <= 0}
          onClick={() => onStep(-1)}
        >
          <ChevronLeft size={20} strokeWidth={1.7} />
        </button>
        <button
          type="button"
          className="cms-icon-button"
          aria-label={t("Nächstes Bild")}
          title={t("Nächstes Bild")}
          disabled={position >= total - 1}
          onClick={() => onStep(1)}
        >
          <ChevronRight size={20} strokeWidth={1.7} />
        </button>
        <MoreMenu
          label={t("Weitere Aktionen")}
          items={[
            {
              label: t("Datei herunterladen"),
              icon: Download,
              onSelect: () => {
                const link = document.createElement("a");
                link.href = asset.url;
                link.download = asset.name;
                link.click();
              },
            },
            {
              label: copied ? t("Adresse kopiert") : t("Dateiadresse kopieren"),
              icon: copied ? Check : Copy,
              onSelect: () =>
                void navigator.clipboard
                  .writeText(asset.url)
                  .then(() => {
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  })
                  .catch(() =>
                    setError(
                      t(
                        "Die Adresse konnte nicht kopiert werden. Öffnen Sie die Datei und kopieren Sie die Adresse im Browser.",
                      ),
                    ),
                  ),
            },
            onRemove && {
              label: t("Datei löschen") + " …",
              icon: Trash2,
              danger: true,
              separated: true,
              onSelect: onRemove,
            },
          ]}
        />
      </header>

      <div
        className={styles.stage}
        onPointerDown={event => {
          if (event.pointerType === "mouse" || (event.target as Element).closest("[data-focus-handle]")) return;
          swipe.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        }}
        onPointerUp={event => {
          const start = swipe.current;
          swipe.current = null;
          if (!start || start.id !== event.pointerId) return;
          const dx = event.clientX - start.x,
            dy = event.clientY - start.y;
          if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
          if (dx < 0 && position < total - 1) onStep(1);
          else if (dx > 0 && position > 0) onStep(-1);
        }}
        onPointerCancel={() => {
          swipe.current = null;
        }}
      >
        {picture ? (
          <FocusPoint
            key={asset.id}
            className={styles.picture}
            src={source}
            alt={alt || asset.name}
            position={spot}
            ratio={ratioOf(asset)}
            help="media-focus"
            onMove={setSpot}
            onChange={next => void storeSpot(next)}
          >
            <ViewTransition name={mediaTransitionName(asset.id)} share="cms-media" default="none">
              {/* eslint-disable-next-line @next/next/no-img-element -- the original file, large */}
              <img src={source} alt={alt || asset.name} draggable={false} />
            </ViewTransition>
          </FocusPoint>
        ) : (
          <a className={styles.document} href={asset.url} target="_blank" rel="noopener noreferrer">
            <FileText size={40} strokeWidth={1.3} aria-hidden="true" />
            <strong>{asset.name}</strong>
            <span>
              {t("Dokument öffnen")} <ArrowUpRight size={15} aria-hidden="true" />
            </span>
          </a>
        )}
      </div>

      <div className={styles.words}>
        <h1 ref={heading} tabIndex={-1} className={styles.name}>
          {asset.name}
        </h1>
        <section className={styles.block} data-help="media-alt">
          <div className={styles.blockHead}>
            <label htmlFor="media-alt">{picture ? t("Was ist zu sehen?") : t("Worum geht es?")}</label>
            <SavedMark state={altState} />
          </div>
          <textarea
            ref={field}
            id="media-alt"
            rows={2}
            maxLength={500}
            data-autofocus={describing || undefined}
            value={alt}
            placeholder={t("Zum Beispiel: Zwei Stühle am Fenster der Werkstatt.")}
            aria-describedby="media-alt-hint"
            enterKeyHint={describing ? "next" : "done"}
            onChange={event => {
              setAlt(event.target.value.replace(/\n/g, " "));
              if (altState !== "idle") setAltState("idle");
            }}
            onBlur={() => void storeAlt()}
            onKeyDown={event => {
              if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
              event.preventDefault();
              if (describing) onDescribed();
              else event.currentTarget.blur();
            }}
          />
          <p id="media-alt-hint" className={styles.hint}>
            {t("Ein Satz genügt. Er wird vorgelesen, wenn jemand nicht sehen kann, und hilft bei der Google-Suche.")}
          </p>
          {describing && (
            <div className={styles.next}>
              <Button variant="primary" onClick={onDescribed}>
                {left ? t("Nächstes Bild") : t("Fertig")}
                {left > 0 && <ChevronRight size={17} aria-hidden="true" />}
              </Button>
              <span>
                {left
                  ? t(left === 1 ? "Noch {n} Bild danach" : "Noch {n} Bilder danach", {
                      n: countWord(left, language).toLocaleLowerCase(language),
                    })
                  : t("Das ist das letzte.")}
              </span>
            </div>
          )}
        </section>
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        {picture && !describing && (
          <section className={styles.block}>
            <div className={styles.blockHead}>
              <h2>{t("So wird zugeschnitten")}</h2>
              <SavedMark state={spotState} />
            </div>
            <Crops src={source} position={spot} />
            <p className={styles.hint}>
              {t(
                "Ziehen Sie den Ring auf das Wichtigste im Bild. Das gilt, wenn Sie es neu einsetzen; vorhandene Stellen behalten ihren Ausschnitt.",
              )}
            </p>
          </section>
        )}
        {!describing && (
          <section className={styles.block} data-help="media-usage">
            <div className={styles.blockHead}>
              <h2>{used ? t("Wird verwendet auf") : t("Wird noch nirgends verwendet")}</h2>
            </div>
            {places ? (
              groups.length > 0 && (
                <ul className={styles.places}>
                  {groups.slice(0, 8).map(place => {
                    const content = place.publishedOnly ? (site!.published ?? site!.content) : site!.content;
                    const path = place.kind === "settings" ? undefined : pathOf(content, place);
                    const target = path ? placeForPath(content, path) : undefined;
                    const text: ReactNode = (
                      <>
                        {target && <PageThumb place={target} aspect="4 / 3" className={styles.placeThumb} />}
                        <span>
                          <strong>{place.kind === "settings" ? t("Einstellungen der Website") : place.title}</strong>
                          <small>
                            {[
                              place.kind === "post" ? t("Beitrag") : place.details.map(detail => t(detail)).join(", "),
                              place.publishedOnly && t("nur noch in der Online-Fassung"),
                            ]
                              .filter(Boolean)
                              .join(", ")}
                          </small>
                        </span>
                      </>
                    );
                    return (
                      <li key={place.kind + place.id}>
                        {place.kind === "page" && site!.openPage ? (
                          <button type="button" onClick={() => site!.openPage?.(place.id)}>
                            {text}
                          </button>
                        ) : path ? (
                          <a href={path} target="_blank" rel="noopener noreferrer">
                            {text}
                          </a>
                        ) : (
                          <span>{text}</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )
            ) : (
              <ul className={styles.lines}>
                {usage?.slice(0, 8).map(place => (
                  <li key={place}>{place}</li>
                ))}
              </ul>
            )}
          </section>
        )}
        {!describing && (
          <dl className={styles.facts}>
            {asset.width && asset.height ? (
              <div>
                <dt>{t("Größe")}</dt>
                <dd>
                  {asset.width} × {asset.height} {t("Bildpunkte")}
                </dd>
              </div>
            ) : null}
            <div>
              <dt>{t("Datei")}</dt>
              <dd>
                {formatBytes(asset.size, language)}, {formatDate(asset.createdAt, false, language)}
              </dd>
            </div>
          </dl>
        )}
      </div>
    </div>
  );
}
