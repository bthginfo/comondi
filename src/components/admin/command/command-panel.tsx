"use client";

import { ArrowLeft, CornerDownLeft, MessageSquareText, Search, X } from "lucide-react";
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { flushSync } from "react-dom";
import { dialogReturn } from "@/lib/dialog-focus";
import { excerptFor, findWithOffers, groupResults } from "@/lib/workspace-search";
import type { CmsState, WebsiteContent } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { Ring, useMedia } from "../admin-kit";
import { CommandFieldForm } from "./command-field";
import type { CommandPreview, DetailPicture } from "./command-preview";
import { commandGroups, oftenUsed, type WorkspaceCommand } from "./commands";
import type { InsertTarget } from "./library";
import { readRecentCommands, rememberCommand } from "./recent";
import type { Talk, TalkProps } from "./talk";
import type { AssistantAccess, TalkQuestion, TalkStart, TalkTask } from "./talk-model";
import styles from "./command.module.css";

export type CommandPanelProps = {
  commands: readonly WorkspaceCommand[];
  content: WebsiteContent;
  /** What is online. */
  state: Pick<CmsState, "published" | "publishedAt">;
  /** Where a new section goes; without it nothing can be inserted. */
  target?: InsertTarget;
  /** The assistant as the last row: it takes the question along, and the panel becomes the conversation. */
  assistant?: AssistantAccess;
  /** What was said since the workspace was opened; it is still there when the panel opens again. */
  turns: TalkProps["turns"];
  onTurns: TalkProps["onTurns"];
  /** Opens with the assistant instead of the search. */
  start?: TalkStart;
  onRun: (command: WorkspaceCommand) => void;
  onClose: () => void;
};
type Shown = { group: string; items: WorkspaceCommand[] };
const ASK = "ask";
const placeholders: Record<TalkTask, (again: boolean) => string> = {
  ask: again => (again ? "Weiter fragen" : "Fragen Sie etwas"),
  page: () => "Worum geht es auf der neuen Seite?",
  social: () => "Worum geht es im Post?",
  ideas: () => "Zu welchem Thema suchen Sie Ideen?",
  rewrite: () => "Was soll sich am Text ändern?",
};
/** Proposals need the assistant switched on; without a model the server says so. */
function tasksFor({ enabled }: AssistantAccess, target: TalkStart["target"]): TalkTask[] {
  return [...(target ? (["rewrite"] as const) : []), "ask", ...(enabled ? (["page", "social", "ideas"] as const) : [])];
}

/** Without a query: what was used last, then what most people change. */
function firstOffer(commands: readonly WorkspaceCommand[]): Shown[] {
  const find = (ids: readonly string[]) => ids.flatMap(id => commands.find(command => command.id === id) ?? []);
  const recent = find(readRecentCommands()).slice(0, 4);
  const often = find(oftenUsed.filter(id => !recent.some(command => command.id === id)));
  return [
    { group: "recent", items: recent },
    { group: "often", items: often },
  ].filter(entry => entry.items.length);
}

/** Follows quick steps through the list only when they pause. */
function useSettled<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(value), ms);
    return () => window.clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

/** A part of the panel that is fetched when it is needed; `failed` after a lost connection, `again` tries once more. */
function lazyPart<Part extends ComponentType<never>>(load: () => Promise<Part>) {
  let part: Part | undefined;
  return function usePart(wanted: boolean) {
    const [loaded, setLoaded] = useState<Part | undefined>(() => part);
    const [failed, setFailed] = useState(false);
    const [round, setRound] = useState(0);
    useEffect(() => {
      if (!wanted || part) return;
      let gone = false;
      load().then(
        next => {
          part = next;
          if (!gone) setLoaded(() => next);
        },
        () => {
          if (!gone) setFailed(true);
        },
      );
      return () => {
        gone = true;
      };
    }, [wanted, round]);
    const again = useCallback(() => {
      setFailed(false);
      setRound(count => count + 1);
    }, []);
    return { Part: loaded, failed, again };
  };
}
const usePreview = lazyPart<typeof CommandPreview>(() => import("./command-preview").then(part => part.CommandPreview));
const useDetail = lazyPart<typeof DetailPicture>(() => import("./command-preview").then(part => part.DetailPicture));
const useTalk = lazyPart<typeof Talk>(() => import("./talk").then(part => part.Talk));

