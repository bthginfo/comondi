import {
  formatOf,
  type SocialBrandProfile,
  type SocialElement,
  type SocialProject,
  type SocialSlide,
  type FormatId,
} from "./model";

/**
 * Pictures of this website for the templates: its own motifs (scripts/motifs.mjs puts them into the media library) or,
 * where it has none, whatever its library offers in the right shape. Without any the neutral placeholder stays.
 */
export type TemplatePictures = Partial<Record<"dark" | "tall" | "wide" | "detail" | "second" | "scene", string>>;
const PLACEHOLDER = "/social-studio/image-placeholder.svg";
const wanted: Record<keyof TemplatePictures, string[]> = {
  dark: ["motif-band-1", "motif-band-3", "motif-stage"],
  tall: ["motif-hero-tall"],
  wide: ["motif-hero-wide", "motif-relief"],
  detail: ["motif-detail-1", "motif-terrain"],
  second: ["motif-quarter", "motif-detail-2", "motif-paper"],
  scene: ["motif-glass", "motif-thread", "motif-sand", "motif-detail-2"],
};
export function templatePictures(
  media: readonly { id: string; src: string; name: string; width: number; height: number; mimeType: string }[],
): TemplatePictures {
  const pictures: TemplatePictures = {};
  const used = new Set<string>();
  const take = (key: keyof TemplatePictures, src: string | undefined) => {
    if (!src || used.has(src)) return;
    pictures[key] = src;
    used.add(src);
  };
  for (const key of Object.keys(wanted) as (keyof TemplatePictures)[])
    for (const id of wanted[key]) if (!pictures[key]) take(key, media.find(item => item.id === id)?.src);
  // Photographs of a website without motifs: large enough, no logo, no stand-in for a person.
  const photos = media.filter(
    item =>
      item.width >= 900 &&
      item.height >= 600 &&
      /^image\/(?:jpeg|webp|png)$/.test(item.mimeType) &&
      !/logo|icon|portr[aä]t|portrait/i.test(item.name + item.id),
  );
  for (const key of ["tall", "wide", "detail", "second", "scene"] as const)
    if (!pictures[key])
      take(
        key,
        (photos.find(item => !used.has(item.src) && (key === "tall") === item.height > item.width) ?? photos[0])?.src,
      );
  return pictures;
}

interface Copy {
  headline: string;
  body: string;
  lines?: string[];
}
interface Template {
  name: string;
  formatId: FormatId;
  layout: Layout;
  copy: Copy;
  caption: string;
}
type Layout = "news" | "picture" | "list" | "statement" | "path" | "thought" | "offer" | "scene" | "close";

const posts: Template[] = [
  {
    name: "Neuigkeiten",
    formatId: "portrait",
    layout: "news",
    copy: { headline: "Ab Montag\nneu bei uns.", body: "Alles Wichtige steht auf unserer Website." },
    caption:
      "Ab Montag gibt es bei uns etwas Neues. Was sich ändert und was gleich bleibt, steht auf unserer Website. Fragen beantworten wir gern hier in den Kommentaren.",
  },
  {
    name: "Bildgeschichte",
    formatId: "square",
    layout: "picture",
    copy: { headline: "So sieht es\nheute bei uns aus.", body: "" },
    caption: "Ein Blick auf unseren Tisch, ganz ohne Aufräumen. Was möchten Sie als Nächstes sehen?",
  },
  {
    name: "Drei Punkte",
    formatId: "portrait",
    layout: "list",
    copy: {
      headline: "Vor dem ersten Termin",
      body: "Mehr braucht es nicht.",
      lines: ["Fragen notieren.", "Fotos mitbringen.", "Zeit nehmen."],
    },
    caption:
      "Drei Dinge, die den ersten Termin leichter machen. Speichern Sie den Beitrag, dann haben Sie die Liste zur Hand.",
  },
  {
    name: "Eine Aussage",
    formatId: "tall",
    layout: "statement",
    copy: { headline: "Weniger\nreden.\nMehr\nzeigen.", body: "" },
    caption: "Ein Satz, an den wir uns selbst halten wollen. Wie halten Sie es?",
  },
  {
    name: "Ein Ablauf",
    formatId: "landscape",
    layout: "path",
    copy: { headline: "So fängt es an.", body: "", lines: ["Anfragen", "Abstimmen", "Loslegen"] },
    caption: "Von der ersten Nachricht bis zum Anfang sind es drei Schritte. Den ersten machen Sie, den Rest wir.",
  },
  {
    name: "Ein Gedanke",
    formatId: "square",
    layout: "thought",
    copy: { headline: "Gutes braucht\nZeit und einen\nPlan.", body: "" },
    caption: "Ein Gedanke für die Woche. Welcher Plan hat sich bei Ihnen zuletzt ausgezahlt?",
  },
  {
    name: "Neues Angebot",
    formatId: "portrait",
    layout: "offer",
    copy: { headline: "Neu im\nAngebot.", body: "Fragen Sie uns nach einem Termin." },
    caption: "Neu bei uns im Angebot. Alles dazu steht auf unserer Website, einen Termin gibt es per Nachricht.",
  },
  {
    name: "Hinter den Kulissen",
    formatId: "portrait",
    layout: "scene",
    copy: { headline: "Hier entsteht\nIhr Auftrag.", body: "Schauen Sie uns über die Schulter." },
    caption: "Hinter den Kulissen: So sieht der Weg zum fertigen Auftrag bei uns aus.",
  },
];

