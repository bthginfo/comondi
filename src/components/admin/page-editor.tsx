"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { ChevronLeft, Download, PanelLeftOpen, Plus, Redo2, Undo2 } from "lucide-react";
import { AssistantLoader } from "@/components/assistant/assistant-loader";
// Editor versions of text, picture and link fields for the page (registered on import, never part of the public page).
import "@/components/site/editing";
import { writtenText } from "@/components/site/editing-fields";
import { SiteView } from "@/components/site/site-view";
import type { AssistantActionId, SocialSuggestion } from "@/lib/assistant/model";
import { applyAssistantPagePlan, assistantSectionCatalog } from "@/lib/assistant/pages";
import { BLOG_SECTION_TYPES, hydrateBlogSections, resolvePage, sectionHiddenReason } from "@/lib/blog";
import { commercePageRoutes } from "@/lib/commerce/pages";
import { contentChanges, publicationList, sectionLabel } from "@/lib/content-changes";
import { linkedInSettings, updateDraftAddresses } from "@/lib/draft-link-addresses";
import { faceRowPeople } from "@/lib/people-and-topics";
import type { MenuSelection } from "@/lib/restaurant-menu/model";
import { somethingToPublish } from "@/lib/publication-changes";
import { TEMPLATE_CONTENT_ID, TEMPLATE_INTRO_ID, type RouteTemplateKey } from "@/lib/route-template-keys";
import { routeTemplatePreview } from "@/lib/route-template-preview";
import { hasBilingualHomepage, languageSwitchSlugs, publishedPagePath } from "@/lib/site-languages";
import type {
  CmsState,
  ContentItem,
  DesignVariant,
  ImageValue,
  MediaAsset,
  PageContent,
  Section,
  WebsiteContent,
} from "@/lib/types";
import { useAdminLanguage } from "./admin-language";
import { announce } from "./admin-kit";
import { itemLimit } from "./section-capabilities";
import { Button, EmptyState, Modal, clone, newId } from "./admin-ui";
import { UndoHint, useUndo } from "./area/area";
import { flip } from "./cms-motion";
import { openAssistant } from "./command/open-assistant";
import { reachField } from "./command/reach";
import { Canvas, type CanvasHandle, type CanvasMode } from "./editor/canvas";
import {
  hasOwnEntries,
  itemOf,
  parentTarget,
  sameTarget,
  sectionOf,
  targetOnPage,
  type CanvasTarget,
} from "./editor/canvas-model";
import { groundOf } from "./editor/colour-tools";
import { ContextBar, type EditorCommands } from "./editor/context-bar";
import { HistoryFlyout, stepText, useTrail } from "./editor/history";
import { ImageCrop, canCrop } from "./editor/image-tools";
import { EditorOutline, PlaceDialog } from "./editor/outline";
import { PageMenu } from "./editor/page-menu";
import { EditorPanel, panelWidth } from "./editor/panel";
import { PlaceName, PlaceSteps, SectionLibrary, type LibraryPlace } from "./editor/library";
import { useRewrite, type RewriteWish } from "./editor/rewrite";
import { CoverContext, PhoneContext } from "./editor/tools";
import styles from "./editor/editor.module.css";
import { IconPicker } from "./icon-picker";
import { CanvasLinkDialog, CurrentLinkPageProvider } from "./link-picker";
import { MediaPicker, type MediaActions } from "./media-manager";
import { NewPageDialog } from "./new-page-dialog";
import type { PreviewScreen as PreviewDevice } from "./preview-viewport";
import { RestaurantMenuManager } from "./restaurant-menu-manager";
import { PageInspector, SectionInspector } from "./section-inspector";
import { CreatorLibraryContext } from "./section-library-context";
import { useCloseRequest } from "./sheet-gesture";
import { SiteMiniature } from "./site-miniature";
import { useCanvasTextDraft } from "./use-canvas-text-draft";
import { PublishControl, type PublishStatus } from "./workspace-frame";

/** The two places of the settings that fill header, footer and derived parts of a page. */
type SettingsArea = "navigation" | "contact";

export type EditorProps = {
  onOpenMenu?: (trigger: HTMLButtonElement) => void;
  menuOpen?: boolean;
  onOpenDesign?: () => void;
  /** Header, footer and parts derived from the settings open this settings area (owners only). */
  onOpenSettings?: (area: SettingsArea) => void;
  /** Saved website address (Settings → Allgemein) for the search and share previews. */
  siteUrl?: string;
  /** Opens the area "Beiträge" (lists of posts that the website leaves out name why and lead there). */
  onOpenPosts?: () => void;
  focusRequest?: { pageId?: string; sectionId?: string; device?: PreviewDevice; panel?: "page"; id: string };
  saveError?: boolean;
  privateCanvasTools?: boolean;
  emphasizeNextAction?: boolean;
  onAssistantNavigate?: (id: AssistantActionId) => void;
  assistantMode?: "demo" | "real";
  assistantOpenSignal?: number;
  onSocialSuggestion?: (post: SocialSuggestion) => void;
  onExport?: () => void;
  sessionLocal?: boolean;
  /** Inside a page of the website instead of the workspace. */
  embedded?: boolean;
  onShowWebsite?: () => void;
  extraActions?: ReactNode;
  /** The pages are layouts (posts, shop): they are shown with an example from this content. */
  templateSource?: WebsiteContent;
  initialPageId?: string;
  onShowAllPages?: () => void;
  onPageChange?: (pageId: string) => void;
  /** What the frame of the workspace knows about the state of the website. */
  publishStatus?: PublishStatus;
  content: WebsiteContent;
  cmsState: CmsState;
  onChange: (content: WebsiteContent) => void;
  media: MediaAsset[];
  onUpload: MediaActions["onUpload"];
  dirty: boolean;
  busy: string | null;
  onSave: () => Promise<void>;
  onPublish?: () => Promise<void>;
  onRestore?: (id: string) => Promise<void>;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
};

const MODES: readonly CanvasMode[] = ["desktop", "both", "mobile"];
const VIEW_KEY = "cms-editor-view";
const OUTLINE_KEY = "cms-editor-outline";
const PANEL_KEY = "cms-editor-panel";
/** Pages whose picture is drawn before somebody opens the list of pages. */
const WARM_PAGES = 24;
function recall(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
function remember(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* Private windows: the choice holds until the editor is closed. */
  }
}

/** What fits beside each other in the place the editor has. */
const roomFor = (width: number) => ({
  phone: width <= 760,
  outline: width >= 1200,
  both: width >= 1360,
  wide: width >= 1600,
});

/** The parent may build its content anew for every render; the parts decide whether something changed. */
function useSameContent(value: WebsiteContent) {
  const [kept, setKept] = useState(value);
  if (kept === value) return kept;
  const keys = new Set([...Object.keys(kept), ...Object.keys(value)]) as Set<keyof WebsiteContent>;
  const same = (key: keyof WebsiteContent) =>
    key === "pages"
      ? kept.pages.length === value.pages.length && kept.pages.every((page, index) => page === value.pages[index])
      : kept[key] === value[key];
  if ([...keys].every(same)) return kept;
  setKept(value);
  return value;
}

const typingField = () => {
  const active = document.activeElement;
  return active instanceof HTMLElement && active.isContentEditable ? active : null;
};

