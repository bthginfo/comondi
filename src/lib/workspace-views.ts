import type { AdminView } from "@/components/admin/admin-app";

/**
 * Every area of the workspace has an address, so the back button walks through the areas, a reload stays where it was
 * and a link can point anywhere. The areas with a page of their own under src/app/admin keep that address.
 */
const ownAddress: Partial<Record<AdminView, string>> = {
  dashboard: "/admin",
  analytics: "/admin/analytics",
  newsletter: "/admin/newsletter",
  security: "/admin/sicherheit",
  appointments: "/admin/termine",
  documents: "/admin/vorlagen",
  agents: "/admin/agents",
  flyers: "/admin/flyers",
  presentations: "/admin/presentations",
  social: "/admin/social",
  planner: "/admin/social/planner",
};
/** Areas behind /admin?view=…; src/app/admin/page.tsx accepts exactly these. */
export const queryViews = [
  "pages",
  "editor",
  "design",
  "help",
  "restaurant-menu",
  "reservations",
  "templates",
  "blog",
  "media",
  "inquiries",
  "settings",
  "documents",
  "commerce",
  "team",
  "account",
] as const satisfies readonly AdminView[];

/** Every area there is, whether it has an address of its own or not. */
export const workspaceViews: readonly AdminView[] = [
  ...new Set([...(Object.keys(ownAddress) as AdminView[]), ...queryViews, "club" as const, "coach" as const]),
];

/** `page` and `section` open the editor exactly there; an area of the settings travels in `tab`. */
export function viewAddress(view: AdminView, at: { page?: string; section?: string; tab?: string } = {}): string {
  if (view !== "editor" && ownAddress[view]) return ownAddress[view];
  const query = new URLSearchParams({ view });
  if (view === "editor" && at.page) {
    query.set("page", at.page);
    if (at.section) query.set("section", at.section);
  }
  if (view === "settings" && at.tab && at.tab !== "general") query.set("tab", at.tab);
  return "/admin?" + query;
}

export type ViewLocation = { view: AdminView; page?: string; section?: string; tab?: string };

/** The area an address belongs to; undefined for addresses outside the workspace frame. */
export function viewFromAddress(pathname: string, search: string, home: AdminView): ViewLocation | undefined {
  if (pathname === "/admin") {
    const query = new URLSearchParams(search);
    const view = query.get("view");
    if (!view) return { view: home };
    if (!(queryViews as readonly string[]).includes(view)) return;
    return {
      view: view as AdminView,
      page: query.get("page") || undefined,
      section: query.get("section") || undefined,
      tab: query.get("tab") || undefined,
    };
  }
  // The longest match first: /admin/social/planner is not /admin/social, /admin/presentations/<id> is a presentation.
  const match = (Object.entries(ownAddress) as [AdminView, string][])
    .filter(([view, address]) => view !== "dashboard" && (pathname === address || pathname.startsWith(address + "/")))
    .sort((a, b) => b[1].length - a[1].length)[0];
  return match && { view: match[0] };
}

/** Areas that belong together share one entry in the navigation and stand side by side above their content. */
export const viewFamilies = {
  website: ["pages", "design", "templates"],
  settings: ["settings", "account", "team", "agents", "security"],
} as const satisfies Record<string, readonly AdminView[]>;

export function viewFamily(view: AdminView): readonly AdminView[] | undefined {
  if (view === "editor") return viewFamilies.website;
  return Object.values(viewFamilies).find(family => (family as readonly AdminView[]).includes(view));
}
/** The entry of the navigation that is marked while `view` is open. */
export const navigationEntry = (view: AdminView): AdminView => viewFamily(view)?.[0] ?? view;
