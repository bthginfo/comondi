"use client";

import type { AdminRole } from "@/lib/auth-session";
import { workspaceHome } from "@/lib/team/permissions";
import { useAdminLanguage } from "../admin-language";
import { useSiteContent } from "../area/site-context";
import { WorkspaceNavigation, type NavigationItem } from "../workspace-navigation";
import styles from "./people.module.css";

/** The areas somebody with this role finds in the CMS, from the same rule as the navigation of the frame. */
export type AreasFor = (role: AdminRole) => readonly NavigationItem<string>[];

const nothing = () => {};

/**
 * The rail of the CMS as another person sees it: the real navigation with the areas of that role, drawn and not usable.
 * What it shows is read out as one sentence.
 */
export function RoleView({
  role,
  areasFor,
  closed,
  small,
}: {
  role: AdminRole;
  areasFor: AreasFor;
  /** The person cannot sign in at the moment. */
  closed?: boolean;
  small?: boolean;
}) {
  const { t, language } = useAdminLanguage();
  const site = useSiteContent()?.content.config.name ?? "";
  const areas = areasFor(role);
  const entry = (id: string) => areas.find(item => item.id === id);
  // Like the frame: settings or the own access, and the help, stand at the foot.
  const foot = [entry("settings") ?? entry("account"), entry("help")].filter(item => item !== undefined);
  return (
    <div className={styles.view} data-small={small || undefined} data-closed={closed || undefined}>
      <p className="cms-visually-hidden">
        {t("Sichtbare Bereiche: {areas}.", { areas: areas.map(item => item.label).join(", ") })}
      </p>
      <div className={styles.window} aria-hidden="true" inert>
        <div className={styles.rail}>
          <div className={styles.brand}>
            <span>{site.trim().slice(0, 1).toLocaleUpperCase("de") || "W"}</span>
            <strong>{site}</strong>
          </div>
          <WorkspaceNavigation
            items={areas}
            view={workspaceHome(role) as string}
            onNavigate={nothing}
            language={language}
          />
          <div className={styles.railFoot}>
            {foot.map(item => (
              <span key={item.id}>
                <item.icon size={17} strokeWidth={1.7} />
                {item.label}
              </span>
            ))}
          </div>
        </div>
        <div className={styles.slice} />
      </div>
    </div>
  );
}
