"use client";

// The Design Studio editor in the workroom (../studio/workroom.tsx): the page large in the middle, inserting on the left,
// the controls of the selection in the head, pages in a strip below, properties on request. Loaded on demand when a
// design is opened. Every change is a document snapshot (undo/redo) and is saved automatically.
// Phones and tablets edit by touch: a dock to insert (phone), a bar for the selection with small panels above it, and
// the properties as a sheet (see mobile-bar.tsx).

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  CircleHelp,
  Clapperboard,
  Compass,
  Download,
  Eye,
  Film,
  Image as ImageIcon,
  Keyboard,
  Layers,
  LoaderCircle,
  PaintBucket,
  Palette,
  QrCode,
  Redo2,
  Scaling,
  Shapes,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Type,
} from "lucide-react";
import { VideoTimeline } from "./video/timeline";
import { VideoPreview } from "./video/player";
import { VideoInspector } from "./video/video-inspector";
import { CaptionsDialog, MusicDialog } from "./video/dialogs";
import { VideoExportDialog } from "./video/video-export-dialog";
import { useVideoEditing } from "./video/use-video-editing";
import { FLYER_FONT_IDS } from "@/lib/flyers/fonts";
import videoStyles from "./video/video.module.css";
import { FormatCatalog, type CatalogChoice } from "./format-catalog";
import { PRESET_BY_ID } from "@/lib/flyers/format-catalog";
import { resizeDocument } from "@/lib/flyers/resize";
import { UnitContext } from "./unit-context";
import { isDark } from "@/lib/flyers/brand";
import { MAX_PAGES, formatInfo, hasFreePages, isDigital, specsOf } from "@/lib/flyers/formats";
import {
  alignElements,
  centerOnPage,
  distributeElements,
  hasElement,
  type AlignMode,
  type AlignTarget,
} from "@/lib/flyers/geometry";
import {
  fillFrame,
  graphicName,
  insertFrame,
  loadedGraphicCatalog,
  type GraphicDef,
  type GraphicPalette,
} from "@/lib/flyers/graphics";
import {
  applyParagraphSettings,
  applyRunStyle,
  comparePositions,
  orderRange,
  paragraphText,
  plainText,
  resolveRun,
  setBaseStyle,
  stylesInRange,
  textStyleKey,
  type RunPatch,
} from "@/lib/flyers/rich-text";
import {
  defaultTextStyle,
  type FlyerDocument,
  type FlyerElement,
  type FlyerPanel,
  type FlyerProject,
  type GraphicElement,
  type Paragraph,
  type ShapeElement,
  type TextElement,
  type TextStyle,
  type Alignment,
  type ListKind,
} from "@/lib/flyers/schema";
import { nextAlignment, revealDelta, snapsToFit } from "@/lib/flyers/touch";
import { serialized } from "@/lib/flyers/save-queue";
import { SAFE_MARGIN_MM, roundMm } from "@/lib/flyers/units";
import { fontsInUse } from "@/lib/flyers/fonts";
import type { MediaAsset } from "@/lib/types";
import { Kbd, Menu, MenuItem, MenuLine } from "../admin-kit";
import { ApiError, Button, Modal, Notice, Toggle, api, errorMessage } from "../admin-ui";
import { PageChip, PageStrip } from "../studio/page-strip";
import { useQuestion } from "../studio/question";
import {
  FloorSheet,
  RailItem,
  RailSpace,
  RoomAction,
  WIDE_ROOM,
  Workroom,
  ZoomPill,
  groundButtonClass,
  useMedia,
} from "../studio/workroom";
import studio from "../studio/studio.module.css";
import { Canvas, elementLabel, type ElementUpdates } from "./canvas";
import { PageGrid, PageMenu, pageGroups, type PageActions } from "./design-pages";
import { ElementTray } from "./element-tray";
import { PanelView } from "./element-view";
import { ExportDialog } from "./export-dialog";
import { ImagePicker, pickedFromAsset, uploadToMediaLibrary, type PickedImage } from "./image-picker";
import { BackgroundFields, IconChooser, Inspector, type TextInfo } from "./inspector";
import { LayerList } from "./layer-list";
import { ShapeChooser, brandShape, type ShapePreset } from "./shape-picker";
import { GraphicChooser } from "./graphic-picker";
import {
  ContextBar,
  DoneButton,
  LogoGlyph,
  TRAY_ELEMENT_ID,
  ToolDock,
  Tray,
  useKeyboardLift,
  type TrayId,
} from "./mobile-bar";
import { ALIGN_OPTIONS, PositionControls } from "./position";
import { wordAt } from "./text-dom";
import type { FormatCommand, TextSelectionState } from "./text-editor";
import { useFlyerText, type FlyerText } from "./i18n";
import { useFlyerBrand } from "./brand-context";
import { PageBar, SelectionBar } from "./selection-bar";
import { StylePanel } from "./style-panel";
import { EditorTour, TipLine, startTour } from "./tour";
import { designTransitionName } from "./design-name";
import { DocColorsContext } from "./doc-colors";
import { documentColors } from "@/lib/flyers/palettes";
import styles from "./flyers.module.css";

export type FlyerUnsaved = "pending" | "failed" | null;
type SaveState = "saved" | "saving" | "dirty" | "error" | "conflict";
type Dialog =
  | null
  | { kind: "image"; target: "insert" | "replace" | "background" }
  | { kind: "export" }
  | { kind: "still" }
  | { kind: "music" }
  | { kind: "captions" }
  | { kind: "shortcuts" }
  | { kind: "resize" };
export interface EditorProps {
  id: string;
  media: MediaAsset[];
  onMediaUploaded: (asset: MediaAsset) => void;
  toast: (text: string, error?: boolean) => void;
  /** Back to the overview, with the design as it is now, so its picture there is the current one. */
  onClose: (latest?: FlyerProject) => void;
  /** Öffnet ein anderes Design (z. B. die Kopie aus „Format ändern“). */
  onOpen?: (id: string) => void;
  /** What is not stored yet: "pending" while a save is due or running, "failed" after one that did not go through. */
  onUnsavedChange?: (state: FlyerUnsaved) => void;
  /** Hilfe-Seite öffnen. */
  onHelp?: () => void;
  /** The design, when the overview has loaded it already: its picture becomes the page on the stage. */
  initial?: FlyerProject;
}

const PHYSICAL = 96 / 25.4; // screen px per mm at 100 %
const GUIDES_KEY = "design-studio:guides";
const PAD = 40;
const PHONE_PAD = 18;
/** The libraries on the left stay while things are chosen on the page or in them; they belong to no selection. */
const LIBRARIES: readonly TrayId[] = ["shapes", "graphics", "icons", "pages"];
const CLIPBOARD_TYPE = "application/x-flyer-studio-elements";
let memoryClipboard: { text: string; elements: FlyerElement[] } | null = null;
let keyboardCutAt = 0;
const newId = (type: string) => `${type}-${crypto.randomUUID().slice(0, 8)}`;
const isMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

export default function FlyerEditor(props: EditorProps) {
  const [unit, setUnit] = useState<"mm" | "px">("mm");
  return (
    <UnitContext.Provider value={unit}>
      <FlyerEditorInner {...props} onUnit={setUnit} />
    </UnitContext.Provider>
  );
}

