"use client";

import {
  ArrowUp,
  ArrowUpRight,
  Check,
  ChevronsUpDown,
  CircleUserRound,
  Compass,
  Languages,
  LayoutGrid,
  LogOut,
  Monitor,
  Moon,
  Search,
  Sun,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, type ComponentPropsWithoutRef, type ReactNode, type RefObject } from "react";
import type { AdminLanguage } from "@/lib/admin-i18n/locale";
import { useAdminLanguage } from "./admin-language";
import { Kbd, Menu, MenuItem, MenuLabel, MenuLine, Ring, useCommandKey } from "./admin-kit";
import { writeCmsScheme, type CmsScheme } from "./cms-scheme";
import { preloadWorkspaceArea } from "./workspace-areas";
import styles from "./workspace-frame.module.css";

/**
 * The frame around every view: the dark brand colour of the website with the navigation, and one sheet on it that
 * holds the view (src/styles/cms-glass.css, section 4). There is no header bar; whatever a view needs stands in it.
 *
 *   wide      rail with names            narrow (≤ 1180 px)  rail with the name below each symbol
 *   phone     bar, sheet and dock        focus (editor)      everything folded away, the rail opens as a drawer
 */

/**
 * The surfaces of the browser continue the frame: the status bar of a phone (`theme-color`), the strip that shows
 * while the page bounces and the ground beside the scrollbar.
 */
export function useFrameColour(...changes: unknown[]) {
  useEffect(() => {
    const page = document.documentElement;
    const paint = () => {
      const app = document.querySelector(".cms-app--glass");
      const ground = app && getComputedStyle(app).getPropertyValue("--cms-ground").trim();
      if (!ground) return;
      page.style.setProperty("--cms-page-ground", ground);
      for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) meta.content = ground;
    };
    paint();
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    query.addEventListener("change", paint);
    return () => {
      query.removeEventListener("change", paint);
      page.style.removeProperty("--cms-page-ground");
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the caller names what can change the colour
  }, changes);
}

/* ---------- State and publishing, one control ------------------------------------------------------------------- */

export type PublishStatus =
  /** The website shows everything that is saved. */
  | { kind: "online" }
  /** `count` changes are not online yet; `unsaved` of them are only in this window. */
  | { kind: "waiting"; count: number; unsaved: number; saved?: boolean }
  | { kind: "saving"; count: number }
  /** Until the server has answered. */
  | { kind: "publishing" }
  | { kind: "published" };

/**
 * Where the website stands and the way online in one place that never moves: "Online", then "Veröffentlichen 3", a
 * ring until the server has answered, "Jetzt online." and back. Never a grey button: with nothing to do it is a
 * sentence. Without the right to publish it only tells the state.
 */
