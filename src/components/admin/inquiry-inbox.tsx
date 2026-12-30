"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Handshake,
  MailWarning,
  PenLine,
  Phone,
  Reply,
  ShieldAlert,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import type { ProposalView } from "@/lib/proposals/model";
import { inquirySubject } from "@/lib/inquiry-subject";
import type { Inquiry } from "@/lib/types";
import type { AdminLanguage, AdminTranslator } from "@/lib/admin-i18n/locale";
import { useAdminLanguage } from "@/components/admin/admin-language";
import { Button, Modal, Notice, api, errorMessage, formatDate } from "./admin-ui";
import {
  Area,
  AreaTools,
  MoreMenu,
  SavedMark,
  Segments,
  SINGLE_PANE,
  UndoHint,
  typingElsewhere,
  useFill,
  useMedia,
  useSaving,
  useUndo,
} from "./area/area";
import { InquiryEmpty } from "./area/inquiry-empty";
import { PageThumb, placeForPath } from "./area/page-thumb";
import { useSiteContent } from "./area/site-context";
import { onHistoryStep } from "./area/use-step";
import { countWord, dayGroup, shortTime, spokenTime } from "./area/words";
import { ProposalPanel } from "./proposal-panel";
import styles from "./inquiry-inbox.module.css";

type Status = Inquiry["status"];
const inquiryStatusLabels: Record<Status, string> = {
  new: "Neu",
  "in-progress": "In Bearbeitung",
  done: "Erledigt",
  spam: "Spam",
};
const emailStatusLabels: Record<Inquiry["emailStatus"], string> = {
  pending: "E-Mail-Versand ausstehend",
  sent: "E-Mail wurde versendet",
  failed: "E-Mail-Versand fehlgeschlagen",
  "not-configured": "E-Mail-Versand nicht eingerichtet",
};

type Box = "open" | "done" | "all" | "spam" | "partnership" | "withdrawal";
const boxLabels: Record<Box, string> = {
  open: "Offen",
  done: "Erledigt",
  all: "Alle",
  spam: "Spam",
  partnership: "Kooperationen",
  withdrawal: "Widerrufe",
};
const inBox = (inquiry: Inquiry, box: Box) =>
  box === "open"
    ? inquiry.status === "new" || inquiry.status === "in-progress"
    : box === "done" || box === "spam"
      ? inquiry.status === box
      : box === "all"
        ? inquiry.status !== "spam"
        : inquiry.kind === box;

/** Notes that could not be saved. They wait here until the message is opened again, so no text is lost. */
const unsavedNotes = new Map<string, string>();

const phoneHref = (phone: string) => "tel:" + phone.replace(/[^+\d]/g, "");
/** An answer in the own mail programme, with the subject and the beginning of the message. Some programmes stop at
 *  about 2,000 characters, so the quote gives way first. */
function replyHref(inquiry: Pick<Inquiry, "email" | "subject" | "message" | "name">, intro: string, fallback: string) {
  const start = `mailto:${inquiry.email}?subject=${encodeURIComponent(inquiry.subject ? "Re: " + inquiry.subject : fallback)}`;
  let quote = inquiry.message;
  for (let length = 900; length > 0; length -= 150) {
    if (quote.length > length) quote = quote.slice(0, length).trimEnd() + " …";
    const body = encodeURIComponent("\n\n\n" + intro + "\n" + quote.replace(/^/gm, "> "));
    if (start.length + body.length < 1800) return start + "&body=" + body;
  }
  return start;
}

const linkPattern = /(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]])/g;
/** The words of the visitor as written. Addresses become links, nothing else is interpreted. */
function Written({ text }: { text: string }) {
  return text
    .trim()
    .split(/\n{2,}/)
    .map((paragraph, index) => (
      <p key={index}>
        {paragraph.split(linkPattern).map((part, position) =>
          position % 2 ? (
            <a key={position} href={part} target="_blank" rel="noopener noreferrer nofollow">
              {part}
            </a>
          ) : (
            <Fragment key={position}>{part}</Fragment>
          ),
        )}
      </p>
    ));
}

function CopyLine({ value, label, href }: { value: string; label: string; href: string }) {
  const { t } = useAdminLanguage();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <span className={styles.address}>
      <a href={href}>{value}</a>
      <button
        type="button"
        aria-label={label}
        title={label}
        data-copied={copied || undefined}
        onClick={() => {
          void navigator.clipboard?.writeText(value).then(() => {
            setCopied(true);
            clearTimeout(timer.current);
            timer.current = setTimeout(() => setCopied(false), 1600);
          });
        }}
      >
        {copied ? <Check size={15} strokeWidth={2.2} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
        {copied && <span role="status">{t("Kopiert")}</span>}
      </button>
    </span>
  );
}

