"use client";

// All pages of a design next to each other, each as large as the room allows: the view in the download sheets. Where a
// design has pages of its own, a tap picks the ones that go into the file.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { useFlyerText } from "./i18n";
import styles from "./light-table.module.css";

export interface TableSheet {
  id: string;
  /** In mm. */
  width: number;
  height: number;
  /** Below the sheet. */
  caption: string;
  /** What screen readers say: page, name and size. */
  name: string;
  draw: (pixelsPerMm: number) => ReactNode;
}
type Size = { width: number; height: number };

/** Smallest width at which a page can still be told from the next one; more pages than that scroll. */
const LEAST = 84;
/** Below this height (phones) the sheets stand in one row that is swiped, instead of getting too small to see. */
const STRIP = 280;

/** The number of pixels per millimetre at which all sheets fit into the room, tried for every number of columns. */
export function tableScale(room: Size, sheets: readonly Size[], gap: number, caption: number) {
  const width = Math.max(...sheets.map(sheet => sheet.width));
  const height = Math.max(...sheets.map(sheet => sheet.height));
  if (sheets.length > 1 && room.height < STRIP)
    return Math.max(20, Math.min(room.height - caption, (room.width * 0.86 * height) / width)) / height;
  let best = 0;
  for (let columns = 1; columns <= sheets.length; columns++) {
    const rows = Math.ceil(sheets.length / columns);
    best = Math.max(
      best,
      Math.min(
        (room.width - gap * (columns - 1)) / columns / width,
        ((room.height - gap * (rows - 1)) / rows - caption) / height,
      ),
    );
  }
  return Math.max(best, Math.min(LEAST, room.width) / width);
}

export function LightTable({
  sheets,
  picked,
  onPick,
}: {
  sheets: readonly TableSheet[];
  /** Positions of the pages that go into the file; empty means all. */
  picked?: readonly number[];
  onPick?: (picked: number[]) => void;
}) {
  const { t } = useFlyerText();
  const frame = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState<Size>({ width: 360, height: 380 });
  useEffect(() => {
    const node = frame.current;
    if (!node) return;
    // The content box: the row on phones has other paddings. Whole pixels only, or the last sheet of a row falls into the next.
    const observer = new ResizeObserver(([entry]) =>
      setRoom({ width: Math.floor(entry.contentRect.width) - 1, height: Math.floor(entry.contentRect.height) - 1 }),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const scale = tableScale(room, sheets, 16, 24);
  const chosen = picked ?? [];
  return (
    <div className={styles.table} data-light-table="" data-picking={chosen.length > 0 || undefined}>
      <div
        ref={frame}
        className={styles.sheets}
        data-strip={(sheets.length > 1 && room.height < STRIP) || undefined}
        tabIndex={onPick ? undefined : 0}
        role="group"
        aria-label={t("Seiten")}
      >
        {sheets.map((sheet, index) => {
          const on = chosen.includes(index);
          const content = (
            <>
              <span
                className={styles.paper}
                style={{ width: sheet.width * scale, height: sheet.height * scale }}
                aria-hidden="true"
              >
                {sheet.draw(scale)}
                {on && (
                  <span className={styles.mark}>
                    <Check size={14} strokeWidth={2.6} />
                  </span>
                )}
              </span>
              <span className={styles.caption} aria-hidden="true">
                {sheet.caption}
              </span>
            </>
          );
          const width = Math.max(sheet.width * scale, 44);
          return onPick ? (
            <button
              key={sheet.id}
              type="button"
              className={styles.sheet}
              style={{ width }}
              aria-pressed={on}
              aria-label={sheet.name}
              data-export-page={index + 1}
              onClick={() => onPick(on ? chosen.filter(entry => entry !== index) : [...chosen, index])}
            >
              {content}
            </button>
          ) : (
            <span key={sheet.id} className={styles.sheet} style={{ width }} role="img" aria-label={sheet.name}>
              {content}
            </span>
          );
        })}
      </div>
      {onPick && (
        <div className={styles.pick}>
          {chosen.length ? (
            <button type="button" onClick={() => onPick([])}>
              {t("Alle {count} Seiten nehmen", { count: sheets.length })}
            </button>
          ) : (
            <span>{t("Alle {count} Seiten. Für einzelne die Seite antippen.", { count: sheets.length })}</span>
          )}
        </div>
      )}
    </div>
  );
}