export function PublishControl({
  status,
  onPublish,
  onSave,
  quiet = false,
  className = "",
}: {
  /** `opening`: the workspace does not know yet, the place stays empty. */
  status: PublishStatus | { kind: "opening" };
  onPublish?: () => void;
  onSave?: () => void;
  /** Beside a view that shows the coloured button itself. */
  quiet?: boolean;
  className?: string;
}) {
  const { t } = useAdminLanguage();
  const count = status.kind === "waiting" || status.kind === "saving" ? status.count : 0;
  const unsaved = status.kind === "waiting" ? status.unsaved : 0;
  const waiting = status.kind === "waiting" || status.kind === "saving";
  const action = waiting && onPublish && !quiet;
  return (
    <div className={`${styles.publish} ${className}`} data-kind={status.kind} data-help="publish-state">
      {unsaved > 0 && onSave && (
        <button type="button" className={styles.save} data-help="editor-save" onClick={onSave}>
          <span>{unsaved === 1 ? t("1 Änderung") : t("{p1} Änderungen", { p1: unsaved })}</span>
          <strong>{t("Sichern")}</strong>
          <b aria-hidden="true">{unsaved > 99 ? "99+" : unsaved}</b>
        </button>
      )}
      {status.kind === "saving" ? (
        <span className={styles.saving}>
          <Ring size={16} />
          <span>{t("Wird gesichert …")}</span>
        </span>
      ) : (
        status.kind === "waiting" &&
        status.saved &&
        !unsaved && (
          <span className={styles.saving} data-done="">
            <Check size={16} strokeWidth={2.4} aria-hidden="true" />
            <span>{t("Gesichert")}</span>
          </span>
        )
      )}
      {action ? (
        <button
          type="button"
          className={styles.publishButton}
          disabled={status.kind === "saving"}
          onClick={onPublish}
          // The number is missing where something waits that visitors do not notice at once.
          aria-label={
            count === 0
              ? t("Veröffentlichen")
              : count === 1
                ? t("Veröffentlichen, 1 Änderung")
                : t("Veröffentlichen, {p1} Änderungen", { p1: count })
          }
        >
          <ArrowUp size={18} strokeWidth={2.2} aria-hidden="true" />
          <span>{t("Veröffentlichen")}</span> {count > 0 && <b>{count > 99 ? "99+" : count}</b>}
        </button>
      ) : status.kind === "publishing" ? (
        <span className={styles.state} data-tone="busy" role="status">
          <Ring size={16} />
          <span>{t("Geht online …")}</span>
        </span>
      ) : status.kind === "published" ? (
        <span className={styles.state} data-tone="done" role="status">
          <Check size={16} strokeWidth={2.4} aria-hidden="true" />
          <span>{t("Jetzt online")}</span>
        </span>
      ) : status.kind === "opening" ? (
        <span className={styles.state} data-tone="opening" />
      ) : status.kind === "online" ? (
        <a
          className={styles.state}
          data-tone="online"
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          title={t("Website öffnen")}
        >
          <i aria-hidden="true" />
          <span>{t("Online")}</span>
          <ArrowUpRight size={15} strokeWidth={1.8} aria-hidden="true" />
        </a>
      ) : (
        <span className={styles.state} data-tone="waiting">
          <i aria-hidden="true" />
          <span>
            {count === 1 ? t("1 Änderung bereit") : count ? t("{p1} Änderungen bereit", { p1: count }) : t("Entwurf")}
          </span>
        </span>
      )}
    </div>
  );
}

/* ---------- The website and the person: one menu under the name -------------------------------------------------- */

export type BrandMenuProps = {
  name: string;
  address?: string;
  /** "Angemeldet als Inhaber" or the name of the account. */
  person: string;
  /** What this access may do, for screen readers and the foot of the menu. */
  access: string;
  scheme: CmsScheme;
  leaving?: boolean;
  onAccount?: () => void;
  onTour: () => void;
  onLogout: () => void;
};
const schemes: readonly { value: CmsScheme; label: string; icon: LucideIcon }[] = [
  { value: "auto", label: "Wie mein Gerät", icon: Monitor },
  { value: "light", label: "Hell", icon: Sun },
  { value: "dark", label: "Dunkel", icon: Moon },
];
const languages: readonly { value: AdminLanguage; label: string }[] = [
  { value: "de", label: "Deutsch" },
  { value: "en", label: "English" },
];

/** The website as a sign: its initial in its heading face on its accent. */
const BrandTile = ({ name }: { name: string }) => (
  <span className={styles.tile} aria-hidden="true">
    {name.trim().slice(0, 1).toLocaleUpperCase("de") || "W"}
  </span>
);

