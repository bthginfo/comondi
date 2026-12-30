import type { CoachKind, CoachLocale } from "./model";
import type { CoachSport } from "./sports";

/** Balls in picture units around their centre, lit from the upper left. Radius about 10, a figure is 46 wide. */
export function sportBall(sport: CoachSport, fill?: string) {
  const round = (r: number, color: string, edge: string, lines: string) =>
    `<circle r="${r}" fill="${color}"/>${lines}<circle r="${r}" fill="none" stroke="${edge}" stroke-width="1.3"/>
     <ellipse cx="${-r * 0.34}" cy="${-r * 0.42}" rx="${r * 0.36}" ry="${r * 0.24}" fill="#fff" opacity=".55" transform="rotate(-32 ${-r * 0.34} ${-r * 0.42})"/>`;
  switch (sport) {
    case "rugby":
      return `<path d="M-14 0Q-7.5-9 0-9T14 0Q7.5 9 0 9T-14 0Z" fill="${fill ?? "#fbf6e8"}" stroke="#5b4630" stroke-width="1.3"/>
        <path d="M-10.4-3.6Q-8.8 0-10.4 3.6M10.4-3.6Q8.8 0 10.4 3.6" fill="none" stroke="#c23b3b" stroke-width="2"/>
        <path d="M-5 0H5M-3-1.8v3.6M0-1.8v3.6M3-1.8v3.6" stroke="#5b4630" stroke-width="1.1" stroke-linecap="round"/>
        <path d="M-9.5-4.4Q-5-7 1-7.2" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".75"/>`;
    case "american-football":
      return `<path d="M-14.5 0Q-6-9 0-9T14.5 0Q6 9 0 9T-14.5 0Z" fill="${fill ?? "#8d4a2b"}" stroke="#3d2116" stroke-width="1.3"/>
        <path d="M-9.6-5Q-7.8 0-9.6 5M9.6-5Q7.8 0 9.6 5" fill="none" stroke="#fdf6e6" stroke-width="1.8"/>
        <path d="M-4.6 0H4.6M-3-2v4M0-2v4M3-2v4" stroke="#fdf6e6" stroke-width="1.2" stroke-linecap="round"/>
        <path d="M-9-4.6Q-4-7.4 1-7.4" fill="none" stroke="#e7a17c" stroke-width="1.5" stroke-linecap="round" opacity=".7"/>`;
    case "ice-hockey":
      return `<path d="M-10.5-1.6v4.2a10.5 4.9 0 0 0 21 0v-4.2" fill="#10171f"/><ellipse cy="-1.6" rx="10.5" ry="4.9" fill="${fill ?? "#2b3642"}" stroke="#070b10" stroke-width="1"/>
        <ellipse cx="-2.4" cy="-2.8" rx="4.8" ry="1.4" fill="#fff" opacity=".28"/>`;
    case "badminton":
      return `<path d="M-13-7.4L3.4-4.6V4.6L-13 7.4Z" fill="#fff" stroke="#69747e" stroke-width="1.1" stroke-linejoin="round"/>
        <path d="M-12.6-3.6L3-2M-12.8 0H3M-12.6 3.6L3 2M-7-6.3V6.3M-2-5.4V5.4" stroke="#a8b3bb" stroke-width=".9"/>
        <path d="M3-5a5 5 0 0 1 0 10Z" fill="${fill ?? "#f1e3c2"}" stroke="#69747e" stroke-width="1.1"/><path d="M3-5V5" stroke="#c9343c" stroke-width="1.8"/>`;
    case "football":
    case "futsal":
      return round(
        10,
        fill ?? "#fff",
        "#27313a",
        `<path d="M0-4.2L4-1.3 2.5 3.4H-2.5L-4-1.3Z" fill="#1b242c"/><path d="M0-4.2V-8.6M4-1.3L8.4-3M2.5 3.4L5.4 7.4M-2.5 3.4L-5.4 7.4M-4-1.3L-8.4-3" stroke="#1b242c" stroke-width="1.3"/>
         <path d="M-3.4-9.4H3.4L0-7.4ZM9.4-4.6L10 .8 7.4-2ZM7.4 7L2.8 9.6 4.4 6.2ZM-7.4 7L-2.8 9.6-4.4 6.2ZM-9.4-4.6L-10 .8-7.4-2Z" fill="#1b242c"/>`,
      );
    case "basketball":
      return round(
        10.8,
        fill ?? "#e97a2c",
        "#5a2a10",
        '<path d="M-10.6 0H10.6M0-10.6V10.6M-7.4-7.6Q-1.8 0-7.4 7.6M7.4-7.6Q1.8 0 7.4 7.6" fill="none" stroke="#5a2a10" stroke-width="1.25"/>',
      );
    case "tennis":
      return round(
        8,
        fill ?? "#dcef4a",
        "#6d7d12",
        '<path d="M-5.6-5.6Q-.6 0-5.6 5.6M5.6-5.6Q.6 0 5.6 5.6" fill="none" stroke="#fff" stroke-width="1.4"/>',
      );
    case "table-tennis":
      return round(6.6, fill ?? "#fff", "#5d6972", "");
    case "field-hockey":
      return round(
        6.8,
        fill ?? "#fff",
        "#4e5a64",
        '<path d="M-2 2.4h.1M1.6 3h.1M3.4 0h.1" stroke="#b8c2c9" stroke-width="1.4" stroke-linecap="round"/>',
      );
    case "volleyball":
      return round(
        10.4,
        fill ?? "#f7d23e",
        "#27406b",
        '<path d="M-9.9-3Q-2-5.6 3.6-9.7A10.4 10.4 0 0 0-9.9-3ZM10 2.6Q2.4-.6-1-7.4M-4.4 9.4Q-3 1.4 3.6-2.2M9.4 4.6Q3.6 9.4-4.4 9.4" fill="#2a5db0" fill-opacity=".95" stroke="#27406b" stroke-width="1"/>',
      );
    case "handball":
      return round(
        9.6,
        fill ?? "#f0f3f5",
        "#2b3a48",
        '<path d="M-9-3Q0-6 9-3M-9 3.4Q0 7 9 3.4M-3.4-9Q-6 0-3.4 9M3.4-9Q6 0 3.4 9" fill="none" stroke="#d0432f" stroke-width="1.7"/>',
      );
  }
}