const reels: { name: string; caption: string; slides: { layout: Layout; copy: Copy }[] }[] = [
  {
    name: "Eine Idee in vier Sätzen",
    caption: "Eine Idee in vier Sätzen. Der letzte ist eine Einladung.",
    slides: [
      { layout: "news", copy: { headline: "Am Anfang\nsteht eine Idee.", body: "" } },
      { layout: "statement", copy: { headline: "Klein.\nKlar.\nGut.", body: "" } },
      { layout: "picture", copy: { headline: "Dann nimmt\nsie Form an.", body: "" } },
      { layout: "close", copy: { headline: "Reden wir\ndarüber.", body: "" } },
    ],
  },
  {
    name: "Ein Ablauf, klar erklärt",
    caption: "So läuft es bei uns ab, vom ersten Gespräch bis zum Ergebnis.",
    slides: [
      { layout: "thought", copy: { headline: "So läuft\nes ab.", body: "" } },
      {
        layout: "path",
        copy: { headline: "Drei Schritte", body: "", lines: ["Anfragen", "Abstimmen", "Loslegen"] },
      },
      { layout: "offer", copy: { headline: "Und das\nkommt heraus.", body: "" } },
      { layout: "close", copy: { headline: "Noch\nFragen?", body: "" } },
    ],
  },
];

/** The largest size at which the words fit their box. Widths are estimated, so it works on the server as well. */
function fitText(text: string, width: number, height: number, start: number, lineHeight: number) {
  let size = start;
  while (size > 22) {
    let lines = 0;
    let fits = true;
    for (const paragraph of text.split("\n")) {
      let current = 0;
      lines++;
      for (const word of paragraph.split(/\s+/)) {
        const length = word.length * size * 0.57;
        if (length > width) fits = false;
        if (current && current + length + size * 0.28 > width) {
          lines++;
          current = length;
        } else current += length + (current ? size * 0.28 : 0);
      }
    }
    if (fits && lines * size * lineHeight <= height) break;
    size -= 2;
  }
  return size;
}

/** Whether light or dark letters are read more easily on a colour. */
function isDark(color: string) {
  const hex = /^#(.)(.)(.)$/.test(color) ? color.replace(/^#(.)(.)(.)$/, "#$1$1$2$2$3$3") : color;
  const [r, g, b] = [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) || 0);
  return r * 0.299 + g * 0.587 + b * 0.114 < 140;
}

