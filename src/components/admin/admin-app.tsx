"use client";
import "@/lib/zod-csp";

import { useAdminLanguage } from "./admin-language";
import { DEFAULT_ADMIN_LANGUAGE, parseAdminLanguage, type AdminMessage } from "@/lib/admin-i18n/locale";
import type { AdminRole } from "@/lib/auth-session";
import { draftPartLabels, hashSignatures, reconcileDraft, signDraft } from "@/lib/draft-merge";
import type { DraftConflict, DraftPart, DraftSignatures } from "@/lib/draft-merge";
import { focusAfterStep } from "@/lib/dialog-focus";
import { DraftConflictNotice } from "./draft-conflict-notice";
import { canOpenWorkspace, workspaceHome, workspaceViewVisible } from "@/lib/team/permissions";
import { ModulePanel } from "./module-panel";

import {
  CreatorLibraryContext,
  CommerceLibraryContext,
  Scroll3dLibraryContext,
  HospitalityLibraryContext,
} from "./section-library-context";
import { downloadBrowserDraft } from "./browser-draft";
import { withCommerceVisibility } from "@/lib/commerce/pages";
import { SocialStudioLoader } from "./social-studio-loader";
import { FlyerStudioLoader } from "./flyer-studio-loader";
import type { FlyerUnsaved } from "./flyers/flyer-editor";
import { PresentationStudioLoader } from "./presentation-studio-loader";
import { PostPlannerLoader } from "./post-planner-loader";
import type { SocialNavigationGuard } from "@/components/social/social-workflow-nav";
import type { AssistantActionId, SocialSuggestion } from "@/lib/assistant/model";
import type { AssistantAccess } from "./command/talk-model";
import { SiteContentProvider } from "./area/site-context";
import { AdminLinkProvider } from "./link-sources";

import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  type LucideIcon,
  AppWindow,
  ArrowUp,
  ArrowUpRight,
  Bot,
  CalendarCheck,
  CalendarClock,
  ChartSpline,
  Check,
  CircleHelp,
  CircleUserRound,
  ClipboardList,
  Compass,
  ConciergeBell,
  FilePlus2,
  FileText,
  House,
  Images,
  Inbox,
  LayoutTemplate,
  LogOut,
  Mail,
  Megaphone,
  Moon,
  Newspaper,
  Palette,
  PencilRuler,
  PenLine,
  Presentation,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sun,
  SunMoon,
  Trophy,
  Upload,
  UserRoundCog,
  UtensilsCrossed,
  X,
} from "lucide-react";
import type {
  AdminBootstrap,
  CmsState,
  Inquiry,
  MediaAsset,
  PageContent,
  Section,
  SiteConfig,
  SiteSettings,
  WebsiteContent,
} from "@/lib/types";
import { ApiError, Button, IconButton, Notice, adminSession, api, clone, errorMessage } from "./admin-ui";
import { SessionDialog } from "./session-dialog";
import { DraftRecoveryStrip } from "./draft-recovery-strip";
import {
  DRAFT_RECOVERY_KEY,
  parseRecovery,
  recoveryDecision,
  recoveryRecord,
  restoreRecovery,
  type DraftRecovery,
} from "@/lib/draft-recovery";
import { CommandLine, WorkspaceSearch } from "./workspace-search";
import {
  areaWords,
  inquiryCommands,
  pageIcon,
  postCommands,
  sectionCommands,
  settingCommands,
  type WorkspaceCommand,
} from "./command/commands";
import { reachButton, reachField, reachView } from "./command/reach";
import { shortTime } from "./area/words";
import { settingAreaTerms } from "@/lib/admin-settings-search";
import { mediaUsage } from "@/lib/media-usage";
import { prepareImageForUpload } from "@/lib/media-upload-prepare";
import { emptyMenu } from "@/lib/restaurant-menu/model";
import type { DraftActions } from "./hospitality-draft-actions";
import type { PageOverviewState } from "./page-overview";
import { adoptAnswer, equal, keepWritten, somethingToPublish } from "@/lib/publication-changes";
import { publicationFailure, type PublicationFailure } from "./publication-failure";
import type { PreviewScreen as PreviewDevice } from "./preview-viewport";
import { hasBilingualHomepage, publishedPagePath } from "@/lib/site-languages";
import type { RouteTemplateKey } from "@/lib/route-template-keys";
import { settingTabs, type SettingTab } from "./setting-tabs";
import { browserTourComplete, markBrowserTourComplete } from "./tour-progress";
import type { GuideTarget } from "./help-guide-viewer";
import type { GuideTourStep } from "@/lib/help-guides";
import { siteMediaUploadedEvent } from "@/components/site/editable";

import { WorkspaceNavigation } from "./workspace-navigation";
import {
  AreaTabs,
  PublishControl,
  WorkspaceDock,
  WorkspaceRail,
  WorkspaceTopbar,
  useFrameColour,
  type BrandMenuProps,
  type PublishStatus,
} from "./workspace-frame";
import { CMS_ANNOUNCE_EVENT, Opening, announce } from "./admin-kit";
import { useWorkspaceOpening } from "./workspace-opening";
import { DURATION, tick, transition } from "./cms-motion";
import { closeTopLayer, useSheetGesture } from "./sheet-gesture";
import { contentChanges, publicationList } from "@/lib/content-changes";
import { navigationEntry, viewAddress, viewFamilies, viewFamily, viewFromAddress } from "@/lib/workspace-views";
import { cmsAccentVariables, cmsBrand, deriveCmsAccent, type CmsBrand } from "@/lib/cms-accent";
import { cmsTitleVariables } from "@/lib/cms-title";
import { rememberPage } from "./start/recent-pages";
import {
  CMS_SCHEME_EVENT,
  CmsSchemeSetting,
  readCmsScheme,
  shareCmsScheme,
  writeCmsScheme,
  type CmsScheme,
} from "./cms-scheme";
// Every area is a file of its own, fetched when it is opened (workspace-areas.tsx).
import {
  AppointmentsManager,
  BlogManager,
  BusinessStudio,
  CommerceManager,
  Dashboard,
  DesignStudio,
  GuidedTour,
  HelpPanel,
  InquiryInbox,
  MediaManager,
  PageEditor,
  PageOverview,
  PersonalAccount,
  PublicationReview,
  ReservationsManager,
  RestaurantMenuManager,
  RouteTemplateEditor,
  SecurityCenter,
  SiteSettingsPanel,
  TeamPanel,
  WorkspaceAppSettings,
} from "./workspace-areas";

export type AdminView =
  | "pages"
  | "flyers"
  | "presentations"
  | "design"
  | "appointments"
  | "restaurant-menu"
  | "reservations"
  | "club"
  | "coach"
  | "security"
  | "newsletter"
  | "team"
  | "account"
  | "analytics"
  | "agents"
  | "dashboard"
  | "editor"
  | "templates"
  | "blog"
  | "media"
  | "inquiries"
  | "settings"
  | "documents"
  | "commerce"
  | "social"
  | "planner"
  | "help";
/** One word and one symbol per area; no symbol stands for two things (tests/workspace-frame.test.ts). */
const nav = [
  { id: "dashboard", label: "Heute", icon: House },
  { id: "pages", label: "Website", icon: AppWindow },
  { id: "design", label: "Design", icon: Palette },
  { id: "templates", label: "Seitenvorlagen", icon: LayoutTemplate },
  { id: "blog", label: "Beiträge", icon: Newspaper },
  { id: "media", label: "Medien", icon: Images },
  { id: "restaurant-menu", label: "Speisen & Getränke", icon: UtensilsCrossed },
  { id: "inquiries", label: "Anfragen", icon: Inbox },
  { id: "appointments", label: "Termine", icon: CalendarCheck },
  { id: "reservations", label: "Reservierungen", icon: ConciergeBell },
  { id: "commerce", label: "Shop", icon: ShoppingBag },
  { id: "newsletter", label: "Newsletter", icon: Mail },
  { id: "analytics", label: "Besuche", icon: ChartSpline },
  { id: "documents", label: "Vorlagen", icon: FileText },
  { id: "flyers", label: "Design Studio", icon: PencilRuler },
  { id: "presentations", label: "Präsentationen", icon: Presentation },
  { id: "social", label: "Social-Studio", icon: Megaphone },
  { id: "planner", label: "Post-Planer", icon: CalendarClock },
  { id: "club", label: "Vereinsverwaltung", icon: Trophy },
  { id: "coach", label: "Coach Studio", icon: ClipboardList },
  { id: "settings", label: "Einstellungen", icon: SlidersHorizontal },
  { id: "account", label: "Mein Zugang", icon: CircleUserRound },
  { id: "team", label: "Team & Zugänge", icon: UserRoundCog },
  { id: "agents", label: "KI & Agenten", icon: Bot },
  { id: "security", label: "Sicherheit", icon: ShieldCheck },
  { id: "help", label: "Hilfe", icon: CircleHelp },
] as const;
type Area = { id: AdminView; label: string; icon: LucideIcon };
type ToastAction = { label: string; run: () => void };
/** "Website" opens the page overview; the editor itself is reached from there or directly (deep link, search, review). */
const viewLabel = (view: AdminView) => nav.find(item => item.id === (view === "editor" ? "pages" : view))?.label ?? "";
/** Views with regions of their own that fill the sheet and scroll inside it. */
const editorViews: readonly AdminView[] = [
  "editor",
  "design",
  "templates",
  "blog",
  "social",
  "planner",
  "flyers",
  "presentations",
];
/** The address people know, without the protocol; nothing while the website has none of its own. */
function siteHost(url?: string) {
  try {
    const { host, hostname } = new URL(url ?? "");
    return hostname === "localhost" || hostname === "127.0.0.1" ? "" : host.replace(/^www\./, "");
  } catch {
    return "";
  }
}
type Toast = { id: string; message: string | readonly AdminMessage[]; error: boolean; action?: ToastAction };

/** Reads out what a button or a row confirms on the screen (admin-kit.tsx, `announce`). */
function Announcements() {
  const [text, setText] = useState("");
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const say = (event: Event) => {
      clearTimeout(timer);
      setText(String((event as CustomEvent<string>).detail ?? ""));
      // Emptied again, so the same sentence is read out the next time as well.
      timer = setTimeout(() => setText(""), 4000);
    };
    window.addEventListener(CMS_ANNOUNCE_EVENT, say);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(CMS_ANNOUNCE_EVENT, say);
    };
  }, []);
  return (
    <p className="cms-announcements" role="status" aria-live="polite">
      {text}
    </p>
  );
}

