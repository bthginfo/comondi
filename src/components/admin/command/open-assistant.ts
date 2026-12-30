import type { TalkStart } from "./talk-model";

/** The command line listens to this (workspace-search.tsx). */
export const ASSISTANT_EVENT = "cms:open-assistant";

/**
 * Opens the command panel as a conversation with the assistant, from any area of the workspace. With `target`
 * somebody wants a text rewritten: `openAssistant({ target: { id, label, text, apply } })`.
 */
export function openAssistant(start: TalkStart = {}) {
  window.dispatchEvent(new CustomEvent<TalkStart>(ASSISTANT_EVENT, { detail: start }));
}