function BrandMenu({ name, address, person, access, scheme, leaving, onAccount, onTour, onLogout }: BrandMenuProps) {
  const { t, language, setLanguage, languageUnavailable, hasProvider } = useAdminLanguage();
  return (
    <Menu
      label={t("Website und Zugang")}
      className={styles.brand}
      help="workspace-menu"
      trigger={
        <>
          <BrandTile name={name} />
          <span className={styles.brandText}>
            <strong>{name}</strong>
            {address && <small>{address}</small>}
          </span>
          <ChevronsUpDown size={14} strokeWidth={1.8} aria-hidden="true" />
        </>
      }
    >
      <MenuItem icon={ArrowUpRight} href="/" external>
        {t("Website öffnen")}
      </MenuItem>
      {onAccount && (
        <MenuItem icon={CircleUserRound} onSelect={onAccount}>
          {t("Mein Zugang")}
        </MenuItem>
      )}
      <MenuItem icon={Compass} onSelect={onTour}>
        {t("Rundgang starten")}
      </MenuItem>
      <MenuLine />
      <MenuLabel>{t("Erscheinungsbild")}</MenuLabel>
      {schemes.map(option => (
        <MenuItem
          key={option.value}
          icon={option.icon}
          checked={scheme === option.value}
          keepOpen
          onSelect={() => writeCmsScheme(option.value)}
        >
          {t(option.label)}
        </MenuItem>
      ))}
      {hasProvider && (
        <>
          <MenuLabel>{language === "en" ? "Language" : "Sprache"}</MenuLabel>
          {languages.map(option => (
            <MenuItem
              key={option.value}
              icon={Languages}
              checked={language === option.value}
              keepOpen
              hint={
                option.value === "en" && languageUnavailable
                  ? "English could not be loaded. Check your connection and choose it again."
                  : undefined
              }
              onSelect={() => setLanguage(option.value)}
            >
              <span lang={option.value}>{option.label}</span>
            </MenuItem>
          ))}
        </>
      )}
      <MenuLine />
      <MenuItem icon={LogOut} disabled={leaving} onSelect={onLogout} hint={`${person} · ${access}`}>
        {leaving ? t("Wird abgemeldet …") : t("Abmelden")}
      </MenuItem>
    </Menu>
  );
}

/* ---------- Rail (and, behind "Mehr", the sheet of the phone) --------------------------------------------------- */

export type FootItem = { id: string; label: string; icon: LucideIcon; help?: string; open: () => void };

export function WorkspaceRail({
  ref,
  brand,
  drawer,
  open,
  inert,
  navigation,
  foot,
  current,
  publish,
  onSearch,
  onClose,
  dragHandlers,
}: {
  ref: RefObject<HTMLElement | null>;
  brand: BrandMenuProps;
  /** The rail is a layer above the view (focus views, phone) instead of a column. */
  drawer: boolean;
  open: boolean;
  inert: boolean;
  navigation: ReactNode;
  foot: readonly FootItem[];
  current: string;
  publish: ReactNode;
  /** Views without the command line at their lower edge get their way into it here. */
  onSearch?: () => void;
  onClose: () => void;
  dragHandlers: ComponentPropsWithoutRef<"div">;
}) {
  const { t, language } = useAdminLanguage();
  const commandKey = useCommandKey(language);
  return (
    <aside
      ref={ref}
      id="cms-admin-navigation"
      className={`cms-rail ${styles.rail}`}
      data-open={open || undefined}
      data-sheet=""
      inert={inert}
      aria-hidden={inert || undefined}
      role={open ? "dialog" : undefined}
      aria-modal={open || undefined}
      aria-label={t("Hauptnavigation")}
      tabIndex={-1}
    >
      <div className={styles.head} {...(drawer ? dragHandlers : {})}>
        <BrandMenu {...brand} />
        {drawer && (
          <button type="button" className={styles.close} aria-label={t("Menü schließen")} onClick={onClose}>
            <X size={18} strokeWidth={1.8} aria-hidden="true" />
          </button>
        )}
      </div>
      {navigation}
      <div className={styles.foot}>
        {onSearch && (
          <button
            type="button"
            className={`${styles.footLink} ${styles.searchLink}`}
            data-rail-search=""
            onClick={onSearch}
          >
            <Search size={17} strokeWidth={1.7} aria-hidden="true" />
            <span>{t("Suchen")}</span>
            <Kbd>{commandKey} K</Kbd>
          </button>
        )}
        {publish}
        {foot.map(item => (
          <button
            key={item.id}
            type="button"
            className={styles.footLink}
            data-admin-view={item.id}
            data-help={item.help}
            aria-current={current === item.id ? "page" : undefined}
            onClick={item.open}
            onPointerEnter={() => preloadWorkspaceArea(item.id)}
            onFocus={() => preloadWorkspaceArea(item.id)}
          >
            <item.icon size={17} strokeWidth={1.7} aria-hidden="true" />
            <span>{item.label}</span>
          </button>
        ))}
      </div>
    </aside>
  );
}

