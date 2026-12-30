"use client";

import { ArrowLeft, ArrowUpRight, Check } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  actionInput,
  actionsFor,
  answerBlocks,
  answerLine,
  approvalLines,
  areaName,
  evidenceLines,
  leadLine,
  statusLabels,
  type EvidenceCopy,
  type EvidenceLine,
} from "@/lib/assistant/evidence";
import { assistantResponseSchema, type AssistantPagePlan } from "@/lib/assistant/model";
import { applyAssistantPagePlan, assistantSectionCatalog } from "@/lib/assistant/pages";
import type {
  WorkspaceApproval,
  WorkspaceCatalog,
  WorkspaceFacts,
  WorkspaceReply,
  WorkspaceRequest,
  WorkspaceResult,
  WorkspaceRow,
} from "@/lib/assistant/workspace";
import type { PageContent, WebsiteContent } from "@/lib/types";
import { findRelated } from "@/lib/workspace-search";
import { request } from "@/lib/workspace/panel";
import { useAdminLanguage } from "../admin-language";
import { Ring, Segmented, useConfirmed } from "../admin-kit";
import { countWord } from "../area/words";
import type { CommandPreview } from "./command-preview";
import type { WorkspaceCommand } from "./commands";
import { examplesFor } from "./examples";
import { isWaiting, type AssistantAccess, type TalkQuestion, type TalkTask, type TalkTurn } from "./talk-model";
import shared from "./command.module.css";
import styles from "./talk.module.css";

const WORKSPACE = "/api/admin/assistant/workspace";
const post = <T,>(url: string, body: unknown, signal?: AbortSignal) =>
  request<T>(url, { method: "POST", body: JSON.stringify(body), signal });
const send = <T,>(body: WorkspaceRequest, signal?: AbortSignal) => post<T>(WORKSPACE, body, signal);
function sentence(error: unknown): string {
  // A page plan that was changed by hand is checked like every other page.
  const issue = (error as { issues?: { path: PropertyKey[]; message: string }[] } | undefined)?.issues?.[0];
  if (issue)
    return issue.path[0] === "slug"
      ? "Diese Seitenadresse ist reserviert oder ungültig. Bitte wählen Sie eine andere."
      : "Der Vorschlag ist unvollständig. Bitte fragen Sie noch einmal.";
  return error instanceof Error
    ? error.message
    : "Der Assistent antwortet gerade nicht. Bitte versuchen Sie es noch einmal.";
}

const taskNames: Record<TalkTask, string> = {
  ask: "Fragen",
  page: "Neue Seite",
  social: "Post",
  ideas: "Ideen",
  rewrite: "Text umschreiben",
};

/** What the assistant may read and prepare here. The last answer stays, so opening it again shows nothing loading. */
let known: WorkspaceCatalog | undefined;
function useCatalog() {
  const [catalog, setCatalog] = useState(known);
  useEffect(() => {
    const abort = new AbortController();
    request<WorkspaceCatalog>(WORKSPACE, { signal: abort.signal }).then(
      next => {
        known = next;
        setCatalog(next);
      },
      () => {
        /* A question reports for itself why nothing comes back. */
      },
    );
    return () => abort.abort();
  }, []);
  return catalog;
}

async function answer(
  { task, question, target, area }: TalkQuestion,
  history: { question: string; answer: string }[],
  access: AssistantAccess,
  content: WebsiteContent,
  signal: AbortSignal,
): Promise<Pick<TalkTurn, "reply" | "proposal">> {
  if (area) {
    const facts = await send<WorkspaceFacts>({ kind: "read", query: { area, limit: 15 } }, signal);
    return { reply: { answer: "", sources: [facts], mode: "guided" } };
  }
  if (task === "ask") return { reply: await send<WorkspaceReply>({ kind: "ask", question, history }, signal) };
  const result = await post<unknown>(
    "/api/admin/assistant",
    {
      kind: task,
      prompt: question,
      context: {
        ...access.context,
        availableSections: assistantSectionCatalog(content),
        ...(target ? { text: target.text, heading: target.label } : {}),
      },
    },
    signal,
  );
  const { proposal } = assistantResponseSchema.parse(result).result;
  if (proposal.kind !== task) throw Error("Der Vorschlag passt nicht zur Anfrage. Bitte erneut versuchen.");
  return { proposal };
}