function FlyerEditorInner({
  id,
  media,
  onMediaUploaded,
  toast,
  onClose,
  onOpen,
  onUnsavedChange,
  onHelp,
  onUnit,
  initial,
}: EditorProps & { onUnit: (unit: "mm" | "px") => void }) {
  const { t, language } = useFlyerText();
  const { office, palette, swatches: extraSwatches, siteFonts } = useFlyerBrand();
  const untitled = t("Unbenanntes Design");
  const [doc, setDoc] = useState<FlyerDocument | null>(initial?.doc ?? null);
  const docRef = useRef<FlyerDocument | null>(initial?.doc ?? null);
  const [name, setName] = useState(initial?.name ?? "");
  const nameRef = useRef(initial?.name ?? "");
  const revision = useRef(initial?.revision ?? 0);
  const project = useRef<FlyerProject | null>(initial ?? null);
  const touched = useRef(false);
  const saved = useRef(initial ? JSON.stringify({ name: initial.name, doc: initial.doc }) : "");
  const [save, setSave] = useState<SaveState>("saved");
  const [loadError, setLoadError] = useState("");
  const history = useRef<{ past: FlyerDocument[]; future: FlyerDocument[]; key: string; at: number }>({
    past: [],
    future: [],
    key: "",
    at: 0,
  });
  const [historyState, setHistoryState] = useState({ undo: false, redo: false });
  const [panelId, setPanelId] = useState(initial?.doc.panels[0].id ?? "");
  const [selection, setSelection] = useState<string[]>([]);
  const [editing, setEditing] = useState<{ id: string; initial: { x: number; y: number } | "all" | "end" } | null>(
    null,
  );
  const [textSelection, setTextSelection] = useState<TextSelectionState | null>(null);
  const [pending, setPending] = useState<RunPatch | null>(null);
  const [cropId, setCropId] = useState<string | null>(null);
  const [zoomMode, setZoomMode] = useState<"fit" | number>("fit");
  const [fitZoom, setFitZoom] = useState(2);
  const [guides, setGuidesState] = useState(() => {
    try {
      return localStorage.getItem(GUIDES_KEY) === "1";
    } catch {
      return false;
    }
  });
  const setGuides = (value: boolean) => {
    setGuidesState(value);
    try {
      localStorage.setItem(GUIDES_KEY, value ? "1" : "0");
    } catch {
      // Private windows may refuse: the choice then lasts until the editor closes.
    }
  };
  const [dialog, setDialog] = useState<Dialog>(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [ask, question] = useQuestion();
  const [styleOpen, setStyleOpen] = useState(false);
  const docColors = useMemo(() => (doc ? documentColors(doc).slice(0, 12) : []), [doc]);
  /** "In den Hintergrund" also locks the graphic (the inspector's check box). */
  const [lockBackground, setLockBackground] = useState(true);
  /** Several elements: align them to each other or move them together on the page. Shared by all position controls. */
  const [alignTo, setAlignTo] = useState<AlignTarget>("selection");
  /** Touch bar "Mehrere": taps add to the selection until it is empty again or "Fertig". */
  const [multiSelect, setMultiSelect] = useState(false);
  const phone = useMedia("(max-width: 759px)");
  const compact = !useMedia(WIDE_ROOM);
  const coarse = useMedia("(pointer: coarse)");
  /** The open library or the open panel of the bar; a panel is tied to the selection it was opened for. */
  const [trayState, setTrayState] = useState<{ id: TrayId; for: string } | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const stageRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const keyboard = useKeyboardLift(editorRef);

  // ---- Loading and saving --------------------------------------------------------------------------------------
  useEffect(() => {
    if (docRef.current) return;
    let active = true;
    api<{ flyer: FlyerProject }>(`/api/admin/flyers/item?id=${encodeURIComponent(id)}`)
      .then(({ flyer }) => {
        if (!active) return;
        project.current = flyer;
        docRef.current = flyer.doc;
        setDoc(flyer.doc);
        setName(flyer.name);
        nameRef.current = flyer.name;
        revision.current = flyer.revision;
        saved.current = JSON.stringify({ name: flyer.name, doc: flyer.doc });
        setPanelId(flyer.doc.panels[0].id);
      })
      .catch(error => active && setLoadError(errorMessage(error, t)));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- another CMS language must not load the design again over unsaved edits
  }, [id]);

  const saving = useRef<Promise<boolean> | null>(null);
  const mounted = useRef(true);
  const conflicted = useRef(false);
  const saveNow = useCallback(
    (force = false): Promise<boolean> =>
      serialized(saving, async () => {
        const current = docRef.current;
        if (!current) return true;
        const body = { name: nameRef.current.trim() || untitled, doc: current };
        const json = JSON.stringify(body);
        if (json === saved.current && !force) {
          setSave("saved");
          return true;
        }
        setSave("saving");
        try {
          const result = await api<{ revision: number }>("/api/admin/flyers/item", {
            method: "PUT",
            body: JSON.stringify({ id, revision: revision.current, ...body, ...(force ? { force: true } : {}) }),
          });
          revision.current = result.revision;
          saved.current = json;
          touched.current = true;
          conflicted.current = false;
          const now = JSON.stringify({ name: nameRef.current.trim() || untitled, doc: docRef.current });
          setSave(now === json ? "saved" : "dirty");
          return true;
        } catch (error) {
          conflicted.current = error instanceof ApiError && error.status === 409;
          setSave(conflicted.current ? "conflict" : "error");
          // The open editor shows a conflict as a notice with a choice; after leaving only the message is left.
          if (!conflicted.current || !mounted.current) toast(errorMessage(error, t), true);
          return false;
        }
      }),
    [id, toast, t, untitled],
  );
  // The workspace asks before it leaves a design whose last save failed (and before signing out while one is pending).
  const failed = useRef(false);
  useEffect(() => {
    if (save === "saved") failed.current = false;
    if (save === "conflict" || save === "error") failed.current = true;
    onUnsavedChange?.(failed.current ? "failed" : save === "saved" ? null : "pending");
  }, [save, onUnsavedChange]);
  useEffect(() => () => onUnsavedChange?.(null), [onUnsavedChange]);

  const dirtyJson = doc ? JSON.stringify({ name: name.trim() || untitled, doc }) : "";
  useEffect(() => {
    if (!doc || save === "conflict") return;
    // Undone back to the stored state. While a save runs, that one stores something else, so the timer below follows it.
    if (dirtyJson === saved.current && !saving.current) {
      setSave("saved");
      return;
    }
    setSave(current => (current === "saving" ? current : "dirty"));
    const timer = setTimeout(() => {
      void saveNow();
    }, 1200);
    return () => clearTimeout(timer);
  }, [dirtyJson]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (
        docRef.current &&
        JSON.stringify({ name: nameRef.current.trim() || untitledRef.current, doc: docRef.current }) !== saved.current
      ) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, []);

  // Leaving the area (navigation, sign-out) saves what the autosave timer has not sent yet.
  const saveRef = useRef(saveNow);
  saveRef.current = saveNow;
  const untitledRef = useRef(untitled);
  untitledRef.current = untitled;
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (
        docRef.current &&
        !conflicted.current &&
        JSON.stringify({ name: nameRef.current.trim() || untitledRef.current, doc: docRef.current }) !== saved.current
      )
        void saveRef.current();
    };
  }, []);
  async function leave() {
    if (
      save !== "saved" &&
      !(await saveNow()) &&
      !(await ask({
        title: t("Ohne Speichern schließen?"),
        description: t("Die letzten Änderungen konnten nicht gespeichert werden und gehen dabei verloren."),
        action: t("Trotzdem schließen"),
        stay: t("Weiter bearbeiten"),
        danger: true,
      }))
    )
      return;
    onClose(
      project.current && docRef.current
        ? {
            ...project.current,
            name: nameRef.current.trim() || untitled,
            doc: docRef.current,
            revision: revision.current,
            updatedAt: touched.current ? new Date().toISOString() : project.current.updatedAt,
          }
        : undefined,
    );
  }
  async function reloadLatest() {
    let flyer: FlyerProject;
    try {
      flyer = (await api<{ flyer: FlyerProject }>(`/api/admin/flyers/item?id=${encodeURIComponent(id)}`)).flyer;
    } catch (error) {
      toast(errorMessage(error, t), true);
      return;
    }
    conflicted.current = false;
    docRef.current = flyer.doc;
    setDoc(flyer.doc);
    setName(flyer.name);
    nameRef.current = flyer.name;
    revision.current = flyer.revision;
    saved.current = JSON.stringify({ name: flyer.name, doc: flyer.doc });
    history.current = { past: [], future: [], key: "", at: 0 };
    setHistoryState({ undo: false, redo: false });
    setSelection([]);
    setEditing(null);
    setCropId(null);
    setSave("saved");
  }

  // ---- Document changes and history -------------------------------------------------------------------------------
  const commit = useCallback((next: FlyerDocument, key = "") => {
    const previous = docRef.current;
    if (!previous || previous === next) return;
    const h = history.current;
    const now = Date.now();
    if (!key || key !== h.key || now - h.at > 1500) {
      h.past.push(previous);
      if (h.past.length > 120) h.past.shift();
    }
    h.key = key;
    h.at = now;
    h.future = [];
    docRef.current = next;
    setDoc(next);
    setHistoryState({ undo: h.past.length > 0, redo: false });
  }, []);
  const silent = useCallback((next: FlyerDocument) => {
    docRef.current = next;
    setDoc(next);
  }, []);
  /** After undo and redo: nothing stays selected or open for editing that is no longer in the document. */
  const dropMissing = useCallback((next: FlyerDocument) => {
    setSelection(current => current.filter(entry => hasElement(next, entry)));
    setEditing(current => (current && hasElement(next, current.id) ? current : null));
    setCropId(current => (current && hasElement(next, current) ? current : null));
  }, []);
  const undo = useCallback(() => {
    const h = history.current;
    const previous = h.past.pop();
    if (!previous || !docRef.current) return;
    h.future.push(docRef.current);
    h.key = "";
    docRef.current = previous;
    setDoc(previous);
    setHistoryState({ undo: h.past.length > 0, redo: true });
    dropMissing(previous);
  }, [dropMissing]);
  const redo = useCallback(() => {
    const h = history.current;
    const next = h.future.pop();
    if (!next || !docRef.current) return;
    h.past.push(docRef.current);
    h.key = "";
    docRef.current = next;
    setDoc(next);
    setHistoryState({ undo: true, redo: h.future.length > 0 });
    dropMissing(next);
  }, [dropMissing]);

  const panel = doc?.panels.find(entry => entry.id === panelId) ?? doc?.panels[0];
  const usedFonts = useMemo(() => (doc ? fontsInUse(doc.panels) : []), [doc]);
  // A font file arrives after the text was laid out with it hidden (font-display: block): lay out again, so text boxes
  // take their real height.
  const [, setFontsLoaded] = useState(0);
  useEffect(() => {
    const fonts = typeof document !== "undefined" ? document.fonts : undefined;
    if (!fonts) return;
    const done = () => setFontsLoaded(count => count + 1);
    fonts.addEventListener("loadingdone", done);
    return () => fonts.removeEventListener("loadingdone", done);
  }, []);
  const pageKey = doc ? doc.panels.map(entry => entry.id).join("|") : "";
  const specs = useMemo(() => (doc ? specsOf(doc) : []), [doc?.type, doc?.orientation, doc?.size, pageKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const spec = specs.find(entry => entry.id === panel?.id) ?? specs[0];

  const mapPanel = useCallback(
    (fn: (panel: FlyerPanel) => FlyerPanel, key = "", targetId?: string) => {
      const current = docRef.current;
      if (!current) return;
      const target = targetId ?? panelIdRef.current;
      commit({ ...current, panels: current.panels.map(entry => (entry.id === target ? fn(entry) : entry)) }, key);
    },
    [commit],
  );
  const panelIdRef = useRef(panelId);
  panelIdRef.current = panel?.id ?? panelId;
  const updateElements = useCallback(
    (updates: ElementUpdates, key = "") => {
      mapPanel(
        entry => ({
          ...entry,
          elements: entry.elements.map(element =>
            updates[element.id] ? ({ ...element, ...updates[element.id] } as FlyerElement) : element,
          ),
        }),
        key,
      );
    },
    [mapPanel],
  );

  // ---- Selection helpers --------------------------------------------------------------------------------------------
  const selected = useMemo(
    () => panel?.elements.filter(element => selection.includes(element.id)) ?? [],
    [panel, selection],
  );
  const single = selected.length === 1 ? selected[0] : null;
  const selectPanel = (next: string) => {
    setEditing(null);
    setCropId(null);
    setSelection([]);
    setPanelId(next);
    setTextSelection(null);
    const spec = specs.find(entry => entry.id === next);
    if (spec) setAnnouncement(t("{page} geöffnet", { page: t(spec.label) }));
  };
  const digitalDoc = doc ? isDigital(doc.type, doc.size) : false;
  // ---- Videomodus (doc.video): Szenen, Animationen, Clips, Musik, Untertitel --------------------------------------------
  const video = useVideoEditing({
    doc,
    docRef,
    commit,
    panelId: panel?.id ?? panelId,
    spec,
    selectPanel,
    setSelection,
    toast,
    onMediaUploaded,
  });
  const videoDoc = Boolean(doc?.video) && digitalDoc;
  const clipInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef({ video, videoDoc, digitalDoc });
  videoRef.current = { video, videoDoc, digitalDoc };
  useEffect(() => onUnit(digitalDoc ? "px" : "mm"), [digitalDoc, onUnit]);

  // ---- Seiten (Carousel, Folien, eigene Größe) --------------------------------------------------------------------------
  const freePages = doc ? hasFreePages(doc.type) : false;
  const addPage = (duplicate: boolean) => {
    const current = docRef.current;
    if (!current || !panel || current.panels.length >= MAX_PAGES) return;
    const used = new Set(current.panels.map(entry => entry.id));
    let number = current.panels.length + 1;
    while (used.has(`seite-${number}`)) number++;
    const pageId = `seite-${number}`;
    const page: FlyerPanel = duplicate
      ? {
          id: pageId,
          background: structuredClone(panel.background),
          elements: panel.elements.map(element => ({ ...structuredClone(element), id: newId(element.type) })),
        }
      : { id: pageId, background: { color: panel.background.color }, elements: [] };
    const at = current.panels.findIndex(entry => entry.id === panel.id) + 1;
    const panels = [...current.panels.slice(0, at), page, ...current.panels.slice(at)];
    commit({ ...current, panels });
    selectPanel(pageId);
  };
  const removePage = () => {
    const current = docRef.current;
    if (!current || !panel || current.panels.length < 2) return;
    const at = current.panels.findIndex(entry => entry.id === panel.id);
    const panels = current.panels.filter(entry => entry.id !== panel.id);
    commit({ ...current, panels });
    selectPanel(panels[Math.max(0, at - 1)].id);
    toast(t("Seite gelöscht. Rückgängig mit {keys}.", { keys: `${isMac() ? "⌘" : "Strg"}+Z` }));
  };
  const placePage = (pageId: string, to: number) => {
    const current = docRef.current;
    const from = current?.panels.findIndex(entry => entry.id === pageId) ?? -1;
    if (!current || from < 0 || from === to) return;
    const panels = [...current.panels];
    const [page] = panels.splice(from, 1);
    panels.splice(to, 0, page);
    commit({ ...current, panels });
    selectPanel(pageId);
  };
  const movePage = (delta: number) => {
    const current = docRef.current;
    if (!current || !panel) return;
    const at = current.panels.findIndex(entry => entry.id === panel.id);
    const to = at + delta;
    if (to < 0 || to >= current.panels.length) return;
    const panels = [...current.panels];
    [panels[at], panels[to]] = [panels[to], panels[at]];
    commit({ ...current, panels });
  };

  useEffect(() => {
    if (single) setAnnouncement(t("{element} ausgewählt", { element: t(elementLabel(single, language)) }));
    else if (selected.length > 1) setAnnouncement(t("{count} Elemente ausgewählt", { count: selected.length }));
  }, [single?.id, selected.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Zoom ------------------------------------------------------------------------------------------------------------
  const pad = phone ? PHONE_PAD : PAD;
  // Room for the strip of pages below the page (on phones for the page chip in the corner).
  const strip = !videoDoc && Boolean(doc) && (specs.length > 1 || (freePages && !phone));
  const foot = !strip ? 0 : phone ? 36 : doc && formatInfo[doc.type].folded ? 88 : 66;
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !spec) return;
    const update = () => {
      const width = stage.clientWidth - pad * 2;
      const height = stage.clientHeight - pad * 2 - foot;
      setFitZoom(Math.max(0.4, Math.min(width / spec.width, height / spec.height)));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [spec?.width, spec?.height, doc !== null, pad, foot]); // eslint-disable-line react-hooks/exhaustive-deps
  const zoom = zoomMode === "fit" ? fitZoom : zoomMode;
  const zoomLimits = useMemo(() => ({ min: Math.max(0.2, fitZoom * 0.5), max: 40 }), [fitZoom]);
  const onPinch = useCallback(
    (value: number, done: boolean) => setZoomMode(done && snapsToFit(value, fitZoom) ? "fit" : value),
    [fitZoom],
  );
  const zoomStep = useCallback(
    (direction: 1 | -1) => {
      setZoomMode(current => {
        const value = current === "fit" ? fitZoom : current;
        return Math.max(0.4, Math.min(40, Math.round(value * (direction > 0 ? 1.25 : 0.8) * 1000) / 1000));
      });
    },
    [fitZoom],
  );

  // ---- Inserting elements ----------------------------------------------------------------------------------------
  function insert(element: FlyerElement, edit = false) {
    mapPanel(entry => ({ ...entry, elements: [...entry.elements, element] }));
    setSelection([element.id]);
    setCropId(null);
    if (edit) setEditing({ id: element.id, initial: "all" });
    else setEditing(null);
    if (phone) setInspectorOpen(false);
  }
  function centered(w: number, h: number) {
    return { x: roundMm((spec.width - w) / 2), y: roundMm((spec.height - h) / 2) };
  }
  function addText() {
    // Social/Bildschirm: gut lesbare Startgröße (~1/22 der kürzeren Seite, bei 1080 px also ~49 px) und breiteres Feld.
    const w = digitalDoc
      ? roundMm(Math.min(spec.width - 2 * SAFE_MARGIN_MM, spec.width * 0.7))
      : Math.min(spec.width - 2 * SAFE_MARGIN_MM - 10, Math.max(90, roundMm(spec.width * 0.6)));
    const element: TextElement = {
      id: newId("text"),
      type: "text",
      ...centered(w, 10),
      w,
      h: 10,
      rotation: 0,
      opacity: 1,
      style: newTextStyle(),
      paragraphs: [{ runs: [{ text: t("Ihr Text") }] }],
    };
    insert(element, true);
  }
  /** Inserts a shape from the library "Formen", in the middle of the page. */
  function addShape(preset: ShapePreset) {
    setTrayState(null);
    insert({
      id: newId("shape"),
      ...brandShape(preset.make({ w: spec.width, h: spec.height }), { line: palette.primary, fill: palette.tint }),
    } as ShapeElement);
    setAnnouncement(t("{shape} eingefügt", { shape: t(preset.label) }));
  }
  /** Inserts a graphic from the library "Grafiken": edge graphics (waves) at their edge, others in the middle. */
  function addGraphic(def: GraphicDef, colorSet: GraphicPalette) {
    setTrayState(null);
    const element: GraphicElement = {
      id: newId("graphic"),
      type: "graphic",
      graphic: def.id,
      ...insertFrame(def, spec),
      rotation: 0,
      opacity: 1,
      colors: def.slots.map(role => colorSet.colors[role]),
      ...(def.stroke !== undefined ? { strokeWidth: def.stroke } : {}),
    };
    insert(element);
    setAnnouncement(t("Grafik „{name}“ eingefügt", { name: graphicName(def, language) }));
  }
  /** "In den Hintergrund": the selection goes behind everything else, locked if the option is on. One undo step. */
  function toBackground() {
    if (!selection.length) return;
    mapPanel(entry => {
      const chosen = entry.elements
        .filter(element => selection.includes(element.id))
        .map(element => (lockBackground ? { ...element, locked: true } : element));
      return { ...entry, elements: [...chosen, ...entry.elements.filter(element => !selection.includes(element.id))] };
    });
    setAnnouncement(lockBackground ? t("In den Hintergrund gelegt und gesperrt") : t("In den Hintergrund gelegt"));
  }
  /** "Seite füllen": the graphic covers the page with its bleed, or runs along its edge (waves). */
  function fillPage() {
    if (single?.type !== "graphic" || single.locked) return;
    const def = loadedGraphicCatalog()?.get(single.graphic);
    if (!def) return;
    updateElements({ [single.id]: fillFrame(def, spec, single) });
    setAnnouncement(t("Grafik füllt die Seite"));
  }
  function addIcon(icon: string) {
    setTrayState(null);
    insert({
      id: newId("icon"),
      type: "icon",
      ...centered(14, 14),
      w: 14,
      h: 14,
      rotation: 0,
      opacity: 1,
      icon,
      color: palette.primary,
      strokeWidth: 2,
    });
  }
  function newTextStyle(): TextStyle {
    const digitalSize = Math.round(((Math.min(spec.width, spec.height) * 4) / 22) * 0.7087);
    return {
      ...defaultTextStyle,
      // Druck: ab A4 mitwachsen (A3 ≈ 16 pt, A0 ≈ 44 pt), damit neuer Text auf Postern nicht winzig ist.
      size: digitalDoc
        ? digitalSize
        : Math.round(defaultTextStyle.size * Math.max(1, Math.min(spec.width, spec.height) / 210)),
      font: siteFonts[siteFonts.length - 1] ?? defaultTextStyle.font,
      color: panel && isDark(panel.background.color) ? "#ffffff" : palette.ink,
    };
  }
  function addQr() {
    const qrId = newId("qr");
    insert({
      id: qrId,
      type: "qr",
      ...centered(30, 30),
      w: 30,
      h: 30,
      rotation: 0,
      opacity: 1,
      qr: office.url
        ? { kind: "url", url: office.url }
        : office.phone
          ? { kind: "tel", number: office.phone }
          : { kind: "url", url: "" },
      color: palette.ink,
      background: "#ffffff",
    });
    // Where it leads is the first question about every new QR code.
    setInspectorOpen(false);
    setTrayState({ id: "qr", for: qrId });
  }
  async function addLogo() {
    const logo = office.logo;
    if (!logo) {
      toast(t("Es ist noch kein Logo hinterlegt. Legen Sie es auf der Startseite unter „Marke“ → Logo fest."), true);
      return;
    }
    const w = Math.min(60, spec.width - 2 * SAFE_MARGIN_MM);
    const h = roundMm((w * logo.height) / logo.width);
    insert({
      id: newId("logo"),
      type: "logo",
      ...centered(w, h),
      w,
      h,
      rotation: 0,
      opacity: 1,
      src: logo.src,
      natural: { w: logo.width, h: logo.height },
      variant: panel && isDark(panel.background.color) ? "white" : "original",
    });
  }
  function placeImage(image: PickedImage, target: "insert" | "replace" | "background") {
    setDialog(null);
    if (target === "background") {
      mapPanel(entry => ({
        ...entry,
        background: {
          ...entry.background,
          image: { src: image.src, natural: image.natural, crop: { zoom: 1, x: 0.5, y: 0.5 }, opacity: 1 },
        },
      }));
      return;
    }
    if (target === "replace" && single?.type === "image") {
      updateElements({ [single.id]: { src: image.src, natural: image.natural, crop: { zoom: 1, x: 0.5, y: 0.5 } } });
      return;
    }
    const w = Math.min(spec.width - 2 * SAFE_MARGIN_MM, spec.width * 0.7);
    const h = roundMm(Math.min(spec.height * 0.6, (w * image.natural.h) / image.natural.w));
    insert({
      id: newId("image"),
      type: "image",
      ...centered(w, h),
      w: roundMm(w),
      h,
      rotation: 0,
      opacity: 1,
      src: image.src,
      natural: image.natural,
      crop: { zoom: 1, x: 0.5, y: 0.5 },
      radius: 0,
      alt: image.name.slice(0, 300),
    });
  }

  // ---- Arranging --------------------------------------------------------------------------------------------------
  function arrange(action: "forward" | "backward" | "front" | "back" | "duplicate" | "delete" | "lock" | "hide") {
    if (!panel || !selection.length) return;
    if (action === "delete") {
      mapPanel(entry => ({ ...entry, elements: entry.elements.filter(element => !selection.includes(element.id)) }));
      setSelection([]);
      setEditing(null);
      setCropId(null);
      setAnnouncement(t("Gelöscht"));
      return;
    }
    if (action === "duplicate") {
      const copies = selected.map(element => ({
        ...structuredClone(element),
        id: newId(element.type),
        x: roundMm(element.x + 5),
        y: roundMm(element.y + 5),
        locked: undefined,
      }));
      mapPanel(entry => ({ ...entry, elements: [...entry.elements, ...copies] }));
      setSelection(copies.map(copy => copy.id));
      return;
    }
    if (action === "lock") {
      const lock = !selected.every(element => element.locked);
      updateElements(Object.fromEntries(selected.map(element => [element.id, { locked: lock || undefined }])));
      return;
    }
    if (action === "hide") {
      const hide = !selected.every(element => element.hidden);
      updateElements(Object.fromEntries(selected.map(element => [element.id, { hidden: hide || undefined }])));
      if (hide) setSelection([]);
      return;
    }
    mapPanel(entry => {
      const list = [...entry.elements];
      const chosen = list.filter(element => selection.includes(element.id));
      const rest = list.filter(element => !selection.includes(element.id));
      if (action === "front") return { ...entry, elements: [...rest, ...chosen] };
      if (action === "back") return { ...entry, elements: [...chosen, ...rest] };
      const step = action === "forward" ? 1 : -1;
      const order = step > 0 ? [...list.keys()].reverse() : [...list.keys()];
      for (const index of order) {
        if (!selection.includes(list[index].id)) continue;
        const target = index + step;
        if (target < 0 || target >= list.length || selection.includes(list[target].id)) continue;
        [list[index], list[target]] = [list[target], list[index]];
      }
      return { ...entry, elements: list };
    });
  }
  // Aligning, centring and distributing: one undo step per click, nothing (and no step) when nothing moves.
  function place(updates: ElementUpdates, message: string) {
    if (!Object.keys(updates).length) {
      setAnnouncement(t("{action}: keine Änderung", { action: message }));
      return;
    }
    updateElements(updates);
    setAnnouncement(message);
  }
  function align(mode: AlignMode) {
    if (!spec) return;
    const target: AlignTarget = selected.length > 1 ? alignTo : "page";
    const option = ALIGN_OPTIONS.find(entry => entry.mode === mode)!;
    place(
      alignElements(selected, mode, { w: spec.width, h: spec.height }, target),
      target === "page"
        ? t("{label} ausgerichtet (an der Seite)", { label: t(option.label) })
        : t("{label} ausgerichtet (aneinander)", { label: t(option.label) }),
    );
  }
  function centerPage() {
    if (spec) place(centerOnPage(selected, { w: spec.width, h: spec.height }), t("Auf der Seite zentriert"));
  }
  function distribute(axis: "horizontal" | "vertical") {
    place(
      distributeElements(selected, axis),
      axis === "horizontal" ? t("Waagerecht verteilt") : t("Senkrecht verteilt"),
    );
  }
  function nudge(dx: number, dy: number) {
    const movable = selected.filter(element => !element.locked);
    if (!movable.length) return;
    updateElements(
      Object.fromEntries(
        movable.map(element => [element.id, { x: roundMm(element.x + dx), y: roundMm(element.y + dy) }]),
      ),
      "nudge",
    );
  }

  // ---- Text formatting ---------------------------------------------------------------------------------------------
  const textElement = (editing ? panel?.elements.find(element => element.id === editing.id) : single) as
    TextElement | undefined;
  const activeText = textElement?.type === "text" ? textElement : undefined;
  const textRange =
    editing && activeText && textSelection?.id === activeText.id
      ? orderRange(textSelection.anchor, textSelection.focus)
      : null;
  const textInfo: TextInfo | null = useMemo(() => {
    if (!activeText) return null;
    const base = activeText.style;
    if (textRange) {
      const collapsed = !comparePositions(textRange[0], textRange[1]);
      const styles = stylesInRange(activeText.paragraphs, base, textRange[0], textRange[1]).map(style =>
        pending && collapsed ? { ...style, ...pending } : style,
      );
      const paragraph = activeText.paragraphs[Math.min(textRange[0].p, activeText.paragraphs.length - 1)];
      return {
        styles,
        base,
        align: paragraph?.align ?? base.align,
        list: paragraph?.list ?? "none",
        scope: collapsed ? "caret" : "selection",
      };
    }
    const styles = activeText.paragraphs.flatMap(paragraph => paragraph.runs.map(run => resolveRun(base, run)));
    const aligns = [...new Set(activeText.paragraphs.map(paragraph => paragraph.align ?? base.align))];
    const lists = [...new Set(activeText.paragraphs.map(paragraph => paragraph.list ?? "none"))];
    return {
      styles,
      base,
      align: aligns.length === 1 ? aligns[0] : undefined,
      list: lists.length === 1 ? (lists[0] as ListKind | "none") : undefined,
      scope: "box",
    };
  }, [activeText, textRange?.[0].p, textRange?.[0].o, textRange?.[1].p, textRange?.[1].o, pending]); // eslint-disable-line react-hooks/exhaustive-deps

  function setText(element: TextElement, next: Partial<TextElement>, key = "") {
    updateElements({ [element.id]: next }, key);
  }
  function applyTextStyle(patch: RunPatch) {
    const key = textStyleKey(patch, activeText ? [activeText.id] : selection);
    if (!activeText) {
      const texts = selected.filter((element): element is TextElement => element.type === "text");
      if (texts.length)
        updateElements(
          Object.fromEntries(texts.map(element => [element.id, setBaseStyle(element, patch as Partial<TextStyle>)])),
          key,
        );
      return;
    }
    if (textRange) {
      const [from, to] = textRange;
      if (comparePositions(from, to)) {
        setText(
          activeText,
          { paragraphs: applyRunStyle(activeText.paragraphs, activeText.style, from, to, patch) },
          key,
        );
        return;
      }
      const word = wordAt(paragraphText(activeText.paragraphs[from.p]), from.o);
      if (word) {
        setText(
          activeText,
          {
            paragraphs: applyRunStyle(
              activeText.paragraphs,
              activeText.style,
              { p: from.p, o: word[0] },
              { p: from.p, o: word[1] },
              patch,
            ),
          },
          key,
        );
        return;
      }
      setPending(current => ({ ...current, ...patch }));
      return;
    }
    const texts = selected.filter((element): element is TextElement => element.type === "text");
    updateElements(
      Object.fromEntries(texts.map(element => [element.id, setBaseStyle(element, patch as Partial<TextStyle>)])),
      key,
    );
  }
  function applyParagraph(patch: { align?: Alignment; list?: ListKind | null }) {
    const targets = activeText
      ? [activeText]
      : selected.filter((element): element is TextElement => element.type === "text");
    const updates: ElementUpdates = {};
    for (const element of targets) {
      if (textRange && element === activeText) {
        const settings = "list" in patch ? { list: patch.list ?? undefined } : { align: patch.align };
        updates[element.id] = {
          paragraphs: applyParagraphSettings(
            element.paragraphs,
            element.style,
            textRange[0].p,
            textRange[1].p,
            settings,
          ),
        };
      } else if (patch.align) updates[element.id] = setBaseStyle(element, { align: patch.align });
      else
        updates[element.id] = {
          paragraphs: applyParagraphSettings(element.paragraphs, element.style, 0, element.paragraphs.length - 1, {
            list: patch.list ?? undefined,
          }),
        };
    }
    updateElements(updates);
  }
  function applyTextBox(patch: Partial<Pick<TextStyle, "lineHeight" | "spaceAfter">>) {
    const targets = activeText
      ? [activeText]
      : selected.filter((element): element is TextElement => element.type === "text");
    updateElements(Object.fromEntries(targets.map(element => [element.id, { style: { ...element.style, ...patch } }])));
  }
  function format(command: FormatCommand) {
    const info = textInfo;
    if (!info) return;
    if (command === "bold") applyTextStyle({ weight: info.styles.every(style => style.weight >= 600) ? 400 : 700 });
    if (command === "italic") applyTextStyle({ italic: !info.styles.every(style => style.italic) });
    if (command === "underline") applyTextStyle({ underline: !info.styles.every(style => style.underline) });
  }

  // ---- Clipboard ----------------------------------------------------------------------------------------------------
  const pasteElements = useCallback(
    (elements: FlyerElement[]) => {
      const copies = elements.map(element => ({
        ...structuredClone(element),
        id: newId(element.type),
        x: roundMm(element.x + 4),
        y: roundMm(element.y + 4),
        locked: undefined,
        hidden: undefined,
      }));
      mapPanel(entry => ({ ...entry, elements: [...entry.elements, ...copies] }));
      setSelection(copies.map(copy => copy.id));
    },
    [mapPanel],
  );

  const selectionKey = selection.join(",");
  const tray: TrayId | null =
    trayState &&
    (trayState.for === selectionKey ||
      (!compact && LIBRARIES.includes(trayState.id)) ||
      // Aligning and layering often goes from one element to the next.
      (!compact && trayState.id === "position" && selected.length > 0))
      ? trayState.id
      : null;
  const stateRef = useRef({ selected, editing, cropId, dialog, single, phone, panel, tray });
  stateRef.current = { selected, editing, cropId, dialog, single, phone, panel, tray };
  useEffect(() => {
    const typing = (target: EventTarget | null) =>
      target instanceof HTMLElement &&
      (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
    const copy = (event: ClipboardEvent, cut: boolean) => {
      const state = stateRef.current;
      if (typing(event.target) || state.dialog || !state.selected.length || state.editing) return;
      const text =
        state.selected
          .filter((element): element is TextElement => element.type === "text")
          .map(element => plainText(element.paragraphs))
          .join("\n\n") ||
        state.selected.map(element => tRef.current(elementLabel(element, languageRef.current))).join(", ");
      memoryClipboard = { text, elements: structuredClone(state.selected) };
      event.clipboardData?.setData("text/plain", text);
      event.clipboardData?.setData(CLIPBOARD_TYPE, JSON.stringify(state.selected));
      event.preventDefault();
      if (cut && Date.now() - keyboardCutAt > 500) {
        arrangeRef.current("delete");
      }
    };
    const paste = (event: ClipboardEvent) => {
      const state = stateRef.current;
      if (typing(event.target) || state.dialog || state.editing) return;
      const transfer = event.clipboardData;
      if (!transfer) return;
      const file = Array.from(transfer.files).find(entry => entry.type.startsWith("image/"));
      if (file) {
        event.preventDefault();
        void uploadToMediaLibrary(file)
          .then(asset => {
            uploadedRef.current(asset);
            return pickedFromAsset(asset);
          })
          .then(image => placeRef.current(image, "insert"))
          .catch(error => toast(errorMessage(error, tRef.current), true));
        return;
      }
      const custom = transfer.getData(CLIPBOARD_TYPE);
      const text = transfer.getData("text/plain");
      let elements: FlyerElement[] | null = null;
      try {
        if (custom) elements = JSON.parse(custom) as FlyerElement[];
      } catch {
        elements = null;
      }
      if (!elements && memoryClipboard && memoryClipboard.text === text) elements = memoryClipboard.elements;
      if (elements?.length) {
        event.preventDefault();
        pasteElements(elements);
        return;
      }
      if (text.trim()) {
        event.preventDefault();
        textFromPaste.current(text);
      }
    };
    const onCopy = (event: ClipboardEvent) => copy(event, false);
    const onCut = (event: ClipboardEvent) => copy(event, true);
    document.addEventListener("copy", onCopy);
    document.addEventListener("cut", onCut);
    document.addEventListener("paste", paste);
    return () => {
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("cut", onCut);
      document.removeEventListener("paste", paste);
    };
  }, [pasteElements, toast]);
  const arrangeRef = useRef(arrange);
  arrangeRef.current = arrange;
  const uploadedRef = useRef(onMediaUploaded);
  uploadedRef.current = onMediaUploaded;
  const tRef = useRef(t);
  tRef.current = t;
  const languageRef = useRef(language);
  languageRef.current = language;
  const placeRef = useRef(placeImage);
  placeRef.current = placeImage;
  /**
   * A picture file dropped on the editor goes into the media library and onto the page, like a pasted one. Without
   * this the browser would open the file and leave the editor.
   */
  function dropFiles(files: FileList) {
    if (stateRef.current.dialog) return;
    const list = Array.from(files);
    const clip = list.find(entry => entry.type.startsWith("video/") || /\.(mp4|mov|m4v|webm)$/i.test(entry.name));
    const sound = list.find(entry => entry.type.startsWith("audio/") || /\.(mp3|m4a|aac|wav|ogg)$/i.test(entry.name));
    if (clip || sound) {
      const { video: v, digitalDoc: digital } = videoRef.current;
      if (!digital) {
        toast(
          tRef.current("Videos und Musik gehen nur bei Social- und Bildschirmformaten, nicht bei Druckformaten."),
          true,
        );
        return;
      }
      v.enableVideo();
      if (clip) void v.addClipFile(clip);
      else if (sound) void v.addMusicFile(sound);
      return;
    }
    const file = Array.from(files).find(entry => entry.type.startsWith("image/")) ?? files[0];
    if (!file) return;
    void uploadToMediaLibrary(file)
      .then(asset => {
        uploadedRef.current(asset);
        return pickedFromAsset(asset);
      })
      .then(image => placeRef.current(image, "insert"))
      .catch(error => toast(errorMessage(error, tRef.current), true));
  }
  const textFromPaste = useRef((text: string) => {
    void text;
  });
  textFromPaste.current = (text: string) => {
    const w = Math.min(spec.width - 2 * SAFE_MARGIN_MM - 10, 90);
    insert({
      id: newId("text"),
      type: "text",
      ...centered(w, 10),
      w,
      h: 10,
      rotation: 0,
      opacity: 1,
      style: newTextStyle(),
      paragraphs: text
        .replace(/\r\n?/g, "\n")
        .split("\n")
        .map(line => ({ runs: [{ text: line }] })),
    });
  };

  // ---- Keyboard --------------------------------------------------------------------------------------------------
  const keyRef = useRef<(event: KeyboardEvent) => void>(() => undefined);
  keyRef.current = (event: KeyboardEvent) => {
    const state = stateRef.current;
    const target = event.target as HTMLElement | null;
    if (
      state.dialog ||
      (target && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)))
    )
      return;
    if (target?.closest?.("dialog")) return;
    // A focused button keeps Enter and Space for itself (e.g. in the inspector or the Position popover).
    if ((event.key === "Enter" || event.key === " ") && target?.closest?.("button")) return;
    const mod = event.metaKey || event.ctrlKey;
    const key = event.key.toLowerCase();
    if (mod && key === "z") {
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
      return;
    }
    if (mod && key === "y") {
      event.preventDefault();
      redo();
      return;
    }
    if (mod && key === "s") {
      event.preventDefault();
      void saveNow();
      return;
    }
    if (mod && key === "p") {
      event.preventDefault();
      setDialog({ kind: "export" });
      return;
    }
    if (mod && (key === "+" || key === "=")) {
      event.preventDefault();
      zoomStep(1);
      return;
    }
    if (mod && key === "-") {
      event.preventDefault();
      zoomStep(-1);
      return;
    }
    if (mod && key === "0") {
      event.preventDefault();
      setZoomMode("fit");
      return;
    }
    if (mod && key === "1") {
      event.preventDefault();
      setZoomMode(PHYSICAL);
      return;
    }
    if (mod && key === "a") {
      event.preventDefault();
      setSelection(state.panel?.elements.filter(element => !element.hidden).map(element => element.id) ?? []);
      return;
    }
    if (mod && key === "d") {
      event.preventDefault();
      arrange("duplicate");
      return;
    }
    if (mod && (key === "c" || key === "x") && state.selected.length) {
      // Also kept in memory and as plain text, because some browsers send no copy event without a text selection.
      const text =
        state.selected
          .filter((element): element is TextElement => element.type === "text")
          .map(element => plainText(element.paragraphs))
          .join("\n\n") || state.selected.map(element => t(elementLabel(element, language))).join(", ");
      memoryClipboard = { text, elements: structuredClone(state.selected) };
      void navigator.clipboard?.writeText(text).catch(() => undefined);
      if (key === "x") {
        keyboardCutAt = Date.now();
        arrange("delete");
      }
      return;
    }
    if (mod && key === "l") {
      event.preventDefault();
      arrange("lock");
      return;
    }
    if (mod && (key === "arrowup" || key === "arrowdown")) {
      event.preventDefault();
      arrange(event.shiftKey ? (key === "arrowup" ? "front" : "back") : key === "arrowup" ? "forward" : "backward");
      return;
    }
    if (videoRef.current.videoDoc && !state.editing && !mod) {
      if (event.key === " ") {
        event.preventDefault();
        videoRef.current.video.toggle();
        return;
      }
      if (event.key === "Home") {
        event.preventDefault();
        videoRef.current.video.seek(0, false);
        return;
      }
    }
    if (event.key === "?" || (event.shiftKey && key === "ß")) {
      event.preventDefault();
      setDialog({ kind: "shortcuts" });
      return;
    }
    if (event.key === "Escape" && state.tray) {
      setTrayState(null);
      return;
    }
    if (event.key === "Escape") {
      if (state.editing) {
        setEditing(null);
        setPending(null);
        setTextSelection(null);
      } else if (state.cropId) setCropId(null);
      else setSelection([]);
      return;
    }
    if ((event.key === "Delete" || event.key === "Backspace") && state.selected.length) {
      event.preventDefault();
      arrange("delete");
      return;
    }
    if (event.key === "Enter" && state.single) {
      event.preventDefault();
      if (state.single.type === "text") setEditing({ id: state.single.id, initial: "end" });
      else if (state.single.type === "image") setCropId(state.single.id);
      return;
    }
    // Arrow keys a grid of choices already used (e.g. the tiles of "Grafiken") do not move the selection.
    if (event.key.startsWith("Arrow") && state.selected.length && !state.phone && !event.defaultPrevented) {
      event.preventDefault();
      const step = event.altKey ? 0.1 : event.shiftKey ? 10 : 1;
      nudge(
        event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0,
        event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0,
      );
    }
  };
  useEffect(() => {
    const handler = (event: KeyboardEvent) => keyRef.current(event);
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  useEffect(() => {
    if (!selected.length) setMultiSelect(false);
  }, [selected.length]);

  // ---- Panels: one at a time, gone with a click beside them ----------------------------------------------------------
  useEffect(() => {
    if (!tray || compact) return;
    const down = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (!target || target.closest(`#${TRAY_ELEMENT_ID}, [data-room-bar], [data-rail], [popover], dialog`)) return;
      // The layers stay while elements are picked, "Position" while they are dragged, the font while words are marked.
      if (stageRef.current?.contains(target) && (tray === "pages" || tray === "position" || stateRef.current.editing))
        return;
      setTrayState(null);
    };
    document.addEventListener("pointerdown", down, true);
    return () => document.removeEventListener("pointerdown", down, true);
  }, [tray, compact]);

  // ---- Touch: panels above the bar, the keyboard and keeping the selection in view ---------------------------------
  const toggleTray = (id: TrayId) => {
    // Never two sheets over each other; on wide screens the properties have their own place on the right.
    if (compact) {
      setInspectorOpen(false);
      setStyleOpen(false);
    }
    setTrayState(tray === id ? null : { id, for: selectionKey });
  };
  const toggleInspector = () => {
    setStyleOpen(false);
    // The properties hold the position as well, so its small panel has done its work.
    if (compact || tray === "position") setTrayState(null);
    setInspectorOpen(open => !open);
  };
  const toggleStyle = () => {
    setInspectorOpen(false);
    if (compact) setTrayState(null);
    setStyleOpen(open => !open);
  };
  const closeTray = () => setTrayState(null);
  const cropping = Boolean(cropId && single?.id === cropId);
  const reduceMotion = useMedia("(prefers-reduced-motion: reduce)");
  // Height that sheets, panels or the lifted bar cover at the bottom of the view; the canvas adds as much scroll room.
  const [cover, setCover] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- any render can open or move a panel; the same rounded height again ends the updates
  useLayoutEffect(() => {
    const editor = editorRef.current;
    const stage = stageRef.current;
    if (!compact || !editor || !stage) {
      setCover(0);
      return;
    }
    const bottom = stage.getBoundingClientRect().bottom;
    let top = bottom;
    editor.querySelectorAll<HTMLElement>("[data-bottom-overlay]").forEach(node => {
      const rect = node.getBoundingClientRect();
      if (rect.height) top = Math.min(top, rect.top);
    });
    setCover(Math.max(0, Math.round(bottom - top)));
  });
  // A panel or the keyboard opened: scroll the selected element (or the text being typed) into the part still visible.
  // Waits while a finger is down, so a drag never moves under it.
  const revealId = editing?.id ?? (selection.length === 1 ? selection[0] : null);
  const pointers = useRef(0);
  useEffect(() => {
    const down = () => {
      pointers.current += 1;
    };
    const up = () => {
      pointers.current = Math.max(0, pointers.current - 1);
    };
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", up, true);
    return () => {
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", up, true);
    };
  }, []);
  useEffect(() => {
    if (!compact || !revealId || (!cover && !keyboard.lift)) return;
    const reveal = () => {
      const stage = stageRef.current;
      const node = stage?.querySelector<HTMLElement>(`[data-element-id="${CSS.escape(revealId)}"]`);
      if (!stage || !node) return;
      const view = stage.getBoundingClientRect();
      const delta = revealDelta(node.getBoundingClientRect(), { top: view.top, bottom: view.bottom - cover });
      if (Math.abs(delta) > 1) stage.scrollBy({ top: delta, behavior: reduceMotion ? "auto" : "smooth" });
    };
    if (!pointers.current) {
      reveal();
      return;
    }
    const later = () => {
      window.removeEventListener("pointerup", later);
      window.removeEventListener("pointercancel", later);
      requestAnimationFrame(reveal);
    };
    window.addEventListener("pointerup", later);
    window.addEventListener("pointercancel", later);
    return () => {
      window.removeEventListener("pointerup", later);
      window.removeEventListener("pointercancel", later);
    };
  }, [cover, keyboard.lift, revealId, compact]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Rendering --------------------------------------------------------------------------------------------------
  const roomLabel = name ? t("Design bearbeiten: {name}", { name }) : t("Design bearbeiten");
  if (loadError || !doc || !panel || !spec)
    return (
      <Workroom
        label={roomLabel}
        back={{ label: t("Zurück zu allen Designs"), onClick: () => onClose() }}
        name={name || t("Design")}
        nameLabel={t("Name des Designs")}
        state={loadError ? "error" : "saving"}
        stateText={loadError ? t("Nicht geladen") : t("Design wird geöffnet …")}
        dock={phone ? <div className={studio.dockRow} /> : undefined}
      >
        <div className={styles.stageArea}>
          {loadError && (
            <div className={styles.loadError}>
              <Notice tone="error">{loadError}</Notice>
              <Button onClick={() => onClose()}>{t("Zurück zur Übersicht")}</Button>
            </div>
          )}
        </div>
      </Workroom>
    );

  const info = formatInfo[doc.type];
  const statusText = t(
    save === "saved"
      ? "Gespeichert"
      : save === "saving"
        ? "Wird gespeichert …"
        : save === "dirty"
          ? "Nicht gespeichert"
          : save === "conflict"
            ? "In anderem Fenster geändert"
            : "Speichern fehlgeschlagen",
  );
  const mod = isMac() ? "⌘" : t("Strg");
  const zoomLabel = `${Math.round((zoom / PHYSICAL) * 100)} %`;
  const multiPage = specs.length > 1;
  const editingText = Boolean(editing && activeText);
  const active = selected.length > 0 || Boolean(editing);
  const showBar = compact && (phone || active);
  const stopEditing = () => {
    setEditing(null);
    setPending(null);
    setTextSelection(null);
  };
  const done = () => {
    if (cropId) setCropId(null);
    else if (editing) stopEditing();
    else {
      setSelection([]);
      setMultiSelect(false);
      setInspectorOpen(false);
      closeTray();
    }
  };
  const pickPanel = (next: string) => {
    selectPanel(next);
    if (compact && tray === "pages") closeTray();
  };
  const pageAt = Math.max(
    0,
    doc.panels.findIndex(entry => entry.id === panel.id),
  );
  const pages: PageActions | null = freePages
    ? { count: doc.panels.length, at: pageAt, add: addPage, move: movePage, remove: removePage }
    : null;
  const formatName = t((doc.preset && PRESET_BY_ID[doc.preset]?.name) || info.label);
  const openExport = () => setDialog({ kind: "export" });
  const insertImage = () => setDialog({ kind: "image", target: "insert" });
  const crop = () => {
    if (!single) return;
    setTrayState(null);
    if (compact) setInspectorOpen(false);
    setCropId(cropping ? null : single.id);
  };
  const setBackground = (patch: Partial<FlyerPanel["background"]>, key?: string) =>
    mapPanel(entry => ({ ...entry, background: { ...entry.background, ...patch } }), key);
  const rightOpen = !compact && (inspectorOpen || styleOpen);

  const contextBar = active && (
    <ContextBar
      selected={selected}
      editingText={editingText}
      text={textInfo}
      tray={tray}
      cropping={cropping}
      inspectorOpen={inspectorOpen}
      onTray={toggleTray}
      onEdit={() => single && setEditing({ id: single.id, initial: "end" })}
      onFormat={format}
      onAlign={() => applyParagraph({ align: nextAlignment(textInfo?.align) })}
      onList={() => {
        const order = ["none", "bullet", "dash", "number"] as const;
        const next = order[(order.indexOf(textInfo?.list ?? "none") + 1) % order.length];
        applyParagraph({ list: next === "none" ? null : next });
      }}
      onCrop={crop}
      onReplace={() => setDialog({ kind: "image", target: "replace" })}
      onArrange={arrange}
      onMore={toggleInspector}
      onFillPage={fillPage}
      onToBack={toBackground}
      multiSelect={multiSelect}
      onMultiSelect={() => {
        const next = !multiSelect;
        setMultiSelect(next);
        setAnnouncement(
          next
            ? t("Mehrere auswählen: weitere Elemente antippen, um sie hinzuzufügen oder abzuwählen")
            : t("Mehrere auswählen beendet"),
        );
      }}
    />
  );
  const touchBar = contextBar && (
    <div className={studio.dockBar}>
      {contextBar}
      <DoneButton onClick={done} />
    </div>
  );
  const pageSheet = (
    <>
      {multiPage && phone && <PageGrid doc={doc} specs={specs} current={panel.id} onPick={pickPanel} pages={pages} />}
      <LayerList
        elements={panel.elements}
        selection={selection}
        onSelect={ids => {
          setEditing(null);
          setCropId(null);
          setSelection(ids);
        }}
        onUpdate={updateElements}
      />
      {compact && (
        <Toggle
          checked={guides}
          onChange={setGuides}
          label={t("Hilfslinien zeigen")}
          hint={t("Rand, Falz und Sicherheitsabstand. Erscheinen nicht im PDF.")}
        />
      )}
    </>
  );

  return (
    <DocColorsContext.Provider value={docColors}>
      <Workroom
        ref={editorRef}
        label={roomLabel}
        onDragOver={event => {
          // The image picker has its own drop area; it answers first.
          if (!Array.from(event.dataTransfer.types).includes("Files") || event.defaultPrevented) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = stateRef.current.dialog ? "none" : "copy";
        }}
        onDrop={event => {
          if (!Array.from(event.dataTransfer.types).includes("Files") || event.defaultPrevented) return;
          event.preventDefault();
          dropFiles(event.dataTransfer.files);
        }}
        style={
          {
            "--room-lift": `${keyboard.lift}px`,
            ...(keyboard.visible ? { "--room-visible": `${keyboard.visible}px` } : {}),
          } as CSSProperties
        }
        back={{ label: t("Zurück zu allen Designs"), onClick: () => void leave() }}
        name={name}
        nameLabel={t("Name des Designs")}
        onName={value => {
          setName(value);
          nameRef.current = value;
        }}
        state={save}
        stateText={statusText}
        stateAction={save === "error" ? { label: t("Erneut versuchen"), onClick: () => void saveNow() } : undefined}
        barLabel={active ? t("Ausgewähltes Element") : t("Seite und Design")}
        onLeaveBar={() => stageRef.current?.focus()}
        bar={
          compact ? undefined : active ? (
            <SelectionBar
              selected={selected}
              editingText={editingText}
              text={textInfo}
              tray={tray}
              cropping={cropping}
              inspectorOpen={inspectorOpen}
              mod={mod}
              onTray={toggleTray}
              onEdit={() => single && setEditing({ id: single.id, initial: "end" })}
              onFormat={format}
              onSize={size => applyTextStyle({ size })}
              onAlign={() => applyParagraph({ align: nextAlignment(textInfo?.align) })}
              onCrop={crop}
              onCropZoom={(zoom, element) =>
                updateElements({ [element.id]: { crop: { ...element.crop, zoom } } }, `zoom-${element.id}`)
              }
              onReplace={() => setDialog({ kind: "image", target: "replace" })}
              onArrange={arrange}
              onMore={toggleInspector}
              onFillPage={fillPage}
              onToBack={toBackground}
            />
          ) : (
            <PageBar
              format={formatName}
              color={panel.background.color}
              tray={tray}
              styleOpen={styleOpen}
              inspectorOpen={inspectorOpen}
              video={videoDoc ? "on" : digitalDoc ? "off" : undefined}
              onFormat={() => setDialog({ kind: "resize" })}
              onStyle={toggleStyle}
              onTray={toggleTray}
              onVideo={video.enableVideo}
              onMore={toggleInspector}
            />
          )
        }
        undo={{ can: historyState.undo, onClick: undo, keys: `${mod}+Z` }}
        redo={{ can: historyState.redo, onClick: redo, keys: `${mod}+⇧+Z` }}
        end={
          <>
            <Menu label={t("Mehr")} className={groundButtonClass} align="end" help="flyer-more">
              {phone && (
                <MenuItem icon={Redo2} disabled={!historyState.redo} onSelect={redo}>
                  {t("Wiederholen")}
                </MenuItem>
              )}
              <MenuItem icon={Scaling} onSelect={() => setDialog({ kind: "resize" })}>
                {t("Format ändern")}
              </MenuItem>
              <MenuItem icon={Palette} onSelect={toggleStyle}>
                {t("Stil: Farben und Schriften")}
              </MenuItem>
              {digitalDoc && !videoDoc && (
                <MenuItem icon={Clapperboard} onSelect={video.enableVideo}>
                  {t("Als Video")}
                </MenuItem>
              )}
              <MenuItem icon={SlidersHorizontal} onSelect={toggleInspector}>
                {videoDoc ? t("Szene einstellen") : t("Alle Einstellungen")}
              </MenuItem>
              <MenuLine />
              <MenuItem icon={Eye} checked={guides} onSelect={() => setGuides(!guides)}>
                {t("Hilfslinien")}
              </MenuItem>
              <MenuLine />
              {!coarse && (
                <MenuItem icon={Keyboard} end={<Kbd>?</Kbd>} onSelect={() => setDialog({ kind: "shortcuts" })}>
                  {t("Tastaturkürzel")}
                </MenuItem>
              )}
              {!phone && (
                <MenuItem icon={Compass} onSelect={startTour}>
                  {t("Kurze Tour")}
                </MenuItem>
              )}
              {onHelp && (
                <MenuItem icon={CircleHelp} onSelect={onHelp}>
                  {t("Hilfe")}
                </MenuItem>
              )}
            </Menu>
            <RoomAction icon={Download} data-help="flyer-pdf" data-action="export" onClick={openExport}>
              {t("Herunterladen")}
            </RoomAction>
          </>
        }
        toolsLabel={t("Einfügen")}
        toolsProps={{ "data-tour": "insert" }}
        tools={
          phone ? undefined : (
            <>
              <RailItem icon={<Type size={21} strokeWidth={1.75} />} label={t("Text")} onClick={addText} />
              <RailItem icon={<ImageIcon size={21} strokeWidth={1.75} />} label={t("Bild")} onClick={insertImage} />
              <RailItem
                icon={<Shapes size={21} strokeWidth={1.75} />}
                label={t("Formen")}
                expanded={tray === "shapes"}
                controls={TRAY_ELEMENT_ID}
                onClick={() => toggleTray("shapes")}
              />
              <RailItem
                icon={<Sparkles size={21} strokeWidth={1.75} />}
                label={t("Grafiken")}
                expanded={tray === "graphics"}
                controls={TRAY_ELEMENT_ID}
                data-help="flyer-tool-graphics"
                onClick={() => toggleTray("graphics")}
              />
              <RailItem
                icon={<Smile size={21} strokeWidth={1.75} />}
                label={t("Symbole")}
                expanded={tray === "icons"}
                controls={TRAY_ELEMENT_ID}
                onClick={() => toggleTray("icons")}
              />
              <RailItem icon={<QrCode size={21} strokeWidth={1.75} />} label={t("QR-Code")} onClick={addQr} />
              <RailItem icon={<LogoGlyph size={21} />} label={t("Logo")} onClick={() => void addLogo()} />
              {videoDoc && (
                <RailItem
                  icon={<Film size={21} strokeWidth={1.75} />}
                  label={t("Video")}
                  data-action="insert-clip"
                  title={t("Videoclip einfügen (MP4, MOV, WebM) – oder einfach aufs Studio ziehen")}
                  onClick={() => clipInputRef.current?.click()}
                />
              )}
              <RailSpace />
              {compact && (
                <RailItem
                  icon={<PaintBucket size={21} strokeWidth={1.75} />}
                  label={t("Fläche")}
                  expanded={tray === "background"}
                  controls={TRAY_ELEMENT_ID}
                  onClick={() => toggleTray("background")}
                />
              )}
              <RailItem
                icon={<Layers size={21} strokeWidth={1.75} />}
                label={t("Ebenen")}
                expanded={tray === "pages"}
                controls={TRAY_ELEMENT_ID}
                onClick={() => toggleTray("pages")}
              />
            </>
          )
        }
        dock={
          phone
            ? touchBar || (
                <ToolDock
                  tray={tray}
                  onTray={toggleTray}
                  pages={multiPage}
                  onText={addText}
                  onImage={insertImage}
                  onQr={addQr}
                  onLogo={() => void addLogo()}
                />
              )
            : undefined
        }
        floating={showBar && !phone ? touchBar : undefined}
      >
        <div className={styles.stageArea} data-side={rightOpen || undefined}>
          <div
            ref={stageRef}
            className={styles.stage}
            data-tour="stage"
            tabIndex={0}
            role="region"
            aria-label={t(
              compact
                ? "Arbeitsfläche: {page}. Elemente mit der Maus oder per Touch verschieben, mit den Pfeiltasten in Millimeterschritten. Mit zwei Fingern zoomen."
                : "Arbeitsfläche: {page}. Elemente mit der Maus oder per Touch verschieben, mit den Pfeiltasten in Millimeterschritten.",
              { page: t(spec.label) },
            )}
          >
            <Canvas
              transitionName={designTransitionName(id)}
              safeZones={doc.type === "story" ? { top: 62.5, bottom: 85 } : undefined}
              panel={panel}
              spec={spec}
              zoom={zoom}
              selection={selection}
              editingId={editing?.id ?? null}
              cropId={cropId}
              showGuides={guides}
              pad={pad}
              foot={foot}
              extraBottom={cover}
              coarse={coarse}
              addMode={compact && multiSelect}
              zoomLimits={zoomLimits}
              onZoom={onPinch}
              editInitial={editing?.initial ?? "end"}
              textSelection={textSelection}
              pendingStyle={pending}
              stageRef={stageRef}
              onSelect={ids => {
                setSelection(ids);
                if (!ids.length) {
                  setPending(null);
                  if (phone) setInspectorOpen(false);
                }
              }}
              onChange={(updates, key) => updateElements(updates, key)}
              onAutoHeight={heights => {
                const current = docRef.current;
                if (!current) return;
                silent({
                  ...current,
                  panels: current.panels.map(entry =>
                    entry.id === panel.id
                      ? {
                          ...entry,
                          elements: entry.elements.map(element =>
                            heights[element.id] ? { ...element, h: heights[element.id] } : element,
                          ),
                        }
                      : entry,
                  ),
                });
              }}
              onEdit={(elementId, initialCaret) => {
                setCropId(null);
                setSelection([elementId]);
                setPending(null);
                setEditing({ id: elementId, initial: initialCaret });
              }}
              onStopEdit={stopEditing}
              onCrop={elementId => {
                setCropId(elementId);
                if (elementId) setSelection([elementId]);
              }}
              onTextChange={(elementId, paragraphs: Paragraph[], kind) =>
                updateElements({ [elementId]: { paragraphs } }, kind === "typing" ? `type-${elementId}` : "")
              }
              onTextSelection={setTextSelection}
              onPendingUsed={() => setPending(null)}
              onFormat={format}
              onUndo={undo}
              onRedo={redo}
            />
            {videoDoc && (video.playing || video.scrubbing) && (
              <div
                className={videoStyles.previewStage}
                onClick={video.pause}
                role="button"
                tabIndex={-1}
                aria-label={t("Vorschau. Klicken zum Anhalten und Bearbeiten.")}
              >
                <VideoPreview
                  doc={doc}
                  spec={spec}
                  clock={video.clock}
                  zoom={zoom}
                  playing={video.playing}
                  muted={video.muted}
                />
              </div>
            )}
          </div>
          {!panel.elements.length && !panel.background.image && !(videoDoc && video.playing) && (
            <div
              className={styles.emptyStage}
              role="note"
              data-dark={isDark(panel.background.color) || undefined}
              style={{ bottom: foot }}
            >
              <strong>{t("Womit fangen Sie an?")}</strong>
              <div>
                <button type="button" onClick={addText}>
                  <Type size={20} strokeWidth={1.75} aria-hidden="true" /> {t("Text")}
                </button>
                <button type="button" onClick={insertImage}>
                  <ImageIcon size={20} strokeWidth={1.75} aria-hidden="true" /> {t("Bild")}
                </button>
                <button type="button" onClick={() => toggleTray("shapes")}>
                  <Shapes size={20} strokeWidth={1.75} aria-hidden="true" /> {t("Form")}
                </button>
                <button type="button" onClick={() => toggleTray("graphics")}>
                  <Sparkles size={20} strokeWidth={1.75} aria-hidden="true" /> {t("Grafik")}
                </button>
              </div>
            </div>
          )}
          {video.busy && (
            <div className={studio.hint} role="status">
              <LoaderCircle size={16} className="cms-spin" aria-hidden="true" />
              <span>{t(video.busy)}</span>
            </div>
          )}
          {save === "conflict" && (
            <div className={styles.conflict} role="alert">
              <p>
                {t(
                  "Diese Datei wurde inzwischen außerhalb des Editors geändert (z. B. von der KI). Laden Sie den aktuellen Stand oder speichern Sie Ihre Fassung bewusst darüber.",
                )}
              </p>
              <div>
                <Button onClick={() => void reloadLatest()}>{t("Aktuellen Stand laden")}</Button>
                <Button variant="primary" onClick={() => void saveNow(true)}>
                  {t("Meine Fassung speichern")}
                </Button>
              </div>
            </div>
          )}

          {strip && !phone && !(compact && active) && (
            <PageStrip
              data-tour="pages"
              label={t("Seiten des Designs")}
              groups={pageGroups(doc, specs, t)}
              current={panel.id}
              onPick={pickPanel}
              onMove={freePages ? placePage : undefined}
              onAdd={pages && pages.count < MAX_PAGES ? () => addPage(false) : undefined}
              addLabel={t("Leere Seite nach dieser einfügen")}
              menu={pages && <PageMenu pages={pages} />}
              render={(pageId, height) => {
                const page = doc.panels.find(entry => entry.id === pageId)!;
                const pageSpec = specs.find(entry => entry.id === pageId)!;
                return (
                  <PanelView
                    panel={page}
                    width={pageSpec.width}
                    height={pageSpec.height}
                    scale={height / (pageSpec.height * 8)}
                  />
                );
              }}
            />
          )}
          {strip && phone && !active && (
            <PageChip expanded={tray === "pages"} controls={TRAY_ELEMENT_ID} onClick={() => toggleTray("pages")}>
              {freePages
                ? t("Seite {number} von {count}", { number: pageAt + 1, count: doc.panels.length })
                : t(spec.label)}
            </PageChip>
          )}
          {!phone && !(compact && active) && (
            <ZoomPill
              value={zoomLabel}
              fit={zoomMode === "fit"}
              mod={mod}
              onStep={zoomStep}
              onFit={() => setZoomMode("fit")}
              onActual={() => setZoomMode(PHYSICAL)}
            >
              <MenuItem checked={guides} onSelect={() => setGuides(!guides)}>
                {t("Hilfslinien")}
              </MenuItem>
            </ZoomPill>
          )}
          {phone && zoomMode !== "fit" && (
            <button
              type="button"
              className={styles.zoomChip}
              aria-label={t("Zoom {value}. Auf Bildschirmgröße einpassen", { value: zoomLabel })}
              onClick={() => setZoomMode("fit")}
            >
              {zoomLabel}
            </button>
          )}
          {!compact && !coarse && !rightOpen && !videoDoc && (
            <TipLine selected={selected} editing={editingText} mod={mod} />
          )}

          {!compact && tray === "shapes" && (
            <FloorSheet side="left" id={TRAY_ELEMENT_ID} title={t("Formen")} onClose={closeTray}>
              <ShapeChooser onPick={addShape} autoFocus />
            </FloorSheet>
          )}
          {!compact && tray === "graphics" && (
            <FloorSheet
              side="left"
              id={TRAY_ELEMENT_ID}
              title={t("Grafiken")}
              data-help="flyer-graphics"
              onClose={closeTray}
            >
              <GraphicChooser onPick={addGraphic} background={panel.background.color} autoFocus />
            </FloorSheet>
          )}
          {!compact && tray === "icons" && (
            <FloorSheet side="left" id={TRAY_ELEMENT_ID} title={t("Symbole")} onClose={closeTray}>
              <IconChooser onPick={addIcon} />
            </FloorSheet>
          )}
          {!compact && tray === "pages" && (
            <FloorSheet side="left" id={TRAY_ELEMENT_ID} title={t("Ebenen")} onClose={closeTray}>
              {pageSheet}
            </FloorSheet>
          )}
          {compact && tray === "shapes" && (
            <Tray title={t("Form einfügen")} onClose={closeTray} wide>
              <ShapeChooser onPick={addShape} touch />
            </Tray>
          )}
          {compact && tray === "icons" && (
            <Tray title={t("Symbol einfügen")} onClose={closeTray} wide>
              <IconChooser onPick={addIcon} />
            </Tray>
          )}
          {compact && tray === "graphics" && (
            <Tray title={t("Grafik einfügen")} onClose={closeTray} wide help="flyer-graphics">
              <GraphicChooser onPick={addGraphic} background={panel.background.color} touch />
            </Tray>
          )}
          {compact && tray === "pages" && (
            <Tray title={multiPage && phone ? t("Seiten und Ebenen") : t("Ebenen")} onClose={closeTray} wide>
              {pageSheet}
            </Tray>
          )}
          {tray === "position" && selected.length > 0 && (
            <Tray title={t("Position")} onClose={closeTray} help="flyer-position">
              <PositionControls
                selected={selected}
                alignTo={alignTo}
                onAlignTo={setAlignTo}
                onAlign={align}
                onCenter={centerPage}
                onDistribute={distribute}
                onLayer={arrange}
                mod={compact ? undefined : mod}
                touch={compact}
              />
            </Tray>
          )}
          {tray === "background" && (
            <Tray title={t("Hintergrund: {page}", { page: t(spec.label) })} onClose={closeTray}>
              <BackgroundFields
                panel={panel}
                extraSwatches={extraSwatches}
                onPickImage={target => setDialog({ kind: "image", target })}
                onPanel={setBackground}
              />
            </Tray>
          )}
          {single && !(cropping && !compact) && (
            <ElementTray
              tray={tray}
              element={single}
              text={textInfo}
              usedFonts={usedFonts}
              editing={editingText}
              extraSwatches={extraSwatches}
              onClose={closeTray}
              onUpdate={updateElements}
              onTextStyle={applyTextStyle}
              cropping={cropping}
              onStopCrop={() => setCropId(null)}
            />
          )}
          {tray && selected.length > 1 && selected.every(element => element.type === "shape") && (
            <ElementTray
              tray={tray}
              element={selected[0]}
              shapes={selected as ShapeElement[]}
              text={null}
              usedFonts={usedFonts}
              editing={false}
              extraSwatches={extraSwatches}
              onClose={closeTray}
              onUpdate={updateElements}
              onTextStyle={applyTextStyle}
              cropping={false}
              onStopCrop={() => setCropId(null)}
            />
          )}

          {inspectorOpen && (
            <Inspector
              panel={panel}
              spec={spec}
              selected={selected}
              text={textInfo}
              usedFonts={usedFonts}
              extraSwatches={extraSwatches}
              onClose={() => setInspectorOpen(false)}
              onUpdate={updateElements}
              onPanel={setBackground}
              onTextStyle={applyTextStyle}
              onParagraph={applyParagraph}
              onTextBox={applyTextBox}
              onArrange={arrange}
              onAlign={align}
              onCenter={centerPage}
              onDistribute={distribute}
              alignTo={alignTo}
              onAlignTo={setAlignTo}
              mod={mod}
              onToBack={toBackground}
              onFillPage={fillPage}
              lockBackground={lockBackground}
              onLockBackground={setLockBackground}
              onPickImage={target => setDialog({ kind: "image", target })}
              onCrop={elementId => {
                setCropId(elementId);
                setEditing(null);
              }}
              cropId={cropId}
              showGuides={guides}
              onGuides={setGuides}
              touch={coarse}
              videoSlot={
                videoDoc ? (
                  <VideoInspector
                    doc={doc}
                    panel={panel}
                    selected={selected}
                    onMotion={(patches, key) => video.setMotion(patches, key)}
                    onClip={video.setClip}
                    onScene={(patch, key) => video.setScene(panel.id, patch, key)}
                    onSceneAll={video.setSceneAll}
                    onPreviewScene={video.previewScene}
                    onFps={video.setFps}
                    onClipToScene={video.clipToScene}
                    onClipToImage={video.clipToImage}
                    onDisableVideo={video.disableVideo}
                  />
                ) : undefined
              }
            />
          )}
          {styleOpen && <StylePanel doc={doc} onApply={commit} onClose={() => setStyleOpen(false)} />}
        </div>
        {videoDoc && (
          <VideoTimeline
            doc={doc}
            spec={spec}
            clock={video.clock}
            playing={video.playing}
            muted={video.muted}
            loop={video.loop}
            panelId={panel.id}
            selection={selection}
            sceneMenu={pages && <PageMenu pages={pages} scene />}
            onAddScene={pages && pages.count < MAX_PAGES ? () => addPage(false) : undefined}
            onPlay={() => {
              setEditing(null);
              setCropId(null);
              video.play();
            }}
            onPause={video.pause}
            onMuted={video.setMuted}
            onLoop={video.setLoop}
            onSeek={video.seek}
            onSelectScene={video.selectScene}
            onSelectElement={video.selectElement}
            onScene={video.setScene}
            onMotion={(target, elementId, patch, key) => video.setMotion({ [elementId]: patch }, key, target)}
            onCaptions={(captions, key) => video.setCaptions(captions, key)}
            onOpenCaptions={() => setDialog({ kind: "captions" })}
            onOpenMusic={() => setDialog({ kind: "music" })}
            onAutoAnimate={video.autoAnimateDoc}
            onAddVideo={() => clipInputRef.current?.click()}
          />
        )}
      </Workroom>
      {question}

      <input
        ref={clipInputRef}
        type="file"
        hidden
        accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.m4v,.webm"
        onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void video.addClipFile(file);
        }}
      />
      <p className={styles.srOnly} aria-live="polite">
        {announcement}
      </p>
      {dialog?.kind === "image" && (
        <ImagePicker
          title={t(
            dialog.target === "background"
              ? "Hintergrundbild wählen"
              : dialog.target === "replace"
                ? "Bild ersetzen"
                : "Bild einfügen",
          )}
          media={media}
          onUploaded={onMediaUploaded}
          onClose={() => setDialog(null)}
          onPick={image => placeImage(image, dialog.target)}
        />
      )}
      {dialog?.kind === "export" && videoDoc && (
        <VideoExportDialog
          name={name.trim() || "Video"}
          doc={doc}
          onClose={() => setDialog(null)}
          onStill={() => setDialog({ kind: "still" })}
        />
      )}
      {dialog?.kind === "music" && doc.video && (
        <MusicDialog
          doc={doc}
          media={media}
          onMediaUploaded={onMediaUploaded}
          onChange={video.setMusic}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === "captions" && doc.video && (
        <CaptionsDialog
          doc={doc}
          brandFont={usedFonts[0] ?? FLYER_FONT_IDS[0]}
          brandAccent={palette.accent}
          usedFonts={usedFonts}
          onChange={video.setCaptions}
          onClose={() => setDialog(null)}
        />
      )}
      {(dialog?.kind === "still" || (dialog?.kind === "export" && !videoDoc)) && (
        <ExportDialog
          name={name.trim() || "Design"}
          doc={doc}
          author={office.legalName || office.name}
          onClose={() => setDialog(null)}
        />
      )}
      {!phone && <EditorTour />}
      {dialog?.kind === "resize" && (
        <ResizeDialog
          name={name.trim() || untitled}
          doc={doc}
          onClose={() => setDialog(null)}
          onCreated={(copyId, copyName) => {
            setDialog(null);
            toast(t("„{name}“ wurde angelegt.", { name: copyName }));
            if (onOpen) void saveNow().then(done => done && onOpen(copyId));
          }}
        />
      )}
      {dialog?.kind === "shortcuts" && (
        <Modal title={t("Tastaturkürzel")} onClose={() => setDialog(null)} wide>
          <dl className={styles.shortcuts}>
            {shortcutList(mod, t).map(([label, keys]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>
                  {keys.split(" ").map((key, index) => (
                    <span key={index}>
                      {index > 0 && " "}
                      <kbd>{key}</kbd>
                    </span>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
          <p className={styles.hint} style={{ marginTop: 14 }}>
            {t(
              "Beim Verschieben und Skalieren rasten Elemente an Seitenrand, Seitenmitte, Sicherheitsabstand, Falz, anderen Elementen und gleichen Abständen ein; pinke Linien zeigen, woran. Halten Sie Alt (⌥) gedrückt, um frei zu verschieben, und ⇧ beim Drehen für 15°-Schritte. Ausrichten, zentrieren und verteilen: „Position“ in der Werkzeugleiste.",
            )}
          </p>
        </Modal>
      )}
    </DocColorsContext.Provider>
  );
}

function shortcutList(mod: string, t: FlyerText): [string, string][] {
  const list: [string, string][] = [
    ["Rückgängig", `${mod} Z`],
    ["Wiederholen", `${mod} ⇧ Z`],
    ["Speichern", `${mod} S`],
    ["Herunterladen (PDF oder Bild)", `${mod} P`],
    ["Kopieren / Ausschneiden / Einfügen", `${mod} C / X / V`],
    ["Duplizieren", `${mod} D`],
    ["Alles auf der Seite auswählen", `${mod} A`],
    ["Löschen", "Entf"],
    ["Text bearbeiten / Bildausschnitt", "Enter"],
    ["Bearbeiten beenden, Auswahl aufheben", "Esc"],
    ["Verschieben um 1 mm (4 px)", "← ↑ → ↓"],
    ["Verschieben um 10 mm (40 px)", "⇧ Pfeil"],
    ["Verschieben um 0,1 mm (fein)", "Alt Pfeil"],
    ["Eine Ebene nach vorne / hinten", `${mod} ↑ / ↓`],
    ["Ganz nach vorne / hinten", `${mod} ⇧ ↑ / ↓`],
    ["Sperren / Entsperren", `${mod} L`],
    ["Fett / Kursiv / Unterstrichen", `${mod} B / I / U`],
    ["Mehrfachauswahl", "⇧ Klick"],
    ["Vergrößern / Verkleinern", `${mod} + / −`],
    ["Einpassen", `${mod} 0`],
    ["Tatsächliche Größe", `${mod} 1`],
    ["In die Leiste zum ausgewählten Element", "Alt F10"],
    ["Diese Übersicht", "?"],
  ];
  return list.map(([label, keys]) => [
    t(label),
    keys.replace("Entf", t("Entf")).replace("Pfeil", t("Pfeil")).replace("Klick", t("Klick")),
  ]);
}

/** „Format ändern“: legt eine Kopie im neuen Format an. Das Original bleibt, wie es ist. */
function ResizeDialog({
  name,
  doc,
  onClose,
  onCreated,
}: {
  name: string;
  doc: FlyerDocument;
  onClose: () => void;
  onCreated: (id: string, name: string) => void;
}) {
  const { t } = useFlyerText();
  const [choice, setChoice] = useState<CatalogChoice>(
    doc.type === "story"
      ? { type: "ig-post", orientation: "portrait", preset: "instagram-post" }
      : { type: "story", orientation: "portrait", preset: "instagram-story" },
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function create() {
    setBusy(true);
    setError("");
    try {
      const resized = resizeDocument(doc, choice.type, choice.orientation, choice.size);
      const { preset: _old, ...rest } = resized;
      void _old;
      const target = choice.preset ? PRESET_BY_ID[choice.preset] : undefined;
      const next = {
        ...rest,
        ...(choice.preset ? { preset: choice.preset } : {}),
        // Videoformat gewählt: das neue Design ist ein Video.
        ...(target?.video && !rest.video ? { video: { fps: 30 as const } } : {}),
      };
      const label = choice.preset
        ? (PRESET_BY_ID[choice.preset]?.name ?? formatInfo[choice.type].label)
        : formatInfo[choice.type].label;
      const copyName = `${name} (${t(label)})`.slice(0, 120);
      const { flyer } = await api<{ flyer: { id: string; name: string } }>("/api/admin/flyers", {
        method: "POST",
        body: JSON.stringify({ name: copyName, doc: next }),
      });
      onCreated(flyer.id, flyer.name);
    } catch (problem) {
      setError(errorMessage(problem, t));
      setBusy(false);
    }
  }
  return (
    <Modal
      title={t("Format ändern")}
      description={t(
        "Legt eine Kopie in einem anderen Format an und passt alle Elemente an. Danach kurz Texte und Bildausschnitte prüfen.",
      )}
      onClose={onClose}
      wide
      busy={busy}
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>
            {t("Abbrechen")}
          </Button>
          <Button variant="primary" busy={busy} onClick={() => void create()} data-action="resize-create">
            {t("Kopie anlegen und öffnen")}
          </Button>
        </>
      }
    >
      <FormatCatalog value={choice} onChange={setChoice} />
      {error && <Notice tone="error">{error}</Notice>}
    </Modal>
  );
}
