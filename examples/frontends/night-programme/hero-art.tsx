"use client";

import { useEffect, useRef, useState } from "react";
import type { ProjectHeroArtProps } from "@/components/site/project-hero-art-props";

const rhythms = [
  { de: "Puls", en: "Pulse", duration: 680, turns: [0, 38, 33], times: [0, 0.52, 1] },
  { de: "Synkope", en: "Syncopation", duration: 920, turns: [0, 27, 27, 70, 66], times: [0, 0.18, 0.55, 0.83, 1] },
  { de: "Wirbel", en: "Roll", duration: 1100, turns: [0, 24, 76, 161, 197], times: [0, 0.2, 0.41, 0.7, 1] },
];

export function ProjectHeroArt({ section, language, editable }: ProjectHeroArtProps) {
  // A replacement photograph keeps its own framing and editing controls.
  if (section.id !== "nf-auftakt" || !section.content.image?.src.endsWith("/media/example/signalpressung.webp"))
    return null;
  return <OpticalScore en={language === "en"} editable={editable} />;
}

function OpticalScore({ en, editable }: { en: boolean; editable: boolean }) {
  const [selected, setSelected] = useState(0);
  const [strikes, setStrikes] = useState(0);
  const pad = useRef<HTMLButtonElement>(null);
  const motion = useRef<Animation | null>(null);
  const disc = useRef<HTMLImageElement | null>(null);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const stop = () => motion.current?.cancel();
    preference.addEventListener("change", stop);
    return () => {
      preference.removeEventListener("change", stop);
      stop();
      disc.current?.style.removeProperty("transform");
    };
  }, []);
  const label = (index: number) => (en ? rhythms[index].en : rhythms[index].de);
  const caption = en ? "Silent score" : "Lautlose Partitur";
  const strikeLabel = en ? "Tap the record" : "Platte anschlagen";
  function strike(index: number) {
    const image = pad.current?.closest("figure")?.querySelector<HTMLImageElement>(".ws-showcase-image img");
    if (!image) return;
    disc.current = image;
    // Start an interrupting strike at the currently painted angle, including partial gestures.
    const transform = getComputedStyle(image).transform;
    const matrix = transform === "none" ? null : new DOMMatrixReadOnly(transform);
    const angle = matrix ? (Math.atan2(matrix.b, matrix.a) * 180) / Math.PI : 0;
    motion.current?.cancel();
    const rhythm = rhythms[index];
    const finish = angle + rhythm.turns[rhythm.turns.length - 1];
    image.style.transform = "rotate(" + finish + "deg)";
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && typeof image.animate === "function") {
      motion.current = image.animate(
        rhythm.turns.map((turn, step) => ({
          transform: "rotate(" + (angle + turn) + "deg)",
          offset: rhythm.times[step],
          easing: "cubic-bezier(.23,.8,.25,1)",
        })),
        { duration: rhythm.duration, iterations: 1 },
      );
    }
    setSelected(index);
    setStrikes(previous => previous + 1);
  }
  return (
    <div className="nf-score">
      {!editable && (
        <button
          ref={pad}
          type="button"
          className="nf-record-pad"
          aria-label={strikeLabel + " · " + label(selected) + " · " + caption}
          onClick={() => strike(selected)}
        >
          <span aria-hidden="true" className="nf-stamp">
            ↻
          </span>
        </button>
      )}
      <div className="nf-instrument" role={editable ? undefined : "group"} aria-label={editable ? undefined : caption}>
        <span className="nf-instrument-name">{caption}</span>
        <div className="nf-rhythms">
          {rhythms.map((rhythm, index) =>
            editable ? (
              <span className="nf-key" data-active={index === selected} key={rhythm.de}>
                {label(index)}
              </span>
            ) : (
              <button
                className="nf-key"
                type="button"
                key={rhythm.de}
                aria-pressed={index === selected}
                onClick={() => strike(index)}
              >
                {label(index)}
              </button>
            ),
          )}
        </div>
      </div>
      {!editable && (
        <span className="ws-visual-sr-only" role="status">
          {strikes ? (en ? "Strike " : "Anschlag ") + strikes + " · " + label(selected) : ""}
        </span>
      )}
    </div>
  );
}
