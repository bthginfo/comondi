"use client";

import {
  ArrowLeft,
  Box,
  CircleHelp,
  ClipboardList,
  Eye,
  FileText,
  Globe,
  HardDrive,
  LoaderCircle,
  Maximize2,
  MessageSquareText,
  Minimize2,
  PencilLine,
  Printer,
  Redo2,
  RotateCcw,
  Share2,
  SlidersHorizontal,
  Square,
  Undo2,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AdminLanguageSwitch } from "@/components/admin/admin-language";
import { prefersReducedMotion } from "@/components/admin/cms-motion";
import { CoachAssistantFab, type CoachAssistantHandle } from "@/components/coach-assistant/coach-assistant-fab";
import { followingPhase, MAX_PHASES, removePiece } from "@/lib/coach/draw";
import { isArrowKind, isPlayerKind } from "@/lib/coach/figures";
import { frameAt, frameTimes, type CoachFrame, type CoachPlay, type CoachRecord } from "@/lib/coach/model";
import { coachSport } from "@/lib/coach/sports";
import type { CoachLook } from "@/lib/coach/surface";
import type { Inset } from "@/lib/coach/view";
import { CoachCanvas, type BoardStep, type BoardUpdate, type CoachPen, type CoachTool } from "./coach-canvas";
import { CoachGuide } from "./coach-guide";
import { CoachInspector, type InspectorTab } from "./coach-inspector";
import { CoachPhases, PhaseCaption } from "./coach-phases";
import { CoachPace, CoachScrubber, CoachTime, PlayButton, useCoachPlayback, type CoachClock } from "./coach-playback";
import {
  CoachRoot,
  flatColumn,
  flatFoot,
  safeArea,
  useCoachLayout,
  useFullscreen,
  useViewSettings,
  type CoachLayout,
} from "./coach-root";
import { CoachShare } from "./coach-share";
import { useStage, useStageTurned } from "./coach-stage";
import { coachTextureData } from "./coach-texture";
import { CoachDock, SelectionBar, toolKeys } from "./coach-tools";
import {
  Action,
  CoachDialog,
  CoachMenu,
  IconButton,
  MenuItem,
  MenuLine,
  Segments,
  Switch,
  coachError,
  coachText,
  pieceName,
  useCoachBrand,
} from "./coach-ui";
import type { CoachLocale } from "./coach-ui";
import ui from "./ui.module.css";
import { studioPath, useCoachDraft, type CoachDraft } from "./use-coach-draft";
import views from "./views.module.css";

type Dialog = "share" | "leave" | "reload" | "guide" | "where" | null;
type Note = { text: string; undo?: boolean; key: number };

/** Room that the bars take from the field, so the whole field is seen between them. */
function insetFor(layout: CoachLayout, panel: boolean, playing: boolean, root: Element | null): Inset {
  const safe = safeArea(root);
  if (layout === "stacked") return { top: 68 + safe.top, right: 8, bottom: 252 + safe.bottom, left: 8 };
  if (layout === "flat")
    return playing
      ? { top: 8, right: 8 + safe.right, bottom: 76 + flatFoot(safe.bottom), left: 16 + flatColumn() + safe.left }
      : { top: 58, right: 74 + safe.right, bottom: flatFoot(safe.bottom) + 2, left: 108 + safe.left };
  return { top: 78, right: panel && window.innerWidth >= 1180 ? 388 : 24, bottom: 104, left: 160 };
}

/** The movement that was just drawn runs once, a little quicker than in the play. */
function useBriefRun() {
  const [clock, setClock] = useState<CoachClock | null>(null);
  const waiting = useRef({ frame: 0, timer: 0 });
  const stop = useCallback(() => {
    cancelAnimationFrame(waiting.current.frame);
    window.clearTimeout(waiting.current.timer);
    setClock(null);
  }, []);
  const start = useCallback((play: CoachPlay, index: number) => {
    if (prefersReducedMotion() || !play.frames[index + 1]) return;
    cancelAnimationFrame(waiting.current.frame);
    window.clearTimeout(waiting.current.timer);
    const times = frameTimes(play);
    const from = times[index] + (play.frames[index].hold ?? 0);
    const to = times[index + 1] - 0.0005;
    const span = Math.min(1400, Math.max(560, (to - from) * 900));
    const listeners = new Set<() => void>();
    let at = from;
    let begin = 0;
    const tick = (now: number) => {
      begin ||= now;
      const share = Math.min(1, (now - begin) / span);
      at = from + (to - from) * share;
      for (const listener of listeners) listener();
      if (share < 1) waiting.current.frame = requestAnimationFrame(tick);
      else waiting.current.timer = window.setTimeout(() => setClock(null), 320);
    };
    setClock({
      now: () => at,
      subscribe(listener) {
        listeners.add(listener);
        return () => void listeners.delete(listener);
      },
    });
    waiting.current.frame = requestAnimationFrame(tick);
  }, []);
  useEffect(() => stop, [stop]);
  return { clock, start, stop };
}

