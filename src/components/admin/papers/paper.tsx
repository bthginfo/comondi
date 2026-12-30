"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import type { BusinessSettings } from "@/lib/business/settings";
import { useAdminLanguage } from "../admin-language";
import { IconButton } from "../admin-ui";
import { pagePlaces, type PagePlace } from "./paper-places";
import { placeNames, type Place } from "./sheets";
import styles from "./papers.module.css";

/**
 * The real PDF, lying on the table. A new version replaces the old one in a single step, so the page never flickers.
 * What can be changed on it is a button over the words.
 */
export function Paper({
  bytes,
  drawn,
  active,
  onPick,
}: {
  bytes: Uint8Array | null;
  /** The settings this PDF was made from. */
  drawn: BusinessSettings | null;
  active: string | null;
  onPick: (place: Place) => void;
}) {
  const { t } = useAdminLanguage();
  const sheet = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(0);
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [places, setPlaces] = useState<PagePlace[]>([]);
  const [shown, setShown] = useState(false);
  const [failed, setFailed] = useState(false);
  const settings = useRef(drawn);
  settings.current = drawn;

  useEffect(() => {
    const element = sheet.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setWidth(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!bytes) return;
    let cancelled = false;
    let task: PDFDocumentLoadingTask | undefined;
    void import("pdfjs-dist")
      .then(async pdf => {
        pdf.GlobalWorkerOptions.workerSrc = "/pdf-worker.mjs";
        task = pdf.getDocument({ data: bytes.slice() });
        const next = await task.promise;
        if (cancelled) return void task.destroy();
        setFailed(false);
        setDoc(next);
        setPage(current => Math.min(current, next.numPages));
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [bytes]);
  // A document is given back once the next one has taken its place.
  useEffect(() => () => void doc?.loadingTask.destroy(), [doc]);
  useEffect(() => {
    if (!doc || !width) return;
    let cancelled = false;
    let task: RenderTask | undefined;
    void (async () => {
      const source = await doc.getPage(page);
      const base = source.getViewport({ scale: 1 });
      const viewport = source.getViewport({
        scale: (width / base.width) * Math.min(window.devicePixelRatio || 1, 2),
      });
      const next = document.createElement("canvas");
      next.width = Math.round(viewport.width);
      next.height = Math.round(viewport.height);
      task = source.render({ canvas: next, viewport });
      const [, text] = await Promise.all([task.promise, source.getTextContent()]);
      const target = canvas.current;
      if (cancelled || !target) return;
      target.width = next.width;
      target.height = next.height;
      target.getContext("2d")?.drawImage(next, 0, 0);
      setShown(true);
      const pieces = text.items.flatMap(item =>
        "str" in item
          ? [{ text: item.str, x: item.transform[4], y: item.transform[5], width: item.width, height: item.height }]
          : [],
      );
      setPlaces(settings.current ? pagePlaces(pieces, settings.current) : []);
    })().catch(reason => {
      if (!cancelled && reason?.name !== "RenderingCancelledException") setFailed(true);
    });
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [doc, page, width]);

  const pages = doc?.numPages ?? 1;
  return (
    <>
      <div className={styles.paper} ref={sheet} data-shown={shown || undefined}>
        <canvas
          ref={canvas}
          role="img"
          aria-label={t("Beispielbeleg mit Ihren Angaben, Seite {page} von {pages}", { page, pages })}
        />
        {places.map((item, index) => (
          <button
            key={item.place + index}
            type="button"
            className={styles.place}
            data-active={active === item.place || undefined}
            aria-label={t(placeNames[item.place])}
            title={t(placeNames[item.place])}
            style={{
              left: `${item.left}%`,
              top: `${item.top}%`,
              width: `${item.width}%`,
              height: `${item.height}%`,
            }}
            onClick={() => onPick(item.place)}
          />
        ))}
      </div>
      {failed && (
        <p className={styles.aside} role="alert">
          {t("Der Beleg lässt sich hier nicht zeigen. Laden Sie die Seite neu.")}
        </p>
      )}
      {pages > 1 && (
        <div className={styles.pages}>
          <IconButton label={t("Vorherige Seite")} disabled={page <= 1} onClick={() => setPage(page - 1)}>
            <ChevronLeft size={18} aria-hidden="true" />
          </IconButton>
          <span>{t("Seite {page} von {pages}", { page, pages })}</span>
          <IconButton label={t("Nächste Seite")} disabled={page >= pages} onClick={() => setPage(page + 1)}>
            <ChevronRight size={18} aria-hidden="true" />
          </IconButton>
        </div>
      )}
    </>
  );
}
