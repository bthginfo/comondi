import { exportColors, inWords, legendEntries, planEntries, type CoachExportOptions } from "./export-parts";
import type { CoachPlay } from "./model";
import { renderCoachBoard } from "./scene";
import { coachView } from "./view";

/** A4 lying down, in points. Pictures and bars are drawn as one image below the words, which stay real text. */
const sheet = { width: 842, height: 595 };
/** Picture units per point: the texture of the grass is then as fine as on a screen. */
const fine = 2;
const margin = 20;

type Kit = typeof import("pdf-lib");
type Font = import("pdf-lib").PDFFont;
type Page = import("pdf-lib").PDFPage;
interface Fitted {
  lines: string[];
  size: number;
  leading: number;
}

async function rasterize(content: string, look: CoachExportOptions["look"]) {
  // Ink on paper is printed larger and without losses; grass is a photograph.
  const scale = look === "paper" ? 1.5 : 1.1;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(sheet.width * fine * scale);
  canvas.height = Math.round(sheet.height * fine * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Das Spielfeld konnte nicht gezeichnet werden.");
  const [width, height] = [sheet.width * fine, sheet.height * fine];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${content}</svg>`;
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const type = look === "paper" ? "image/png" : "image/jpeg";
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, 0.88));
    if (!blob) throw new Error("Das Spielfeld konnte nicht exportiert werden.");
    return { type, bytes: await blob.arrayBuffer() };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** The standard faces of a PDF know the Latin letters; anything else becomes a question mark instead of an error. */
function wrap(value: string, font: Font, size: number, width: number): string[] {
  const known = new Set(font.getCharacterSet());
  const lines: string[] = [];
  for (const paragraph of value
    .normalize("NFC")
    .trim()
    .split(/\s*\n\s*/u)) {
    const clean = Array.from(paragraph.replace(/\s+/gu, " "), char => (known.has(char.codePointAt(0)!) ? char : "?"));
    let line = "";
    for (const word of clean.join("").split(" ")) {
      const joined = line ? line + " " + word : word;
      if (font.widthOfTextAtSize(joined, size) <= width) {
        line = joined;
        continue;
      }
      if (line) lines.push(line);
      line = "";
      for (const char of word) {
        if (font.widthOfTextAtSize(line + char, size) > width) {
          lines.push(line);
          line = "";
        }
        line += char;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}
/** Smaller until it fits, and with an ellipsis when even that is not enough. */
function fit(value: string, font: Font, width: number, height: number, size: number, least = 8): Fitted {
  const spacing = size > 16 ? 1.14 : 1.36;
  let lines = wrap(value, font, size, width);
  while (lines.length * size * spacing > height + 0.5 && size > least) {
    size -= 0.5;
    lines = wrap(value, font, size, width);
  }
  const room = Math.max(1, Math.floor((height + 0.5) / (size * spacing)));
  if (lines.length > room) {
    lines = lines.slice(0, room);
    let end = lines[room - 1];
    while (end && font.widthOfTextAtSize(end + "…", size) > width) end = end.slice(0, -1);
    lines[room - 1] = end.trimEnd() + "…";
  }
  return { lines, size, leading: size * spacing };
}
const tall = ({ lines, leading }: Fitted) => lines.length * leading;

/** As many columns as give the largest pictures. `below` is the height of the words under a picture of that width. */
function grid(count: number, width: number, height: number, gap: number, below: (width: number) => number) {
  let best = { columns: 1, picture: 0 };
  for (let columns = 1; columns <= 6; columns++) {
    const rows = Math.ceil(count / columns);
    const wide = (width - gap * (columns - 1)) / columns;
    let picture = wide;
    // A narrower picture breaks its words into more lines, so the two settle within a few steps.
    for (let step = 0; step < 4; step++)
      picture = Math.max(40, Math.min(wide, ((height - gap * (rows - 1)) / rows - below(picture)) * 1.6));
    if (picture > best.picture) best = { columns, picture };
  }
  return best;
}

export async function makeCoachPdf(play: CoachPlay, options: CoachExportOptions = {}): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb }: Kit = await import("pdf-lib");
  const { brand, look = "paper", texture } = options;
  const t = inWords(play);
  const paper = look === "paper";
  const { ground, onGround, onGround2, groundLive, onGroundLive } = exportColors(brand).light;
  const ink = paper ? "#121a17" : onGround;
  const quiet = paper ? "#46524c" : onGround2;
  const color = (hex: string) => {
    const channel = (from: number) => Number.parseInt(hex.slice(from, from + 2), 16) / 255;
    return rgb(channel(1), channel(3), channel(5));
  };

  const file = await PDFDocument.create();
  const [regular, bold] = [
    await file.embedFont(StandardFonts.Helvetica),
    await file.embedFont(StandardFonts.HelveticaBold),
  ];
  file.setTitle(play.title, { showInWindowTitleBar: true });
  file.setSubject(play.description);
  file.setLanguage(play.locale);
  file.setCreator("Coach Studio");

  const add = async (content: string) => {
    const { type, bytes } = await rasterize(content, look);
    const image = type === "image/png" ? await file.embedPng(bytes) : await file.embedJpg(bytes);
    const page = file.addPage([sheet.width, sheet.height]);
    page.drawImage(image, { x: 0, y: 0, width: sheet.width, height: sheet.height });
    return page;
  };
  /** `top` is where the words begin, measured from the upper edge like everything else here. */
  const write = (page: Page, text: Fitted, x: number, top: number, font: Font, hex: string) =>
    text.lines.forEach((line, row) =>
      page.drawText(line, {
        x,
        y: sheet.height - top - text.size * 0.82 - row * text.leading,
        size: text.size,
        font,
        color: color(hex),
      }),
    );
  /** One line in the middle of a bar. */
  const label = (page: Page, text: string, x: number, middle: number, size: number, font: Font, hex: string) =>
    page.drawText(text, { x, y: sheet.height - middle - size * 0.35, size, font, color: color(hex) });
  const bar = (x: number, y: number, width: number, height: number, radius: number, fill = ground) =>
    `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" fill="${fill}"/>`;
  const shapes = (content: string) => `<g transform="scale(${fine})">${content}</g>`;

  const plan = planEntries(play);
  const legend = legendEntries(play, options);
  const wordWidth = (word: string) => regular.widthOfTextAtSize(word, 10);
  const count = play.frames.length;

  /* ---------- One sheet with everything --------------------------------------------------------------------------- */
  if (count > 1 || plan.length) {
    const [left, right] = [36, sheet.width - 36];
    const heading = fit(play.title, bold, right - left, 66, 30, 14);
    const about = fit(play.description, regular, 560, 48, 12.5);
    const top = 34 + tall(heading) + (play.description ? tall(about) + 8 : 0) + 20;
    const bottom = sheet.height - 30 - (legend.length ? 30 : 0);
    const room = { width: right - left - (plan.length ? 242 : 0), height: bottom - top };
    // The notes stand below the pictures as long as those stay large; every phase has its own sheet as well.
    const most = count < 4 ? 6 : count < 7 ? 3 : 0;
    const noteLines = (width: number) =>
      Math.min(most, Math.max(...play.frames.map(frame => wrap(frame.notes, regular, 10, width).length)));
    const { columns, picture } = grid(count, room.width, room.height, 16, width => 24 + noteLines(width) * 13.6);
    const names = 24 + noteLines(picture) * 13.6;
    const [wide, high] = [picture, picture / 1.6];
    const spots = play.frames.map((_, index) => ({
      x: left + (index % columns) * (wide + 16),
      y: top + Math.floor(index / columns) * (high + names + 16),
    }));
    const near = { top: 22, right: 22, bottom: 14, left: 22 };
    const view = coachView(play, {
      width: wide * fine,
      height: high * fine,
      close: true,
      figure: Math.min(1.5, Math.max(1, 0.8 + 240 / (wide * fine))),
      inset: near,
    });
    const boards = play.frames
      .map((frame, index) => {
        const { x, y } = spots[index];
        const board = renderCoachBoard({ ...play, title: "", description: "", frames: [frame] }, 0, {
          frameIndex: 0,
          view,
          look,
          brand,
          names: false,
          detail: false,
          sceneKey: "sheet" + index,
        }).replace("<svg ", `<svg x="${x * fine}" y="${y * fine}" width="${wide * fine}" height="${high * fine}" `);
        const frameOf = `x="${x * fine}" y="${y * fine}" width="${wide * fine}" height="${high * fine}" rx="${9 * fine}"`;
        return `<clipPath id="shape${index}"><rect ${frameOf}/></clipPath><g clip-path="url(#shape${index})">${board}</g>${paper ? `<rect ${frameOf} fill="none" stroke="#b9c2bd" stroke-width="2"/>` : ""}${shapes(bar(x, y + high + 6, index > 8 ? 22 : 17, 16, 5, paper ? ink : groundLive))}`;
      })
      .join("");
    let edge = left;
    const signSpots = legend.map(({ text, width }) => {
      const x = edge;
      edge += width * 0.72 + wordWidth(text) + 21;
      return x;
    });
    const marks = legend
      .map(
        ({ body }, index) =>
          `<g transform="translate(${signSpots[index]} ${sheet.height - 46.64}) scale(.72)">${body}</g>`,
      )
      .join("");
    const page = await add(
      `<rect width="100%" height="100%" fill="${paper ? "#ffffff" : ground}"/>${boards}${shapes(marks)}`,
    );
    write(page, heading, left, 34, bold, ink);
    if (play.description) write(page, about, left, 34 + tall(heading) + 8, regular, quiet);
    play.frames.forEach((frame, index) => {
      const { x, y } = spots[index];
      const chip = index > 8 ? 22 : 17;
      const middle = y + high + 14;
      const number = String(index + 1);
      label(
        page,
        number,
        x + (chip - bold.widthOfTextAtSize(number, 10)) / 2,
        middle,
        10,
        bold,
        paper ? "#ffffff" : onGroundLive,
      );
      const name = fit(frame.title || t("Phase ", "Phase ") + number, bold, wide - chip - 8, 14, 10.5, 10.5);
      label(page, name.lines[0] ?? "", x + chip + 7, middle, name.size, bold, ink);
      if (most && frame.notes)
        write(page, fit(frame.notes, regular, wide, names - 24, 10, 8), x, y + high + 25, regular, quiet);
    });
    legend.forEach(({ text, width }, index) =>
      label(page, text, signSpots[index] + width * 0.72 + 5, sheet.height - 38, 10, regular, quiet),
    );
    if (plan.length) {
      const x = left + columns * (wide + 16) + 14;
      const column = Math.min(330, right - x);
      let size = 11.5;
      const rows = () => plan.map(([name, value]) => ({ name, lines: wrap(value, regular, size, column) }));
      let entries = rows();
      const need = () => entries.reduce((sum, { lines }) => sum + (lines.length + 1) * size * 1.36 + 11, 0);
      while (need() > room.height && size > 7) {
        size -= 0.5;
        entries = rows();
      }
      let y = top;
      for (const { name, lines } of entries) {
        const leading = size * 1.36;
        write(page, { lines: [name], size, leading }, x, y, bold, ink);
        write(page, { lines, size, leading }, x, y + leading, regular, quiet);
        y += (lines.length + 1) * leading + 11;
      }
    }
  }

  /* ---------- A sheet for every phase ------------------------------------------------------------------------------ */
  const foot = 78;
  const footTop = sheet.height - margin - foot;
  // Teams above, lines below; on the blackboard every entry brings its own piece of ground.
  const rows = [legend.filter(({ width }) => width < 54), legend.filter(({ width }) => width === 54)].filter(
    row => row.length,
  );
  const rowWidth = (row: typeof legend) =>
    row.reduce((sum, { text, width }) => sum + width * 0.72 + wordWidth(text) + 21, -16);
  const legendWidth = Math.max(0, ...rows.map(rowWidth));
  const places = rows.flatMap((row, line) => {
    let x = sheet.width - margin - 18 - legendWidth;
    const middle = footTop + foot / 2 + (rows.length > 1 ? (line ? 13 : -13) : 0);
    return row.map(entry => {
      const place = { ...entry, x, middle };
      x += entry.width * 0.72 + wordWidth(entry.text) + 21;
      return place;
    });
  });
  const inset = { top: 62 * fine, right: margin * fine, bottom: (foot + margin + 10) * fine, left: margin * fine };
  const view = coachView(play, { width: sheet.width * fine, height: sheet.height * fine, inset, figure: 1.26 });
  for (const [index, frame] of play.frames.entries()) {
    const place = t(`Phase ${index + 1} von ${count}`, `Phase ${index + 1} of ${count}`);
    const placeWidth = bold.widthOfTextAtSize(place, 11.5);
    const title = fit(play.title, bold, sheet.width - 2 * margin - placeWidth - 84, 22, 17, 10);
    const titleWidth = bold.widthOfTextAtSize(title.lines[0] ?? "", title.size);
    const block = 46;
    const words = sheet.width - 2 * margin - block - 14 - (legendWidth ? legendWidth + 44 : 18);
    const name = fit(frame.title || t("Aufstellung", "Set-up"), bold, words, 20, 15, 10);
    const notes = fit(frame.notes || (index ? "" : play.description), regular, words, foot - 38, 10.5, 7.5);
    const board = renderCoachBoard(play, 0, { frameIndex: index, view, look, brand, texture }).replace(
      "<svg ",
      `<svg width="${sheet.width * fine}" height="${sheet.height * fine}" `,
    );
    const height = notes.lines.length ? tall(name) + 3 + tall(notes) : tall(name);
    // On white paper the words stand below the field, which ends with a clean edge.
    const bars = paper
      ? bar(0, footTop - 10, sheet.width, sheet.height, 0, "#ffffff") + bar(margin, footTop, block, foot, 14, ink)
      : bar(margin, 16, titleWidth + 30, 34, 12) +
        bar(sheet.width - margin - placeWidth - 26, 16, placeWidth + 26, 34, 12) +
        bar(margin, footTop, sheet.width - 2 * margin, foot, 16) +
        `<path d="M${margin + block} ${footTop}V${footTop + foot}H${margin + 16}a16 16 0 0 1-16-16V${footTop + 16}a16 16 0 0 1 16-16Z" fill="${groundLive}"/>`;
    const signs = places
      .map(({ x, middle, body }) => `<g transform="translate(${x} ${middle - 8.64}) scale(.72)">${body}</g>`)
      .join("");
    const page = await add(board + shapes(bars + signs));
    label(page, title.lines[0] ?? "", margin + (paper ? 0 : 15), 33, title.size, bold, ink);
    label(page, place, sheet.width - margin - placeWidth - (paper ? 0 : 13), 33, 11.5, bold, paper ? quiet : ink);
    const number = String(index + 1);
    label(
      page,
      number,
      margin + (block - bold.widthOfTextAtSize(number, 24)) / 2,
      footTop + foot / 2,
      24,
      bold,
      paper ? "#ffffff" : onGroundLive,
    );
    const x = margin + block + 14;
    const top = footTop + (foot - height) / 2;
    write(page, name, x, top, bold, ink);
    write(page, notes, x, top + tall(name) + 3, regular, quiet);
    for (const { x: from, middle, width, text } of places)
      label(page, text, from + width * 0.72 + 5, middle, 10, regular, quiet);
  }
  return file.save();
}
