import { contrast, hexToOklch, isHexColor, normalizeHex, oklchToHex } from "../cms-accent";

/** What a team wears on the board. */
export interface CoachShirt {
  body: string;
  sleeve: string;
  /** Number on the back. */
  ink: string;
  /** Outline, so a shirt stands out from its ground. */
  edge: string;
  /** Hoops tell the other team apart without relying on colour. */
  hoop?: string;
}
export interface CoachKit {
  own: CoachShirt;
  rival: CoachShirt;
  keeper: CoachShirt;
}
/** The two colours of the website. */
export interface CoachBrand {
  primary?: string;
  accent?: string;
}

/** Distance of two colours as the eye sees it (OKLab). */
function difference(first: string, second: string) {
  const [a, b] = [first, second].map(color => {
    const { l, c, h } = hexToOklch(color);
    const angle = (h * Math.PI) / 180;
    return [l, c * Math.cos(angle), c * Math.sin(angle)];
  });
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}
const ink = (body: string, wish?: string) => {
  if (wish && contrast(body, wish) >= 4.5) return wish;
  return contrast(body, "#ffffff") >= contrast(body, "#10181c") ? "#ffffff" : "#10181c";
};
/** A darker tone of the same cloth. */
function shade(color: string, amount: number) {
  const { l, c, h } = hexToOklch(color);
  return oklchToHex({ l: Math.max(0.08, l - amount), c: c * 0.92, h });
}

function shirt(body: string, sleeve: string, number?: string, hoop?: string): CoachShirt {
  return {
    body,
    sleeve,
    ink: ink(body, number),
    edge: shade(body, hexToOklch(body).l > 0.8 ? 0.42 : 0.24),
    ...(hoop && { hoop }),
  };
}

/** Away shirts, in the order in which a second colour is usually picked. */
const away = [
  { body: "#ffffff", trim: "#c9343c" },
  { body: "#d5303a", trim: "#ffffff" },
  { body: "#1f56c4", trim: "#ffffff" },
  { body: "#23282f", trim: "#ffffff" },
  { body: "#f2c230", trim: "#23282f" },
  { body: "#f07a28", trim: "#ffffff" },
];
const gloves = ["#c8e83a", "#ff8a1f", "#2fc5c9", "#e14ba0"];

/**
 * Home shirts in the colours of the club. Of its two colours the one that stands out from the ground becomes the shirt,
 * the other one its sleeves and number. Pale or very dark brands still give a shirt that can be seen from the bench.
 */
export function coachKit(brand: CoachBrand | undefined, ground: string): CoachKit {
  const colors = [brand?.primary, brand?.accent].filter(isHexColor).map(normalizeHex);
  const [first, second] = colors.length ? colors : ["#1f56c4", "#ffffff"];
  const visible = [first, ...(second ? [second] : [])].map(color => ({ color, gap: difference(color, ground) }));
  visible.sort((a, b) => b.gap - a.gap);
  let body = visible[0].color;
  // Neither colour is visible on this ground: a white shirt with the club colour on sleeves and number.
  if (visible[0].gap < 0.2) body = hexToOklch(ground).l > 0.7 ? "#17212b" : "#ffffff";
  const partner = visible.map(entry => entry.color).find(color => color !== body && difference(color, body) > 0.16);
  const own = shirt(body, partner ?? (hexToOklch(body).l > 0.62 ? shade(body, 0.2) : "#ffffff"), partner);
  const ranked = away
    .map((entry, index) => ({
      ...entry,
      score:
        Math.min(difference(entry.body, body), 0.55) + Math.min(difference(entry.body, ground), 0.34) - index * 0.012,
    }))
    .sort((a, b) => b.score - a.score);
  const { body: other, trim } = ranked[0];
  const rival = shirt(other, trim, undefined, difference(trim, other) > 0.3 ? trim : shade(other, 0.2));
  const keeperBody = gloves
    .map(color => ({
      color,
      gap: Math.min(difference(color, body), difference(color, other), difference(color, ground)),
    }))
    .sort((a, b) => b.gap - a.gap)[0].color;
  return { own, rival, keeper: shirt(keeperBody, shade(keeperBody, 0.16)) };
}

/** A shirt in a colour chosen for one player. */
export const shirtOf = (color: string, hoops: boolean): CoachShirt =>
  shirt(color, shade(color, 0.16), undefined, hoops ? shade(color, 0.2) : undefined);
