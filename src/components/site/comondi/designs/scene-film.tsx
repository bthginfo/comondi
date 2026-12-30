"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { Film, filmPicture, type FilmSize, type FilmSource } from "./film";
import { useReducedMotion } from "./motion";

export interface FilmHandle {
  /** Position of the camera, 0 (first picture) to 1 (last picture). */
  seek: (progress: number) => void;
}

const signs = ["scroll", "wheel", "pointermove", "pointerdown", "touchstart", "keydown"] as const;

/**
 * Still picture first (it is in the document and paints with the page), then the camera move on a canvas above it. The
 * pictures of the move are only fetched once somebody does something on the page and the scene is near the screen.
 * Without JavaScript, with data saving or when a picture fails, the still stays.
 */
export function SceneFilm({
  source,
  ref,
  moving,
  poster = 0,
  priority = false,
  smallBelow = 760,
  className = "",
  alt = "",
  width,
  height,
}: {
  source: FilmSource;
  ref?: Ref<FilmHandle>;
  /** false: the scene changes from stop to stop without the way between them. */
  moving: boolean;
  /** Picture of the still. */
  poster?: number;
  priority?: boolean;
  /** Screens narrower than this get the pictures of the folder "small" (their own framing for phones). */
  smallBelow?: number;
  className?: string;
  alt?: string;
  /** Size of a large picture, so the page reserves the room. */
  width: number;
  height: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const film = useRef<Film | undefined>(undefined);
  const wanted = useRef(source.count > 1 ? poster / (source.count - 1) : 0);
  const reduced = useReducedMotion();
  const calm = !moving || reduced;
  const [ready, setReady] = useState(false);
  useImperativeHandle(
    ref,
    () => ({
      seek(progress) {
        wanted.current = progress;
        film.current?.seek(progress * (source.count - 1));
      },
    }),
    [source.count],
  );
  useEffect(() => {
    const element = canvas.current,
      area = box.current;
    if (!element || !area) return;
    const narrow = matchMedia(`(max-width: ${smallBelow - 1}px)`);
    const saving = Boolean((navigator as { connection?: { saveData?: boolean } }).connection?.saveData);
    let near = false,
      touched = window.scrollY > 0,
      started = false;
    const open = () => {
      film.current?.close();
      setReady(false);
      const size: FilmSize = narrow.matches ? "small" : "large";
      film.current = new Film(element, source, size, calm || saving, () => setReady(true));
      film.current.seek(wanted.current * (source.count - 1));
      film.current.start();
    };
    const begin = () => {
      if (started || !near || !touched) return;
      started = true;
      open();
    };
    const touch = () => {
      touched = true;
      for (const sign of signs) removeEventListener(sign, touch);
      begin();
    };
    for (const sign of signs) addEventListener(sign, touch, { passive: true });
    const observer = new IntersectionObserver(
      entries => {
        near = entries.at(-1)!.isIntersecting;
        begin();
      },
      { rootMargin: "80% 0px" },
    );
    observer.observe(area);
    const resize = () => started && open();
    narrow.addEventListener("change", resize);
    return () => {
      for (const sign of signs) removeEventListener(sign, touch);
      narrow.removeEventListener("change", resize);
      observer.disconnect();
      film.current?.close();
      film.current = undefined;
    };
  }, [source, calm, smallBelow]);
  return (
    <div ref={box} className={className} data-film="" data-film-ready={ready || undefined}>
      <picture>
        <source media={`(max-width: ${smallBelow - 1}px)`} srcSet={filmPicture(source, "small", poster)} />
        <img
          src={filmPicture(source, "large", poster)}
          alt={alt}
          width={width}
          height={height}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          decoding="async"
        />
      </picture>
      <canvas ref={canvas} aria-hidden="true" />
    </div>
  );
}