export type TalkProps = {
  access: AssistantAccess;
  content: WebsiteContent;
  commands: readonly WorkspaceCommand[];
  turns: readonly TalkTurn[];
  onTurns: (change: (turns: readonly TalkTurn[]) => readonly TalkTurn[]) => void;
  task: TalkTask;
  /** The tasks to choose from; a text can only be rewritten while one is selected. */
  tasks: readonly TalkTask[];
  onTask: (task: TalkTask) => void;
  /** The question just sent with Enter. */
  asked?: TalkQuestion;
  /** With `area` it shows the entries of that area; no model is asked for this. */
  onAsk: (question: string, area?: string) => void;
  /** Puts an example into the field, where it can still be changed. */
  onFill: (question: string) => void;
  onAnswered: (asked: TalkQuestion) => void;
  /** There is room for two columns: the conversation and, beside it, what an answer rests on. */
  wide: boolean;
  Picture?: typeof CommandPreview;
  onRun: (command: WorkspaceCommand) => void;
  /** Leaves the panel for a place in the workspace. */
  onLeave: (then: () => void) => void;
};

/**
 * The command panel as a conversation: questions and answers on the left, on the right what an answer rests on or the
 * action it has prepared. Nothing changes before somebody confirms it there. Loaded with the first question.
 */
export function Talk({
  access,
  content,
  commands,
  turns,
  onTurns,
  task,
  tasks,
  onTask,
  asked,
  onAsk,
  onFill,
  onAnswered,
  wide,
  Picture,
  onRun,
  onLeave,
}: TalkProps) {
  const { t, language } = useAdminLanguage();
  const copy = useMemo<EvidenceCopy>(() => ({ t, language }), [t, language]);
  const catalog = useCatalog();
  const scroller = useRef<HTMLDivElement>(null);
  const [chosen, setChosen] = useState<string>();
  const open = turns.find(turn => turn.id === chosen) ?? turns[0];
  const latest = useRef({ turns, access, content, onAnswered });
  useEffect(() => {
    latest.current = { turns, access, content, onAnswered };
  });

  useEffect(() => {
    if (!asked) return;
    const abort = new AbortController();
    const finish = (part: Partial<TalkTurn>) => {
      if (abort.signal.aborted) return;
      onTurns(list => list.map(turn => (turn.id === asked.id ? { ...turn, ...part } : turn)));
      latest.current.onAnswered(asked);
    };
    // In its own task: when the effect is taken back at once, nothing has been sent.
    const timer = window.setTimeout(() => {
      const { turns, access, content } = latest.current;
      const history = turns
        .filter(turn => turn.reply?.answer && turn.id !== asked.id)
        .slice(0, 4)
        .reverse()
        .map(turn => ({ question: turn.question, answer: turn.reply!.answer.slice(0, 4000) }));
      onTurns(list =>
        // The same question once more takes the place of the one that failed.
        [
          asked,
          ...list.filter(turn => turn.id !== asked.id && !(turn.problem && turn.question === asked.question)),
        ].slice(0, 20),
      );
      setChosen(undefined);
      scroller.current?.scrollTo({ top: 0 });
      answer(asked, history, access, content, abort.signal).then(finish, error => finish({ problem: sentence(error) }));
    });
    return () => {
      window.clearTimeout(timer);
      abort.abort();
      onTurns(list => list.filter(turn => turn.id !== asked.id || !isWaiting(turn)));
    };
  }, [asked, onTurns]);

  const change = (turn: TalkTurn, part: Partial<TalkTurn>) =>
    onTurns(list => list.map(entry => (entry.id === turn.id ? { ...entry, ...part } : entry)));
  const side = open ? (
    <Side
      key={open.id}
      turn={open}
      access={access}
      catalog={catalog}
      commands={commands}
      content={content}
      copy={copy}
      Picture={Picture}
      onChange={part => change(open, part)}
      onRun={onRun}
      onLeave={onLeave}
    />
  ) : (
    <nav className={styles.index} aria-label={t("Bereiche")}>
      {catalog?.areas
        .filter(area => area.id !== "sections")
        .map(area => (
          <button key={area.id} type="button" onClick={() => onAsk(areaName(area, copy), area.id)}>
            {areaName(area, copy)}
          </button>
        ))}
    </nav>
  );
  const beside = open ? hasSide(open) : task === "ask" && Boolean(catalog);

  return (
    <div className={styles.talk} data-side={wide && beside ? "" : undefined}>
      <div ref={scroller} className={styles.turns}>
        {tasks.length > 1 && (
          <div className={styles.tasks}>
            <Segmented
              label={t("Was soll der Assistent tun?")}
              value={task}
              options={tasks.map(value => ({ value, label: t(taskNames[value]) }))}
              onChange={onTask}
            />
          </div>
        )}
        {open ? (
          turns.map(turn =>
            turn === open ? (
              <article key={turn.id} className={styles.turn}>
                {/* While the answer is on its way the question still stands in the field above. */}
                <h2 className={isWaiting(turn) ? "cms-visually-hidden" : undefined}>{turn.question}</h2>
                <div aria-live="polite" aria-busy={isWaiting(turn)}>
                  <Answer
                    turn={turn}
                    access={access}
                    catalog={catalog}
                    commands={commands}
                    onChange={part => change(turn, part)}
                    onAsk={onAsk}
                    onRun={onRun}
                    onLeave={onLeave}
                  />
                </div>
                {!wide && beside && <div className={styles.below}>{side}</div>}
              </article>
            ) : (
              <button key={turn.id} type="button" className={styles.earlier} onClick={() => setChosen(turn.id)}>
                <strong>{turn.question}</strong>
                <span>{summary(turn, copy)}</span>
              </button>
            ),
          )
        ) : (
          <Welcome access={access} catalog={catalog} content={content} task={task} onFill={onFill} onLeave={onLeave}>
            {!wide && task === "ask" && catalog && <Areas catalog={catalog} onAsk={onAsk} />}
          </Welcome>
        )}
        {turns.length > 1 && (
          <button type="button" className={styles.clear} onClick={() => onTurns(() => [])}>
            {t("Gespräch leeren")}
          </button>
        )}
      </div>
      {wide && beside && <div className={shared.beside}>{side}</div>}
    </div>
  );
}