/** The own note on a message. It saves when the field is left, when another message opens and with Ctrl/⌘ Enter. */
function NoteField({
  inquiry,
  onSave,
  onDirtyChange,
}: {
  inquiry: Inquiry;
  onSave: (note: string) => Promise<void>;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const { t } = useAdminLanguage();
  const waiting = unsavedNotes.get(inquiry.id);
  const [value, setValue] = useState(waiting ?? inquiry.note);
  const [state, run, setState] = useSaving();
  const [error, setError] = useState(waiting === undefined ? "" : t("Diese Notiz ist noch nicht gespeichert."));
  const saved = useRef(inquiry.note);
  const current = useRef(value);
  current.current = value;
  const save = useRef(onSave);
  save.current = onSave;
  const dirty = useRef(onDirtyChange);
  dirty.current = onDirtyChange;
  // A note written elsewhere meanwhile replaces an untouched field, never one with own words in it.
  useEffect(() => {
    if (current.current === saved.current) setValue(inquiry.note);
    saved.current = inquiry.note;
  }, [inquiry.note]);
  const store = useCallback(async () => {
    const note = current.current;
    if (note === saved.current) return;
    const before = saved.current;
    saved.current = note;
    unsavedNotes.set(inquiry.id, note);
    dirty.current?.(false);
    setError("");
    try {
      await run(() => save.current(note));
      if (unsavedNotes.get(inquiry.id) === note) unsavedNotes.delete(inquiry.id);
    } catch (reason) {
      saved.current = before;
      setError(errorMessage(reason, t));
    }
  }, [inquiry.id, run, t]);
  const leave = useRef(store);
  leave.current = store;
  useEffect(
    () => () => {
      void leave.current();
      dirty.current?.(false);
    },
    [],
  );
  return (
    <div className={styles.note} data-help="inquiry-note">
      <div className={styles.noteHead}>
        <label htmlFor="inquiry-note">{t("Notiz")}</label>
        <SavedMark state={state} />
      </div>
      <textarea
        id="inquiry-note"
        rows={2}
        maxLength={5000}
        value={value}
        placeholder={t("Zum Beispiel: Rückruf am Dienstag vereinbart.")}
        aria-describedby="inquiry-note-hint"
        onChange={event => {
          setValue(event.target.value);
          if (state !== "idle") setState("idle");
          onDirtyChange?.(event.target.value !== saved.current);
        }}
        onBlur={() => void store()}
        onKeyDown={event => {
          if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            void store();
          }
        }}
      />
      <span id="inquiry-note-hint" className={styles.noteHint}>
        {error ? (
          <span role="alert" className={styles.noteError}>
            {error}{" "}
            <button type="button" onClick={() => void store()}>
              {t("Erneut speichern")}
            </button>
          </span>
        ) : (
          t("Nur für Sie und Ihr Team sichtbar.")
        )}
      </span>
    </div>
  );
}

