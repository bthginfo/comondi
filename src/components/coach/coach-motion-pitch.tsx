"use client";

import { useMemo } from "react";
import type { ComponentPropsWithoutRef } from "react";
import { frameAt, type CoachPlay } from "@/lib/coach/model";
import { coachView } from "@/lib/coach/view";
import board from "./board.module.css";
import type { CoachClock } from "./coach-playback";
import { CoachStage } from "./coach-stage";
import type { CoachLocale } from "./coach-ui";

type Props = Omit<ComponentPropsWithoutRef<"div">, "children" | "dangerouslySetInnerHTML"> & {
  play: CoachPlay;
  /** Point in time; with a `clock` the figures follow that instead, without drawing this component again. */
  time: number;
  clock?: CoachClock;
  locale: CoachLocale;
  /** The picture gets the proportions of the field. */
  fitField?: boolean;
};

const near = { top: 6, right: 6, bottom: 6, left: 6 };

/** A play in motion as a picture of its own, for examples inside other pages. */
export function CoachMotionPitch({ play, time, clock, locale, fitField, className, style, ...props }: Props) {
  const ratio = useMemo(() => {
    const { frame } = coachView(play);
    return fitField ? frame.width / frame.height : 1000 / 620;
  }, [fitField, play]);
  return (
    <div
      className={[board.motion, className].filter(Boolean).join(" ")}
      style={{ aspectRatio: ratio.toFixed(3), ...style }}
      {...props}
    >
      <CoachStage
        play={play}
        index={frameAt(play, time)}
        moving
        time={time}
        clock={clock}
        inset={near}
        figure={1.16}
        locale={locale}
      />
    </div>
  );
}
