"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ArrowRight, ArrowUpRight, ChevronDown, Link2, Share } from "lucide-react";
import type { AdminLanguage, AdminTranslator } from "@/lib/admin-i18n/locale";
import type { SearchHint } from "@/lib/publish-hints";
import { useConfirmed } from "../admin-kit";
import { Button } from "../admin-ui";
import { countWord } from "../area/words";
import type { PublicationFailure } from "../publication-failure";
import type { Review, ReviewArea, ReviewEntry, ReviewNote, ReviewView } from "./publication-model";
import styles from "./publication-review.module.css";

/** The words beside the page: what goes online, what is still missing, and in the end the address. */

export const changesText = (count: number, language: AdminLanguage, t: AdminTranslator) =>
  count === 1 ? t("Eine Änderung") : t("{p1} Änderungen", { p1: countWord(count, language) });

function headline(review: Review, first: boolean, language: AdminLanguage, t: AdminTranslator) {
  if (first) return t("Ihre Website geht zum ersten Mal online.");
  if (!review.count) return t("Nichts Sichtbares geändert.");
  return review.count === 1
    ? t("Eine Änderung geht online.")
    : t("{p1} Änderungen gehen online.", { p1: countWord(review.count, language) });
}

/* ---------- What is still missing ---------------------------------------------------------------------------------- */

/** Notes of one kind; a long list waits behind its sentence. */
function Notes({
  title,
  notes,
  stops = false,
  onFix,
  t,
  children,
}: {
  title: string;
  notes: readonly ReviewNote[];
  /** Nothing goes online before these are put right. */
  stops?: boolean;
  onFix: (note: ReviewNote) => void;
  t: AdminTranslator;
  children?: ReactNode;
}) {
  const heading = useId();
  const list = (
    <ul aria-labelledby={heading}>
      {notes.map(note => (
        <li key={note.key}>
          <span>{t(note.message, note.values)}</span>
          {(note.pageId || note.settings) && (
            <button type="button" onClick={() => onFix(note)}>
              {t("Beheben")}
              <span className="cms-visually-hidden">: {t(note.message, note.values)}</span>
            </button>
          )}
        </li>
      ))}
    </ul>
  );
  if (stops || notes.length < 4)
    return (
      <section className={styles.notes} data-stops={stops || undefined}>
        <h3 id={heading}>{title}</h3>
        {children}
        {list}
      </section>
    );
  return (
    <details className={styles.notes}>
      <summary id={heading}>
        <span>{title}</span>
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      {children}
      {list}
    </details>
  );
}

/* ---------- Before it goes online ---------------------------------------------------------------------------------- */

