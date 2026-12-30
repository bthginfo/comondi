"use client";

// The post planner: the calendar with the posts as pictures (planner-board.tsx) and the workroom in which one post
// gets its date, its channel and its text. Saving never publishes anything; sending needs an explicit release.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  CalendarX2,
  Check,
  CircleHelp,
  Copy,
  Download,
  ExternalLink,
  Instagram,
  LoaderCircle,
  Plus,
  RefreshCw,
  Save,
  Send,
  SquarePen,
  Unplug,
  Upload,
} from "lucide-react";
import { api, Button, Field, Input, Modal, Notice, Select, Textarea, Toggle } from "@/components/admin/admin-ui";
import { announce, Menu, MenuItem, MenuLabel, MenuLine } from "@/components/admin/admin-kit";
import { Segments, UndoHint, useUndo } from "@/components/admin/area/area";
import { localeOf } from "@/components/admin/area/words";
import { StartPage } from "@/components/admin/studio/start";
import {
  PHONE_ROOM,
  RoomAction,
  Workroom,
  groundButtonClass,
  useMedia,
  type WorkState,
} from "@/components/admin/studio/workroom";
import {
  effectiveDelivery,
  effectivePlatform,
  isReferenceSource,
  isUploadedSource,
  PLATFORM_IDS,
  type ConnectionView,
  type PlannerWorkspace,
  type PublicationDraft,
  type PublicationPlatform,
  type PublicationRecord,
  type StudioPublicationSource,
} from "@/lib/social/publishing/model";
import { carouselItemsReady, MAX_CAROUSEL_ITEMS } from "@/lib/social/publishing/carousel";
import { buildReferenceSource } from "@/lib/social/publishing/reference";
import { plannerExport } from "@/lib/social/publishing/export";
import { platformGuide } from "@/lib/social/publishing/platforms";
import { calendarDays, calendarToday, publicationDay } from "@/lib/social/publishing/planner-view";
import { localWallTime, resolveWallTime } from "@/lib/social/publishing/time";
import { formatOf, type SocialProject, type SocialProjectSummary, type SocialWorkspace } from "@/lib/social/model";
import { downloadBlob, exportProgressText } from "@/lib/social/export";
import { CanvasPreview } from "./canvas-preview";
import { FinishedPostUpload, type UploadTarget } from "./finished-post-upload";
import { SocialWorkflowNav, type SocialNavigationGuard } from "./social-workflow-nav";
import { ConnectorSetup } from "./connector-setup";
import { PlannerBoard } from "./planner-board";
import { postTime, stateWords, withDay, withHour, type PostTime } from "./planner-words";
import { coverProject } from "./studio-api";
import { CONNECTOR_SPECS, connectorLinkSupported, type ConnectorPostOptions } from "@/lib/social/connectors/model";
import { useAdminLanguage } from "@/components/admin/admin-language";
import styles from "./planner.module.css";

type Props = {
  initial: PlannerWorkspace;
  initialProjectId?: string;
  connectionRequest?: string;
  onDirtyChange: (dirty: boolean) => void;
  onOpenSource: (id: string) => void;
  onBack: () => void;
  onGuardReady?: (guard: SocialNavigationGuard | null) => void;
};
const uid = () => crypto.randomUUID();
const dateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const zones = [
  "Europe/Berlin",
  "Europe/Vienna",
  "Europe/Zurich",
  "Europe/London",
  "America/New_York",
  "America/Los_Angeles",
  "Asia/Tokyo",
  "UTC",
];
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Berlin";
const editable = (entry: PublicationRecord | null) =>
  !entry ||
  (entry.status !== "published" &&
    entry.status !== "awaiting_platform" &&
    !entry.lease &&
    !entry.process.publishStartedAt);
async function request<T>(path: string, body?: unknown) {
  const response = await api<{ ok: true; result: T }>(
    "/api/admin/social/" + path,
    body === undefined ? undefined : { method: "POST", body: JSON.stringify(body) },
  );
  return response.result;
}
function draftOf(entry: PublicationRecord): PublicationDraft {
  return {
    id: entry.id,
    source: entry.source,
    kind: entry.kind,
    slideIndex: entry.slideIndex,
    caption: entry.caption,
    altText: entry.altText,
    accountId: entry.accountId,
    scheduledAt: entry.scheduledAt,
    timeZone: entry.timeZone,
    ...(entry.carousel
      ? { carousel: true as const, ...(entry.carouselAltTexts ? { carouselAltTexts: entry.carouselAltTexts } : {}) }
      : {}),
    ...(entry.platform === undefined ? {} : { platform: entry.platform }),
    ...(entry.connectionMode ? { connectionMode: entry.connectionMode } : {}),
    ...(entry.delivery === undefined ? {} : { delivery: entry.delivery }),
    ...(entry.targetLabel === undefined ? {} : { targetLabel: entry.targetLabel }),
    ...(entry.providerOptions === undefined ? {} : { providerOptions: entry.providerOptions }),
  };
}
function newDraft(
  source: StudioPublicationSource,
  at: string | null = null,
  timeZone = zone(),
  platform: PublicationPlatform = "instagram",
): PublicationDraft {
  return {
    id: uid(),
    source,
    kind: source.kind === "reel" ? "reel" : "image",
    slideIndex: 0,
    caption: "",
    altText: "",
    accountId: null,
    scheduledAt: at,
    timeZone,
    platform,
    delivery: "manual",
    targetLabel: "",
  };
}

/** "Donnerstag, 7. Januar um 10:00 Uhr", in the time zone of the post. */
function spokenDate(instant: string, timeZone: string, language: "de" | "en", year = false) {
  const locale = localeOf(language);
  const date = new Date(instant);
  const day = new Intl.DateTimeFormat(locale, {
    timeZone,
    weekday: "long",
    day: "numeric",
    month: "long",
    ...(year ? { year: "numeric" as const } : {}),
  }).format(date);
  const time = new Intl.DateTimeFormat(locale, { timeZone, hour: "2-digit", minute: "2-digit" }).format(date);
  return language === "en" ? `${day} at ${time}` : `${day} um ${time} Uhr`;
}
const placeOf = (timeZone: string) =>
  timeZone === "UTC" ? "UTC" : (timeZone.split("/").at(-1) ?? timeZone).replaceAll("_", " ");

const CONNECTION_WORDS: Record<ConnectionView["status"], string> = {
  connected: "Verbunden",
  configured: "Noch nicht geprüft",
  unconfigured: "Noch nicht eingerichtet",
  expired: "Zugang abgelaufen",
  disconnected: "Getrennt",
};

/** The saved designs themselves, to choose one of them. */
function DesignChoice({
  sources,
  value,
  disabled,
  onChange,
}: {
  sources: StudioPublicationSource[];
  value: string;
  disabled?: boolean;
  onChange: (id: string) => void;
}) {
  const { t } = useAdminLanguage();
  const [covers, setCovers] = useState<Record<string, SocialProjectSummary>>({});
  const [brand, setBrand] = useState<SocialWorkspace["brand"] | null>(null);
  useEffect(() => {
    let active = true;
    void request<SocialWorkspace>("")
      .then(result => {
        if (!active) return;
        setCovers(Object.fromEntries(result.projects.map(item => [item.id, item])));
        setBrand(result.brand);
      })
      .catch(() => {
        /* The names are enough to choose. */
      });
    return () => {
      active = false;
    };
  }, []);
  const own = sources.filter(source => source.projectRevision > 0);
  const list = own.length ? own : sources;
  if (!list.length) return <p>{t("Im Studio ist noch kein Design gespeichert.")}</p>;
  return (
    <div className={styles.designs} role="radiogroup" aria-label={t("Design wählen")}>
      {list.map(source => {
        const cover = covers[source.projectId];
        const project = cover && brand ? coverProject(cover, brand) : null;
        return (
          <button
            key={source.projectId}
            type="button"
            role="radio"
            aria-checked={value === source.projectId}
            disabled={disabled}
            onClick={() => onChange(source.projectId)}
          >
            {project ? (
              <CanvasPreview project={project} thumbnail label="" />
            ) : (
              <i className={styles.waiting} aria-hidden="true" />
            )}
            <span>{source.title}</span>
          </button>
        );
      })}
    </div>
  );
}

