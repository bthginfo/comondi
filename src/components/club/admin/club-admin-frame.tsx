"use client";

import {
  ArrowLeft,
  CalendarRange,
  Ellipsis,
  MessageCircle,
  Newspaper,
  Palette,
  RefreshCw,
  Shirt,
  Spline,
  Timer,
  Trophy,
  UsersRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useId, useRef, useState, ViewTransition, type CSSProperties, type ReactNode } from "react";
import { writeCmsScheme } from "@/components/admin/cms-scheme";
import { useSheetGesture } from "@/components/admin/sheet-gesture";
import type { ClubWorkspace } from "@/lib/club/model";
import { clubManagementHref } from "@/lib/club/records";
import type { ClubScheme } from "@/lib/club/scheme";
import { useClubScheme } from "../club-scheme";
import {
  MemberBrand,
  MemberLanguageToggle,
  MemberPhotoScopeProvider,
  MemberTimeZoneProvider,
} from "../member/member-shared";
import { memberThemeStyle } from "../member/member-appearance";
import { MemberScreenProvider, paintBrowser, useScreenHeader, useStage } from "../member/member-screen";
import { roleLabels, viewLabels, type ClubView, type Language, type Text } from "./club-admin-data";
import { ClubAvatar, plainClick, Segments } from "./club-admin-ui";
import styles from "./club-admin.module.css";

/**
 * The frame of the club administration: the same rail, dock and sheet as in the member area. Inside the CMS it wears
 * the colours and the title face of the website, inside the member area the ones of the club.
 */
const icons: Record<ClubView, LucideIcon> = {
  overview: CalendarRange,
  people: UsersRound,
  teams: Shirt,
  trainings: Timer,
  fixtures: Trophy,
  news: Newspaper,
  messages: MessageCircle,
  tactics: Spline,
  appearance: Palette,
};

/** How often a place is needed decides its order in the rail: the week first, the look of the member area last. */
const railOrder: ClubView[] = [
  "overview",
  "fixtures",
  "trainings",
  "teams",
  "people",
  "messages",
  "news",
  "tactics",
  "appearance",
];

export type AdminLook = {
  /** Colours of the website inside the CMS; without them the colours the club chose for its member area. */
  style?: Record<string, string>;
  scheme?: ClubScheme;
  timeZone: string;
  logo?: string;
};

type NavigationProps = {
  view: ClubView;
  /** An entry of this view is open on its own page. */
  inside: boolean;
  views: readonly ClubView[];
  owner: boolean;
  wide: boolean;
  unread: number;
  busy: boolean;
  language: Language;
  t: Text;
  onNavigate: (view: ClubView) => void;
  onRefresh: () => void;
};

function Entry({
  target,
  view,
  inside,
  owner,
  unread,
  t,
  onNavigate,
}: Pick<NavigationProps, "view" | "inside" | "owner" | "t" | "onNavigate"> & { target: ClubView; unread?: number }) {
  const Icon = icons[target];
  return (
    <a
      href={clubManagementHref(owner) + (target === "overview" ? "" : "?view=" + target)}
      aria-current={view === target ? (inside ? "true" : "page") : undefined}
      onClick={event => {
        if (!plainClick(event)) return;
        event.preventDefault();
        onNavigate(target);
      }}
    >
      <span className="club-member-nav-icon">
        <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
        {Boolean(unread) && (
          <span className="club-member-count" aria-hidden="true">
            {unread! > 99 ? "99+" : unread}
          </span>
        )}
      </span>
      <span>{t(...viewLabels[target])}</span>
      {Boolean(unread) && (
        <span className="club-member-sr">
          {unread === 1
            ? t(", eine ungelesene Nachricht", ", one unread message")
            : t(`, ${unread} ungelesene Nachrichten`, `, ${unread} unread messages`)}
        </span>
      )}
    </a>
  );
}

function Leave({ owner, t, className }: Pick<NavigationProps, "owner" | "t"> & { className?: string }) {
  return (
    <a href={owner ? "/admin" : "/members"} className={className}>
      <span className="club-member-nav-icon">
        <ArrowLeft size={20} strokeWidth={1.75} aria-hidden="true" />
      </span>
      <span>{owner ? t("Zum CMS", "Back to the CMS") : t("Mitgliederbereich", "Member area")}</span>
    </a>
  );
}

/** Language, light or dark. Belongs to this browser, not to the club. */
function Preferences({ t }: Pick<NavigationProps, "t">) {
  const { scheme, setScheme } = useClubScheme();
  return (
    <>
      <MemberLanguageToggle />
      <Segments
        label={t("Darstellung", "Appearance")}
        value={scheme}
        options={[
          { value: "auto", label: t("Wie Gerät", "Device") },
          { value: "light", label: t("Hell", "Light") },
          { value: "dark", label: t("Dunkel", "Dark") },
        ]}
        onChange={setScheme ?? writeCmsScheme}
      />
    </>
  );
}

