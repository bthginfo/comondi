"use client";

import { useId, useMemo, useRef, useState } from "react";
import { ArrowUpRight, Mountain } from "lucide-react";
import type { ContentItem } from "@/lib/types";
import { safeLink } from "@/lib/safe-links";
import type { ProjectHeroArtProps } from "@/components/site/project-hero-art-props";

type Point = { x: number; y: number };
type Station = { item: ContentItem; marker?: Point; altitude?: number; trail: Point[] };

function altitude(note: string) {
  const match = note.match(/(?:^|\s)(\d{1,2}(?:[.\u202f ]\d{3})+|\d{2,5})\s*m\b/i);
  return match ? Number(match[1].replace(/[.\u202f ]/g, "")) : undefined;
}

function profile(items: ContentItem[]) {
  const segments = items.map(item => {
    const samples = (item.details || []).flatMap(note => {
      const height = altitude(note);
      return height === undefined ? [] : [{ note, height }];
    });
    const distance = Number(item.meta?.match(/(\d+(?:[,.]\d+)?)\s*km\b/i)?.[1].replace(",", "."));
    return { item, samples, distance };
  });
  const heights = segments.flatMap(s => s.samples.map(p => p.height));
  const canDraw = segments.length > 0 && segments.every(s => s.samples.length > 0) && heights.length > 1;
  const weighted = segments.every(s => s.distance > 0);
  const length = weighted ? segments.reduce((sum, s) => sum + s.distance, 0) : segments.length;
  const high = Math.max(...heights);
  const low = Math.min(...heights);
  let position = 0;
  const stations: Station[] = segments.map(({ item, samples, distance }) => {
    const span = weighted ? distance : 1;
    const trail = canDraw
      ? samples.map((point, index) => ({
          x: 4 + (92 * (position + span * (samples.length === 1 ? 0.5 : index / (samples.length - 1)))) / length,
          y: 81 - (62 * (point.height - low)) / Math.max(1, high - low),
        }))
      : [];
    position += span;
    const match = samples.findIndex(p => p.note.toLocaleLowerCase().includes(item.title.trim().toLocaleLowerCase()));
    const index = match < 0 ? Math.floor(samples.length / 2) : match;
    return { item, trail, marker: trail[index], altitude: samples[index]?.height };
  });
  return { stations, canDraw, low, high };
}

const line = (points: Point[]) => points.map((p, index) => (index ? "L" : "M") + p.x + " " + p.y).join(" ");

export function ProjectHeroArt({ section, pageSections, language, editable }: ProjectHeroArtProps) {
  const en = language === "en";
  const titleId = useId();
  const regionId = useId();
  const fillId = useId();
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const [selected, setSelected] = useState<string>();
  const stage = pageSections.find(s => s.id === "grat-wegpunkte" && s.type === "project-stage" && s.visible);
  const { stations, canDraw, low, high } = useMemo(
    () => profile((stage?.content.items || []).filter(item => item.title?.trim())),
    [stage?.content.items],
  );
  if (section.id !== "grat-auftakt" || !section.content.image?.src || stations.length === 0) return null;

  const activeIndex = Math.max(
    0,
    stations.findIndex(s => s.item.id === selected),
  );
  const active = stations[activeIndex];
  const trail = stations.flatMap(s => s.trail);
  const outline = line(trail);
  const closeMarkers = stations.some(
    ({ marker }, index) =>
      marker &&
      stations
        .slice(0, index)
        .some(
          ({ marker: previous }) =>
            previous && Math.abs(marker.x - previous.x) < 13 && Math.abs(marker.y - previous.y) < 24,
        ),
  );
  const pins = canDraw && stations.length <= 5 && !closeMarkers;
  const href = active.item.href?.trim();
  const formatter = new Intl.NumberFormat(en ? "en" : "de");
  return (
    <section className="grat-instrument" aria-labelledby={titleId}>
      <div className="grat-instrument-head">
        <h2 id={titleId}>
          <Mountain size={15} aria-hidden="true" />
          {canDraw ? (en ? "Elevation profile" : "Höhenprofil") : en ? "Waypoints" : "Wegpunkte"}
        </h2>
        {canDraw && <span>{en ? "Schematic" : "Schematisch"}</span>}
      </div>
      {canDraw && (
        <div className="grat-diagram">
          <div className="grat-altitudes" aria-hidden="true">
            <span>{formatter.format(high)} m</span>
            <span>{formatter.format(low)} m</span>
          </div>
          <div className="grat-trace">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <pattern id={fillId} width="3" height="14" patternUnits="userSpaceOnUse">
                  <path d="M0 14 L3 0" className="grat-hatch" vectorEffect="non-scaling-stroke" />
                </pattern>
              </defs>
              {[19, 50, 81].map(y => (
                <path key={y} d={`M0 ${y} H100`} className="grat-gridline" vectorEffect="non-scaling-stroke" />
              ))}
              <path
                d={outline + " L" + trail[trail.length - 1].x + " 95 L" + trail[0].x + " 95 Z"}
                fill={`url(#${fillId})`}
              />
              <path d={outline} className="grat-ridgeline" vectorEffect="non-scaling-stroke" />
              <path d={line(active.trail)} className="grat-currentline" vectorEffect="non-scaling-stroke" />
            </svg>
            {pins && (
              <div role="group" aria-labelledby={titleId} className="grat-pins">
                {stations.map((s, i) => (
                  <button
                    type="button"
                    key={s.item.id}
                    ref={node => {
                      buttons.current[i] = node;
                    }}
                    style={{ left: s.marker!.x + "%", top: s.marker!.y + "%" }}
                    aria-label={
                      (en ? "Stage " : "Etappe ") +
                      (i + 1) +
                      " · " +
                      s.item.title +
                      (s.altitude !== undefined ? " · " + formatter.format(s.altitude) + " m" : "")
                    }
                    aria-pressed={i === activeIndex}
                    aria-controls={regionId}
                    onPointerEnter={event => {
                      if (event.pointerType === "mouse") setSelected(s.item.id);
                    }}
                    onFocus={() => setSelected(s.item.id)}
                    onClick={() => setSelected(s.item.id)}
                    onKeyDown={event => {
                      let target = i;
                      if (event.key === "ArrowRight") target = (i + 1) % stations.length;
                      else if (event.key === "ArrowLeft") target = (i + stations.length - 1) % stations.length;
                      else if (event.key === "Home") target = 0;
                      else if (event.key === "End") target = stations.length - 1;
                      else return;
                      event.preventDefault();
                      buttons.current[target]?.focus();
                    }}
                  >
                    <span>{i + 1}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      {!pins && (
        <select
          className="grat-picker"
          aria-labelledby={titleId}
          value={active.item.id}
          onChange={event => setSelected(event.target.value)}
        >
          {stations.map(s => (
            <option key={s.item.id} value={s.item.id}>
              {s.item.title}
            </option>
          ))}
        </select>
      )}
      <div className="grat-station" id={regionId}>
        <div>
          <span className="grat-station-index">
            {en ? "Stage" : "Etappe"} {String(activeIndex + 1).padStart(2, "0")} /{" "}
            {String(stations.length).padStart(2, "0")}
          </span>
          <strong>{active.item.title}</strong>
        </div>
        {href && safeLink(href) && !editable && (
          <a
            href={href}
            aria-label={(active.item.label || (en ? "Open stage" : "Etappe öffnen")) + " · " + active.item.title}
          >
            <span>{active.item.label || (en ? "Open stage" : "Etappe öffnen")}</span>
            <ArrowUpRight size={18} aria-hidden="true" />
          </a>
        )}
      </div>
    </section>
  );
}
