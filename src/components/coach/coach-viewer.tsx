"use client";

import {
  ArrowLeft,
  Box,
  ClipboardList,
  Eye,
  Maximize2,
  Minimize2,
  Scan,
  SkipBack,
  SkipForward,
  Square,
} from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AdminLanguageSwitch, useAdminLanguage } from "@/components/admin/admin-language";
import { prefersReducedMotion } from "@/components/admin/cms-motion";
import { frameAt, frameTimes, type CoachRecord } from "@/lib/coach/model";
import { localizeCoachPreset } from "@/lib/coach/presets";
import { coachSport } from "@/lib/coach/sports";
import { phaseSpan, type Inset } from "@/lib/coach/view";
import { CoachPhases, PhaseCaption } from "./coach-phases";
import { CoachPace, CoachScrubber, CoachTime, PlayButton, useCoachPlayback } from "./coach-playback";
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
import { CoachStage, useStage, useStageTurned, useStageVersion } from "./coach-stage";
import {
  CoachMenu,
  CoachPanel,
  IconButton,
  MenuItem,
  MenuLine,
  PitchLegend,
  Segments,
  Switch,
  coachText,
  planFields,
} from "./coach-ui";
import ui from "./ui.module.css";
import { useStageZoom } from "./use-stage-zoom";
import views from "./views.module.css";

function insetFor(layout: CoachLayout, panel: boolean, root: Element | null): Inset {
  const safe = safeArea(root);
  if (layout === "stacked") return { top: 70 + safe.top, right: 8, bottom: 232 + safe.bottom, left: 8 };
  if (layout === "flat")
    return { top: 8, right: 8 + safe.right, bottom: 70 + flatFoot(safe.bottom), left: 16 + flatColumn() + safe.left };
  return { top: 72, right: panel && window.innerWidth >= 1100 ? 396 : 24, bottom: 116, left: 24 };
}

/** The controls step aside while the play runs and nobody touches anything. */
function useQuiet(active: boolean) {
  const [quiet, setQuiet] = useState(false);
  useEffect(() => {
    if (!active) return setQuiet(false);
    let timer = 0;
    const wake = () => {
      window.clearTimeout(timer);
      setQuiet(false);
      timer = window.setTimeout(() => {
        // Whoever works with the keyboard needs to see where the focus is.
        if (!document.querySelector(":focus-visible, :popover-open")) setQuiet(true);
      }, 2200);
    };
    wake();
    const events = ["pointermove", "pointerdown", "keydown", "focusin"] as const;
    for (const name of events) window.addEventListener(name, wake, { passive: true });
    return () => {
      window.clearTimeout(timer);
      for (const name of events) window.removeEventListener(name, wake);
    };
  }, [active]);
  return quiet;
}