/* ---------- Phone: the bar at the top and the dock at the bottom -------------------------------------------------- */

/** The same two things in the same place on every view: the website, which opens all areas, and the way online. */
export function WorkspaceTopbar({
  name,
  open,
  onOpen,
  publish,
  inert,
}: {
  name: string;
  open: boolean;
  onOpen: (trigger: HTMLButtonElement) => void;
  publish: ReactNode;
  inert: boolean;
}) {
  const { t } = useAdminLanguage();
  return (
    <header
      className={`cms-topbar ${styles.topbar}`}
      // A long name takes the room of the words on the button beside it.
      data-name={name.trim().length > 12 ? "long" : undefined}
      inert={inert}
    >
      <button
        type="button"
        className={styles.brand}
        aria-label={t("{p1}: alle Bereiche", { p1: name })}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="cms-admin-navigation"
        onClick={event => onOpen(event.currentTarget)}
      >
        <BrandTile name={name} />
        <span className={styles.brandText}>
          <strong>{name}</strong>
        </span>
        <ChevronsUpDown size={14} strokeWidth={1.8} aria-hidden="true" />
      </button>
      {publish}
    </header>
  );
}

export type DockItem = {
  id: string;
  label: string;
  icon: LucideIcon;
  count?: number;
  current: boolean;
  open: () => void;
};

export function WorkspaceDock({
  items,
  moreOpen,
  onMore,
  onSearch,
  inert,
}: {
  items: readonly DockItem[];
  moreOpen: boolean;
  onMore: (trigger: HTMLButtonElement) => void;
  onSearch: () => void;
  inert: boolean;
}) {
  const { t } = useAdminLanguage();
  return (
    <div className={`cms-dock ${styles.dock}`} data-workspace-dock="" inert={inert}>
      <nav aria-label={t("Schnellzugriff")}>
        {items.map(item => (
          <button
            key={item.id}
            type="button"
            aria-current={item.current ? "page" : undefined}
            onClick={item.open}
            onPointerDown={() => preloadWorkspaceArea(item.id)}
          >
            <item.icon size={21} strokeWidth={1.7} aria-hidden="true" />
            <span>{item.label}</span>
            {Boolean(item.count) && <b aria-label={t("{p1} neu", { p1: item.count! })}>{item.count}</b>}
          </button>
        ))}
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          aria-controls="cms-admin-navigation"
          onClick={event => onMore(event.currentTarget)}
        >
          <LayoutGrid size={21} strokeWidth={1.7} aria-hidden="true" />
          <span>{t("Mehr")}</span>
        </button>
      </nav>
      <button
        type="button"
        className={styles.dockSearch}
        aria-label={t("Was möchten Sie ändern?")}
        data-help="workspace-search-button-phone"
        onClick={onSearch}
      >
        <Search size={22} strokeWidth={1.9} aria-hidden="true" />
      </button>
    </div>
  );
}

/* ---------- Views that belong together ---------------------------------------------------------------------------- */

/** The views behind one entry of the navigation, side by side above their content (src/lib/workspace-views.ts). */
export function AreaTabs<View extends string>({
  label,
  items,
  view,
  onNavigate,
  className = "",
}: {
  label: string;
  items: readonly { id: View; label: string }[];
  view: View;
  onNavigate: (view: View) => void;
  className?: string;
}) {
  if (items.length < 2) return null;
  return (
    <nav className={`${styles.tabs} ${className}`} aria-label={label}>
      {items.map(item => (
        <button
          key={item.id}
          type="button"
          aria-current={item.id === view ? "page" : undefined}
          onClick={() => onNavigate(item.id)}
          onPointerEnter={() => preloadWorkspaceArea(item.id)}
          onFocus={() => preloadWorkspaceArea(item.id)}
        >
          {item.label}
        </button>
      ))}
    </nav>
  );
}