const SWIPE_DONE = 92;
/** One message in the list. With a finger it can be moved aside to mark it done; every other way stays. */
function Row({
  inquiry,
  active,
  leaving,
  busy,
  onOpen,
  onDone,
  language,
  t,
}: {
  inquiry: Inquiry;
  active: boolean;
  leaving: boolean;
  busy: boolean;
  onOpen: () => void;
  onDone?: () => void;
  language: AdminLanguage;
  t: AdminTranslator;
}) {
  const row = useRef<HTMLLIElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; on: boolean } | null>(null);
  const swiped = useRef(false);
  const settle = (offset: number) => row.current?.style.setProperty("--swipe", offset + "px");
  function end(event: ReactPointerEvent) {
    const current = drag.current;
    drag.current = null;
    if (!current?.on) return;
    row.current?.removeAttribute("data-swiping");
    const moved = event.type === "pointercancel" ? 0 : event.clientX - current.x;
    if (moved < -SWIPE_DONE && onDone) onDone();
    settle(0);
  }
  const isNew = inquiry.status === "new";
  const subject = inquirySubject(inquiry.subject, t);
  const note = inquiry.status === "in-progress" ? inquiry.note.split("\n")[0].trim() : "";
  return (
    <li ref={row} className={styles.row} data-leaving={leaving || undefined} data-new={isNew || undefined}>
      <div className={styles.rowInner}>
        {onDone && (
          <span className={styles.swipe} aria-hidden="true">
            <Check size={19} strokeWidth={2} /> {t("Erledigt")}
          </span>
        )}
        <button
          type="button"
          data-inquiry-id={inquiry.id}
          className={styles.open}
          aria-current={active || undefined}
          disabled={busy}
          onClick={() => {
            if (swiped.current) swiped.current = false;
            else onOpen();
          }}
          onPointerDown={event => {
            swiped.current = false;
            if (event.pointerType !== "touch" || !onDone) return;
            drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, on: false };
          }}
          onPointerMove={event => {
            const current = drag.current;
            if (!current || current.id !== event.pointerId) return;
            const dx = event.clientX - current.x,
              dy = event.clientY - current.y;
            if (!current.on) {
              if (Math.abs(dy) > 12) drag.current = null;
              if (dx > -12 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
              current.on = true;
              swiped.current = true;
              event.currentTarget.setPointerCapture(event.pointerId);
              row.current?.setAttribute("data-swiping", "");
            }
            settle(Math.min(0, dx < -SWIPE_DONE ? -SWIPE_DONE + (dx + SWIPE_DONE) * 0.35 : dx));
            row.current?.toggleAttribute("data-ready", dx < -SWIPE_DONE);
          }}
          onPointerUp={end}
          onPointerCancel={end}
        >
          <span className={styles.dot} aria-hidden="true" />
          <span className={styles.rowTop}>
            <strong>{inquiry.name}</strong>
            {isNew && <span className={styles.hidden}>{t("Neu")}</span>}
            <time dateTime={inquiry.createdAt}>{shortTime(inquiry.createdAt, language)}</time>
          </span>
          <span className={styles.rowSubject}>
            {inquiry.kind === "withdrawal" && <ShieldAlert size={14} aria-hidden="true" />}
            {inquiry.kind === "partnership" && <Handshake size={14} aria-hidden="true" />}
            <span>{subject}</span>
          </span>
          {note ? (
            <span className={styles.rowNote}>
              <PenLine size={13} aria-hidden="true" />
              <span>{note}</span>
            </span>
          ) : (
            <span className={styles.rowText}>{inquiry.message.replace(/\s+/g, " ")}</span>
          )}
        </button>
        {onDone && (
          <button
            type="button"
            className={styles.rowDone}
            aria-label={t("Als erledigt markieren") + ": " + inquiry.name}
            title={t("Als erledigt markieren")}
            tabIndex={-1}
            disabled={busy}
            onClick={onDone}
          >
            <Check size={17} strokeWidth={2} aria-hidden="true" />
          </button>
        )}
      </div>
    </li>
  );
}