export function AdminApp({
  initialView = "dashboard",
  initialPageId,
  initialSectionId,
  initialSettingsTab,
  initialSocialProject,
  initialPlannerProject,
  initialRouteError,
  initialPresentationId,
  role = "owner",
}: {
  role?: AdminRole;
  initialView?: AdminView;
  initialPageId?: string;
  /** With a page: the editor opens with this section selected ("Bearbeiten" on the live page, the start view). */
  initialSectionId?: string;
  initialSettingsTab?: string;
  initialSocialProject?: string;
  initialPlannerProject?: string;
  initialRouteError?: string;
  initialPresentationId?: string;
}) {
  const { t: adminText, language, setWorkspaceLanguage } = useAdminLanguage();
  const owner = role === "owner";
  const [data, setData] = useState<AdminBootstrap | null>(null);
  const dataRef = useRef<AdminBootstrap | null>(null);
  const [content, setContent] = useState<WebsiteContent | null>(null);
  const contentRef = useRef<WebsiteContent | null>(null);
  const allowedLeave = useRef(false);
  const bootstrapRequest = useRef<Promise<AdminBootstrap> | null>(null);
  const history = useRef<{ past: WebsiteContent[]; future: WebsiteContent[] }>({ past: [], future: [] });
  const [historyState, setHistoryState] = useState({ undo: false, redo: false });
  const ownerAccess = initialView === "account" && role === "owner";
  const [view, setView] = useState<AdminView>(ownerAccess ? "settings" : initialView);
  const [mobileNav, setMobileNav] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [loadingError, setLoadingError] = useState("");
  const [conflict, setConflict] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [settingsDirty, setSettingsDirty] = useState(false);
  const [inquiryDirty, setInquiryDirty] = useState(false);
  const [inquiryRequest, setInquiryRequest] = useState<{ id: string; requestId: string }>();
  const [settingsEntry, setSettingsEntry] = useState<SettingTab>(
    ownerAccess ? "security" : (settingTabs.find(tab => tab.id === initialSettingsTab)?.id ?? "general"),
  );
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  // A page planned by the assistant only fits to the draft it was planned for; the token names that state.
  const assistantDraft = useRef<{ content: WebsiteContent | null; token: string }>({ content: null, token: "" });
  if (assistantDraft.current.content !== content) {
    const before = assistantDraft.current;
    assistantDraft.current = { content, token: equal(content, before.content) ? before.token : crypto.randomUUID() };
  }
  const [tourOpen, setTourOpen] = useState(false);
  const [saveError, setSaveError] = useState(false);
  // The parts a refused save collided on (empty: the stored draft changed, nothing is named).
  const [conflictParts, setConflictParts] = useState<DraftConflict[]>([]);
  // The server state the local content started from, part by part; the next save sends its fingerprints.
  const baseRef = useRef<DraftSignatures | null>(null);
  const [reauth, setReauth] = useState<{ resolve: (signedIn: boolean) => void } | null>(null);
  const [recovery, setRecovery] = useState<{
    record: DraftRecovery<WebsiteContent>;
    kind: "restore" | "merge" | "outdated";
  } | null>(null);
  const busyRef = useRef<string | null>(null);
  const [tourComplete, setTourComplete] = useState(false);
  const [socialDirty, setSocialDirty] = useState(false);
  const [flyerCreateRequest, setFlyerCreateRequest] = useState<string | undefined>();
  const [presentationCreateRequest, setPresentationCreateRequest] = useState<string | undefined>();
  const [presentationDirty, setPresentationDirty] = useState(false);
  const [flyerUnsaved, setFlyerUnsaved] = useState<FlyerUnsaved>(null);
  const [plannerDirty, setPlannerDirty] = useState(false);
  const [plannerSource, setPlannerSource] = useState<string | undefined>(initialPlannerProject);
  const [connectionRequest, setConnectionRequest] = useState("");
  const [requestedSocialProject, setRequestedSocialProject] = useState<{ id: string; requestId: string } | undefined>(
    () =>
      initialSocialProject || initialPlannerProject
        ? { id: (initialSocialProject || initialPlannerProject)!, requestId: "initial" }
        : undefined,
  );
  const socialGuard = useRef<SocialNavigationGuard | null>(null),
    plannerGuard = useRef<SocialNavigationGuard | null>(null);
  const registerSocialGuard = useCallback((guard: SocialNavigationGuard | null) => {
    socialGuard.current = guard;
  }, []);
  const registerPlannerGuard = useCallback((guard: SocialNavigationGuard | null) => {
    plannerGuard.current = guard;
  }, []);
  const [templateStart, setTemplateStart] = useState<RouteTemplateKey>("blog-index");
  const [assistantPost, setAssistantPost] = useState<{ id: string; post: SocialSuggestion } | undefined>();
  const [mobileViewport, setMobileViewport] = useState(false);
  // Known before the draft has arrived: name, areas and colours of the frame.
  const opening = useWorkspaceOpening();
  const [scheme, setScheme] = useState<CmsScheme>(opening?.scheme ?? "auto");
  useEffect(() => {
    setScheme(readCmsScheme());
    shareCmsScheme(readCmsScheme());
    const update = (event: Event) => setScheme((event as CustomEvent<CmsScheme>).detail ?? readCmsScheme());
    window.addEventListener(CMS_SCHEME_EVENT, update);
    return () => window.removeEventListener(CMS_SCHEME_EVENT, update);
  }, []);
  // The page editor is a focus mode: the navigation becomes a drawer on every screen size.
  const focusMode = view === "editor" || view === "design" || view === "templates";
  const drawerMode = mobileViewport || focusMode;
  const drawerModeRef = useRef(drawerMode);
  drawerModeRef.current = drawerMode;
  const sidebarRef = useRef<HTMLElement>(null);
  const navOpener = useRef<HTMLButtonElement | null>(null);
  const drawerOpen = drawerMode && mobileNav && !tourOpen;
  const drawerState = useRef({ open: false, tour: false });
  useEffect(() => {
    const query = window.matchMedia("(max-width: 760px)");
    const update = () => {
      const focusMovesToHiddenNav = query.matches && sidebarRef.current?.contains(document.activeElement);
      setMobileViewport(query.matches);
      if (!query.matches) setMobileNav(false);
      if (focusMovesToHiddenNav)
        requestAnimationFrame(() => {
          if (!drawerState.current.open && !drawerState.current.tour)
            document.getElementById("cms-main")?.focus({ preventScroll: true });
        });
    };
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    drawerState.current = { open: drawerOpen, tour: tourOpen };
    if (tourOpen) setMobileNav(false);
  }, [drawerOpen, tourOpen]);
  useEffect(() => {
    if (!drawerOpen) return;
    const sidebar = sidebarRef.current;
    if (!sidebar) return;
    const bodyOverflow = document.body.style.overflow;
    const pageOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    const getFocusable = () =>
      Array.from(sidebar.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), [tabindex='0']")).filter(
        element =>
          element.getClientRects().length > 0 &&
          getComputedStyle(element).visibility !== "hidden" &&
          !element.closest("[inert]"),
      );
    const focusFirst = () =>
      (sidebar.querySelector<HTMLElement>('nav [aria-current="page"]') || getFocusable()[0] || sidebar).focus({
        preventScroll: true,
      });
    const frame = requestAnimationFrame(focusFirst);
    const onKeydown = (event: KeyboardEvent) => {
      // The menu under the name of the website closes first; it brings its own keys.
      if (sidebar.querySelector(":popover-open")) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setMobileNav(false);
        return;
      }
      if ((event.ctrlKey || event.metaKey) && ["s", "z", "y"].includes(event.key.toLowerCase())) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = getFocusable();
      const first = focusable[0];
      const last = focusable.at(-1);
      if (!first || !last) {
        event.preventDefault();
        sidebar.focus();
        return;
      }
      if (
        event.shiftKey &&
        (document.activeElement === first || !focusable.includes(document.activeElement as HTMLElement))
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last || !focusable.includes(document.activeElement as HTMLElement))
      ) {
        event.preventDefault();
        first.focus();
      }
    };
    const onFocus = (event: FocusEvent) => {
      if (event.target instanceof Node && !sidebar.contains(event.target)) focusFirst();
    };
    document.addEventListener("keydown", onKeydown, true);
    document.addEventListener("focusin", onFocus, true);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKeydown, true);
      document.removeEventListener("focusin", onFocus, true);
      document.body.style.overflow = bodyOverflow;
      document.documentElement.style.overflow = pageOverflow;
      requestAnimationFrame(() => {
        if (drawerState.current.open || drawerState.current.tour) return;
        const target = drawerModeRef.current
          ? navOpener.current
          : sidebar.querySelector<HTMLElement>('nav [aria-current="page"]');
        if (target?.isConnected && target.getClientRects().length && !target.closest("[inert]"))
          target.focus({ preventScroll: true });
      });
    };
  }, [drawerOpen]);
  const drawerGesture = useSheetGesture(() => setMobileNav(false), drawerOpen && mobileViewport);
  // What led to another view (the picture of a page, a dialog, the way back) often goes with the old one. The keyboard
  // then goes on in the new view instead of starting again at the top of the window.
  const focusedView = useRef(view);
  useEffect(() => {
    if (focusedView.current === view) return;
    focusedView.current = view;
    const frame = requestAnimationFrame(() => focusAfterStep());
    return () => cancelAnimationFrame(frame);
  }, [view]);
  const stored = data?.state.draft;
  // Compared by content, never by JSON text: the database returns the same draft with its keys in another order.
  const dirty = useMemo(() => Boolean(content && stored && !equal(content, stored)), [content, stored]);
  /** The same in the middle of a step, before the next render. */
  const unsaved = useCallback(
    () => Boolean(contentRef.current && !equal(contentRef.current, dataRef.current?.state.draft)),
    [],
  );
  const dataVersion = useRef(0);
  const commitData = useCallback(
    (next: AdminBootstrap) => {
      dataVersion.current++;
      // Every newly adopted server draft is the base of the next save (src/lib/draft-merge.ts).
      if (next.state.draft !== dataRef.current?.state.draft) baseRef.current = signDraft(next.state.draft);
      dataRef.current = next;
      setData(next);
      setWorkspaceLanguage(parseAdminLanguage(next.state.draft.config.defaultAdminLanguage) ?? DEFAULT_ADMIN_LANGUAGE);
    },
    [setWorkspaceLanguage],
  );
  function replaceContent(next: WebsiteContent) {
    contentRef.current = next;
    setContent(next);
  }
  const toast = useCallback((message: Toast["message"], error = false, action?: ToastAction) => {
    const id = crypto.randomUUID();
    setToasts(previous => [...previous.slice(-2), { id, message, error, action }]);
    const timer = setTimeout(
      () => setToasts(previous => previous.filter(item => item.id !== id)),
      action ? 30000 : error ? 11000 : 6000,
    );
    timers.current.push(timer);
  }, []);
  useEffect(() => {
    if (initialRouteError) toast(initialRouteError, true);
  }, [initialRouteError, toast]);
  useEffect(() => {
    let active = true;
    const request = (bootstrapRequest.current ||= api<AdminBootstrap>("/api/admin/bootstrap"));
    void request
      .then(result => {
        if (!active) return;
        commitData(result);
        contentRef.current = clone(result.state.draft);
        setContent(contentRef.current);
        try {
          const record = parseRecovery(window.localStorage.getItem(DRAFT_RECOVERY_KEY));
          const decision = recoveryDecision(record, result.state.revision, result.state.draft);
          if (record && decision !== "none")
            setRecovery({ record: record as DraftRecovery<WebsiteContent>, kind: decision });
          else if (record) window.localStorage.removeItem(DRAFT_RECOVERY_KEY);
        } catch {
          /* Storage can be blocked; recovery is optional. */
        }
        const complete = browserTourComplete();
        setTourComplete(complete);
        // A deep link to a page that no longer exists falls back to the overview instead of a different page.
        if (
          initialView === "editor" &&
          initialPageId &&
          !result.state.draft.pages.some(page => page.id === initialPageId)
        ) {
          setEditorPage(undefined);
          setView("pages");
          toast("Diese Seite gibt es im Entwurf nicht mehr. Wählen Sie eine Seite aus der Übersicht.", true);
        }
        // The CMS always opens on the overview; the intro starts from there or from Help.
      })
      .catch(error => {
        if (active) setLoadingError(errorMessage(error));
      });
    return () => {
      active = false;
      // eslint-disable-next-line react-hooks/exhaustive-deps -- the list grows while the CMS is open; all of its timers end here
      timers.current.forEach(clearTimeout);
    };
  }, [initialView, initialPageId, commitData, toast]);
  useEffect(() => {
    const handleUpload = (event: Event) => {
      const asset = (event as CustomEvent<MediaAsset>).detail;
      const current = dataRef.current;
      if (!current || !asset?.id || !asset.url || current.media.some(item => item.id === asset.id)) return;
      const next = { ...current, media: [asset, ...current.media] };
      dataRef.current = next;
      setData(next);
    };
    window.addEventListener(siteMediaUploadedEvent, handleUpload);
    return () => window.removeEventListener(siteMediaUploadedEvent, handleUpload);
  }, []);
  function updateContent(next: WebsiteContent) {
    const previous = contentRef.current;
    if (previous && equal(previous, next)) return;
    if (previous) history.current.past = [...history.current.past.slice(-69), clone(previous)];
    history.current.future = [];
    setHistoryState({ undo: history.current.past.length > 0, redo: false });
    replaceContent(next);
  }
  function undo() {
    const previous = history.current.past.pop();
    if (!previous || !contentRef.current) return;
    history.current.future.push(clone(contentRef.current));
    replaceContent(previous);
    setHistoryState({ undo: history.current.past.length > 0, redo: true });
  }
  function redo() {
    const next = history.current.future.pop();
    if (!next || !contentRef.current) return;
    history.current.past.push(clone(contentRef.current));
    replaceContent(next);
    setHistoryState({ undo: true, redo: history.current.future.length > 0 });
  }
  function showCollisions(parts: DraftConflict[]) {
    setConflict(true);
    setConflictParts(parts);
    const named = parts.filter(part => part.reason !== "invalid");
    toast(
      named.length
        ? [
            {
              message: "Nicht gespeichert, weil inzwischen auch an anderer Stelle geändert: {p1}",
              values: { p1: draftPartLabels(named, adminText) },
            },
          ]
        : "Der Entwurf wurde zwischenzeitlich geändert. Übernehmen Sie den aktuellen Stand, bevor Sie weiter speichern.",
      true,
    );
  }
  function handleMutationError(error: unknown, retry?: () => void) {
    if (error instanceof ApiError && error.status === 409) {
      const parts = error.data?.conflicts;
      showCollisions(Array.isArray(parts) ? (parts as DraftConflict[]) : []);
    } else {
      const recoverable = !(error instanceof ApiError) || error.status === 401 || error.status >= 500;
      toast(
        error instanceof ApiError && error.messages?.length ? error.messages : errorMessage(error),
        true,
        retry && recoverable ? { label: "Erneut versuchen", run: retry } : undefined,
      );
    }
  }
  /**
   * Sends the content with the fingerprints of the state it started from, so the server merges what others saved
   * meanwhile, and adopts the answer. Returns the parts taken over from others and the parts that collide with what
   * was typed while the save was under way.
   */
  async function storeDraft(submitted: WebsiteContent) {
    // Without Web Crypto (a plain-HTTP address) no fingerprints are sent and the revision alone decides, as before.
    const base = baseRef.current ? await hashSignatures(baseRef.current).catch(() => undefined) : undefined;
    const result = await api<{ state: CmsState; merged?: DraftPart[] }>("/api/admin/content", {
      method: "PUT",
      body: JSON.stringify({ content: submitted, revision: dataRef.current!.state.revision, base }),
    });
    const merged = result.merged ?? [];
    const current = contentRef.current!;
    const untouched = equal(current, submitted);
    commitData({ ...dataRef.current!, state: result.state });
    if (!merged.length) {
      if (untouched) replaceContent(clone(result.state.draft));
      return { merged, collisions: [] as DraftConflict[] };
    }
    // Others' parts arrive in the content and in every undo step; what was typed since sending stays.
    const next = reconcileDraft({
      base: signDraft(submitted),
      ours: current,
      theirs: result.state.draft,
      history: history.current,
    });
    history.current = next.history;
    baseRef.current = next.base;
    replaceContent(next.clean ? clone(result.state.draft) : next.content);
    return { merged, collisions: next.conflicts };
  }
  /** Saving confirms itself where it was asked for; a message appears only when it says more than that. */
  const [justSaved, setJustSaved] = useState(false);
  function confirmSaved(merged: DraftPart[] = []) {
    announce(adminText("Der Entwurf wurde gespeichert."));
    setJustSaved(true);
    timers.current.push(setTimeout(() => setJustSaved(false), DURATION.confirm));
    if (merged.length)
      toast([
        {
          message: "Gespeichert. Inzwischen an anderer Stelle gespeicherte Änderungen wurden übernommen: {p1}",
          values: { p1: draftPartLabels(merged, adminText) },
        },
      ]);
  }
  async function saveDraft() {
    const currentData = dataRef.current;
    const currentContent = contentRef.current;
    if (!currentData || !currentContent || busy) return;
    setBusy("save");
    const submitted = clone(currentContent);
    try {
      const { merged, collisions } = await storeDraft(submitted);
      setSaveError(false);
      if (collisions.length) showCollisions(collisions);
      else {
        setConflict(false);
        confirmSaved(merged);
      }
    } catch (error) {
      setSaveError(true);
      handleMutationError(error, () => void saveDraftRef.current());
    } finally {
      setBusy(null);
    }
  }
  /**
   * The conflict notice: loads the stored draft and merges the local changes into it. Colliding parts take the chosen
   * side ("ours" is saved right away); without a choice they stay local and are named. Nothing else is discarded.
   */
  async function syncDraft(prefer?: "ours" | "theirs") {
    if (busy || !baseRef.current || !contentRef.current) return;
    setBusy("sync");
    try {
      const next = await api<AdminBootstrap>("/api/admin/bootstrap");
      const result = reconcileDraft({
        base: baseRef.current,
        ours: contentRef.current,
        theirs: next.state.draft,
        prefer,
        history: history.current,
      });
      commitData(next);
      history.current = result.history;
      baseRef.current = result.base;
      replaceContent(result.clean ? clone(next.state.draft) : result.content);
      if (result.conflicts.length) {
        showCollisions(result.conflicts);
        return;
      }
      setConflict(false);
      if (prefer === "ours" && !result.clean) {
        const { merged, collisions } = await storeDraft(clone(contentRef.current));
        if (collisions.length) showCollisions(collisions);
        else confirmSaved(merged);
      } else {
        toast(
          result.clean
            ? "Sie sehen jetzt den aktuellen Stand."
            : "Der aktuelle Stand wurde übernommen. Ihre ungespeicherten Änderungen sind erhalten; speichern Sie den Entwurf, um sie zu sichern.",
        );
      }
    } catch (error) {
      handleMutationError(error);
    } finally {
      setBusy(null);
    }
  }
  /** After an action of the assistant: what it changed on the server appears here; what is not saved yet stays. */
  async function refreshWorkspace() {
    if (busyRef.current || !baseRef.current || !contentRef.current) return;
    try {
      const next = await api<AdminBootstrap>("/api/admin/bootstrap");
      if (busyRef.current || !baseRef.current || !contentRef.current) return;
      const result = reconcileDraft({
        base: baseRef.current,
        ours: contentRef.current,
        theirs: next.state.draft,
        history: history.current,
      });
      commitData(next);
      history.current = result.history;
      baseRef.current = result.base;
      replaceContent(result.clean ? clone(next.state.draft) : result.content);
      if (result.conflicts.length) showCollisions(result.conflicts);
    } catch {
      /* The action is done; the next look at the area brings what it changed. */
    }
  }
  const saveDraftRef = useRef(saveDraft);
  saveDraftRef.current = saveDraft;
  const [publicationReview, setPublicationReview] = useState(false);
  const reviewOpen = useRef(publicationReview);
  reviewOpen.current = publicationReview;
  /** The server has answered: the dialog says "Jetzt online." and closes by itself. */
  const [publicationDone, setPublicationDone] = useState(false);
  /** For a moment the capsule says "Jetzt online"; then it is the plain state again. */
  const [justPublished, setJustPublished] = useState(false);
  // Shown inside the review dialog: toasts sit below the modal dialog and would stay hidden behind it.
  const [publicationError, setPublicationError] = useState<PublicationFailure | null>(null);
  const [editorFocus, setEditorFocus] = useState<
    { pageId?: string; sectionId?: string; device?: PreviewDevice; panel?: "page"; id: string } | undefined
  >(
    initialView === "editor" && initialPageId && initialSectionId
      ? { pageId: initialPageId, sectionId: initialSectionId, id: "initial" }
      : undefined,
  );
  // The page open in the editor, kept across the overview so "Weiter bearbeiten" and the address return to it.
  const [editorPage, setEditorPage] = useState<string | undefined>(
    initialView === "editor" ? initialPageId : undefined,
  );
  const editorPageRef = useRef(editorPage);
  editorPageRef.current = editorPage;
  const [overviewState, setOverviewState] = useState<PageOverviewState>({ query: "", filter: "all" });
  const [overviewFocus, setOverviewFocus] = useState<{ pageId: string; id: string }>();
  // Another page inside the editor: chosen from outside (search, start view) it is a step of its own, chosen in the
  // editor's own list it only corrects the address.
  const historyMode = useRef<"push" | "replace">("replace");
  async function publish() {
    // One step for the editor: unsaved changes are saved first, then the review opens.
    if (unsaved()) {
      if (busyRef.current) return;
      await saveDraftRef.current();
      // The reason is said in a message, and a message lies behind the review.
      if (unsaved()) return setPublicationReview(false);
    }
    setPublicationError(null);
    setPublicationDone(false);
    setPublicationReview(true);
  }
  async function confirmPublication() {
    const currentData = dataRef.current;
    if (!currentData || busy) return;
    // Something was written while the first attempt was on its way: it is saved and shown in the review first.
    if (unsaved()) return publish();
    setBusy("publish");
    setPublicationError(null);
    try {
      const result = await api<{ state: CmsState }>("/api/admin/publish", {
        method: "POST",
        body: JSON.stringify({ revision: currentData.state.revision }),
      });
      commitData({ ...dataRef.current!, state: result.state });
      replaceContent(adoptAnswer(contentRef.current, result.state.draft));
      setConflict(false);
      setPublicationDone(true);
      setJustPublished(true);
      timers.current.push(setTimeout(() => setJustPublished(false), 4000));
      announce(adminText("Ihre Änderungen wurden veröffentlicht."));
      tick([12, 60, 18]);
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setConflict(true);
        setConflictParts([]);
      }
      setPublicationError(publicationFailure(error, adminText));
      // Whoever closed the dialog while it was on its way works on something else by now: the message comes to them.
      if (!reviewOpen.current) {
        const { kind, message } = publicationFailure(error);
        toast(
          [
            { message: "Die Veröffentlichung ist fehlgeschlagen." },
            ...(error instanceof ApiError && error.messages?.length ? error.messages : [{ message }]),
          ],
          true,
          kind === "retry" ? { label: "Erneut versuchen", run: () => void publish() } : undefined,
        );
      }
    } finally {
      setBusy(null);
    }
  }
  async function restore(id: string) {
    if (!dataRef.current || busy) return;
    setBusy("restore");
    try {
      const result = await api<{ state: CmsState }>("/api/admin/restore", {
        method: "POST",
        body: JSON.stringify({ id, revision: dataRef.current.state.revision }),
      });
      if (contentRef.current) history.current.past.push(clone(contentRef.current));
      history.current.future = [];
      commitData({ ...dataRef.current!, state: result.state });
      replaceContent(clone(result.state.draft));
      setHistoryState({ undo: history.current.past.length > 0, redo: false });
      setConflict(false);
      toast("Die Version wurde als Entwurf wiederhergestellt.");
    } catch (error) {
      handleMutationError(error);
      throw error;
    } finally {
      setBusy(null);
    }
  }
  async function changeShopVisibility(enabled: boolean) {
    const current = dataRef.current;
    if (!current || busy) return;
    setBusy("commerce-visibility");
    try {
      const { state } = await api<{ state: CmsState }>("/api/admin/commerce-visibility", {
        method: "POST",
        body: JSON.stringify({ enabled, revision: current.state.revision }),
      });
      commitData({ ...dataRef.current!, state });
      if (contentRef.current)
        replaceContent(adoptAnswer(withCommerceVisibility(contentRef.current, enabled), state.draft));
      history.current.past = history.current.past.map(snapshot => withCommerceVisibility(snapshot, enabled));
      history.current.future = history.current.future.map(snapshot => withCommerceVisibility(snapshot, enabled));
      setConflict(false);
      toast(enabled ? "Der Shop ist jetzt online." : "Der Shop ist jetzt ausgeblendet.");
    } catch (error) {
      handleMutationError(error);
    } finally {
      setBusy(null);
    }
  }
  async function saveSettings(settings: SiteSettings) {
    const result = await api<{ settings: SiteSettings }>("/api/admin/settings", {
      method: "PUT",
      body: JSON.stringify({ settings }),
    });
    const previous = dataRef.current!;
    commitData({
      ...previous,
      settings: result.settings,
      system: { ...previous.system, smtp: result.settings.smtp.enabled && Boolean(result.settings.smtp.host) },
    });
    toast("Die Einstellungen wurden gespeichert.");
    return result.settings;
  }
  /** `settled`: the next step replaces the draft with the answer of the server, so nothing may be typed meanwhile. */
  async function persistBlogDraft(settled = false) {
    if (!unsaved()) return;
    const { collisions } = await storeDraft(clone(contentRef.current!));
    if (collisions.length)
      throw new ApiError("Der Entwurf wurde inzwischen geändert.", 409, undefined, { conflicts: collisions });
    if (settled && unsaved())
      throw new Error("Es gibt weitere Änderungen. Bitte speichern Sie den aktuellen Stand erneut.");
    setConflict(false);
  }
  async function saveBlog() {
    if (busy) return;
    setBusy("blog-save");
    try {
      await persistBlogDraft();
      confirmSaved();
    } catch (error) {
      handleMutationError(error);
      throw error;
    } finally {
      setBusy(null);
    }
  }
  async function blogAction(action: "publish" | "unpublish" | "delete" | "settings", id?: string) {
    if (busy) return;
    setBusy("blog");
    try {
      await persistBlogDraft(true);
      const sent = contentRef.current!;
      const result = await api<{ state: CmsState }>(`/api/admin/blog/${action}`, {
        method: "POST",
        body: JSON.stringify({ id, revision: dataRef.current!.state.revision }),
      });
      commitData({ ...dataRef.current!, state: result.state });
      // Whoever went on to another area writes there already, and a picture may have arrived in the post.
      replaceContent(keepWritten(sent, contentRef.current!, result.state.draft));
      history.current = { past: [], future: [] };
      setHistoryState({ undo: false, redo: false });
      setConflict(false);
      // The area shows the result where the person clicked; this is for people who listen.
      announce(
        adminText(
          action === "publish"
            ? "Der Beitrag wurde veröffentlicht."
            : action === "unpublish"
              ? "Der Beitrag ist jetzt ein Entwurf."
              : action === "delete"
                ? "Der Beitrag wurde gelöscht."
                : "Die Blog-Einstellungen wurden übernommen.",
        ),
      );
    } catch (error) {
      handleMutationError(error);
      throw error;
    } finally {
      setBusy(null);
    }
  }
  // Where the tour returns to when it ends; null keeps the area it ended in (a tour started from a visual guide).
  const tourOrigin = useRef<AdminView | null>(initialView);
  const [tourStart, setTourStart] = useState<GuideTourStep>();
  /** Opens the tour at its first step, or at `at` (a visual guide's "Im CMS zeigen"); `origin` is where it returns to. */
  function openTour(at?: GuideTourStep, origin: AdminView | null = view) {
    tourOrigin.current = origin;
    setTourStart(at);
    setTourOpen(true);
  }
  function startTour() {
    openTour();
  }
  function closeTour() {
    markBrowserTourComplete();
    setTourComplete(true);
    setTourOpen(false);
    if (tourOrigin.current) navigate(tourOrigin.current);
  }
  /** "Im CMS zeigen" of a visual guide: opens its area (and settings tab) and, where the guide names one, the live tour at that step. */
  function showGuideInCms(target: GuideTarget) {
    if (target.settings) setSettingsEntry(target.settings);
    if (!navigate(target.view)) return;
    if (target.settings) window.dispatchEvent(new CustomEvent("hp:tour-settings", { detail: target.settings }));
    if (target.tour) openTour(target.tour, null);
  }
  async function upload(file: File, alt = "") {
    // Every upload of the workspace ends here. The media manager has prepared the picture already (and shows that
    // step); any other caller gets the same preparation now.
    const form = new FormData();
    form.append("file", await prepareImageForUpload(file));
    form.append("alt", alt);
    const result = await api<{ asset: MediaAsset }>("/api/admin/media", { method: "POST", body: form });
    commitData({ ...dataRef.current!, media: [result.asset, ...dataRef.current!.media] });
    announce(adminText("„{p1}“ wurde hochgeladen.", { p1: file.name }));
    return result.asset;
  }
  async function updateMedia(asset: MediaAsset) {
    const result = await api<{ asset: MediaAsset }>("/api/admin/media", {
      method: "PATCH",
      body: JSON.stringify({ id: asset.id, alt: asset.alt, position: asset.position }),
    });
    commitData({
      ...dataRef.current!,
      media: dataRef.current!.media.map(item => (item.id === asset.id ? result.asset || asset : item)),
    });
    announce(adminText("Die Dateiangaben wurden gespeichert."));
  }
  async function deleteMedia(asset: MediaAsset) {
    if (JSON.stringify(contentRef.current).includes(asset.url))
      throw new Error(
        "Diese Datei wird im aktuellen Entwurf verwendet. Entfernen oder ersetzen Sie sie dort zuerst und speichern Sie den Entwurf.",
      );
    await api("/api/admin/media", { method: "DELETE", body: JSON.stringify({ id: asset.id }) });
    commitData({ ...dataRef.current!, media: dataRef.current!.media.filter(item => item.id !== asset.id) });
    announce(adminText("Die Datei wurde gelöscht."));
  }
  async function updateInquiry(inquiry: Inquiry, changes: { status?: Inquiry["status"]; note?: string }) {
    const result = await api<{ inquiry?: Inquiry }>("/api/admin/inquiries", {
      method: "PATCH",
      body: JSON.stringify({ id: inquiry.id, ...changes }),
    });
    commitData({
      ...dataRef.current!,
      inquiries: dataRef.current!.inquiries.map(item =>
        item.id === inquiry.id ? result.inquiry || { ...item, ...changes } : item,
      ),
    });
    announce(adminText(changes.note !== undefined ? "Die Notiz wurde gespeichert." : "Der Status wurde geändert."));
  }
  async function retryWithdrawal(id: string) {
    const result = await api<{ inquiry: Inquiry }>("/api/admin/inquiries/withdrawal-receipt", {
      method: "POST",
      body: JSON.stringify({ id }),
    });
    commitData({
      ...dataRef.current!,
      inquiries: dataRef.current!.inquiries.map(item => (item.id === id ? result.inquiry : item)),
    });
    if (result.inquiry.emailStatus !== "sent")
      throw new Error("Der Versand konnte noch nicht bestätigt werden. Prüfen Sie die SMTP-Einstellungen.");
    toast("Die Eingangsbestätigung wurde gesendet.");
  }
  async function deleteInquiry(inquiry: Inquiry) {
    await api("/api/admin/inquiries", { method: "DELETE", body: JSON.stringify({ id: inquiry.id }) });
    commitData({ ...dataRef.current!, inquiries: dataRef.current!.inquiries.filter(item => item.id !== inquiry.id) });
    announce(adminText("Die Anfrage wurde gelöscht."));
  }
  /** Every area is a step in the history of the browser: back leads to the area before, at the place it was left. */
  const fromHistory = useRef(false);
  const positions = useRef(new Map<AdminView, number>());
  function navigate(next: AdminView, after?: () => void, toolApproved = false) {
    if (!canOpenWorkspace(role, next)) return false;
    if (
      inquiryDirty &&
      view === "inquiries" &&
      next !== view &&
      !window.confirm(
        adminText("Die interne Notiz ist noch nicht gespeichert. Diesen Bereich verlassen und die Notiz verwerfen?"),
      )
    )
      return false;
    if (next === "social" && dataRef.current?.state.draft.config.modules?.socialStudio?.enabled !== true) return false;
    if (
      next === "planner" &&
      (!dataRef.current?.state.draft.config.modules?.socialPublishing?.enabled ||
        !dataRef.current?.state.draft.config.modules?.socialStudio?.enabled)
    )
      return false;
    if (next === "flyers" && dataRef.current?.state.draft.config.modules?.flyerStudio?.enabled !== true) return false;
    if (next === "presentations" && dataRef.current?.state.draft.config.modules?.presentationStudio?.enabled !== true)
      return false;
    if (
      !toolApproved &&
      presentationDirty &&
      view === "presentations" &&
      next !== view &&
      !window.confirm(
        adminText(
          "In der Präsentation gibt es Änderungen, die gerade gespeichert werden. Den Bereich trotzdem verlassen?",
        ),
      )
    )
      return false;
    if (
      !toolApproved &&
      flyerUnsaved === "failed" &&
      view === "flyers" &&
      next !== view &&
      !window.confirm(
        adminText(
          "Im Design Studio konnten die letzten Änderungen nicht gespeichert werden. Den Bereich trotzdem verlassen und diese Änderungen verwerfen?",
        ),
      )
    )
      return false;
    const toolGuard = view === "social" ? socialGuard.current : view === "planner" ? plannerGuard.current : null;
    if (next !== view && !toolApproved && toolGuard) {
      toolGuard(() => navigate(next, after, true));
      return false;
    }
    if (
      !toolApproved &&
      plannerDirty &&
      view === "planner" &&
      next !== view &&
      !window.confirm(
        adminText(
          "Im Post-Planer gibt es ungespeicherte Änderungen. Den Bereich verlassen und diese Änderungen verwerfen?",
        ),
      )
    )
      return false;
    if (
      !toolApproved &&
      socialDirty &&
      view === "social" &&
      next !== view &&
      !window.confirm(
        adminText(
          "Im Social-Studio gibt es ungespeicherte Änderungen. Möchten Sie diesen Bereich verlassen und die Änderungen verwerfen?",
        ),
      )
    )
      return false;
    if (
      settingsDirty &&
      (view === "settings" || view === "documents") &&
      next !== view &&
      !window.confirm(
        view === "documents"
          ? adminText("Die Vorlagen wurden noch nicht gespeichert. Den Bereich verlassen und die Änderungen verwerfen?")
          : adminText(
              "Die technischen Einstellungen wurden noch nicht gespeichert. Den Bereich verlassen und die Änderungen verwerfen?",
            ),
      )
    )
      return false;
    if (next === "coach" || next === "club") {
      const modules = dataRef.current?.state.draft.config.modules;
      const enabled = next === "coach" ? modules?.coachStudio?.enabled : modules?.clubManagement?.enabled;
      if (enabled !== true) return false;
      after?.();
      window.location.assign("/admin/" + next);
      return true;
    }
    if (next !== view) {
      setSettingsDirty(false);
      setSocialDirty(false);
      setPlannerDirty(false);
      positions.current.set(view, window.scrollY);
      if (!fromHistory.current) {
        // The design open in the Social Studio travels to the planner and back.
        const design = requestedSocialProject?.id;
        const context =
          design && (next === "social" || next === "planner")
            ? "?" + new URLSearchParams({ [next === "planner" ? "source" : "project"]: design })
            : "";
        window.history.pushState(null, "", viewAddress(next, { page: editorPageRef.current }) + context);
      }
    }
    setView(next);
    setMobileNav(false);
    after?.();
    return true;
  }
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  /**
   * "KI verbinden" from the Presentation Studio (guide card, both "Mit KI" dialogs, the studio): the studio saved first, so
   * leaving needs no further question. An optional anchor names a part of /admin/agents (#claude, #chatgpt, #gemini,
   * #copilot, #entwickler, #verbunden); the panel opens and scrolls to it once its data is there.
   */
  function openAgents(anchor?: string) {
    navigateRef.current(
      "agents",
      () => {
        window.history.replaceState(null, "", "/admin/agents" + (anchor ? "#" + encodeURIComponent(anchor) : ""));
      },
      true,
    );
  }
  const viewRef = useRef(view);
  viewRef.current = view;
  /**
   * Open one page in the editor: from the overview, the start view, the command line, the publication review or a new
   * page. The picture of the page that was clicked becomes the stage of the editor (`pageTransitionName`).
   */
  function openPage(pageId: string, options: { panel?: "page"; device?: PreviewDevice; sectionId?: string } = {}) {
    transition("cms-open", () => {
      historyMode.current = view === "editor" ? "push" : "replace";
      if (!navigate("editor")) {
        historyMode.current = "replace";
        return;
      }
      setEditorFocus({ pageId, ...options, id: crypto.randomUUID() });
      setEditorPage(pageId);
    });
  }
  /** "Alle Seiten" in the editor. The browser draft stays in the workspace; nothing is saved or discarded. */
  function showAllPages() {
    const current = editorPageRef.current;
    transition("cms-close", () => {
      if (navigate("pages") && current) setOverviewFocus({ pageId: current, id: crypto.randomUUID() });
    });
  }
  function createPage(page: PageContent) {
    const current = contentRef.current;
    if (!current) return;
    updateContent({ ...current, pages: [...current.pages, page] });
    openPage(page.id, { panel: "page" });
  }
  function deletePage(page: PageContent) {
    const current = contentRef.current;
    if (!current) return;
    const index = current.pages.findIndex(candidate => candidate.id === page.id);
    if (index < 0) return;
    updateContent({ ...current, pages: current.pages.filter(candidate => candidate.id !== page.id) });
    toast([{ message: "„{p1}“ wurde aus dem Entwurf gelöscht.", values: { p1: page.title } }], false, {
      label: "Rückgängig",
      run: () => {
        const now = contentRef.current;
        if (!now || now.pages.some(candidate => candidate.id === page.id)) return;
        const pages = [...now.pages];
        pages.splice(Math.min(index, pages.length), 0, page);
        updateContent({ ...now, pages });
      },
    });
  }
  // The address follows the open page, so a reload or a shared link lands in the same place.
  useEffect(() => {
    if (view !== "editor") return;
    if (editorPage) rememberPage(editorPage);
    const target = viewAddress("editor", { page: editorPage });
    const mode = historyMode.current;
    historyMode.current = "replace";
    if (window.location.pathname + window.location.search === target) return;
    if (mode === "push") window.history.pushState(null, "", target);
    else window.history.replaceState(null, "", target);
  }, [view, editorPage]);
  // A new area starts at its top, the one behind the back button where it was left.
  const shownView = useRef(view);
  useEffect(() => {
    if (shownView.current === view) return;
    shownView.current = view;
    window.scrollTo({ top: fromHistory.current ? (positions.current.get(view) ?? 0) : 0, behavior: "instant" });
    fromHistory.current = false;
  }, [view]);
  // The address on the screen, for a step back that somebody takes back.
  const address = useRef("");
  useEffect(() => {
    address.current = window.location.pathname + window.location.search + window.location.hash;
  });
  // Back and forward of the browser, the back gesture of a phone.
  useEffect(() => {
    const stay = () => window.history.pushState(null, "", address.current);
    const place = () => viewFromAddress(window.location.pathname, window.location.search, workspaceHome(role));
    // What lies above the view closes first (Android does this on its own). The step is taken back before any area
    // hears of it: the message or the picture below stays open.
    const closeAbove = (event: PopStateEvent) => {
      if (!place() || !closeTopLayer()) return;
      event.stopImmediatePropagation();
      stay();
    };
    const onPopState = () => {
      const target = place();
      if (!target) return;
      // An inline text edit commits on blur; do that before the editor closes.
      const active = document.activeElement;
      if (active instanceof HTMLElement && active.isContentEditable) active.blur();
      const from = viewRef.current,
        previousPage = editorPageRef.current;
      const change = () => {
        fromHistory.current = target.view !== from;
        if (!navigateRef.current(target.view)) {
          fromHistory.current = false;
          stay();
          return;
        }
        if (target.view === "editor" && target.page) {
          setEditorFocus({ pageId: target.page, sectionId: target.section, id: crypto.randomUUID() });
          setEditorPage(target.page);
        }
        if (target.view === "settings" && target.tab) {
          const tab = settingTabs.find(candidate => candidate.id === target.tab)?.id;
          if (tab) setSettingsEntry(tab);
        }
        if (target.view === "pages" && from === "editor" && previousPage)
          setOverviewFocus({ pageId: previousPage, id: crypto.randomUUID() });
      };
      if (from === "editor" && target.view !== "editor") transition("cms-close", change);
      else change();
    };
    window.addEventListener("popstate", closeAbove, true);
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("popstate", closeAbove, true);
      window.removeEventListener("popstate", onPopState);
    };
  }, [role]);
  function assistantNavigate(id: AssistantActionId) {
    navigate(
      id === "pages"
        ? "editor"
        : id === "shop"
          ? "commerce"
          : id === "social"
            ? dataRef.current?.state.draft.config.modules?.socialPublishing?.enabled
              ? "planner"
              : "settings"
            : id,
    );
  }
  async function logout(toolApproved = false) {
    const toolGuard = view === "social" ? socialGuard.current : view === "planner" ? plannerGuard.current : null;
    if (!toolApproved && toolGuard) {
      toolGuard(() => void logout(true));
      return;
    }
    if (
      (dirty ||
        inquiryDirty ||
        settingsDirty ||
        flyerUnsaved !== null ||
        (!toolApproved && (socialDirty || plannerDirty))) &&
      !window.confirm(
        adminText(
          "Es gibt ungespeicherte Änderungen. Möchten Sie sich trotzdem abmelden und diese Änderungen verwerfen?",
        ),
      )
    )
      return;
    setBusy("logout");
    try {
      await api("/api/admin/logout", { method: "POST", body: "{}" });
      allowedLeave.current = true;
      window.location.assign("/admin/login");
    } catch (error) {
      toast(errorMessage(error), true);
      setBusy(null);
    }
  }
  busyRef.current = busy;
  const otherDirtyRef = useRef(false);
  otherDirtyRef.current = settingsDirty || inquiryDirty || socialDirty || plannerDirty;
  // An expired session opens a sign-in dialog; the interrupted request continues afterwards.
  useEffect(() => {
    adminSession.register(() => new Promise<boolean>(resolve => setReauth({ resolve })));
    return () => adminSession.register(null);
  }, []);
  // Unsaved changes get a browser-local recovery copy (removed after saving).
  useEffect(() => {
    if (!content || !data || recovery) return;
    const write = () => {
      try {
        if (!dirty) return window.localStorage.removeItem(DRAFT_RECOVERY_KEY);
        const store = (base: DraftSignatures | null) =>
          window.localStorage.setItem(
            DRAFT_RECOVERY_KEY,
            JSON.stringify(recoveryRecord(content, data.state.revision, new Date(), base)),
          );
        try {
          // With the base of the next save the copy can be merged later, like a save (src/lib/draft-recovery.ts).
          store(baseRef.current);
        } catch {
          store(null);
        }
      } catch {
        /* Quota or privacy mode: the in-memory draft and the unload warning remain. */
      }
    };
    const timer = setTimeout(write, dirty ? 500 : 0);
    // Leaving or reloading right after a change still keeps the copy.
    window.addEventListener("pagehide", write);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pagehide", write);
    };
  }, [content, data, dirty, recovery]);
  useEffect(() => {
    if (saveError) setSaveError(false);
  }, [content]); // eslint-disable-line react-hooks/exhaustive-deps
  // Returning to the tab checks the saved revision once (no polling). Another tab or person may have saved meanwhile.
  useEffect(() => {
    let last = 0;
    async function check() {
      if (document.visibilityState !== "visible" || !dataRef.current || busyRef.current || Date.now() - last < 8000)
        return;
      last = Date.now();
      try {
        const stamp = await api<{ revision: number }>("/api/admin/revision");
        const current = dataRef.current;
        if (!current || busyRef.current || stamp.revision === current.state.revision) return;
        // Unsaved settings, notes or Studio work stay untouched; the save itself still detects the conflict.
        if (otherDirtyRef.current) return;
        const editing = document.activeElement instanceof HTMLElement && document.activeElement.isContentEditable;
        // Unsaved work is no conflict yet: the next save merges what the other side stored and names real collisions.
        if (unsaved() || editing) return;
        const version = dataVersion.current;
        const next = await api<AdminBootstrap>("/api/admin/bootstrap");
        // Any save, note or upload while loading wins; the next return to the tab checks again.
        if (version !== dataVersion.current || busyRef.current || unsaved()) return;
        commitData(next);
        replaceContent(clone(next.state.draft));
        history.current = { past: [], future: [] };
        setHistoryState({ undo: false, redo: false });
        setConflict(false);
        toast("Der Entwurf wurde in einem anderen Fenster gespeichert. Sie sehen jetzt den aktuellen Stand.");
      } catch {
        /* A failed check is retried at the next return to the tab. */
      }
    }
    const onVisible = () => {
      void check();
    };
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [commitData, toast, unsaved]);
  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (!allowedLeave.current && (dirty || inquiryDirty || settingsDirty || socialDirty || plannerDirty)) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty, inquiryDirty, settingsDirty, socialDirty, plannerDirty]);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (
        view === "social" ||
        view === "planner" ||
        view === "flyers" ||
        view === "presentations" ||
        !(event.ctrlKey || event.metaKey)
      )
        return;
      const target = event.target as HTMLElement;
      const typing =
        target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target.isContentEditable;
      if (event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (unsaved()) void saveDraft();
      }
      if (!typing && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  });
  const brandKey = JSON.stringify(cmsBrand(content?.config));
  const titleKey = JSON.stringify(cmsTitleVariables(content?.config));
  const accentStyle = useMemo(
    () =>
      ({
        ...cmsAccentVariables(deriveCmsAccent(JSON.parse(brandKey) as CmsBrand)),
        ...(JSON.parse(titleKey) as Record<string, string>),
      }) as CSSProperties,
    [brandKey, titleKey],
  );
  // Large tool areas keep their light design; the core workspace follows the chosen appearance.
  const lightOnly = ![
    "dashboard",
    "pages",
    "editor",
    "design",
    "media",
    "inquiries",
    "settings",
    "help",
    "blog",
    "templates",
    "account",
    "team",
    "agents",
    "security",
    "documents",
    "newsletter",
    "analytics",
    "social",
    "planner",
    "flyers",
    "presentations",
    "appointments",
    "reservations",
    "restaurant-menu",
    "commerce",
  ].includes(view);
  const effectiveScheme = lightOnly ? "light" : scheme;
  // The numbers in the frame follow a moment after typing, so typing never waits for them.
  const settled = useDeferredValue(content) ?? content;
  const cmsState = data?.state;
  const unsavedChanges = useMemo(
    () => (cmsState && settled ? contentChanges(cmsState.draft, settled).length : 0),
    [cmsState, settled],
  );
  const waitingChanges = useMemo(
    () => (cmsState && settled ? publicationList(cmsState.published, settled).length : 0),
    [cmsState, settled],
  );
  const loaded = Boolean(data && content);
  useFrameColour(accentStyle, effectiveScheme, loaded);
  const editorLayout = editorViews.includes(view);
  const frameClass = `cms-root cms-app cms-app--saas cms-app--glass${editorLayout ? " cms-app--editor" : ""}${focusMode ? " cms-app--focus" : ""}`;
  const openSearch = () => window.dispatchEvent(new Event("cms:open-search"));
  const openNavigation = (trigger: HTMLButtonElement) => {
    navOpener.current = trigger;
    setMobileNav(true);
  };
  /** What stands on the frame for these areas; the same before and after the draft has arrived. */
  function frameFor(areas: readonly Area[], site: { name: string; url?: string; person?: string }, unread = 0) {
    const entry = (id: AdminView) => areas.find(item => item.id === id);
    // Staff without settings see their own access as an entry of its own.
    const current = entry(navigationEntry(view)) ? navigationEntry(view) : view;
    const brand: BrandMenuProps = {
      name: site.name,
      address: siteHost(site.url),
      person: site.person || adminText("Angemeldet als Inhaber"),
      access: owner ? adminText("Inhaber-Zugang") : adminText("Team-Zugang"),
      scheme,
      leaving: busy === "logout",
      onAccount: owner
        ? () => navigate("settings", () => setSettingsEntry("security"))
        : canOpenWorkspace(role, "account")
          ? () => navigate("account")
          : undefined,
      onTour: startTour,
      onLogout: () => void logout(),
    };
    // Settings and Help stand at the foot of the rail; staff without settings find their own access there.
    const foot = [entry("settings") ?? entry("account"), entry("help")].flatMap(item =>
      item
        ? [{ ...item, help: item.id === "help" ? "header-help" : undefined, open: () => void navigate(item.id) }]
        : [],
    );
    const dock = (
      owner
        ? (["dashboard", "pages", "inquiries"] as const)
        : (["pages", "blog", "media", "commerce", "account", "help"] as const)
    )
      .flatMap(id => entry(id) ?? [])
      .slice(0, 3)
      .map(item => ({
        ...item,
        // Four names fit side by side at 320 px as long as none is longer than "Anfragen".
        label: item.id === "account" ? adminText("Zugang") : item.label,
        count: item.id === "inquiries" ? unread : undefined,
        current: current === item.id,
        open: () => void navigate(item.id),
      }));
    return { entry, current, brand, foot, dock };
  }
  if (!data || !content) {
    // The finished frame from the first picture on (workspace-opening.tsx), without numbers. Areas can already be
    // chosen; bar and dock of the phone wait with everybody else.
    const areas = nav
      .filter(item => opening?.areas.includes(item.id))
      .map(item => ({ ...item, label: adminText(item.label) }));
    const { current, brand, foot, dock } = frameFor(areas, {
      name: opening?.name ?? "",
      url: opening?.siteUrl,
      person: opening?.person,
    });
    const publish = <PublishControl status={{ kind: "opening" }} />;
    return (
      <div className={frameClass} data-scheme={effectiveScheme} data-view={view} aria-busy={!loadingError}>
        <WorkspaceRail
          ref={sidebarRef}
          brand={brand}
          drawer={drawerMode}
          open={false}
          inert={drawerMode}
          navigation={<WorkspaceNavigation items={areas} view={current} onNavigate={navigate} language={language} />}
          foot={foot}
          current={current}
          publish={publish}
          onSearch={editorLayout ? openSearch : undefined}
          onClose={() => setMobileNav(false)}
          dragHandlers={{}}
        />
        {!focusMode && (
          <WorkspaceTopbar name={brand.name} open={false} onOpen={openNavigation} publish={publish} inert />
        )}
        <div className="cms-workspace">
          <main id="cms-main" className={`cms-main${editorLayout ? " cms-main--editor" : ""}`} tabIndex={-1}>
            {loadingError ? (
              <section className="cms-empty">
                <h1>{adminText("Die Verwaltung konnte nicht geladen werden.")}</h1>
                <Notice tone="error">{adminText(loadingError)}</Notice>
                <Button onClick={() => window.location.reload()}>
                  <RefreshCw size={16} />
                  {adminText("Erneut laden")}
                </Button>
                <a href="/" className="cms-text-link">
                  {adminText("Zur Website")}
                </a>
              </section>
            ) : (
              <Opening shape={view === "dashboard" ? "start" : undefined}>
                <h1 className="cms-visually-hidden">{adminText(viewLabel(view))}</h1>
                <p data-late="" role="status">
                  {adminText("Verwaltung wird geladen …")}
                </p>
              </Opening>
            )}
          </main>
        </div>
        {!focusMode && (
          <>
            <CommandLine inert />
            <WorkspaceDock items={dock} moreOpen={false} onMore={openNavigation} onSearch={openSearch} inert />
          </>
        )}
      </div>
    );
  }
  const newInquiries = data.inquiries.filter(item => item.status === "new").length;
  const aiEnabled = owner && data.state.draft.config.modules?.aiAssistant?.enabled === true;
  const clubEnabled = owner && data.state.draft.config.modules?.clubManagement?.enabled === true;
  const socialEnabled = owner && data.state.draft.config.modules?.socialStudio?.enabled === true;
  const publishingEnabled = socialEnabled && data.state.draft.config.modules?.socialPublishing?.enabled === true;
  // The saved draft switches the Design Studio on (the API checks the same); owners and the editorial team use it.
  const flyersEnabled = (owner || role === "editor") && data.state.draft.config.modules?.flyerStudio?.enabled === true;
  // The Presentation Studio follows the same rule; rights per presentation are checked by its API.
  const presentationsEnabled =
    (owner || role === "editor") && data.state.draft.config.modules?.presentationStudio?.enabled === true;
  const restaurantMenu = content.config.modules?.restaurantMenu;
  const reservations = content.config.modules?.reservations;
  const hospitalityActions: DraftActions = {
    dirty,
    busy,
    onSave: saveDraft,
    onPublish: owner ? publish : undefined,
    undo,
    redo,
    canUndo: historyState.undo,
    canRedo: historyState.redo,
  };
  const visibleNav = nav
    .filter(item => workspaceViewVisible(role, item.id, content.config.modules, data.state.draft.config.modules))
    .map(item => ({ ...item, label: adminText(item.label) }));
  /** One area of the settings; with `field` the cursor stands in that field. */
  function openSettings(tab: SettingTab, field?: { id: string; label: string }) {
    setSettingsEntry(tab);
    if (!navigate("settings")) return;
    window.dispatchEvent(new CustomEvent("hp:tour-settings", { detail: tab }));
    if (field) reachField(field);
    else reachView();
  }
  /** One post on its sheet. The area reads its address when it opens (area/use-step.ts). */
  function openPost(id: string) {
    const address = viewAddress("blog") + "&post=" + encodeURIComponent(id);
    if (view === "blog") {
      window.history.pushState(null, "", address);
      window.dispatchEvent(new PopStateEvent("popstate"));
    } else navigate("blog", () => window.history.replaceState(null, "", address));
  }
  /** One message, opened in the inbox. */
  function openInquiry(id: string) {
    const show = () => setInquiryRequest({ id, requestId: crypto.randomUUID() });
    if (view === "inquiries") show();
    else navigate("inquiries", show);
  }
  /** An address from an answer of the assistant: a place in the workspace, or a document in a tab of its own. */
  function openAddress(href: string) {
    const url = new URL(href, window.location.origin);
    const place =
      url.origin === window.location.origin ? viewFromAddress(url.pathname, url.search, "dashboard") : undefined;
    if (!place) window.open(url, "_blank", "noopener");
    else if (place.view === "editor" && place.page) openPage(place.page, { sectionId: place.section });
    else if (navigate(place.view === "editor" ? "pages" : place.view)) reachView();
  }
  const assistant: AssistantAccess | undefined = owner
    ? {
        about: adminText(
          aiEnabled ? "Hilfe zum CMS, Texte und neue Seiten" : "Zahlen und offene Punkte aus Ihrem Arbeitsbereich",
        ),
        enabled: aiEnabled,
        openSetup: () => openSettings("modules", { id: "aiAssistant", label: "KI-Assistent" }),
        unsaved: dirty,
        context: {
          brandName: content.config.name,
          pageTitle: viewLabel(view),
          addressing: content.config.modules?.creator?.enabled ? "du" : "sie",
          pageList: content.pages.map(({ title, slug }) => ({ title, slug })),
          draftToken: assistantDraft.current.token,
          helpTopic:
            view === "inquiries" ? "inquiries" : view === "commerce" ? "shop" : view === "planner" ? "social" : "cms",
        },
        open: openAddress,
        createPage: (plan, captured, applyAssistantPagePlan) => {
          if (busy) return "Bitte warten Sie, bis der aktuelle CMS-Vorgang abgeschlossen ist.";
          const current = contentRef.current;
          if (!current || !equal(assistantDraft.current.content, current))
            return "Der Entwurf wurde inzwischen geändert. Bitte erstellen Sie einen neuen Vorschlag.";
          const next = applyAssistantPagePlan(current, plan, captured, assistantDraft.current.token);
          updateContent(next.content);
          openPage(next.page.id);
          toast([{ message: "„{p1}“ liegt als Entwurf bereit.", values: { p1: next.page.title } }], false, {
            label: "Rückgängig",
            run: () => {
              const now = contentRef.current;
              if (!now) return;
              // In one step, so the editor never looks for the page that is gone.
              transition("cms-close", () => {
                if (viewRef.current === "editor") navigateRef.current("pages");
                updateContent({ ...now, pages: now.pages.filter(page => page.id !== next.page.id) });
              });
            },
          });
        },
        createPost: socialEnabled
          ? post => {
              setAssistantPost({ id: crypto.randomUUID(), post });
              navigate("social");
            }
          : undefined,
        onChanged: () => void refreshWorkspace(),
      }
    : undefined;
  /** Details of the website changed in the command panel. They wait in the draft like every other change. */
  function changeDetails(values: Partial<SiteConfig>, label: string) {
    const current = contentRef.current;
    if (!current) return;
    const before = Object.fromEntries(Object.keys(values).map(key => [key, current.config[key as keyof SiteConfig]]));
    updateContent({ ...current, config: { ...current.config, ...values } });
    toast([{ message: "{p1} geändert.", values: { p1: label } }], false, {
      label: "Rückgängig",
      run: () => {
        const now = contentRef.current;
        if (now) updateContent({ ...now, config: { ...now.config, ...before } });
      },
    });
  }
  /** A section chosen in the command panel: the page opens with the new section in view. */
  function insertSection(pageId: string, section: Section, index: number, name: string) {
    const withPage = (change: (sections: Section[]) => Section[]) => {
      const now = contentRef.current;
      if (now)
        updateContent({
          ...now,
          pages: now.pages.map(page => (page.id === pageId ? { ...page, sections: change(page.sections) } : page)),
        });
    };
    withPage(sections => [...sections.slice(0, index), section, ...sections.slice(index)]);
    openPage(pageId, { sectionId: section.id });
    toast([{ message: "„{p1}“ eingefügt.", values: { p1: name } }], false, {
      label: "Rückgängig",
      run: () => withPage(sections => sections.filter(entry => entry.id !== section.id)),
    });
  }
  /** New sections go to the page somebody works on, otherwise to the home page. */
  const insertPage =
    content.pages.find(page => page.id === editorPage) ??
    content.pages.find(page => page.slug === "") ??
    content.pages[0];
  /** Everything the command line finds and does; put together when it opens (command/commands.ts). */
  const commands = (): WorkspaceCommand[] => [
    ...(owner && (dirty || pending)
      ? [
          {
            id: "action:publish",
            label: adminText("Veröffentlichen"),
            group: "action",
            terms: "online stellen live freigeben publizieren publish go live",
            hint: adminText("Zeigt zuerst, was online geht."),
            icon: ArrowUp,
            run: () => void publish(),
          },
        ]
      : []),
    ...(dirty
      ? [
          {
            id: "action:save",
            label: adminText("Entwurf sichern"),
            group: "action",
            terms: "speichern sichern save draft",
            hint: adminText("Besucher sehen davon noch nichts."),
            icon: Check,
            run: () => void saveDraft(),
          },
        ]
      : []),
    ...(canOpenWorkspace(role, "editor")
      ? [
          {
            id: "action:new-page",
            label: adminText("Neue Seite"),
            group: "action",
            terms: "seite anlegen erstellen hinzufügen unterseite landingpage new page create add",
            hint: adminText("Mit einem Vorschlag oder leer beginnen"),
            icon: FilePlus2,
            run: () => {
              if (navigate("pages")) reachButton('[data-help="page-overview-tools"] .cms-button--primary');
            },
          },
        ]
      : []),
    ...(visibleNav.some(item => item.id === "blog")
      ? [
          {
            id: "action:new-post",
            label: adminText("Neuer Beitrag"),
            group: "action",
            terms: "beitrag schreiben artikel news blog verfassen anlegen new post write",
            hint: adminText("Öffnet ein leeres Blatt"),
            icon: PenLine,
            run: () => {
              if (navigate("blog")) reachButton('[data-help="blog-create"]');
            },
          },
        ]
      : []),
    ...(visibleNav.some(item => item.id === "media")
      ? [
          {
            id: "action:upload",
            label: adminText("Bilder hochladen"),
            group: "action",
            terms: "foto bild datei logo hinzufügen upload picture photo image",
            hint: adminText("Von diesem Gerät in Ihre Medien"),
            icon: Upload,
            run: () => {
              if (navigate("media")) reachButton('[data-help="media-upload"]');
            },
          },
        ]
      : []),
    ...(presentationsEnabled
      ? [
          {
            id: "presentations:new",
            label: adminText("Neue Präsentation erstellen"),
            group: "action",
            terms: "präsentation folien vortrag pitch keynote powerpoint pptx pdf präsentieren slides deck",
            hint: adminText("Präsentationen"),
            icon: Presentation,
            run: () => {
              if (navigate("presentations")) setPresentationCreateRequest(crypto.randomUUID());
            },
          },
        ]
      : []),
    ...(flyersEnabled
      ? [
          {
            id: "flyers:new",
            label: adminText("Neues Design gestalten"),
            group: "action",
            terms:
              "design studio canva flyer falzflyer aushang plakat postkarte druck pdf vorlage social post story reel video instagram tiktok präsentation",
            hint: adminText("Design Studio"),
            icon: PencilRuler,
            run: () => {
              if (navigate("flyers")) setFlyerCreateRequest(crypto.randomUUID());
            },
          },
        ]
      : []),
    {
      id: "action:visit",
      label: adminText("Website ansehen"),
      group: "action",
      terms: "live besuchen öffnen vorschau view visit site",
      hint: siteHost(data.settings?.siteUrl) || adminText("Die veröffentlichte Fassung"),
      icon: ArrowUpRight,
      run: () => void window.open("/", "_blank", "noopener"),
    },
    ...(["light", "dark", "auto"] as const)
      .filter(value => value !== scheme)
      .map(value => ({
        id: "action:scheme-" + value,
        label: adminText(
          { light: "Helle Darstellung", dark: "Dunkle Darstellung", auto: "Darstellung wie das Gerät" }[value],
        ),
        group: "action",
        terms: "hell dunkel nachtmodus farbschema dark light mode theme appearance",
        hint: adminText("Nur für die Verwaltung in diesem Browser"),
        icon: { light: Sun, dark: Moon, auto: SunMoon }[value],
        rank: 0.5,
        run: () => writeCmsScheme(value),
      })),
    {
      id: "action:tour",
      label: adminText("Rundgang starten"),
      group: "action",
      terms: "hilfe einführung anleitung erklärung tour guide",
      hint: adminText("Das CMS in einer Minute"),
      icon: Compass,
      rank: 0.5,
      run: startTour,
    },
    {
      id: "action:logout",
      label: adminText("Abmelden"),
      group: "action",
      terms: "ausloggen logout sign out",
      hint: brand.person,
      icon: LogOut,
      rank: 0.5,
      run: () => void logout(),
    },
    ...visibleNav.map(item => ({
      id: "area:" + item.id,
      label: item.label,
      group: "area",
      terms: areaWords[item.id].terms,
      hint: adminText(areaWords[item.id].about),
      icon: item.icon,
      rank: -0.1,
      run: () => {
        if (navigate(item.id)) reachView();
      },
    })),
    ...(visibleNav.some(item => item.id === "design")
      ? (["colors", "fonts", "logo"] as const).map(panel => ({
          id: "design:" + panel,
          label: adminText({ colors: "Farben", fonts: "Schrift", logo: "Logo" }[panel]),
          group: "settings",
          terms: {
            colors: "markenfarbe hauptfarbe akzentfarbe farbe colour color brand",
            fonts: "schriftart typografie überschriften font typeface",
            logo: "bildmarke favicon symbol icon marke",
          }[panel],
          hint: adminText("Design"),
          icon: Palette,
          rank: -0.2,
          run: () => {
            if (navigate("design")) reachButton("#cms-design-tab-" + panel);
          },
        }))
      : []),
    ...(owner
      ? [
          ...settingCommands({
            config: content.config,
            siteUrl: data.settings?.siteUrl,
            tabs: settingTabs,
            t: adminText,
            open: openSettings,
            change: changeDetails,
          }),
          ...settingTabs.map(tab => ({
            id: "settings:" + tab.id,
            label: adminText(tab.title),
            group: "settings",
            terms: settingAreaTerms(tab.id) + " einstellungen settings",
            hint: adminText("Einstellungen"),
            icon: SlidersHorizontal,
            run: () => openSettings(tab.id),
          })),
        ]
      : []),
    ...(canOpenWorkspace(role, "editor")
      ? [
          ...content.pages.map(page => ({
            id: "page:" + page.id,
            label: page.title,
            group: "page",
            terms: "/" + page.slug + " " + page.seo.title,
            hint: "/" + page.slug,
            icon: pageIcon,
            picture: { pageId: page.id },
            run: () => openPage(page.id),
          })),
          ...sectionCommands(content.pages, adminText, (pageId, sectionId) => openPage(pageId, { sectionId })),
        ]
      : []),
    ...(visibleNav.some(item => item.id === "blog") ? postCommands(content.posts, adminText, openPost) : []),
    ...(visibleNav.some(item => item.id === "inquiries")
      ? inquiryCommands(data.inquiries, adminText, value => shortTime(value, language), openInquiry)
      : []),
  ];
  // The tour and Help also know the editor, which is reached through the page overview.
  const availableViews: AdminView[] = [
    ...visibleNav.map(item => item.id),
    ...(visibleNav.some(item => item.id === "pages") ? ["editor" as const] : []),
  ];
  const pending = !data.state.publishedAt || somethingToPublish(data.state.draft, data.state.published);
  const publishStatus: PublishStatus =
    busy === "publish"
      ? { kind: "publishing" }
      : justPublished
        ? { kind: "published" }
        : busy === "save" || busy === "blog-save"
          ? { kind: "saving", count: data.state.publishedAt ? waitingChanges : 0 }
          : dirty || pending
            ? {
                kind: "waiting",
                count: data.state.publishedAt ? waitingChanges : 0,
                unsaved: dirty ? Math.max(1, unsavedChanges) : 0,
                saved: justSaved,
              }
            : { kind: "online" };
  const publishControl = () => (
    <PublishControl
      status={publishStatus}
      onPublish={owner ? () => void publish() : undefined}
      onSave={() => void saveDraft()}
    />
  );
  const { entry, current, brand, foot, dock } = frameFor(
    visibleNav,
    { name: content.config.name, url: data.settings?.siteUrl, person: data.account?.name },
    newInquiries,
  );
  // Views that share one entry of the navigation stand side by side above their content.
  const familyTabs = (family: keyof typeof viewFamilies, label: string) => (
    <AreaTabs
      label={label}
      items={viewFamilies[family].flatMap(id => {
        const item = entry(id);
        return item ? [{ id: item.id, label: id === "pages" ? adminText("Seiten") : item.label }] : [];
      })}
      view={view}
      onNavigate={navigate}
    />
  );
  const inSettings = viewFamily(view) === viewFamilies.settings;
  return (
    <CreatorLibraryContext.Provider value={content.config.modules?.creator?.enabled === true}>
      <CommerceLibraryContext.Provider value={Boolean(content.config.modules?.commerce)}>
        <Scroll3dLibraryContext.Provider value={content.config.modules?.scroll3d?.enabled === true}>
          <HospitalityLibraryContext.Provider value={content.config.modules}>
            <AdminLinkProvider content={content}>
              <div className={frameClass} data-scheme={effectiveScheme} data-view={view} style={accentStyle}>
                <a href="#cms-main" className="cms-skip-link" inert={drawerOpen || tourOpen}>
                  {adminText("Zum Inhalt springen")}
                </a>
                {drawerOpen && (
                  <button
                    className="cms-layer-backdrop"
                    type="button"
                    tabIndex={-1}
                    aria-hidden="true"
                    aria-label={adminText("Menü schließen")}
                    onClick={() => setMobileNav(false)}
                  />
                )}
                <WorkspaceRail
                  ref={sidebarRef}
                  brand={brand}
                  drawer={drawerMode}
                  open={drawerOpen}
                  inert={tourOpen || (drawerMode && !mobileNav)}
                  navigation={
                    <WorkspaceNavigation
                      items={visibleNav}
                      view={current}
                      onNavigate={navigate}
                      language={language}
                      newInquiries={newInquiries}
                    />
                  }
                  foot={foot}
                  current={current}
                  publish={publishControl()}
                  onSearch={editorLayout ? openSearch : undefined}
                  onClose={() => setMobileNav(false)}
                  dragHandlers={drawerGesture.handlers}
                />
                {publicationReview && owner && (
                  <PublicationReview
                    state={data.state}
                    t={adminText}
                    pathFor={(page, snapshot) => publishedPagePath(page.slug, hasBilingualHomepage(snapshot.pages))}
                    siteUrl={data.settings?.siteUrl}
                    busy={busy === "publish"}
                    done={publicationDone}
                    error={publicationError}
                    onReload={() => window.location.reload()}
                    onClose={() => setPublicationReview(false)}
                    onConfirm={() => void confirmPublication()}
                    onPreview={(pageId, device, sectionId) => {
                      setPublicationReview(false);
                      if (pageId) openPage(pageId, { device, sectionId });
                      else navigate("editor", () => setEditorFocus({ device, id: crypto.randomUUID() }));
                    }}
                    onOpenSettings={area => {
                      setPublicationReview(false);
                      if (area === "design") navigate("design");
                      else openSettings(area);
                    }}
                  />
                )}
                {mobileViewport && !focusMode && (
                  <WorkspaceTopbar
                    name={brand.name}
                    inert={tourOpen || drawerOpen}
                    open={drawerOpen}
                    onOpen={openNavigation}
                    publish={publishControl()}
                  />
                )}
                <div className="cms-workspace" inert={tourOpen || drawerOpen}>
                  {recovery && (
                    <DraftRecoveryStrip
                      kind={recovery.kind}
                      savedAt={recovery.record.savedAt}
                      onContinue={() => {
                        // Like a save: changes stored elsewhere since stay, colliding parts ask for a choice.
                        const restored = restoreRecovery(recovery.record, data.state.draft);
                        if (restored.base) baseRef.current = restored.base;
                        updateContent(clone(restored.content));
                        setRecovery(null);
                        navigate("editor");
                        if (restored.conflicts.length) showCollisions(restored.conflicts);
                        else toast("Ihre Änderungen sind wieder da. Sichern Sie den Entwurf, damit sie bleiben.");
                      }}
                      onExport={() => downloadBrowserDraft(recovery.record.content)}
                      onDiscard={() => {
                        const keep = (record?: string) => {
                          try {
                            if (record) window.localStorage.setItem(DRAFT_RECOVERY_KEY, record);
                            else window.localStorage.removeItem(DRAFT_RECOVERY_KEY);
                          } catch {
                            /* storage blocked */
                          }
                        };
                        keep();
                        setRecovery(null);
                        toast("Der ältere Stand auf diesem Gerät ist verworfen.", false, {
                          label: "Rückgängig",
                          run: () => {
                            keep(JSON.stringify(recovery.record));
                            setRecovery(recovery);
                          },
                        });
                      }}
                    />
                  )}
                  {conflict && (
                    <DraftConflictNotice
                      conflicts={conflictParts}
                      busy={Boolean(busy)}
                      onBackup={() => downloadBrowserDraft(contentRef.current ?? content)}
                      onSync={prefer => void syncDraft(prefer)}
                    />
                  )}
                  <main id="cms-main" className={`cms-main${editorLayout ? " cms-main--editor" : ""}`} tabIndex={-1}>
                    <SiteContentProvider content={content} published={data.state.published} openPage={openPage}>
                      {inSettings && (
                        <div className="cms-family">
                          {familyTabs("settings", adminText("Einstellungen und Zugänge"))}
                        </div>
                      )}
                      {view === "dashboard" && (
                        <Dashboard
                          status={publishStatus}
                          tourComplete={tourComplete}
                          onOpenPage={openPage}
                          onOpenInquiry={openInquiry}
                          onOpenSettings={tab => navigate("settings", () => setSettingsEntry(tab))}
                          onSave={() => void saveDraft()}
                          onReview={owner ? () => void publish() : undefined}
                          onSkipTour={() => {
                            markBrowserTourComplete();
                            setTourComplete(true);
                          }}
                          onOperation={action => {
                            if (action === "email") {
                              setSettingsEntry("email");
                              navigate("settings");
                            } else if (action === "channels")
                              navigate("planner", () => setConnectionRequest(crypto.randomUUID()));
                            else navigate(action);
                          }}
                          onStartTour={startTour}
                          data={data}
                          content={content}
                          onNavigate={navigate}
                        />
                      )}
                      {view === "design" && (
                        <DesignStudio
                          content={content}
                          media={data.media}
                          onUpload={upload}
                          onChange={updateContent}
                          dirty={dirty}
                          busy={busy}
                          pending={pending}
                          onSave={saveDraft}
                          onPublish={owner ? publish : undefined}
                          undo={undo}
                          redo={redo}
                          canUndo={historyState.undo}
                          canRedo={historyState.redo}
                          cmsState={data.state}
                          publishStatus={publishStatus}
                          onBack={() => navigate("pages")}
                          onOpenMenu={openNavigation}
                          menuOpen={drawerOpen}
                        />
                      )}
                      {view === "pages" && (
                        <PageOverview
                          content={content}
                          cmsState={data.state}
                          dirty={dirty}
                          busy={busy}
                          state={overviewState}
                          onStateChange={setOverviewState}
                          returnFocus={overviewFocus}
                          onOpen={(pageId, panel) => openPage(pageId, { panel })}
                          onCreate={createPage}
                          onDelete={deletePage}
                          onPublish={owner ? () => void publish() : undefined}
                          onChange={updateContent}
                          pending={pending}
                          tabs={familyTabs("website", adminText("Website"))}
                        />
                      )}
                      {view === "editor" && (
                        <PageEditor
                          onOpenSettings={
                            owner
                              ? area => {
                                  setSettingsEntry(area);
                                  if (navigate("settings"))
                                    window.dispatchEvent(new CustomEvent("hp:tour-settings", { detail: area }));
                                }
                              : undefined
                          }
                          initialPageId={editorPage}
                          siteUrl={data.settings?.siteUrl}
                          onOpenPosts={availableViews.includes("blog") ? () => navigate("blog") : undefined}
                          publishStatus={publishStatus}
                          onShowAllPages={showAllPages}
                          onPageChange={setEditorPage}
                          onOpenMenu={openNavigation}
                          menuOpen={drawerOpen}
                          onOpenDesign={availableViews.includes("design") ? () => navigate("design") : undefined}
                          focusRequest={editorFocus}
                          saveError={saveError}
                          privateCanvasTools
                          emphasizeNextAction
                          onAssistantNavigate={assistantNavigate}
                          assistantMode={aiEnabled ? "real" : undefined}
                          onSocialSuggestion={
                            socialEnabled
                              ? post => {
                                  setAssistantPost({ id: crypto.randomUUID(), post });
                                  navigate("social");
                                }
                              : undefined
                          }
                          content={content}
                          cmsState={data.state}
                          onChange={updateContent}
                          media={data.media}
                          onUpload={upload}
                          dirty={dirty}
                          busy={busy}
                          onSave={saveDraft}
                          onPublish={owner ? publish : undefined}
                          onRestore={owner ? restore : undefined}
                          undo={undo}
                          redo={redo}
                          canUndo={historyState.undo}
                          canRedo={historyState.redo}
                        />
                      )}
                      {view === "templates" && (
                        <RouteTemplateEditor
                          siteUrl={data.settings?.siteUrl}
                          publishStatus={publishStatus}
                          onShowAllPages={showAllPages}
                          privateCanvasTools
                          key={templateStart}
                          initialPageId={templateStart}
                          content={content}
                          cmsState={data.state}
                          onChange={updateContent}
                          media={data.media}
                          onUpload={upload}
                          dirty={dirty}
                          busy={busy}
                          onSave={saveDraft}
                          onPublish={owner ? publish : undefined}
                          onRestore={owner ? restore : undefined}
                          undo={undo}
                          redo={redo}
                          canUndo={historyState.undo}
                          canRedo={historyState.redo}
                        />
                      )}
                      {view === "blog" && (
                        <div className="cms-blog-view">
                          <BlogManager
                            onOpenTemplates={() => navigate("templates", () => setTemplateStart("blog-index"))}
                            content={content}
                            onChange={updateContent}
                            media={data.media}
                            onUpload={upload}
                            onSave={saveBlog}
                            onAction={owner ? blogAction : undefined}
                            busy={Boolean(busy)}
                            dirty={dirty}
                            siteUrl={data.settings?.siteUrl}
                          />
                        </div>
                      )}
                      {view === "media" && (
                        <MediaManager
                          usage={asset => mediaUsage(asset.url, content, data.state.published)}
                          media={data.media}
                          onUpload={upload}
                          onUpdate={updateMedia}
                          onDelete={owner ? deleteMedia : undefined}
                        />
                      )}
                      {view === "inquiries" && (
                        <InquiryInbox
                          emailReady={data.system.smtp}
                          onOpenEmailSettings={
                            owner
                              ? () => {
                                  setSettingsEntry("email");
                                  navigate("settings");
                                }
                              : undefined
                          }
                          proposalsEnabled={data.state.draft.config.modules?.proposals?.enabled === true}
                          onProposal={(id, proposal) => {
                            const current = dataRef.current!;
                            commitData({
                              ...current,
                              inquiries: current.inquiries.map(inquiry =>
                                inquiry.id === id ? { ...inquiry, proposal } : inquiry,
                              ),
                            });
                          }}
                          inquiries={data.inquiries}
                          onReload={async () => {
                            const { inquiries } = await api<{ inquiries: Inquiry[] }>("/api/admin/inquiries");
                            commitData({ ...dataRef.current!, inquiries });
                          }}
                          onRetryWithdrawal={retryWithdrawal}
                          onUpdate={updateInquiry}
                          onDelete={deleteInquiry}
                          onDirtyChange={setInquiryDirty}
                          request={inquiryRequest}
                        />
                      )}
                      {view === "commerce" && (
                        <CommerceManager
                          liveStatus={data.state.published.config.modules?.commerce?.enabled}
                          onSetLive={changeShopVisibility}
                          liveBusy={Boolean(busy)}
                          ordersOnly={role === "shop"}
                          onOpenTemplates={
                            content.config.modules?.commerce
                              ? () => navigate("templates", () => setTemplateStart("shop-product"))
                              : undefined
                          }
                          content={content}
                          savedContent={data.state.draft}
                          media={data.media}
                          onUpload={upload}
                          onChange={updateContent}
                          onSave={saveDraft}
                          onOpenEditor={() => navigate("editor")}
                          onOpenSettings={
                            owner
                              ? () => {
                                  setSettingsEntry("email");
                                  navigate("settings");
                                }
                              : undefined
                          }
                          dirty={dirty}
                          busy={Boolean(busy)}
                        />
                      )}
                      {view === "social" && socialEnabled && (
                        <SocialStudioLoader
                          onAssistantNavigate={assistantNavigate}
                          publishingEnabled={publishingEnabled}
                          onOpenPlanner={(id, contextId) =>
                            navigate(
                              "planner",
                              () => {
                                setPlannerSource(id);
                                if (id || contextId)
                                  setRequestedSocialProject({ id: (id || contextId)!, requestId: crypto.randomUUID() });
                                const context = id || contextId || requestedSocialProject?.id;
                                window.history.replaceState(
                                  null,
                                  "",
                                  "/admin/social/planner" +
                                    (context
                                      ? "?" + new URLSearchParams({ [id ? "project" : "source"]: context })
                                      : ""),
                                );
                              },
                              true,
                            )
                          }
                          onGuardReady={registerSocialGuard}
                          requestedProject={requestedSocialProject}
                          assistantEnabled={aiEnabled}
                          suggestion={assistantPost}
                          onDirtyChange={setSocialDirty}
                        />
                      )}
                      {view === "restaurant-menu" && (
                        <RestaurantMenuManager
                          menu={restaurantMenu ?? emptyMenu}
                          actions={hospitalityActions}
                          onChange={value =>
                            updateContent({
                              ...content,
                              config: {
                                ...content.config,
                                modules: { ...content.config.modules, restaurantMenu: value },
                              },
                            })
                          }
                        />
                      )}
                      {view === "reservations" && reservations && (
                        <ReservationsManager
                          module={reservations}
                          brand={content.config.name}
                          actions={hospitalityActions}
                          onOpenMailSettings={() => navigate("settings", () => setSettingsEntry("email"))}
                          onChange={value =>
                            updateContent({
                              ...content,
                              config: {
                                ...content.config,
                                modules: { ...content.config.modules, reservations: value },
                              },
                            })
                          }
                        />
                      )}
                      {view === "planner" && publishingEnabled && (
                        <PostPlannerLoader
                          initialProjectId={plannerSource}
                          connectionRequest={connectionRequest}
                          onDirtyChange={setPlannerDirty}
                          onGuardReady={registerPlannerGuard}
                          onBack={() => navigate("social", undefined, true)}
                          onOpenSource={id =>
                            navigate(
                              "social",
                              () => {
                                setAssistantPost(undefined);
                                setRequestedSocialProject({ id, requestId: crypto.randomUUID() });
                                window.history.replaceState(
                                  null,
                                  "",
                                  "/admin/social?" + new URLSearchParams({ project: id }),
                                );
                              },
                              true,
                            )
                          }
                        />
                      )}
                      {view === "flyers" && flyersEnabled && (
                        <FlyerStudioLoader
                          config={data.state.draft.config}
                          siteUrl={data.settings?.siteUrl ?? ""}
                          media={data.media}
                          createRequest={flyerCreateRequest}
                          onUnsavedChange={setFlyerUnsaved}
                          onMediaUploaded={asset =>
                            commitData({
                              ...dataRef.current!,
                              media: [asset, ...dataRef.current!.media.filter(item => item.id !== asset.id)],
                            })
                          }
                          toast={(message, error) => toast(message, error)}
                        />
                      )}
                      {view === "presentations" && presentationsEnabled && (
                        <PresentationStudioLoader
                          media={data.media}
                          initialId={initialPresentationId}
                          createRequest={presentationCreateRequest}
                          onDirtyChange={setPresentationDirty}
                          onOpenAgents={canOpenWorkspace(role, "agents") ? openAgents : undefined}
                          websiteLanguage={data.state.draft.config.defaultWebsiteLanguage === "en" ? "en" : "de"}
                          toast={(message, error) => toast(message, error)}
                        />
                      )}
                      {(view === "agents" || view === "analytics" || view === "newsletter") && (
                        <ModulePanel kind={view} media={data.media} onUpload={upload} />
                      )}
                      {view === "security" && (
                        <div className="cms-page cms-security-page">
                          <SecurityCenter />
                        </div>
                      )}
                      {owner && view === "team" && (
                        <TeamPanel
                          areasFor={staff =>
                            nav
                              .filter(item =>
                                workspaceViewVisible(
                                  staff,
                                  item.id,
                                  content.config.modules,
                                  data.state.draft.config.modules,
                                ),
                              )
                              .map(item => ({ ...item, label: adminText(item.label) }))
                          }
                        />
                      )}
                      {!owner && view === "account" && (
                        <PersonalAccount name={data.account?.name}>
                          <CmsSchemeSetting />
                          <div className="cms-workspace-app-settings">
                            <WorkspaceAppSettings scope="cms" language={language} onRestartTour={startTour} />
                          </div>
                        </PersonalAccount>
                      )}
                      {view === "documents" && <BusinessStudio onDirtyChange={setSettingsDirty} />}
                      {view === "appointments" && content.config.modules?.consultations?.enabled && (
                        <AppointmentsManager
                          onOpenMailSettings={() => navigate("settings", () => setSettingsEntry("email"))}
                        />
                      )}
                      {view === "settings" && (
                        <SiteSettingsPanel
                          onOpenDesign={() => navigate("design")}
                          initialTab={settingsEntry}
                          onOpenCommerce={() => navigate("commerce")}
                          savedPublishingEnabled={publishingEnabled}
                          savedAiEnabled={aiEnabled}
                          savedSocialEnabled={socialEnabled}
                          savedFlyerEnabled={data.state.draft.config.modules?.flyerStudio?.enabled === true}
                          savedPresentationEnabled={
                            data.state.draft.config.modules?.presentationStudio?.enabled === true
                          }
                          savedClubManagementEnabled={clubEnabled}
                          onStartTour={startTour}
                          config={content.config}
                          settings={data.settings}
                          onConfigChange={config => updateContent({ ...content, config })}
                          onSaveConfig={saveDraft}
                          configDirty={dirty}
                          configBusy={busy === "save"}
                          onSaveSettings={saveSettings}
                          onDirtyChange={setSettingsDirty}
                          media={data.media}
                          onUpload={upload}
                        />
                      )}
                      {view === "help" && (
                        <HelpPanel
                          onNavigate={navigate}
                          onStartTour={startTour}
                          onShowInCms={showGuideInCms}
                          availableViews={availableViews}
                          owner={owner}
                        />
                      )}
                    </SiteContentProvider>
                  </main>
                </div>
                <WorkspaceSearch
                  commands={commands}
                  content={content}
                  state={data.state}
                  target={
                    insertPage && canOpenWorkspace(role, "editor")
                      ? {
                          page: insertPage,
                          insert: (section, index, name) => insertSection(insertPage.id, section, index, name),
                        }
                      : undefined
                  }
                  assistant={assistant}
                  inert={tourOpen || drawerOpen}
                />
                {mobileViewport && !focusMode && (
                  <WorkspaceDock
                    items={dock}
                    moreOpen={drawerOpen}
                    onMore={openNavigation}
                    onSearch={openSearch}
                    inert={tourOpen || drawerOpen}
                  />
                )}
                {tourOpen && (
                  <GuidedTour
                    availableViews={availableViews}
                    owner={owner}
                    onNavigate={navigate}
                    onClose={closeTour}
                    startAt={tourStart}
                    scheme={effectiveScheme}
                    style={accentStyle}
                  />
                )}
                {reauth && (
                  <SessionDialog
                    staffLogin={data.account ? (data.account.login ?? "") : undefined}
                    onBackup={() => downloadBrowserDraft(contentRef.current ?? content)}
                    onDone={signedIn => {
                      reauth.resolve(signedIn);
                      setReauth(null);
                    }}
                  />
                )}
                <Announcements />
                <div className="cms-toasts" aria-live="polite" aria-relevant="additions">
                  {toasts.map(item => (
                    <div
                      key={item.id}
                      role={item.error ? "alert" : "status"}
                      className={`cms-toast ${item.error ? "cms-toast--error" : ""}`}
                    >
                      <span style={{ whiteSpace: "pre-line" }}>
                        {typeof item.message === "string"
                          ? adminText(item.message)
                          : item.message.map(({ message, values }) => adminText(message, values)).join("\n")}
                      </span>
                      {item.action && (
                        <Button
                          className="cms-toast-action"
                          onClick={() => {
                            setToasts(previous => previous.filter(toast => toast.id !== item.id));
                            item.action?.run();
                          }}
                        >
                          {adminText(item.action.label)}
                        </Button>
                      )}
                      <IconButton
                        label={adminText("Meldung schließen")}
                        onClick={() => setToasts(previous => previous.filter(toast => toast.id !== item.id))}
                      >
                        <X size={15} />
                      </IconButton>
                    </div>
                  ))}
                </div>
              </div>
            </AdminLinkProvider>
          </HospitalityLibraryContext.Provider>
        </Scroll3dLibraryContext.Provider>
      </CommerceLibraryContext.Provider>
    </CreatorLibraryContext.Provider>
  );
}