export function ReviewWords({
  review,
  first,
  blocks,
  placeholders,
  hints,
  failure,
  current,
  onSelect,
  onFix,
  onEdit,
  onArea,
  onReload,
  language,
  t,
}: {
  review: Review;
  first: boolean;
  blocks: readonly ReviewNote[];
  placeholders: readonly ReviewNote[];
  hints: readonly SearchHint[];
  failure: PublicationFailure | null;
  current?: ReviewEntry;
  onSelect: (entry: ReviewEntry) => void;
  onFix: (note: ReviewNote) => void;
  /** Opens a change in the editor. */
  onEdit?: (entry: ReviewEntry, view: ReviewView) => void;
  /** Opens what belongs to the whole website where it is kept. */
  onArea?: (area: ReviewArea) => void;
  onReload?: () => void;
  language: AdminLanguage;
  t: AdminTranslator;
}) {
  return (
    <div className={styles.list}>
      {failure ? (
        <div className={styles.failure} role="alert">
          <h2 className={styles.title}>{t("Die Veröffentlichung ist fehlgeschlagen.")}</h2>
          <p>{failure.message}</p>
          {failure.kind === "retry" && (
            <p>{t("Ihr Entwurf bleibt gespeichert. Sie können es gleich noch einmal versuchen.")}</p>
          )}
          {failure.kind === "conflict" && onReload && (
            <button type="button" className={styles.solid} onClick={onReload}>
              {t("Aktuellen Stand laden")}
            </button>
          )}
        </div>
      ) : (
        <h2 className={styles.title} tabIndex={-1} data-autofocus="">
          {headline(review, first, language, t)}
        </h2>
      )}
      {!failure && !review.count && (
        <p className={styles.sentence}>{t("Der Entwurf sieht genauso aus wie Ihre Website.")}</p>
      )}
      {blocks.length > 0 && (
        <Notes title={t("Vor dem Veröffentlichen bitte ergänzen:")} notes={blocks} stops onFix={onFix} t={t} />
      )}
      {placeholders.length > 0 && (
        <Notes
          title={
            placeholders.length === 1
              ? t("Ein Beispiel steht noch da")
              : t("{p1} Beispiele stehen noch da", { p1: countWord(placeholders.length, language) })
          }
          notes={placeholders}
          onFix={onFix}
          t={t}
        />
      )}
      {review.groups.map(group => (
        <section key={group.id} className={styles.group}>
          <h3>{group.own ? group.title : t(group.title)}</h3>
          <ul>
            {group.entries.map(entry => {
              const chosen = entry.key === current?.key;
              const { before, after } = entry.change ?? {};
              // "Überschrift geändert: „…“" has said it already.
              const news = after && !Object.values(entry.values ?? {}).includes(after) ? after : undefined;
              const view = review.views.get(entry.view);
              const whole = group.id === "site";
              const area = whole && onArea ? entry.change?.area : undefined;
              const page = !whole && onEdit && view?.pageId ? view : undefined;
              return (
                <li key={entry.key} data-current={chosen || undefined}>
                  <button
                    type="button"
                    className={styles.entry}
                    data-help="publication-change"
                    aria-pressed={chosen}
                    onClick={() => onSelect(entry)}
                  >
                    <strong>{t(entry.message, entry.values)}</strong>
                    {news && <span>{t("„{p1}“", { p1: news })}</span>}
                  </button>
                  {chosen && (before || area || page) && (
                    <div className={styles.more}>
                      {before && (
                        <p>
                          {t("Bisher:")} {t("„{p1}“", { p1: before })}
                        </p>
                      )}
                      {(area || page) && (
                        <button type="button" onClick={() => (page ? onEdit?.(entry, page) : onArea?.(area!))}>
                          {page
                            ? t("Im Editor öffnen")
                            : area === "design"
                              ? t("Design öffnen")
                              : t("Einstellung öffnen")}
                          <ArrowRight size={16} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {hints.length > 0 && (
        <details className={styles.notes}>
          <summary>
            <span>{t("Hinweise für Suchergebnisse")}</span>
            <ChevronDown size={18} aria-hidden="true" />
          </summary>
          <p>{t("Sie blockieren die Veröffentlichung nicht.")}</p>
          <ul>
            {hints.slice(0, 6).map(hint => (
              <li key={hint.pageId}>
                <span>
                  <strong>
                    {hint.post ? t("Beitrag „{p1}“", { p1: hint.page }) : t("Seite „{p1}“", { p1: hint.page })}
                  </strong>
                  : {hint.items.map(item => t(item.message, item.values)).join(" ")}
                </span>
              </li>
            ))}
          </ul>
          {hints.length > 6 && (
            <p>{t("… und {p1} weitere. Die Seitenübersicht zeigt alle.", { p1: hints.length - 6 })}</p>
          )}
        </details>
      )}
    </div>
  );
}

/* ---------- While and after it goes online ------------------------------------------------------------------------- */

/** An address other people can open: a real domain with a certificate. */
function publicAddress(siteUrl: string | undefined) {
  try {
    const url = new URL(siteUrl ?? "");
    const real =
      url.protocol === "https:" &&
      /^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/iu.test(url.hostname) &&
      !/\.(?:local|localhost|test|invalid|example|internal)$|(?:^|\.)example\.\w+$/iu.test(url.hostname);
    return real ? url : undefined;
  } catch {
    return undefined;
  }
}

/** The way from this screen to the phone in the hand. Drawn here, the address goes to nobody. */
function Code({ address, label }: { address: string; label: string }) {
  const [code, setCode] = useState<{ size: number; path: string }>();
  useEffect(() => {
    let current = true;
    import("qrcode").then(
      ({ create }) => {
        const { modules } = create(address, { errorCorrectionLevel: "M" });
        let path = "";
        for (let y = 0; y < modules.size; y++)
          for (let x = 0; x < modules.size; x++) if (modules.get(y, x)) path += `M${x} ${y}h1v1h-1z`;
        if (current) setCode({ size: modules.size, path });
      },
      () => {},
    );
    return () => {
      current = false;
    };
  }, [address]);
  return (
    <figure className={styles.code} data-shown={code ? "" : undefined}>
      {code && (
        <svg viewBox={`-3 -3 ${code.size + 6} ${code.size + 6}`} role="img" aria-label={address}>
          <path d={code.path} shapeRendering="crispEdges" />
        </svg>
      )}
      <figcaption>{label}</figcaption>
    </figure>
  );
}

export function PublishedWords({
  done,
  count,
  first,
  where,
  path,
  siteUrl,
  phone,
  onClose,
  language,
  t,
}: {
  done: boolean;
  count: number;
  first: boolean;
  /** "auf der Startseite", if everything happened on one page. */
  where: string;
  /** The page that opens. */
  path: string;
  siteUrl?: string;
  phone: boolean;
  onClose: () => void;
  language: AdminLanguage;
  t: AdminTranslator;
}) {
  const [copied, confirmCopied] = useConfirmed();
  const main = useRef<HTMLElement>(null);
  const address = publicAddress(siteUrl);
  const origin = address?.origin ?? (typeof window === "undefined" ? "" : window.location.origin);
  const link = origin + path;
  const share = phone && typeof navigator !== "undefined" && Boolean(navigator.share);
  useEffect(() => {
    if (done) main.current?.focus({ preventScroll: true });
  }, [done]);
  const copy = () =>
    void navigator.clipboard?.writeText(link).then(
      () => confirmCopied(),
      () => {},
    );
  const changes = changesText(count, language, t);
  const sentence = first
    ? done
      ? t("Ihre Website ist jetzt für alle zu sehen.")
      : t("Ihre Website ist gleich für alle zu sehen.")
    : done
      ? count
        ? `${changes} ${where}.`
        : t("Ihre Website ist auf dem neuesten Stand.")
      : count
        ? t("{p1}, gleich für alle zu sehen.", { p1: changes })
        : t("Ihre Website ist gleich auf dem neuesten Stand.");
  return (
    <div className={styles.moment} data-done={done || undefined}>
      <h2 className={styles.headline} key={String(done)}>
        {done ? t("Jetzt online.") : t("Geht online …")}
      </h2>
      <p>{sentence}</p>
      {done && (
        <>
          <a className={styles.address} href={path} target="_blank" rel="noopener">
            <i aria-hidden="true" />
            <span>{link.replace(/^https?:\/\/(?:www\.)?/u, "").replace(/\/$/u, "")}</span>
            <ArrowUpRight size={16} aria-hidden="true" />
          </a>
          <div className={styles.actions}>
            {share ? (
              <button
                ref={main as React.RefObject<HTMLButtonElement>}
                type="button"
                className={styles.solid}
                onClick={() => void navigator.share({ url: link }).catch(() => {})}
              >
                <Share size={18} aria-hidden="true" />
                {t("Link teilen")}
              </button>
            ) : (
              <a
                ref={main as React.RefObject<HTMLAnchorElement>}
                className={styles.solid}
                href={path}
                target="_blank"
                rel="noopener"
              >
                {t("Ansehen")}
              </a>
            )}
            {!share && (
              <Button variant="quiet" className={styles.plain} done={copied} doneLabel={t("Kopiert")} onClick={copy}>
                <Link2 size={17} aria-hidden="true" />
                {t("Link kopieren")}
              </Button>
            )}
            <button type="button" className={styles.plain} onClick={onClose}>
              {t("Weiter bearbeiten")}
            </button>
          </div>
          {!phone && address && <Code address={link} label={t("Mit dem Handy ansehen")} />}
        </>
      )}
    </div>
  );
}
