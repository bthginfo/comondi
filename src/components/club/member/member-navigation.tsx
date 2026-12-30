"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  Ellipsis,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Newspaper,
  Palette,
  Settings2,
  Shirt,
  Spline,
  Trophy,
  UserRound,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { useSheetGesture } from "@/components/admin/sheet-gesture";
import type { MemberLanguage } from "./member-shared";

export const memberViews = [
  "overview",
  "calendar",
  "messages",
  "teams",
  "scores",
  "news",
  "tactics",
  "profile",
  "settings",
] as const;
export type MemberView = (typeof memberViews)[number];

export const memberLabels: Record<MemberView, { de: string; en: string; icon: LucideIcon }> = {
  overview: { de: "Heute", en: "Today", icon: Shirt },
  calendar: { de: "Kalender", en: "Calendar", icon: CalendarDays },
  messages: { de: "Nachrichten", en: "Messages", icon: MessageCircle },
  teams: { de: "Team", en: "Team", icon: UsersRound },
  scores: { de: "Spiele", en: "Matches", icon: Trophy },
  news: { de: "Neuigkeiten", en: "News", icon: Newspaper },
  tactics: { de: "Taktik", en: "Tactics", icon: Spline },
  profile: { de: "Profil", en: "Profile", icon: UserRound },
  settings: { de: "Einstellungen", en: "Settings", icon: Settings2 },
};
export const memberViewHref = (view: MemberView) => (view === "overview" ? "/members" : `/members#${view}`);

/** The thumb reaches four places; everything else waits behind "Mehr". */
const dockViews: MemberView[] = ["overview", "calendar", "messages", "teams"];

export type MemberNavigationProps = {
  view: MemberView;
  /** An entry is open over the view: its place stays lit, and a tap on it leads back to the view. */
  inside?: boolean;
  language: MemberLanguage;
  /** Without the Coach Studio there are no tactics. */
  coachStudio: boolean;
  unread: number;
  tools: { manage: boolean; studio: boolean; design: boolean };
  profile: ReactNode;
  busy: boolean;
  onNavigate: (view: MemberView) => void;
  onLogout: () => void;
};

const plainClick = (event: MouseEvent) => !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);

function Entry({
  target,
  view,
  inside,
  language,
  unread,
  onNavigate,
  children,
}: Pick<MemberNavigationProps, "view" | "inside" | "language" | "onNavigate"> & {
  target: MemberView;
  unread?: number;
  children?: ReactNode;
}) {
  const { icon: Icon, ...label } = memberLabels[target];
  return (
    <a
      href={memberViewHref(target)}
      aria-current={view === target ? (inside ? "true" : "page") : undefined}
      onClick={event => {
        if (!plainClick(event)) return;
        event.preventDefault();
        onNavigate(target);
      }}
    >
      {children ?? (
        <>
          <span className="club-member-nav-icon">
            <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
            {Boolean(unread) && (
              <span className="club-member-count" aria-hidden="true">
                {unread! > 99 ? "99+" : unread}
              </span>
            )}
          </span>
          <span>{label[language]}</span>
          {Boolean(unread) && (
            <span className="club-member-sr">
              {language === "en"
                ? `, ${unread} unread ${unread === 1 ? "message" : "messages"}`
                : `, ${unread} ungelesene ${unread === 1 ? "Nachricht" : "Nachrichten"}`}
            </span>
          )}
        </>
      )}
    </a>
  );
}

function Tools({ tools, language }: Pick<MemberNavigationProps, "tools" | "language">) {
  const t = (de: string, en: string) => (language === "en" ? en : de);
  return (
    <>
      {tools.manage && (
        <Link href="/members/manage">
          <span className="club-member-nav-icon">
            <LayoutDashboard size={20} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <span>{t("Verein verwalten", "Manage the club")}</span>
        </Link>
      )}
      {tools.studio && (
        <Link href="/members/coach">
          <span className="club-member-nav-icon">
            <Spline size={20} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <span>Coach Studio</span>
        </Link>
      )}
      {tools.design && (
        <Link href="/members/manage?view=appearance">
          <span className="club-member-nav-icon">
            <Palette size={20} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <span>{t("Mitgliederbereich gestalten", "Design the member area")}</span>
        </Link>
      )}
    </>
  );
}

function Website({ language }: { language: MemberLanguage }) {
  return (
    <Link href="/">
      <span className="club-member-nav-icon">
        <ArrowUpRight size={20} strokeWidth={1.75} aria-hidden="true" />
      </span>
      <span>{language === "en" ? "Club website" : "Vereinswebsite"}</span>
    </Link>
  );
}

function Logout({ language, busy, onLogout }: Pick<MemberNavigationProps, "language" | "busy" | "onLogout">) {
  return (
    <button type="button" disabled={busy} onClick={onLogout}>
      <span className="club-member-nav-icon">
        <LogOut size={20} strokeWidth={1.75} aria-hidden="true" />
      </span>
      <span>{language === "en" ? "Sign out" : "Abmelden"}</span>
    </button>
  );
}

/** Wide screens: the frame in the club colour with everything in one column. */
export function MemberRail({ brand, ...props }: MemberNavigationProps & { brand: ReactNode }) {
  const { language, coachStudio, unread, tools, profile } = props;
  const anyTool = tools.manage || tools.studio || tools.design;
  return (
    <aside className="club-member-rail">
      {brand}
      <nav aria-label={language === "en" ? "Member area" : "Mitgliederbereich"}>
        {memberViews
          .filter(view => view !== "profile" && view !== "settings" && (view !== "tactics" || coachStudio))
          .map(view => (
            <Entry key={view} target={view} {...props} unread={view === "messages" ? unread : undefined} />
          ))}
        {anyTool && (
          <div className="club-member-rail-tools">
            <Tools tools={tools} language={language} />
          </div>
        )}
      </nav>
      <div className="club-member-rail-foot">
        <Website language={language} />
        <Entry target="settings" {...props} unread={undefined} />
        <Logout {...props} />
        <Entry target="profile" {...props}>
          {profile}
        </Entry>
      </div>
    </aside>
  );
}

/** Phones and upright tablets: four places and "Mehr" along the thumb. */
export function MemberDock(props: MemberNavigationProps) {
  const { view, language, coachStudio, unread, tools, onNavigate } = props;
  const t = (de: string, en: string) => (language === "en" ? en : de);
  const [open, setOpen] = useState(false);
  const sheet = useRef<HTMLDialogElement>(null);
  const close = () => setOpen(false);
  const { handlers } = useSheetGesture(close);
  const others = memberViews.filter(entry => !dockViews.includes(entry) && (entry !== "tactics" || coachStudio));
  const anyTool = tools.manage || tools.studio || tools.design;

  useEffect(() => {
    const element = sheet.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  const go = (target: MemberView) => {
    close();
    onNavigate(target);
  };
  return (
    <>
      <nav className="club-member-dock" aria-label={t("Mitgliederbereich", "Member area")}>
        {dockViews.map(entry => (
          <Entry key={entry} target={entry} {...props} unread={entry === "messages" ? unread : undefined} />
        ))}
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          data-current={others.some(entry => entry === view) || undefined}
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
              <Entry key={entry} target={entry} {...props} unread={undefined} onNavigate={go} />
            ))}
          </nav>
          {anyTool && (
            <div className="club-member-more-list">
              <Tools tools={tools} language={language} />
            </div>
          )}
          <div className="club-member-more-list">
            <Website language={language} />
            <Logout {...props} />
          </div>
        </div>
      </dialog>
    </>
  );
}
