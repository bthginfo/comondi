"use client";

import { useRef, useState, ViewTransition, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { Check, FileText, PenLine, RefreshCw, X } from "lucide-react";
import { responsiveSrcSet } from "@/lib/responsive-image";
import type { MediaAsset } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { Ring } from "../admin-kit";
import styles from "./picture-wall.module.css";

/** A picture on its way into the library. It stands in the wall from the first moment. */
export interface UploadEntry {
  id: string;
  name: string;
  /** Object URL of the local file; empty when this browser cannot show it (HEIC). */
  url: string;
  ratio?: number;
  stage: "waiting" | "prepare" | "send" | "error";
  error?: string;
}

export const isPicture = (asset: Pick<MediaAsset, "type">) => asset.type.startsWith("image/");
/** The picture keeps its place when it opens: tile and large view share this name. */
export const mediaTransitionName = (id: string) => "cms-media-" + id.replace(/[^\w-]/g, "-");

/** Proportions of pictures that were stored without their size, known once they have loaded in the wall. */
const measured = new Map<string, number>();
export const ratioOf = (asset: MediaAsset) =>
  asset.width && asset.height
    ? asset.width / asset.height
    : (measured.get(asset.id) ?? (isPicture(asset) ? 1.5 : 0.77));

const clamp = (ratio: number) => Math.min(6, Math.max(0.34, ratio));
const box = (ratio: number) => ({ "--r": clamp(ratio).toFixed(4) }) as CSSProperties;

/**
 * All pictures in their real proportions, in rows of equal height: every picture takes a share of the row that matches
 * its width. The order in the page is the reading order, so the keyboard and the eye go the same way.
 * One tile is in the tab order; arrow keys, Home and End move through the wall.
 */
export function PictureWall({
  media,
  uploads = [],
  dropping = 0,
  label,
  compact,
  selected,
  selecting,
  current,
  previews,
  marks = true,
  help,
  onOpen,
  onToggle,
  onRetry,
  onDismiss,
}: {
  media: readonly MediaAsset[];
  uploads?: readonly UploadEntry[];
  /** So many files hover over the area right now; they get their places before they are dropped. */
  dropping?: number;
  label: string;
  /** Lower rows, for a dialog. */
  compact?: boolean;
  selected?: ReadonlySet<string>;
  /** A click selects instead of opening. */
  selecting?: boolean;
  /** Address of the picture in use. */
  current?: string;
  /** Local pictures of files uploaded a moment ago, by id: they show at once. */
  previews?: ReadonlyMap<string, string>;
  /** Marks pictures without a description. */
  marks?: boolean;
  help?: string;
  onOpen: (asset: MediaAsset) => void;
  onToggle?: (asset: MediaAsset, range: boolean) => void;
  onRetry?: (id: string) => void;
  onDismiss?: (id: string) => void;
}) {
  const { t } = useAdminLanguage();
  const wall = useRef<HTMLUListElement>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const [, remeasure] = useState(0);
  const entry = media.some(asset => asset.id === focused) ? focused : (media[0]?.id ?? null);

  function onKeyDown(event: KeyboardEvent<HTMLUListElement>) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const tiles = [...event.currentTarget.querySelectorAll<HTMLElement>("[data-media-id]")];
    const at = tiles.indexOf(document.activeElement as HTMLElement);
    if (at < 0) return;
    let next: HTMLElement | undefined;
    if (event.key === "ArrowRight") next = tiles[at + 1];
    else if (event.key === "ArrowLeft") next = tiles[at - 1];
    else if (event.key === "Home") next = tiles[0];
    else if (event.key === "End") next = tiles.at(-1);
    else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const down = event.key === "ArrowDown";
      const from = tiles[at].getBoundingClientRect();
      const middle = from.left + from.width / 2;
      let best = Infinity;
      for (const tile of down ? tiles.slice(at + 1) : tiles.slice(0, at)) {
        const to = tile.getBoundingClientRect();
        const rows = down ? to.top - from.top : from.top - to.top;
        if (rows < 4) continue;
        // The nearest row first, then the picture right below or above.
        const distance = rows * 1000 + Math.max(0, to.left - middle, middle - to.right);
        if (distance < best) {
          best = distance;
          next = tile;
        }
      }
    } else if (event.key.toLowerCase() === "x" && onToggle) {
      const asset = media.find(item => item.id === tiles[at].dataset.mediaId);
      if (asset) onToggle(asset, event.shiftKey);
      event.preventDefault();
      return;
    } else return;
    event.preventDefault();
    if (!next) return;
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: "nearest" });
  }

  return (
    <ul
      ref={wall}
      className={styles.wall}
      data-compact={compact || undefined}
      data-selecting={selecting || undefined}
      aria-label={label}
      data-help={help}
      onKeyDown={onKeyDown}
    >
      {Array.from({ length: Math.min(dropping, 8) }, (_, index) => (
        <li
          key={"drop-" + index}
          className={styles.place}
          style={box([1.5, 0.8, 1.35, 1][index % 4])}
          aria-hidden="true"
        >
          <span className={styles.tile} />
        </li>
      ))}
      {uploads.map(upload => (
        <li key={upload.id} style={box(upload.ratio ?? 1.4)} data-stage={upload.stage}>
          <span className={styles.tile}>
            {upload.url && (
              // eslint-disable-next-line @next/next/no-img-element -- a local file that is not on the server yet
              <img src={upload.url} alt={upload.name} />
            )}
            {upload.stage === "error" ? (
              <span className={styles.failed} role="alert">
                <strong>{upload.name}</strong>
                <span>{t(upload.error ?? "")}</span>
                <span className={styles.failedActions}>
                  {onRetry && (
                    <button type="button" onClick={() => onRetry(upload.id)}>
                      <RefreshCw size={15} aria-hidden="true" />
                      {t("Noch einmal")}
                    </button>
                  )}
                  {onDismiss && (
                    <button type="button" aria-label={t("Meldung schließen")} onClick={() => onDismiss(upload.id)}>
                      <X size={16} aria-hidden="true" />
                    </button>
                  )}
                </span>
              </span>
            ) : (
              <span className={styles.progress}>
                <Ring size={38} value={upload.stage === "waiting" ? 0 : upload.stage === "prepare" ? 0.3 : undefined} />
              </span>
            )}
          </span>
        </li>
      ))}
      {media.map(asset => {
        const picture = isPicture(asset);
        const missing = marks && picture && !asset.alt.trim();
        const chosen = selected?.has(asset.id) ?? false;
        const source = previews?.get(asset.id);
        return (
          <li
            key={asset.id}
            style={box(ratioOf(asset))}
            data-selected={chosen || undefined}
            data-current={(current && asset.url === current) || undefined}
          >
            <button
              type="button"
              className={styles.tile}
              data-media-id={asset.id}
              tabIndex={asset.id === entry ? 0 : -1}
              aria-label={[
                asset.alt.trim() || asset.name,
                missing && t("Beschreibung fehlt"),
                current && asset.url === current && t("Wird verwendet"),
              ]
                .filter(Boolean)
                .join(", ")}
              aria-pressed={selecting ? chosen : undefined}
              onFocus={() => setFocused(asset.id)}
              onClick={event => {
                if (onToggle && (selecting || event.metaKey || event.ctrlKey || event.shiftKey))
                  onToggle(asset, event.shiftKey);
                else onOpen(asset);
              }}
            >
              {picture ? (
                <ViewTransition name={mediaTransitionName(asset.id)} share="cms-media" default="none">
                  {/* eslint-disable-next-line @next/next/no-img-element -- srcset of the optimizer, see responsive-image.ts */}
                  <img
                    src={source ?? asset.url}
                    srcSet={source ? undefined : responsiveSrcSet(asset.url, asset.width)}
                    sizes={Math.round(clamp(ratioOf(asset)) * (compact ? 170 : 270)) + "px"}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    onLoad={event => {
                      if (asset.width || measured.has(asset.id)) return;
                      const { naturalWidth, naturalHeight } = event.currentTarget;
                      if (!naturalWidth || !naturalHeight) return;
                      measured.set(asset.id, naturalWidth / naturalHeight);
                      remeasure(count => count + 1);
                    }}
                  />
                </ViewTransition>
              ) : (
                <span className={styles.paper}>
                  <FileText size={22} strokeWidth={1.6} aria-hidden="true" />
                  <strong>{asset.name}</strong>
                </span>
              )}
              {picture && (
                <span className={styles.name} aria-hidden="true">
                  {asset.name}
                </span>
              )}
              {missing && (
                <span className={styles.mark} title={t("Beschreibung fehlt")} aria-hidden="true">
                  <PenLine size={14} strokeWidth={2} />
                </span>
              )}
            </button>
            {onToggle && (
              <button
                type="button"
                role="checkbox"
                aria-checked={chosen}
                aria-label={t("Auswählen") + ": " + (asset.alt.trim() || asset.name)}
                title={t("Auswählen") + " (X)"}
                tabIndex={-1}
                className={styles.check}
                onClick={event => onToggle(asset, event.shiftKey)}
              >
                <Check size={15} strokeWidth={2.6} aria-hidden="true" />
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** The bar for several chosen pictures, floating above the lower edge of the area. */
export function SelectionBar({
  count,
  children,
  onClear,
}: {
  count: string;
  children: ReactNode;
  onClear: () => void;
}) {
  const { t } = useAdminLanguage();
  return (
    <div className={styles.selection} role="toolbar" aria-label={t("Ausgewählte Bilder")} data-cms-selection>
      <button type="button" className={styles.clear} aria-label={t("Auswahl aufheben")} onClick={onClear}>
        <X size={17} strokeWidth={1.9} aria-hidden="true" />
      </button>
      <strong aria-live="polite">{count}</strong>
      {children}
    </div>
  );
}
