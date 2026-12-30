import type { AssistantContext, AssistantPagePlan, AssistantProposal, SocialSuggestion } from "@/lib/assistant/model";
import type { applyAssistantPagePlan } from "@/lib/assistant/pages";
import type { WorkspaceReply, WorkspaceResult } from "@/lib/assistant/workspace";

/** What somebody wants from the assistant: an answer, or a proposal that can be taken over. */
export type TalkTask = "ask" | "page" | "social" | "ideas" | "rewrite";
/** The text that is selected somewhere; `apply` answers false when it was changed meanwhile. */
export type TalkTarget = { id: string; label: string; text: string; apply: (text: string) => boolean };
export type TalkStart = { question?: string; target?: TalkTarget };

export type TalkQuestion = {
  id: string;
  task: TalkTask;
  question: string;
  /** An area somebody looks into, instead of a question. */
  area?: string;
  target?: TalkTarget;
  /** The state of the draft at this moment; a page plan only fits to that one. */
  draft?: string;
};
/** One question and what came of it. Without `reply`, `proposal` and `problem` the answer is on its way. */
export type TalkTurn = TalkQuestion & {
  reply?: WorkspaceReply;
  proposal?: AssistantProposal;
  problem?: string;
  /** After a prepared action was carried out or a proposal taken over. */
  outcome?: WorkspaceResult;
};
export const isWaiting = (turn: TalkTurn) => !turn.reply && !turn.proposal && !turn.problem;

/** What the workspace frame gives the assistant (admin-app.tsx). Everything it changes goes through here. */
export type AssistantAccess = {
  /** The line of its row in the command panel. */
  about: string;
  /** It is switched on in the settings. Otherwise it only looks up what is stored. */
  enabled: boolean;
  /** Opens the setting that switches it on. */
  openSetup: () => void;
  /** The assistant reads the stored draft; changes that are not stored are unknown to it. */
  unsaved: boolean;
  context: Omit<AssistantContext, "availableSections">;
  /** An address of the workspace from an answer. */
  open: (href: string) => void;
  /** Takes a page plan into the draft and opens the page; a sentence when that is not possible. */
  createPage: (
    plan: AssistantPagePlan,
    draft: string | undefined,
    apply: typeof applyAssistantPagePlan,
  ) => string | void;
  createPost?: (post: SocialSuggestion) => void;
  /** A confirmed action has changed something on the server. */
  onChanged: () => void;
};