function makeSlide(
  brand: SocialBrandProfile,
  layout: Layout,
  copy: Copy,
  id: string,
  formatId: FormatId,
  pictures: TemplatePictures,
  options: { name: string; animated?: boolean; order?: number },
): SocialSlide {
  const { width: W, height: H } = formatOf({ formatId });
  const m = Math.round(W * 0.067);
  // On a story the first and the last seventh belong to Instagram.
  const top = formatId === "story" ? H * 0.14 : m;
  const bottom = H - (formatId === "story" ? H * 0.16 : m);
  const { animated = false, order = 0 } = options;
  let serial = 0;
  const elements: SocialElement[] = [];
  const push = (
    type: SocialElement["type"],
    name: string,
    x: number,
    y: number,
    width: number,
    height: number,
    patch: Partial<SocialElement> = {},
  ) =>
    elements.push({
      id: id + "-e" + serial++,
      type,
      name,
      x: Math.round(x),
      y: Math.round(y),
      width: Math.round(width),
      height: Math.round(height),
      rotation: 0,
      opacity: 1,
      locked: false,
      hidden: false,
      ...patch,
    });
  const area = (x: number, y: number, w: number, h: number, fill: string, patch: Partial<SocialElement> = {}) =>
    push("shape", "Fläche", x, y, w, h, { shape: "rectangle", fill, ...patch });
  const picture = (
    key: keyof TemplatePictures,
    x: number,
    y: number,
    w: number,
    h: number,
    patch: Partial<SocialElement> = {},
  ) =>
    push("image", "Bild", x, y, w, h, {
      src: pictures[key] ?? PLACEHOLDER,
      fit: "cover",
      ...(animated ? { animation: "fade", animationDurationMs: 900 } : {}),
      ...patch,
    });
  const words = (
    name: string,
    value: string,
    x: number,
    y: number,
    w: number,
    h: number,
    start: number,
    color: string,
    patch: Partial<SocialElement> & { place?: "top" | "bottom" } = {},
  ) => {
    const { place = "top", ...more } = patch;
    const headline = name === "Überschrift";
    const lineHeight = more.lineHeight ?? (headline ? 1.02 : 1.32);
    const fontSize = fitText(value, w, h, start, lineHeight);
    const lines = value.split("\n").length;
    // Words that stand on a common line at the bottom keep it, also when they had to become smaller.
    const height = place === "bottom" ? Math.ceil(fontSize * lineHeight * lines) : h;
    push("text", name, x, place === "bottom" ? y + h - height : y, w, height, {
      text: value,
      fontId: headline ? brand.headlineFont : brand.bodyFont,
      fontWeight: headline ? 700 : 500,
      fontSize,
      lineHeight,
      letterSpacing: headline ? Math.round(fontSize * -0.022 * 10) / 10 : 0,
      color,
      ...(animated
        ? {
            animation: headline ? "rise" : "fade",
            animationDelayMs: headline ? 120 : 420 + serial * 90,
            animationDurationMs: 700,
          }
        : {}),
      ...more,
    });
  };
  const site = brand.website.replace(/^https?:\/\/(?:www\.)?/, "").replace(/\/$/, "");
  /** The name of the website bottom left, its address bottom right; both small and quiet. */
  const signature = (color: string, y = bottom) => {
    const size = Math.max(30, Math.round(W * 0.032));
    const height = Math.round(size / 0.65);
    push("logo", "Logo", m, y - height + size * 0.18, Math.min(W * 0.46, brand.name.length * size * 0.6 + 8), height, {
      color,
      variant: "wordmark",
    });
    if (site && site.length < 34 && !/^localhost/.test(site))
      words("Website", site, W * 0.5, y - size * 1.2, W * 0.5 - m, size * 1.5, size * 0.9, color, { align: "right" });
  };
  const inkOn = (ground: string) => (isDark(ground) ? brand.paper : brand.ink);
  let background = brand.paper;
  const story = formatId === "story";

  switch (layout) {
    case "news": {
      background = brand.ink;
      const color = inkOn(background);
      picture("dark", 0, 0, W, H, { cropX: 0.5, cropY: 0.5 });
      words(
        "Überschrift",
        copy.headline,
        m,
        H * 0.4,
        W - 2 * m,
        bottom - H * 0.4 - (copy.body ? 190 : 120),
        176,
        color,
        {
          place: "bottom",
        },
      );
      if (copy.body) words("Text", copy.body, m, bottom - 158, W * 0.72, 60, 40, color);
      signature(color);
      break;
    }
    case "picture": {
      const key = story || H > W ? "tall" : "wide";
      background = brand.paper;
      picture(key, 0, 0, W, H, { cropX: 0.72, cropY: 0.7 });
      words("Überschrift", copy.headline, m, top, W - 2 * m, H * 0.34, story ? 150 : 104, brand.ink);
      signature(brand.ink);
      break;
    }
    case "list": {
      const color = inkOn(background);
      const lines = copy.lines ?? [];
      words("Text", copy.headline, m, top, W - 2 * m, 74, 46, color);
      const from = top + (story ? 210 : 168);
      const step = Math.min((bottom - 150 - from) / lines.length, W * 0.27);
      lines.forEach((line, index) => {
        const y = from + step * index;
        area(m, y, W - 2 * m, 3, color, { opacity: 0.9, name: "Linie" });
        words("Überschrift", line, m, y + step * 0.2, W - 2 * m, step * 0.62, 118, color, {
          ...(animated ? { animationDelayMs: 200 + index * 420 } : {}),
        });
      });
      area(m, from + step * lines.length, W - 2 * m, 3, color, { opacity: 0.9, name: "Linie" });
      signature(color);
      break;
    }
    case "statement": {
      background = brand.accent;
      const color = inkOn(background);
      words("Überschrift", copy.headline, m, top - 6, W - 2 * m, bottom - top - 120, 330, color, { lineHeight: 0.94 });
      signature(color);
      break;
    }
    case "path": {
      const color = inkOn(background);
      const lines = copy.lines ?? [];
      if (story) {
        words("Überschrift", copy.headline, m, top, W - 2 * m, 190, 132, color);
        const from = top + 330;
        const step = (bottom - 260 - from) / Math.max(1, lines.length - 1);
        area(m + 22, from + 24, 6, step * (lines.length - 1), color, { name: "Linie" });
        lines.forEach((line, index) => {
          const last = index === lines.length - 1;
          push("shape", "Punkt", m, from + step * index, 50, 50, {
            shape: "ellipse",
            fill: last ? brand.accent : color,
            ...(last ? { stroke: color, strokeWidth: 6 } : {}),
          });
          words("Text", line, m + 110, from + step * index - 28, W - 2 * m - 110, 110, 84, color, {
            fontId: brand.headlineFont,
            fontWeight: 600,
            ...(animated ? { animationDelayMs: 300 + index * 700 } : {}),
          });
        });
      } else {
        words("Überschrift", copy.headline, m, m, W - 2 * m, H * 0.34, 118, color);
        const y = H * 0.62;
        const step = (W - 2 * m) / lines.length;
        area(m + 14, y + 12, step * (lines.length - 1) + 10, 5, color, { name: "Linie" });
        lines.forEach((line, index) => {
          const last = index === lines.length - 1;
          push("shape", "Punkt", m + step * index, y, 30, 30, {
            shape: "ellipse",
            fill: last ? brand.accent : color,
            ...(last ? { stroke: color, strokeWidth: 5 } : {}),
          });
          words("Text", line, m + step * index, y + 50, step - 20, 60, 42, color, {
            fontId: brand.headlineFont,
            fontWeight: 600,
          });
        });
      }
      if (story) signature(color);
      break;
    }
    case "thought": {
      const color = inkOn(background);
      const size = W * 0.86;
      push("shape", "Kreis", W - size * 0.72, H - size * 0.74, size, size, {
        shape: "ellipse",
        fill: brand.accent,
        ...(animated ? { animation: "zoom", animationDurationMs: 1100 } : {}),
      });
      words("Überschrift", copy.headline, m, top, W - 2 * m, H * (story ? 0.36 : 0.52), story ? 178 : 142, color);
      signature(color);
      break;
    }
    case "offer": {
      const split = Math.round(H * (story ? 0.56 : 0.58));
      background = brand.accent;
      const color = inkOn(background);
      picture(order % 2 ? "second" : "detail", 0, 0, W, split);
      const from = split + (story ? 64 : 52);
      words("Überschrift", copy.headline, m, from, W - 2 * m, bottom - from - (copy.body ? 168 : 110), 138, color);
      if (copy.body) words("Text", copy.body, m, bottom - 146, W - 2 * m, 58, 40, color);
      signature(color);
      break;
    }
    case "scene": {
      const color = inkOn(background);
      words("Überschrift", copy.headline, m, top, W - 2 * m, H * 0.24, 128, color);
      if (copy.body) words("Text", copy.body, m, top + H * 0.245, W - 2 * m, 60, 40, color);
      picture("scene", m, H * 0.39, W - m, bottom - 110 - H * 0.39);
      signature(color);
      break;
    }
    case "close": {
      background = brand.ink;
      const color = inkOn(background);
      words("Überschrift", copy.headline, m, top, W - 2 * m, H * 0.4, 210, color);
      if (site && !/^localhost/.test(site))
        words("Website", site, m, H * 0.6, W - 2 * m, 90, 62, brand.accent, {
          color: isDark(brand.accent) ? color : brand.accent,
        });
      push("logo", "Logo", m, bottom - 90, Math.min(W * 0.7, brand.name.length * 44 + 8), 90, {
        color,
        variant: "wordmark",
        ...(animated ? { animation: "fade", animationDelayMs: 700, animationDurationMs: 700 } : {}),
      });
      break;
    }
  }
  return {
    id,
    name: options.name,
    durationMs: 5000,
    background,
    transition: animated ? (["fade", "slide-up", "wipe", "fade"] as const)[order % 4] : "fade",
    transitionMs: 500,
    elements,
  };
}

