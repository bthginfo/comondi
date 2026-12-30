"use client";

import type { CSSProperties } from "react";
import data from "./parts.json";
import s from "./run.module.css";

export interface PartData {
  /** Width of the picture in marbles, and its width : height. */
  units: number;
  ratio: number;
  size: number[];
  /** Way of the marbles, x and y in 1/5000 of the width. */
  way: number[];
  /** Where the two marbles stand in the still picture (share of the way; the red one first). */
  rest: number[];
  /** Per cover: the stretches of the way on which it stands in front of a marble. */
  covers: number[][][];
  rings?: boolean;
  still?: number[];
  mover?: { x: number; y: number; angles: number[]; span: number[] };
}
export type PartName = "start" | "ordnung" | "schleife" | "wippe" | "licht" | "ziel" | "halt" | "lauf" | "rueck";
export const parts = data as unknown as Record<PartName, PartData>;
export const media = (name: string) => `/comondi/kugelbahn/${name}.webp`;

/** The part of the run for a field of work: sorted lanes, the loop of the logo, the seesaw, the light tunnel. */
export const stations: PartName[] = ["ordnung", "schleife", "wippe", "licht"];
export const grounds = ["rose", "tomato", "pink", "wine"] as const;
export type Ground = (typeof grounds)[number];

/**
 * A rendered part of the run. The wall is not in the picture: its colour is the colour of the section. The still
 * picture shows both marbles; as soon as the page lets them roll (run.ts), they leave the picture.
 */
export function Part({
  name,
  priority = false,
  sizes = "(max-width: 900px) 100vw, 56vw",
  className = "",
}: {
  name: PartName;
  priority?: boolean;
  sizes?: string;
  className?: string;
}) {
  const part = parts[name];
  if (!part) return null;
  const small = { start: 1000, ziel: 900, lauf: 900, rueck: 900, halt: 480 }[name as string] ?? 720;
  const picture = (file: string, extra = "", style?: CSSProperties) => (
    <img
      src={media(file)}
      srcSet={`${media(`${file}-s`)} ${small}w, ${media(file)} ${part.size[0]}w`}
      sizes={sizes}
      width={part.size[0]}
      height={part.size[1]}
      alt=""
      className={`${s.picture} ${extra}`}
      style={style}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
    />
  );
  return (
    <div
      className={`${s.part} ${className}`}
      data-kb-part={name}
      aria-hidden="true"
      style={{ "--ratio": part.ratio, "--units": part.units } as CSSProperties}
    >
      {name === "licht" ? (
        <>
          {picture("licht-aus", s.dark)}
          {picture("licht", s.lit)}
        </>
      ) : (
        picture(name)
      )}
      {part.mover &&
        picture("wippe-balken", s.beam, {
          transformOrigin: `${part.mover.x * 100}% ${part.mover.y * 100}%`,
          rotate: `${part.mover.angles[0]}deg`,
        })}
      {part.still && (
        <img
          src={media(`${name}-ruhe`)}
          alt=""
          className={`${s.picture} ${s.rest}`}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          style={{
            left: `${part.still[0] * 100}%`,
            top: `${part.still[1] * 100}%`,
            width: `${part.still[2] * 100}%`,
            height: `${part.still[3] * 100}%`,
          }}
        />
      )}
    </div>
  );
}

/** A point the pipe leads through; "in" and "out" are the mouths of a stretch behind the wall. */
export const Via = ({ className, kind = "" }: { className: string; kind?: "" | "in" | "out" }) => (
  <i className={`${s.via} ${className}`} data-kb-via={kind} aria-hidden="true" />
);