/** What came of a question, for the list of earlier ones. */
function summary({ outcome, proposal, reply, problem, area }: TalkTurn, { t }: EvidenceCopy): string {
  if (outcome) return t(outcome.message);
  if (proposal) return proposal.title;
  if (problem) return t(problem);
  if (reply?.mode === "connected") return answerLine(reply.answer);
  const [first] = reply?.sources ?? [];
  if (area || !first) return "";
  return first.rows.map(row => row.label).join(", ");
}

/* ---------- Left: questions and answers --------------------------------------------------------------------------- */

/** The areas the assistant can look into, as a way in without words. */
function Areas({ catalog, onAsk }: Pick<TalkProps, "onAsk"> & { catalog: WorkspaceCatalog }) {
  const { t } = useAdminLanguage();
  return (
    <div className={styles.areas}>
      {catalog.areas
        .filter(area => area.id !== "sections")
        .map(area => (
          <button key={area.id} type="button" onClick={() => onAsk(areaName(area, { t }), area.id)}>
            {areaName(area, { t })}
          </button>
        ))}
    </div>
  );
}

/** Before the first question: what one can ask, in the words of this website. A tap puts it into the field. */
function Welcome({
  access,
  catalog,
  content,
  task,
  onFill,
  onLeave,
  children,
}: Pick<TalkProps, "access" | "content" | "task" | "onFill" | "onLeave"> & {
  catalog?: WorkspaceCatalog;
  children?: ReactNode;
}) {
  const { t } = useAdminLanguage();
  const examples = useMemo(
    () => examplesFor(task, content, new Set(catalog?.areas.map(area => area.id)), t),
    [task, content, catalog, t],
  );
  return (
    <div className={styles.welcome}>
      <h2>{t(task === "ask" ? "Fragen Sie nach allem, was in Ihrem CMS steht." : "Ein Satz genügt.")}</h2>
      {task === "ask" ? (
        catalog && !catalog.configured && <Setup access={access} onLeave={onLeave} />
      ) : (
        <p>
          {t(
            {
              page: "Sie bekommen Aufbau und Texte, sehen die Seite hier und legen sie erst dann als Entwurf an.",
              social: "Sie bekommen Überschrift und Text und gestalten den Post danach im Social-Studio.",
              ideas: "Sie bekommen Themen, die zu Ihrer Website passen.",
              rewrite: "Sie sehen den neuen Text neben dem alten und entscheiden dann.",
            }[task],
          )}
        </p>
      )}
      <div className={styles.examples}>
        {examples.map(example => (
          <button key={example} type="button" onClick={() => onFill(example)}>
            {example}
          </button>
        ))}
      </div>
      {children}
    </div>
  );
}

