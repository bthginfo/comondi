import type { BusinessSettings } from "@/lib/business/settings";
import type { Place } from "./sheets";

/** One piece of text on the page: where it starts (from the lower left corner, in points), how wide and how high. */
export interface PagePiece {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
}
/** A place on the page in percent of its size, measured from the upper left corner. */
export interface PagePlace {
  place: Place;
  left: number;
  top: number;
  width: number;
  height: number;
}

export const PAGE = { width: 595.28, height: 841.89 };
const MARGIN = 44;
/** The band the logo stands in and the line above it, as src/lib/business/pdf.ts draws them. */
const LOGO = { bottom: 735, height: 45 };
const LINE = { bottom: 796, height: 12 };
const AIR = 5;

const squeeze = (text: string) => text.replace(/\s+/g, "").toLowerCase();

function around(place: Place, pieces: readonly PagePiece[]): PagePlace[] {
  if (!pieces.length) return [];
  const left = Math.min(...pieces.map(piece => piece.x));
  const right = Math.max(...pieces.map(piece => piece.x + piece.width));
  const bottom = Math.min(...pieces.map(piece => piece.y - piece.height * 0.28));
  const top = Math.max(...pieces.map(piece => piece.y + piece.height));
  return [box(place, left, bottom, right - left, top - bottom)];
}
function box(place: Place, left: number, bottom: number, width: number, height: number): PagePlace {
  return {
    place,
    left: ((left - AIR) / PAGE.width) * 100,
    top: ((PAGE.height - bottom - height - AIR) / PAGE.height) * 100,
    width: ((width + 2 * AIR) / PAGE.width) * 100,
    height: ((height + 2 * AIR) / PAGE.height) * 100,
  };
}

/**
 * Finds the places that can be changed on the finished page. The text comes from the PDF itself, so a place lies where
 * the words really are, with every layout, every logo and any length of the address.
 */
export function pagePlaces(pieces: readonly PagePiece[], settings: BusinessSettings): PagePlace[] {
  const words = pieces.filter(piece => piece.text.trim());
  const { design, profile } = settings;
  // The sample always says in capitals that it is one; everything above that line is the head of the page.
  const notice = words.find(piece => /^UNVERBINDLICHE VORSCHAU/.test(piece.text))?.y ?? LOGO.bottom - 60;
  const head = words.filter(piece => piece.y > notice + 4);
  const brand = design.logoDataUrl ? [] : head.filter(piece => piece.height > 14);
  const sender = head.filter(piece => !brand.includes(piece));
  const foot = words.filter(piece => piece.y <= 95 && piece.y > 26);
  const footer = squeeze(design.footer);
  const own = foot.filter(piece => footer && footer.includes(squeeze(piece.text)));
  const note = squeeze(design.paymentNote);
  const middle = words.filter(piece => piece.y > 95 && piece.y < notice);
  const logoWidth = design.logoWidth;
  return [
    box("accent", MARGIN, LINE.bottom, PAGE.width - 2 * MARGIN, LINE.height),
    ...(design.logoDataUrl
      ? [
          box(
            "logo",
            design.logoAlign === "right" ? PAGE.width - MARGIN - logoWidth : MARGIN,
            LOGO.bottom,
            logoWidth,
            LOGO.height,
          ),
        ]
      : around("brand", brand)),
    ...around("sender", sender),
    ...around(
      "iban",
      middle.filter(piece => profile.iban && piece.text.startsWith("IBAN:")),
    ),
    ...around(
      "closing",
      middle.filter(piece => note && squeeze(piece.text).length > 2 && note.includes(squeeze(piece.text))),
    ),
    ...around("footer", own),
    ...around(
      "sender",
      foot.filter(piece => !own.includes(piece)),
    ),
  ];
}
