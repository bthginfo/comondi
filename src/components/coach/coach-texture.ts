"use client";

import { useEffect, useState } from "react";
import type { CoachPitch } from "@/lib/coach/model";
import type { CoachSport } from "@/lib/coach/sports";
import { coachGround, type CoachLook, type CoachMaterial } from "@/lib/coach/surface";

/**
 * What the ground is made of, drawn once per material in the browser: blades of grass, specks of clay, scratches on
 * ice. A tile repeats without a seam, is 256 units wide and only lightens or darkens what lies below it.
 */
const size = 256;
type Grain = "grass" | "turf" | "clay" | "ice" | "smooth" | "slate";
const grains: Partial<Record<CoachMaterial, Grain>> = {
  grass: "grass",
  turf: "turf",
  clay: "clay",
  ice: "ice",
  vinyl: "smooth",
  parquet: "smooth",
  mat: "smooth",
  table: "smooth",
  slate: "slate",
};

/** The same tile on every visit: a small generator with a fixed start instead of Math.random. */
function dice(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

type Pen = CanvasRenderingContext2D;
/** Everything that crosses an edge is drawn again on the other side. */
function around(x: number, y: number, reach: number, draw: (x: number, y: number) => void) {
  const xs = [x, ...(x < reach ? [x + size] : []), ...(x > size - reach ? [x - size] : [])];
  const ys = [y, ...(y < reach ? [y + size] : []), ...(y > size - reach ? [y - size] : [])];
  for (const px of xs) for (const py of ys) draw(px, py);
}

const painters: Record<Grain, (pen: Pen, random: () => number) => void> = {
  grass(pen, random) {
    pen.lineCap = "round";
    // Soft patches first, then blades: dark ones in the shade, light ones in the sun.
    for (let index = 0; index < 26; index++) {
      const radius = 24 + random() * 46;
      const light = random() > 0.5;
      const strength = 0.02 + random() * 0.03;
      around(random() * size, random() * size, radius, (x, y) => {
        const glow = pen.createRadialGradient(x, y, 0, x, y, radius);
        glow.addColorStop(0, light ? `rgba(236,255,190,${strength})` : `rgba(4,30,10,${strength})`);
        glow.addColorStop(1, light ? "rgba(236,255,190,0)" : "rgba(4,30,10,0)");
        pen.fillStyle = glow;
        pen.fillRect(x - radius, y - radius, radius * 2, radius * 2);
      });
    }
    for (let index = 0; index < 5200; index++) {
      const light = random() > 0.52;
      const length = 2.2 + random() * 4.2;
      const lean = (random() - 0.5) * 2.6;
      pen.strokeStyle = light
        ? `rgba(226,255,176,${0.05 + random() * 0.09})`
        : `rgba(3,28,9,${0.07 + random() * 0.13})`;
      pen.lineWidth = 0.45 + random() * 0.5;
      around(random() * size, random() * size, 8, (x, y) => {
        pen.beginPath();
        pen.moveTo(x, y);
        pen.quadraticCurveTo(x + lean * 0.3, y - length * 0.6, x + lean, y - length);
        pen.stroke();
      });
    }
  },
  turf(pen, random) {
    for (let index = 0; index < 4200; index++) {
      pen.fillStyle =
        random() > 0.5 ? `rgba(255,255,255,${0.03 + random() * 0.06})` : `rgba(0,18,40,${0.05 + random() * 0.09})`;
      around(random() * size, random() * size, 2, (x, y) => pen.fillRect(x, y, 0.8, 0.8 + random() * 0.8));
    }
  },
  clay(pen, random) {
    for (let index = 0; index < 34; index++) {
      const wide = 18 + random() * 44;
      const strength = 0.02 + random() * 0.035;
      around(random() * size, random() * size, wide, (x, y) => {
        const glow = pen.createRadialGradient(x, y, 0, x, y, wide);
        glow.addColorStop(0, `rgba(${index % 2 ? "255,222,190" : "90,26,8"},${strength})`);
        glow.addColorStop(1, `rgba(${index % 2 ? "255,222,190" : "90,26,8"},0)`);
        pen.fillStyle = glow;
        pen.fillRect(x - wide, y - wide, wide * 2, wide * 2);
      });
    }
    for (let index = 0; index < 5200; index++) {
      const dot = 0.35 + random() * 0.75;
      pen.fillStyle =
        random() > 0.45 ? `rgba(255,226,198,${0.07 + random() * 0.13})` : `rgba(88,28,10,${0.09 + random() * 0.16})`;
      around(random() * size, random() * size, 2, (x, y) => pen.fillRect(x, y, dot, dot));
    }
  },
  ice(pen, random) {
    pen.lineCap = "round";
    for (let index = 0; index < 110; index++) {
      const length = 14 + random() * 62;
      const angle = random() * Math.PI * 2;
      const bend = (random() - 0.5) * 22;
      pen.strokeStyle =
        random() > 0.4 ? `rgba(96,140,168,${0.06 + random() * 0.1})` : `rgba(255,255,255,${0.2 + random() * 0.3})`;
      pen.lineWidth = 0.35 + random() * 0.5;
      const [dx, dy] = [Math.cos(angle) * length, Math.sin(angle) * length];
      around(random() * size, random() * size, 80, (x, y) => {
        pen.beginPath();
        pen.moveTo(x, y);
        pen.quadraticCurveTo(x + dx / 2 - dy * (bend / 60), y + dy / 2 + dx * (bend / 60), x + dx, y + dy);
        pen.stroke();
      });
    }
  },
  smooth(pen, random) {
    for (let index = 0; index < 2600; index++) {
      pen.fillStyle =
        random() > 0.5 ? `rgba(255,255,255,${0.02 + random() * 0.045})` : `rgba(0,0,0,${0.025 + random() * 0.05})`;
      around(random() * size, random() * size, 2, (x, y) => pen.fillRect(x, y, 0.7, 0.7));
    }
  },
  slate(pen, random) {
    // Yesterday's chalk, wiped away.
    pen.lineCap = "round";
    for (let index = 0; index < 20; index++) {
      const length = 60 + random() * 110;
      const angle = -0.35 + random() * 0.5;
      pen.strokeStyle = `rgba(224,238,232,${0.008 + random() * 0.014})`;
      pen.lineWidth = 12 + random() * 22;
      const [dx, dy] = [Math.cos(angle) * length, Math.sin(angle) * length];
      around(random() * size, random() * size, 190, (x, y) => {
        pen.beginPath();
        pen.moveTo(x, y);
        pen.quadraticCurveTo(x + dx / 2, y + dy / 2 + 12, x + dx, y + dy);
        pen.stroke();
      });
    }
    for (let index = 0; index < 2400; index++) {
      pen.fillStyle =
        random() > 0.35 ? `rgba(236,246,240,${0.02 + random() * 0.05})` : `rgba(0,0,0,${0.05 + random() * 0.08})`;
      around(random() * size, random() * size, 2, (x, y) => pen.fillRect(x, y, 0.8, 0.8));
    }
  },
};

function paint(grain: Grain, density: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size * density;
  const pen = canvas.getContext("2d");
  if (!pen) return null;
  pen.scale(density, density);
  painters[grain](pen, dice(77 + grain.length));
  return canvas;
}

const tiles = new Map<Grain, Promise<string | undefined>>();
function tile(grain: Grain) {
  let address = tiles.get(grain);
  if (!address) {
    address = new Promise(resolve => {
      const canvas = paint(grain, Math.min(2, Math.max(1, Math.round(window.devicePixelRatio || 1))));
      if (!canvas) resolve(undefined);
      else canvas.toBlob(blob => resolve(blob ? URL.createObjectURL(blob) : undefined), "image/png");
    });
    tiles.set(grain, address);
  }
  return address;
}

export function coachGrain(sport: CoachSport, pitch: CoachPitch, look: CoachLook): Grain | undefined {
  return grains[coachGround(sport, pitch, look).material];
}

/** Address of the tile once the browser has a free moment; until then the ground is simply smooth. */
export function useCoachTexture(sport: CoachSport, pitch: CoachPitch, look: CoachLook, wanted = true) {
  const grain = wanted ? coachGrain(sport, pitch, look) : undefined;
  const [texture, setTexture] = useState<{ grain: Grain; address: string }>();
  useEffect(() => {
    if (!grain) return;
    let current = true;
    const load = () =>
      void tile(grain).then(address => {
        if (current && address) setTexture({ grain, address });
      });
    const idle = "requestIdleCallback" in window ? window.requestIdleCallback(load, { timeout: 600 }) : undefined;
    const timer = idle === undefined ? window.setTimeout(load, 60) : undefined;
    return () => {
      current = false;
      if (idle !== undefined) window.cancelIdleCallback(idle);
      window.clearTimeout(timer);
    };
  }, [grain]);
  return texture && texture.grain === grain ? texture.address : undefined;
}

/** The same tile as text, for a file that has to work on its own. */
export function coachTextureData(sport: CoachSport, pitch: CoachPitch, look: CoachLook) {
  const grain = coachGrain(sport, pitch, look);
  return grain ? paint(grain, 1)?.toDataURL("image/png") : undefined;
}