/** The forms of the section library, and its words for the sections that are there. They belong to the moment the panel opens. */
function useLibrary(commands: readonly WorkspaceCommand[], content: WebsiteContent, target?: InsertTarget) {
  const { t, language } = useAdminLanguage();
  const [library, setLibrary] = useState<{ commands: readonly WorkspaceCommand[]; blocks: WorkspaceCommand[] }>();
  const start = useRef({ commands, content, target, t, language });
  useEffect(() => {
    let gone = false;
    const { commands, content, target, t, language } = start.current;
    import("./library").then(
      ({ insertCommands, wordsForSections }) => {
        if (gone) return;
        const words = wordsForSections(content);
        setLibrary({
          commands: commands.map(command => {
            const more = words.get(command.id);
            return more ? { ...command, terms: `${command.terms ?? ""} ${more}` } : command;
          }),
          blocks: target ? insertCommands(content, target, language, t) : [],
        });
      },
      () => {
        /* The search works without the library. */
      },
    );
    return () => {
      gone = true;
    };
  }, []);
  return library ?? { commands, blocks: [] };
}

/**
 * One field for everything: it finds areas, pages, sections, details, posts and messages by any word that is written
 * there and goes there with Enter. A detail like the telephone number is changed on the spot. What is not there yet
 * can be inserted, and with the last row the panel becomes a conversation with the assistant; Escape leads back to the
 * search. On a phone it fills the screen.
 */
