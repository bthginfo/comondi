import type { AdminRole } from "../auth-session";

export const workspaceRoles = ["owner", "editor", "shop"] as const;
// Help is open to the editorial team too: the visual guides there follow the same areas (src/lib/help-guides.ts).
const editorViews = new Set([
  "pages",
  "editor",
  "design",
  "blog",
  "templates",
  "media",
  "restaurant-menu",
  "help",
  "presentations",
]);

export function workspaceHome(role: AdminRole) {
  // Editors start with the page overview, the entry to "Seiten bearbeiten".
  return role === "editor" ? "pages" : role === "shop" ? "commerce" : "dashboard";
}

export function canOpenWorkspace(role: AdminRole, view: string) {
  return role === "owner" || view === "account" || (role === "editor" ? editorViews.has(view) : view === "commerce");
}

export function canUseAdminAction(role: AdminRole, action: string, method: string) {
  if (role === "owner") return true;
  if ((action === "second-factor" && method === "GET") || (action.startsWith("second-factor/") && method === "POST"))
    return true;
  if (
    (["bootstrap", "revision"].includes(action) && method === "GET") ||
    (["logout", "password"].includes(action) && method === "POST")
  )
    return true;
  return (
    role === "editor" &&
    ((action === "content" && method === "PUT") || (action === "media" && ["GET", "POST", "PATCH"].includes(method)))
  );
}
