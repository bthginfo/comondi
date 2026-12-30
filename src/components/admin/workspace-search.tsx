"use client";

import { Search } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAdminLanguage } from "./admin-language";
import { useCommandKey } from "./admin-kit";
import { CommandPanel, type CommandPanelProps } from "./command/command-panel";
import type { WorkspaceCommand } from "./command/commands";
import { ASSISTANT_EVENT } from "./command/open-assistant";
import type { TalkStart, TalkTurn } from "./command/talk-model";

/** The line at the lower edge of every view, also before the workspace has its data. */
export function CommandLine({ onOpen, inert }: { onOpen?: () => void; inert?: boolean }) {
  const { t, language } = useAdminLanguage();
  const commandKey = useCommandKey(language);
  return (
    <button
      type="button"
      className="cms-command-line"
      data-help="workspace-search-button"
      aria-haspopup="dialog"
      inert={inert}
      onClick={onOpen}
    >
      <Search size={18} strokeWidth={1.8} aria-hidden="true" />
      <span>{t("Was möchten Sie ändern?")}</span>
      <kbd className="cms-kbd">{commandKey} K</kbd>
    </button>
  );
}

/**
 * The command line and the panel behind it. The commands are put together when the panel opens and looked up again
 * when one is chosen, so it always runs with the current state of the workspace. The conversation with the assistant
 * lives here: closing the panel does not end it.
 */
export function WorkspaceSearch({
  commands,
  inert = false,
  ...panel
}: Pick<CommandPanelProps, "content" | "state" | "target" | "assistant"> & {
  commands: () => WorkspaceCommand[];
  inert?: boolean;
}) {
  const [open, setOpen] = useState<{ commands: WorkspaceCommand[]; start?: TalkStart } | null>(null);
  const [turns, setTurns] = useState<readonly TalkTurn[]>([]);
  const latest = useRef({ commands, inert });
  useEffect(() => {
    latest.current = { commands, inert };
  });
  const show = useCallback((start?: TalkStart) => {
    if (!latest.current.inert) setOpen({ commands: latest.current.commands(), start });
  }, []);
  const close = useCallback(() => setOpen(null), []);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.shiftKey || !(event.metaKey || event.ctrlKey)) return;
      if (event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      if (latest.current.inert) return;
      setOpen(current => (current ? null : { commands: latest.current.commands() }));
    };
    const search = () => show();
    const assistant = (event: Event) => show((event as CustomEvent<TalkStart>).detail ?? {});
    window.addEventListener("keydown", key);
    window.addEventListener("cms:open-search", search);
    window.addEventListener(ASSISTANT_EVENT, assistant);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("cms:open-search", search);
      window.removeEventListener(ASSISTANT_EVENT, assistant);
    };
  }, [show]);
  return (
    <>
      <CommandLine inert={inert} onOpen={() => show()} />
      {open && (
        <CommandPanel
          {...panel}
          commands={open.commands}
          start={open.start}
          turns={turns}
          onTurns={setTurns}
          onRun={chosen => (latest.current.commands().find(command => command.id === chosen.id) ?? chosen).run()}
          onClose={close}
        />
      )}
    </>
  );
}