export function PageEditor(props: EditorProps) {
  const {
    onOpenMenu,
    menuOpen = false,
    onOpenDesign,
    onOpenSettings,
    siteUrl,
    onOpenPosts,
    focusRequest,
    onAssistantNavigate,
    assistantMode,
    assistantOpenSignal,
    onSocialSuggestion,
    onExport,
    sessionLocal = false,
    embedded = false,
    onShowWebsite,
    extraActions,
    templateSource,
    initialPageId,
    onShowAllPages,
    onPageChange,
    publishStatus,
    cmsState,
    onChange,
    media,
    onUpload,
    dirty,
    busy,
    onSave,
    onPublish,
    onRestore,
    undo,
    redo,
    canUndo,
    canRedo,
  } = props;
  const { t } = useAdminLanguage();
  const content = useSameContent(props.content);
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<CanvasHandle>(null);
  const history = useRef<{ open: () => void }>(null);
  const cover = useCallback((height: number) => canvas.current?.clear(height), []);

  /* ---------- Page and selection ---------- */

  const [pageId, setPageId] = useState(
    () => (content.pages.find(candidate => candidate.id === initialPageId) ?? content.pages[0])?.id ?? "",
  );
  const page = content.pages.find(candidate => candidate.id === pageId) ?? content.pages[0];
  const [picked, setPicked] = useState<CanvasTarget | undefined>(() =>
    focusRequest?.sectionId ? { kind: "section", sectionId: focusRequest.sectionId } : undefined,
  );
  const target = useMemo(() => targetOnPage(picked, page), [picked, page]);
  const section = page?.sections.find(candidate => candidate.id === sectionOf(target));
  const itemId = itemOf(target);
  const [opened, setOpened] = useState<CanvasTarget[]>([]);
  const [cropped, setCropped] = useState<CanvasTarget>();
  const cropping = cropped !== undefined && sameTarget(cropped, target);

  /* ---------- Size and view ---------- */

  const [room, setRoom] = useState(() => roomFor(typeof window === "undefined" ? 1440 : window.innerWidth));
  const { phone } = room;
  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    const measure = () => {
      const next = roomFor(element.clientWidth);
      setRoom(before => (JSON.stringify(before) === JSON.stringify(next) ? before : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const [view, setView] = useState<CanvasMode | null>(() => recall(VIEW_KEY) as CanvasMode | null);
  const wanted = view ?? (room.wide ? "both" : "desktop");
  const mode: CanvasMode = phone ? "mobile" : wanted === "both" && !room.both ? "desktop" : wanted;
  const chooseView = useCallback((next: CanvasMode) => {
    setView(next);
    remember(VIEW_KEY, next);
  }, []);
  const [outlineWish, setOutlineWish] = useState<boolean | null>(() => {
    const value = recall(OUTLINE_KEY);
    return value ? value === "open" : null;
  });
  const [phoneOutline, setPhoneOutline] = useState(false);
  const outlineOpen = phone ? phoneOutline : (outlineWish ?? room.outline);
  function showOutline(open: boolean) {
    if (phone) return setPhoneOutline(open);
    setOutlineWish(open);
    remember(OUTLINE_KEY, open ? "open" : "closed");
  }
  const [panel, setPanel] = useState(focusRequest?.panel === "page");
  const [width, setWidth] = useState(() => panelWidth(Number(recall(PANEL_KEY)) || 340));

  // The line that is written stays above the keyboard of a phone: the editor takes the part of the screen that is left.
  useEffect(() => {
    const port = window.visualViewport;
    const element = root.current;
    if (!phone || embedded || !port || !element) return;
    const fit = () => {
      const keyboard = window.innerHeight - port.height > 120;
      element.style.setProperty("--view-top", `${Math.max(0, port.offsetTop)}px`);
      element.style.setProperty("--view-height", keyboard ? `${port.height}px` : "100dvh");
      element.toggleAttribute("data-typing", keyboard);
      requestAnimationFrame(() => canvas.current?.keepLine());
    };
    fit();
    port.addEventListener("resize", fit);
    port.addEventListener("scroll", fit);
    return () => {
      port.removeEventListener("resize", fit);
      port.removeEventListener("scroll", fit);
      element.style.removeProperty("--view-top");
      element.style.removeProperty("--view-height");
      element.removeAttribute("data-typing");
    };
  }, [phone, embedded]);

  /* ---------- Dialogs ---------- */

  const [libraryAt, setLibraryAt] = useState<number>();
  const [trial, setTrial] = useState<Section>();
  const libraryOpener = useRef<HTMLElement | null>(null);
  const [placing, setPlacing] = useState<string>();
  const [picking, setPicking] = useState<"image" | "icon" | "link">();
  const [creating, setCreating] = useState(false);
  const [menuSelection, setMenuSelection] = useState<MenuSelection>();
  const [assistantCalls, setAssistantCalls] = useState(0);
  const [settingsRequest, setSettingsRequest] = useState<{
    pageId: string;
    sectionId: string;
    tab: "content" | "design";
    itemId?: string;
  }>();
  const hint = useUndo();

  /* ---------- Templates and the page as the website shows it ---------- */

  const [example, setExample] = useState("");
  const templateKey = templateSource && page ? (page.id as RouteTemplateKey) : undefined;
  const preview = useMemo(
    () => (templateSource && page ? routeTemplatePreview(templateSource, page, example) : undefined),
    [templateSource, page, example],
  );
  const locked = useCallback(
    (id: string) =>
      Boolean(templateKey && (id === TEMPLATE_CONTENT_ID || (templateKey === "blog-post" && id === TEMPLATE_INTRO_ID))),
    [templateKey],
  );
  const lockedIds = useMemo(
    () => (page?.sections ?? []).filter(candidate => locked(candidate.id)).map(candidate => candidate.id),
    [page, locked],
  );
  const shownPage = useMemo(
    () => preview?.page ?? (page && hydrateBlogSections(page, content, true)),
    [preview, page, content],
  );
  const slug = preview?.page.slug ?? page?.slug ?? "";
  const viewHref =
    page && (!templateKey || (preview && resolvePage(cmsState.published, slug)))
      ? (sessionLocal
          ? (content.config.modules?.creator?.demoBasePath || "") + "/" + slug
          : publishedPagePath(slug, hasBilingualHomepage(cmsState.published.pages))) +
        (templateKey === "shop-search" && example.trim() ? "?q=" + encodeURIComponent(example.trim()) : "")
      : undefined;
  const variant: DesignVariant = content.config.designVariant ?? 1;
  const centralMenu = content.config.modules?.restaurantMenu;
  const menuEditor = !embedded && !templateKey && centralMenu?.enabled ? setMenuSelection : undefined;

  /* ---------- Changing the content ---------- */

  // Only the owner publishes, and only the owner may change settings of the website.
  const editorial = !onPublish;
  const latest = useRef({ content, page, target, onChange, canUndo, editorial });
  useLayoutEffect(() => {
    latest.current = { content, page, target, onChange, canUndo, editorial };
  });
  /** A text that is still being written becomes part of the draft before anything around it changes. */
  const settle = useCallback(() => {
    const field = typingField();
    if (field && root.current?.contains(field)) flushSync(() => field.blur());
  }, []);
  const updatePage = useCallback((next: PageContent) => {
    const { content, onChange, editorial } = latest.current;
    const before = content.pages.find(candidate => candidate.id === next.id);
    const draft = { ...content, pages: content.pages.map(entry => (entry.id === next.id ? next : entry)) };
    const moved = before ? updateDraftAddresses(draft, before, next) : draft;
    // The menu and the footer belong to the owner: the server would refuse the whole draft (src/lib/team/editor-draft.ts).
    onChange(editorial && moved.config !== content.config ? { ...moved, config: content.config } : moved);
  }, []);
  const updateSection = useCallback(
    (next: Section) => {
      const { page } = latest.current;
      if (!page) return;
      const before = page.sections.find(entry => entry.id === next.id);
      // A section that is called like its heading keeps doing so.
      const named =
        before && before.name === before.content.heading && next.name === before.name && next.content.heading?.trim()
          ? { ...next, name: next.content.heading.trim().slice(0, 80) }
          : next;
      updatePage({ ...page, sections: page.sections.map(entry => (entry.id === next.id ? named : entry)) });
    },
    [updatePage],
  );
  const readOnlyIds = preview?.readOnlySectionIds;
  const updateFromPage = useCallback(
    (next: Section) => {
      if (readOnlyIds?.includes(next.id)) return;
      const authored = latest.current.page?.sections.find(entry => entry.id === next.id);
      if (!authored) return;
      updateSection(
        BLOG_SECTION_TYPES.has(next.type)
          ? { ...authored, content: { ...authored.content, heading: next.content.heading, text: next.content.text } }
          : next,
      );
    },
    [readOnlyIds, updateSection],
  );

  const select = useCallback((next: CanvasTarget | undefined) => {
    setPicked(next);
    setCropped(undefined);
  }, []);
  /** Shows a place of the page once the next version of it is there, and puts the cursor into its first text. */
  const arrival = useRef<{ sectionId: string; itemId?: string; write?: boolean } | undefined>(undefined);
  useEffect(() => {
    const goal = arrival.current;
    if (!goal) return;
    arrival.current = undefined;
    canvas.current?.reveal(goal.sectionId, goal.itemId);
    if (goal.write) canvas.current?.write(goal.sectionId, goal.itemId);
  }, [content, target]);

  function selectPage(id: string) {
    if (id === page?.id) return;
    settle();
    select(undefined);
    setOpened([]);
    setPageId(id);
    setExample("");
    setSettingsRequest(undefined);
    canvas.current?.toStart();
  }
  function placeSection(added: Section, index: number, write: boolean) {
    const { page } = latest.current;
    if (!page) return;
    const sections = [...page.sections];
    sections.splice(index, 0, added);
    arrival.current = { sectionId: added.id, write };
    updatePage({ ...page, sections });
    select({ kind: "section", sectionId: added.id });
  }
  const place = useMemo<LibraryPlace | undefined>(
    () => (libraryAt === undefined || !page ? undefined : { page, index: libraryAt, onIndex: setLibraryAt }),
    [libraryAt, page],
  );
  function closeLibrary() {
    setLibraryAt(undefined);
    requestAnimationFrame(() => {
      const opener = libraryOpener.current;
      if (opener?.isConnected && opener.getClientRects().length) opener.focus({ preventScroll: true });
      if (!document.activeElement || document.activeElement === document.body) canvas.current?.focusFrame();
    });
  }
  /** Taking something out needs no question: the hint puts it back, also after other changes. */
  function withoutQuestion(text: string, next: PageContent, putBack: (page: PageContent) => PageContent) {
    updatePage(next);
    let removed: WebsiteContent | undefined;
    requestAnimationFrame(() => (removed = latest.current.content));
    hint.show(text, () => {
      const { content, page } = latest.current;
      if (content === removed) undo();
      else {
        const home = content.pages.find(entry => entry.id === next.id) ?? page;
        if (home) updatePage(putBack(home));
      }
    });
  }
  const insertAt = <Entry,>(list: readonly Entry[], entry: Entry, index: number) => [
    ...list.slice(0, index),
    entry,
    ...list.slice(index),
  ];
  function updateItems(sectionId: string, change: (items: ContentItem[]) => ContentItem[]) {
    const found = latest.current.page?.sections.find(entry => entry.id === sectionId);
    if (found)
      updateSection({ ...found, content: { ...found.content, items: change([...(found.content.items ?? [])]) } });
  }

  const outlineRows = () => root.current?.querySelectorAll<HTMLElement>("[data-section-row]") ?? [];
  const commands: EditorCommands = {
    select,
    changeSection: updateSection,
    moveSection(id, index) {
      settle();
      const { page } = latest.current;
      const from = page?.sections.findIndex(entry => entry.id === id) ?? -1;
      if (!page || from < 0 || index < 0 || index >= page.sections.length || index === from) return;
      const sections = page.sections.filter(entry => entry.id !== id);
      sections.splice(index, 0, page.sections[from]);
      const play = flip(outlineRows());
      const keep = canvas.current?.keepPlace(id);
      flushSync(() => updatePage({ ...page, sections }));
      play();
      keep?.();
      announce(
        t("„{p1}“ steht jetzt an Stelle {p2} von {p3}.", {
          p1: sectionLabel(page.sections[from]),
          p2: index + 1,
          p3: sections.length,
        }),
      );
    },
    duplicateSection(id) {
      settle();
      const { page } = latest.current;
      const from = page?.sections.findIndex(entry => entry.id === id) ?? -1;
      if (!page || from < 0 || locked(id)) return;
      const copy = clone(page.sections[from]);
      copy.id = newId();
      delete copy.anchor;
      copy.name = t("{p1} (Kopie)", { p1: copy.name });
      if (copy.content.items) copy.content.items = copy.content.items.map(item => ({ ...item, id: newId() }));
      placeSection(copy, from + 1, false);
    },
    removeSection(id) {
      settle();
      const { page } = latest.current;
      const at = page?.sections.findIndex(entry => entry.id === id) ?? -1;
      if (!page || at < 0 || locked(id)) return;
      const removed = page.sections[at];
      withoutQuestion(
        t("„{p1}“ gelöscht", { p1: sectionLabel(removed) }),
        { ...page, sections: page.sections.filter(entry => entry.id !== id) },
        now => ({ ...now, sections: insertAt(now.sections, removed, at) }),
      );
      if (sectionOf(latest.current.target) === id) select(undefined);
    },
    chooseSectionPlace: setPlacing,
    insertSection(index) {
      settle();
      libraryOpener.current = document.activeElement as HTMLElement | null;
      setLibraryAt(index);
      setPhoneOutline(false);
      setPanel(false);
    },
    addItem(sectionId, after) {
      settle();
      const holder = latest.current.page?.sections.find(entry => entry.id === sectionId);
      const items = holder?.content.items ?? [];
      if (!holder || items.length >= itemLimit(holder.type)) return;
      const added: ContentItem = { id: newId(), title: "", text: "", icon: "ArrowUpRight" };
      const at = after ? items.findIndex(item => item.id === after) + 1 : items.length;
      const entry: CanvasTarget = { kind: "item", sectionId, itemId: added.id, index: 0 };
      setOpened(before => [...before, entry]);
      arrival.current = { sectionId, itemId: added.id, write: true };
      updateItems(sectionId, list => insertAt(list, added, at));
      select(entry);
    },
    moveItem(sectionId, itemId, step) {
      settle();
      updateItems(sectionId, items => {
        const from = items.findIndex(item => item.id === itemId);
        const to = from + step;
        if (from < 0 || to < 0 || to >= items.length) return items;
        [items[from], items[to]] = [items[to], items[from]];
        return items;
      });
    },
    duplicateItem(sectionId, itemId) {
      settle();
      const holder = latest.current.page?.sections.find(entry => entry.id === sectionId);
      if (!holder || (holder.content.items?.length ?? 0) >= itemLimit(holder.type)) return;
      const copy = newId();
      updateItems(sectionId, items => {
        const from = items.findIndex(item => item.id === itemId);
        return from < 0 ? items : insertAt(items, { ...clone(items[from]), id: copy }, from + 1);
      });
      arrival.current = { sectionId, itemId: copy };
      select({ kind: "item", sectionId, itemId: copy, index: 0 });
    },
    removeItem(sectionId, itemId) {
      settle();
      const { page } = latest.current;
      const holder = page?.sections.find(entry => entry.id === sectionId);
      const items = holder?.content.items ?? [];
      const at = items.findIndex(item => item.id === itemId);
      if (!page || !holder || at < 0) return;
      const change = (page: PageContent, next: (items: ContentItem[]) => ContentItem[]): PageContent => ({
        ...page,
        sections: page.sections.map(entry =>
          entry.id === sectionId
            ? { ...entry, content: { ...entry.content, items: next(entry.content.items ?? []) } }
            : entry,
        ),
      });
      withoutQuestion(
        items[at].title?.trim() ? t("„{p1}“ gelöscht", { p1: items[at].title.trim() }) : t("Eintrag gelöscht"),
        change(page, list => list.filter(item => item.id !== itemId)),
        now => change(now, list => insertAt(list, items[at], at)),
      );
      select({ kind: "section", sectionId });
    },
    openSettings() {
      settle();
      setPanel(true);
      setPhoneOutline(false);
      const { page, target } = latest.current;
      const sectionId = sectionOf(target);
      if (page && sectionId) setSettingsRequest({ pageId: page.id, sectionId, tab: "content", itemId: itemOf(target) });
    },
    openPageSettings() {
      settle();
      select(undefined);
      setPanel(true);
    },
    openDesign: editorial ? undefined : onOpenDesign,
    openOutline: () => showOutline(true),
    replaceImage: () => setPicking("image"),
    cropImage: () => setCropped(latest.current.target),
    changeImage(next) {
      const element = target?.kind === "image" ? canvas.current?.element(target) : null;
      const field = element && canvas.current?.fields.get(element);
      if (field?.kind === "image") field.change(next);
    },
    chooseIcon: () => setPicking("icon"),
    chooseLink() {
      settle();
      setPicking("link");
    },
    openSource:
      embedded || !onOpenSettings
        ? undefined
        : (area, place) => {
            onOpenSettings(area);
            if (place) reachField({ id: place, label: "" });
          },
    undo,
    done() {
      if (cropping) return setCropped(undefined);
      settle();
      select(undefined);
    },
  };

  /* ---------- The selected picture, link and text ---------- */

  const [picture, setPicture] = useState<{ image?: ImageValue; croppable: boolean }>({ croppable: false });
  const [loads, setLoads] = useState(0);
  useLayoutEffect(() => {
    const element = target?.kind === "image" ? canvas.current?.element(target) : null;
    const field = element ? canvas.current?.fields.get(element) : undefined;
    const image = field?.kind === "image" ? field.image : undefined;
    const croppable = Boolean(image?.src && target && canCrop(canvas.current?.elements(target) ?? []));
    setPicture(before => (before.image === image && before.croppable === croppable ? before : { image, croppable }));
    const file = element?.querySelector("img");
    if (!file || file.complete) return;
    const ready = () => setLoads(count => count + 1);
    file.addEventListener("load", ready, { once: true });
    return () => file.removeEventListener("load", ready);
  }, [target, content, mode, loads]);
  function openTarget(next: CanvasTarget) {
    if (next.kind === "icon") return setPicking("icon");
    if (next.kind !== "image") return;
    const element = canvas.current?.element(next);
    const field = element ? canvas.current?.fields.get(element) : undefined;
    const filled = field?.kind === "image" && field.image?.src;
    if (filled && canCrop(canvas.current?.elements(next) ?? [])) setCropped(next);
    else setPicking("image");
  }
  const link = target?.kind === "text" ? target.link : undefined;
  const linkValue = link
    ? link.itemId
      ? section?.content.items?.find(item => item.id === link.itemId)?.href
      : (section?.content as Record<string, unknown> | undefined)?.[link.field]
    : undefined;

  const asked = useRef<CanvasTarget | undefined>(undefined);
  const showText = useCallback((text: string | undefined) => {
    const { current } = canvas;
    if (!current || !asked.current) return;
    for (const element of current.elements(asked.current)) {
      const field = current.fields.get(element);
      element.toggleAttribute("data-canvas-proposal", text !== undefined);
      element.textContent = text ?? (field?.kind === "text" ? field.value : "");
    }
    current.refresh();
  }, []);
  const addressing = content.config.modules?.creator?.enabled ? "du" : "sie";
  const rewrite = useRewrite({
    mode: assistantMode,
    brandName: content.config.name,
    pageTitle: page?.title ?? "",
    addressing,
    show: showText,
  });
  const { end: endRewrite, suggestion } = rewrite;
  useEffect(() => {
    if (suggestion && !sameTarget(asked.current, target)) endRewrite();
  }, [target, suggestion, endRewrite]);
  function askForText(wish: RewriteWish) {
    settle();
    const { target } = latest.current;
    const element = target?.kind === "text" ? canvas.current?.element(target) : null;
    const field = element && canvas.current?.fields.get(element);
    if (!target || field?.kind !== "text") return;
    asked.current = target;
    void rewrite.ask(wish, field.value);
  }
  function acceptText() {
    const element = asked.current && canvas.current?.element(asked.current);
    const field = element && canvas.current?.fields.get(element);
    // Somebody may have put a word right in the suggestion itself: what stands on the page counts.
    const text = element && suggestion?.text ? writtenText(element) : "";
    rewrite.end();
    if (field?.kind === "text" && text && text !== field.value) field.change(text);
  }

  /* ---------- Requests from outside: a link to a page, the tour ---------- */

  const handled = useRef<string | undefined>(undefined);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- once per request (id); it needs the pages of the current render
  useEffect(() => {
    if (!focusRequest || handled.current === focusRequest.id) return;
    handled.current = focusRequest.id;
    const { pageId, sectionId, device, panel } = focusRequest;
    if (pageId && content.pages.some(entry => entry.id === pageId)) selectPage(pageId);
    if (device) setView(device);
    if (sectionId) {
      arrival.current = { sectionId };
      select({ kind: "section", sectionId });
    }
    setPanel(panel === "page");
  });
  useEffect(() => {
    if (page?.id) onPageChange?.(page.id);
  }, [page?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const tour = useRef<(place: string | undefined) => void>(() => undefined);
  useEffect(() => {
    tour.current = place => {
      if (place === "outline") showOutline(true);
      else if (place === "preview") {
        setPanel(false);
        setPhoneOutline(false);
      } else if (place === "properties") {
        const first = page?.sections[0];
        if (!section && first) select({ kind: "section", sectionId: first.id });
        setPhoneOutline(false);
        setPanel(true);
      }
    };
  });
  useEffect(() => {
    const follow = (event: Event) => tour.current((event as CustomEvent<string>).detail);
    tour.current(document.querySelector<HTMLElement>(".cms-app")?.dataset.tourEditor);
    window.addEventListener("hp:tour-editor", follow);
    return () => window.removeEventListener("hp:tour-editor", follow);
  }, []);

  /* ---------- State of the website ---------- */

  const { pendingText, saveDraft } = useCanvasTextDraft(stage, true, dirty, busy, onSave, content);
  const unsaved = dirty || pendingText;
  const unpublished = useMemo(
    () => somethingToPublish(cmsState.draft, cmsState.published),
    [cmsState.draft, cmsState.published],
  );
  const canPublish = unpublished || (!sessionLocal && !cmsState.publishedAt);
  const own = useMemo(() => {
    if (publishStatus) return { waiting: 0, unsaved: 0 };
    const now = templateSource ?? content;
    return {
      waiting: publicationList(cmsState.published, now).length,
      unsaved: contentChanges(cmsState.draft, now).length,
    };
  }, [publishStatus, cmsState, content, templateSource]);
  const count = cmsState.publishedAt || sessionLocal ? own.waiting : 0;
  const known: PublishStatus =
    publishStatus ??
    (busy === "publish"
      ? { kind: "publishing" }
      : busy === "save"
        ? { kind: "saving", count }
        : unsaved || canPublish
          ? { kind: "waiting", count, unsaved: dirty ? Math.max(1, own.unsaved) : 0 }
          : { kind: "online" });
  // Letters that are still being typed count as well.
  const status: PublishStatus =
    pendingText && (known.kind === "online" || known.kind === "waiting" || known.kind === "published")
      ? {
          kind: "waiting",
          count: Math.max(1, known.kind === "waiting" ? known.count : 0),
          unsaved: Math.max(1, known.kind === "waiting" ? known.unsaved : 0),
        }
      : known;
  const publish = onPublish
    ? async () => {
        settle();
        if (unsaved) await saveDraft();
        await onPublish();
      }
    : undefined;

  /* ---------- Steps ---------- */

  const trail = useTrail(content, canRedo);
  const shownStep = useRef(trail);
  useEffect(() => {
    const before = shownStep.current;
    shownStep.current = trail;
    if (before === trail || before.steps !== trail.steps || before.at === trail.at) return;
    const text =
      trail.at < before.at
        ? t("Zurückgenommen: {p1}", { p1: stepText(trail.steps[trail.at + 1], t) })
        : t("Wiederhergestellt: {p1}", { p1: stepText(trail.steps[trail.at], t) });
    hint.show(text);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when another step is shown
  }, [trail]);

  /* ---------- Keys ---------- */

  const keys = useRef<(event: KeyboardEvent) => void>(() => undefined);
  useEffect(() => {
    keys.current = event => {
      const element = event.target as HTMLElement;
      const inside = root.current?.contains(element) ?? false;
      if (event.defaultPrevented || event.isComposing || !page) return;
      if (!inside && element !== document.body) return;
      if (document.querySelector("dialog[open]:not([data-site-menu]), [popover]:popover-open")) return;
      if (place) {
        if (event.key !== "Escape") return;
        event.preventDefault();
        closeLibrary();
        return;
      }
      const field = typingField();
      const command = event.metaKey || event.ctrlKey;
      const done = () => {
        event.preventDefault();
        event.stopPropagation();
      };
      if (event.altKey && event.key === "F10") {
        done();
        root.current?.querySelector<HTMLElement>('[role="toolbar"] [tabindex="0"]')?.focus();
        return;
      }
      if (event.key === "Escape") {
        // The panel and the outline of a phone close themselves.
        if (element.closest("input, textarea, select")) return;
        if (suggestion) {
          done();
          endRewrite();
        } else if (cropping) {
          done();
          setCropped(undefined);
        } else if (target) {
          done();
          const parent = parentTarget(target, section);
          settle();
          select(parent);
          if (parent) requestAnimationFrame(() => canvas.current?.focusFrame());
        } else if (panel) {
          done();
          setPanel(false);
        }
        return;
      }
      if (field && command && event.key.toLowerCase() === "z" && !pendingText) {
        // Nothing typed since the cursor came here: the keys step through the changes of the page.
        done();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if (field || element.closest('input, textarea, select, [contenteditable="true"]')) return;
      const onTool = element.closest("button, a[href], [role='slider'], [role='separator'], summary");
      const sections = page.sections;
      const at = sections.findIndex(entry => entry.id === section?.id);
      if (!command && !event.altKey && !onTool && !phone) {
        const view = { "1": "desktop", "2": "both", "3": "mobile" }[event.key] as CanvasMode | undefined;
        if (view && (view !== "both" || room.both)) {
          done();
          chooseView(view);
          return;
        }
        if (event.key === "0" || event.key === "+" || event.key === "-") {
          done();
          canvas.current?.zoom(event.key === "0" ? "fit" : event.key === "+" ? "in" : "out");
          return;
        }
      }
      if (onTool || !target || !section) return;
      const step =
        event.key === "ArrowDown" || event.key === "ArrowRight"
          ? 1
          : event.key === "ArrowUp" || event.key === "ArrowLeft"
            ? -1
            : 0;
      const isItem = target.kind === "item";
      if (!isItem && target.kind !== "section") {
        if (event.key === "Enter") {
          done();
          const chosen = canvas.current?.element(target);
          if (target.kind === "text") chosen?.focus();
          else openTarget(target);
        }
        return;
      }
      if (event.altKey && step) {
        done();
        if (isItem) commands.moveItem(section.id, target.itemId, step);
        else commands.moveSection(section.id, at + step);
        requestAnimationFrame(() => canvas.current?.focusFrame());
      } else if (command && event.key.toLowerCase() === "d") {
        done();
        if (isItem) commands.duplicateItem(section.id, target.itemId);
        else commands.duplicateSection(section.id);
        requestAnimationFrame(() => canvas.current?.focusFrame());
      } else if (command || event.altKey) {
        return;
      } else if (event.key === "Enter") {
        done();
        canvas.current?.write(section.id, isItem ? target.itemId : undefined);
      } else if ((event.key === "Delete" || event.key === "Backspace") && !locked(section.id)) {
        done();
        if (isItem) {
          if (hasOwnEntries(section)) commands.removeItem(section.id, target.itemId);
        } else {
          commands.removeSection(section.id);
          const next = sections[at + 1] ?? sections[at - 1];
          if (next) select({ kind: "section", sectionId: next.id });
        }
        requestAnimationFrame(() => canvas.current?.focusFrame());
      } else if (step && !event.shiftKey) {
        const items = section.content.items ?? [];
        const next = isItem ? items[items.findIndex(item => item.id === target.itemId) + step] : sections[at + step];
        if (!next) return;
        done();
        arrival.current = isItem ? { sectionId: section.id, itemId: next.id } : { sectionId: next.id };
        select(
          isItem
            ? { kind: "item", sectionId: section.id, itemId: next.id, index: 0 }
            : { kind: "section", sectionId: next.id },
        );
        requestAnimationFrame(() => canvas.current?.focusFrame());
      }
    };
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => keys.current(event);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);
  // The back button of a phone leads from the selection to the page, then out of the editor.
  useCloseRequest(phone && Boolean(target) && !panel && !phoneOutline, commands.done);
  // On a phone the outline covers the page. What lies below waits, and the focus comes and goes with it. The guided tour
  // opens it as well and keeps its own focus.
  const covering = phone && phoneOutline;
  useEffect(() => {
    const { current: editor } = root;
    if (!covering || !editor) return;
    const move = (to: string) => {
      const { activeElement: active } = document;
      if (active && active !== document.body && !editor.contains(active)) return;
      editor.querySelector<HTMLElement>(to)?.focus({ preventScroll: true });
    };
    move("[data-outline-done]");
    // A section that was chosen takes the focus itself.
    return () => move('[data-help="editor-outline-toggle"]');
  }, [covering]);

  // The pictures in the list of pages are drawn while nothing else happens, so the list opens complete.
  const [warm, setWarm] = useState(-1);
  const [warmReady, setWarmReady] = useState(true);
  const warmed = content.pages[warm];
  useEffect(() => {
    if (phone || warm + 1 >= Math.min(content.pages.length, WARM_PAGES)) return;
    let idle = 0;
    // A page that cannot be drawn does not hold up the others.
    const timer = window.setTimeout(
      () => {
        const next = () => {
          setWarmReady(false);
          setWarm(warm + 1);
        };
        if (window.requestIdleCallback) idle = window.requestIdleCallback(next);
        else next();
      },
      warm < 0 ? 2400 : warmReady ? 150 : 5000,
    );
    return () => {
      window.clearTimeout(timer);
      if (idle) window.cancelIdleCallback(idle);
    };
  }, [phone, warm, warmReady, content.pages.length]);

  /* ---------- Assistant ---------- */

  const draftToken = useMemo(
    () => (assistantMode === "demo" && content ? crypto.randomUUID() : ""),
    [assistantMode, content],
  );

  /* ---------- The page ---------- */

  const cartHref = useMemo(() => commercePageRoutes(content).cart?.href, [content]);
  const site = preview?.site ?? content.config;
  const shown = useMemo(
    () =>
      shownPage &&
      page && (
        <SiteView
          cartHref={cartHref}
          people={faceRowPeople(shownPage, content.pages)}
          page={shownPage}
          site={site}
          translations={languageSwitchSlugs(page, content.pages)}
          readOnlySectionIds={readOnlyIds}
          media={media}
          variant={variant}
          editable
          onSectionChange={updateFromPage}
          onEditMenu={menuEditor}
        />
      ),
    [shownPage, page, content.pages, cartHref, site, readOnlyIds, media, variant, updateFromPage, menuEditor],
  );

  const newPage = creating && (
    <NewPageDialog
      content={content}
      demo={sessionLocal}
      editorial={editorial}
      onClose={() => setCreating(false)}
      onCreate={(next, website) => {
        onChange(website ?? { ...content, pages: [...content.pages, next] });
        setCreating(false);
        select(undefined);
        setPageId(next.id);
        canvas.current?.toStart();
      }}
    />
  );
  if (!page)
    return (
      <div ref={root} className={styles.empty}>
        <EmptyState
          title={t("Noch keine Seiten")}
          action={
            <Button variant="primary" onClick={() => setCreating(true)}>
              <Plus size={16} aria-hidden="true" />
              {t("Erste Seite anlegen")}
            </Button>
          }
        >
          {t("Legen Sie eine Seite an und fügen Sie Abschnitte aus der Bibliothek hinzu.")}
        </EmptyState>
        {newPage}
      </div>
    );

  const library = place && (
    <SectionLibrary
      content={templateSource ?? content}
      place={place}
      phone={phone}
      onTrial={setTrial}
      onClose={closeLibrary}
      onInsert={added => {
        setLibraryAt(undefined);
        placeSection(added, place.index, true);
      }}
    />
  );
  const leave = embedded ? onShowWebsite : onShowAllPages;
  const marks = cropping ? canvas.current?.marks() : null;
  const placed = page.sections.find(entry => entry.id === placing);
  const icon = section?.content.items?.find(item => item.id === itemId)?.icon;
  const showsExample = preview && (preview.options.length > 1 || templateKey === "shop-search");
  return (
    <CreatorLibraryContext.Provider value={content.config.modules?.creator?.enabled === true}>
      <CurrentLinkPageProvider pageId={page.id}>
        <PhoneContext.Provider value={phone}>
          <CoverContext.Provider value={cover}>
            <div
              ref={root}
              className={styles.editor}
              data-tour="editor"
              data-phone={phone || undefined}
              data-embedded={embedded || undefined}
              data-outline={outlineOpen && !phone ? "open" : "closed"}
            >
              <h1 className="cms-visually-hidden">
                {templateKey
                  ? t("Vorlage bearbeiten: {p1}", { p1: page.title })
                  : t("Seite bearbeiten: {p1}", { p1: page.title })}
              </h1>
              <header className={styles.head} inert={covering}>
                <div className={styles.lead}>
                  {leave ? (
                    <button
                      type="button"
                      className={styles.icon}
                      aria-label={embedded ? t("Zur Website") : t("Alle Seiten")}
                      title={embedded ? t("Zur Website") : t("Alle Seiten")}
                      onClick={() => {
                        settle();
                        leave();
                      }}
                    >
                      <ChevronLeft size={21} strokeWidth={1.9} aria-hidden="true" />
                    </button>
                  ) : (
                    onOpenMenu &&
                    !embedded && (
                      <button
                        type="button"
                        className={styles.icon}
                        aria-label={t("Menü öffnen")}
                        aria-haspopup="dialog"
                        aria-controls="cms-admin-navigation"
                        aria-expanded={menuOpen}
                        onClick={event => onOpenMenu(event.currentTarget)}
                      >
                        <ChevronLeft size={21} strokeWidth={1.9} aria-hidden="true" />
                      </button>
                    )
                  )}
                  {!phone && !outlineOpen && (
                    <button
                      type="button"
                      className={`${styles.icon} ${styles.unfold}`}
                      aria-label={t("Aufbau einblenden")}
                      title={t("Aufbau einblenden")}
                      data-help="editor-outline-toggle"
                      onClick={() => showOutline(true)}
                    >
                      <PanelLeftOpen size={18} strokeWidth={1.7} aria-hidden="true" />
                    </button>
                  )}
                  <PageMenu
                    page={page}
                    content={content}
                    template={Boolean(templateKey)}
                    onSelect={selectPage}
                    onCreate={templateKey ? undefined : () => setCreating(true)}
                    onSettings={commands.openPageSettings}
                    onHistory={() => history.current?.open()}
                    viewHref={viewHref}
                    // In the workspace the conversation takes place in the command panel, in the demo beside the page.
                    onAssistant={
                      assistantMode === "real"
                        ? () => openAssistant()
                        : assistantMode && (() => setAssistantCalls(calls => calls + 1))
                    }
                    onDelete={
                      templateKey || content.pages.length < 2 || page.id === content.pages[0].id
                        ? undefined
                        : () => {
                            settle();
                            const at = content.pages.findIndex(entry => entry.id === page.id);
                            const removed = latest.current.page;
                            onChange({
                              ...latest.current.content,
                              pages: latest.current.content.pages.filter(entry => entry.id !== page.id),
                            });
                            select(undefined);
                            setPageId(content.pages[0].id);
                            hint.show(t("Seite „{p1}“ gelöscht", { p1: page.title }), () => {
                              const now = latest.current.content;
                              if (removed) latest.current.onChange({ ...now, pages: insertAt(now.pages, removed, at) });
                              setPageId(page.id);
                            });
                          }
                    }
                    extra={
                      (sessionLocal || extraActions) && (
                        <>
                          {sessionLocal && (
                            <button type="button" onClick={() => downloadContent(content)}>
                              <Download size={17} strokeWidth={1.7} aria-hidden="true" />
                              {t("Inhalte herunterladen")}
                            </button>
                          )}
                          {extraActions}
                        </>
                      )
                    }
                  />
                </div>
                <div className={styles.tools} hidden={phone && Boolean(place)}>
                  {place && !phone ? (
                    <div className={styles.placing} role="group" aria-label={t("Stelle für den neuen Abschnitt")}>
                      <span>{t("Einfügen")}</span>
                      <PlaceName place={place} />
                      <PlaceSteps place={place} />
                      <i aria-hidden="true" />
                      <button type="button" data-action="close" onClick={closeLibrary}>
                        {t("Abbrechen")}
                      </button>
                    </div>
                  ) : (
                    <ContextBar
                      target={target}
                      section={section}
                      page={page}
                      site={site}
                      variant={variant}
                      commands={commands}
                      image={picture.image}
                      cropping={cropping}
                      croppable={picture.croppable}
                      linkValue={typeof linkValue === "string" ? linkValue : ""}
                      locked={section ? locked(section.id) : false}
                      readOnly={section ? Boolean(readOnlyIds?.includes(section.id)) : false}
                      canUndo={canUndo}
                      outline={outlineOpen && !phone}
                      rewrite={assistantMode ? rewrite : undefined}
                      onRewrite={askForText}
                      onAcceptRewrite={acceptText}
                      ground={() => {
                        const element = target && canvas.current?.element(target);
                        return element ? groundOf(element) : undefined;
                      }}
                      onLeave={() => {
                        const element = target?.kind === "text" ? canvas.current?.element(target) : null;
                        if (element && !phone) element.focus({ preventScroll: true });
                        else canvas.current?.focusFrame();
                      }}
                    />
                  )}
                </div>
                <div className={styles.actions} data-tour="editor-actions" data-help="editor-status">
                  <div className={styles.steps} data-help="editor-history">
                    <HistoryFlyout
                      trail={trail}
                      undo={undo}
                      redo={redo}
                      cmsState={cmsState}
                      busy={Boolean(busy)}
                      onRestore={onRestore}
                      exportHref={sessionLocal || !onRestore ? undefined : "/api/admin/export"}
                      onExport={onExport}
                      away={phone || trail.steps.length < 2}
                      control={history}
                    />
                    {!phone && (
                      <>
                        <button
                          type="button"
                          aria-label={t("Rückgängig")}
                          title={t("Rückgängig (⌘/Strg + Z)")}
                          disabled={!canUndo}
                          onClick={event => {
                            const { nextElementSibling: other } = event.currentTarget;
                            settle();
                            undo();
                            requestAnimationFrame(() => {
                              if (document.activeElement === document.body) (other as HTMLElement | null)?.focus();
                            });
                          }}
                        >
                          <Undo2 size={18} strokeWidth={1.7} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={t("Wiederholen")}
                          title={t("Wiederholen (⌘/Strg + Umschalt + Z)")}
                          disabled={!canRedo}
                          onClick={redo}
                        >
                          <Redo2 size={18} strokeWidth={1.7} aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </div>
                  <PublishControl
                    status={status}
                    onSave={() => void saveDraft()}
                    onPublish={publish ? () => void publish() : undefined}
                  />
                </div>
              </header>
              {outlineOpen && (
                <div className={styles.outline}>
                  <EditorOutline
                    page={page}
                    content={content}
                    pictureOf={entry => shownPage?.sections.find(candidate => candidate.id === entry.id)}
                    hiddenReason={entry => sectionHiddenReason(entry, content)}
                    locked={locked}
                    selected={section?.id}
                    commands={commands}
                    trial={place && { section: trial, index: place.index }}
                    onSelect={(id, keyboard) => {
                      if (place) return setLibraryAt(page.sections.findIndex(entry => entry.id === id) + 1);
                      settle();
                      select({ kind: "section", sectionId: id });
                      arrival.current = undefined;
                      if (phone) setPhoneOutline(false);
                      requestAnimationFrame(() => {
                        canvas.current?.reveal(id);
                        // On a phone the list closes over the page, so the focus goes on with the chosen section.
                        if (keyboard || phone) canvas.current?.focusFrame();
                      });
                    }}
                    onClose={() => showOutline(false)}
                    phone={phone}
                  />
                </div>
              )}
              <div ref={stage} className={styles.stage} inert={covering} data-tour="editor-page">
                <div className={styles.under} inert={Boolean(place)}>
                  <Canvas
                    ref={canvas}
                    page={page}
                    mode={mode}
                    modes={room.both ? MODES : MODES.filter(value => value !== "both")}
                    onMode={chooseView}
                    phone={phone}
                    target={target}
                    onTarget={select}
                    onOpen={openTarget}
                    onInsert={commands.insertSection}
                    onMoveSection={commands.moveSection}
                    lockedIds={lockedIds}
                    covered={panel && !phone ? width + 20 : 0}
                    opened={opened}
                    authoredId={
                      templateKey ? id => (id.startsWith("template-preview-") ? TEMPLATE_CONTENT_ID : id) : undefined
                    }
                    note={
                      showsExample && (
                        <label className={styles.example}>
                          {templateKey === "shop-search" ? (
                            <>
                              {t("Gesucht wird")}
                              <input
                                value={example}
                                placeholder={t("Suchbegriff")}
                                onChange={event => setExample(event.target.value)}
                              />
                            </>
                          ) : (
                            <>
                              {t("Gezeigt mit")}
                              <select
                                value={example || preview.options[0]?.id}
                                onChange={event => setExample(event.target.value)}
                              >
                                {preview.options.map(option => (
                                  <option key={option.id} value={option.id}>
                                    {option.title}
                                  </option>
                                ))}
                              </select>
                            </>
                          )}
                        </label>
                      )
                    }
                  >
                    {shown}
                  </Canvas>
                  {cropping && marks && picture.image && target && (
                    <ImageCrop
                      key={JSON.stringify(target)}
                      marks={marks}
                      figures={() => canvas.current?.elements(target) ?? []}
                      image={picture.image}
                      onChange={position => picture.image && commands.changeImage({ ...picture.image, position })}
                      onDone={() => {
                        setCropped(undefined);
                        requestAnimationFrame(() => canvas.current?.focusFrame());
                      }}
                    />
                  )}
                  {panel && (
                    <EditorPanel
                      label={section ? t("Einstellungen: {p1}", { p1: sectionLabel(section) }) : t("Seite einrichten")}
                      title={section ? section.name || sectionLabel(section) : t("Seite einrichten")}
                      width={width}
                      onWidth={(next, settled) => {
                        setWidth(next);
                        if (settled) remember(PANEL_KEY, String(next));
                      }}
                      phone={phone}
                      onClose={() => setPanel(false)}
                    >
                      {section ? (
                        <SectionInspector
                          key={page.id + ":" + section.id}
                          hiddenReason={sectionHiddenReason(section, content)}
                          onOpenPosts={onOpenPosts}
                          settingsRequest={
                            settingsRequest?.pageId === page.id && settingsRequest.sectionId === section.id
                              ? settingsRequest
                              : undefined
                          }
                          templateSlot={locked(section.id) ? templateKey : undefined}
                          products={content.config.modules?.commerce?.products}
                          clubEnabled={content.config.modules?.clubManagement?.enabled === true}
                          site={content.config}
                          section={section}
                          usedAnchors={page.sections
                            .filter(entry => entry.id !== section.id)
                            .map(entry => entry.anchor || entry.id)}
                          anchorLock={
                            editorial && linkedInSettings(content.config, page, section)
                              ? t(
                                  "Das Menü oder der Fußbereich führt hierher. Diesen Namen ändert, wer die Website verwaltet.",
                                )
                              : undefined
                          }
                          onChange={updateSection}
                          onDuplicate={() => commands.duplicateSection(section.id)}
                          onDelete={() => commands.removeSection(section.id)}
                          media={media}
                          onUpload={onUpload}
                          selectedItemId={itemId}
                          onFocusText={id => {
                            if (phone) setPanel(false);
                            canvas.current?.write(section.id, id);
                          }}
                        />
                      ) : (
                        <PageInspector
                          key={page.id}
                          page={page}
                          site={content}
                          siteUrl={siteUrl}
                          usedSlugs={content.pages.filter(entry => entry.id !== page.id).map(entry => entry.slug)}
                          addressLock={
                            editorial && linkedInSettings(content.config, page)
                              ? t(
                                  "Diese Seite steht im Menü oder im Fußbereich. Ihre Adresse ändert, wer die Website verwaltet.",
                                )
                              : undefined
                          }
                          templateKey={templateKey}
                          onChange={updatePage}
                          media={media}
                          onUpload={onUpload}
                        />
                      )}
                    </EditorPanel>
                  )}
                </div>
                {!phone && library}
              </div>
              {phone && library}
              <div className={styles.hint}>
                <UndoHint entry={hint.entry} onClose={hint.close} />
              </div>
              {assistantMode === "demo" && (
                <div className="cms-assistant" data-canvas-tools="">
                  <AssistantLoader
                    mode="demo"
                    embedded={embedded}
                    tone={addressing}
                    openSignal={(assistantOpenSignal ?? 0) + assistantCalls}
                    context={{
                      brandName: content.config.name,
                      pageTitle: page.title,
                      heading: section?.content.heading,
                      text: section?.content.text,
                      addressing,
                      availableSections: assistantSectionCatalog(content),
                      pageList: content.pages.map(({ title, slug }) => ({ title, slug })),
                      draftToken,
                    }}
                    target={section ? { id: page.id + ":" + section.id, text: section.content.text || "" } : undefined}
                    onCreatePost={onSocialSuggestion}
                    onNavigate={onAssistantNavigate}
                    onCreatePage={(plan, captured) => {
                      if (busy)
                        return { ok: false, error: t("Bitte warten Sie, bis der aktuelle Vorgang abgeschlossen ist.") };
                      try {
                        const result = applyAssistantPagePlan(content, plan, captured.draftToken, draftToken);
                        onChange(result.content);
                        select(undefined);
                        setPageId(result.page.id);
                        return { ok: true };
                      } catch (error) {
                        return {
                          ok: false,
                          error:
                            error instanceof Error
                              ? error.message
                              : t("Die Seite konnte nicht als Entwurf angelegt werden."),
                        };
                      }
                    }}
                    onApplyText={(text, wished) => {
                      if (
                        !section ||
                        wished.id !== page.id + ":" + section.id ||
                        wished.text !== (section.content.text || "")
                      )
                        return false;
                      updateSection({ ...section, content: { ...section.content, text } });
                      return true;
                    }}
                  />
                </div>
              )}
              {menuSelection && centralMenu?.enabled && (
                <Modal
                  title={t("Speisen & Getränke")}
                  description={t("Änderungen an der Karte gelten für alle Platzierungen im Entwurf.")}
                  wide
                  onClose={() => setMenuSelection(undefined)}
                  footer={
                    <Button variant="primary" onClick={() => setMenuSelection(undefined)}>
                      {t("Fertig")}
                    </Button>
                  }
                >
                  <RestaurantMenuManager
                    menu={centralMenu}
                    initialSelection={menuSelection}
                    onChange={menu =>
                      onChange({
                        ...content,
                        config: { ...content.config, modules: { ...content.config.modules, restaurantMenu: menu } },
                      })
                    }
                  />
                </Modal>
              )}
              {placed && (
                <PlaceDialog
                  section={placed}
                  page={page}
                  content={content}
                  pictureOf={entry => shownPage?.sections.find(candidate => candidate.id === entry.id)}
                  onClose={() => setPlacing(undefined)}
                  onMove={index => {
                    setPlacing(undefined);
                    commands.moveSection(placed.id, index);
                    select({ kind: "section", sectionId: placed.id });
                  }}
                />
              )}
              {picking === "image" && (
                <MediaPicker
                  media={media}
                  onUpload={onUpload}
                  current={picture.image?.src}
                  onClose={() => setPicking(undefined)}
                  onSelect={asset => {
                    setPicking(undefined);
                    commands.changeImage({
                      src: asset.url,
                      alt: asset.alt,
                      position: asset.position || "50% 50%",
                      ...(picture.image?.caption ? { caption: picture.image.caption } : {}),
                    });
                  }}
                />
              )}
              {picking === "icon" && section && itemId && (
                <IconPicker
                  value={icon}
                  onClose={() => setPicking(undefined)}
                  onSelect={name => {
                    setPicking(undefined);
                    updateItems(section.id, items =>
                      items.map(item => (item.id === itemId ? { ...item, icon: name } : item)),
                    );
                  }}
                />
              )}
              {picking === "link" && link && section && (
                <CanvasLinkDialog
                  value={typeof linkValue === "string" ? linkValue : ""}
                  onClose={() => setPicking(undefined)}
                  onSelect={href => {
                    setPicking(undefined);
                    if (link.itemId)
                      updateItems(section.id, items =>
                        items.map(item => (item.id === link.itemId ? { ...item, href } : item)),
                      );
                    else updateSection({ ...section, content: { ...section.content, [link.field]: href } });
                  }}
                />
              )}
              {newPage}
              {warmed && (
                <div className={styles.warm} aria-hidden="true">
                  <SiteMiniature
                    key={warmed.id}
                    content={content}
                    page={templateKey ? warmed : undefined}
                    pageId={templateKey ? undefined : warmed.id}
                    device="tablet"
                    aspect="16 / 11"
                    eager
                    onShown={() => setWarmReady(true)}
                  />
                </div>
              )}
            </div>
          </CoverContext.Provider>
        </PhoneContext.Provider>
      </CurrentLinkPageProvider>
    </CreatorLibraryContext.Provider>
  );
}

function downloadContent(content: WebsiteContent) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(content, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "creator-demo-inhalte.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
