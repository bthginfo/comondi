"use client";

// "Heute", the first view of the workspace (start/start-view.tsx). The Help page is a file of its own (help-panel.tsx):
// the start view does not carry the guides and the section library along.
export { StartView as Dashboard, type StartViewProps } from "./start/start-view";