function Refresh({ busy, onRefresh, t }: Pick<NavigationProps, "busy" | "onRefresh" | "t">) {
  return (
    <button type="button" disabled={busy} onClick={onRefresh}>
      <span className="club-member-nav-icon">
        <RefreshCw className={busy ? styles.spin : undefined} size={20} strokeWidth={1.75} aria-hidden="true" />
      </span>
      <span>{t("Neu laden", "Refresh")}</span>
    </button>
  );
}

function Rail({ workspace, logo, ...props }: NavigationProps & { workspace: ClubWorkspace; logo?: string }) {
  const { views, owner, unread, onNavigate, t } = props;
  const { actor, brandName } = workspace;
  const menu = useId();
  return (
    <aside className="club-member-rail">
      <div className={styles.railHead}>
        <Leave owner={owner} t={t} className={styles.leave} />
        <MemberBrand
          href={clubManagementHref(owner)}
          brandName={brandName}
          logo={logo}
          onClick={event => {
            if (!plainClick(event)) return;
            event.preventDefault();
            onNavigate("overview");
          }}
        />
      </div>
      <nav aria-label={t("Vereinsverwaltung", "Club administration")}>
        {railOrder
          .filter(entry => views.includes(entry))
          .map(entry => (
            <Entry key={entry} target={entry} {...props} unread={entry === "messages" ? unread : undefined} />
          ))}
      </nav>
      <div className="club-member-rail-foot">
        <Refresh {...props} />
        <button type="button" className={styles.actor} popoverTarget={menu}>
          <ClubAvatar
            person={{ ...actor, avatar: workspace.people.some(p => p.id === actor.id && p.avatar), revision: 0 }}
            size={36}
          />
          <span>
            <strong>{actor.name}</strong>
            <small>{owner ? t("CMS-Inhaber", "CMS owner") : t(...roleLabels[actor.role])}</small>
          </span>
        </button>
      </div>
      <div id={menu} popover="auto" className={styles.menu} aria-label={t("Ansicht", "Display")}>
        <Preferences t={t} />
      </div>
    </aside>
  );
}