export function getSeedProjects(profile: SocialBrandProfile, pictures: TemplatePictures = {}): SocialProject[] {
  const brand = structuredClone(profile);
  const number = (index: number) => String(index + 1).padStart(2, "0");
  return [
    ...posts.map((template, index): SocialProject => ({
      id: "template-post-" + number(index),
      brand: structuredClone(brand),
      kind: "post",
      title: template.name,
      caption: template.caption,
      tags: ["Vorlage"],
      formatId: template.formatId,
      schemaVersion: 1,
      slides: [
        makeSlide(
          brand,
          template.layout,
          template.copy,
          `template-post-${index + 1}-slide-1`,
          template.formatId,
          pictures,
          { name: template.name },
        ),
      ],
    })),
    ...reels.map((template, index): SocialProject => ({
      id: "template-reel-" + number(index),
      brand: structuredClone(brand),
      kind: "reel",
      title: template.name,
      caption: template.caption,
      tags: ["Vorlage"],
      formatId: "story",
      schemaVersion: 1,
      slides: template.slides.map((slide, at) =>
        makeSlide(brand, slide.layout, slide.copy, `template-reel-${index + 1}-slide-${at + 1}`, "story", pictures, {
          name: slide.copy.headline.replace(/\n/g, " "),
          animated: true,
          order: at + index,
        }),
      ),
    })),
  ];
}
export function getSeedProject(id: string, brand: SocialBrandProfile): SocialProject | null {
  return getSeedProjects(brand).find(project => project.id === id) ?? null;
}

/** A template in another format: its layout is set anew, so words and pictures keep their places and sizes. */
export function templateIn(
  id: string,
  formatId: FormatId,
  brand: SocialBrandProfile,
  pictures: TemplatePictures = {},
): SocialProject | null {
  const index = posts.findIndex((_, at) => id === "template-post-" + String(at + 1).padStart(2, "0"));
  const template = posts[index];
  const project = getSeedProjects(brand, pictures).find(entry => entry.id === id) ?? null;
  if (!template || !project || project.formatId === formatId) return project;
  return {
    ...project,
    formatId,
    slides: [
      makeSlide(brand, template.layout, template.copy, `${id}-${formatId}`, formatId, pictures, {
        name: template.name,
      }),
    ],
  };
}
