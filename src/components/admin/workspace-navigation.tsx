"use client";

import { ChevronDown, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import styles from "./workspace-navigation.module.css";
import { preloadWorkspaceArea } from "./workspace-areas";

export type NavigationItem<View extends string> = { id: View; label: string; icon: LucideIcon };

/**
 * The order of the navigation: what the website shows, what comes in from people, the tools of the enabled modules.
 * The groups are set apart by space; their names are for screen readers. Settings and Help stand at the foot of the
 * rail (workspace-frame.tsx), design and page layouts inside "Website" (src/lib/workspace-views.ts).
 */
const groups = [
  { name: ["Inhalte", "Content"], ids: ["dashboard", "pages", "blog", "media", "restaurant-menu"] },
  {
    name: ["Menschen", "People"],
    ids: ["inquiries", "appointments", "reservations", "commerce", "newsletter", "analytics"],
  },
  {
    name: ["Werkzeuge", "Tools"],
    ids: ["flyers", "presentations", "social", "planner", "documents", "club", "coach"],
  },
] as const;
/** More tools than this fold up behind "Mehr"; the one that is open always shows. */
const TOOLS_AT_ONCE = 5;
/** The list fades out over 28 px at its lower edge (workspace-navigation.module.css); the current entry stays above. */
const FADE = 36;

export function WorkspaceNavigation<View extends string>({
  items,
  view,
  onNavigate,
  language = "de",
  newInquiries = 0,
}: {
  items: readonly NavigationItem<View>[];
  view: View;
  onNavigate: (id: View) => void;
  language?: string;
  newInquiries?: number;
}) {
  const locale = language === "en" ? 1 : 0;
  const navigation = useRef<HTMLElement>(null);
  const [allTools, setAllTools] = useState(false);
  // Keep the current area visible in a long, scrollable navigation, clear of the edge where the list fades out. The
  // entries arrive in two steps: the frame shows them before the draft is there.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const list = navigation.current,
        current = list?.querySelector<HTMLElement>('[aria-current="page"]');
      if (!list || !current || list.scrollHeight <= list.clientHeight) return;
      const outer = list.getBoundingClientRect(),
        inner = current.getBoundingClientRect();
      if (inner.bottom > outer.bottom - FADE) list.scrollTop += inner.bottom - outer.bottom + FADE;
      else if (inner.top < outer.top) list.scrollTop -= outer.top - inner.top + 12;
    });
    return () => cancelAnimationFrame(frame);
  }, [view, items.length]);
  function button(item: NavigationItem<View>) {
    const waiting = item.id === "inquiries" ? newInquiries : 0;
    return (
      <button
        key={item.id}
        type="button"
        className={styles.link}
        data-admin-view={item.id}
        aria-current={view === item.id ? "page" : undefined}
        onClick={() => onNavigate(item.id)}
        // The pointer or the keyboard focus on an entry fetches that area's code, so the click finds it there.
        onPointerEnter={() => preloadWorkspaceArea(item.id)}
        onFocus={() => preloadWorkspaceArea(item.id)}
      >
        <item.icon size={17} strokeWidth={1.7} aria-hidden="true" />
        <span>{item.label}</span>
        {waiting > 0 && (
          <span className="cms-nav-badge">
            {waiting > 99 ? "99+" : waiting}
            <span className={styles.unseen}>{locale ? " new" : " neu"}</span>
          </span>
        )}
      </button>
    );
  }
  return (
    <nav ref={navigation} className={styles.navigation} aria-label={locale ? "Workspace" : "Arbeitsbereich"}>
      {groups.map((group, index) => {
        const entries = (group.ids as readonly string[]).flatMap(id => items.filter(item => item.id === id));
        if (!entries.length) return null;
        const folds = index === 2 && entries.length > TOOLS_AT_ONCE + 1;
        const shown =
          folds && !allTools
            ? entries.filter((item, position) => position < TOOLS_AT_ONCE || item.id === view)
            : entries;
        return (
          <div key={group.ids[0]} className={styles.group} role="group" aria-label={group.name[locale]}>
            {shown.map(button)}
            {folds && (
              <button
                type="button"
                className={styles.link}
                aria-expanded={allTools}
                data-navigation-more=""
                onClick={() => setAllTools(!allTools)}
              >
                <ChevronDown size={17} strokeWidth={1.7} aria-hidden="true" />
                <span>{allTools ? (locale ? "Fewer" : "Weniger") : locale ? "More" : "Mehr"}</span>
              </button>
            )}
          </div>
        );
      })}
    </nav>
  );
}