/** Without a model it still looks things up; one sentence says what is missing and where to change it. */
function Setup({ access, onLeave }: Pick<TalkProps, "access" | "onLeave">) {
  const { t } = useAdminLanguage();
  return (
    <p className={styles.setup}>
      {access.enabled
        ? t("Für frei formulierte Antworten fehlt noch der Zugang zu einem KI-Anbieter.")
        : t("Frei formulierte Antworten gibt es, sobald der Assistent eingeschaltet ist.")}{" "}
      <button type="button" onClick={() => onLeave(access.openSetup)}>
        {access.enabled ? t("Zur Einstellung") : t("Einschalten")}
      </button>
    </p>
  );
}

function Answer({
  turn,
  access,
  catalog,
  commands,
  onChange,
  onAsk,
  onRun,
  onLeave,
}: Pick<TalkProps, "access" | "commands" | "onAsk" | "onRun" | "onLeave"> & {
  turn: TalkTurn;
  catalog?: WorkspaceCatalog;
  onChange: (part: Partial<TalkTurn>) => void;
}) {
  const { t, language } = useAdminLanguage();
  const { reply } = turn;
  const sources = sourcesOf(turn);
  // What the answer rests on already stands beside it; a second way to the same place says nothing new.
  const places = useMemo(
    () =>
      turn.task === "ask" && !turn.area && reply && !reply.approval && !reply.sources.some(source => source.total > 0)
        ? findRelated(
            commands.filter(command => command.group !== "insert"),
            turn.question,
            reply.mode === "connected" ? 2 : 4,
          )
        : [],
    [commands, turn.task, turn.area, turn.question, reply],
  );
  if (turn.problem)
    return (
      <div className={styles.problem} role="alert">
        <p>{t(turn.problem)}</p>
        <button type="button" onClick={() => onAsk(turn.question)}>
          {t("Noch einmal fragen")}
        </button>
      </div>
    );
  if (isWaiting(turn))
    return (
      <p className={styles.waiting}>
        <Ring size={18} />
        {t(turn.task === "ask" ? "Sieht in Ihrem CMS nach …" : "Schreibt einen Vorschlag …")}
      </p>
    );
  if (turn.proposal && turn.outcome)
    return (
      <div className={styles.answer}>
        <p>{t(turn.outcome.message)}</p>
      </div>
    );
  if (turn.proposal) return <Proposal turn={turn} access={access} onChange={onChange} onLeave={onLeave} />;
  if (!reply) return null;
  const guided = reply.mode === "guided";
  const [first, ...more] = sources;
  const named = (source: WorkspaceFacts) => t("„{p1}“", { p1: areaName(source.area, { t }) });
  const found = !first
    ? ""
    : more.length
      ? t("Dazu passen Einträge in {p1}.", {
          p1: new Intl.ListFormat(language === "en" ? "en-GB" : "de-DE").format(sources.map(named)),
        })
      : single.has(first.area.id)
        ? t("Das steht in {p1}.", { p1: named(first) })
        : first.total === 1
          ? t("In {p1} steht dazu ein Eintrag.", { p1: named(first) })
          : t("In {p1} stehen dazu {p2} Einträge.", {
              p1: named(first),
              p2: countWord(first.total, language).toLocaleLowerCase(language),
            });
  return (
    <div className={styles.answer}>
      {guided ? (
        <>
          <p>
            {found
              ? found
              : places.length
                ? t("Hier kommen Sie weiter.")
                : t("Dazu steht nichts in Ihrem CMS. Fragen Sie nach einem Namen, einer Seite oder einer Nummer.")}
          </p>
          {!turn.area && <Setup access={access} onLeave={onLeave} />}
        </>
      ) : (
        <AnswerText text={reply.answer} />
      )}
      {places.length > 0 && (
        <div className={styles.places}>
          {places.map(command => {
            const Icon = command.icon;
            return (
              <button key={command.id} type="button" className={shared.row} onClick={() => onRun(command)}>
                {Icon && <Icon size={19} strokeWidth={1.7} aria-hidden="true" />}
                <span className={shared.words}>
                  <strong>{command.label}</strong>
                  {command.hint && <small>{command.hint}</small>}
                </span>
                {command.value && <span className={shared.value}>{command.value}</span>}
              </button>
            );
          })}
        </div>
      )}
      {guided && !found && !places.length && catalog && <Areas catalog={catalog} onAsk={onAsk} />}
      {access.unsaved && reply.sources.length > 0 && (
        <p className={styles.note}>
          {t("Änderungen, die Sie noch nicht gesichert haben, sind darin nicht enthalten.")}
        </p>
      )}
    </div>
  );
}