/** The ball in one colour, for the chalk board and for paper. */
export function plainBall(sport: CoachSport, ink: string, ground: string) {
  const seam = (path: string) =>
    `<path d="${path}" fill="none" stroke="${ground}" stroke-width="1.5" stroke-linecap="round"/>`;
  switch (sport) {
    case "rugby":
    case "american-football":
      return `<path d="M-14 0Q-7-9 0-9T14 0Q7 9 0 9T-14 0Z" fill="${ink}"/>${seam("M-5 0H5M-3-2v4M0-2v4M3-2v4")}`;
    case "ice-hockey":
      return `<path d="M-10-2.4v4.8a10 4.4 0 0 0 20 0v-4.8a10 4.4 0 0 0-20 0Z" fill="${ink}"/>`;
    case "badminton":
      return `<path d="M-13-7.4L3.4-4.6V4.6L-13 7.4Z" fill="none" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round"/><path d="M-13 0H3M3.4-5a5 5 0 0 1 0 10Z" fill="${ink}" stroke="${ink}" stroke-width="1.2"/>`;
    default:
      return `<circle r="${["tennis", "table-tennis", "field-hockey"].includes(sport) ? 6.6 : 8.4}" fill="${ink}"/>${sport === "football" || sport === "futsal" ? `<path d="M0-3.6L3.5-1 2.2 3H-2.2L-3.5-1Z" fill="${ground}"/>` : sport === "basketball" ? seam("M-8 0H8M0-8V8") : ""}`;
  }
}

/** Words on the marker of a set piece. */
export const sportStandard: Partial<Record<CoachKind, readonly [de: string, en: string]>> = {
  ruck: ["Ruck", "Ruck"],
  scrum: ["Gedränge", "Scrum"],
  lineout: ["Gasse", "Lineout"],
  corner: ["Ecke", "Corner"],
  "free-kick": ["Freistoß", "Free kick"],
  penalty: ["Penalty", "Penalty"],
  faceoff: ["Bully", "Face-off"],
  "power-play": ["Überzahl", "Power play"],
  inbound: ["Einwurf", "Inbound"],
  "free-throw": ["Freiwurf", "Free throw"],
  block: ["Block", "Block"],
  serve: ["Aufschlag", "Serve"],
  return: ["Return", "Return"],
  snap: ["Snap", "Snap"],
  "first-down": ["First Down", "First down"],
};
export function standardName(kind: CoachKind, sport: CoachSport, locale: CoachLocale) {
  const name = sportStandard[kind];
  if (!name) return "";
  // A penalty has its own word in German, depending on the game.
  if (kind === "penalty" && locale === "de")
    return sport === "handball" ? "7 Meter" : sport === "field-hockey" ? "Siebenmeter" : "Elfmeter";
  return name[locale === "de" ? 0 : 1];
}