export function PostPlanner({
  initial,
  initialProjectId,
  connectionRequest,
  onDirtyChange,
  onOpenSource,
  onBack,
  onGuardReady,
}: Props) {
  const { t, language } = useAdminLanguage();
  /** One question at a time, with the words of the action on the button. */
  const [question, setQuestion] = useState<{ title: string; text: string; action: string; run: () => void } | null>(
    null,
  );
  const [previewIndex, setPreviewIndex] = useState(0);
  const [helpOpen, setHelpOpen] = useState(false);
  function composerUpload(sure = false) {
    if (isBusy()) return;
    if (composerDirty && !sure) {
      setQuestion({
        title: t("Eingaben verwerfen?"),
        text: t("Titel und Text dieser Idee gehen verloren, wenn Sie stattdessen eine Datei wählen."),
        action: t("Datei wählen"),
        run: () => composerUpload(true),
      });
      return;
    }
    setComposerOpen(false);
    setComposerTitle("");
    setComposerCaption("");
    setComposerUrl("");
    setUploadTarget({ id: uid(), baseRevision: 0, title: "" });
    setError("");
  }
  const [workspace, setWorkspace] = useState(initial),
    [calendarZone] = useState(zone),
    [brand, setBrand] = useState("all"),
    [channel, setChannel] = useState("all");
  const [draft, setDraft] = useState<PublicationDraft | null>(null),
    [saved, setSaved] = useState(""),
    [entry, setEntry] = useState<PublicationRecord | null>(null),
    [project, setProject] = useState<SocialProject | null>(null),
    [when, setWhen] = useState(postTime("")),
    [busy, setBusy] = useState(""),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [conflict, setConflict] = useState(false),
    [approveOpen, setApproveOpen] = useState(false),
    [approvalChecked, setApprovalChecked] = useState(false),
    [setupOpen, setSetupOpen] = useState(false),
    [connectionEdit, setConnectionEdit] = useState<ConnectionView | null | undefined>(undefined);
  const [nativeDirty, setNativeDirty] = useState(false),
    [nativeBusy, setNativeBusy] = useState(false);
  const nativeReset = useRef<(() => void) | null>(null),
    nativeBusyRef = useRef(false);
  const registerNativeReset = useCallback((reset: (() => void) | null) => {
    nativeReset.current = reset;
  }, []);
  const updateNativeBusy = useCallback((value: boolean) => {
    nativeBusyRef.current = value;
    setNativeBusy(value);
  }, []);
  const [uploadTarget, setUploadTarget] = useState<UploadTarget | null>(null),
    [uploadDirty, setUploadDirty] = useState(false);
  const [connectionForm, setConnectionForm] = useState({
    id: uid(),
    label: "Mein Instagram",
    accountId: "",
    accessToken: "",
    expiresAt: "",
    confirmed: false,
  });
  const [composerOpen, setComposerOpen] = useState(false),
    [sourceMode, setSourceMode] = useState<"studio" | "note" | "post" | "reel">("studio"),
    [composerSource, setComposerSource] = useState(workspace.sources[0]?.projectId ?? ""),
    [composerChannel, setComposerChannel] = useState<PublicationPlatform>("instagram"),
    [composerTitle, setComposerTitle] = useState(""),
    [composerCaption, setComposerCaption] = useState(""),
    [composerUrl, setComposerUrl] = useState(""),
    [composerDay, setComposerDay] = useState<Date | undefined>();
  const [copyOpen, setCopyOpen] = useState(false),
    [copyChannel, setCopyChannel] = useState<PublicationPlatform>("instagram"),
    [copyTarget, setCopyTarget] = useState(""),
    [pendingLeave, setPendingLeave] = useState<{ action: () => void; secondary: boolean } | null>(null);
  const [progress, setProgress] = useState(""),
    abort = useRef<AbortController | null>(null),
    sequence = useRef(0),
    initialOpened = useRef(false),
    actions = useRef<() => void>(() => {}),
    draftRef = useRef<PublicationDraft | null>(null),
    savedRef = useRef(""),
    busyRef = useRef(""),
    navigationRef = useRef<SocialNavigationGuard>(() => {}),
    copyRequest = useRef<{ fingerprint: string; idempotencyKey: string; newId: string } | null>(null);
  const connectionDirty =
    connectionEdit !== undefined &&
    Boolean(
      connectionForm.accessToken ||
      connectionForm.confirmed ||
      connectionForm.label !== (connectionEdit?.label ?? "Mein Instagram") ||
      connectionForm.accountId !== (connectionEdit?.accountId ?? "") ||
      connectionForm.expiresAt !== (connectionEdit?.expiresAt ? localWallTime(connectionEdit.expiresAt, "UTC") : ""),
    );
  const composerDirty = composerOpen && Boolean(composerTitle || composerCaption || composerUrl),
    secondaryDirty = nativeDirty || connectionDirty || uploadDirty || composerDirty;
  const locked = Boolean(busy) || nativeBusy;
  const uploaded = Boolean(draft && isUploadedSource(draft.source)),
    reference = draft && isReferenceSource(draft.source) ? draft.source : null,
    studioSource = draft && !isUploadedSource(draft.source) && !isReferenceSource(draft.source) ? draft.source : null;
  const { wall } = when;
  const dirty = Boolean(draft && JSON.stringify(draft) !== saved),
    writable = editable(entry),
    choices = draft && wall ? resolveWallTime(wall, draft.timeZone) : [],
    timeInvalid = Boolean(wall && (!choices.length || !draft?.scheduledAt));
  const brands = [
    ...new Map(
      [...workspace.sources, ...workspace.entries.map(value => value.source)].map(source => [
        source.brandKey,
        source.brandLabel,
      ]),
    ).entries(),
  ];
  const connections = workspace.connections.filter(
      connection =>
        (!draft || connection.brandKey === draft.source.brandKey) &&
        (connection.platform ?? "instagram") === (draft ? effectivePlatform(draft) : "instagram"),
    ),
    selectedConnection = connections.find(connection => connection.id === draft?.accountId);
  const selectedPlatform = draft ? effectivePlatform(draft) : "instagram",
    manual = Boolean(draft && effectiveDelivery(draft) === "manual"),
    handoff = Boolean(draft && effectiveDelivery(draft) === "handoff"),
    selectedGuide = platformGuide(selectedPlatform),
    selectedSpec = selectedPlatform === "instagram" ? null : CONNECTOR_SPECS[selectedPlatform];
  const executable = Boolean(
      draft &&
      (!reference || draft.kind === "text") &&
      (selectedPlatform === "instagram" ? draft.kind !== "text" : selectedSpec?.formats.includes(draft.kind)),
    ),
    optionsReady =
      selectedPlatform !== "youtube" ||
      Boolean(draft?.providerOptions?.title?.trim() && typeof draft.providerOptions.madeForKids === "boolean");
  const filtered = useMemo(
    () =>
      workspace.entries.filter(
        item =>
          (brand === "all" || item.source.brandKey === brand) &&
          (channel === "all" || effectivePlatform(item) === channel),
      ),
    [workspace.entries, brand, channel],
  );
  draftRef.current = draft;
  savedRef.current = saved;
  function working(value: string) {
    busyRef.current = value;
    setBusy(value);
  }
  function isBusy() {
    return Boolean(busyRef.current || nativeBusyRef.current);
  }
  function replaceDraft(value: PublicationDraft | null) {
    draftRef.current = value;
    setDraft(value);
  }
  useEffect(() => {
    onDirtyChange(dirty || secondaryDirty || locked);
    return () => onDirtyChange(false);
  }, [dirty, secondaryDirty, locked, onDirtyChange]);
  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    if (query.has("connect")) setSetupOpen(true);
    if (
      [query.get("connection_flow"), query.get("flow")].some(
        value => value && /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(value),
      )
    )
      setSetupOpen(true);
  }, []);
  useEffect(() => {
    if (connectionRequest) setSetupOpen(true);
  }, [connectionRequest]);
  useEffect(() => {
    onGuardReady?.(action => navigationRef.current(action));
    return () => onGuardReady?.(null);
  }, [onGuardReady]);
  useEffect(() => {
    if (!initialProjectId || initialOpened.current) return;
    initialOpened.current = true;
    const source = initial.sources.find(value => value.projectId === initialProjectId);
    if (source) void beginStudio(source);
    else setError("Dieses Design gibt es nicht mehr. Wählen Sie ein anderes oder beginnen Sie mit einer Textidee.");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- opens the requested draft once
  }, [initialProjectId, initial.sources]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (draft && dirty && connectionEdit === undefined && !busy) actions.current();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [draft, dirty, connectionEdit, busy]);
  actions.current = () => void save();
  function message(reason: unknown) {
    setError(
      reason instanceof Error
        ? reason.message
        : "Der Vorgang konnte nicht abgeschlossen werden. Bitte erneut versuchen.",
    );
    if (reason && typeof reason === "object" && "status" in reason && reason.status === 409) setConflict(true);
  }
  function store(next: PublicationRecord) {
    if (entry?.id !== next.id) setPreviewIndex(0);
    const value = draftOf(next);
    setEntry(next);
    replaceDraft(value);
    savedRef.current = JSON.stringify(value);
    setSaved(savedRef.current);
    setWorkspace(previous => ({
      ...previous,
      entries: previous.entries.some(item => item.id === next.id)
        ? previous.entries.map(item => (item.id === next.id ? next : item))
        : [next, ...previous.entries],
    }));
    setWhen(postTime(next.scheduledAt ? localWallTime(next.scheduledAt, next.timeZone) : ""));
    setConflict(false);
    setCopyOpen(false);
  }
  function runGuard(action: () => void) {
    if (isBusy()) {
      setError("Bitte kurz warten, bis der laufende Vorgang fertig ist, oder ihn abbrechen.");
      return;
    }
    if (secondaryDirty || (draftRef.current && JSON.stringify(draftRef.current) !== savedRef.current)) {
      setPendingLeave({ action, secondary: secondaryDirty });
      return;
    }
    action();
  }
  navigationRef.current = runGuard;
  function clearEditor() {
    setPreviewIndex(0);
    replaceDraft(null);
    setProject(null);
    setEntry(null);
    setError("");
    savedRef.current = "";
    setSaved("");
    setCopyOpen(false);
  }
  function closeEditor() {
    runGuard(() => {
      clearEditor();
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>(".planner-new-button")?.focus({ preventScroll: true }),
      );
    });
  }
  function openUpload(replace = false) {
    if (isBusy()) return;
    if (replace && (!entry || dirty || !writable)) {
      setError("Bitte zuerst die aktuellen Änderungen speichern, bevor Sie die Datei ersetzen.");
      return;
    }
    const open = () => {
      setError("");
      setUploadTarget({
        id: replace ? entry!.id : uid(),
        baseRevision: replace ? entry!.revision : 0,
        title: replace ? entry!.source.title : "",
      });
    };
    if (replace) open();
    else
      runGuard(() => {
        clearEditor();
        open();
      });
  }
  async function loadProject(source: StudioPublicationSource) {
    const response = await api<{ ok: true; result: { project: SocialProject } }>(
      "/api/admin/social/projects/" + encodeURIComponent(source.projectId),
    );
    return response.result.project;
  }
  async function beginStudio(source: StudioPublicationSource, day?: Date, platform: PublicationPlatform = "instagram") {
    const serial = ++sequence.current;
    working("load");
    setError("");
    setNotice("");
    setEntry(null);
    savedRef.current = "";
    setSaved("");
    setProject(null);
    const next = newDraft(source, null, calendarZone, platform);
    if (day) {
      const value = dateKey(day) + "T10:00";
      next.scheduledAt = resolveWallTime(value, next.timeZone)[0]?.instant ?? null;
      setWhen(postTime(value));
    } else setWhen(postTime(""));
    replaceDraft(next);
    try {
      const loaded = await loadProject(source);
      if (serial !== sequence.current) return;
      setProject(loaded);
      replaceDraft({ ...next, caption: loaded.caption });
      if (initialProjectId === source.projectId && window.location.pathname === "/admin/social/planner") {
        const params = new URLSearchParams({ source: source.projectId });
        window.history.replaceState(null, "", "/admin/social/planner?" + params);
      }
    } catch (reason) {
      message(reason);
    } finally {
      if (serial === sequence.current) working("");
    }
  }
  function openComposer(day?: Date) {
    runGuard(() => {
      clearEditor();
      setComposerOpen(true);
      setComposerDay(day);
      setComposerChannel(channel === "all" ? "instagram" : (channel as PublicationPlatform));
      setComposerTitle("");
      setComposerCaption("");
      setComposerUrl("");
      setSourceMode(workspace.sources.length ? "studio" : "note");
      setComposerSource(workspace.sources[0]?.projectId ?? "");
    });
  }
  function closeComposer() {
    if (locked) return;
    if (composerDirty) {
      setQuestion({
        title: t("Idee verwerfen?"),
        text: t("Titel und Text sind noch nicht gespeichert."),
        action: t("Verwerfen"),
        run: dropComposer,
      });
      return;
    }
    dropComposer();
  }
  function dropComposer() {
    setComposerOpen(false);
    setComposerTitle("");
    setComposerCaption("");
    setComposerUrl("");
  }
  async function createComposed() {
    if (isBusy()) return;
    if (sourceMode === "studio") {
      const source = workspace.sources.find(value => value.projectId === composerSource);
      if (!source) {
        setError("Bitte ein Design auswählen.");
        return;
      }
      setComposerOpen(false);
      await beginStudio(source, composerDay, composerChannel);
      return;
    }
    working("new-reference");
    setError("");
    try {
      const source = await buildReferenceSource({
        title: composerTitle,
        brandKey: "default",
        brandLabel: workspace.sources[0]?.brandLabel || "Meine Marke",
        kind: sourceMode,
        url: sourceMode === "note" ? undefined : composerUrl,
      });
      const next: PublicationDraft = {
        id: uid(),
        source,
        kind: sourceMode === "note" ? "text" : sourceMode === "reel" ? "reel" : "image",
        slideIndex: 0,
        caption: composerCaption,
        altText: "",
        accountId: null,
        scheduledAt: null,
        timeZone: calendarZone,
        platform: composerChannel,
        delivery: "manual",
        targetLabel: "",
      };
      if (composerDay) {
        const value = dateKey(composerDay) + "T10:00";
        next.scheduledAt = resolveWallTime(value, next.timeZone)[0]?.instant ?? null;
        setWhen(postTime(value));
      } else setWhen(postTime(""));
      replaceDraft(next);
      setEntry(null);
      setProject(null);
      savedRef.current = "";
      setSaved("");
      setComposerOpen(false);
      setComposerTitle("");
      setComposerCaption("");
      setComposerUrl("");
    } catch (reason) {
      message(reason);
    } finally {
      working("");
    }
  }
  async function loadExisting(id: string) {
    const serial = ++sequence.current;
    working("load");
    setError("");
    setNotice("");
    try {
      const result = await request<{ entry: PublicationRecord; project: SocialProject | null }>("planner/" + id);
      if (serial !== sequence.current) return;
      store(result.entry);
      setProject(result.project);
    } catch (reason) {
      message(reason);
    } finally {
      if (serial === sequence.current) working("");
    }
  }
  function openExisting(id: string) {
    runGuard(() => void loadExisting(id));
  }
  async function changeSource(id: string) {
    const source = workspace.sources.find(value => value.projectId === id);
    if (!source || !draft || isBusy()) return;
    working("source");
    setError("");
    try {
      const loaded = await loadProject(source);
      setProject(loaded);
      replaceDraft({
        ...draft,
        source,
        kind: source.kind === "reel" ? "reel" : "image",
        slideIndex: 0,
        caption: loaded.caption,
      });
    } catch (reason) {
      message(reason);
    } finally {
      working("");
    }
  }
  function patchOptions(value: Partial<ConnectorPostOptions>) {
    const next = { ...draftRef.current?.providerOptions, ...value };
    for (const key of Object.keys(next) as (keyof ConnectorPostOptions)[])
      if (next[key] === undefined) delete next[key];
    patch({ providerOptions: Object.keys(next).length ? next : undefined });
  }
  function discardSecondary() {
    nativeReset.current?.();
    setConnectionEdit(undefined);
    setConnectionForm(previous => ({ ...previous, accessToken: "" }));
    setUploadTarget(null);
    setUploadDirty(false);
    setComposerOpen(false);
    setComposerTitle("");
    setComposerCaption("");
    setComposerUrl("");
  }
  function patch(value: Partial<PublicationDraft>) {
    const current = draftRef.current;
    if (current && writable && !isBusy()) replaceDraft({ ...current, ...value });
  }
  function changeCarousel(enabled: boolean) {
    if (!draft) return;
    setPreviewIndex(0);
    patch({
      carousel: enabled ? true : undefined,
      carouselAltTexts: enabled
        ? Array.from(
            { length: draft.source.slides },
            (_, index) =>
              project?.slides[index]?.elements
                .filter(e => e.type === "text")
                .map(e => e.text)
                .join(" ")
                .slice(0, 1000) || "",
          )
        : undefined,
      slideIndex: 0,
      ...(enabled && effectiveDelivery(draft) !== "manual"
        ? {
            connectionMode: "native" as const,
            accountId: selectedConnection?.connectionMode === "native" ? draft.accountId : null,
          }
        : {}),
    });
  }
  function changeTime(next: PostTime, nextZone = draft?.timeZone) {
    if (!draft || !nextZone) return;
    setWhen(next);
    const resolved = next.wall ? resolveWallTime(next.wall, nextZone) : [];
    patch({ timeZone: nextZone, scheduledAt: resolved.length === 1 ? resolved[0].instant : null });
  }
  async function save(): Promise<boolean> {
    const submitted = draftRef.current;
    if (!submitted || isBusy() || timeInvalid || !writable) return false;
    working("save");
    setError("");
    try {
      const result = await request<PublicationRecord>("planner/save", {
        idempotencyKey: uid(),
        baseRevision: entry?.revision ?? 0,
        draft: submitted,
      });
      if (JSON.stringify(draftRef.current) !== JSON.stringify(submitted)) {
        setError("Es gibt weitere Änderungen. Bitte speichern Sie den aktuellen Stand erneut.");
        setEntry(result);
        return false;
      }
      store(result);
      setNotice("Gespeichert. Veröffentlicht ist noch nichts.");
      return true;
    } catch (reason) {
      message(reason);
      return false;
    } finally {
      working("");
    }
  }
  async function prepare() {
    if (!draft || !entry || !project || dirty || isBusy() || reference || draft.kind === "text") return;
    working("prepare");
    setError("");
    setProgress("Der Beitrag wird erzeugt …");
    const controller = new AbortController();
    abort.current = controller;
    try {
      const frozen = await request<{ entry: PublicationRecord; project: SocialProject | null }>("planner/" + entry.id);
      if (!frozen.project || frozen.entry.revision !== entry.revision)
        throw new Error("Der Beitrag wurde inzwischen geändert. Bitte neu laden.");
      const render = await import("@/lib/social/export");
      if (entry.carousel) {
        let current = entry;
        for (let index = 0; index < entry.source.slides; index++) {
          controller.signal.throwIfAborted();
          setProgress(t("Seite {0} von {1} wird erzeugt …", { 0: index + 1, 1: entry.source.slides }));
          const blob = await render.imageBlob(frozen.project, index, "jpeg");
          if (blob.size > 4 * 1024 * 1024)
            throw new Error(
              t("Seite {0} ist größer als 4 MB. Bitte die Bilder im Studio verkleinern.", { 0: index + 1 }),
            );
          current = await uploadPrepared(blob, current, index);
        }
        setNotice(
          "Alle Seiten sind fertig und privat gespeichert. Prüfen Sie die Reihenfolge und geben Sie den Beitrag dann frei.",
        );
        return;
      }
      let blob: Blob;
      if (entry.kind === "image") blob = await render.imageBlob(frozen.project, entry.slideIndex, "jpeg");
      else {
        const video = await render.videoBlob(frozen.project, {
          signal: controller.signal,
          onProgress: value => setProgress(value.label),
        });
        if (video.extension !== "mp4")
          throw new Error(
            "Dieser Browser kann kein MP4 erzeugen. Bitte einen anderen Browser nehmen oder eine fertige MP4-Datei wählen.",
          );
        blob = video.blob;
      }
      if (controller.signal.aborted) return;
      if (blob.size > 4 * 1024 * 1024)
        throw new Error("Die Datei ist größer als 4 MB. Laden Sie sie im Studio herunter und planen Sie sie als Link.");
      await uploadPrepared(blob, entry);
      setNotice("Die Datei ist fertig und privat gespeichert. Veröffentlicht ist noch nichts.");
    } catch (reason) {
      if (!controller.signal.aborted) message(reason);
    } finally {
      abort.current = null;
      working("");
      setProgress("");
    }
  }
  async function uploadPrepared(blob: Blob, current: PublicationRecord, slideIndex?: number) {
    const form = new FormData();
    form.set("id", current.id);
    form.set("baseRevision", String(current.revision));
    form.set("idempotencyKey", uid());
    form.set("file", new File([blob], current.kind === "image" ? "post.jpg" : "reel.mp4", { type: blob.type }));
    if (slideIndex !== undefined) form.set("slideIndex", String(slideIndex));
    setProgress(
      slideIndex === undefined
        ? "Die Datei wird geprüft und gespeichert …"
        : t("Seite {0} von {1} wird gespeichert …", { 0: slideIndex + 1, 1: current.source.slides }),
    );
    const result = await api<{ ok: true; result: PublicationRecord }>(
      "/api/admin/social/planner/" + (slideIndex === undefined ? "prepare" : "prepare-carousel-item"),
      { method: "POST", body: form, signal: abort.current?.signal },
    );
    store(result.result);
    return result.result;
  }
  async function uploadFile(file: File | undefined) {
    if (!file || !entry || dirty || isBusy()) return;
    working("prepare");
    setError("");
    try {
      if (file.size > 4 * 1024 * 1024)
        throw new Error("Bitte eine Datei bis 4 MB wählen oder die große Datei als Link planen.");
      await uploadPrepared(file, entry);
    } catch (reason) {
      message(reason);
    } finally {
      working("");
      setProgress("");
    }
  }
  async function act(action: "approve" | "cancel" | "reconcile" | "complete" | "reopen") {
    if (!entry || isBusy() || dirty) return;
    working(action);
    setError("");
    try {
      const result = await request<PublicationRecord>("planner/" + action, {
        id: entry.id,
        baseRevision: entry.revision,
        idempotencyKey: uid(),
      });
      store(result);
      setApproveOpen(false);
      setApprovalChecked(false);
      setNotice(
        action === "complete"
          ? result.status === "awaiting_platform"
            ? "Sie haben bestätigt, dass das Video in TikTok veröffentlicht ist."
            : "Der Beitrag ist als veröffentlicht abgehakt."
          : action === "reopen"
            ? "Der Beitrag ist wieder offen."
            : action === "approve"
              ? result.status === "scheduled"
                ? "Freigegeben. Der Beitrag geht zum geplanten Zeitpunkt raus."
                : "Die Freigabe ist gespeichert. Bitte beachten Sie den Stand."
              : action === "cancel"
                ? "Der Versand ist gestoppt."
                : "Der aktuelle Stand wurde geprüft.",
      );
    } catch (reason) {
      message(reason);
    } finally {
      working("");
    }
  }
  async function copyPlan() {
    if (!entry || dirty || isBusy()) return;
    working("copy");
    setError("");
    const fingerprint = JSON.stringify({
      id: entry.id,
      revision: entry.revision,
      platform: copyChannel,
      target: copyTarget,
    });
    if (copyRequest.current?.fingerprint !== fingerprint)
      copyRequest.current = { fingerprint, idempotencyKey: uid(), newId: uid() };
    const key = copyRequest.current;
    try {
      const next = await request<PublicationRecord>("planner/copy", {
        id: entry.id,
        baseRevision: entry.revision,
        idempotencyKey: key.idempotencyKey,
        newId: key.newId,
        platform: copyChannel,
        targetLabel: copyTarget,
      });
      const result = await request<{ entry: PublicationRecord; project: SocialProject | null }>("planner/" + next.id);
      store(result.entry);
      setProject(result.project);
      copyRequest.current = null;
      setNotice("Die Kopie ist angelegt. Text und Termin gehören nur ihr.");
    } catch (reason) {
      message(reason);
    } finally {
      working("");
    }
  }
  function exportPlans(format: "text" | "csv" | "ics", entries = filtered) {
    try {
      const output = plannerExport(entries, format);
      downloadBlob(new Blob([output.content], { type: output.mimeType }), output.filename);
      setNotice("Die Datei liegt bei Ihren Downloads.");
    } catch (reason) {
      message(reason);
    }
  }
  async function downloadMedia() {
    const media = draft?.carousel ? entry?.mediaItems?.find(item => item.slideIndex === previewIndex) : entry?.media;
    if (!entry || !media || isBusy()) return;
    working("download");
    setError("");
    try {
      const response = await fetch("/api/admin/social/planner/media/" + media.id, { credentials: "same-origin" });
      if (!response.ok) throw new Error("Die geschützte Datei konnte nicht geladen werden. Bitte erneut versuchen.");
      downloadBlob(
        await response.blob(),
        `${entry.id}${draft?.carousel ? "-" + (previewIndex + 1) : ""}.${media.kind === "image" ? "jpg" : "mp4"}`,
      );
    } catch (reason) {
      message(reason);
    } finally {
      working("");
    }
  }
  async function downloadDesign() {
    if (!entry || !studioSource || dirty || isBusy()) return;
    working("design-download");
    setError("");
    const controller = new AbortController();
    abort.current = controller;
    try {
      const frozen = await request<{ entry: PublicationRecord; project: SocialProject | null }>("planner/" + entry.id);
      if (!frozen.project || frozen.entry.revision !== entry.revision)
        throw new Error("Der Beitrag wurde inzwischen geändert. Bitte neu laden.");
      const render = await import("@/lib/social/export");
      await render.exportBundle([{ ...frozen.project, caption: entry.caption }], {
        signal: controller.signal,
        imageFormat: "png",
        includeVideo: entry.kind === "reel",
        filename: render.safeFilename(entry.source.title),
        onProgress: value => setProgress(value.label),
      });
      if (!controller.signal.aborted) setNotice("Design und Text liegen bei Ihren Downloads.");
    } catch (reason) {
      if (!controller.signal.aborted) message(reason);
    } finally {
      abort.current = null;
      working("");
      setProgress("");
    }
  }
  async function copyCaption() {
    if (!draft) return;
    try {
      await navigator.clipboard.writeText(draft.caption);
      setNotice("Der Text ist kopiert.");
    } catch {
      setError("Kopieren war nicht möglich. Bitte markieren Sie den Text im Feld und kopieren Sie ihn von Hand.");
    }
  }
  async function reload() {
    if (isBusy()) return;
    if (dirty || secondaryDirty) {
      setError("Bitte zuerst speichern. Ihre Eingaben bleiben erhalten.");
      return;
    }
    working("reload");
    setError("");
    try {
      setWorkspace(await request<PlannerWorkspace>("planner"));
      if (entry) {
        const loaded = await request<{ entry: PublicationRecord; project: SocialProject | null }>(
          "planner/" + entry.id,
        );
        store(loaded.entry);
        setProject(loaded.project);
      }
    } catch (reason) {
      message(reason);
    } finally {
      working("");
    }
  }
  function openConnection(value: ConnectionView | null) {
    if (isBusy()) return;
    {
      setConnectionEdit(value);
      setConnectionForm({
        id: value?.id ?? uid(),
        label: value?.label ?? "Mein Instagram",
        accountId: value?.accountId ?? "",
        accessToken: "",
        expiresAt: value?.expiresAt ? localWallTime(value.expiresAt, "UTC") : "",
        confirmed: false,
      });
      setError("");
    }
  }
  function closeConnection() {
    if (locked) return;
    const drop = () => {
      setConnectionEdit(undefined);
      setConnectionForm(value => ({ ...value, accessToken: "" }));
    };
    if (!connectionDirty) drop();
    else
      setQuestion({
        title: t("Zugang verwerfen?"),
        text: t("Die Angaben sind noch nicht gespeichert."),
        action: t("Verwerfen"),
        run: drop,
      });
  }
  function connectionChanged(value: ConnectionView) {
    setWorkspace(previous => ({
      ...previous,
      connections: previous.connections.some(item => item.id === value.id)
        ? previous.connections.map(item => (item.id === value.id ? value : item))
        : [...previous.connections, value],
    }));
  }
  async function refreshConnections() {
    try {
      const latest = await request<PlannerWorkspace>("planner");
      setWorkspace(latest);
      const current = entry && latest.entries.find(value => value.id === entry.id);
      if (current && current.revision !== entry?.revision) {
        if (dirty) setConflict(true);
        else store(current);
      }
    } catch {
      setError(
        "Der Zugang wurde gespeichert. Die Übersicht konnte gerade nicht aktualisiert werden. Bitte den aktuellen Stand erneut laden.",
      );
    }
  }
  async function saveConnection() {
    if (isBusy() || !connectionForm.confirmed) return;
    const expiry = resolveWallTime(connectionForm.expiresAt, "UTC");
    if (expiry.length !== 1) {
      setError("Bitte das tatsächliche Ablaufdatum und die Uhrzeit in UTC auswählen.");
      return;
    }
    working("connection-save");
    setError("");
    try {
      const value = await request<ConnectionView>("connections/save", {
        id: connectionForm.id,
        idempotencyKey: uid(),
        baseRevision: connectionEdit?.revision ?? 0,
        brandKey: "default",
        label: connectionForm.label,
        accountId: connectionForm.accountId,
        accessToken: connectionForm.accessToken,
        expiresAt: expiry[0].instant,
        permissionsConfirmed: true,
      });
      connectionChanged(value);
      await refreshConnections();
      setConnectionEdit(undefined);
      setConnectionForm(previous => ({ ...previous, accessToken: "" }));
      setNotice(
        "Zugang verschlüsselt gespeichert. Prüfen Sie jetzt die Kontoverbindung. Betroffene Beiträge brauchen danach eine neue Freigabe.",
      );
    } catch (reason) {
      message(reason);
    } finally {
      working("");
    }
  }
  async function connectionAction(action: "check" | "disconnect", value: ConnectionView) {
    if (isBusy()) return;
    working("connection-" + action);
    setError("");
    try {
      const checked = await request<ConnectionView>("connections/" + action, {
        id: value.id,
        baseRevision: value.revision,
        idempotencyKey: uid(),
      });
      connectionChanged(checked);
      await refreshConnections();
      if (checked.lastError) setError(checked.lastError);
      setNotice(action === "disconnect" ? "Die Verbindung wurde getrennt." : "Der Kontostatus wurde geprüft.");
    } catch (reason) {
      message(reason);
    } finally {
      working("");
    }
  }
  const canApprove = Boolean(
    entry &&
    draft &&
    !manual &&
    effectiveDelivery(draft) === (selectedSpec?.delivery ?? "automatic") &&
    executable &&
    optionsReady &&
    (draft.kind === "text" || (draft.carousel ? carouselItemsReady(entry) : entry.media)) &&
    entry.accountId &&
    entry.scheduledAt &&
    !entry.process.publishStartedAt &&
    ["draft", "prepared", "failed", "cancelled"].includes(entry.status) &&
    selectedConnection?.status === "connected" &&
    workspace.readiness.enabled &&
    workspace.readiness.queue &&
    workspace.readiness.media &&
    workspace.readiness.publicOrigin &&
    workspace.readiness.credentials !== false &&
    !dirty &&
    !locked,
  );
  // Why the release is not possible yet, the first missing thing only.
  const whyNot = !entry
    ? ""
    : dirty
      ? "Bitte zuerst speichern."
      : !entry.accountId || selectedConnection?.status !== "connected"
        ? "Für die Freigabe fehlt ein verbundenes Konto."
        : !entry.scheduledAt
          ? "Für die Freigabe fehlt der Termin."
          : !optionsReady
            ? "Für YouTube fehlen noch Titel und die Angabe zu Kindern."
            : draft?.kind !== "text" && !(draft?.carousel ? carouselItemsReady(entry) : entry.media)
              ? "Für die Freigabe fehlt die fertige Datei."
              : !(
                    workspace.readiness.enabled &&
                    workspace.readiness.queue &&
                    workspace.readiness.media &&
                    workspace.readiness.publicOrigin
                  ) || workspace.readiness.credentials === false
                ? "Der automatische Versand ist auf dieser Website noch nicht eingerichtet."
                : "";
  function returnToStudio() {
    runGuard(() => {
      if (studioSource) onOpenSource(studioSource.projectId);
      else onBack();
    });
  }

  // ---- On the calendar ------------------------------------------------------------------------------------------------
  const undo = useUndo();
  const [marked, setMarked] = useState<string | null>(null);
  const putEntry = (next: PublicationRecord) =>
    setWorkspace(previous => ({
      ...previous,
      entries: previous.entries.map(item => (item.id === next.id ? next : item)),
    }));
  /** The hour stays, only the day changes; a post without a date starts at ten. */
  function movePost(item: PublicationRecord, day: string | null, at: string, zoneName: string) {
    if (isBusy()) return;
    const time = at || (item.scheduledAt ? localWallTime(item.scheduledAt, zoneName).slice(11) : "10:00");
    const instant = day ? resolveWallTime(`${day}T${time}`, zoneName)[0]?.instant : null;
    if (instant === undefined) {
      setError("Diese Uhrzeit gibt es an dem Tag wegen der Zeitumstellung nicht. Bitte eine andere wählen.");
      return;
    }
    if (item.approval)
      setQuestion({
        title: t("Freigegebenen Beitrag verschieben?"),
        text: t("Mit einem neuen Termin verfällt die Freigabe. Sie geben den Beitrag danach noch einmal frei."),
        action: t("Verschieben"),
        run: () => void setDate(item, instant),
      });
    else void setDate(item, instant);
  }
  async function setDate(item: PublicationRecord, instant: string | null, again = false) {
    if (isBusy()) return;
    working("move");
    setError("");
    putEntry({ ...item, scheduledAt: instant });
    try {
      const result = await request<PublicationRecord>("planner/save", {
        idempotencyKey: uid(),
        baseRevision: item.revision,
        draft: { ...draftOf(item), scheduledAt: instant },
      });
      putEntry(result);
      setMarked(result.id);
      setTimeout(() => setMarked(null), 1000);
      if (again) announce(t("Der Beitrag steht wieder an seinem alten Platz."));
      else
        undo.show(
          instant
            ? t("„{name}“ steht jetzt am {day}.", {
                name: item.source.title,
                day: spokenDate(instant, item.timeZone, language),
              })
            : t("„{name}“ hat keinen Termin mehr.", { name: item.source.title }),
          () => void setDate(result, item.scheduledAt, true),
        );
    } catch (reason) {
      putEntry(item);
      message(reason);
    } finally {
      working("");
    }
  }
  async function completePost(item: PublicationRecord, action: "complete" | "reopen" = "complete") {
    if (isBusy()) return;
    working(action);
    setError("");
    try {
      const result = await request<PublicationRecord>("planner/" + action, {
        id: item.id,
        baseRevision: item.revision,
        idempotencyKey: uid(),
      });
      putEntry(result);
      if (action === "complete")
        undo.show(
          t("„{name}“ ist als veröffentlicht abgehakt.", { name: item.source.title }),
          () => void completePost(result, "reopen"),
        );
    } catch (reason) {
      message(reason);
    } finally {
      working("");
    }
  }

  const phone = useMedia(PHONE_ROOM);
  const locale = localeOf(language);
  const connected = new Set(
    workspace.connections
      .filter(item => item.status === "connected" && !item.lastError)
      .map(item => (item.platform || "instagram") + ":" + item.accountId),
  ).size;
  const now = new Date().toISOString();
  const week = calendarDays(calendarToday(calendarZone), "week");
  const thisWeek = workspace.entries.filter(
    item => item.scheduledAt && item.status !== "cancelled" && week.includes(publicationDay(item, calendarZone)!),
  ).length;
  const upcoming = workspace.entries
    .filter(
      item =>
        item.scheduledAt &&
        item.scheduledAt > now &&
        !["cancelled", "published", "manual_completed"].includes(item.status),
    )
    .sort((a, b) => a.scheduledAt!.localeCompare(b.scheduledAt!))[0];
  const openChannels = () => runGuard(() => setSetupOpen(true));
  const state: WorkState = conflict ? "conflict" : busy === "save" ? "saving" : dirty || !entry ? "dirty" : "saved";
  const wallDay = wall.slice(0, 10);
  const canSave = writable && dirty && !locked && !timeInvalid;
  const mediaAt = (index: number) =>
    draft?.carousel ? entry?.mediaItems?.find(item => item.slideIndex === index) : entry?.media;
  const shownMedia = mediaAt(previewIndex);
  const size = (bytes: number) =>
    `${(bytes / 1024 / 1024).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} MB`;
  const moment = (value: string) =>
    new Intl.DateTimeFormat(locale, { dateStyle: "long", timeStyle: "short" }).format(new Date(value));

  return (
    <div className={styles.root} data-post-planner="">
      <div inert={Boolean(draft)}>
        <StartPage
          title={setupOpen ? t("Kanäle") : t("Post-Planer")}
          state={
            setupOpen ? (
              <p>{t("Verbinden Sie Ihre Konten, wenn Beiträge von selbst rausgehen sollen.")}</p>
            ) : (
              <p>
                {thisWeek === 0
                  ? t("Diese Woche ist noch nichts geplant.")
                  : thisWeek === 1
                    ? t("Diese Woche steht ein Beitrag im Kalender.")
                    : t("Diese Woche stehen {count} Beiträge im Kalender.", { count: thisWeek })}{" "}
                {upcoming && (
                  <>
                    {t("Als Nächstes:")}{" "}
                    <button type="button" disabled={locked} onClick={() => openExisting(upcoming.id)}>
                      {upcoming.source.title}
                    </button>
                    {`, ${spokenDate(upcoming.scheduledAt!, calendarZone, language)}. `}
                  </>
                )}
                {/* On a phone the next post says enough; the channels have their own place right below. */}
                {phone && upcoming ? null : connected ? (
                  connected === 1 ? (
                    t("Ein Kanal ist verbunden.")
                  ) : (
                    t("{count} Kanäle sind verbunden.", { count: connected })
                  )
                ) : (
                  <>
                    {t("Kein Kanal ist verbunden: Sie posten selbst und haken hier ab.")}{" "}
                    <button type="button" onClick={openChannels}>
                      {t("Kanal verbinden")}
                    </button>
                  </>
                )}
              </p>
            )
          }
          actions={
            <>
              <SocialWorkflowNav
                current={setupOpen ? "channels" : "planner"}
                disabled={locked}
                onStudio={returnToStudio}
                onPlanner={() =>
                  runGuard(() => {
                    nativeReset.current?.();
                    setSetupOpen(false);
                  })
                }
                onChannels={openChannels}
              />
              {!setupOpen && (
                <Button
                  variant="primary"
                  className="planner-new-button"
                  disabled={locked}
                  onClick={() => openComposer()}
                >
                  <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
                  {t("Beitrag planen")}
                </Button>
              )}
              <Menu label={t("Mehr")} align="end">
                <MenuItem icon={RefreshCw} disabled={locked} onSelect={() => void reload()}>
                  {t("Neu laden")}
                </MenuItem>
                <MenuItem icon={CircleHelp} onSelect={() => setHelpOpen(true)}>
                  {t("So funktioniert der Planer")}
                </MenuItem>
                {!setupOpen && (
                  <>
                    <MenuLine />
                    <MenuLabel>{t("Kalender herunterladen")}</MenuLabel>
                    <MenuItem icon={Download} disabled={!filtered.length} onSelect={() => exportPlans("csv")}>
                      {t("Als Tabelle (CSV)")}
                    </MenuItem>
                    <MenuItem
                      icon={Download}
                      disabled={!filtered.some(item => item.scheduledAt)}
                      onSelect={() => exportPlans("ics")}
                    >
                      {t("Für Ihren Kalender (ICS)")}
                    </MenuItem>
                    <MenuItem icon={Download} disabled={!filtered.length} onSelect={() => exportPlans("text")}>
                      {t("Als Text")}
                    </MenuItem>
                  </>
                )}
              </Menu>
            </>
          }
        >
          {error && !draft && connectionEdit === undefined && !composerOpen && <Notice tone="error">{t(error)}</Notice>}
          {notice && !draft && setupOpen && <Notice tone="success">{t(notice)}</Notice>}
          <div className={setupOpen ? styles.channels : undefined}>
            <ConnectorSetup
              active={setupOpen}
              brands={[{ key: "default", label: workspace.sources[0]?.brandLabel || "Meine Website" }]}
              defaultBrand="default"
              disabled={Boolean(busy)}
              onDirtyChange={setNativeDirty}
              onBusyChange={updateNativeBusy}
              onResetReady={registerNativeReset}
              onChanged={refreshConnections}
              onGuard={runGuard}
            />
            {setupOpen && (
              <details className="cms-details">
                <summary>{t("Instagram mit eigenem Zugangsschlüssel (für Fachleute)")}</summary>
                <div className={styles.accounts}>
                  <div>
                    <h3>{t("Instagram-Zugänge")}</h3>
                    <Button onClick={() => openConnection(null)} disabled={locked}>
                      <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
                      {t("Zugang hinzufügen")}
                    </Button>
                  </div>
                  {workspace.connections
                    .filter(
                      value => (value.platform ?? "instagram") === "instagram" && value.connectionMode !== "native",
                    )
                    .map(value => (
                      <article key={value.id}>
                        <div>
                          <Instagram size={20} strokeWidth={1.75} aria-hidden="true" />
                          <span>
                            <strong>{value.label}</strong>
                            <small>{value.username ? "@" + value.username : t("Kontoverbindung noch prüfen")}</small>
                          </span>
                          <b data-ok={value.status === "connected" ? "" : undefined}>
                            {t(CONNECTION_WORDS[value.status])}
                          </b>
                        </div>
                        {value.expiresAt && (
                          <p>
                            {t("Gültig bis") + " "}
                            {moment(value.expiresAt)}
                          </p>
                        )}
                        {value.lastError && <p role="status">{value.lastError}</p>}
                        <footer>
                          <button
                            type="button"
                            disabled={locked || value.status === "disconnected"}
                            onClick={() => void connectionAction("check", value)}
                          >
                            <RefreshCw size={14} aria-hidden="true" />
                            {t("Konto prüfen")}
                          </button>
                          <button type="button" disabled={locked} onClick={() => openConnection(value)}>
                            {t("Zugang ersetzen")}
                          </button>
                          <button
                            type="button"
                            disabled={locked || value.status === "disconnected"}
                            onClick={() =>
                              setQuestion({
                                title: t("Verbindung trennen?"),
                                text: t("Freigegebene Beiträge für dieses Konto gehen dann nicht mehr raus."),
                                action: t("Trennen"),
                                run: () => void connectionAction("disconnect", value),
                              })
                            }
                          >
                            <Unplug size={14} aria-hidden="true" />
                            {t("Trennen")}
                          </button>
                        </footer>
                      </article>
                    ))}
                  <details>
                    <summary>{t("Technische Voraussetzungen für den Versand")}</summary>
                    {workspace.readiness.messages.map(value => (
                      <p key={value}>{value}</p>
                    ))}
                    <p>
                      {t(
                        "JPEG-Bilder und H.264-MP4 bis 4 MB. Freigaben gelten für genau einen Inhalt, eine Datei, ein Konto und einen Zeitpunkt. Die Warteschlange arbeitet auch bei geschlossenem Browser.",
                      )}
                    </p>
                  </details>
                </div>
              </details>
            )}
          </div>
          {!setupOpen && (
            <PlannerBoard
              entries={workspace.entries}
              brand={brand}
              brands={brands.map(([key, label]) => ({ key, label }))}
              onBrandChange={setBrand}
              onPlatformChange={setChannel}
              onOpen={openExisting}
              onCreate={day => openComposer(day ? new Date(day + "T12:00:00") : undefined)}
              onMove={movePost}
              onComplete={item => void completePost(item)}
              marked={marked}
              disabled={Boolean(busy) && busy !== "move"}
            />
          )}
        </StartPage>
      </div>
      <UndoHint entry={undo.entry} onClose={undo.close} />

      {composerOpen && (
        <Modal
          title={
            composerDay
              ? t("Beitrag für {day}", {
                  day: new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" }).format(
                    composerDay,
                  ),
                })
              : t("Was möchten Sie planen?")
          }
          wide
          dirty={composerDirty}
          onClose={closeComposer}
          footer={
            <>
              <Button disabled={locked} onClick={closeComposer}>
                {t("Abbrechen")}
              </Button>
              <Button
                variant="primary"
                busy={busy === "new-reference"}
                disabled={
                  locked ||
                  (sourceMode === "studio" && !composerSource) ||
                  (sourceMode !== "studio" && !composerTitle.trim()) ||
                  (sourceMode !== "studio" && sourceMode !== "note" && !composerUrl.trim())
                }
                onClick={() => void createComposed()}
              >
                {t("Weiter")}
              </Button>
            </>
          }
        >
          <div className={styles.pick}>
            {error && <Notice tone="error">{t(error)}</Notice>}
            <Segments
              label={t("Womit beginnen Sie?")}
              value={sourceMode === "post" || sourceMode === "reel" ? "link" : sourceMode}
              disabled={locked}
              options={[
                ...(workspace.sources.length ? [{ value: "studio" as const, label: t("Design") }] : []),
                { value: "file" as const, label: t("Datei hochladen"), short: t("Datei") },
                { value: "note" as const, label: t("Text oder Idee"), short: t("Idee") },
                { value: "link" as const, label: t("Link") },
              ]}
              onChange={next => {
                if (next === "file") composerUpload();
                else setSourceMode(next === "link" ? "post" : next);
              }}
            />
            {sourceMode === "studio" ? (
              <DesignChoice
                sources={workspace.sources}
                value={composerSource}
                disabled={locked}
                onChange={setComposerSource}
              />
            ) : (
              <>
                {sourceMode !== "note" && (
                  <Field label={t("Was liegt hinter dem Link?")}>
                    <Select
                      value={sourceMode}
                      disabled={locked}
                      onChange={event => setSourceMode(event.target.value as typeof sourceMode)}
                    >
                      <option value="post">{t("Ein Bild oder fertiger Beitrag")}</option>
                      <option value="reel">{t("Ein Video")}</option>
                    </Select>
                  </Field>
                )}
                <Field label={t("Titel im Planer")}>
                  <Input
                    value={composerTitle}
                    maxLength={140}
                    disabled={locked}
                    data-autofocus=""
                    onChange={event => setComposerTitle(event.target.value)}
                    placeholder={
                      sourceMode === "note"
                        ? t("Zum Beispiel: Einblick ins nächste Projekt")
                        : t("Zum Beispiel: Neues Video zur Produktidee")
                    }
                  />
                </Field>
                {sourceMode !== "note" && (
                  <Field
                    label={t("Adresse der Datei")}
                    hint={t("Der Planer merkt sich nur den Link. Die Datei bleibt, wo sie ist.")}
                  >
                    <Input
                      type="url"
                      value={composerUrl}
                      maxLength={2000}
                      disabled={locked}
                      onChange={event => setComposerUrl(event.target.value)}
                      placeholder="https://…"
                    />
                  </Field>
                )}
                <Field label={t("Text oder erste Notizen")}>
                  <Textarea
                    rows={5}
                    value={composerCaption}
                    maxLength={2200}
                    disabled={locked}
                    onChange={event => setComposerCaption(event.target.value)}
                  />
                </Field>
              </>
            )}
            <Field label={t("Kanal")}>
              <Select
                value={composerChannel}
                disabled={locked}
                onChange={event => setComposerChannel(event.target.value as PublicationPlatform)}
              >
                {PLATFORM_IDS.map(id => (
                  <option key={id} value={id}>
                    {platformGuide(id).label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </Modal>
      )}

      {draft && (
        <Workroom
          label={t("Beitrag planen: {name}", { name: draft.source.title })}
          data-planner-editor=""
          back={{ label: t("Zurück zum Kalender"), onClick: closeEditor, disabled: locked && busy !== "load" }}
          name={draft.source.title}
          state={state}
          stateText={
            state === "conflict"
              ? t("In anderem Fenster geändert")
              : state === "saving"
                ? t("Wird gespeichert …")
                : state === "dirty"
                  ? t("Nicht gespeichert")
                  : t(stateWords(entry!))
          }
          end={
            <>
              <Menu label={t("Mehr")} className={groundButtonClass} align="end">
                {studioSource && (
                  <MenuItem
                    icon={SquarePen}
                    disabled={locked}
                    onSelect={() => runGuard(() => onOpenSource(studioSource.projectId))}
                  >
                    {t("Im Studio bearbeiten")}
                  </MenuItem>
                )}
                <MenuItem icon={Copy} disabled={locked} onSelect={() => void copyCaption()}>
                  {t("Text kopieren")}
                </MenuItem>
                {entry && !uploaded && (
                  <MenuItem
                    icon={Copy}
                    disabled={dirty || locked}
                    onSelect={() => {
                      setCopyChannel(selectedPlatform);
                      setCopyTarget("");
                      setCopyOpen(true);
                    }}
                  >
                    {t("Für einen weiteren Kanal kopieren …")}
                  </MenuItem>
                )}
                {entry && (
                  <>
                    <MenuLine />
                    {studioSource && (
                      <MenuItem icon={Download} disabled={dirty || locked} onSelect={() => void downloadDesign()}>
                        {t("Design herunterladen")}
                      </MenuItem>
                    )}
                    {shownMedia && (
                      <MenuItem icon={Download} disabled={locked} onSelect={() => void downloadMedia()}>
                        {t("Datei herunterladen")}
                      </MenuItem>
                    )}
                    <MenuItem icon={Download} disabled={dirty || locked} onSelect={() => exportPlans("text", [entry])}>
                      {t("Planung herunterladen")}
                    </MenuItem>
                  </>
                )}
              </Menu>
              {writable && (
                <RoomAction
                  icon={Save}
                  data-action="save-plan"
                  data-wide={phone ? "" : undefined}
                  busy={busy === "save"}
                  disabled={!canSave}
                  onClick={() => void save()}
                >
                  {entry ? t("Speichern") : draft.scheduledAt ? t("Einplanen") : t("Als Idee merken")}
                </RoomAction>
              )}
            </>
          }
        >
          <div className={styles.plan}>
            <div className={styles.show}>
              {shownMedia ? (
                shownMedia.kind === "image" ? (
                  <img
                    src={"/api/admin/social/planner/media/" + shownMedia.id}
                    alt={
                      (draft.carousel ? draft.carouselAltTexts?.[previewIndex] : "") ||
                      draft.altText ||
                      t("Vorbereiteter Beitrag")
                    }
                  />
                ) : (
                  <video
                    src={"/api/admin/social/planner/media/" + shownMedia.id}
                    controls
                    playsInline
                    preload="metadata"
                  />
                )
              ) : reference ? (
                <div className={styles.idea}>
                  <strong>{reference.title}</strong>
                  <p>{draft.caption || t("Hier ist Platz für Ihren Beitrag.")}</p>
                  {reference.url && (
                    <a href={reference.url} target="_blank" rel="noopener noreferrer">
                      {t("Original öffnen") + " "}
                      <ExternalLink size={15} aria-hidden="true" />
                    </a>
                  )}
                </div>
              ) : project ? (
                <span
                  className={styles.sheetOf}
                  style={{
                    width: `min(100%, calc(66vh * ${formatOf(project).width / formatOf(project).height}), 560px)`,
                  }}
                >
                  <CanvasPreview
                    project={project}
                    index={Math.min(draft.carousel ? previewIndex : draft.slideIndex, project.slides.length - 1)}
                    label={t("So sieht der Beitrag aus")}
                    width={560}
                  />
                </span>
              ) : (
                <p role="status">
                  <LoaderCircle size={20} className="cms-spin" aria-hidden="true" /> {t("Design wird geladen …")}
                </p>
              )}
              {draft.carousel && (
                <nav className={styles.numbers} aria-label={t("Seiten des Karussells")}>
                  {Array.from({ length: draft.source.slides }, (_, index) => (
                    <button
                      key={index}
                      type="button"
                      aria-label={t("Seite {number} zeigen", { number: index + 1 })}
                      aria-pressed={previewIndex === index}
                      onClick={() => setPreviewIndex(index)}
                    >
                      {index + 1}
                    </button>
                  ))}
                </nav>
              )}
              {studioSource && (
                <p>
                  {studioSource.projectRevision
                    ? t(
                        "So wie das Design beim Planen war. Spätere Änderungen im Studio kommen nicht von selbst hierher.",
                      )
                    : t("Aus einer Vorlage geplant.")}
                </p>
              )}
              {shownMedia && !manual && (
                <p>
                  {t("Geprüfte Datei: {type}, {size}", {
                    type: shownMedia.mimeType === "image/jpeg" ? "JPEG" : "MP4",
                    size: `${shownMedia.width} × ${shownMedia.height}, ${size(shownMedia.bytes)}`,
                  })}
                </p>
              )}
            </div>
            <div className={styles.side}>
              {(error || (notice && !dirty) || conflict) && (
                <div className={styles.part}>
                  {error && <Notice tone="error">{t(error)}</Notice>}
                  {notice && !error && !dirty && <Notice tone="success">{t(notice)}</Notice>}
                  {conflict && (
                    <Button onClick={() => void loadExisting(draft.id)} disabled={locked}>
                      <RefreshCw size={16} strokeWidth={1.75} aria-hidden="true" />
                      {t("Aktuellen Stand laden")}
                    </Button>
                  )}
                </div>
              )}

              <section className={styles.part}>
                <h2>{t("Wann")}</h2>
                <div className={styles.two}>
                  <Field label={t("Tag")}>
                    <Input
                      type="date"
                      value={wallDay}
                      disabled={!writable || locked}
                      onChange={event => changeTime(withDay(when, event.target.value))}
                    />
                  </Field>
                  <Field label={t("Uhrzeit")}>
                    <Input
                      type="time"
                      value={when.hour}
                      disabled={!writable || locked || !wallDay}
                      onChange={event => changeTime(withHour(when, event.target.value))}
                    />
                  </Field>
                </div>
                {wall && choices.length === 0 && (
                  <Notice tone="error">
                    {t("Diese Uhrzeit gibt es an dem Tag wegen der Zeitumstellung nicht. Bitte eine andere wählen.")}
                  </Notice>
                )}
                {choices.length > 1 && (
                  <Field label={t("Diese Uhrzeit kommt zweimal vor. Welcher Zeitpunkt ist gemeint?")}>
                    <Select
                      value={draft.scheduledAt || ""}
                      onChange={event => patch({ scheduledAt: event.target.value || null })}
                      disabled={!writable || locked}
                    >
                      <option value="">{t("Bitte wählen")}</option>
                      {choices.map((value, index) => (
                        <option key={value.instant} value={value.instant}>
                          {index === 0 ? t("Vor der Umstellung") : t("Nach der Umstellung")} (UTC{value.offset})
                        </option>
                      ))}
                    </Select>
                  </Field>
                )}
                {draft.scheduledAt ? (
                  <p>
                    {t("{day}, Ortszeit {place}.", {
                      day: spokenDate(draft.scheduledAt, draft.timeZone, language, true),
                      place: placeOf(draft.timeZone),
                    })}
                  </p>
                ) : (
                  !wall && <p>{t("Ohne Termin bleibt der Beitrag als Idee unter dem Kalender liegen.")}</p>
                )}
                {wall && writable && (
                  <div className={styles.buttons}>
                    <Button variant="quiet" disabled={locked} onClick={() => changeTime(postTime(""))}>
                      <CalendarX2 size={16} strokeWidth={1.75} aria-hidden="true" />
                      {t("Termin entfernen")}
                    </Button>
                  </div>
                )}
                <details className="cms-details">
                  <summary>{t("Andere Zeitzone")}</summary>
                  <Field label={t("Zeitzone")}>
                    <Select
                      value={draft.timeZone}
                      disabled={!writable || locked}
                      onChange={event => changeTime(when, event.target.value)}
                    >
                      {[...new Set([draft.timeZone, ...zones])].map(value => (
                        <option key={value} value={value}>
                          {placeOf(value)}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </details>
              </section>

              <section className={styles.part}>
                <h2>{t("Wo")}</h2>
                <Field label={t("Kanal")}>
                  <Select
                    value={selectedPlatform}
                    disabled={!writable || locked}
                    onChange={event =>
                      patch({
                        platform: event.target.value as PublicationPlatform,
                        delivery: "manual",
                        accountId: null,
                        connectionMode: undefined,
                        providerOptions: undefined,
                        carousel: undefined,
                        carouselAltTexts: undefined,
                      })
                    }
                  >
                    {PLATFORM_IDS.map(id => (
                      <option key={id} value={id}>
                        {platformGuide(id).label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t("Wer veröffentlicht?")}>
                  <Select
                    value={effectiveDelivery(draft)}
                    disabled={!writable || locked}
                    onChange={event =>
                      patch({
                        delivery: event.target.value as "manual" | "automatic" | "handoff",
                        accountId: null,
                        connectionMode: draft.carousel && event.target.value === "automatic" ? "native" : undefined,
                      })
                    }
                  >
                    <option value="manual">{t("Ich selbst")}</option>
                    {executable && (
                      <option value={selectedSpec?.delivery ?? "automatic"}>
                        {selectedSpec?.delivery === "handoff"
                          ? t("Der Planer legt das Video in meine TikTok-Inbox")
                          : t("Der Planer, nach meiner Freigabe")}
                      </option>
                    )}
                  </Select>
                </Field>
                {manual ? (
                  <Field
                    label={t("Konto, als Notiz für Sie")}
                    hint={t("Zum Beispiel @ihrname oder Ihre Unternehmensseite.")}
                  >
                    <Input
                      value={draft.targetLabel ?? ""}
                      maxLength={100}
                      disabled={!writable || locked}
                      onChange={event => patch({ targetLabel: event.target.value })}
                    />
                  </Field>
                ) : (
                  <>
                    <Field label={t("Verbundenes Konto bei {channel}", { channel: selectedGuide.label })}>
                      <Select
                        value={draft.accountId || ""}
                        disabled={!writable || locked}
                        onChange={event =>
                          patch({
                            accountId: event.target.value || null,
                            connectionMode: connections.find(value => value.id === event.target.value)?.connectionMode,
                          })
                        }
                      >
                        <option value="">{t("Später auswählen")}</option>
                        {connections.map(value => (
                          <option
                            key={value.id}
                            value={value.id}
                            disabled={
                              value.status !== "connected" ||
                              Boolean(draft.carousel && value.connectionMode !== "native")
                            }
                          >
                            {value.label}
                            {value.status === "connected" ? "" : ` (${t("noch nicht bereit")})`}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    {!connections.length && (
                      <p>
                        {t(
                          "Für diesen Kanal ist noch kein Konto verbunden. Speichern können Sie den Beitrag trotzdem.",
                        )}
                      </p>
                    )}
                  </>
                )}
                <details className="cms-details">
                  <summary>{t("Was bei {channel} zu beachten ist", { channel: selectedGuide.label })}</summary>
                  <p>
                    {manual
                      ? t(selectedGuide.manualHint)
                      : handoff
                        ? t(
                            "Nach Ihrer Freigabe wird das Video zum Termin an die TikTok-Inbox übergeben. Sie veröffentlichen abschließend in TikTok.",
                          )
                        : t(
                            "Erst eine ausdrückliche Freigabe mit geprüftem Konto, Inhalt und Termin startet den Versand.",
                          )}
                  </p>
                  <p>{selectedSpec?.hint ?? selectedGuide.apiSummary}</p>
                  <p>
                    {selectedSpec
                      ? t("Unter „Kanäle verbinden“ eigene App, Konto und Ziel einrichten.")
                      : selectedGuide.connectionHint}
                  </p>
                  {selectedGuide.documentation.map(link => (
                    <p key={link.url}>
                      <a href={link.url} target="_blank" rel="noopener noreferrer">
                        {link.label} <ExternalLink size={13} aria-hidden="true" />
                      </a>
                    </p>
                  ))}
                </details>
              </section>

              <section className={styles.part}>
                <h2>{t("Text")}</h2>
                <Field
                  label={t("Text zum Beitrag")}
                  hint={t("{count} von 2.200 Zeichen", { count: draft.caption.length.toLocaleString(locale) })}
                >
                  <Textarea
                    rows={7}
                    maxLength={2200}
                    disabled={!writable || locked}
                    value={draft.caption}
                    onChange={event => patch({ caption: event.target.value })}
                  />
                </Field>
                {draft.kind === "image" && draft.carousel && draft.carouselAltTexts ? (
                  <details className="cms-details">
                    <summary>{t("Bildbeschreibungen für {count} Seiten", { count: draft.source.slides })}</summary>
                    <p>
                      {t("Beschreiben Sie, was jede Seite zeigt. Das hilft Menschen, die sich Bilder vorlesen lassen.")}
                    </p>
                    {draft.carouselAltTexts.map((text, index) => (
                      <Field key={index} label={t("Seite {number}", { number: index + 1 })}>
                        <Textarea
                          rows={2}
                          maxLength={1000}
                          value={text}
                          disabled={!writable || locked}
                          onChange={event =>
                            patch({
                              carouselAltTexts: draft.carouselAltTexts!.map((value, i) =>
                                i === index ? event.target.value : value,
                              ),
                            })
                          }
                        />
                      </Field>
                    ))}
                  </details>
                ) : (
                  draft.kind === "image" && (
                    <details className="cms-details">
                      <summary>{t("Bildbeschreibung")}</summary>
                      <Field
                        label={t("Was ist zu sehen?")}
                        hint={t("Hilft Menschen, die sich Bilder vorlesen lassen.")}
                      >
                        <Textarea
                          rows={3}
                          maxLength={1000}
                          value={draft.altText}
                          disabled={!writable || locked}
                          onChange={event => patch({ altText: event.target.value })}
                        />
                      </Field>
                    </details>
                  )
                )}
                {!manual && selectedSpec && (
                  <>
                    {["youtube", "pinterest"].includes(selectedPlatform) && (
                      <Field
                        label={selectedPlatform === "youtube" ? t("Titel des Videos (nötig)") : t("Titel des Pins")}
                      >
                        <Input
                          value={draft.providerOptions?.title ?? ""}
                          maxLength={100}
                          disabled={!writable || locked}
                          onChange={event => patchOptions({ title: event.target.value || undefined })}
                        />
                      </Field>
                    )}
                    {selectedPlatform === "youtube" && (
                      <>
                        <Field
                          label={t("Ist dieses Video speziell für Kinder bestimmt?")}
                          hint={t("YouTube verlangt eine ausdrückliche Antwort.")}
                        >
                          <Select
                            value={
                              draft.providerOptions?.madeForKids === undefined
                                ? ""
                                : String(draft.providerOptions.madeForKids)
                            }
                            disabled={!writable || locked}
                            onChange={event =>
                              patchOptions({
                                madeForKids: event.target.value === "" ? undefined : event.target.value === "true",
                              })
                            }
                          >
                            <option value="">{t("Bitte wählen")}</option>
                            <option value="false">{t("Nein, nicht speziell für Kinder")}</option>
                            <option value="true">{t("Ja, speziell für Kinder")}</option>
                          </Select>
                        </Field>
                        <Field label={t("Nummer der YouTube-Kategorie (freiwillig)")}>
                          <Input
                            value={draft.providerOptions?.categoryId ?? ""}
                            inputMode="numeric"
                            pattern="[0-9]{1,3}"
                            maxLength={3}
                            disabled={!writable || locked}
                            onChange={event => patchOptions({ categoryId: event.target.value || undefined })}
                          />
                        </Field>
                      </>
                    )}
                    {connectorLinkSupported(selectedPlatform, draft.kind) && (
                      <Field label={t("Link zum Beitrag (freiwillig)")}>
                        <Input
                          type="url"
                          value={draft.providerOptions?.link ?? ""}
                          maxLength={2048}
                          placeholder="https://…"
                          disabled={!writable || locked}
                          onChange={event => patchOptions({ link: event.target.value || undefined })}
                        />
                      </Field>
                    )}
                    {handoff && <p>{t("Text, Musik und Sichtbarkeit bestätigen Sie später in TikTok.")}</p>}
                  </>
                )}
              </section>

              {(studioSource || uploaded) && (
                <section className={styles.part}>
                  <h2>{draft.kind === "reel" ? t("Video") : t("Bild")}</h2>
                  {uploaded && (
                    <>
                      <p>
                        {t("{name}, geprüft und privat gespeichert.", {
                          name: isUploadedSource(draft.source) ? draft.source.filename : "",
                        })}
                      </p>
                      <div className={styles.buttons}>
                        <Button disabled={!writable || dirty || locked} onClick={() => openUpload(true)}>
                          <Upload size={16} strokeWidth={1.75} aria-hidden="true" />
                          {t("Datei ersetzen")}
                        </Button>
                      </div>
                      {dirty && <p>{t("Vor dem Ersetzen bitte Änderungen speichern.")}</p>}
                    </>
                  )}
                  {studioSource && (
                    <>
                      {draft.kind === "image" &&
                        selectedPlatform === "instagram" &&
                        draft.source.slides >= 2 &&
                        draft.source.slides <= MAX_CAROUSEL_ITEMS && (
                          <Segments
                            label={t("Was erscheint")}
                            value={draft.carousel ? "carousel" : "single"}
                            disabled={!writable || locked}
                            options={[
                              { value: "single", label: t("Eine Seite") },
                              { value: "carousel", label: t("Alle {count} Seiten", { count: draft.source.slides }) },
                            ]}
                            onChange={value => changeCarousel(value === "carousel")}
                          />
                        )}
                      {draft.kind === "image" && !draft.carousel && draft.source.slides > 1 && (
                        <Field label={t("Welche Seite?")}>
                          <Select
                            value={draft.slideIndex}
                            disabled={!writable || locked}
                            onChange={event => patch({ slideIndex: Number(event.target.value) })}
                          >
                            {Array.from({ length: draft.source.slides }, (_, index) => (
                              <option key={index} value={index}>
                                {t("Seite {number}", { number: index + 1 })}
                              </option>
                            ))}
                          </Select>
                        </Field>
                      )}
                      {studioSource.kind === "reel" && (
                        <Field label={t("Was erscheint")}>
                          <Select
                            value={draft.kind}
                            disabled={!writable || locked}
                            onChange={event =>
                              patch({
                                kind: event.target.value as "image" | "reel",
                                slideIndex: 0,
                                carousel: undefined,
                                carouselAltTexts: undefined,
                              })
                            }
                          >
                            <option value="reel">{t("Das ganze Video")}</option>
                            <option value="image">{t("Ein Standbild")}</option>
                          </Select>
                        </Field>
                      )}
                      {writable &&
                        workspace.sources.some(
                          value =>
                            value.projectId === studioSource.projectId &&
                            value.snapshotHash !== draft.source.snapshotHash,
                        ) && (
                          <div className={styles.buttons}>
                            <Button disabled={locked} onClick={() => void changeSource(studioSource.projectId)}>
                              <RefreshCw size={16} strokeWidth={1.75} aria-hidden="true" />
                              {t("Neueste Fassung aus dem Studio übernehmen")}
                            </Button>
                          </div>
                        )}
                      <details className="cms-details">
                        <summary>{t("Anderes Design verwenden")}</summary>
                        <DesignChoice
                          sources={workspace.sources}
                          value={studioSource.projectId}
                          disabled={!writable || locked}
                          onChange={id => void changeSource(id)}
                        />
                      </details>
                      {!manual && (
                        <>
                          <p>
                            {draft.kind === "image"
                              ? t("Zum Senden braucht der Planer die fertige Bilddatei, bis 4 MB.")
                              : t("Zum Senden braucht der Planer die fertige MP4-Datei, bis 4 MB.")}
                          </p>
                          <div className={styles.buttons}>
                            <Button
                              onClick={() => void prepare()}
                              disabled={!entry || dirty || !writable || locked || !project}
                            >
                              {entry?.media ? t("Datei neu erzeugen") : t("Datei erzeugen")}
                            </Button>
                            <label
                              className="cms-button"
                              aria-disabled={!entry || dirty || !writable || locked || undefined}
                            >
                              {t("Eigene Datei wählen")}
                              <input
                                type="file"
                                className={styles.srOnly}
                                accept={draft.kind === "image" ? "image/jpeg,image/png,image/webp" : "video/mp4"}
                                disabled={!entry || dirty || !writable || locked}
                                onChange={event => {
                                  void uploadFile(event.target.files?.[0]);
                                  event.target.value = "";
                                }}
                              />
                            </label>
                          </div>
                          {(!entry || dirty) && <p>{t("Bitte zuerst speichern.")}</p>}
                          {draft.carousel && (
                            <p>
                              {t("{done} von {count} Seiten sind fertig.", {
                                done: entry?.mediaItems?.length ?? 0,
                                count: draft.source.slides,
                              })}
                            </p>
                          )}
                        </>
                      )}
                    </>
                  )}
                </section>
              )}
              {(busy === "prepare" || busy === "design-download") && (
                <div className={styles.run} role="status">
                  <LoaderCircle size={18} className="cms-spin" aria-hidden="true" />
                  <span>{exportProgressText(progress, t) || t("Einen Moment …")}</span>
                  {abort.current && <Button onClick={() => abort.current?.abort()}>{t("Abbrechen")}</Button>}
                </div>
              )}

              {entry && (
                <section className={styles.part}>
                  <h2>{t("Veröffentlichen")}</h2>
                  {manual ? (
                    entry.status === "manual_completed" ? (
                      <>
                        <p>
                          {t("Von Ihnen abgehakt am {date}.", {
                            date: entry.manualCompletion?.at ? moment(entry.manualCompletion.at) : "",
                          })}
                        </p>
                        <div className={styles.buttons}>
                          <Button disabled={dirty || locked} onClick={() => void act("reopen")}>
                            <RefreshCw size={16} strokeWidth={1.75} aria-hidden="true" />
                            {t("Wieder öffnen")}
                          </Button>
                        </div>
                      </>
                    ) : (
                      <>
                        <p>
                          {t(
                            "Kopieren Sie Text und Bild zu {channel} und posten Sie dort. Der Planer sendet nichts von selbst.",
                            { channel: selectedGuide.label },
                          )}
                        </p>
                        <div className={styles.buttons}>
                          <Button disabled={locked} onClick={() => void copyCaption()}>
                            <Copy size={16} strokeWidth={1.75} aria-hidden="true" />
                            {t("Text kopieren")}
                          </Button>
                          {studioSource && (
                            <Button
                              disabled={dirty || locked}
                              busy={busy === "design-download"}
                              onClick={() => void downloadDesign()}
                            >
                              <Download size={16} strokeWidth={1.75} aria-hidden="true" />
                              {draft.kind === "reel" ? t("Video herunterladen") : t("Bild herunterladen")}
                            </Button>
                          )}
                          <Button disabled={dirty || locked} onClick={() => void act("complete")}>
                            <Check size={16} strokeWidth={1.75} aria-hidden="true" />
                            {t("Ich habe ihn veröffentlicht")}
                          </Button>
                        </div>
                        {dirty && <p>{t("Bitte zuerst speichern.")}</p>}
                      </>
                    )
                  ) : entry.status === "awaiting_platform" ? (
                    <>
                      <p>
                        {t(
                          "Das Video liegt in Ihrer TikTok-Inbox. Öffnen Sie TikTok, prüfen Sie Text, Musik und Sichtbarkeit und veröffentlichen Sie es dort.",
                        )}
                      </p>
                      {entry.manualCompletion ? (
                        <p>
                          {t("Von Ihnen am {date} als veröffentlicht bestätigt.", {
                            date: moment(entry.manualCompletion.at),
                          })}
                        </p>
                      ) : (
                        <div className={styles.buttons}>
                          <Button disabled={locked || dirty} onClick={() => void act("complete")}>
                            <Check size={16} strokeWidth={1.75} aria-hidden="true" />
                            {t("In TikTok veröffentlicht")}
                          </Button>
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      {entry.process.lastError && (
                        <Notice tone={entry.status === "failed" ? "error" : "info"}>{entry.process.lastError}</Notice>
                      )}
                      {entry.status === "published" ? (
                        <p>
                          {t("{channel} hat die Veröffentlichung am {date} bestätigt.", {
                            channel: selectedGuide.label,
                            date: entry.process.confirmedAt ? moment(entry.process.confirmedAt) : "",
                          })}
                        </p>
                      ) : (
                        <>
                          <p>
                            {handoff
                              ? t(
                                  "Mit Ihrer Freigabe legt der Planer das Video zum Termin in Ihre TikTok-Inbox. Veröffentlichen müssen Sie es dort selbst.",
                                )
                              : t(
                                  "Mit Ihrer Freigabe geht der Beitrag zum Termin von selbst raus. Jede Änderung danach hebt die Freigabe wieder auf.",
                                )}
                          </p>
                          <div className={styles.buttons}>
                            {entry.status === "needs_review" && !entry.process.publishStartedAt && (
                              <Button disabled={dirty || locked || !writable} onClick={() => void save()}>
                                <RefreshCw size={16} strokeWidth={1.75} aria-hidden="true" />
                                {t("Neu prüfen")}
                              </Button>
                            )}
                            <Button
                              variant="live"
                              disabled={!canApprove}
                              onClick={() => {
                                setApproveOpen(true);
                                setApprovalChecked(false);
                              }}
                            >
                              <Send size={16} strokeWidth={1.75} aria-hidden="true" />
                              {t("Freigeben …")}
                            </Button>
                            {entry.status === "scheduling" && entry.approval && (
                              <Button disabled={dirty || locked} onClick={() => void act("reconcile")}>
                                <RefreshCw size={16} strokeWidth={1.75} aria-hidden="true" />
                                {t("Noch einmal vormerken")}
                              </Button>
                            )}
                            {entry.status === "needs_review" && entry.process.publishStartedAt && (
                              <Button disabled={dirty || locked} onClick={() => void act("reconcile")}>
                                <RefreshCw size={16} strokeWidth={1.75} aria-hidden="true" />
                                {t("Bei {channel} nachsehen", { channel: selectedGuide.label })}
                              </Button>
                            )}
                            {!["draft", "cancelled", "published", "manual_planned", "manual_completed"].includes(
                              entry.status,
                            ) && (
                              <Button
                                disabled={dirty || locked || Boolean(entry.process.publishStartedAt)}
                                onClick={() =>
                                  setQuestion({
                                    title: t("Versand stoppen?"),
                                    text: t(
                                      "Der Beitrag geht dann nicht mehr von selbst raus. Was schon beim Anbieter liegt, holt der Planer nicht zurück.",
                                    ),
                                    action: t("Versand stoppen"),
                                    run: () => void act("cancel"),
                                  })
                                }
                              >
                                {t("Versand stoppen")}
                              </Button>
                            )}
                          </div>
                          {!canApprove && <p>{t(whyNot)}</p>}
                        </>
                      )}
                    </>
                  )}
                </section>
              )}
            </div>
          </div>
        </Workroom>
      )}

      {copyOpen && entry && (
        <Modal
          title={t("Für einen weiteren Kanal kopieren")}
          description={t("Die Kopie bekommt keinen Termin und keine Freigabe. Dieser Beitrag bleibt, wie er ist.")}
          onClose={() => setCopyOpen(false)}
          footer={
            <>
              <Button disabled={locked} onClick={() => setCopyOpen(false)}>
                {t("Abbrechen")}
              </Button>
              <Button
                variant="primary"
                disabled={dirty || locked}
                busy={busy === "copy"}
                onClick={() => void copyPlan()}
              >
                {t("Kopie anlegen")}
              </Button>
            </>
          }
        >
          {error && <Notice tone="error">{t(error)}</Notice>}
          <Field label={t("Kanal")}>
            <Select
              value={copyChannel}
              onChange={event => setCopyChannel(event.target.value as PublicationPlatform)}
              disabled={locked}
            >
              {PLATFORM_IDS.map(id => (
                <option key={id} value={id}>
                  {platformGuide(id).label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("Konto, als Notiz für Sie")}>
            <Input
              value={copyTarget}
              maxLength={100}
              disabled={locked}
              onChange={event => setCopyTarget(event.target.value)}
            />
          </Field>
        </Modal>
      )}
      {uploadTarget && (
        <FinishedPostUpload
          target={uploadTarget}
          onDirtyChange={setUploadDirty}
          onClose={() => {
            setUploadTarget(null);
            setUploadDirty(false);
          }}
          onStored={next => {
            store(next);
            setProject(null);
            setUploadTarget(null);
            setUploadDirty(false);
            setError("");
            setNotice("Die Datei ist geprüft und gespeichert. Jetzt fehlen noch Termin, Kanal und Text.");
          }}
        />
      )}
      {helpOpen && (
        <Modal title={t("So funktioniert der Planer")} onClose={() => setHelpOpen(false)}>
          <div className={styles.help}>
            <ol>
              <li>
                <strong>{t("Inhalt wählen")}</strong>
                <p>{t("Ein Design aus dem Studio, eine fertige Datei oder eine neue Textidee.")}</p>
              </li>
              <li>
                <strong>{t("Tag, Kanal und Text ergänzen")}</strong>
                <p>{t("Im Kalender ziehen Sie den Beitrag jederzeit auf einen anderen Tag.")}</p>
              </li>
              <li>
                <strong>{t("Veröffentlichen")}</strong>
                <p>
                  {t(
                    "Ohne verbundenen Kanal posten Sie selbst und haken den Beitrag ab. Mit verbundenem Kanal geben Sie ihn frei, dann geht er zum Termin raus.",
                  )}
                </p>
              </li>
            </ol>
            <div className={styles.buttons}>
              <Button
                onClick={() => {
                  setHelpOpen(false);
                  openChannels();
                }}
              >
                {t("Kanäle ansehen")}
                <ArrowUpRight size={16} strokeWidth={1.75} aria-hidden="true" />
              </Button>
            </div>
          </div>
        </Modal>
      )}
      {question && (
        <Modal
          title={question.title}
          description={question.text}
          onClose={() => setQuestion(null)}
          footer={
            <>
              <Button onClick={() => setQuestion(null)}>{t("Abbrechen")}</Button>
              <Button
                variant="primary"
                onClick={() => {
                  setQuestion(null);
                  question.run();
                }}
              >
                {question.action}
              </Button>
            </>
          }
        >
          {null}
        </Modal>
      )}
      {pendingLeave && (
        <Modal
          title={t("Änderungen behalten?")}
          description={
            pendingLeave.secondary
              ? t("Hier sind noch Eingaben offen.")
              : t("Ihre letzten Änderungen sind noch nicht gespeichert.")
          }
          onClose={() => {
            if (!locked) setPendingLeave(null);
          }}
          footer={
            <>
              <Button
                disabled={locked}
                onClick={() => {
                  const action = pendingLeave.action;
                  setPendingLeave(null);
                  discardSecondary();
                  action();
                }}
              >
                {t("Verwerfen")}
              </Button>
              {!pendingLeave.secondary && (
                <Button
                  variant="primary"
                  busy={busy === "save"}
                  disabled={locked || timeInvalid}
                  onClick={() =>
                    void (async () => {
                      if ((await save()) && JSON.stringify(draftRef.current) === savedRef.current) {
                        const action = pendingLeave.action;
                        setPendingLeave(null);
                        discardSecondary();
                        action();
                      }
                    })()
                  }
                >
                  {t("Speichern und weiter")}
                </Button>
              )}
              <Button variant="quiet" disabled={locked} onClick={() => setPendingLeave(null)}>
                {t("Hier bleiben")}
              </Button>
            </>
          }
        >
          {pendingLeave.secondary && (
            <p>{t("Zugänge, Dateien und angefangene Ideen speichert der Planer nicht von selbst.")}</p>
          )}
          {error && <Notice tone="error">{t(error)}</Notice>}
        </Modal>
      )}
      {approveOpen && entry && draft && (
        <Modal
          title={
            handoff
              ? t("Video an die TikTok-Inbox übergeben?")
              : t("Beitrag für {channel} freigeben?", { channel: selectedGuide.label })
          }
          description={t("Die Freigabe gilt nur für diesen Inhalt, das gewählte Ziel und diesen Zeitpunkt.")}
          onClose={() => {
            if (!locked) setApproveOpen(false);
          }}
          footer={
            <>
              <Button onClick={() => setApproveOpen(false)} disabled={locked}>
                {t("Zurück")}
              </Button>
              <Button
                variant="live"
                disabled={!approvalChecked || !canApprove}
                busy={busy === "approve"}
                onClick={() => void act("approve")}
              >
                <Send size={16} strokeWidth={1.75} aria-hidden="true" />
                {t("Freigeben")}
              </Button>
            </>
          }
        >
          <div className={styles.approval}>
            <dl>
              <div>
                <dt>{t("Beitrag")}</dt>
                <dd>{draft.providerOptions?.title || draft.source.title}</dd>
              </div>
              <div>
                <dt>{t("Zielkonto")}</dt>
                <dd>
                  {selectedConnection?.label}
                  {selectedConnection?.username ? ` (@${selectedConnection.username})` : ""}
                </dd>
              </div>
              <div>
                <dt>{t("Zeitpunkt")}</dt>
                <dd>{draft.scheduledAt ? spokenDate(draft.scheduledAt, draft.timeZone, language, true) : ""}</dd>
              </div>
              <div>
                <dt>{t("Inhalt")}</dt>
                <dd>
                  {draft.carousel
                    ? t("Karussell mit allen {0} Seiten in dieser Reihenfolge", {
                        0: draft.source.slides,
                      })
                    : draft.kind === "text"
                      ? t("Textbeitrag")
                      : entry.media?.mimeType === "image/jpeg"
                        ? t("Ein geprüftes Bild")
                        : t("Ein geprüftes Video")}
                </dd>
              </div>
              {["facebook", "youtube"].includes(selectedPlatform) && (
                <div>
                  <dt>{t("Sichtbarkeit")}</dt>
                  <dd>
                    {selectedPlatform === "facebook"
                      ? t("Öffentlich auf der gewählten Facebook-Seite")
                      : t("Öffentlich")}
                  </dd>
                </div>
              )}
              {selectedPlatform === "youtube" && (
                <div>
                  <dt>{t("Speziell für Kinder")}</dt>
                  <dd>{draft.providerOptions?.madeForKids ? t("Ja") : t("Nein")}</dd>
                </div>
              )}
              {draft.providerOptions?.link && (
                <div>
                  <dt>{t("Ziel-Link")}</dt>
                  <dd>{draft.providerOptions.link}</dd>
                </div>
              )}
            </dl>
            <p>{draft.caption || t("Ohne Text")}</p>
            {handoff && (
              <Notice>
                {t(
                  "Die Übergabe endet in der TikTok-Inbox. Sie prüfen und veröffentlichen den Beitrag anschließend selbst in TikTok.",
                )}
              </Notice>
            )}
            <Toggle
              checked={approvalChecked}
              onChange={setApprovalChecked}
              label={
                handoff ? t("Inhalt, TikTok-Konto und Zeitpunkt stimmen.") : t("Inhalt, Konto und Zeitpunkt stimmen.")
              }
              hint={t("Was einmal beim Anbieter liegt, holt der Planer nicht zurück.")}
            />
          </div>
        </Modal>
      )}
      {connectionEdit !== undefined && (
        <Modal
          title={t("Instagram mit eigenem Zugangsschlüssel")}
          description={t("Erweiterte Einrichtung für den Betreiber. Der Zugang bleibt verschlüsselt auf dem Server.")}
          onClose={closeConnection}
          footer={
            <>
              <Button onClick={closeConnection} disabled={locked}>
                {t("Abbrechen")}
              </Button>
              <Button
                variant="primary"
                disabled={!connectionForm.confirmed || locked}
                busy={busy === "connection-save"}
                onClick={() => void saveConnection()}
              >
                {t("Verschlüsselt speichern")}
              </Button>
            </>
          }
        >
          {error && <Notice tone="error">{t(error)}</Notice>}
          <p className={styles.note}>
            {t(
              "Verwenden Sie Ihr eigenes Business- oder Creator-Konto mit Instagram Login. Ein gespeicherter Zugang allein gibt noch keinen Beitrag frei.",
            )}
          </p>
          <Field label={t("Bezeichnung")}>
            <Input
              value={connectionForm.label}
              disabled={locked}
              onChange={event => setConnectionForm({ ...connectionForm, label: event.target.value })}
            />
          </Field>
          <Field label={t("Instagram-Konto-ID")}>
            <Input
              autoComplete="off"
              inputMode="numeric"
              value={connectionForm.accountId}
              disabled={locked}
              onChange={event => setConnectionForm({ ...connectionForm, accountId: event.target.value })}
            />
          </Field>
          <Field
            label={t("Eigener langlebiger Zugriffstoken")}
            hint={t(
              "Der Token wird nach dem Speichern nicht wieder angezeigt. Zum Ersetzen einen neuen eigenen Zugang eintragen.",
            )}
          >
            <Input
              type="password"
              autoComplete="new-password"
              value={connectionForm.accessToken}
              disabled={locked}
              onChange={event => setConnectionForm({ ...connectionForm, accessToken: event.target.value })}
            />
          </Field>
          <Field
            label={t("Ablaufdatum und Uhrzeit (UTC)")}
            hint={t(
              "Die tatsächliche UTC-Ablaufzeit aus Meta übernehmen. Der Zugang muss mindestens eine Stunde über den geplanten Beitrag hinaus gültig sein.",
            )}
          >
            <Input
              type="datetime-local"
              value={connectionForm.expiresAt}
              disabled={locked}
              autoComplete="off"
              onChange={event => setConnectionForm({ ...connectionForm, expiresAt: event.target.value })}
            />
          </Field>
          <p className={styles.note}>
            <a
              href="https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/business-login/"
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("Offizielle Meta-Anleitung öffnen") + " "}
              <ExternalLink size={14} />
            </a>
            {" " + t("Den Schlüssel bitte vor dem Ablauf ersetzen.")}
          </p>
          <details className="cms-details">
            <summary>{t("Berechtigungen und Kundenkonten")}</summary>
            <p className={styles.note}>
              {t(
                "Ihre Meta-App benötigt instagram_business_basic und instagram_business_content_publish. Für fremde Kundenkonten kann eine Meta-App-Prüfung erforderlich sein.",
              )}
            </p>
          </details>
          <Toggle
            checked={connectionForm.confirmed}
            onChange={confirmed => setConnectionForm({ ...connectionForm, confirmed })}
            label={t("Eigene App, Professional-Konto und erforderliche Berechtigungen sind eingerichtet.")}
          />
        </Modal>
      )}
    </div>
  );
}