function AnswerText({ text }: { text: string }) {
  return answerBlocks(text).map((block, index) =>
    block.kind === "list" ? (
      <ul key={index}>
        {block.entries.map((entry, at) => (
          <li key={at}>
            {entry.map((piece, n) => (piece.strong ? <strong key={n}>{piece.text}</strong> : piece.text))}
          </li>
        ))}
      </ul>
    ) : (
      <p key={index}>
        {block.pieces.map((piece, n) => (piece.strong ? <strong key={n}>{piece.text}</strong> : piece.text))}
      </p>
    ),
  );
}

/** Something new to take over: a page, a post, ideas or a text. The page and the post can still be changed here. */
function Proposal({
  turn,
  access,
  onChange,
  onLeave,
}: Pick<TalkProps, "access" | "onLeave"> & {
  turn: TalkTurn;
  onChange: (part: Partial<TalkTurn>) => void;
}) {
  const { t } = useAdminLanguage();
  const [problem, setProblem] = useState("");
  const [copied, confirmCopied] = useConfirmed();
  const proposal = turn.proposal!;
  const copyText = (text: string) =>
    navigator.clipboard.writeText(text).then(
      () => confirmCopied(t("Kopiert")),
      () =>
        setProblem(
          t("Die Zwischenablage ist hier nicht erreichbar. Bitte markieren und kopieren Sie den Text selbst."),
        ),
    );
  if (proposal.kind === "page") {
    const plan = proposal.page;
    const edit = (part: Partial<AssistantPagePlan>) =>
      onChange({ proposal: { ...proposal, page: { ...plan, ...part } } });
    return (
      <form
        className={styles.answer}
        onSubmit={event => {
          event.preventDefault();
          let text: string | void;
          try {
            text = access.createPage(plan, turn.draft, applyAssistantPagePlan);
          } catch (error) {
            text = sentence(error);
          }
          if (text) return setProblem(t(text));
          onChange({ outcome: { message: "Die Seite liegt als Entwurf bereit." } });
          onLeave(() => {});
        }}
      >
        <p>{proposal.summary}</p>
        <label className={styles.entry}>
          <span>{t("Seitentitel")}</span>
          <input value={plan.title} required maxLength={100} onChange={event => edit({ title: event.target.value })} />
        </label>
        <label className={styles.entry}>
          <span>{t("Seitenadresse")}</span>
          <input
            value={plan.slug}
            required
            maxLength={150}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            onChange={event => edit({ slug: event.target.value.replace(/^\//, "") })}
          />
        </label>
        <label className={styles.entry}>
          <span>{t("Beschreibung für Suchmaschinen")}</span>
          <textarea
            rows={2}
            value={plan.description}
            maxLength={320}
            onChange={event => edit({ description: event.target.value })}
          />
        </label>
        {problem && (
          <p className={styles.note} role="alert">
            {problem}
          </p>
        )}
        <div className={styles.actions}>
          <button type="submit" className={styles.main}>
            {t("Als Entwurf anlegen")}
          </button>
        </div>
      </form>
    );
  }
  if (proposal.kind === "rewrite")
    return (
      <div className={styles.answer}>
        <p className={styles.newText}>{proposal.text}</p>
        {problem && (
          <p className={styles.note} role="alert">
            {problem}
          </p>
        )}
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.main}
            onClick={() => {
              if (turn.target?.apply(proposal.text)) onLeave(() => {});
              else setProblem(t("Der Text wurde inzwischen geändert. Fragen Sie bitte noch einmal."));
            }}
          >
            {t("Übernehmen")}
          </button>
          <button type="button" className={styles.quiet} onClick={() => void copyText(proposal.text)}>
            {copied ? t("Kopiert") : t("Kopieren")}
          </button>
        </div>
      </div>
    );
  if (proposal.kind === "ideas")
    return (
      <div className={styles.answer}>
        <p>{proposal.summary}</p>
        <ul>
          {proposal.ideas.map(idea => (
            <li key={idea}>{idea}</li>
          ))}
        </ul>
        {problem && (
          <p className={styles.note} role="alert">
            {problem}
          </p>
        )}
        <div className={styles.actions}>
          <button type="button" className={styles.main} onClick={() => void copyText(proposal.ideas.join("\n\n"))}>
            {copied ? t("Kopiert") : t("Ideen kopieren")}
          </button>
        </div>
      </div>
    );
  if (proposal.kind === "social") {
    const { social } = proposal;
    return (
      <div className={styles.answer}>
        <p>{proposal.summary}</p>
        <p className={styles.newText}>{social.caption}</p>
        {problem && (
          <p className={styles.note} role="alert">
            {problem}
          </p>
        )}
        <div className={styles.actions}>
          {access.createPost && (
            <button type="button" className={styles.main} onClick={() => onLeave(() => access.createPost!(social))}>
              {t("Ins Social-Studio übernehmen")}
            </button>
          )}
          <button
            type="button"
            className={access.createPost ? styles.quiet : styles.main}
            onClick={() => void copyText(social.caption)}
          >
            {copied ? t("Kopiert") : t("Text kopieren")}
          </button>
        </div>
      </div>
    );
  }
  return <AnswerText text={proposal.answer} />;
}

/* ---------- Right: what the answer rests on, or what it has prepared ----------------------------------------------- */

/** What belongs to this question. "Website" stands in many of them; the pages only count when somebody means pages. */
function sourcesOf({ question, reply }: TalkTurn) {
  const found = (reply?.sources ?? []).filter(source => source.total > 0);
  const others = found.filter(source => source.area.id !== "pages");
  return others.length && !/(?:^|[^\p{L}])(?:unter|start)?(?:seiten?|pages?)(?![\p{L}])/iu.test(question)
    ? others
    : found;
}

const hasSide = (turn: TalkTurn) =>
  Boolean(
    turn.outcome ||
    turn.reply?.approval ||
    sourcesOf(turn).length ||
    (turn.proposal && ["page", "social", "rewrite"].includes(turn.proposal.kind)),
  );
/** Records the workspace opens at their own place, by the name of their command. */
const places: Record<string, string> = { pages: "page:", posts: "post:", inquiries: "inquiry:" };
/** Areas with a single record: it is read right here. */
const single = new Set(["analytics", "settings", "agents"]);

type SideProps = {
  turn: TalkTurn;
  access: AssistantAccess;
  catalog?: WorkspaceCatalog;
  commands: readonly WorkspaceCommand[];
  content: WebsiteContent;
  copy: EvidenceCopy;
  Picture?: typeof CommandPreview;
  onChange: (part: Partial<TalkTurn>) => void;
  onRun: (command: WorkspaceCommand) => void;
  onLeave: (then: () => void) => void;
};
function Side({ turn, access, catalog, commands, content, copy, Picture, onChange, onRun, onLeave }: SideProps) {
  const { t } = copy;
  const [record, setRecord] = useState<{ facts: WorkspaceFacts; row: WorkspaceRow }>();
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");
  const { reply, proposal, outcome } = turn;
  const approval = outcome ? undefined : reply?.approval;

  async function run<T>(what: string, body: WorkspaceRequest, then: (result: T) => void) {
    if (busy) return;
    setBusy(what);
    setProblem("");
    try {
      then(await send<T>(body));
    } catch (error) {
      setProblem(sentence(error));
    } finally {
      setBusy("");
    }
  }
  const setApproval = (approval?: WorkspaceApproval) => reply && onChange({ reply: { ...reply, approval } });

  if (outcome)
    return (
      <div className={styles.paper}>
        <Check size={26} strokeWidth={1.8} aria-hidden="true" />
        <h3 className={styles.title}>{t(outcome.message)}</h3>
        {outcome.href && (
          <button type="button" className={shared.take} onClick={() => onLeave(() => access.open(outcome.href!))}>
            {t("Ansehen")}
          </button>
        )}
      </div>
    );
  if (approval)
    return (
      <Approval
        approval={approval}
        copy={copy}
        busy={busy === "execute"}
        problem={problem}
        onDiscard={() => setApproval()}
        onConfirm={() =>
          void run<WorkspaceResult>("execute", { kind: "execute", approvalId: approval.id }, result => {
            onChange({ outcome: result });
            access.onChanged();
          })
        }
      />
    );
  if (proposal?.kind === "page") return <PlannedPage plan={proposal.page} content={content} Picture={Picture} />;
  if (proposal?.kind === "social")
    return (
      <div className={styles.paper}>
        <h3 className={`${styles.title} ${styles.poster}`}>{proposal.social.headline}</h3>
        <p>{proposal.social.body}</p>
      </div>
    );
  if (proposal?.kind === "rewrite")
    return (
      <div className={styles.paper}>
        <p>{t("Bisher")}</p>
        <p className={styles.oldText}>{turn.target?.text}</p>
      </div>
    );
  if (record)
    return (
      <Record
        {...record}
        copy={copy}
        catalog={catalog}
        busy={busy}
        problem={problem}
        onBack={() => {
          setRecord(undefined);
          setProblem("");
        }}
        onOpen={() => onLeave(() => access.open(record.row.href ?? record.facts.area.href))}
        onPrepare={(action, input) =>
          void run<WorkspaceApproval>("prepare", { kind: "prepare", action, input }, setApproval)
        }
      />
    );
  return (
    <div className={styles.evidence}>
      {sourcesOf(turn).map((facts, index) => (
        <section key={facts.area.id + index}>
          <button type="button" className={styles.area} onClick={() => onLeave(() => access.open(facts.area.href))}>
            <strong>{areaName(facts.area, copy)}</strong>
            {!single.has(facts.area.id) && (
              <span>{facts.limited ? t("mind. {count}", { count: facts.total }) : facts.total}</span>
            )}
            <ArrowUpRight size={16} strokeWidth={1.8} aria-hidden="true" />
          </button>
          {single.has(facts.area.id) ? (
            <Lines lines={evidenceLines(facts.rows[0]?.fields ?? [], copy)} />
          ) : (
            facts.rows.map(row => {
              const command = commands.find(({ id }) => id === places[facts.area.id] + row.id);
              const line = leadLine(facts.area.id, row, copy);
              const state = row.status && t(statusLabels[row.status] ?? row.status);
              return (
                <button
                  key={row.id}
                  type="button"
                  className={styles.fact}
                  disabled={Boolean(busy)}
                  onClick={() =>
                    command
                      ? onRun(command)
                      : void run<WorkspaceFacts>(
                          row.id,
                          { kind: "read", query: { area: facts.area.id, id: row.id, limit: 1 } },
                          detail => setRecord({ facts, row: detail.rows[0] ?? row }),
                        )
                  }
                >
                  <strong>{row.label}</strong>
                  {state && <span>{state}</span>}
                  {line && <small>{line}</small>}
                </button>
              );
            })
          )}
          {!single.has(facts.area.id) && facts.total > facts.rows.length && (
            <p>{t("Die ersten {count} von {total}", { count: facts.rows.length, total: facts.total })}</p>
          )}
        </section>
      ))}
      {problem && (
        <p className={styles.alarm} role="alert">
          {t(problem)}
        </p>
      )}
    </div>
  );
}

function Lines({ lines }: { lines: EvidenceLine[] }) {
  return (
    <dl className={styles.lines}>
      {lines.map((line, index) => (
        <div key={index} data-figure={line.figure || undefined}>
          <dt>{line.label}</dt>
          <dd>{line.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** What is about to change, word for word, and the one button that does it. */
function Approval({
  approval,
  copy,
  busy,
  problem,
  onConfirm,
  onDiscard,
}: {
  approval: WorkspaceApproval;
  copy: EvidenceCopy;
  busy: boolean;
  problem: string;
  onConfirm: () => void;
  onDiscard: () => void;
}) {
  const { t } = copy;
  return (
    <section className={styles.paper} aria-label={t("Aktion prüfen")}>
      <div className={styles.sheet} tabIndex={0} role="group" aria-label={t(approval.title)}>
        <h3 className={styles.title}>{t(approval.title)}</h3>
        <p>{t(approval.effect)}</p>
        <Lines lines={approvalLines(approval.fields, copy)} />
      </div>
      {problem && (
        <p className={styles.alarm} role="alert">
          {t(problem)}
        </p>
      )}
      <div className={styles.confirm}>
        <button type="button" className={shared.take} disabled={busy} onClick={onConfirm}>
          {busy ? <Ring size={18} label={t("Aktion wird ausgeführt …")} /> : t("Ausführen")}
        </button>
        <button type="button" className={shared.quiet} disabled={busy} onClick={onDiscard}>
          {t("Verwerfen")}
        </button>
      </div>
    </section>
  );
}

/** One record in full, with the actions that can be prepared for it. */
function Record({
  facts,
  row,
  copy,
  catalog,
  busy,
  problem,
  onBack,
  onOpen,
  onPrepare,
}: {
  facts: WorkspaceFacts;
  row: WorkspaceRow;
  copy: EvidenceCopy;
  catalog?: WorkspaceCatalog;
  busy: string;
  problem: string;
  onBack: () => void;
  onOpen: () => void;
  onPrepare: (action: string, input: Record<string, unknown>) => void;
}) {
  const { t } = copy;
  const id = useId();
  const actions = actionsFor(facts.area.id, row, catalog?.actions ?? []);
  const [chosen, setChosen] = useState<string>();
  const [wrong, setWrong] = useState("");
  const action = actions.find(entry => entry.id === chosen);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!action) return;
    const input = actionInput(row.id, new FormData(event.currentTarget) as unknown as Iterable<[string, unknown]>);
    if (typeof input === "string") setWrong(input);
    else onPrepare(action.id, input);
  }
  const alarm = wrong || problem;
  let body: ReactNode;
  if (action)
    body = (
      <form className={styles.recordForm} onSubmit={submit} onChange={() => setWrong("")}>
        <p>{t(action.effect)}</p>
        {action.fields.map(field => (
          <label key={field.key} className={styles.entry}>
            <span>{t(field.label)}</span>
            {field.values ? (
              <select name={field.key}>
                <option value="">{t("Unverändert")}</option>
                {field.values.map(value => (
                  <option key={value} value={value}>
                    {t(statusLabels[value] ?? value)}
                  </option>
                ))}
              </select>
            ) : field.type === "textarea" ? (
              <textarea name={field.key} rows={3} maxLength={10000} required={field.required} />
            ) : (
              <input
                name={field.key}
                type={field.type === "date" ? "date" : "text"}
                inputMode={field.type === "amount" ? "decimal" : undefined}
                maxLength={500}
                required={field.required}
              />
            )}
          </label>
        ))}
        <button type="submit" className={shared.take} disabled={Boolean(busy)}>
          {t("Weiter zur Prüfung")}
        </button>
      </form>
    );
  else
    body = (
      <>
        <Lines lines={evidenceLines(row.fields, copy)} />
        <div className={styles.recordActions}>
          {actions.map(entry => (
            <button
              key={entry.id}
              type="button"
              disabled={Boolean(busy)}
              onClick={() => (entry.fields.length ? setChosen(entry.id) : onPrepare(entry.id, { id: row.id }))}
            >
              {t(entry.label)}
            </button>
          ))}
          <button type="button" onClick={onOpen}>
            {t("In „{p1}“ öffnen", { p1: areaName(facts.area, copy) })}
          </button>
        </div>
      </>
    );
  return (
    <section className={styles.evidence} aria-labelledby={id}>
      <button type="button" className={styles.up} onClick={() => (action ? setChosen(undefined) : onBack())}>
        <ArrowLeft size={18} strokeWidth={1.8} aria-hidden="true" />
        {action ? row.label : areaName(facts.area, copy)}
      </button>
      <h3 id={id} className={styles.title}>
        {action ? t(action.label) : row.label}
      </h3>
      {body}
      {alarm && (
        <p className={styles.alarm} role="alert">
          {t(alarm)}
        </p>
      )}
    </section>
  );
}

/** The planned page as it would look, in the design of this website. */
function PlannedPage({
  plan,
  content,
  Picture,
}: {
  plan: AssistantPagePlan;
  content: WebsiteContent;
  Picture?: typeof CommandPreview;
}) {
  const { t } = useAdminLanguage();
  const [now] = useState(content);
  const built = useMemo<{ page?: PageContent; problem?: string }>(() => {
    try {
      return { page: applyAssistantPagePlan(now, plan, "preview", "preview").page };
    } catch (error) {
      return { problem: sentence(error) };
    }
  }, [now, plan]);
  if (built.problem)
    return (
      <div className={styles.paper}>
        <p className={styles.alarm} role="alert">
          {t(built.problem)}
        </p>
      </div>
    );
  return Picture && built.page ? (
    <div aria-hidden="true">
      <Picture content={now} page={built.page} />
    </div>
  ) : null;
}
