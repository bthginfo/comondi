"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useAdminLanguage } from "../admin-language";
import styles from "./mail.module.css";

export type MailWidth = "mailbox" | "phone";

/**
 * A message as it arrives: first the line in the mailbox with subject and first words, below it the open message, wide
 * as in a mailbox or narrow as on a phone. The message itself is the real one, without scripts, but readable from
 * here: for its height and for the way from a part to its field.
 */
export function Mail({
  sender,
  address,
  colour,
  subject,
  teaser,
  html,
  width,
  title,
  lineLabel,
  active,
  className = "",
  onLine,
  onReady,
  onPick,
}: {
  sender: string;
  address: string;
  /** The round sign in front of the sender. */
  colour: string;
  subject: ReactNode;
  /** The first words behind the subject. */
  teaser: ReactNode;
  html: string;
  width: MailWidth;
  title: string;
  lineLabel: string;
  /** The line belongs to the field that is being edited. */
  active?: boolean;
  className?: string;
  onLine?: () => void;
  /** Runs whenever the message stands in the frame, to mark its parts with `data-place`. */
  onReady?: (page: Document) => void;
  onPick?: (place: string) => void;
}) {
  const { t } = useAdminLanguage();
  const frame = useRef<HTMLIFrameElement>(null);
  const [first] = useState(html);
  const [height, setHeight] = useState(520);
  const latest = useRef({ html, onReady, onPick });
  latest.current = { html, onReady, onPick };
  const shown = useRef("");

  /** Puts the message into the frame without loading it again, so nothing flickers while somebody types. */
  const put = useCallback(() => {
    const page = frame.current?.contentDocument;
    if (!page?.body) return;
    if (shown.current !== latest.current.html) {
      const next = new DOMParser().parseFromString(latest.current.html, "text/html");
      page.head.replaceWith(page.importNode(next.head, true));
      page.body.replaceWith(page.importNode(next.body, true));
      shown.current = latest.current.html;
    }
    latest.current.onReady?.(page);
  }, []);
  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    let observer: ResizeObserver | undefined;
    const ready = () => {
      const page = element.contentDocument;
      if (!page?.body) return;
      shown.current = "";
      put();
      // Links and buttons lead to their fields here; nothing in the message is opened.
      page.addEventListener("click", event => {
        event.preventDefault();
        const spot = (event.target as Element | null)?.closest?.<HTMLElement>("[data-place]");
        if (spot?.dataset.place) latest.current.onPick?.(spot.dataset.place);
      });
      const fit = () => page.body && setHeight(Math.max(240, page.body.scrollHeight));
      observer?.disconnect();
      observer = new ResizeObserver(fit);
      observer.observe(page.documentElement);
      fit();
    };
    element.addEventListener("load", ready);
    if (element.contentDocument?.readyState === "complete" && element.contentDocument.body?.childElementCount) ready();
    return () => {
      element.removeEventListener("load", ready);
      observer?.disconnect();
    };
  }, [put]);
  useEffect(() => put(), [put, html, onReady]);

  const line = (
    <>
      <strong>{sender}</strong>
      <span>
        <b>{subject}</b> <span>{teaser}</span>
      </span>
      <time>12:00</time>
    </>
  );
  return (
    <article className={`${styles.letter} ${className}`} data-width={width}>
      {onLine ? (
        <button
          type="button"
          className={styles.line}
          data-active={active || undefined}
          aria-label={lineLabel}
          onClick={onLine}
        >
          {line}
        </button>
      ) : (
        <div className={styles.line}>{line}</div>
      )}
      <header className={styles.open}>
        <h3 className={styles.subject}>{subject}</h3>
        <span className={styles.stamp} style={{ background: colour }} aria-hidden="true">
          {sender.trim().slice(0, 1).toLocaleUpperCase("de")}
        </span>
        <p className={styles.from}>
          <strong>{sender}</strong> <span>{address}</span>
          <br />
          {t("an Alex Beispiel")}
        </p>
      </header>
      <iframe
        ref={frame}
        title={title}
        srcDoc={first}
        sandbox="allow-same-origin"
        referrerPolicy="no-referrer"
        tabIndex={-1}
        style={{ height }}
      />
    </article>
  );
}