export function InquiryInbox({
  inquiries,
  onUpdate,
  onDelete,
  onDirtyChange,
  onRetryWithdrawal,
  proposalsEnabled = false,
  onProposal,
  onOpenEmailSettings,
  onReload,
  emailReady = true,
  request,
}: {
  /** Opens this message, as asked from another area. Every request counts once. */
  request?: { id: string; requestId: string };
  onOpenEmailSettings?: () => void;
  /** Fetches the messages again: once when the area opens and after a test message. */
  onReload?: () => Promise<void>;
  emailReady?: boolean;
  proposalsEnabled?: boolean;
  onProposal?: (id: string, proposal?: ProposalView) => void;
  onRetryWithdrawal?: (id: string) => Promise<void>;
  onDirtyChange?: (dirty: boolean) => void;
  inquiries: Inquiry[];
  onUpdate: (inquiry: Inquiry, changes: { status?: Inquiry["status"]; note?: string }) => Promise<void>;
  onDelete: (inquiry: Inquiry) => Promise<void>;
}) {
  const { language, t } = useAdminLanguage();
  const site = useSiteContent();
  const single = useMedia(SINGLE_PANE);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const pane = useRef<HTMLElement>(null);
  const [box, setBox] = useState<Box>("open");
  const [searching, setSearching] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  /** The status a click asks for, until the server has it: the list answers at once. */
  const [wanted, setWanted] = useState<Record<string, Status>>({});
  const [leaving, setLeaving] = useState<ReadonlySet<string>>(new Set());
  const [deleting, setDeleting] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState("");
  const undo = useUndo();
  const showHint = undo.show;
  useFill(root);

  const items = useMemo(
    () =>
      [...inquiries]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map(inquiry => (wanted[inquiry.id] ? { ...inquiry, status: wanted[inquiry.id] } : inquiry)),
    [inquiries, wanted],
  );
  const query = search.trim().toLocaleLowerCase("de");
  const found = useMemo(
    () =>
      query
        ? items.filter(inquiry =>
            [inquiry.name, inquiry.email, inquiry.phone, inquiry.subject, inquiry.message, inquiry.note]
              .join(" ")
              .toLocaleLowerCase("de")
              .includes(query),
          )
        : items.filter(inquiry => inBox(inquiry, box)),
    [items, query, box],
  );
  // A message that no longer belongs to the list stays for the moment it needs to close.
  const shown = useMemo(
    () => (leaving.size && !query ? items.filter(item => leaving.has(item.id) || inBox(item, box)) : found),
    [items, leaving, query, box, found],
  );
  const chosen = items.find(inquiry => inquiry.id === selectedId);
  // Side by side there is always a message open; on a phone only the one that was tapped.
  const visible =
    chosen && (single || found.some(item => item.id === chosen.id)) ? chosen : single ? undefined : found[0];
  // While the pane slides out it keeps showing what it showed.
  const last = useRef<Inquiry | undefined>(undefined);
  if (visible) last.current = visible;
  const selected = visible ?? (single ? items.find(item => item.id === last.current?.id) : undefined);
  const open = Boolean(visible);
  const position = selected ? found.findIndex(item => item.id === selected.id) : -1;

  const count = (name: Box) => items.filter(item => inBox(item, name)).length;
  const fresh = items.filter(item => item.status === "new").length;
  const working = items.filter(item => item.status === "in-progress").length;
  const title = fresh
    ? t(fresh === 1 ? "{n} neue Anfrage" : "{n} neue Anfragen", { n: countWord(fresh, language) })
    : working
      ? t(working === 1 ? "{n} Anfrage in Arbeit" : "{n} Anfragen in Arbeit", { n: countWord(working, language) })
      : t("Alles beantwortet");

  // The overview carries only the beginning of long messages; the full text loads when the inquiry is opened.
  const [fullMessages, setFullMessages] = useState<Record<string, string>>({});
  const shortened = selected?.messageLength ? selected.id : null;
  useEffect(() => {
    if (!shortened || fullMessages[shortened] !== undefined) return;
    let active = true;
    api<{ inquiry: Inquiry }>(`/api/admin/inquiries?id=${encodeURIComponent(shortened)}`)
      .then(result => {
        if (active) setFullMessages(previous => ({ ...previous, [shortened]: result.inquiry.message }));
      })
      .catch(reason => {
        if (active) setError(errorMessage(reason));
      });
    return () => {
      active = false;
    };
  }, [shortened, fullMessages]);
  useEffect(() => setError(""), [selected?.id]);
  // The messages came with the start of the CMS; whoever opens the area later sees what arrived since.
  const reload = useRef(onReload);
  reload.current = onReload;
  useEffect(() => {
    void reload.current?.().catch(() => {});
  }, []);

  // Phone: the opened message comes in from the right and is one step in the browser history, so the back key of the
  // device leads to the list. The focus follows to its heading and returns to its row.
  const lastOpened = useRef<string | null>(null);
  /** `true` while the opened message is a step of the history, "back" once the step back was asked for here. */
  const stepped = useRef<boolean | "back">(false);
  useEffect(() => {
    if (!single) return;
    return onHistoryStep(covered => {
      // A dialog above takes the step for itself, except when it is only on its way out ("Anfrage löschen?").
      if (!stepped.current || (covered && stepped.current !== "back")) return;
      stepped.current = false;
      setSelectedId(null);
    });
  }, [single]);
  const closeMessage = useCallback(() => {
    if (!stepped.current) return setSelectedId(null);
    stepped.current = "back";
    window.history.back();
  }, []);
  function select(id: string | null) {
    if (id && single && !stepped.current) {
      window.history.pushState(null, "", window.location.href);
      stepped.current = true;
    }
    setSelectedId(id);
  }
  // A message somebody chose elsewhere opens as if it had been tapped here, in the list it belongs to. One that is not
  // here yet opens as soon as the messages have been fetched again.
  const answered = useRef("");
  useEffect(() => {
    if (!request || answered.current === request.requestId) return;
    const inquiry = inquiries.find(item => item.id === request.id);
    if (!inquiry) return;
    answered.current = request.requestId;
    setSearch("");
    setSearching(false);
    setBox(before =>
      inBox(inquiry, before) ? before : (["open", "done", "spam"] as const).find(name => inBox(inquiry, name))!,
    );
    select(inquiry.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new request or its message arriving opens anything
  }, [request, inquiries]);
  useLayoutEffect(() => {
    if (!single) return;
    const detail = pane.current;
    if (selectedId) {
      lastOpened.current = selectedId;
      detail?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
    } else if (lastOpened.current) {
      const row = list.current?.querySelector<HTMLElement>(`[data-inquiry-id="${CSS.escape(lastOpened.current)}"]`);
      lastOpened.current = null;
      row?.focus({ preventScroll: true });
      row?.scrollIntoView({ block: "nearest" });
    }
  }, [selectedId, single]);
  // Another message starts at its top.
  useLayoutEffect(() => {
    pane.current?.querySelector("[data-scroll]")?.scrollTo({ top: 0 });
  }, [selected?.id]);

  const save = useCallback(
    async (inquiry: Inquiry, changes: { status?: Status; note?: string }) => {
      const { status } = changes;
      if (status) setWanted(previous => ({ ...previous, [inquiry.id]: status }));
      try {
        await onUpdate(inquiry, changes);
      } finally {
        if (status)
          setWanted(previous => {
            const { [inquiry.id]: _done, ...rest } = previous;
            return rest;
          });
      }
    },
    [onUpdate],
  );

  function move(step: number, focus = false) {
    if (!found.length) return;
    const index = position < 0 ? (step > 0 ? 0 : found.length - 1) : position + step;
    const next = found[Math.max(0, Math.min(found.length - 1, index))];
    if (!next) return;
    if (single && !open) return;
    setSelectedId(next.id);
    requestAnimationFrame(() => {
      const row = list.current?.querySelector<HTMLElement>(`[data-inquiry-id="${CSS.escape(next.id)}"]`);
      if (focus) row?.focus({ preventScroll: true });
      row?.scrollIntoView({ block: "nearest" });
    });
  }

  function setStatus(inquiry: Inquiry, status: Status) {
    if (inquiry.status === status) return;
    const before = inquiry.status;
    const leaves = !query && !inBox({ ...inquiry, status }, box);
    if (leaves) {
      const index = found.findIndex(item => item.id === inquiry.id);
      const next = found[index + 1] ?? found[index - 1];
      if (single) {
        if (open) closeMessage();
      } else if (selected?.id === inquiry.id) setSelectedId(next?.id ?? null);
      setLeaving(previous => new Set(previous).add(inquiry.id));
      setTimeout(
        () =>
          setLeaving(previous => {
            const rest = new Set(previous);
            rest.delete(inquiry.id);
            return rest;
          }),
        window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 260,
      );
    }
    save(inquiry, { status }).then(
      () => {
        if (status === "done" || status === "spam" || leaves)
          showHint(
            t(
              status === "done"
                ? "„{name}“ ist erledigt."
                : status === "spam"
                  ? "„{name}“ liegt jetzt im Spam."
                  : "„{name}“ ist wieder offen.",
              { name: inquiry.name },
            ),
            () => {
              save({ ...inquiry, status }, { status: before }).then(
                () => !single && setSelectedId(inquiry.id),
                reason => showHint(errorMessage(reason, t), undefined, true),
              );
            },
          );
      },
      reason => showHint(errorMessage(reason, t), undefined, true),
    );
  }

  const keys = useRef<(event: KeyboardEvent) => void>(() => {});
  keys.current = event => {
    if (typingElsewhere(event, root.current)) return;
    const key = event.key.toLowerCase();
    if (key === "j" || (key === "arrowdown" && list.current?.contains(document.activeElement))) move(1, true);
    else if (key === "k" || (key === "arrowup" && list.current?.contains(document.activeElement))) move(-1, true);
    else if (key === "e" && selected && open) setStatus(selected, selected.status === "done" ? "in-progress" : "done");
    else if (key === "r" && selected && open) pane.current?.querySelector<HTMLElement>("[data-reply]")?.click();
    else if (key === "/") setSearching(true);
    else if (key === "enter" && !single && document.activeElement?.hasAttribute("data-inquiry-id"))
      pane.current?.querySelector<HTMLElement>("h2")?.focus();
    else if (key === "escape" && !single && pane.current?.contains(document.activeElement)) move(0, true);
    else if (key === "escape" && single && open) closeMessage();
    else return;
    event.preventDefault();
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => keys.current(event);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function retryWithdrawal() {
    if (!selected || !onRetryWithdrawal || retrying) return;
    setRetrying(true);
    setError("");
    try {
      await onRetryWithdrawal(selected.id);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setRetrying(false);
    }
  }
  async function remove() {
    if (!selected) return;
    setRemoving(true);
    setError("");
    const index = found.findIndex(item => item.id === selected.id);
    const next = found[index + 1] ?? found[index - 1];
    try {
      await onDelete(selected);
      setDeleting(false);
      if (single) closeMessage();
      else setSelectedId(next?.id ?? null);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setRemoving(false);
    }
  }

  if (!inquiries.length)
    return (
      <Area>
        <InquiryEmpty emailReady={emailReady} onOpenEmailSettings={onOpenEmailSettings} onReload={onReload} />
      </Area>
    );

  const special = box === "spam" || box === "partnership" || box === "withdrawal";
  const groups: { label: string; items: Inquiry[] }[] = [];
  for (const inquiry of shown) {
    const label = dayGroup(inquiry.createdAt, language);
    if (groups.at(-1)?.label === label) groups.at(-1)!.items.push(inquiry);
    else groups.push({ label, items: [inquiry] });
  }
  const message = selected ? (shortened ? (fullMessages[shortened] ?? `${selected.message} …`) : selected.message) : "";
  const place = selected?.page ? placeForPath(site?.content, selected.page) : undefined;
  const size = message.length <= 130 ? "short" : message.length <= 340 ? "medium" : "long";
  return (
    <Area wide className={styles.inbox} ref={root} data-open={open || undefined}>
      <section
        className={styles.list}
        aria-label={t("Anfragenliste")}
        data-help="inquiries-list"
        inert={single && open}
      >
        <header className={styles.listHead} data-help="inquiries-toolbar">
          <h1 className="cms-title">{title}</h1>
          {!emailReady && onOpenEmailSettings && (
            <p className={styles.state}>
              {t("Neue Anfragen kommen noch nicht per E-Mail zu Ihnen.")}{" "}
              <button type="button" onClick={onOpenEmailSettings}>
                {t("Einrichten")}
              </button>
            </p>
          )}
          <AreaTools
            className={styles.tools}
            search={{
              value: search,
              onChange: setSearch,
              label: t("Anfragen durchsuchen"),
              placeholder: t("Name, E-Mail oder Nachricht suchen …"),
              open: searching,
              onOpen: setSearching,
              onLeave: () => list.current?.querySelector<HTMLElement>("[data-inquiry-id]")?.focus(),
            }}
            end={
              <MoreMenu
                label={t("Weitere Ansichten und Export")}
                help="inquiries-export"
                items={[
                  {
                    label: t("Spam") + (count("spam") ? ` (${count("spam")})` : ""),
                    checked: box === "spam",
                    onSelect: () => setBox("spam"),
                  },
                  count("partnership") > 0 && {
                    label: t("Kooperationen"),
                    checked: box === "partnership",
                    onSelect: () => setBox("partnership"),
                  },
                  count("withdrawal") > 0 && {
                    label: t("Widerrufe"),
                    checked: box === "withdrawal",
                    onSelect: () => setBox("withdrawal"),
                  },
                  {
                    label: t("Als Tabelle herunterladen (CSV)"),
                    icon: Download,
                    href: "/api/admin/inquiries/export",
                    separated: true,
                  },
                ]}
              />
            }
          >
            {special ? (
              <button type="button" className={styles.filter} onClick={() => setBox("open")}>
                {t(boxLabels[box])}
                <X size={15} aria-hidden="true" />
                <span className={styles.hidden}>{t("Filter aufheben")}</span>
              </button>
            ) : (
              <Segments
                label={t("Anfragen nach Status filtern")}
                value={box}
                options={[
                  { value: "open", label: t("Offen"), count: count("open") },
                  { value: "done", label: t("Erledigt") },
                  { value: "all", label: t("Alle") },
                ]}
                onChange={value => setBox(value)}
              />
            )}
          </AreaTools>
        </header>
        <div ref={list} className={styles.rows}>
          {groups.map(group => (
            <section key={group.label} aria-label={group.label}>
              <h2 className={styles.day}>{group.label}</h2>
              <ul>
                {group.items.map(inquiry => (
                  <Row
                    key={inquiry.id}
                    inquiry={inquiry}
                    active={!single && selected?.id === inquiry.id}
                    leaving={leaving.has(inquiry.id) && !inBox(inquiry, box)}
                    busy={removing}
                    onOpen={() => select(inquiry.id)}
                    onDone={
                      inquiry.status === "new" || inquiry.status === "in-progress"
                        ? () => setStatus(inquiry, "done")
                        : undefined
                    }
                    language={language}
                    t={t}
                  />
                ))}
              </ul>
            </section>
          ))}
          {!shown.length && (
            <div className={styles.none}>
              <strong>
                {query
                  ? t("Nichts gefunden für „{query}“.", { query: search.trim() })
                  : box === "open"
                    ? t("Hier ist nichts mehr zu tun.")
                    : t("Hier liegt noch nichts.")}
              </strong>
              {box === "open" && !query && (
                <button type="button" onClick={() => setBox("done")}>
                  {t("Erledigte ansehen")}
                </button>
              )}
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setSearching(false);
                  }}
                >
                  {t("Alle Anfragen zeigen")}
                </button>
              )}
            </div>
          )}
        </div>
        <p className={styles.keys} aria-hidden="true">
          <kbd>J</kbd> <kbd>K</kbd> {t("blättern")} <kbd>E</kbd> {t("erledigt")} <kbd>R</kbd> {t("antworten")}
        </p>
      </section>

      <section
        ref={pane}
        className={styles.detail}
        aria-label={t("Ausgewählte Anfrage")}
        data-help="inquiry-detail"
        inert={single && !open}
      >
        {selected ? (
          <>
            <div className={styles.bar}>
              <button type="button" className={styles.back} onClick={closeMessage}>
                <ArrowLeft size={19} strokeWidth={1.8} aria-hidden="true" />
                {t("Anfragen")}
              </button>
              {selected.status === "spam" ? (
                <Button onClick={() => setStatus(selected, "new")}>
                  <Undo2 size={16} />
                  {t("Kein Spam")}
                </Button>
              ) : (
                <Segments
                  className={styles.status}
                  help="inquiry-status"
                  label={t("Bearbeitungsstatus")}
                  value={selected.status}
                  options={(["new", "in-progress", "done"] as const).map(value => ({
                    value,
                    label: t(inquiryStatusLabels[value]),
                  }))}
                  onChange={value => setStatus(selected, value)}
                />
              )}
              <span className={styles.spacer} />
              <span className={styles.steps}>
                <button
                  type="button"
                  className="cms-icon-button"
                  aria-label={t("Neuere Anfrage")}
                  title={t("Neuere Anfrage") + " (K)"}
                  disabled={position <= 0}
                  onClick={() => move(-1)}
                >
                  <ChevronUp size={19} strokeWidth={1.7} />
                </button>
                <button
                  type="button"
                  className="cms-icon-button"
                  aria-label={t("Ältere Anfrage")}
                  title={t("Ältere Anfrage") + " (J)"}
                  disabled={position < 0 || position >= found.length - 1}
                  onClick={() => move(1)}
                >
                  <ChevronDown size={19} strokeWidth={1.7} />
                </button>
              </span>
              <MoreMenu
                label={t("Weitere Aktionen")}
                items={[
                  ...(single && selected.status !== "spam"
                    ? (["new", "in-progress", "done"] as const).map(value => ({
                        label: t(inquiryStatusLabels[value]),
                        checked: selected.status === value,
                        onSelect: () => setStatus(selected, value),
                      }))
                    : []),
                  selected.status !== "spam" && {
                    label: t("Als Spam markieren"),
                    separated: single,
                    icon: ShieldAlert,
                    onSelect: () => setStatus(selected, "spam"),
                  },
                  {
                    label: t("Nachricht kopieren"),
                    icon: Copy,
                    onSelect: () =>
                      void navigator.clipboard
                        ?.writeText(
                          [selected.name, selected.email, selected.phone, "", message]
                            .filter((line, index) => line || index === 3)
                            .join("\n"),
                        )
                        .then(() => showHint(t("Nachricht kopiert."))),
                  },
                  {
                    label: t("Anfrage löschen") + " …",
                    icon: Trash2,
                    danger: true,
                    separated: true,
                    onSelect: () => {
                      setError("");
                      setDeleting(true);
                    },
                  },
                ]}
              />
            </div>
            <div className={styles.scroll} data-scroll>
              <article key={selected.id} className={styles.letter} data-page={place ? "" : undefined}>
                <header className={styles.letterHead} data-help="inquiry-header">
                  <h2 tabIndex={-1} className="cms-title">
                    {inquirySubject(selected.subject, t)}
                  </h2>
                  <p className={styles.from}>
                    <strong>{selected.name}</strong>{" "}
                    <time dateTime={selected.createdAt} title={formatDate(selected.createdAt, true, language)}>
                      {spokenTime(selected.createdAt, language)}
                    </time>
                  </p>
                  <div className={styles.addresses}>
                    <CopyLine
                      key={selected.email}
                      value={selected.email}
                      label={t("E-Mail-Adresse kopieren")}
                      href={"mailto:" + selected.email}
                    />
                    {selected.phone && (
                      <CopyLine
                        key={selected.phone}
                        value={selected.phone}
                        label={t("Telefonnummer kopieren")}
                        href={phoneHref(selected.phone)}
                      />
                    )}
                  </div>
                </header>
                {place && (
                  <a className={styles.origin} href={place.path} target="_blank" rel="noopener noreferrer">
                    <PageThumb place={place} className={styles.originThumb} />
                    <span>
                      {t("Geschrieben auf der Seite")}{" "}
                      <strong>
                        {place.title}
                        <ArrowUpRight size={14} aria-hidden="true" />
                      </strong>
                    </span>
                  </a>
                )}
                {selected.kind === "withdrawal" && (
                  <div className={styles.special}>
                    <ShieldAlert size={18} strokeWidth={1.7} aria-hidden="true" />
                    <span>
                      <strong>{t("Widerruf eines Vertrags")}</strong>{" "}
                      {t("Eingangsbestätigung") + ": " + t(emailStatusLabels[selected.emailStatus]) + "."}
                    </span>
                    {selected.emailStatus !== "sent" && onRetryWithdrawal && (
                      <Button busy={retrying} onClick={() => void retryWithdrawal()}>
                        {t("Bestätigung erneut senden")}
                      </Button>
                    )}
                  </div>
                )}
                {selected.kind !== "withdrawal" && selected.emailStatus === "failed" && (
                  <div className={styles.special}>
                    <MailWarning size={18} strokeWidth={1.7} aria-hidden="true" />
                    <span>{t("Die Benachrichtigung per E-Mail kam bei Ihnen nicht an.")}</span>
                    {onOpenEmailSettings && <Button onClick={onOpenEmailSettings}>{t("E-Mail-Versand prüfen")}</Button>}
                  </div>
                )}
                <div className={styles.text} data-size={size}>
                  <Written text={message} />
                </div>
                {error && !deleting && <Notice tone="error">{t(error)}</Notice>}
                <div className={styles.answer}>
                  <a
                    className="cms-button cms-button--primary"
                    data-reply
                    href={replyHref(
                      { ...selected, message },
                      t("Am {date} schrieb {name}:", {
                        date: formatDate(selected.createdAt, true, language),
                        name: selected.name,
                      }),
                      t("Ihre Anfrage"),
                    )}
                    onClick={() => {
                      if (selected.status === "new") setStatus(selected, "in-progress");
                    }}
                  >
                    <Reply size={17} strokeWidth={1.8} aria-hidden="true" />
                    {t("Antworten")}
                  </a>
                  {selected.phone && (
                    <a
                      className="cms-button"
                      href={phoneHref(selected.phone)}
                      onClick={() => {
                        if (selected.status === "new") setStatus(selected, "in-progress");
                      }}
                    >
                      <Phone size={16} strokeWidth={1.8} aria-hidden="true" />
                      {t("Anrufen")}
                    </a>
                  )}
                  {single && selected.status !== "done" && selected.status !== "spam" && (
                    <Button onClick={() => setStatus(selected, "done")}>
                      <Check size={17} strokeWidth={2} />
                      {t("Erledigt")}
                    </Button>
                  )}
                </div>
                <NoteField
                  key={"note-" + selected.id}
                  inquiry={selected}
                  onSave={note => save(selected, { note })}
                  onDirtyChange={onDirtyChange}
                />
                {selected.kind !== "withdrawal" &&
                  selected.status !== "spam" &&
                  (proposalsEnabled || selected.proposal) &&
                  onProposal && (
                    <ProposalPanel
                      key={selected.id}
                      inquiry={selected}
                      enabled={proposalsEnabled}
                      onChange={proposal => onProposal(selected.id, proposal)}
                    />
                  )}
                <details className={`cms-details ${styles.facts}`}>
                  <summary>{t("Angaben zur Nachricht")}</summary>
                  <dl>
                    <div>
                      <dt>{t("Eingegangen")}</dt>
                      <dd>{formatDate(selected.createdAt, true, language)}</dd>
                    </div>
                    {selected.consentAt && (
                      <div>
                        <dt>{t("Datenschutzhinweise bestätigt")}</dt>
                        <dd>{formatDate(selected.consentAt, true, language)}</dd>
                      </div>
                    )}
                    <div>
                      <dt>{t("Benachrichtigung an Sie")}</dt>
                      <dd>{t(emailStatusLabels[selected.emailStatus])}</dd>
                    </div>
                    <div>
                      <dt>{t("Kennung")}</dt>
                      <dd>
                        <code>{selected.id}</code>
                      </dd>
                    </div>
                  </dl>
                </details>
              </article>
            </div>
          </>
        ) : (
          <div className={styles.nothing}>
            <p className="cms-title">{query ? t("Keine passende Nachricht.") : t("Alles beantwortet.")}</p>
          </div>
        )}
      </section>
      <UndoHint entry={undo.entry} onClose={undo.close} />
      {deleting && selected && (
        <Modal
          title={t("Anfrage endgültig löschen?")}
          onClose={() => {
            if (!removing) setDeleting(false);
          }}
          busy={removing}
          footer={
            <>
              <Button disabled={removing} onClick={() => setDeleting(false)}>
                {t("Behalten")}
              </Button>
              <Button variant="danger" busy={removing} onClick={() => void remove()}>
                <Trash2 size={16} />
                {t("Anfrage löschen")}
              </Button>
            </>
          }
        >
          <p>
            {t("Die Nachricht von") + " "}
            {selected.name}
            {" " + t("und alle zugehörigen Notizen werden gelöscht. Dies kann nicht rückgängig gemacht werden.")}
          </p>
          {error && <Notice tone="error">{t(error)}</Notice>}
        </Modal>
      )}
    </Area>
  );
}