/** Phones and upright tablets: four places along the thumb, everything else behind "Mehr". */
function Dock(props: NavigationProps) {
  const { view, views, owner, wide, unread, t, onNavigate } = props;
  const dock = (["overview", "fixtures", wide ? "people" : "teams", "messages"] as ClubView[]).filter(entry =>
    views.includes(entry),
  );
  const others = railOrder.filter(entry => views.includes(entry) && !dock.includes(entry));
  const [open, setOpen] = useState(false);
  const sheet = useRef<HTMLDialogElement>(null);
  const close = () => setOpen(false);
  const { handlers } = useSheetGesture(close);

  useEffect(() => {
    const element = sheet.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  return (
    <>
      <nav className="club-member-dock" aria-label={t("Vereinsverwaltung", "Club administration")}>
        {dock.map(entry => (
          <Entry key={entry} target={entry} {...props} unread={entry === "messages" ? unread : undefined} />
        ))}
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          data-current={others.includes(view) || undefined}
          onClick={() => setOpen(true)}
        >
          <span className="club-member-nav-icon">
            <Ellipsis size={20} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <span>{t("Mehr", "More")}</span>
        </button>
      </nav>
      <dialog
        ref={sheet}
        className="club-member-more"
        data-sheet
        aria-label={t("Weitere Bereiche", "More areas")}
        onCancel={close}
        onClose={close}
        onClick={event => {
          if (event.target === event.currentTarget) close();
        }}
      >
        <div className="club-member-more-inner">
          <div className="club-member-more-head" {...handlers}>
            <button type="button" className="cms-sheet-grabber club-member-grabber" onClick={close}>
              <span className="club-member-sr">{t("Schließen", "Close")}</span>
            </button>
          </div>
          <nav className="club-member-more-list" aria-label={t("Weitere Bereiche", "More areas")}>
            {others.map(entry => (
              <Entry
                key={entry}
                target={entry}
                {...props}
                unread={undefined}
                onNavigate={next => {
                  close();
                  onNavigate(next);
                }}
              />
            ))}
          </nav>
          <div className="club-member-more-list">
            <Refresh
              {...props}
              onRefresh={() => {
                close();
                props.onRefresh();
              }}
            />
            <Leave owner={owner} t={t} />
          </div>
          <div className={"club-member-more-list " + styles.moreChoices}>
            <Preferences t={t} />
          </div>
        </div>
      </dialog>
    </>
  );
}

export function AdminFrame({
  workspace,
  look,
  place,
  room,
  alert,
  onDismiss,
  notice,
  spoken,
  overlay,
  children,
  ...navigation
}: NavigationProps & {
  workspace: ClubWorkspace;
  look: AdminLook;
  /** Names the page that is shown; a new name exchanges the sheet. */
  place: string;
  /** An open conversation on a phone takes the whole screen. */
  room: boolean;
  alert?: { message: string; action?: ReactNode };
  onDismiss: () => void;
  /** Good news that has no place on this page, with the way there. */
  notice?: { message: string; action?: ReactNode };
  spoken: string;
  /** The open dialog. */
  overlay?: ReactNode;
  children: ReactNode;
}) {
  const { owner, view, busy, language, t, onNavigate } = navigation;
  const { scheme } = useClubScheme(look.scheme);
  const main = useRef<HTMLElement>(null);
  const { appearance, brandName } = workspace;
  const style = (look.style ?? memberThemeStyle(appearance.theme)) as CSSProperties;
  return (
    <MemberTimeZoneProvider value={look.timeZone}>
      <MemberPhotoScopeProvider value={owner ? "cms" : ""}>
        <div
          className={"club-member club-member-portal club-tokens " + styles.workspace}
          lang={language}
          data-scheme={scheme}
          data-owner={owner || undefined}
          data-room={room || undefined}
          style={style}
        >
          <a
            href="#club-admin-content"
            className="club-member-skip"
            onClick={event => {
              event.preventDefault();
              main.current?.focus();
            }}
          >
            {t("Zum Inhalt", "Skip to content")}
          </a>
          <Rail workspace={workspace} logo={look.logo} {...navigation} />
          <main
            id="club-admin-content"
            ref={main}
            tabIndex={-1}
            className={"club-member-main " + styles.main}
            data-view={view}
            aria-busy={busy || undefined}
          >
            <MemberScreenProvider
              value={{
                header: (
                  <>
                    <MemberBrand
                      href={clubManagementHref(owner)}
                      brandName={brandName}
                      logo={look.logo}
                      subtitle={t("Vereinsverwaltung", "Club administration")}
                      onClick={event => {
                        if (!plainClick(event)) return;
                        event.preventDefault();
                        onNavigate("overview");
                      }}
                    />
                    <a href={owner ? "/admin" : "/members"} className={styles.exit}>
                      {owner ? t("Zum CMS", "To the CMS") : t("Mitglieder", "Members")}
                    </a>
                  </>
                ),
                cover: { lines: false },
                onStage: paintBrowser,
              }}
            >
              <ViewTransition
                key={place}
                default="none"
                enter={{
                  "club-view": "club-page",
                  "club-open": "club-page",
                  "club-close": "club-page",
                  default: "none",
                }}
                exit={{
                  "club-view": "club-page",
                  "club-open": "club-page",
                  "club-close": "club-page",
                  default: "none",
                }}
              >
                <div className={styles.page}>{children}</div>
              </ViewTransition>
            </MemberScreenProvider>
          </main>
          <Dock {...navigation} />
          <p className="club-member-sr" role="status">
            {spoken}
          </p>
          {notice && (
            <div className="club-member-alert" role="status">
              <span>{notice.message}</span>
              {notice.action}
            </div>
          )}
          {alert && (
            <div className="club-member-alert" role="alert">
              <span>{alert.message}</span>
              {alert.action}
              <button
                type="button"
                className="club-member-icon-button"
                aria-label={t("Meldung schließen", "Dismiss message")}
                onClick={onDismiss}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>
          )}
          {overlay}
        </div>
      </MemberPhotoScopeProvider>
    </MemberTimeZoneProvider>
  );
}

/** A page of the administration: how things stand is its title, what can be done stands next to it. */
export function AdminScreen({
  title,
  intro,
  mark,
  actions,
  back,
  children,
}: {
  title: ReactNode;
  intro?: ReactNode;
  /** The shirt or the face of the entry the page is about. */
  mark?: ReactNode;
  actions?: ReactNode;
  back?: { href: string; label: string; onClick: () => void };
  children: ReactNode;
}) {
  const header = useScreenHeader();
  const bar = useStage();
  return (
    <>
      <header ref={bar} className={styles.bar}>
        <div className="club-member-stage-top">{header}</div>
      </header>
      <div className={"club-member-sheet " + styles.sheet}>
        <div className={styles.head}>
          {back && (
            <a
              href={back.href}
              className={styles.back}
              onClick={event => {
                if (!plainClick(event)) return;
                event.preventDefault();
                back.onClick();
              }}
            >
              <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
              {back.label}
            </a>
          )}
          {mark}
          <div className={styles.headText}>
            <h1 className={styles.title}>{title}</h1>
            {intro && <div className={styles.intro}>{intro}</div>}
          </div>
          {actions && <div className={styles.headActions}>{actions}</div>}
        </div>
        {children}
      </div>
    </>
  );
}