export function CoachEditor({
  initial,
  mode,
  assistantAvailable = false,
  member = false,
  backHref = studioPath,
  assignmentHref,
}: {
  initial: CoachRecord;
  mode: "owner" | "collaborator";
  assistantAvailable?: boolean;
  member?: boolean;
  backHref?: string;
  assignmentHref?: string;
}) {
  const layout = useCoachLayout();
  const fullscreen = useFullscreen();
  const [view, setView] = useViewSettings();
  const stage = useStage();
  const turned = useStageTurned(stage);
  const brief = useBriefRun();
  const [phaseId, setPhaseId] = useState(initial.play.frames[0].id);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tool, setTool] = useState<CoachTool>("select");
  const [pen, setPen] = useState<CoachPen | null>(null);
  const [routes, setRoutes] = useState(true);
  const [panel, setPanel] = useState<InspectorTab | null>(null);
  const [preview, setPreview] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [download, setDownload] = useState<"pdf" | "paper" | "html" | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [write, setWrite] = useState(0);
  const titleInput = useRef<HTMLInputElement>(null);
  const assistant = useRef<CoachAssistantHandle>(null);
  const runNext = useRef(false);

  const draft = useCoachDraft({
    initial,
    mode,
    member,
    onProblem: problem => {
      setPreview(false);
      if (problem.at === "phase") {
        setPhaseId(problem.id);
        setSelectedId(null);
        setPanel("phase");
      } else requestAnimationFrame(() => titleInput.current?.focus());
    },
  });
  const { play, language, change, finishEdit, owner, undo, redo, save } = draft;
  const t = (de: string, en: string) => coachText(language, de, en);
  const sport = coachSport(play);
  const index = Math.max(
    0,
    play.frames.findIndex(frame => frame.id === phaseId),
  );
  const playback = useCoachPlayback(play, { quiet: true });
  const { seek, pause } = playback;
  const times = useMemo(() => frameTimes(play), [play]);
  const phaseTime = times[index] ?? 0;
  const displayed = preview ? frameAt(play, playback.time) : index;
  const frame = play.frames[index];
  const selected = frame.items.find(piece => piece.id === selectedId);
  const stacked = layout === "stacked";
  const flat = layout === "flat";

  useEffect(() => {
    if (!preview) seek(phaseTime);
  }, [phaseTime, preview, seek]);
  useEffect(() => {
    if (!runNext.current) return;
    runNext.current = false;
    brief.start(play, index);
  }, [brief, index, play]);
  useEffect(() => {
    if (!note) return;
    const timer = window.setTimeout(() => setNote(null), note.undo ? 6000 : 3200);
    return () => window.clearTimeout(timer);
  }, [note]);
  // "Undo" beside a message takes back what the message says, so the next change makes it go away.
  const noted = useRef({ key: 0, play });
  useEffect(() => {
    if (!note?.undo) return;
    if (noted.current.key !== note.key) noted.current = { key: note.key, play };
    else if (noted.current.play !== play) setNote(null);
  }, [note, play]);
  // Whoever draws wants to see what appears.
  const drawing = pen !== null || tool === "draw" || (tool !== "select" && isArrowKind(tool));
  useEffect(() => {
    if (drawing) setRoutes(true);
  }, [drawing]);
  const say = (text: string, withUndo = false) => setNote({ text, undo: withUndo, key: Date.now() });

  /* ---------- Changes ---------------------------------------------------------------------------------------------- */

  const update = useCallback<BoardUpdate>(
    (apply, step?: BoardStep) => {
      change(apply, step?.group);
      if (step && "group" in step && step.group === undefined) finishEdit();
      if (step && step.select !== undefined) setSelectedId(step.select);
      if (step?.write) setWrite(count => count + 1);
      if (step?.preview) runNext.current = true;
    },
    [change, finishEdit],
  );
  const updatePlay = (patch: Partial<CoachPlay>, group?: string) =>
    change(current => ({ ...current, ...patch }), group);
  const updateFrame = (at: number, patch: Partial<CoachFrame>, group?: string) =>
    change(
      current => ({
        ...current,
        frames: current.frames.map((entry, i) => (i === at ? { ...entry, ...patch } : entry)),
      }),
      group,
    );
  const choose = (id: string | null) => {
    setSelectedId(id);
    setPen(null);
    finishEdit();
  };
  const remove = () => {
    if (!selected) return;
    change(current => removePiece(current, index, selected.id));
    choose(null);
    say(pieceName(selected, language, sport) + t(" entfernt", " removed"), true);
  };

  const goPhase = (next: number) => {
    const target = play.frames[next];
    if (!target) return;
    brief.stop();
    pause();
    seek(times[next] ?? 0);
    setPhaseId(target.id);
    setSelectedId(null);
    setPen(null);
    finishEdit();
  };
  /** The next phase starts where the last one ended. */
  const addPhase = () => {
    const from = play.frames.length - 1;
    if (from + 1 >= MAX_PHASES) return;
    pause();
    setPreview(false);
    brief.stop();
    const id = crypto.randomUUID();
    change(current => ({
      ...current,
      frames: [...current.frames, followingPhase(current, from, id, "Phase " + (from + 2))],
    }));
    setPhaseId(id);
    setSelectedId(null);
  };
  const copyPhase = (at: number) => {
    if (play.frames.length >= MAX_PHASES) return;
    const source = play.frames[at];
    const next = { ...source, id: crypto.randomUUID(), title: source.title.slice(0, 60) + t(" (Kopie)", " (copy)") };
    change(current => ({ ...current, frames: current.frames.toSpliced(at + 1, 0, next) }));
    setPhaseId(next.id);
  };
  const movePhase = (from: number, to: number) => {
    change(current => {
      const frames = [...current.frames];
      const [moved] = frames.splice(from, 1);
      frames.splice(to, 0, moved);
      return { ...current, frames };
    });
  };
  const deletePhase = (at: number) => {
    if (play.frames.length <= 1) return;
    const gone = play.frames[at];
    if (at === index) setPhaseId((play.frames[at - 1] ?? play.frames[at + 1]).id);
    change(current => ({ ...current, frames: current.frames.filter(entry => entry.id !== gone.id) }));
    setSelectedId(null);
    say(t("Phase entfernt: ", "Phase removed: ") + gone.title, true);
  };

  /* ---------- Playing ------------------------------------------------------------------------------------------------ */

  const togglePlayback = () => {
    if (!playback.duration) return;
    brief.stop();
    if (!preview) {
      setPreview(true);
      setPen(null);
      setSelectedId(null);
      // At the last phase there is nothing left to play from here.
      seek(index === play.frames.length - 1 ? 0 : phaseTime);
    }
    playback.toggle();
  };
  const stopPlayback = () => {
    goPhase(displayed);
    setPreview(false);
  };
  const jump = (next: number) => {
    if (!preview) return goPhase(next);
    pause();
    seek(times[next] ?? 0);
    setPhaseId(play.frames[next].id);
  };

  /* ---------- Files, sharing, assistant ------------------------------------------------------------------------------ */

  async function exportPlay(kind: "pdf" | "paper" | "html") {
    if (download || !draft.validate()) return;
    setDownload(kind);
    draft.setError("");
    try {
      const { downloadCoachHtml, downloadCoachPdf } = await import("@/lib/coach/exports");
      const look: CoachLook = kind === "paper" ? "paper" : view.look;
      const options = { brand: brandRef.current, look, texture: coachTextureData(sport, play.pitch, look) };
      if (kind === "html") downloadCoachHtml(play, options);
      else await downloadCoachPdf(play, options);
      say(t("Datei liegt bei deinen Downloads.", "The file is in your downloads."));
    } catch (caught) {
      draft.setError(coachError(caught, language));
    } finally {
      setDownload(null);
    }
  }
  const brandRef = useBrandRef();
  const adopt = (next: CoachPlay, captured?: CoachPlay) => {
    if (!draft.adopt(next, captured)) return false;
    pause();
    setPreview(false);
    if (!next.frames.some(entry => entry.id === phaseId)) setPhaseId(next.frames[0].id);
    setSelectedId(null);
    setTool("select");
    say(t("Vorschlag übernommen", "Suggestion applied"), true);
    return true;
  };

  /* ---------- Keyboard ------------------------------------------------------------------------------------------------ */

  const keys = useRef<(event: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keys.current = event => {
      if (event.defaultPrevented || event.altKey || document.querySelector("dialog[open], :popover-open")) return;
      const key = event.key.toLowerCase();
      const target = event.target as HTMLElement;
      const typing = target.matches?.("input:not([type='range']), textarea, select") || target.isContentEditable;
      const command = event.metaKey || event.ctrlKey;
      const take = () => event.preventDefault();
      if (command) {
        if (key === "s") {
          take();
          void save();
        } else if (!typing && !preview && (key === "z" || key === "y")) {
          take();
          brief.stop();
          if (event.shiftKey || key === "y") redo();
          else undo();
        }
        return;
      }
      if (typing || event.repeat) return;
      if (key === "f" && fullscreen.active !== null) {
        take();
        fullscreen.toggle();
      } else if (event.key === "?") {
        take();
        setDialog("guide");
      } else if (key === " " && target.tagName !== "BUTTON" && target.getAttribute("role") !== "application") {
        take();
        togglePlayback();
      } else if (event.key === "Escape" && preview) {
        take();
        stopPlayback();
      } else if (!preview) {
        const wanted = (Object.keys(toolKeys) as CoachTool[]).find(name => toolKeys[name]?.toLowerCase() === key);
        if (!wanted) return;
        take();
        setPen(null);
        setTool(wanted);
        if (wanted !== "select") setSelectedId(null);
        stage.root?.focus({ preventScroll: true });
      }
    };
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => keys.current(event);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  /* ---------- Parts ---------------------------------------------------------------------------------------------------- */

  const inset = useMemo(
    () => (layout ? insetFor(layout, panel !== null, preview, stage.root) : undefined),
    [layout, panel, preview, stage],
  );
  const canSave = draft.dirty && !draft.pending && !draft.conflict;
  const busy = draft.pending || download !== null;
  const saveButton = (
    <Action
      variant="primary"
      disabled={!canSave}
      onClick={() => {
        void save().then(done => {
          if (done && stacked) say(t("Gesichert", "Saved"));
        });
      }}
      aria-keyshortcuts="Control+S Meta+S"
    >
      {draft.pending ? t("Sichert …", "Saving …") : t("Sichern", "Save")}
    </Action>
  );
  const shareButton = owner && (
    <Action variant="live" icon={flat ? undefined : Share2} onClick={() => setDialog("share")}>
      {t("Teilen", "Share")}
    </Action>
  );
  const history = (
    <>
      <IconButton
        icon={Undo2}
        label={t("Rückgängig", "Undo")}
        aria-keyshortcuts="Control+Z Meta+Z"
        onClick={() => {
          brief.stop();
          undo();
        }}
        disabled={!draft.canUndo || preview}
      />
      <IconButton
        icon={Redo2}
        label={t("Wiederholen", "Redo")}
        aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z"
        onClick={() => {
          brief.stop();
          redo();
        }}
        disabled={!draft.canRedo || preview}
      />
    </>
  );
  const seat = (
    <Segments
      label={t("Blick auf den Platz", "View of the field")}
      value={view.stand ? "stand" : "above"}
      onChange={value => setView({ stand: value === "stand" })}
      options={[
        {
          value: "above",
          label: (
            <>
              <Square size={16} strokeWidth={1.8} aria-hidden="true" />
              {t("Draufsicht", "From above")}
            </>
          ),
        },
        {
          value: "stand",
          label: (
            <>
              <Box size={16} strokeWidth={1.8} aria-hidden="true" />
              {t("Tribüne", "Stand")}
            </>
          ),
        },
      ]}
    />
  );
  const viewMenu = (
    <CoachMenu icon={Eye} label={t("Ansicht", "View")} title={t("Ansicht", "View")}>
      <div className={views.menuRows}>
        {layout !== "side" && seat}
        <Segments
          label={t("Darstellung", "Look")}
          value={view.look}
          onChange={look => setView({ look })}
          options={[
            { value: "field", label: t("Platz", "Field") },
            { value: "board", label: t("Tafel", "Blackboard") },
          ]}
        />
      </div>
      <Switch label={t("Namen anzeigen", "Show names")} checked={view.names} onChange={names => setView({ names })} />
      <Switch
        label={t("Wege anzeigen", "Show movements")}
        checked={routes}
        onChange={shown => {
          setRoutes(shown);
          if (shown) return;
          setPen(null);
          if (drawing) setTool("select");
          if (selected && isArrowKind(selected.kind)) setSelectedId(null);
        }}
      />
      <Switch
        label={t("Platz drehen", "Turn the field")}
        checked={view.turned ?? turned ?? false}
        onChange={turned => setView({ turned })}
      />
      {fullscreen.active !== null && (
        <>
          <MenuLine />
          <MenuItem icon={fullscreen.active ? Minimize2 : Maximize2} keys="F" onSelect={fullscreen.toggle}>
            {fullscreen.active ? t("Vollbild beenden", "Leave full screen") : t("Vollbild", "Full screen")}
          </MenuItem>
        </>
      )}
    </CoachMenu>
  );
  const moreMenu = (
    <CoachMenu
      label={t("Mehr zu dieser Taktik", "More about this play")}
      title={play.title}
      trigger={
        busy && !draft.pending ? (
          <LoaderCircle className={views.spin} size={19} strokeWidth={1.8} aria-hidden="true" />
        ) : (
          <span className={views.dots} aria-hidden="true" />
        )
      }
      className={views.moreMenu}
    >
      {stacked && draft.dirty && owner && (
        <MenuItem icon={Share2} onSelect={() => setDialog("share")}>
          {t("Teilen", "Share")}
        </MenuItem>
      )}
      <MenuItem icon={ClipboardList} onSelect={() => setPanel("play")}>
        {t("Angaben zur Taktik", "About this play")}
      </MenuItem>
      <MenuItem icon={SlidersHorizontal} onSelect={() => setPanel("phase")}>
        {t("Phase im Einzelnen", "Phase in detail")}
      </MenuItem>
      {assignmentHref && (
        <MenuItem icon={Users} href={assignmentHref}>
          {t("Einem Team zuweisen", "Assign to a team")}
        </MenuItem>
      )}
      <MenuLine />
      <MenuItem
        icon={FileText}
        disabled={Boolean(download)}
        hint={t("So wie hier: Übersicht und ein Blatt je Phase", "As shown here: overview and a sheet per phase")}
        onSelect={() => void exportPlay("pdf")}
      >
        {t("Als PDF", "As PDF")}
      </MenuItem>
      <MenuItem
        icon={Printer}
        disabled={Boolean(download)}
        hint={t("Dieselben Blätter in Schwarz auf Weiß", "The same sheets in black on white")}
        onSelect={() => void exportPlay("paper")}
      >
        {t("Als PDF zum Drucken", "As PDF for printing")}
      </MenuItem>
      <MenuItem
        icon={Globe}
        disabled={Boolean(download)}
        hint={t("Spielt in jedem Browser, auch ohne Internet", "Plays in any browser, even offline")}
        onSelect={() => void exportPlay("html")}
      >
        {t("Als Datei zum Abspielen", "As a file that plays")}
      </MenuItem>
      <MenuLine />
      {owner && (
        <MenuItem
          icon={MessageSquareText}
          disabled={!assistantAvailable}
          hint={
            assistantAvailable ? undefined : t("Erst unter Einstellungen einrichten", "Set it up in the settings first")
          }
          onSelect={() => assistant.current?.open()}
        >
          {t("Assistent fragen", "Ask the assistant")}
        </MenuItem>
      )}
      {layout !== "side" && (
        <MenuItem icon={HardDrive} onSelect={() => setDialog("where")}>
          {t("Wo deine Taktik liegt", "Where your play is kept")}
        </MenuItem>
      )}
      <MenuItem icon={CircleHelp} keys="?" onSelect={() => setDialog("guide")}>
        {t("Hilfe und Tasten", "Help and keys")}
      </MenuItem>
      {(owner || member) && <AdminLanguageSwitch compact className={views.menuLanguage} />}
    </CoachMenu>
  );
  const selectionBar = selected && !preview && !brief.clock && (
    <SelectionBar
      key={selected.id}
      play={play}
      phase={index}
      piece={selected}
      locale={language}
      update={update}
      remove={remove}
      pen={pen}
      setPen={setPen}
      openDetails={() => setPanel("element")}
      write={write}
      phone={stacked}
    />
  );
  const playButton = (
    <PlayButton
      playback={playback}
      locale={language}
      onPlay={togglePlayback}
      className={views.playButton}
      aria-keyshortcuts="Space"
    />
  );
  const transport = (
    <div className={views.transport} role="group" aria-label={t("Wiedergabe", "Playback")}>
      <CoachScrubber play={play} playback={playback} locale={language} />
      {!stacked && <CoachTime playback={playback} />}
      <CoachPace playback={playback} locale={language} align="end" />
      <Action icon={PencilLine} variant="primary" onClick={stopPlayback}>
        {stacked ? t("Zeichnen", "Draw") : t("Weiter zeichnen", "Keep drawing")}
      </Action>
    </div>
  );
  const hint = useHint({ play, index, tool, pen, locale: language, idle: !preview && !brief.clock && !selected });

  return (
    <CoachRoot
      className={views.editor}
      lang={language}
      data-ground=""
      data-layout={layout ?? undefined}
      data-playing={preview || undefined}
      data-running={(preview && playback.playing) || undefined}
      data-selected={(stacked && Boolean(selectionBar)) || undefined}
      data-panel={panel !== null || undefined}
    >
      <h1 className={views.spoken}>{t("Taktik bearbeiten", "Edit play")}</h1>
      <div className={views.head}>
        <header className={views.title}>
          {(owner || member) && (
            <a
              className={ui.iconButton}
              href={backHref}
              aria-label={
                member && backHref === "/members"
                  ? t("Zum Mitgliederbereich", "To the members’ area")
                  : t("Zu allen Taktiken", "To all plays")
              }
              onClick={event => {
                if (!draft.dirty || event.metaKey || event.ctrlKey) return;
                event.preventDefault();
                setDialog("leave");
              }}
            >
              <ArrowLeft size={20} strokeWidth={1.8} aria-hidden="true" />
            </a>
          )}
          <div className={views.titleText}>
            <input
              ref={titleInput}
              lang={play.locale}
              aria-label={t("Name der Taktik", "Name of the play")}
              placeholder={t("Name der Taktik", "Name of the play")}
              maxLength={100}
              value={play.title}
              onChange={event => updatePlay({ title: event.target.value }, "title")}
              onBlur={finishEdit}
              onKeyDown={event => {
                if (event.key === "Enter" || event.key === "Escape") event.currentTarget.blur();
              }}
            />
            {layout === "side" ? (
              <SaveState draft={draft} locale={language} collaborating={!owner} plain={false} />
            ) : (
              // On a phone the name may take two lines; the field to type in lies above them.
              <div className={views.titleShown}>
                <span aria-hidden="true" lang={play.locale}>
                  {play.title || t("Name der Taktik", "Name of the play")}
                </span>
                <SaveState draft={draft} locale={language} collaborating={!owner} plain />
              </div>
            )}
          </div>
        </header>
        <div className={views.actions} role="toolbar" aria-label={t("Taktik", "Play")}>
          {layout === "side" && (
            <>
              <div className={views.island}>{history}</div>
              <div className={views.island}>
                {seat}
                {viewMenu}
                {moreMenu}
              </div>
              {saveButton}
              {shareButton}
            </>
          )}
          {layout && layout !== "side" && (
            <>
              {flat && history}
              {viewMenu}
              {draft.dirty || !owner ? saveButton : shareButton}
              {moreMenu}
            </>
          )}
        </div>
      </div>

      <main className={views.field} data-tour="coach-field">
        <CoachCanvas
          play={play}
          phase={displayed}
          moving={preview || Boolean(brief.clock)}
          brief={Boolean(brief.clock) && !preview}
          clock={preview ? playback.clock : (brief.clock ?? undefined)}
          tool={tool}
          setTool={setTool}
          selectedId={selectedId}
          select={choose}
          update={update}
          stop={stopPlayback}
          toggle={togglePlayback}
          remove={remove}
          goPhase={delta => jump(displayed + delta)}
          openDetails={() => setPanel("element")}
          onTouch={brief.clock ? brief.stop : undefined}
          stage={stage}
          pen={pen}
          setPen={setPen}
          bar={stacked ? undefined : selectionBar}
          look={view.look}
          stand={view.stand}
          names={view.names}
          routes={routes}
          turned={view.turned}
          inset={inset}
          locale={language}
        />
      </main>

      <nav className={views.film} aria-label={t("Phasen", "Phases")} data-tour="coach-phases">
        {layout && layout !== "side" && playButton}
        {layout && (
          <CoachPhases
            play={play}
            current={displayed}
            select={jump}
            add={addPhase}
            clock={preview ? playback.clock : undefined}
            vertical={!stacked}
            look={view.look}
            turned={turned}
            size={stacked ? 68 : flat ? 84 : 108}
            ratio={stacked ? 0.9 : undefined}
            onMove={movePhase}
            onCopy={copyPhase}
            onRemove={deletePhase}
            onChange={updateFrame}
          />
        )}
      </nav>

      <div className={views.foot} data-tour="coach-tools">
        {layout === "side" && playButton}
        {preview ? (
          transport
        ) : stacked && selectionBar ? (
          selectionBar
        ) : (
          <CoachDock
            sport={sport}
            tool={tool}
            setTool={next => {
              setTool(next);
              setPen(null);
              if (next !== "select") setSelectedId(null);
            }}
            locale={language}
            compact={flat}
            className={views.dock}
          />
        )}
      </div>

      {layout && !(flat && !preview) && (
        <PhaseCaption
          play={play}
          index={displayed}
          locale={language}
          edit={preview ? undefined : (patch, group) => updateFrame(index, patch, group)}
          open={stacked ? () => setPanel("phase") : undefined}
          className={views.lower}
        >
          {stacked && !preview && <span className={views.lowerHistory}>{history}</span>}
        </PhaseCaption>
      )}

      <div className={views.whisper} aria-live="polite">
        {note ? (
          <p key={note.key}>
            <span>{note.text}</span>
            {note.undo && (
              <button
                type="button"
                onClick={() => {
                  undo();
                  setNote(null);
                }}
              >
                {t("Rückgängig", "Undo")}
              </button>
            )}
          </p>
        ) : (
          hint && <p key={hint}>{hint}</p>
        )}
      </div>

      {panel && !preview && (
        <CoachInspector
          play={play}
          index={index}
          tab={panel}
          piece={selected}
          locale={language}
          select={id => {
            choose(id);
            setPanel("element");
          }}
          update={update}
          updatePlay={updatePlay}
          updateFrame={updateFrame}
          finishEdit={finishEdit}
          remove={remove}
          close={() => setPanel(null)}
        />
      )}

      <Notices
        draft={draft}
        locale={language}
        reload={() => setDialog("reload")}
        restored={restored => {
          if (!restored.frames.some(entry => entry.id === phaseId)) setPhaseId(restored.frames[0].id);
          setSelectedId(null);
          say(t("Wieder da. Mit „Sichern“ legst du den Stand ab.", "Back again. “Save” keeps this version."));
        }}
      />

      {dialog === "guide" && <CoachGuide locale={language} sport={sport} close={() => setDialog(null)} />}
      {dialog === "share" && owner && (
        <CoachShare
          id={draft.saved.id}
          play={draft.saved.play}
          locale={language}
          dirty={draft.dirty && !draft.pending}
          save={() => save()}
          close={() => setDialog(null)}
        />
      )}
      {dialog === "where" && (
        <CoachDialog
          locale={language}
          title={t("Wo deine Taktik liegt", "Where your play is kept")}
          close={() => setDialog(null)}
        >
          <SaveExplained locale={language} unkept={draft.unkept} />
        </CoachDialog>
      )}
      {dialog === "leave" && (
        <CoachDialog
          locale={language}
          title={t("Ohne Sichern gehen?", "Leave without saving?")}
          intro={t(
            "Deine letzten Änderungen liegen nur auf diesem Gerät und gehen dabei verloren.",
            "Your latest changes are only on this device and will be lost.",
          )}
          close={() => setDialog(null)}
        >
          <div className={views.dialogActions}>
            <Action variant="danger" onClick={() => draft.leave(backHref)}>
              {t("Verwerfen und gehen", "Discard and leave")}
            </Action>
            <Action
              variant="primary"
              disabled={draft.pending || draft.conflict}
              onClick={() => {
                void save().then(done => {
                  if (done) draft.leave(backHref);
                  else setDialog(null);
                });
              }}
            >
              {t("Sichern und gehen", "Save and leave")}
            </Action>
          </div>
        </CoachDialog>
      )}
      {dialog === "reload" && (
        <CoachDialog
          locale={language}
          title={t("Neueren Stand laden?", "Load the newer version?")}
          intro={t(
            "Was du seitdem geändert hast, wird dabei verworfen.",
            "What you changed since then will be discarded.",
          )}
          close={() => {
            if (!draft.pending) setDialog(null);
          }}
        >
          <div className={views.dialogActions}>
            <Action onClick={() => setDialog(null)} disabled={draft.pending}>
              {t("Abbrechen", "Cancel")}
            </Action>
            <Action
              variant="primary"
              disabled={draft.pending}
              onClick={() => {
                void draft.reload().then(next => {
                  if (!next) return;
                  setDialog(null);
                  setPreview(false);
                  pause();
                  setPhaseId(next.frames[0].id);
                  setSelectedId(null);
                });
              }}
            >
              {t("Neueren Stand laden", "Load newer version")}
            </Action>
          </div>
        </CoachDialog>
      )}
      {owner && (
        <CoachAssistantFab
          ref={assistant}
          available={assistantAvailable}
          playId={draft.saved.id}
          draft={play}
          phaseId={frame.id}
          onApply={adopt}
          hidden
        />
      )}
    </CoachRoot>
  );
}