/** The play for the team: the field fills the screen, and one large button does what one came for. */
export function CoachViewer({ initial, memberHref }: { initial: CoachRecord; memberHref?: string }) {
  const { language } = useAdminLanguage(initial.play.locale);
  const play = useMemo(
    () => (memberHref ? localizeCoachPreset(initial, language) : initial.play),
    [initial, language, memberHref],
  );
  const t = (de: string, en: string) => coachText(language, de, en);
  const layout = useCoachLayout();
  const fullscreen = useFullscreen();
  const [view, setView] = useViewSettings();
  const [details, setDetails] = useState(false);
  const stage = useStage();
  const turned = useStageTurned(stage);
  useStageVersion(stage);
  const playback = useCoachPlayback(play, { quiet: true });
  const { clock, pause, playing, seek, toggle } = playback;
  const times = useMemo(() => frameTimes(play), [play]);
  const index = frameAt(play, playback.time);
  const last = play.frames.length - 1;
  const quiet = useQuiet(playing);
  /** Where a single step ends. */
  const goal = useRef<number | null>(null);

  const jump = useCallback(
    (next: number) => {
      goal.current = null;
      pause();
      seek(times[Math.max(0, Math.min(last, next))] ?? 0);
    },
    [last, pause, seek, times],
  );
  /** One phase further: its movement runs, then the play waits there. */
  const step = useCallback(
    (delta: -1 | 1) => {
      const now = frameAt(play, clock.now());
      if (delta < 0) {
        const into = clock.now() - (times[now] ?? 0) > 0.4;
        return jump(into ? now : now - 1);
      }
      if (goal.current !== null || now >= last || prefersReducedMotion()) return jump(now + 1);
      goal.current = times[now + 1];
      if (!playing) toggle();
    },
    [clock, jump, last, play, playing, times, toggle],
  );
  const press = useCallback(() => {
    goal.current = null;
    toggle();
  }, [toggle]);
  useEffect(
    () =>
      clock.subscribe(() => {
        const end = goal.current;
        if (end === null || clock.now() < end) return;
        goal.current = null;
        pause();
        seek(end);
      }),
    [clock, pause, seek],
  );

  /** The camera goes along from phase to phase; whoever wants less motion keeps one picture for the whole play. */
  const { layout: placed, byHand } = stage;
  const aimed = useRef<typeof placed>(null);
  useLayoutEffect(() => {
    if (!placed || byHand) return;
    const still = view.whole || prefersReducedMotion();
    stage.aim(still ? null : phaseSpan(play, index, placed.view), aimed.current === placed);
    aimed.current = placed;
  }, [byHand, index, placed, play, stage, view.whole]);

  const gestures = useStageZoom(stage, { onTap: press, onSwipe: step });
  const keys = useRef<(event: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keys.current = event => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (document.querySelector(":popover-open, dialog[open]")) return;
      const target = event.target as HTMLElement;
      if (target.matches?.("input, textarea, select") || target.isContentEditable) return;
      const take = () => event.preventDefault();
      if (event.key === " " && !target.closest?.("button, a")) {
        take();
        if (!event.repeat) press();
      } else if (
        (event.key === "ArrowRight" || event.key === "ArrowLeft") &&
        !target.closest?.("[role='radiogroup'], ol")
      ) {
        take();
        step(event.key === "ArrowRight" ? 1 : -1);
      } else if (event.key.toLowerCase() === "f" && fullscreen.active !== null && !event.repeat) {
        take();
        fullscreen.toggle();
      }
    };
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => keys.current(event);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  const inset = useMemo(() => (layout ? insetFor(layout, details, stage.root) : undefined), [details, layout, stage]);
  const plan = play.plan;
  const entries = plan ? planFields.filter(field => plan[field.key]?.trim()) : [];

  return (
    <CoachRoot
      className={views.viewer}
      lang={language}
      data-ground=""
      data-layout={layout ?? undefined}
      data-quiet={quiet || undefined}
      data-playing={playing || undefined}
      data-panel={details || undefined}
    >
      <header className={views.viewerTitle}>
        {memberHref && (
          <a
            className={ui.iconButton}
            href={memberHref}
            aria-label={t("Zum Mitgliederbereich", "To the members’ area")}
          >
            <ArrowLeft size={21} strokeWidth={1.8} aria-hidden="true" />
          </a>
        )}
        <h1 lang={play.locale}>{play.title}</h1>
      </header>
      <main className={views.field}>
        <CoachStage
          play={play}
          index={index}
          stage={stage}
          moving
          clock={clock}
          look={view.look}
          stand={view.stand}
          names={view.names}
          turned={view.turned}
          inset={inset}
          figure={1.06}
          crop={!view.whole}
          locale={language}
          role="img"
          aria-label={t("Spielfeld, Phase ", "Field, phase ") + (index + 1) + ": " + play.frames[index].title}
          data-watching=""
          {...gestures}
        />
      </main>
      {byHand && (
        <button type="button" className={views.viewerWiden} onClick={() => stage.release()}>
          <Scan size={17} strokeWidth={1.8} aria-hidden="true" />
          {t("Zoom zurücksetzen", "Reset zoom")}
        </button>
      )}
      <PhaseCaption play={play} index={index} locale={language} className={views.viewerCaption} />
      <div className={views.player} role="group" aria-label={t("Wiedergabe", "Playback")}>
        <CoachScrubber play={play} playback={playback} locale={language} className={views.playerLine} />
        <div className={views.playerButtons}>
          <IconButton
            icon={SkipBack}
            size={24}
            label={t("Vorherige Phase", "Previous phase")}
            aria-keyshortcuts="ArrowLeft"
            onClick={() => step(-1)}
            disabled={!last}
          />
          <PlayButton playback={playback} locale={language} onPlay={press} aria-keyshortcuts="Space" />
          <IconButton
            icon={SkipForward}
            size={24}
            label={t("Nächste Phase", "Next phase")}
            aria-keyshortcuts="ArrowRight"
            onClick={() => step(1)}
            disabled={!last}
          />
        </div>
        <CoachTime playback={playback} className={views.playerTime} />
        <CoachPace playback={playback} locale={language} align="end" />
      </div>
      <div className={views.viewerActions} role="toolbar" aria-label={t("Ansicht", "View")}>
        <CoachMenu icon={Eye} label={t("Ansicht", "View")} title={t("Ansicht", "View")}>
          <div className={views.menuRows}>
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
          <Switch
            label={t("Namen anzeigen", "Show names")}
            checked={view.names}
            onChange={names => setView({ names })}
          />
          <Switch
            label={t("Ganzer Platz", "Whole field")}
            checked={view.whole ?? false}
            onChange={whole => setView({ whole })}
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
          {memberHref && <AdminLanguageSwitch compact className={views.menuLanguage} />}
        </CoachMenu>
        <IconButton
          icon={ClipboardList}
          label={t("Mehr zu dieser Taktik", "More about this play")}
          aria-expanded={details}
          onClick={() => setDetails(!details)}
        />
      </div>
      {details && (
        <CoachPanel
          title={<span lang={play.locale}>{play.title}</span>}
          label={t("Mehr zu dieser Taktik", "More about this play")}
          close={() => setDetails(false)}
          locale={language}
          className={views.details}
        >
          <div className={views.detailsBody}>
            {play.description && (
              <p className={views.lead} lang={play.locale}>
                {play.description}
              </p>
            )}
            <div className={views.detailsFilm}>
              <CoachPhases
                play={play}
                current={index}
                select={jump}
                clock={clock}
                look={view.look}
                turned={turned}
                size={turned ? 84 : 128}
                ratio={turned ? 1.3 : undefined}
              />
            </div>
            {plan && (plan.minutes || entries.length > 0) && (
              <dl className={views.planRead}>
                {plan.minutes && (
                  <div>
                    <dt>{t("Dauer", "Duration")}</dt>
                    <dd>{plan.minutes} min</dd>
                  </div>
                )}
                {entries.map(field => (
                  <div key={field.key}>
                    <dt>{field[language]}</dt>
                    <dd lang={play.locale}>{plan[field.key]}</dd>
                  </div>
                ))}
              </dl>
            )}
            <PitchLegend locale={language} sport={coachSport(play)} look={view.look} />
          </div>
        </CoachPanel>
      )}
    </CoachRoot>
  );
}