export function CommandPanel({
  commands,
  content,
  state,
  target,
  assistant,
  turns,
  onTurns,
  start,
  onRun,
  onClose,
}: CommandPanelProps) {
  const { t } = useAdminLanguage();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const ran = useRef(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  /** The detail somebody changes right now; `round` starts its field afresh after Escape. */
  const [edited, setEdited] = useState<WorkspaceCommand>();
  const [round, setRound] = useState(0);
  /** The conversation takes the place of the list; the field stays the same. */
  const [talk, setTalk] = useState<TalkTask | undefined>(
    assistant && start ? (start.target ? "rewrite" : "ask") : undefined,
  );
  const newQuestion = (task: TalkTask, question: string, area?: string): TalkQuestion => ({
    id: crypto.randomUUID(),
    task,
    question: question.trim(),
    area,
    target: task === "rewrite" ? start?.target : undefined,
    draft: assistant?.context.draftToken,
  });
  const [asked, setAsked] = useState<TalkQuestion | undefined>(() =>
    talk && start?.question ? newQuestion(talk, start.question) : undefined,
  );
  const searched = useRef("");
  const wide = useMedia("(min-width: 900px)");
  const typed = useDeferredValue(talk ? searched.current : query).trim();
  const [offer] = useState(() => firstOffer(commands));
  const library = useLibrary(commands, content, target);
  const about = assistant?.about;
  const shown = useMemo<Shown[]>(() => {
    return [
      ...(typed ? groupResults(findWithOffers(library.commands, library.blocks, typed)) : offer),
      ...(about
        ? [
            {
              group: ASK,
              items: [
                {
                  id: ASK,
                  group: ASK,
                  label: typed ? t("Assistent fragen: „{p1}“", { p1: typed }) : t("Assistent fragen"),
                  hint: about,
                  icon: MessageSquareText,
                  run: () => {},
                },
              ],
            },
          ]
        : []),
    ];
  }, [library, typed, offer, about, t]);
  const rows = shown.flatMap(entry => entry.items);
  const count = rows.length - (about ? 1 : 0);
  const chosen = rows[Math.min(active, rows.length - 1)];
  const settled = useSettled(chosen, 90);
  const beside = edited ?? settled;
  const pictured = Boolean(beside?.picture || beside?.block);
  const { Part: Picture } = usePreview(talk ? talk === "page" : wide && pictured);
  const { Part: Detail } = useDetail(!talk && wide && Boolean(beside?.field));
  const conversation = useTalk(Boolean(talk));
  const step = !talk && !wide && edited;

  // In the same step as the tap that opened it, so a phone brings its keyboard.
  useLayoutEffect(() => {
    const element = dialog.current;
    const opener = document.activeElement as HTMLElement | null;
    if (element && !element.open) element.showModal();
    input.current?.focus({ preventScroll: true });
    return () => {
      if (element?.open) element.close();
      if (ran.current) return;
      queueMicrotask(() => {
        if (document.activeElement && document.activeElement !== document.body) return;
        dialogReturn(opener, document.getElementById("cms-main"))?.focus({ preventScroll: true });
      });
    };
  }, []);
  // On a phone the keyboard takes the lower half; the list ends above it.
  useEffect(() => {
    const port = window.visualViewport;
    if (!port) return;
    const fit = () => dialog.current?.style.setProperty("--port", `${Math.round(port.height)}px`);
    fit();
    port.addEventListener("resize", fit);
    return () => port.removeEventListener("resize", fit);
  }, []);
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [active, typed]);

  function run(command: WorkspaceCommand | undefined) {
    if (!command) return;
    if (command.id === ASK) return converse(typed);
    rememberCommand(command.id);
    if (command.field) {
      if (talk) search(command.label);
      return setEdited(command);
    }
    leave(() => onRun(command));
  }
  /**
   * The panel is done; what comes next takes the focus. The panel is gone before that starts: a step inside an area
   * (one post from another) would otherwise only close the dialog that is still open.
   */
  function leave(then: () => void) {
    ran.current = true;
    flushSync(onClose);
    then();
  }
  function converse(question: string) {
    searched.current = query;
    setTalk("ask");
    if (question.length > 1) send("ask", question);
    else setQuery("");
  }
  function send(task: TalkTask, question: string, area?: string) {
    if (question.trim().length < 2) return;
    if (!area) setQuery(question);
    setAsked(newQuestion(task, question, area));
    // A phone puts its keyboard away, so the answer has the whole screen.
    if (!wide) input.current?.blur();
  }
  /** An example in the field, with the cursor behind it. */
  function fill(question: string) {
    flushSync(() => setQuery(question));
    input.current?.focus({ preventScroll: true });
    input.current?.setSelectionRange(question.length, question.length);
  }
  /** From the conversation back to the search, with the words it began with. */
  function search(words = searched.current) {
    setTalk(undefined);
    setAsked(undefined);
    setActive(0);
    setQuery(words);
    input.current?.focus({ preventScroll: true });
    requestAnimationFrame(() => input.current?.select());
  }
  const answered = useCallback(
    ({ question }: TalkQuestion) => setQuery(current => (current.trim() === question ? "" : current)),
    [],
  );
  function escape() {
    if (talk) search();
    else if (edited) back();
    else onClose();
  }
  /** From the field back to the list; what was typed there is gone. */
  function back() {
    setEdited(undefined);
    setRound(round + 1);
  }
  const wasEdited = useRef(false);
  useLayoutEffect(() => {
    if (wasEdited.current && !edited) input.current?.focus({ preventScroll: true });
    wasEdited.current = Boolean(edited);
  }, [edited]);
  function onKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (talk) {
      const last = turns[0]?.question;
      if (event.key === "Enter") send(talk, query);
      else if (event.key === "ArrowUp" && !query && last) setQuery(last);
      else return;
      event.preventDefault();
      return;
    }
    const last = rows.length - 1;
    const by = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (by) setActive(current => (Math.min(current, last) + by + rows.length) % rows.length);
    else if (event.key === "PageDown") setActive(current => Math.min(last, current + 6));
    else if (event.key === "PageUp") setActive(current => Math.max(0, current - 6));
    else if (event.key === "Enter") run(chosen);
    else return;
    event.preventDefault();
  }
  const option = (index: number) => `${id}-${index}`;
  const form = (command: WorkspaceCommand) => (
    <CommandFieldForm
      key={command.id + round}
      command={command}
      content={content}
      state={state}
      Picture={wide ? Detail : undefined}
      active={Boolean(edited)}
      onEnter={() => setEdited(command)}
      onDone={onClose}
    />
  );
  const side = beside?.field ? (
    <div className={styles.beside}>{form(beside)}</div>
  ) : pictured ? (
    <div className={styles.beside} aria-hidden="true">
      {Picture && (
        <Picture
          content={content}
          pageId={beside.picture?.pageId}
          sectionId={beside.picture?.sectionId}
          block={beside.block}
        />
      )}
    </div>
  ) : beside?.about ? (
    <div className={styles.beside} aria-hidden="true">
      <div className={styles.about} key={beside.id}>
        {beside.cover && (
          /* eslint-disable-next-line @next/next/no-img-element -- a picture from the media, not from the app */
          <img src={beside.cover} alt="" decoding="async" />
        )}
        <strong>{beside.label}</strong>
        <p>{beside.about}</p>
      </div>
    </div>
  ) : null;

  return (
    <dialog
      ref={dialog}
      className={styles.panel}
      aria-label={t(talk ? "Gespräch mit dem Assistenten" : "Was möchten Sie ändern?")}
      data-help="workspace-search"
      data-step={step ? "" : undefined}
      data-talk={talk}
      onCancel={event => {
        event.preventDefault();
        escape();
      }}
      onClose={event => {
        if (!event.currentTarget.open) onClose();
      }}
      onPointerDown={event => {
        // Only the backdrop belongs to the dialog itself.
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={styles.head}>
        {(step || talk) && (
          <button type="button" className={styles.back} onClick={() => (talk ? search() : back())}>
            <ArrowLeft size={22} strokeWidth={1.8} aria-hidden="true" />
            <span className="cms-visually-hidden">{t("Zurück zur Suche")}</span>
          </button>
        )}
        {step ? (
          <strong>{step.label}</strong>
        ) : (
          <>
            {!talk && <Search size={20} strokeWidth={1.8} aria-hidden="true" />}
            <input
              key="field"
              ref={input}
              type="text"
              {...(talk
                ? {
                    "aria-label": t("Ihre Frage"),
                    placeholder: t(placeholders[talk](turns.length > 0)),
                    maxLength: 1500,
                  }
                : {
                    role: "combobox",
                    "aria-expanded": true,
                    "aria-controls": `${id}-list`,
                    "aria-autocomplete": "list" as const,
                    "aria-activedescendant": rows.length ? option(Math.min(active, rows.length - 1)) : undefined,
                    "aria-label": t("Was möchten Sie ändern?"),
                    placeholder: t("Was möchten Sie ändern?"),
                    autoCorrect: "off",
                    autoCapitalize: "none",
                    spellCheck: false,
                  })}
              autoComplete="off"
              enterKeyHint={talk ? "send" : "go"}
              value={query}
              onFocus={() => setEdited(undefined)}
              onChange={event => {
                setQuery(event.target.value);
                setActive(0);
              }}
              onKeyDown={onKeyDown}
            />
            {talk && query.trim().length > 1 && (
              <button type="button" className={styles.send} onClick={() => send(talk, query)}>
                <CornerDownLeft size={18} strokeWidth={2} aria-hidden="true" />
                <span className="cms-visually-hidden">{t("Fragen")}</span>
              </button>
            )}
          </>
        )}
        <button
          type="button"
          className={styles.close}
          data-action="close"
          // On a screen with a keyboard it says "Esc" and does the same.
          onClick={() => (wide && talk ? search() : onClose())}
        >
          <span>Esc</span>
          <X size={20} strokeWidth={1.8} aria-hidden="true" />
          <span className="cms-visually-hidden">{t("Schließen")}</span>
        </button>
      </div>
      {talk ? (
        conversation.Part && assistant ? (
          <conversation.Part
            access={assistant}
            content={content}
            commands={library.commands}
            turns={turns}
            onTurns={onTurns}
            task={talk}
            tasks={tasksFor(assistant, start?.target)}
            onTask={next => {
              setTalk(next);
              input.current?.focus({ preventScroll: true });
            }}
            asked={asked}
            onAsk={(question, area) => send(talk, question, area)}
            onFill={fill}
            onAnswered={answered}
            wide={wide}
            Picture={Picture}
            onRun={run}
            onLeave={leave}
          />
        ) : (
          <div className={styles.wait} role="status">
            {conversation.failed ? (
              <>
                <p>{t("Das Gespräch konnte nicht geladen werden.")}</p>
                <button type="button" onClick={conversation.again}>
                  {t("Erneut versuchen")}
                </button>
              </>
            ) : (
              <Ring size={22} label={t("Wird geladen …")} />
            )}
          </div>
        )
      ) : step ? (
        form(step)
      ) : (
        <div className={styles.body} data-side={wide && side ? "" : undefined}>
          <div
            ref={list}
            id={`${id}-list`}
            className={styles.list}
            role="listbox"
            aria-label={t("Vorschläge")}
            data-help="workspace-search-results"
          >
            {typed && !count && (
              <p className={styles.none}>
                {t("Nichts gefunden für „{p1}“. Versuchen Sie ein Wort, das auf der Seite steht.", { p1: typed })}
              </p>
            )}
            {shown.map((entry, position) => {
              const offset = shown.slice(0, position).reduce((sum, before) => sum + before.items.length, 0);
              const name = commandGroups[entry.group];
              return (
                <div
                  key={entry.group}
                  role="group"
                  className={styles.group}
                  aria-labelledby={name ? `${id}-${entry.group}` : undefined}
                >
                  {name && <p id={`${id}-${entry.group}`}>{t(name)}</p>}
                  {entry.items.map((command, index) => {
                    const at = offset + index;
                    const Icon = command.icon;
                    const found = typed && command.texts && excerptFor(command.texts, typed);
                    const inName =
                      found && command.label.toLocaleLowerCase("de").includes(typed.toLocaleLowerCase("de"));
                    return (
                      <div
                        key={command.id}
                        id={option(at)}
                        role="option"
                        aria-selected={command === chosen}
                        className={styles.row}
                        onPointerMove={event => {
                          // Scrolling moves the list under a resting pointer; that is not a choice. Neither is the
                          // way across the list while a field is being changed.
                          if (!edited && (event.movementX || event.movementY)) setActive(at);
                        }}
                        onClick={() => {
                          setActive(at);
                          run(command);
                        }}
                      >
                        {Icon && <Icon size={19} strokeWidth={1.7} aria-hidden="true" />}
                        <span className={styles.words}>
                          <strong>{command.label}</strong>
                          {found && !inName ? (
                            <small>
                              {found.before}
                              <mark>{found.match}</mark>
                              {found.after}
                            </small>
                          ) : (
                            command.hint && <small>{command.hint}</small>
                          )}
                        </span>
                        {command.value && <span className={styles.value}>{command.value}</span>}
                        <CornerDownLeft className={styles.enter} size={16} strokeWidth={1.8} aria-hidden="true" />
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
          {wide && side}
        </div>
      )}
      <p className="cms-visually-hidden" role="status">
        {typed && !talk ? (count === 1 ? t("Ein Treffer") : t("{p1} Treffer", { p1: count })) : ""}
      </p>
    </dialog>
  );
}
