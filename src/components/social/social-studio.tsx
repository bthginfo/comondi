"use client";

// Social Studio: posts, carousels and reels. The start shows the formats and the recent designs (studio-start.tsx); a
// design opens in the workroom that all creative tools share. State and every change of the design live here, the
// parts that show them are studio-bar, studio-library, social-inspector, canvas-stage and studio-export.

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  ViewTransition,
  type ChangeEvent,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  Archive,
  CalendarDays,
  Copy,
  Download,
  Eye,
  ImagePlus,
  Layers3,
  Magnet,
  Maximize2,
  MessageSquareText,
  Minimize2,
  PaintBucket,
  Palette,
  PanelsTopLeft,
  Pause,
  Play,
  Redo2,
  Scaling,
  Shapes,
  SlidersHorizontal,
  Sparkles,
  Timer,
  Trash2,
  Type,
} from "lucide-react";
import { api as adminApi, ApiError, Button, Modal, Notice } from "@/components/admin/admin-ui";
import { announce, Menu, MenuItem, MenuLine, useCommandKey } from "@/components/admin/admin-kit";
import { useAdminLanguage } from "@/components/admin/admin-language";
import { openAssistant } from "@/components/admin/command/open-assistant";
import { transition } from "@/components/admin/cms-motion";
import { PageChip, PageStrip, stripMenuClass } from "@/components/admin/studio/page-strip";
import {
  DockItem,
  DockRow,
  FloorSheet,
  PHONE_ROOM,
  RailItem,
  RailSpace,
  RoomAction,
  RoomTray,
  WIDE_ROOM,
  Workroom,
  ZoomPill,
  groundButtonClass,
  useMedia,
  type WorkState,
} from "@/components/admin/studio/workroom";
import { nearby } from "@/components/admin/studio/overview";
import studio from "@/components/admin/studio/studio.module.css";
import { keyboardLift } from "@/lib/flyers/touch";
import type { AssistantActionId, SocialSuggestion } from "@/lib/assistant/model";
import { socialProjectFromSuggestion } from "@/lib/social/assistant";
import { getSeedProjects, templateIn, templatePictures } from "@/lib/social/catalog";
import {
  clone,
  createElement,
  createFormatVariant,
  createProject,
  createSlide,
  duplicateProject,
  resizeProject,
  selectionBounds,
  uid,
} from "@/lib/social/editing";
import {
  brandSchema,
  durationOf,
  formatOf,
  projectSchema,
  summarize,
  type FormatId,
  type SocialAsset,
  type SocialBrandProfile,
  type SocialElement,
  type SocialProject,
  type SocialSlide,
  type SocialSnapshot,
  type SocialWorkspace,
} from "@/lib/social/model";
import { equal } from "@/lib/publication-changes";
import { studioVideo } from "@/lib/social/studio-media-search";
import { isVideoAsset } from "@/lib/social/video-model";
import { uploadStudioVideo } from "@/lib/social/video-upload";
import { CanvasPreview } from "./canvas-preview";
import { CanvasStage, textHeight } from "./canvas-stage";
import { inspectorTitle, SocialInspector } from "./social-inspector";
import { SocialWorkflowNav, type SocialNavigationGuard } from "./social-workflow-nav";
import {
  LIBRARY_ELEMENT_ID,
  PROPERTIES_ELEMENT_ID,
  socialTransitionName,
  TRAY_ELEMENT_ID,
  type LibraryId,
  type StudioApi,
  type TrayId,
} from "./studio-api";
import { PageBar, SelectionBar, SelectionDock, TRAY_TITLES, TrayContent } from "./studio-bar";
import { ExportDesign } from "./studio-export";
import {
  BrandSheet,
  CaptionSheet,
  isEmptyPage,
  LayerSheet,
  LIBRARY_TITLES,
  MediaSheet,
  ShapeSheet,
  TemplateSheet,
  TextSheet,
} from "./studio-library";
import { NEW_TITLES, givenTitle } from "./design-title";
import { SocialStart, type NewDesign } from "./studio-start";
import styles from "./social.module.css";

const TOOLS: { id: LibraryId; label: string; icon: typeof Type }[] = [
  { id: "templates", label: "Vorlagen", icon: PanelsTopLeft },
  { id: "text", label: "Text", icon: Type },
  { id: "images", label: "Bilder", icon: ImagePlus },
  { id: "shapes", label: "Formen", icon: Shapes },
  { id: "brand", label: "Marke", icon: Palette },
];
const DESIGN_TOOLS: { id: LibraryId; label: string; icon: typeof Type }[] = [
  { id: "layers", label: "Ebenen", icon: Layers3 },
  { id: "caption", label: "Begleittext", icon: MessageSquareText },
];
const ZOOMS = [0.05, 0.1, 0.15, 0.2, 0.25, 0.33, 0.5, 0.67, 0.8, 1, 1.5, 2, 3];
const MAX_PAGES = 30;
const SAVE_AFTER = 1200;
const OPEN_KEY = "ws-social-open";

