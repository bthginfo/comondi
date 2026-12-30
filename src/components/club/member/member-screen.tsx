"use client";

import { ArrowLeft } from "lucide-react";
import { createContext, useContext, useEffect, useRef, ViewTransition, type ReactNode } from "react";

/**
 * One screen of the member area: the stage in the club colour with the state of things as its headline, and the sheet
 * of paper with the rest. The stage is one object across all screens, so it shrinks and grows when the view changes;
 * its colour is the member's answer (the accent means "I'm in", the dark club colour "I'm out").
 */
export type StageTone = "club" | "yes" | "no";
export type MemberCover = { image?: string; lines: boolean };

type ScreenContext = {
  /** The club and the way to the profile, on phones the first row of the stage. */
  header: ReactNode;
  cover: MemberCover;
  onStage?: (color: string) => void;
};
const Context = createContext<ScreenContext>({ header: null, cover: { lines: false } });
export const MemberScreenProvider = Context.Provider;

/** Field markings, large and quiet: the default cover of the member area. */
function FieldLines() {
  return (
    <svg className="club-member-field" viewBox="0 0 500 600" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
      <circle cx="430" cy="300" r="178" />
      <circle className="club-member-field-spot" cx="430" cy="300" r="5" />
      <path d="M430-20v640" />
    </svg>
  );
}

export function StageCover({ cover }: { cover: MemberCover }) {
  if (!cover.image && !cover.lines) return null;
  return (
    <div className="club-member-cover" aria-hidden="true">
      {cover.image ? (
        // eslint-disable-next-line @next/next/no-img-element -- a private photo of the club, printed into the stage colour
        <img src={cover.image} alt="" decoding="async" />
      ) : (
        <FieldLines />
      )}
    </div>
  );
}

/** The bars of the browser around the page continue the stage. */
export function paintBrowser(color: string) {
  document.documentElement.style.backgroundColor = color;
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.setAttribute("content", color);
}

/** The club and the way out or to the profile, for screens that build their own first row. */
export const useScreenHeader = () => useContext(Context).header;

/** The browser's own bar above the page takes the colour of the stage. */
export function useStage() {
  const { onStage } = useContext(Context);
  const element = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!onStage) return;
    let frame = 0;
    const paint = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (element.current) onStage(getComputedStyle(element.current).backgroundColor);
      });
    };
    paint();
    // A device that turns dark at sunset changes the stage without rendering anything here.
    const night = matchMedia("(prefers-color-scheme: dark)");
    night.addEventListener("change", paint);
    return () => {
      cancelAnimationFrame(frame);
      night.removeEventListener("change", paint);
    };
  });
  return element;
}

export function MemberScreen({
  view,
  size = "band",
  tone = "club",
  title,
  intro,
  back,
  aside,
  stage,
  children,
}: {
  view: string;
  /** "day" is the poster of the day, "band" the title of every other screen. */
  size?: "day" | "band";
  tone?: StageTone;
  title: ReactNode;
  intro?: ReactNode;
  back?: { label: string; onClick: () => void };
  /** Controls next to the title. */
  aside?: ReactNode;
  /** Everything beside or under the poster that still belongs to the stage. */
  stage?: ReactNode;
  children: ReactNode;
}) {
  const { header, cover } = useContext(Context);
  const element = useStage();

  return (
    <>
      <ViewTransition
        name="club-stage"
        default="none"
        share="club-stage"
        update={{ "club-answer": "club-flood", default: "none" }}
      >
        <header
          ref={element}
          className="club-member-stage"
          data-size={size}
          data-tone={tone}
          data-member-tour-target={view}
        >
          {size === "day" && <StageCover cover={cover} />}
          <div className="club-member-stage-top" data-back={Boolean(back) || undefined}>
            {back ? (
              <button type="button" className="club-member-back" onClick={back.onClick}>
                <ArrowLeft size={20} aria-hidden="true" />
                {back.label}
              </button>
            ) : (
              header
            )}
          </div>
          <div className="club-member-stage-inner">
            <div className="club-member-stage-title">
              <h1>{title}</h1>
              {intro && <p className="club-member-stage-intro">{intro}</p>}
            </div>
            {stage && <div className="club-member-stage-side">{stage}</div>}
            {aside && <div className="club-member-stage-aside">{aside}</div>}
          </div>
        </header>
      </ViewTransition>
      <div className="club-member-sheet">{children}</div>
    </>
  );
}

/** The stage as a bar with a name on it: on a phone a conversation needs the rest of the screen for itself. */
export function MemberBar({
  view,
  back,
  picture,
  title,
  aside,
  children,
}: {
  view: string;
  back: { label: string; onClick: () => void };
  picture?: ReactNode;
  title: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
}) {
  const element = useStage();
  return (
    <>
      <ViewTransition name="club-stage" default="none" share="club-stage">
        <header ref={element} className="club-member-stage" data-size="bar" data-member-tour-target={view}>
          <div className="club-member-stage-top" data-back>
            <button type="button" className="club-member-icon-button" aria-label={back.label} onClick={back.onClick}>
              <ArrowLeft size={22} aria-hidden="true" />
            </button>
            {picture}
            <h1>{title}</h1>
            {aside}
          </div>
        </header>
      </ViewTransition>
      <ViewTransition
        default="none"
        enter={{ "club-open": "club-panel", default: "none" }}
        exit={{ "club-close": "club-panel", default: "none" }}
      >
        <div className="club-member-room">{children}</div>
      </ViewTransition>
    </>
  );
}

/** Section of the sheet: a heading that says something, and at most one way on. */
export function MemberSection({
  title,
  action,
  children,
  className = "",
}: {
  title: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={("club-member-section " + className).trim()}>
      <div className="club-member-section-head">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