/** Where the play is right now, in words, with the explanation one tap away. */
function SaveState({
  draft,
  locale,
  collaborating,
  plain,
}: {
  draft: CoachDraft;
  locale: CoachLocale;
  collaborating: boolean;
  /** Words only: on a phone the explanation stands in the menu, and the whole title is one target. */
  plain: boolean;
}) {
  const t = (de: string, en: string) => coachText(locale, de, en);
  const failed = (Boolean(draft.error) || draft.unkept) && draft.dirty && !draft.conflict;
  const clock = draft.savedAt?.toLocaleTimeString(locale === "de" ? "de-DE" : "en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const text = draft.pending
    ? t("Wird gesichert …", "Saving …")
    : draft.dirty && plain
      ? t("Nicht gesichert", "Not saved")
      : failed
        ? t("Noch nicht gesichert", "Not saved yet")
        : draft.dirty
          ? t("Nur auf diesem Gerät", "Only on this device")
          : clock
            ? t("Gesichert um ", "Saved at ") + clock
            : t("Gesichert", "Saved");
  const words = (
    <span data-state={failed ? "failed" : draft.dirty ? "dirty" : "saved"}>
      {text}
      {collaborating && !(plain && (draft.dirty || draft.pending || clock)) && t(", gemeinsam", ", shared")}
    </span>
  );
  if (plain)
    return (
      <p className={views.savePlain} role="status">
        {words}
      </p>
    );
  return (
    <CoachMenu
      label={text + ". " + t("Was heißt das?", "What does that mean?")}
      title={t("Wo deine Taktik liegt", "Where your play is kept")}
      align="start"
      className={views.saveState}
      trigger={words}
    >
      <SaveExplained locale={locale} unkept={draft.unkept} />
    </CoachMenu>
  );
}
function SaveExplained({ locale, unkept }: { locale: CoachLocale; unkept: boolean }) {
  const t = (de: string, en: string) => coachText(locale, de, en);
  return (
    <div className={views.explain}>
      <p>
        <strong>{t("Auf diesem Gerät", "On this device")}</strong>
        {unkept
          ? t(
              "Dieser Browser bewahrt gerade nichts auf, zum Beispiel in einem privaten Fenster. Sichere, bevor du gehst.",
              "This browser keeps nothing at the moment, for example in a private window. Save before you leave.",
            )
          : t(
              "Jede Änderung bleibt sofort in diesem Browser, auch wenn das Handy ausgeht oder das Netz weg ist.",
              "Every change stays in this browser right away, even when the phone locks or the network is gone.",
            )}
      </p>
      <p>
        <strong>{t("Für alle", "For everyone")}</strong>
        {t(
          "Erst „Sichern“ legt den neuen Stand ab. Geteilte Links zeigen dann diesen Stand.",
          "Only “Save” stores the new version. Shared links then show it.",
        )}
      </p>
      <p>
        <strong>{t("Zurück", "Back")}</strong>
        {t("Du kannst die letzten 60 Schritte zurücknehmen.", "You can undo the last 60 steps.")}
      </p>
    </div>
  );
}

/** Things that need a decision: a failed save, a newer version of somebody else, a copy from the last visit. */
function Notices({
  draft,
  locale,
  reload,
  restored,
}: {
  draft: CoachDraft;
  locale: CoachLocale;
  reload: () => void;
  restored: (play: CoachPlay) => void;
}) {
  const t = (de: string, en: string) => coachText(locale, de, en);
  const { recovery, error, conflict, retry, pending, owner } = draft;
  if (!recovery && !error) return null;
  return (
    <div className={views.notices}>
      {error && (
        <section className={views.notice} data-tone="danger">
          <p role="alert">{error}</p>
          <div>
            {conflict && <Action onClick={reload}>{t("Neueren Stand laden", "Load newer version")}</Action>}
            {conflict && owner && (
              <Action onClick={() => void draft.saveCopy()} disabled={pending}>
                {t("Als Kopie sichern", "Save as a copy")}
              </Action>
            )}
            {retry && !conflict && (
              <Action icon={RotateCcw} onClick={() => void draft.save()} disabled={pending}>
                {t("Erneut versuchen", "Try again")}
              </Action>
            )}
            {!conflict && !retry && <Action onClick={() => draft.setError("")}>{t("Verstanden", "Got it")}</Action>}
          </div>
        </section>
      )}
      {recovery && (
        <section className={views.notice} role="status">
          <p>
            {recovery.kind === "restore"
              ? t("Auf diesem Gerät liegen Änderungen vom ", "This device kept changes from ") +
                new Date(recovery.backup.savedAt).toLocaleString(locale === "de" ? "de-DE" : "en-GB", {
                  dateStyle: "short",
                  timeStyle: "short",
                }) +
                t(", die noch nicht gesichert sind.", " that are not saved yet.")
              : t(
                  "Auf diesem Gerät liegen Änderungen, aber die Taktik wurde seitdem woanders gesichert.",
                  "This device kept changes, but the play has since been saved elsewhere.",
                )}
          </p>
          <div>
            <Action onClick={draft.discardBackup}>{t("Verwerfen", "Discard")}</Action>
            {recovery.kind === "restore" && (
              <Action
                variant="primary"
                onClick={() => {
                  const play = draft.restoreBackup();
                  if (play) restored(play);
                }}
              >
                {t("Weiterarbeiten", "Continue")}
              </Action>
            )}
            {recovery.kind === "outdated" && owner && (
              <Action onClick={() => void draft.saveCopy(recovery.backup.content)} disabled={pending}>
                {t("Als Kopie sichern", "Save as a copy")}
              </Action>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

const hintKey = "ws-coach-hints";
/** One line above the tools that says what comes next. It is gone once the first movements are drawn. */
function useHint({
  play,
  index,
  tool,
  pen,
  locale,
  idle,
}: {
  play: CoachPlay;
  index: number;
  tool: CoachTool;
  pen: CoachPen | null;
  locale: CoachLocale;
  idle: boolean;
}): string | null {
  const t = (de: string, en: string) => coachText(locale, de, en);
  const [done, setDone] = useState(true);
  const items = play.frames[index].items;
  const drawn = play.frames.some(frame => frame.items.some(piece => isArrowKind(piece.kind)));
  const started = useRef(drawn);
  useEffect(() => {
    try {
      setDone(window.localStorage.getItem(hintKey) === "done");
    } catch {
      setDone(false);
    }
  }, []);
  useEffect(() => {
    // Whoever has drawn once knows how it goes.
    if (!drawn || started.current) return;
    const timer = window.setTimeout(() => {
      setDone(true);
      try {
        window.localStorage.setItem(hintKey, "done");
      } catch {
        /* storage blocked: the hint comes back next time */
      }
    }, 9000);
    return () => window.clearTimeout(timer);
  }, [drawn]);
  if (pen)
    return pen.kind === "run"
      ? t("Tippe auf das Ziel oder zieh den Weg.", "Tap the target or draw the way.")
      : t(
          "Tippe auf die Person oder den Punkt, der den Ball bekommt.",
          "Tap the player or the spot that gets the ball.",
        );
  if (!idle || done) return null;
  const players = items.some(piece => isPlayerKind(piece.kind));
  if (!players)
    return tool === "attack"
      ? t(
          "Tippe auf den Platz. Jeder Tipp setzt den nächsten Spieler.",
          "Tap the field. Every tap places the next player.",
        )
      : t("Wähle „Spieler“ und tippe auf den Platz.", "Choose “Player” and tap the field.");
  if (!drawn)
    return tool === "draw"
      ? t("Zieh von einem Spieler aus los: Das wird sein Laufweg.", "Draw from a player: that becomes his run.")
      : t("Nimm den Stift und zieh Laufwege und Pässe.", "Take the pen and draw runs and passes.");
  if (!started.current)
    return t("Die nächste Phase ist entstanden. Drück auf Abspielen.", "The next phase is there. Press play.");
  return null;
}

/** The colours of the website for files that are made later. */
function useBrandRef() {
  const brand = useCoachBrand();
  const latest = useRef(brand);
  useEffect(() => {
    latest.current = brand;
  });
  return latest;
}