type Props = {
  onAssistantNavigate?: (id: AssistantActionId) => void;
  onOpenPlanner?: (id?: string, contextId?: string) => void;
  onGuardReady?: (guard: SocialNavigationGuard | null) => void;
  requestedProject?: { id: string; requestId: string };
  assistantEnabled?: boolean;
  initialSuggestion?: { id: string; post: SocialSuggestion };
  initial: SocialWorkspace;
  onDirtyChange?: (dirty: boolean) => void;
};
function message(reason: unknown): string {
  if (reason instanceof TypeError && /fetch|network|load failed/i.test(reason.message))
    return "Die Verbindung ist gerade unterbrochen. Ihr Entwurf bleibt erhalten. Prüfen Sie Ihre Verbindung und versuchen Sie es erneut.";
  if (reason && typeof reason === "object" && "issues" in reason && Array.isArray(reason.issues)) {
    const issue = reason.issues.find((value: unknown) => value && typeof value === "object" && "message" in value);
    if (issue) return String(issue.message);
  }
  return reason instanceof Error
    ? reason.message
    : "Der Vorgang konnte nicht abgeschlossen werden. Bitte erneut versuchen.";
}
/** The brightness of a page colour decides whether new words on it are light or dark. */
function isDark(color: string) {
  if (!/^#/.test(color)) return false;
  const short = color.length <= 5;
  const [r, g, b] = [0, 1, 2].map(at =>
    parseInt(short ? color[at + 1] + color[at + 1] : color.slice(1 + at * 2, 3 + at * 2), 16),
  );
  return r * 0.299 + g * 0.587 + b * 0.114 < 140;
}

export function SocialStudio({
  initial,
  onDirtyChange,
  assistantEnabled = false,
  initialSuggestion,
  onOpenPlanner,
  onGuardReady,
  requestedProject,
}: Props) {
  const { t, language } = useAdminLanguage();
  const mod = useCommandKey(language);
  const phone = useMedia(PHONE_ROOM);
  const compact = !useMedia(WIDE_ROOM);
  const coarse = useMedia("(pointer: coarse)");

  // ---- The open design ---------------------------------------------------------------------------------------------
  const [open, setOpen] = useState(false);
  const [project, setProject] = useState<SocialProject>(() => createProject(initial.brand));
  const projectRef = useRef(project),
    revision = useRef(0),
    savedKeyRef = useRef(JSON.stringify(project));
  const [savedKey, setSavedKey] = useState(savedKeyRef.current);
  /** The state that could not be saved: it is not sent again until something changes or the connection returns. */
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [projects, setProjects] = useState(() => clone(initial.projects)),
    [assets, setAssets] = useState(() => clone(initial.assets)),
    [defaultBrand, setDefaultBrand] = useState(() => clone(initial.brand)),
    brandRevision = useRef(initial.brandRevision);
  const [slideIndex, setSlideIndex] = useState(0),
    [selectedIds, setSelectedIds] = useState<string[]>([]),
    [editingId, setEditingId] = useState<string | null>(null);
  const undo = useRef<string[]>([]),
    redo = useRef<string[]>([]),
    clipboard = useRef<SocialElement[]>([]),
    lastEdit = useRef({ key: "", time: 0 }),
    [, updateHistoryView] = useState(0);
  const running = useRef<Promise<boolean> | null>(null);
  const [saving, setSaving] = useState(false),
    [loading, setLoading] = useState(false),
    [opening, setOpening] = useState<string | null>(null),
    [error, setError] = useState(""),
    [conflict, setConflict] = useState(false),
    [uploading, setUploading] = useState(false),
    [videoProgress, setVideoProgress] = useState<number | null>(null),
    [brandSaving, setBrandSaving] = useState(false),
    [exporting, setExporting] = useState(false);

  // ---- What is shown ------------------------------------------------------------------------------------------------
  const [library, setLibrary] = useState<LibraryId | null>(null),
    [tray, setTray] = useState<TrayId | null>(null),
    [inspector, setInspector] = useState(false),
    [replacing, setReplacing] = useState<string>();
  const [playing, setPlaying] = useState(false),
    [timeMs, setTimeMs] = useState(0),
    [safeGuides, setSafeGuides] = useState(false),
    [snapping, setSnapping] = useState(true),
    [fullscreen, setFullscreen] = useState(false),
    [zoom, setZoom] = useState<number | "fit">("fit"),
    [area, setArea] = useState({ width: 0, height: 0 });
  const [exportOpen, setExportOpen] = useState(false),
    [archiving, setArchiving] = useState<{ id: string; title: string; revision: number } | null>(null),
    [pendingAction, setPendingAction] = useState<(() => void) | null>(null);
  const room = useRef<HTMLDivElement>(null),
    stage = useRef<HTMLDivElement>(null),
    fileInput = useRef<HTMLInputElement>(null),
    videoInput = useRef<HTMLInputElement>(null),
    importInput = useRef<HTMLInputElement>(null),
    logoUpload = useRef(false);

  const projectKey = useMemo(() => JSON.stringify(project), [project]);
  const dirty = open && projectKey !== savedKey,
    readonly = loading || exporting || brandSaving || uploading;
  const slide = project.slides[slideIndex] || project.slides[0],
    selected = slide.elements.filter(element => selectedIds.includes(element.id)),
    format = formatOf(project),
    duration = durationOf(project),
    reel = project.kind === "reel";
  const pictures = useMemo(() => templatePictures(initial.media), [initial.media]);
  const templates = useMemo(() => getSeedProjects(defaultBrand, pictures), [defaultBrand, pictures]);
  const savedDesigns = useMemo(
    () =>
      projects
        .filter(item => item.revision > 0)
        .sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""))),
    [projects],
  );
  const media = useMemo(() => [...assets, ...initial.media], [assets, initial.media]);
  const replacingLayer = slide.elements.find(item => item.id === replacing && !item.locked);

  function replace(value: SocialProject) {
    projectRef.current = value;
    setProject(value);
  }
  const request = useCallback(async <T,>(path: string, body?: unknown): Promise<T> => {
    try {
      const response = await adminApi<{ ok: boolean; result: T; error?: string }>(
        `/api/admin/social${path}`,
        body === undefined ? undefined : { method: "POST", body: JSON.stringify(body) },
      );
      if (!response.ok) throw new Error(response.error || "Der Vorgang konnte nicht abgeschlossen werden.");
      return response.result;
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 409) setConflict(true);
      throw reason;
    }
  }, []);

  // ---- Changes ------------------------------------------------------------------------------------------------------
  function remember(key = "") {
    if (readonly) return;
    const now = Date.now();
    if (!key || key !== lastEdit.current.key || now - lastEdit.current.time > 650) {
      undo.current = [...undo.current.slice(-79), JSON.stringify(projectRef.current)];
      redo.current = [];
      updateHistoryView(value => value + 1);
    }
    lastEdit.current = { key, time: now };
    setError("");
  }
  function update(work: (draft: SocialProject) => void, key = "") {
    if (readonly) return;
    remember(key);
    const draft = clone(projectRef.current);
    work(draft);
    replace(draft);
  }
  function travel(from: { current: string[] }, to: { current: string[] }) {
    if (!from.current.length || readonly) return;
    to.current.push(JSON.stringify(projectRef.current));
    const next = JSON.parse(from.current.pop()!) as SocialProject;
    replace(next);
    const index = Math.min(slideIndex, next.slides.length - 1);
    setSlideIndex(index);
    setSelectedIds(ids => ids.filter(id => next.slides[index].elements.some(element => element.id === id)));
    setEditingId(null);
    setPlaying(false);
    lastEdit.current.key = "";
    updateHistoryView(value => value + 1);
  }
  const doUndo = () => travel(undo, redo);
  const doRedo = () => travel(redo, undo);
  function patchSelected(patch: Partial<SocialElement>, key = "") {
    update(draft => {
      for (const element of draft.slides[slideIndex].elements)
        if (
          selectedIds.includes(element.id) &&
          (!element.locked || Object.keys(patch).every(field => field === "locked" || field === "hidden"))
        ) {
          Object.assign(element, patch);
          // A text always shows all of its lines.
          if (
            element.type === "text" &&
            ["text", "fontSize", "fontId", "fontWeight", "lineHeight", "width", "letterSpacing"].some(
              field => field in patch,
            )
          )
            element.height = Math.min(10000, Math.max(element.height, textHeight(element)));
        }
    }, key);
  }
  function patchSlide(patch: Partial<SocialSlide>) {
    update(draft => Object.assign(draft.slides[slideIndex], patch), Object.keys(patch).join(","));
  }
  function patchElement(id: string, patch: Partial<SocialElement>) {
    update(draft =>
      Object.assign(
        draft.slides[slideIndex].elements.find(item => item.id === id)!,
        patch,
      ),
    );
  }
  function add(type: SocialElement["type"], patch: Partial<SocialElement> = {}) {
    if (readonly) return;
    if (slide.elements.length >= 100) {
      setError("Auf einer Seite haben höchstens 100 Elemente Platz. Legen Sie eine weitere Seite an.");
      return;
    }
    const element = createElement(type, project.brand, {
      ...(["text", "logo", "artwork"].includes(type)
        ? { color: isDark(slide.background) ? project.brand.paper : project.brand.ink }
        : {}),
      ...patch,
    });
    if (type === "text") {
      element.width = Math.round(format.width * 0.8);
      element.height = textHeight(element) || element.height;
    }
    if (patch.x === undefined) element.x = Math.round((format.width - element.width) / 2);
    if (patch.y === undefined) element.y = Math.round((format.height - element.height) / 2);
    // The next one of the same kind does not cover the last one completely.
    while (slide.elements.some(item => item.x === element.x && item.y === element.y)) {
      element.x += 28;
      element.y += 28;
    }
    update(draft => draft.slides[slideIndex].elements.push(element));
    setSelectedIds([element.id]);
    setEditingId(null);
    setPlaying(false);
    if (compact) setLibrary(null);
  }
  function duplicateSelected() {
    const next = selected
      .filter(item => !item.locked)
      .map(item => ({ ...clone(item), id: uid(), groupId: undefined, x: item.x + 28, y: item.y + 28 }));
    if (!next.length || readonly) return;
    if (slide.elements.length + next.length > 100) {
      setError("Auf einer Seite haben höchstens 100 Elemente Platz. Legen Sie eine weitere Seite an.");
      return;
    }
    update(draft => draft.slides[slideIndex].elements.push(...next));
    setSelectedIds(next.map(item => item.id));
  }
  function removeSelected() {
    if (!selected.length) return;
    update(draft => {
      draft.slides[slideIndex].elements = draft.slides[slideIndex].elements.filter(
        item => !selectedIds.includes(item.id) || item.locked,
      );
    });
    setSelectedIds([]);
    setEditingId(null);
  }
  function reorder(direction: "front" | "back") {
    update(draft => {
      const items = draft.slides[slideIndex].elements,
        rest = items.filter(item => !selectedIds.includes(item.id) || item.locked),
        moved = items.filter(item => selectedIds.includes(item.id) && !item.locked);
      draft.slides[slideIndex].elements = direction === "front" ? [...rest, ...moved] : [...moved, ...rest];
    });
  }
  function stepLayer(id: string, direction: number) {
    update(draft => {
      const items = draft.slides[slideIndex].elements,
        index = items.findIndex(item => item.id === id),
        target = index + direction;
      if (target < 0 || target >= items.length || items[index].locked) return;
      [items[index], items[target]] = [items[target], items[index]];
    });
  }
  const align: StudioApi["align"] = axis => {
    const items = selected.filter(item => !item.locked);
    if (!items.length) return;
    const bounds =
      items.length > 1 ? selectionBounds(items)! : { x: 0, y: 0, width: format.width, height: format.height };
    update(draft => {
      for (const item of draft.slides[slideIndex].elements) {
        if (!items.some(element => element.id === item.id)) continue;
        if (axis === "left") item.x = bounds.x;
        if (axis === "right") item.x = bounds.x + bounds.width - item.width;
        if (axis === "center-x") item.x = bounds.x + (bounds.width - item.width) / 2;
        if (axis === "top") item.y = bounds.y;
        if (axis === "bottom") item.y = bounds.y + bounds.height - item.height;
        if (axis === "center-y") item.y = bounds.y + (bounds.height - item.height) / 2;
      }
    });
  };
  function distribute() {
    const items = selected.filter(item => !item.locked).sort((a, b) => a.x - b.x);
    if (items.length < 3) return;
    const bounds = selectionBounds(items)!,
      gap = (bounds.width - items.reduce((sum, item) => sum + item.width, 0)) / (items.length - 1),
      positions = new Map<string, number>();
    let x = bounds.x;
    for (const item of items) {
      positions.set(item.id, x);
      x += item.width + gap;
    }
    update(draft => {
      for (const item of draft.slides[slideIndex].elements)
        if (positions.has(item.id)) item.x = positions.get(item.id)!;
    });
  }
  function fillPage() {
    patchSelected({ x: 0, y: 0, width: format.width, height: format.height, rotation: 0, fit: "cover", radius: 0 });
  }
  function select(ids: string[]) {
    if (readonly) return;
    if (replacing && !ids.includes(replacing)) setReplacing(undefined);
    setPlaying(false);
    if (editingId && !ids.includes(editingId)) setEditingId(null);
    const groups = new Set(
      slide.elements
        .filter(item => ids.includes(item.id))
        .map(item => item.groupId)
        .filter(Boolean),
    );
    const next = groups.size
      ? [
          ...new Set([
            ...ids,
            ...slide.elements.filter(item => item.groupId && groups.has(item.groupId)).map(item => item.id),
          ]),
        ]
      : ids;
    if (next.join() !== selectedIds.join())
      setTray(current => (current === "position" && next.length ? current : null));
    if (compact && next.length) setLibrary(null);
    setSelectedIds(next);
  }
  function edit(id: string) {
    const element = slide.elements.find(item => item.id === id);
    if (readonly || !element || element.type !== "text" || element.locked) return;
    setSelectedIds([id]);
    setTray(null);
    setPlaying(false);
    setEditingId(id);
  }

  // ---- Pages --------------------------------------------------------------------------------------------------------
  function selectSlide(index: number) {
    setReplacing(undefined);
    setSlideIndex(index);
    setSelectedIds([]);
    setEditingId(null);
    setPlaying(false);
    setTimeMs(projectRef.current.slides.slice(0, index).reduce((sum, item) => sum + item.durationMs, 0));
  }
  function addSlide() {
    if (project.slides.length >= MAX_PAGES) return;
    const next = createSlide(project.brand);
    next.name = t("Neue Seite");
    update(draft => draft.slides.splice(slideIndex + 1, 0, next));
    selectSlide(slideIndex + 1);
  }
  function copySlide() {
    if (project.slides.length >= MAX_PAGES) return;
    const next = clone(slide);
    next.id = uid();
    const groups = new Map<string, string>();
    next.elements.forEach(item => {
      item.id = uid();
      if (item.groupId) {
        if (!groups.has(item.groupId)) groups.set(item.groupId, uid());
        item.groupId = groups.get(item.groupId);
      }
    });
    update(draft => draft.slides.splice(slideIndex + 1, 0, next));
    selectSlide(slideIndex + 1);
  }
  function removeSlide() {
    if (project.slides.length === 1) return;
    update(draft => draft.slides.splice(slideIndex, 1));
    selectSlide(Math.max(0, slideIndex - 1));
  }
  function moveSlide(id: string, to: number) {
    const from = projectRef.current.slides.findIndex(item => item.id === id);
    if (from < 0 || to < 0 || to >= projectRef.current.slides.length || from === to) return;
    update(draft => {
      const [item] = draft.slides.splice(from, 1);
      draft.slides.splice(to, 0, item);
    });
    selectSlide(to);
  }

  // ---- Saving -------------------------------------------------------------------------------------------------------
  // Every change is saved by itself a moment later. What is typed meanwhile stays and goes out with the next round.
  async function saveOnce(): Promise<boolean> {
    setSaving(true);
    const key = JSON.stringify(projectRef.current);
    const submitted = clone(projectRef.current);
    if (!submitted.title.trim()) submitted.title = t("Ohne Namen");
    try {
      projectSchema.parse(submitted);
      const snapshot = await request<SocialSnapshot>("/save", {
        idempotencyKey: uid(),
        baseRevision: revision.current,
        project: submitted,
      });
      if (projectRef.current.id === submitted.id) {
        revision.current = snapshot.revision;
        savedKeyRef.current = key;
        setSavedKey(key);
      }
      const summary = summarize(snapshot);
      designs.forget(summary.id);
      setProjects(items =>
        items.some(item => item.id === summary.id)
          ? items.map(item => (item.id === summary.id ? summary : item))
          : [summary, ...items],
      );
      setFailedKey(null);
      setError("");
      return true;
    } catch (reason) {
      setFailedKey(key);
      if (!(reason instanceof ApiError && reason.status === 409)) setError(message(reason));
      return false;
    } finally {
      setSaving(false);
    }
  }
  function save(): Promise<boolean> {
    if (loading || exporting || uploading || brandSaving) return Promise.resolve(false);
    running.current ??= saveOnce().finally(() => {
      running.current = null;
    });
    return running.current;
  }
  /** Everything up to this moment is on the server. */
  async function flush(create = false): Promise<boolean> {
    for (let round = 0; round < 5; round++) {
      if (running.current) await running.current;
      const unchanged = JSON.stringify(projectRef.current) === savedKeyRef.current;
      if (unchanged && (!create || revision.current > 0)) return true;
      if (!(await save())) return false;
    }
    return false;
  }
  const saveRef = useRef(save);
  useLayoutEffect(() => {
    saveRef.current = save;
  });
  useEffect(() => {
    if (!dirty || conflict || saving || readonly || failedKey === projectKey) return;
    const timer = setTimeout(() => void saveRef.current(), SAVE_AFTER);
    return () => clearTimeout(timer);
  }, [dirty, conflict, saving, readonly, failedKey, projectKey]);
  useEffect(() => {
    const online = () => setFailedKey(null);
    window.addEventListener("online", online);
    return () => window.removeEventListener("online", online);
  }, []);
  /** Leaves the design only once it is safe; asks when that is not possible. */
  async function guarded(action: () => void) {
    if (!open) {
      action();
      return;
    }
    if (readonly) return;
    if (await flush()) action();
    else setPendingAction(() => action);
  }
  const guardRef = useRef<SocialNavigationGuard>(() => {});
  useLayoutEffect(() => {
    guardRef.current = action => void guarded(action);
  });
  useEffect(() => {
    onGuardReady?.(action => guardRef.current(action));
    return () => onGuardReady?.(null);
  }, [onGuardReady]);

  // ---- Opening and closing ------------------------------------------------------------------------------------------
  /** Designs are fetched as soon as the pointer is on them, so the click finds them there. */
  const [designs] = useState(() => nearby(id => request<SocialSnapshot>(`/projects/${encodeURIComponent(id)}`)));
  /** `unsaved`: the design is stored on its own right away, not only after the first change. */
  function applySnapshot(snapshot: SocialSnapshot, unsaved = false) {
    replace(clone(snapshot.project));
    revision.current = snapshot.revision;
    savedKeyRef.current = unsaved ? "" : JSON.stringify(snapshot.project);
    setSavedKey(savedKeyRef.current);
    setFailedKey(null);
    setSlideIndex(0);
    setSelectedIds([]);
    setEditingId(null);
    setReplacing(undefined);
    undo.current = [];
    redo.current = [];
    updateHistoryView(value => value + 1);
    setPlaying(false);
    setTimeMs(0);
    setZoom("fit");
    setTray(null);
    setInspector(false);
    setError("");
    setConflict(false);
    lastEdit.current.key = "";
  }
  function show(snapshot: SocialSnapshot, options: { unsaved?: boolean; library?: LibraryId | null } = {}) {
    const work = () => {
      applySnapshot(snapshot, options.unsaved);
      setLibrary(options.library ?? null);
      setOpen(true);
      setOpening(null);
    };
    if (open) work();
    else transition("cms-open", work);
  }
  async function loadProject(id: string) {
    if (opening) return;
    setOpening(id);
    if (open) setLoading(true);
    setError("");
    try {
      show(await designs.get(id));
    } catch (reason) {
      setError(message(reason));
      setOpening(null);
    } finally {
      setLoading(false);
    }
  }
  const close = () =>
    void guarded(() => {
      setPlaying(false);
      setLibrary(null);
      setTray(null);
      transition("cms-close", () => {
        setOpen(false);
        setError("");
      });
    });
  // A reload leads back into the design that was open.
  const openId = open ? project.id : null;
  useEffect(() => {
    if (!openId) return;
    try {
      sessionStorage.setItem(OPEN_KEY, openId);
    } catch {
      /* storage blocked */
    }
    return () => {
      try {
        sessionStorage.removeItem(OPEN_KEY);
      } catch {
        /* storage blocked */
      }
    };
  }, [openId]);
  useEffect(() => {
    if (requestedProject || initialSuggestion) return;
    try {
      const stored = sessionStorage.getItem(OPEN_KEY);
      if (stored && initial.projects.some(item => item.id === stored && item.revision > 0)) void loadProject(stored);
    } catch {
      /* storage blocked */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the studio opens
  }, []);
  function createSuggestedPost(post: SocialSuggestion) {
    void guarded(() => {
      show(
        {
          project: socialProjectFromSuggestion(open ? projectRef.current.brand : defaultBrand, post),
          revision: 0,
          updatedAt: null,
        },
        { unsaved: true, library: "caption" },
      );
      announce(t("Der Vorschlag ist ein neues Design. Bitte Text und Bild prüfen."));
    });
  }
  const appliedSuggestion = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!initialSuggestion || appliedSuggestion.current === initialSuggestion.id) return;
    appliedSuggestion.current = initialSuggestion.id;
    createSuggestedPost(initialSuggestion.post);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- applies every suggestion once
  }, [initialSuggestion]);
  const openedPlannerSource = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!requestedProject || openedPlannerSource.current === requestedProject.requestId) return;
    openedPlannerSource.current = requestedProject.requestId;
    void guarded(() => void loadProject(requestedProject.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- opens every request once
  }, [requestedProject]);
  function makeNew(type: NewDesign) {
    const next = createProject(defaultBrand, type === "reel" ? "reel" : "post");
    next.title = t(NEW_TITLES[type]);
    if (type === "square" || type === "story" || type === "landscape") next.formatId = type;
    if (type === "carousel") next.slides.push(createSlide(next.brand), createSlide(next.brand));
    next.slides.forEach((item, index) => (item.name = t("Seite {number}", { number: index + 1 })));
    show({ project: next, revision: 0, updatedAt: null }, { library: "templates" });
  }
  function startFrom(template: SocialProject) {
    const next = duplicateProject(template);
    next.title = t(template.title);
    next.tags = [];
    show({ project: next, revision: 0, updatedAt: null });
  }
  /** Inside a design a template fills the empty page or comes as a page of its own. */
  function placeTemplate(template: SocialProject) {
    if (readonly) return;
    const source =
      (template.formatId === project.formatId
        ? template
        : templateIn(template.id, project.formatId, project.brand, pictures)) ?? template;
    const pages = duplicateProject(source).slides;
    const whole = isEmptyPage(slide.elements);
    if (project.slides.length + pages.length - (whole ? 1 : 0) > MAX_PAGES) {
      setError("Ein Design hat höchstens 30 Seiten.");
      return;
    }
    const at = whole ? slideIndex : slideIndex + 1;
    update(draft => {
      draft.slides.splice(at, whole ? 1 : 0, ...pages);
      if (!draft.caption) draft.caption = template.caption;
      // The name of the template replaces one the studio gave, never one a person has typed.
      if (draft.slides.length === pages.length && givenTitle(draft.title, templates, t))
        draft.title = t(template.title);
    });
    selectSlide(at);
    if (compact) setLibrary(null);
  }
  async function copyDesign(id?: string) {
    const make = (source: SocialProject) => {
      const next = duplicateProject(source);
      next.title = t("{name}, Kopie", { name: source.title.slice(0, 130) });
      show({ project: next, revision: 0, updatedAt: null }, { unsaved: true });
    };
    if (!id) {
      const source = clone(projectRef.current);
      void guarded(() => make(source));
      return;
    }
    setOpening(id);
    try {
      make((await designs.get(id)).project);
    } catch (reason) {
      setError(message(reason));
      setOpening(null);
    }
  }
  function copyInFormat(formatId: FormatId, asReel: boolean) {
    if (readonly) return;
    const source = clone(projectRef.current);
    void guarded(() => {
      try {
        const copy = projectSchema.parse(createFormatVariant(source, formatId, asReel ? "reel" : "post"));
        copy.title = t("{name}, {format}", {
          name: source.title.slice(0, 110),
          format: asReel ? t("Reel") : formatOf({ formatId }).ratio,
        });
        show({ project: copy, revision: 0, updatedAt: null }, { unsaved: true });
        setSafeGuides(true);
        announce(t("Als Kopie angelegt. Das erste Design bleibt, wie es ist."));
      } catch (reason) {
        setError(message(reason));
      }
    });
  }
  async function archive(item: { id: string; title: string; revision: number }) {
    setArchiving(null);
    setLoading(true);
    try {
      await request("/archive", { idempotencyKey: uid(), baseRevision: item.revision, id: item.id });
      setProjects(items => items.filter(entry => entry.id !== item.id));
      if (open) {
        savedKeyRef.current = JSON.stringify(projectRef.current);
        setSavedKey(savedKeyRef.current);
        transition("cms-close", () => setOpen(false));
      }
      announce(t("Archiviert."));
    } catch (reason) {
      setError(message(reason));
    } finally {
      setLoading(false);
    }
  }
  async function planCurrent() {
    if (readonly || !onOpenPlanner) return;
    if (await flush(true)) onOpenPlanner(projectRef.current.id);
  }

  // ---- Pictures, videos, files, brand -------------------------------------------------------------------------------
  function chooseAsset(asset: SocialAsset, logo = false) {
    if (logo) {
      update(draft => {
        draft.brand.logoSrc = asset.src;
      });
      return;
    }
    const layer = replacingLayer;
    if (layer) {
      if (readonly || studioVideo(asset) !== (layer.type === "video")) return;
      patchElement(layer.id, { src: asset.src, ...(layer.type === "video" ? { clipStartMs: 0 } : {}) });
      setReplacing(undefined);
      setLibrary(null);
      return;
    }
    if (!isVideoAsset(asset)) {
      const ratio = (asset.height || 1) / (asset.width || 1),
        width = Math.min(format.width * 0.8, (format.height * 0.8) / ratio);
      add("image", { name: asset.name.slice(0, 100), src: asset.src, width, height: width * ratio, fit: "cover" });
      return;
    }
    if (slide.elements.filter(item => item.type === "video").length >= 2) {
      setError("Auf einer Seite haben zwei Videos Platz. Verwenden Sie eine weitere Seite.");
      return;
    }
    const ratio = asset.height / asset.width,
      width = Math.min(format.width * 0.72, (format.height * 0.65) / ratio);
    add("video", { name: asset.name.slice(0, 100), src: asset.src, width, height: width * ratio, fit: "contain" });
    setPlaying(false);
    setLibrary(null);
  }
  async function uploadVideo(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget,
      file = input.files?.[0];
    if (!file || readonly) return;
    if (replacingLayer?.type !== "video" && slide.elements.filter(item => item.type === "video").length >= 2) {
      setError("Auf einer Seite haben zwei Videos Platz. Verwenden Sie eine weitere Seite.");
      input.value = "";
      return;
    }
    setUploading(true);
    setVideoProgress(0);
    setError("");
    try {
      const asset = await uploadStudioVideo(file, setVideoProgress);
      setAssets(items => [asset, ...items]);
      later.current = () => chooseAsset(asset);
    } catch (reason) {
      setError(message(reason));
    } finally {
      setUploading(false);
      setVideoProgress(null);
      input.value = "";
    }
  }
  /** What waits for the end of an upload: the design can be changed again only after it. */
  const later = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (readonly || !later.current) return;
    const work = later.current;
    later.current = null;
    work();
  });
  async function uploadImage(file: File, logo: boolean) {
    setUploading(true);
    setError("");
    try {
      const body = new FormData();
      body.set("file", file);
      body.set("idempotencyKey", uid());
      const response = await adminApi<{ ok: boolean; result: SocialAsset; error?: string }>(
        "/api/admin/social/assets",
        { method: "POST", body },
      );
      if (!response.ok) throw new Error(response.error || "Das Bild konnte nicht hochgeladen werden.");
      setAssets(items => [response.result, ...items]);
      later.current = () => chooseAsset(response.result, logo);
    } catch (reason) {
      setError(message(reason));
    } finally {
      setUploading(false);
    }
  }
  function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) void uploadImage(file, logoUpload.current);
    logoUpload.current = false;
  }
  async function importProject(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      if (file.size > 1_200_000) throw new Error("Diese Datei ist zu groß für ein Social-Design. Erlaubt sind 1,2 MB.");
      const parsed = projectSchema.parse(JSON.parse(await file.text()));
      void guarded(() => {
        const next = duplicateProject(parsed);
        next.title = parsed.title;
        show({ project: next, revision: 0, updatedAt: null }, { unsaved: true });
      });
    } catch (reason) {
      setError(
        reason instanceof SyntaxError || (reason && typeof reason === "object" && "issues" in reason)
          ? "In dieser Datei steckt kein Social-Design. Wählen Sie eine Datei mit der Endung .social.json."
          : message(reason),
      );
    }
  }
  async function saveBrand() {
    if (brandSaving) return;
    setBrandSaving(true);
    setError("");
    try {
      const brand = brandSchema.parse(clone(projectRef.current.brand)),
        result = await request<{ brand: SocialBrandProfile; revision: number }>("/brand", {
          idempotencyKey: uid(),
          baseRevision: brandRevision.current,
          brand,
        });
      brandRevision.current = result.revision;
      setDefaultBrand(clone(result.brand));
      announce(t("Neue Designs beginnen jetzt mit dieser Marke."));
    } catch (reason) {
      setError(message(reason));
    } finally {
      setBrandSaving(false);
    }
  }
  function toggleKind() {
    if (readonly) return;
    if (project.kind === "post" && duration > 90000) {
      setError("Reels dürfen höchstens 90 Sekunden lang sein.");
      return;
    }
    remember();
    const next = clone(projectRef.current);
    next.kind = next.kind === "post" ? "reel" : "post";
    replace(next.kind === "reel" ? resizeProject(next, "story") : next);
    setSelectedIds([]);
    setTray(null);
    setPlaying(false);
  }

  // ---- Panels -------------------------------------------------------------------------------------------------------
  function toggleLibrary(id: LibraryId) {
    if (id !== "images") setReplacing(undefined);
    setLibrary(current => (current === id ? null : id));
    setTray(null);
    if (compact) setInspector(false);
    setPlaying(false);
  }
  function toggleTray(id: TrayId) {
    setTray(current => (current === id ? null : id));
    if (compact) {
      setLibrary(null);
      setInspector(false);
    }
    setPlaying(false);
  }
  function toggleInspector() {
    setTray(null);
    setInspector(value => !value);
    if (compact) setLibrary(null);
  }
  async function toggleFullscreen() {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await room.current?.requestFullscreen?.().catch(() => undefined);
  }

  // ---- Keyboard -----------------------------------------------------------------------------------------------------
  const keys = useRef<(event: KeyboardEvent) => void>(() => {});
  useLayoutEffect(() => {
    keys.current = event => {
      if (!open || document.querySelector("dialog:modal")) return;
      const command = event.metaKey || event.ctrlKey,
        key = event.key.toLowerCase();
      if (command && key === "s") {
        event.preventDefault();
        setFailedKey(null);
        void flush(true);
        return;
      }
      if (command && ["+", "=", "-", "0", "1"].includes(key)) {
        event.preventDefault();
        if (key === "0") setZoom("fit");
        else if (key === "1") setZoom(1);
        else zoomStep(key === "-" ? -1 : 1);
        return;
      }
      const target = event.target as HTMLElement;
      if (target.closest("input,textarea,select,[contenteditable=true],[popover]") || readonly) return;
      if (command && key === "z") {
        event.preventDefault();
        if (event.shiftKey) doRedo();
        else doUndo();
      } else if (command && key === "y") {
        event.preventDefault();
        doRedo();
      } else if (command && key === "d") {
        event.preventDefault();
        duplicateSelected();
      } else if (command && key === "a") {
        event.preventDefault();
        setSelectedIds(slide.elements.filter(item => !item.locked && !item.hidden).map(item => item.id));
      } else if (command && key === "c") {
        clipboard.current = clone(selected);
      } else if (command && key === "v" && clipboard.current.length) {
        event.preventDefault();
        const next = clipboard.current.map(item => ({
          ...clone(item),
          id: uid(),
          groupId: undefined,
          x: item.x + 30,
          y: item.y + 30,
        }));
        if (slide.elements.length + next.length <= 100) {
          update(draft => draft.slides[slideIndex].elements.push(...next));
          setSelectedIds(next.map(item => item.id));
        }
      } else if (command || event.altKey) {
        return;
      } else if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        removeSelected();
      } else if (event.key === "Escape") {
        if (playing) setPlaying(false);
        else if (tray) setTray(null);
        else if (selectedIds.length) setSelectedIds([]);
        else if (library) setLibrary(null);
        else setInspector(false);
      } else if (event.key === "Enter" && selected.length === 1 && !target.closest("button, a")) {
        event.preventDefault();
        edit(selected[0].id);
      } else if (event.key === " " && !target.closest("button, a") && (reel || project.slides.length > 1)) {
        event.preventDefault();
        togglePlay();
      } else if (
        ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key) &&
        selected.length &&
        !target.closest("[role='toolbar'], [role='radiogroup'], [data-bottom-strip], [data-sheet]")
      ) {
        event.preventDefault();
        const step = event.shiftKey ? 10 : 1;
        update(draft => {
          for (const item of draft.slides[slideIndex].elements)
            if (selectedIds.includes(item.id) && !item.locked) {
              item.x += event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
              item.y += event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
            }
        }, "nudge");
      }
    };
  });
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => keys.current(event);
    const change = () => setFullscreen(Boolean(document.fullscreenElement));
    window.addEventListener("keydown", keydown);
    document.addEventListener("fullscreenchange", change);
    return () => {
      window.removeEventListener("keydown", keydown);
      document.removeEventListener("fullscreenchange", change);
    };
  }, []);
  useEffect(() => {
    onDirtyChange?.(dirty || (open && readonly));
  }, [dirty, open, readonly, onDirtyChange]);
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);
  useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  // ---- Playing ------------------------------------------------------------------------------------------------------
  function togglePlay() {
    if (playing) {
      setPlaying(false);
      return;
    }
    setSelectedIds([]);
    setEditingId(null);
    setTray(null);
    if (timeMs >= duration - 60) setTimeMs(0);
    setPlaying(true);
  }
  useEffect(() => {
    if (!playing) return;
    let raf = 0,
      last = performance.now();
    const tick = (now: number) => {
      const elapsed = now - last;
      if (elapsed >= 1000 / 30) {
        last = now;
        setTimeMs(time => Math.min(duration, time + Math.min(100, elapsed)));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, duration]);
  useEffect(() => {
    if (playing && timeMs >= duration) setPlaying(false);
  }, [playing, timeMs, duration]);
  // While it plays, the strip shows which page is on.
  useEffect(() => {
    if (!playing) return;
    let end = 0;
    const index = project.slides.findIndex(item => timeMs < (end += item.durationMs));
    if (index >= 0) setSlideIndex(index);
  }, [playing, timeMs, project.slides]);

  // ---- The floor ----------------------------------------------------------------------------------------------------
  const strip = !phone;
  const player = reel || playing || slide.elements.some(item => item.type === "video");
  const inset = phone
    ? { x: 16, top: 16, bottom: 58 }
    : { x: compact ? 40 : 56, top: 28, bottom: (strip ? 104 : 28) + (player ? 48 : 0) };
  useLayoutEffect(() => {
    const node = stage.current;
    if (!open || !node) return;
    const read = () => setArea({ width: node.clientWidth, height: node.clientHeight });
    read();
    const observer = new ResizeObserver(read);
    observer.observe(node);
    return () => observer.disconnect();
  }, [open]);
  const fit = Math.max(
    0.02,
    Math.min((area.width - 2 * inset.x) / format.width, (area.height - inset.top - inset.bottom) / format.height),
  );
  const scale = zoom === "fit" ? fit : zoom;
  function zoomStep(direction: 1 | -1) {
    const next = direction > 0 ? ZOOMS.find(step => step > scale * 1.02) : ZOOMS.findLast(step => step < scale * 0.98);
    if (next) setZoom(next);
  }
  const zoomRef = useRef({ scale, fit });
  useLayoutEffect(() => {
    zoomRef.current = { scale, fit };
  });
  // Two fingers and the wheel with Ctrl enlarge the page around the place they are at.
  useEffect(() => {
    const node = stage.current;
    if (!open || !node) return;
    const zoomTo = (next: number, x: number, y: number) => {
      const before = zoomRef.current.scale;
      const value = Math.min(4, Math.max(zoomRef.current.fit * 0.6, next));
      const box = node.getBoundingClientRect();
      const left = node.scrollLeft + x - box.left,
        top = node.scrollTop + y - box.top;
      setZoom(Math.abs(value / zoomRef.current.fit - 1) < 0.03 ? "fit" : value);
      requestAnimationFrame(() => {
        node.scrollLeft = (left * value) / before - (x - box.left);
        node.scrollTop = (top * value) / before - (y - box.top);
      });
    };
    let pinch: { distance: number; scale: number } | null = null;
    const span = (touches: TouchList) =>
      Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
    const touch = (event: TouchEvent) => {
      if (event.touches.length !== 2) {
        pinch = null;
        return;
      }
      event.preventDefault();
      if (!pinch) pinch = { distance: span(event.touches), scale: zoomRef.current.scale };
      else
        zoomTo(
          (pinch.scale * span(event.touches)) / pinch.distance,
          (event.touches[0].clientX + event.touches[1].clientX) / 2,
          (event.touches[0].clientY + event.touches[1].clientY) / 2,
        );
    };
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      zoomTo(zoomRef.current.scale * Math.exp(-event.deltaY * 0.004), event.clientX, event.clientY);
    };
    node.addEventListener("touchstart", touch, { passive: false });
    node.addEventListener("touchmove", touch, { passive: false });
    node.addEventListener("touchend", touch);
    node.addEventListener("touchcancel", touch);
    node.addEventListener("wheel", wheel, { passive: false });
    return () => {
      node.removeEventListener("touchstart", touch);
      node.removeEventListener("touchmove", touch);
      node.removeEventListener("touchend", touch);
      node.removeEventListener("touchcancel", touch);
      node.removeEventListener("wheel", wheel);
    };
  }, [open]);
  // The on-screen keyboard: sheets and the bar stand above it.
  const [keyboard, setKeyboard] = useState({ lift: 0, visible: 0 });
  useEffect(() => {
    if (!open || !compact) return;
    const viewport = window.visualViewport;
    const read = () => {
      const node = room.current;
      if (!node) return;
      const lift = keyboardLift(node.getBoundingClientRect().bottom, viewport ?? null);
      const visible = Math.round(viewport?.height ?? window.innerHeight);
      setKeyboard(now => (now.lift === lift && now.visible === visible ? now : { lift, visible }));
    };
    read();
    viewport?.addEventListener("resize", read);
    viewport?.addEventListener("scroll", read);
    return () => {
      viewport?.removeEventListener("resize", read);
      viewport?.removeEventListener("scroll", read);
    };
  }, [open, compact]);
  // A picture from the desktop lands on the page.
  function drop(files: FileList) {
    const file = [...files].find(item => /^image\/(?:jpeg|png|webp)$/.test(item.type));
    if (file && !readonly) void uploadImage(file, false);
    else setError("Hier lassen sich Bilder als JPEG, PNG oder WebP ablegen.");
  }

  const api: StudioApi = {
    project,
    slide,
    slideIndex,
    selected,
    selectedIds,
    readonly,
    format,
    update,
    patchSelected,
    patchSlide,
    patchElement,
    add,
    select,
    edit,
    duplicateSelected,
    removeSelected,
    reorder,
    stepLayer,
    align,
    distribute,
    fillPage,
    changeFormat: next => {
      if (reel && next !== "story") return;
      remember();
      replace(resizeProject(projectRef.current, next));
      setSelectedIds([]);
    },
    toggleKind,
    copyInFormat,
    replaceMedia: () => {
      const layer = selected[0];
      if (selected.length !== 1 || layer.locked || (layer.type !== "image" && layer.type !== "video")) return;
      setReplacing(layer.id);
      setLibrary("images");
      setTray(null);
      setPlaying(false);
    },
  };
  const active = selected.length > 0;
  const state: WorkState = conflict
    ? "conflict"
    : saving
      ? "saving"
      : failedKey === projectKey && dirty
        ? "error"
        : dirty
          ? "dirty"
          : "saved";
  const stateText = conflict
    ? t("In anderem Fenster geändert")
    : state === "saving"
      ? t("Wird gespeichert …")
      : state === "error"
        ? t("Speichern fehlgeschlagen")
        : state === "dirty"
          ? t("Nicht gespeichert")
          : revision.current
            ? t("Gespeichert")
            : t("Noch unverändert");
  const isEmpty = isEmptyPage(slide.elements);
  const seconds = (ms: number) => {
    const total = Math.round(ms / 100) / 10;
    return `${Math.floor(total / 60)}:${String(Math.floor(total % 60)).padStart(2, "0")}`;
  };
  const pageItems = (
    <>
      <MenuItem icon={Copy} disabled={project.slides.length >= MAX_PAGES} onSelect={copySlide}>
        {t("Seite duplizieren")}
      </MenuItem>
      <MenuItem disabled={slideIndex === 0} onSelect={() => moveSlide(slide.id, slideIndex - 1)}>
        {t("Nach vorne schieben")}
      </MenuItem>
      <MenuItem
        disabled={slideIndex === project.slides.length - 1}
        onSelect={() => moveSlide(slide.id, slideIndex + 1)}
      >
        {t("Nach hinten schieben")}
      </MenuItem>
      <MenuLine />
      <MenuItem icon={Trash2} tone="danger" disabled={project.slides.length === 1} onSelect={removeSlide}>
        {t("Seite löschen")}
      </MenuItem>
    </>
  );
  const rewrite = () => {
    const element = selected.length === 1 && selected[0].type === "text" && !selected[0].locked ? selected[0] : null;
    if (!element) {
      openAssistant();
      return;
    }
    const before = element.text || "";
    openAssistant({
      target: {
        id: `${project.id}:${slide.id}:${element.id}`,
        label: t("Text im Design"),
        text: before,
        apply: text => {
          const now = projectRef.current.slides
            .find(item => item.id === slide.id)
            ?.elements.find(item => item.id === element.id);
          if (!now || now.locked || (now.text || "") !== before) return false;
          patchRef.current(element.id, text);
          return true;
        },
      },
    });
  };
  const patchRef = useRef((_id: string, _text: string) => {});
  useLayoutEffect(() => {
    patchRef.current = (id, text) => {
      setSelectedIds([id]);
      update(draft => {
        for (const item of draft.slides)
          for (const element of item.elements)
            if (element.id === id) {
              element.text = text;
              element.height = Math.max(element.height, textHeight(element));
            }
      });
    };
  });

  const sheetTitle = library && t(LIBRARY_TITLES[library]);
  const mediaApi = {
    assets: media,
    uploading,
    videoProgress,
    onImage: (logo = false) => {
      logoUpload.current = logo;
      fileInput.current?.click();
    },
    onVideo: () => videoInput.current?.click(),
    onUse: (asset: SocialAsset) => chooseAsset(asset),
    onLogo: (asset: SocialAsset) => chooseAsset(asset, true),
  };
  const nav = onOpenPlanner && (
    <SocialWorkflowNav current="studio" disabled={loading} onPlanner={() => onOpenPlanner(undefined, undefined)} />
  );
  const showDock = active && !playing;

  return (
    <div className={styles.root} data-social-studio="">
      <div inert={open}>
        <SocialStart
          projects={savedDesigns}
          brand={defaultBrand}
          pictures={pictures}
          templates={templates}
          opening={opening}
          openId={openId}
          error={open ? "" : error}
          nav={nav}
          disabled={Boolean(opening) || loading}
          onNew={makeNew}
          onImport={() => importInput.current?.click()}
          onTemplate={startFrom}
          onNear={id => void designs.get(id).catch(() => undefined)}
          onOpen={id => void loadProject(id)}
          onPlan={onOpenPlanner ? id => onOpenPlanner(id) : undefined}
          onCopy={id => void copyDesign(id)}
          onArchive={item => setArchiving({ id: item.id, title: item.title, revision: item.revision })}
          onAssistant={assistantEnabled ? () => openAssistant() : undefined}
        />
      </div>
      {open && (
        <Workroom
          ref={room}
          label={t("Design bearbeiten: {name}", { name: project.title })}
          data-social-editor=""
          style={
            {
              "--room-lift": `${keyboard.lift}px`,
              ...(keyboard.visible ? { "--room-visible": `${keyboard.visible}px` } : {}),
            } as CSSProperties
          }
          onDragOver={event => {
            if (!Array.from(event.dataTransfer.types).includes("Files")) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = readonly ? "none" : "copy";
          }}
          onDrop={event => {
            if (!Array.from(event.dataTransfer.types).includes("Files")) return;
            event.preventDefault();
            drop(event.dataTransfer.files);
          }}
          back={{ label: t("Zurück zu allen Designs"), onClick: close, disabled: readonly }}
          name={project.title}
          nameLabel={t("Name des Designs")}
          nameMaxLength={140}
          onName={value =>
            update(draft => {
              draft.title = value;
            }, "title")
          }
          state={state}
          stateText={stateText}
          stateAction={state === "error" ? { label: t("Erneut versuchen"), onClick: () => void save() } : undefined}
          barLabel={active ? t("Ausgewähltes Element") : t("Seite und Design")}
          onLeaveBar={() => stage.current?.focus()}
          bar={
            compact ? undefined : active ? (
              <SelectionBar
                api={api}
                tray={tray}
                inspectorOpen={inspector}
                mod={mod}
                onTray={toggleTray}
                onMore={toggleInspector}
              />
            ) : (
              <PageBar api={api} tray={tray} inspectorOpen={inspector} onTray={toggleTray} onMore={toggleInspector} />
            )
          }
          undo={{ can: undo.current.length > 0 && !readonly, onClick: doUndo, keys: `${mod}+Z` }}
          redo={{ can: redo.current.length > 0 && !readonly, onClick: doRedo, keys: `${mod}+⇧+Z` }}
          end={
            <>
              <Menu label={t("Mehr")} className={groundButtonClass} align="end">
                {phone && (
                  <MenuItem icon={Redo2} disabled={!redo.current.length} onSelect={doRedo}>
                    {t("Wiederholen")}
                  </MenuItem>
                )}
                {phone && (
                  <MenuItem icon={Download} onSelect={() => setExportOpen(true)}>
                    {t("Herunterladen")}
                  </MenuItem>
                )}
                {assistantEnabled && (
                  <MenuItem icon={Sparkles} onSelect={rewrite}>
                    {selected.length === 1 && selected[0].type === "text"
                      ? t("Text umschreiben lassen")
                      : t("Assistenten fragen")}
                  </MenuItem>
                )}
                {!reel && project.slides.length > 0 && (
                  <MenuItem icon={playing ? Pause : Play} onSelect={togglePlay}>
                    {playing ? t("Anhalten") : t("Als Video ansehen")}
                  </MenuItem>
                )}
                <MenuLine />
                {compact && (
                  <>
                    <MenuItem icon={Scaling} onSelect={() => toggleTray("format")}>
                      {t("Format ändern")}
                    </MenuItem>
                    <MenuItem icon={SlidersHorizontal} onSelect={toggleInspector}>
                      {t("Alle Einstellungen")}
                    </MenuItem>
                  </>
                )}
                <MenuItem icon={Copy} onSelect={() => void copyDesign()}>
                  {t("Kopie bearbeiten")}
                </MenuItem>
                <MenuLine />
                <MenuItem icon={Eye} checked={safeGuides} onSelect={() => setSafeGuides(!safeGuides)}>
                  {t("Hilfslinien")}
                </MenuItem>
                {!phone && (
                  <>
                    <MenuItem icon={Magnet} checked={snapping} onSelect={() => setSnapping(!snapping)}>
                      {t("An Kanten einrasten")}
                    </MenuItem>
                    <MenuItem icon={fullscreen ? Minimize2 : Maximize2} onSelect={() => void toggleFullscreen()}>
                      {fullscreen ? t("Vollbild verlassen") : t("Vollbild")}
                    </MenuItem>
                  </>
                )}
                {revision.current > 0 && (
                  <>
                    <MenuLine />
                    <MenuItem
                      icon={Archive}
                      onSelect={() =>
                        void flush().then(
                          ok =>
                            ok && setArchiving({ id: project.id, title: project.title, revision: revision.current }),
                        )
                      }
                    >
                      {t("Archivieren …")}
                    </MenuItem>
                  </>
                )}
              </Menu>
              {!phone && onOpenPlanner && (
                <button
                  type="button"
                  className={groundButtonClass}
                  aria-label={t("Herunterladen")}
                  title={t("Herunterladen")}
                  data-action="export"
                  onClick={() => setExportOpen(true)}
                >
                  <Download size={19} strokeWidth={1.75} aria-hidden="true" />
                </button>
              )}
              {onOpenPlanner ? (
                <RoomAction
                  icon={CalendarDays}
                  data-action="plan"
                  data-wide={phone ? "" : undefined}
                  disabled={readonly}
                  onClick={() => void planCurrent()}
                >
                  {t("Planen")}
                </RoomAction>
              ) : (
                <RoomAction icon={Download} data-action="export" onClick={() => setExportOpen(true)}>
                  {t("Herunterladen")}
                </RoomAction>
              )}
            </>
          }
          toolsLabel={t("Einfügen")}
          tools={
            phone ? undefined : (
              <>
                {TOOLS.map(item => (
                  <RailItem
                    key={item.id}
                    icon={<item.icon size={21} strokeWidth={1.75} />}
                    label={t(item.label)}
                    expanded={library === item.id}
                    controls={LIBRARY_ELEMENT_ID}
                    data-library={item.id}
                    onClick={() => toggleLibrary(item.id)}
                  />
                ))}
                <RailSpace />
                {DESIGN_TOOLS.map(item => (
                  <RailItem
                    key={item.id}
                    icon={<item.icon size={21} strokeWidth={1.75} />}
                    label={t(item.label)}
                    expanded={library === item.id}
                    controls={LIBRARY_ELEMENT_ID}
                    data-library={item.id}
                    onClick={() => toggleLibrary(item.id)}
                  />
                ))}
              </>
            )
          }
          dock={
            phone ? (
              showDock ? (
                <SelectionDock
                  api={api}
                  tray={tray}
                  onTray={toggleTray}
                  onMore={toggleInspector}
                  onDone={() => select([])}
                />
              ) : (
                <DockRow label={t("Einfügen")}>
                  {TOOLS.map(item => (
                    <DockItem
                      key={item.id}
                      icon={<item.icon size={21} strokeWidth={1.75} />}
                      label={t(item.label)}
                      expanded={library === item.id}
                      controls={LIBRARY_ELEMENT_ID}
                      data-library={item.id}
                      onClick={() => toggleLibrary(item.id)}
                    />
                  ))}
                  <DockItem
                    icon={<PaintBucket size={21} strokeWidth={1.75} />}
                    label={t("Hintergrund")}
                    expanded={tray === "background"}
                    controls={TRAY_ELEMENT_ID}
                    onClick={() => toggleTray("background")}
                  />
                  {(reel || project.slides.length > 1) && (
                    <DockItem
                      icon={<Timer size={21} strokeWidth={1.75} />}
                      label={t("Dauer")}
                      expanded={tray === "timing"}
                      controls={TRAY_ELEMENT_ID}
                      onClick={() => toggleTray("timing")}
                    />
                  )}
                  {DESIGN_TOOLS.map(item => (
                    <DockItem
                      key={item.id}
                      icon={<item.icon size={21} strokeWidth={1.75} />}
                      label={t(item.label)}
                      expanded={library === item.id}
                      controls={LIBRARY_ELEMENT_ID}
                      data-library={item.id}
                      onClick={() => toggleLibrary(item.id)}
                    />
                  ))}
                </DockRow>
              )
            ) : undefined
          }
          floating={
            compact && !phone && showDock ? (
              <SelectionDock
                api={api}
                tray={tray}
                onTray={toggleTray}
                onMore={toggleInspector}
                onDone={() => select([])}
              />
            ) : undefined
          }
        >
          <div className={styles.stageArea} data-side={inspector && !phone ? "" : undefined}>
            <div
              ref={stage}
              className={styles.stage}
              tabIndex={0}
              role="region"
              aria-label={t("Arbeitsfläche")}
              data-social-stage=""
              onPointerDown={(event: ReactPointerEvent) => {
                if (!(event.target as HTMLElement).closest("[data-paper]") && !event.button) select([]);
              }}
            >
              <div
                className={styles.inner}
                style={{ padding: `${inset.top}px ${inset.x}px ${inset.bottom}px` }}
                data-ready={area.width ? "" : undefined}
              >
                <div data-paper="" style={{ width: Math.round(format.width * scale) }}>
                  <ViewTransition name={socialTransitionName(project.id)} share="studio-work" default="none">
                    <div>
                      <CanvasStage
                        project={project}
                        index={slideIndex}
                        selectedIds={selectedIds}
                        playing={playing}
                        timeMs={timeMs}
                        safeGuides={safeGuides}
                        snapping={snapping}
                        disabled={readonly}
                        scale={scale}
                        coarse={coarse}
                        editingId={editingId}
                        onSelect={select}
                        onStart={() => remember()}
                        onTransform={elements => {
                          const draft = clone(projectRef.current);
                          const byId = new Map(elements.map(element => [element.id, element]));
                          draft.slides[slideIndex].elements = draft.slides[slideIndex].elements.map(element => {
                            const next = byId.get(element.id);
                            if (!next) return element;
                            if (next.type === "text") next.height = Math.max(next.height, textHeight(next));
                            return next;
                          });
                          replace(draft);
                        }}
                        onCommit={() => {
                          lastEdit.current.key = "";
                          updateHistoryView(value => value + 1);
                        }}
                        onEdit={edit}
                        onText={text => patchSelected({ text }, "text")}
                        onStopEdit={() => setEditingId(null)}
                      />
                    </div>
                  </ViewTransition>
                </div>
              </div>
            </div>
            {isEmpty && !library && !playing && area.width > 0 && (
              <div className={styles.empty} data-dark={isDark(slide.background) || undefined}>
                <strong>{t("Womit fangen Sie an?")}</strong>
                <div>
                  {TOOLS.slice(0, 4).map(item => (
                    <button key={item.id} type="button" onClick={() => toggleLibrary(item.id)}>
                      <item.icon size={24} strokeWidth={1.6} aria-hidden="true" />
                      {t(item.label)}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {(uploading || (loading && !saving)) && (
              <div className={studio.hint} role="status">
                <span>{uploading ? t("Datei wird hochgeladen …") : t("Einen Moment …")}</span>
              </div>
            )}
            {conflict ? (
              <div className={styles.banner} role="alert">
                <p>
                  {t(
                    "Dieses Design wurde in einem anderen Fenster geändert. Ihre Fassung ist hier noch da, aber nicht gespeichert.",
                  )}
                </p>
                <div>
                  <Button
                    onClick={() => {
                      designs.forget(project.id);
                      void loadProject(project.id);
                    }}
                  >
                    {t("Andere Fassung laden")}
                  </Button>
                  <Button
                    variant="primary"
                    onClick={() => {
                      const copy = duplicateProject(projectRef.current);
                      copy.title = t("{name}, Kopie", { name: project.title.slice(0, 130) });
                      show({ project: copy, revision: 0, updatedAt: null }, { unsaved: true });
                    }}
                  >
                    {t("Meine Fassung als Kopie behalten")}
                  </Button>
                </div>
              </div>
            ) : (
              error && (
                <div className={styles.banner} role="alert">
                  <p>{t(error)}</p>
                  <div>
                    <Button onClick={() => setError("")}>{t("Verstanden")}</Button>
                  </div>
                </div>
              )
            )}
            {player && (
              <div className={styles.player} data-phone={phone || undefined}>
                <button type="button" aria-label={playing ? t("Anhalten") : t("Abspielen")} onClick={togglePlay}>
                  {playing ? (
                    <Pause size={18} strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Play size={18} strokeWidth={1.75} aria-hidden="true" />
                  )}
                </button>
                <input
                  type="range"
                  aria-label={t("Zeitpunkt im Video")}
                  aria-valuetext={`${seconds(timeMs)} / ${seconds(duration)}`}
                  min={0}
                  max={duration}
                  step={100}
                  value={Math.min(timeMs, duration)}
                  onChange={event => {
                    const time = Number(event.target.value);
                    setPlaying(false);
                    let end = 0;
                    const index = project.slides.findIndex(item => time < (end += item.durationMs));
                    if (index >= 0 && index !== slideIndex) selectSlide(index);
                    setTimeMs(time);
                  }}
                />
                <span>{`${seconds(timeMs)} / ${seconds(duration)}`}</span>
              </div>
            )}
            {strip && (
              <PageStrip
                label={t("Seiten des Designs")}
                groups={[
                  {
                    id: "pages",
                    pages: project.slides.map((item, index) => ({
                      id: item.id,
                      label: t("Seite {number}", { number: index + 1 }),
                      hint: item.name,
                      ratio: format.width / format.height,
                      number: project.slides.length > 1 ? index + 1 : undefined,
                    })),
                  },
                ]}
                current={slide.id}
                onPick={id => selectSlide(project.slides.findIndex(item => item.id === id))}
                onMove={project.slides.length > 1 && !readonly ? moveSlide : undefined}
                onAdd={project.slides.length < MAX_PAGES && !readonly ? addSlide : undefined}
                addLabel={t("Leere Seite nach dieser einfügen")}
                menu={
                  <Menu label={t("Seite")} className={stripMenuClass} align="end" side="top">
                    {pageItems}
                  </Menu>
                }
                render={(id, height) => (
                  <CanvasPreview
                    project={project}
                    index={project.slides.findIndex(item => item.id === id)}
                    label=""
                    width={(height * format.width) / format.height}
                  />
                )}
              />
            )}
            {phone && !active && (
              <PageChip expanded={tray === "pages"} controls={TRAY_ELEMENT_ID} onClick={() => toggleTray("pages")}>
                {t("Seite {number} von {count}", { number: slideIndex + 1, count: project.slides.length })}
              </PageChip>
            )}
            {!phone && !(compact && active) && (
              <ZoomPill
                value={`${Math.round(scale * 100)} %`}
                fit={zoom === "fit"}
                mod={mod}
                onStep={zoomStep}
                onFit={() => setZoom("fit")}
                onActual={() => setZoom(1)}
              >
                <MenuItem checked={safeGuides} onSelect={() => setSafeGuides(!safeGuides)}>
                  {t("Hilfslinien")}
                </MenuItem>
              </ZoomPill>
            )}
          </div>
          {library && (
            <FloorSheet
              key={library}
              side="left"
              id={LIBRARY_ELEMENT_ID}
              title={sheetTitle!}
              data-library-sheet={library}
              onClose={() => {
                setLibrary(null);
                setReplacing(undefined);
              }}
            >
              <div className={styles.sheet}>
                {library === "templates" && (
                  <TemplateSheet
                    api={api}
                    templates={sheetTemplates(templates, project, defaultBrand, pictures)}
                    onUse={placeTemplate}
                  />
                )}
                {library === "text" && <TextSheet api={api} />}
                {library === "shapes" && <ShapeSheet api={api} />}
                {library === "images" && (
                  <MediaSheet
                    api={api}
                    media={mediaApi}
                    replacing={replacingLayer}
                    onStopReplacing={() => {
                      setReplacing(undefined);
                      setLibrary(null);
                    }}
                  />
                )}
                {library === "brand" && (
                  <BrandSheet
                    api={api}
                    media={mediaApi}
                    defaultBrand={defaultBrand}
                    saving={brandSaving}
                    onSave={() => void saveBrand()}
                  />
                )}
                {library === "layers" && <LayerSheet api={api} />}
                {library === "caption" && <CaptionSheet api={api} />}
              </div>
            </FloorSheet>
          )}
          {inspector && (
            <FloorSheet
              side="right"
              id={PROPERTIES_ELEMENT_ID}
              title={inspectorTitle(selected, t)}
              focus={false}
              onClose={() => setInspector(false)}
            >
              <SocialInspector key={selectedIds.join() || slide.id} api={api} />
            </FloorSheet>
          )}
          {tray && (
            <RoomTray
              key={tray}
              id={TRAY_ELEMENT_ID}
              title={t(TRAY_TITLES[tray])}
              width={tray === "format" ? 340 : tray === "font" ? 300 : 320}
              keepTextFocus={Boolean(editingId)}
              onClose={() => setTray(null)}
            >
              {tray === "pages" ? (
                <div className={styles.pages}>
                  {project.slides.map((item, index) => (
                    <button
                      key={item.id}
                      type="button"
                      aria-current={index === slideIndex || undefined}
                      onClick={() => {
                        selectSlide(index);
                        setTray(null);
                      }}
                    >
                      <CanvasPreview project={project} index={index} label="" width={104} />
                      <span>{t("Seite {number}", { number: index + 1 })}</span>
                    </button>
                  ))}
                  <div>
                    <Button disabled={project.slides.length >= MAX_PAGES} onClick={addSlide}>
                      {t("Neue Seite")}
                    </Button>
                    <Menu
                      label={t("Diese Seite")}
                      trigger={t("Diese Seite")}
                      className="cms-button"
                      align="end"
                      side="top"
                    >
                      {pageItems}
                    </Menu>
                  </div>
                </div>
              ) : (
                <TrayContent id={tray} api={api} />
              )}
            </RoomTray>
          )}
        </Workroom>
      )}
      <input
        ref={fileInput}
        className={styles.srOnly}
        type="file"
        tabIndex={-1}
        aria-hidden="true"
        accept="image/png,image/jpeg,image/webp"
        onChange={upload}
      />
      <input
        ref={videoInput}
        className={styles.srOnly}
        type="file"
        tabIndex={-1}
        aria-hidden="true"
        accept="video/mp4,video/webm,.mp4,.webm"
        onChange={event => void uploadVideo(event)}
      />
      <input
        ref={importInput}
        className={styles.srOnly}
        type="file"
        tabIndex={-1}
        aria-hidden="true"
        accept="application/json,.json"
        onChange={event => void importProject(event)}
      />
      {exportOpen && open && (
        <ExportDesign
          project={project}
          slideIndex={slideIndex}
          savedDesigns={savedDesigns}
          request={request}
          message={message}
          onBusy={setExporting}
          onClose={() => setExportOpen(false)}
        />
      )}
      {archiving && (
        <Modal
          title={t("Design archivieren?")}
          description={t(
            "„{name}“ verschwindet aus dem Social-Studio und lässt sich hier nicht zurückholen. Bereits geplante Beiträge bleiben im Planer.",
            { name: archiving.title },
          )}
          onClose={() => setArchiving(null)}
          footer={
            <>
              <Button onClick={() => setArchiving(null)}>{t("Behalten")}</Button>
              <Button variant="danger" onClick={() => void archive(archiving)}>
                {t("Archivieren")}
              </Button>
            </>
          }
        >
          {null}
        </Modal>
      )}
      {pendingAction && (
        <Modal
          title={t("Ihre letzten Änderungen sind noch nicht gespeichert")}
          description={t(
            "Gerade hat das Speichern nicht geklappt. Verlassen Sie das Design jetzt, gehen sie verloren.",
          )}
          onClose={() => setPendingAction(null)}
          footer={
            <>
              <Button
                variant="danger"
                onClick={() => {
                  const action = pendingAction;
                  savedKeyRef.current = JSON.stringify(projectRef.current);
                  setSavedKey(savedKeyRef.current);
                  setPendingAction(null);
                  setConflict(false);
                  action();
                }}
              >
                {t("Ohne Speichern verlassen")}
              </Button>
              <Button onClick={() => setPendingAction(null)}>{t("Weiter bearbeiten")}</Button>
              <Button
                variant="primary"
                busy={saving}
                onClick={() => {
                  const action = pendingAction;
                  void flush().then(ok => {
                    if (!ok) return;
                    setPendingAction(null);
                    action();
                  });
                }}
              >
                {t("Noch einmal speichern")}
              </Button>
            </>
          }
        >
          {error && <Notice tone="error">{t(error)}</Notice>}
        </Modal>
      )}
    </div>
  );
}
/** The templates as they will look in this design: its format, its colours. */
function sheetTemplates(
  templates: SocialProject[],
  project: SocialProject,
  brand: SocialBrandProfile,
  pictures: ReturnType<typeof templatePictures>,
) {
  if (project.kind === "reel") return templates;
  const list = equal(project.brand, brand) ? templates : getSeedProjects(project.brand, pictures);
  return list.map(item =>
    item.kind === "post" ? (templateIn(item.id, project.formatId, project.brand, pictures) ?? item) : item,
  );
}
export default SocialStudio;
