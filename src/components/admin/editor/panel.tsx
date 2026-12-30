"use client";

import { useContext, useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { X } from "lucide-react";
import { useAdminLanguage } from "../admin-language";
import { useCloseRequest, useSheetGesture } from "../sheet-gesture";
import { CoverContext } from "./tools";
import styles from "./panel.module.css";

/**
 * Every field of the selected thing. It stays closed until somebody asks for it, lies over the free edge beside the
 * page (which keeps its size), and can be made wider. On a phone it is a sheet over the lower half. Its name and the
 * button that closes it stand above what scrolls, so nothing ever lies below them.
 */
export const PANEL_MIN = 300;
export const PANEL_MAX = 460;
export const panelWidth = (value: number) => Math.round(Math.min(PANEL_MAX, Math.max(PANEL_MIN, value)));

export function EditorPanel({
  label,
  title,
  width,
  onWidth,
  phone,
  onClose,
  children,
}: {
  label: string;
  title: string;
  width: number;
  onWidth: (width: number, settled: boolean) => void;
  phone: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useAdminLanguage();
  const sheet = useSheetGesture(onClose);
  const cover = useContext(CoverContext);
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!phone || sheet.detent === "large") return;
    cover(root.current?.offsetHeight ?? 0);
    return () => cover(0);
  }, [phone, sheet.detent, cover]);
  // The keyboard takes the lower half of a phone: the sheet uses what is left, and the field that is written stays in it.
  const content = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const port = window.visualViewport;
    if (!phone || !port) return;
    let frame = 0;
    const show = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const field = document.activeElement;
        if (field?.matches("input, textarea, select") && content.current?.contains(field))
          field.scrollIntoView({ block: "center" });
      });
    };
    port.addEventListener("resize", show);
    return () => {
      cancelAnimationFrame(frame);
      port.removeEventListener("resize", show);
    };
  }, [phone]);
  const drag = useRef<{ id: number; x: number; from: number } | null>(null);
  useCloseRequest(phone, onClose);
  return (
    <aside
      ref={root}
      className={styles.panel}
      aria-label={label}
      data-tour="editor-panel"
      data-canvas-tools=""
      data-phone={phone || undefined}
      data-sheet={phone ? "" : undefined}
      data-detent={phone ? sheet.detent : undefined}
      style={phone ? undefined : ({ "--panel": `${width}px` } as CSSProperties)}
      onKeyDown={event => {
        if (event.key !== "Escape" || (event.target as Element).closest("dialog, [popover]")) return;
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}
    >
      {phone ? (
        <div className={styles.head} {...sheet.handlers}>
          <button
            type="button"
            className="cms-sheet-grabber"
            aria-label={sheet.detent === "large" ? t("Bereich verkleinern") : t("Bereich vergrößern")}
            onClick={() => sheet.setDetent(sheet.detent === "large" ? "medium" : "large")}
          >
            <span aria-hidden="true" />
          </button>
          <h2>{title}</h2>
          <button type="button" className={`${styles.done} cms-button cms-button--small`} onClick={onClose}>
            {t("Fertig")}
          </button>
        </div>
      ) : (
        <>
          <div
            className={styles.edge}
            role="separator"
            aria-orientation="vertical"
            aria-label={t("Breite der Einstellungen")}
            aria-valuemin={PANEL_MIN}
            aria-valuemax={PANEL_MAX}
            aria-valuenow={width}
            tabIndex={0}
            onPointerDown={event => {
              event.preventDefault();
              event.currentTarget.setPointerCapture(event.pointerId);
              drag.current = { id: event.pointerId, x: event.clientX, from: width };
            }}
            onPointerMove={event => {
              if (drag.current?.id === event.pointerId)
                onWidth(panelWidth(drag.current.from + drag.current.x - event.clientX), false);
            }}
            onPointerUp={event => {
              if (drag.current?.id !== event.pointerId) return;
              onWidth(panelWidth(drag.current.from + drag.current.x - event.clientX), true);
              drag.current = null;
            }}
            onPointerCancel={() => (drag.current = null)}
            onDoubleClick={() => onWidth(340, true)}
            onKeyDown={event => {
              const step = event.key === "ArrowLeft" ? 20 : event.key === "ArrowRight" ? -20 : 0;
              if (!step) return;
              event.preventDefault();
              onWidth(panelWidth(width + step), true);
            }}
          />
          <div className={styles.head}>
            <h2>{title}</h2>
            <button
              type="button"
              className={`${styles.close} cms-icon-button`}
              aria-label={t("Einstellungen schließen")}
              title={t("Einstellungen schließen")}
              onClick={onClose}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </>
      )}
      <div ref={content} className={styles.content}>
        {children}
      </div>
    </aside>
  );
}
