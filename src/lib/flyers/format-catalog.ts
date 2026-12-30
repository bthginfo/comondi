// Formatkatalog: alle gängigen Größen nach Plattform (Instagram, TikTok, YouTube …), Web, Präsentation und Druck –
// mit Tipps, empfohlenem Dateiformat und Suchwörtern. Jedes Format nutzt einen festen Studio-Typ (z. B. "story",
// mit Schutzzonen) oder eine eigene Größe ("custom" mit px oder mm). Benutzt von „Neues Design“, „Format ändern“,
// dem Export-Dialog und der Kommandozeile (npm run studio -- formate [suche]).
//
// Plattformangaben sind Richtwerte (Stand 2026). Plattformen ändern Maße und Grenzen gelegentlich.
// Neues Format ergänzen: einen Eintrag in FORMAT_PRESETS (Anleitung: docs/ERWEITERN.md).

import { formatInfo, type CustomSize, type FlyerType, type Orientation } from "./formats";

export type PlatformId =
  | "instagram"
  | "tiktok"
  | "youtube"
  | "facebook"
  | "linkedin"
  | "x"
  | "pinterest"
  | "threads"
  | "whatsapp"
  | "snapchat"
  | "twitch"
  | "google"
  | "web"
  | "ads"
  | "praesentation"
  | "druck"
  | "grossformat"
  | "eigene";

export type ExportKind = "png" | "jpeg" | "webp" | "pdf" | "mp4" | "gif";

/** Längen-Empfehlung für Videoformate (Sekunden). */
export interface VideoHint {
  /** Gute Länge: von–bis. */
  ideal: [number, number];
  /** Höchstlänge der Plattform (Richtwert). */
  max: number;
  /** Ein Satz zur Länge. */
  note: string;
}
export type FormatKind = "social" | "screen" | "print";

export interface Platform {
  id: PlatformId;
  name: string;
  kind: FormatKind;
  /** Allgemeine Best Practices der Plattform (Textlängen, Wichtiges, Dateien). */
  tips: string[];
}

export interface FormatPreset {
  id: string;
  name: string;
  platform: PlatformId;
  /** Wofür, in wenigen Worten. */
  use: string;
  type: FlyerType;
  orientation: Orientation;
  /** Nur bei type "custom". */
  size?: CustomSize;
  /** Anzeige: "1080 × 1350 px" oder "210 × 297 mm". */
  dims: string;
  ratio: string;
  exportAs: ExportKind;
  tips: string[];
  /** Zusätzliche Suchwörter. */
  keywords: string;
  /** Erscheint unter „Beliebt“. */
  popular?: boolean;
  /** Mehrere Seiten üblich (Carousel, Folien, Dokument). */
  multi?: boolean;
  /** Videoformat: legt das Design als Video an (Szenen, Animationen, MP4-Export). */
  video?: VideoHint;
}

export const PLATFORMS: Platform[] = [
  {
    id: "instagram",
    name: "Instagram",
    kind: "social",
    tips: [
      "Bildunterschrift bis 2.200 Zeichen – sichtbar sind nur die ersten ca. 125, also das Wichtigste nach vorn.",
      "Carousel: bis zu 20 Bilder, alle im gleichen Format. Seite 1 muss neugierig machen, die letzte zum Handeln auffordern.",
      "Im Profilraster wird auf 3:4 zugeschnitten – Text und Gesicht nicht an den oberen oder unteren Rand.",
      "Reels bis 3 Minuten; die ersten 1–3 Sekunden entscheiden, ob jemand bleibt.",
      "Wenige, passende Hashtags statt vieler allgemeiner.",
    ],
  },
  {
    id: "tiktok",
    name: "TikTok",
    kind: "social",
    tips: [
      "Immer 9:16 hochkant, 1080 × 1920 px.",
      "Rechts liegen Buttons (Like, Kommentar, Teilen), unten Name und Beschreibung: Text in die Mitte und eher nach oben.",
      "Kurz und direkt: Die Aussage gehört in die ersten Sekunden. Untertitel helfen, weil viele ohne Ton schauen.",
      "Fotomodus (Carousel) geht auch – gleiche Größe, mehrere Seiten.",
    ],
  },
  {
    id: "youtube",
    name: "YouTube",
    kind: "screen",
    tips: [
      "Thumbnail: 1280 × 720 px, höchstens 2 MB (JPG oder PNG). Große Schrift, höchstens 3–5 Wörter, ein Gesicht wirkt.",
      "Unten rechts blendet YouTube die Videolänge ein – dort nichts Wichtiges.",
      "Titel bis 100 Zeichen, gut lesbar sind etwa die ersten 60.",
      "Shorts: 9:16 hochkant, bis 3 Minuten.",
    ],
  },
  {
    id: "facebook",
    name: "Facebook",
    kind: "social",
    tips: [
      "Hochformat 4:5 nimmt im Feed am meisten Platz ein.",
      "Titelbilder werden am Handy seitlich abgeschnitten – Text und Logo in die Mitte.",
      "Link-Vorschauen nutzen 1,91:1 (1200 × 630 px).",
    ],
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    kind: "social",
    tips: [
      "Beitragstext bis 3.000 Zeichen – vor „mehr anzeigen“ sind nur etwa 2–3 Zeilen sichtbar.",
      "Dokument-Beiträge (PDF-Carousel) bekommen viel Aufmerksamkeit: als PDF exportieren und hochladen.",
      "Ruhig und klar gestalten; Zahlen, Ergebnisse und Gesichter funktionieren gut.",
    ],
  },
  {
    id: "x",
    name: "X (Twitter)",
    kind: "social",
    tips: [
      "Beiträge bis 280 Zeichen (ohne Abo), bis zu 4 Bilder.",
      "16:9 wird im Feed ohne Zuschnitt gezeigt.",
      "Header 1500 × 500 px: unten links liegt das Profilbild darüber.",
    ],
  },
  {
    id: "pinterest",
    name: "Pinterest",
    kind: "social",
    tips: [
      "2:3 Hochformat (1000 × 1500 px) ist ideal, längere Pins werden abgeschnitten.",
      "Titel bis 100 Zeichen, Beschreibung bis 500 Zeichen – mit Suchwörtern, Pinterest ist eine Suchmaschine.",
      "Text-Overlay auf dem Bild hilft: Was bringt der Pin?",
    ],
  },
  {
    id: "threads",
    name: "Threads",
    kind: "social",
    tips: ["Beiträge bis 500 Zeichen.", "Hochformat 4:5 oder quadratisch, wie bei Instagram."],
  },
  {
    id: "whatsapp",
    name: "WhatsApp",
    kind: "social",
    tips: [
      "Status: 9:16 hochkant, 24 Stunden sichtbar.",
      "WhatsApp verkleinert Bilder – lieber große Schrift und JPG.",
    ],
  },
  {
    id: "snapchat",
    name: "Snapchat",
    kind: "social",
    tips: ["9:16 hochkant, oben und unten etwa 15 % frei lassen (Bedienelemente)."],
  },
  {
    id: "twitch",
    name: "Twitch",
    kind: "screen",
    tips: ["Offline-Bildschirm in 16:9 (1920 × 1080 px).", "Panels unter dem Stream: 320 px breit."],
  },
  {
    id: "google",
    name: "Google-Unternehmensprofil",
    kind: "social",
    tips: [
      "Beiträge im Querformat 4:3; Google schneidet teils auf die Mitte zu.",
      "Echte Fotos vom Laden oder Team wirken am besten.",
    ],
  },
  {
    id: "web",
    name: "Website & E-Mail",
    kind: "screen",
    tips: [
      "Für Websites WebP (klein und scharf), für E-Mails JPG oder PNG – viele Mailprogramme können kein WebP.",
      "E-Mails sind meist 600 px breit: in doppelter Größe (1200 px) exportieren, damit es scharf bleibt.",
      "Bilder für Websites möglichst unter 300 KB, für E-Mails unter 1 MB.",
    ],
  },
  {
    id: "ads",
    name: "Werbebanner",
    kind: "screen",
    tips: [
      "Standardgrößen für Werbenetzwerke (IAB). Oft gilt eine Dateigrenze von ca. 150 KB – JPG oder WebP.",
      "Logo, eine Aussage, ein Button („Jetzt ansehen“) – mehr passt nicht.",
    ],
  },
  {
    id: "praesentation",
    name: "Präsentation & Bildschirm",
    kind: "screen",
    tips: [
      "16:9 passt auf Beamer, Fernseher und Videokonferenzen.",
      "Eine Aussage pro Folie, Schrift ab ca. 28 pt (bei 1920 px Breite).",
      "Als PDF exportieren: läuft überall und behält die Schriften.",
    ],
  },
  {
    id: "druck",
    name: "Druck",
    kind: "print",
    tips: [
      "Für die Druckerei: PDF mit 3 mm Beschnitt und Schnittmarken.",
      "Fotos mit mindestens 300 dpi in Endgröße – das Studio warnt bei zu kleinen Bildern.",
      "Wichtiges mindestens 5 mm vom Rand entfernt halten.",
    ],
  },
  {
    id: "grossformat",
    name: "Poster & Großformat",
    kind: "print",
    tips: [
      "Große Formate werden aus der Entfernung gelesen: wenige Wörter, sehr große Schrift.",
      "Fotos brauchen hier weniger dpi (ab ca. 150 dpi), aber trotzdem viele Pixel.",
      "Formate über 120 cm werden verkleinert angelegt (z. B. 1:2) – der Druckerei den Maßstab sagen.",
    ],
  },
  {
    id: "eigene",
    name: "Eigene Größe",
    kind: "screen",
    tips: ["Beliebige Größe in Pixeln (Bildschirm) oder Millimetern (Druck)."],
  },
];

export const PLATFORM_BY_ID = Object.fromEntries(PLATFORMS.map(platform => [platform.id, platform])) as Record<
  PlatformId,
  Platform
>;

// ---- Einträge ------------------------------------------------------------------------------------------------------

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
function ratioOf(w: number, h: number): string {
  const known: [number, string][] = [
    [1, "1:1"],
    [4 / 5, "4:5"],
    [3 / 4, "3:4"],
    [2 / 3, "2:3"],
    [9 / 16, "9:16"],
    [16 / 9, "16:9"],
    [1.91, "1,91:1"],
    [4 / 3, "4:3"],
    [3, "3:1"],
    [4, "4:1"],
    [1 / Math.SQRT2, "DIN hoch"],
    [Math.SQRT2, "DIN quer"],
  ];
  const value = w / h;
  for (const [ratio, label] of known) if (Math.abs(value - ratio) / ratio < 0.012) return label;
  const g = gcd(Math.round(w), Math.round(h));
  const a = Math.round(w) / g;
  const b = Math.round(h) / g;
  return a <= 40 && b <= 40 ? `${a}:${b}` : `${value.toFixed(2).replace(".", ",")}:1`;
}

/** Fester Studio-Typ, dessen Pixelmaße exakt passen (dann gibt es z. B. Story-Schutzzonen). */
const FIXED: Record<string, FlyerType> = {
  "1080x1080": "ig-post",
  "1080x1350": "ig-portrait",
  "1080x1920": "story",
  "1200x628": "landscape-post",
  "1280x720": "yt-thumbnail",
  "1920x1080": "presentation",
  "1500x500": "web-banner",
};

type Extra = Partial<Pick<FormatPreset, "popular" | "multi" | "keywords" | "exportAs" | "video">>;

function px(
  id: string,
  platform: PlatformId,
  name: string,
  use: string,
  width: number,
  height: number,
  tips: string[] = [],
  extra: Extra = {},
): FormatPreset {
  const fixed = FIXED[`${width}x${height}`];
  return {
    id,
    name,
    platform,
    use,
    type: fixed ?? "custom",
    orientation: width > height ? "landscape" : "portrait",
    ...(fixed ? {} : { size: { width: width / 4, height: height / 4, unit: "px" as const } }),
    dims: `${width.toLocaleString("de-DE")} × ${height.toLocaleString("de-DE")} px`,
    ratio: ratioOf(width, height),
    exportAs: extra.exportAs ?? "png",
    tips,
    keywords: extra.keywords ?? "",
    popular: extra.popular,
    multi: extra.multi,
    ...(extra.video ? { video: extra.video, multi: true } : {}),
  };
}

/** Videoformat in Pixeln (Export MP4). */
function video(
  id: string,
  platform: PlatformId,
  name: string,
  use: string,
  width: number,
  height: number,
  hint: VideoHint,
  tips: string[] = [],
  extra: Extra = {},
): FormatPreset {
  return px(id, platform, name, use, width, height, tips, {
    exportAs: "mp4",
    ...extra,
    video: hint,
    keywords: `video bewegt animiert mp4 ${extra.keywords ?? ""}`,
  });
}

const HOOK_TIP = "Die ersten 1–2 Sekunden entscheiden: gleich mit Bewegung, Gesicht oder einer klaren Aussage starten.";
const CAPTION_TIP = "Viele schauen ohne Ton – Untertitel (Zeitleiste → Untertitel) machen das Video verständlich.";

function print(
  id: string,
  platform: PlatformId,
  name: string,
  use: string,
  type: FlyerType,
  orientation: Orientation,
  dims: string,
  tips: string[] = [],
  extra: Extra = {},
): FormatPreset {
  const [w, h] = dims.split(" ")[0].split("×").map(Number);
  return {
    id,
    name,
    platform,
    use,
    type,
    orientation,
    dims: `${String(w).replace(".", ",")} × ${String(h).replace(".", ",")} mm`,
    ratio: w && h ? ratioOf(w, h) : "",
    exportAs: "pdf",
    tips,
    keywords: extra.keywords ?? "",
    popular: extra.popular,
    multi: extra.multi,
  };
}

function mm(
  id: string,
  platform: PlatformId,
  name: string,
  use: string,
  width: number,
  height: number,
  tips: string[] = [],
  extra: Extra = {},
): FormatPreset {
  return {
    id,
    name,
    platform,
    use,
    type: "custom",
    orientation: width > height ? "landscape" : "portrait",
    size: { width, height, unit: "mm" },
    dims: `${String(width).replace(".", ",")} × ${String(height).replace(".", ",")} mm`,
    ratio: ratioOf(width, height),
    exportAs: "pdf",
    tips,
    keywords: extra.keywords ?? "",
    popular: extra.popular,
    multi: extra.multi,
  };
}

const STORY_TIP = "Oben ca. 250 px und unten ca. 340 px frei lassen – dort liegen Profil, Antwortfeld und Buttons.";

export const FORMAT_PRESETS: FormatPreset[] = [
  // Instagram
  px(
    "instagram-post",
    "instagram",
    "Instagram-Post",
    "Feed, quadratisch",
    1080,
    1080,
    ["Klassiker für den Feed und Carousels."],
    {
      popular: true,
      multi: true,
      keywords: "ig feed beitrag quadrat carousel karussell",
    },
  ),
  px(
    "instagram-hochformat",
    "instagram",
    "Instagram-Hochformat",
    "Feed 4:5 – mehr Fläche",
    1080,
    1350,
    ["Nimmt im Feed am meisten Platz ein – meist die beste Wahl für Posts und Carousels."],
    { popular: true, multi: true, keywords: "ig feed portrait carousel karussell 4:5" },
  ),
  px(
    "instagram-3-4",
    "instagram",
    "Instagram 3:4",
    "Passt genau ins Profilraster",
    1080,
    1440,
    ["So zeigt das Profilraster Beiträge – nichts wird abgeschnitten."],
    { multi: true, keywords: "ig raster grid profil 3:4" },
  ),
  px("instagram-story", "instagram", "Instagram-Story", "Story 9:16", 1080, 1920, [STORY_TIP], {
    popular: true,
    keywords: "ig story hochkant 9:16",
  }),
  px(
    "instagram-reel-cover",
    "instagram",
    "Reel-Titelbild",
    "Cover für Reels",
    1080,
    1920,
    ["Im Profilraster sieht man nur die Mitte (3:4) – Titel dorthin.", STORY_TIP],
    { keywords: "ig reel cover titelbild video" },
  ),
  video(
    "instagram-reel",
    "instagram",
    "Instagram-Reel",
    "Video 9:16 mit Animationen",
    1080,
    1920,
    {
      ideal: [7, 30],
      max: 180,
      note: "7–30 Sekunden sind ideal; Reels dürfen bis 3 Minuten lang sein.",
    },
    [
      HOOK_TIP,
      STORY_TIP,
      CAPTION_TIP,
      "Im Profilraster sieht man nur die Mitte (3:4) – Titelbild extra als PNG exportieren.",
    ],
    { popular: true, keywords: "ig reel reels" },
  ),
  video(
    "instagram-story-video",
    "instagram",
    "Instagram-Story (Video)",
    "Bewegte Story 9:16",
    1080,
    1920,
    {
      ideal: [5, 15],
      max: 60,
      note: "Pro Story-Seite bis 60 Sekunden; 5–15 Sekunden wirken am besten.",
    },
    [STORY_TIP, "Sticker (Umfrage, Link) fügen Sie danach in der App hinzu – dafür Platz lassen."],
    { keywords: "ig story video" },
  ),
  video(
    "instagram-feed-video",
    "instagram",
    "Instagram-Feed-Video",
    "Video 4:5 im Feed",
    1080,
    1350,
    {
      ideal: [10, 30],
      max: 180,
      note: "10–30 Sekunden; 4:5 nimmt im Feed am meisten Platz ein.",
    },
    [HOOK_TIP, CAPTION_TIP],
    { keywords: "ig feed video 4:5" },
  ),
  px(
    "instagram-quer",
    "instagram",
    "Instagram-Querformat",
    "Feed 1,91:1",
    1080,
    566,
    ["Wird im Feed klein – nur, wenn es quer sein muss."],
    {
      keywords: "ig landscape quer",
    },
  ),
  // TikTok
  px(
    "tiktok-video",
    "tiktok",
    "TikTok-Video / Titelbild",
    "9:16 hochkant",
    1080,
    1920,
    ["Rechts ca. 15 % und unten ca. 20 % frei lassen (Buttons und Beschreibung)."],
    { popular: true, keywords: "tiktok cover video hochkant reel" },
  ),
  video(
    "tiktok-clip",
    "tiktok",
    "TikTok-Video (bewegt)",
    "Video 9:16 mit Animationen",
    1080,
    1920,
    {
      ideal: [15, 45],
      max: 600,
      note: "15–45 Sekunden funktionieren am besten; hochladen lassen sich bis 10 Minuten.",
    },
    [HOOK_TIP, "Rechts ca. 15 % und unten ca. 20 % frei lassen (Buttons und Beschreibung).", CAPTION_TIP],
    { popular: true, keywords: "tiktok clip" },
  ),
  px(
    "tiktok-foto",
    "tiktok",
    "TikTok-Fotomodus",
    "Foto-Carousel 9:16",
    1080,
    1920,
    ["Mehrere Seiten = Foto-Carousel."],
    {
      multi: true,
      keywords: "tiktok carousel foto slideshow",
    },
  ),
  // YouTube
  px(
    "youtube-thumbnail",
    "youtube",
    "YouTube-Thumbnail",
    "Vorschaubild 16:9",
    1280,
    720,
    ["Wird oft winzig angezeigt: Testen Sie, ob es auch in Briefmarkengröße noch lesbar ist."],
    { popular: true, keywords: "yt thumbnail vorschaubild video" },
  ),
  px(
    "youtube-banner",
    "youtube",
    "YouTube-Kanalbanner",
    "Kanalbild",
    2560,
    1440,
    ["Sichtbar auf allen Geräten ist nur die Mitte (ca. 1235 × 338 px): Name und Logo dorthin."],
    { exportAs: "jpeg", keywords: "yt kanal banner header titelbild" },
  ),
  px(
    "youtube-short",
    "youtube",
    "YouTube-Short-Titelbild",
    "9:16 hochkant",
    1080,
    1920,
    ["Unten liegen Titel und Kanalname."],
    {
      keywords: "yt shorts",
    },
  ),
  video(
    "youtube-short-video",
    "youtube",
    "YouTube-Short (Video)",
    "Short 9:16",
    1080,
    1920,
    {
      ideal: [15, 45],
      max: 180,
      note: "Shorts dürfen bis 3 Minuten lang sein; 15–45 Sekunden halten die meisten Zuschauer.",
    },
    [HOOK_TIP, "Unten liegen Titel und Kanalname – Text höher setzen.", CAPTION_TIP],
    { popular: true, keywords: "yt shorts short" },
  ),
  video(
    "youtube-video",
    "youtube",
    "YouTube-Video (Querformat)",
    "Video 16:9 in Full HD",
    1920,
    1080,
    {
      ideal: [60, 600],
      max: 600,
      note: "Im Studio bis 10 Minuten – ideal für Intros, Erklär- und Slideshow-Videos.",
    },
    ["Das Thumbnail extra im Format „YouTube-Thumbnail“ gestalten.", "Intro kurz halten (unter 5 Sekunden)."],
    { keywords: "yt youtube 16:9 intro erklaervideo slideshow" },
  ),
  px("youtube-community", "youtube", "YouTube-Community-Beitrag", "Bildbeitrag 1:1", 1080, 1080, [], {
    keywords: "yt community post",
  }),
  // Facebook
  px("facebook-post", "facebook", "Facebook-Post", "Feed, quadratisch", 1080, 1080, [], {
    multi: true,
    keywords: "fb beitrag",
  }),
  px("facebook-hochformat", "facebook", "Facebook-Hochformat", "Feed 4:5", 1080, 1350, [], {
    keywords: "fb beitrag portrait",
  }),
  px("facebook-link", "facebook", "Facebook-Linkbild", "Link-Vorschau 1,91:1", 1200, 628, [], {
    keywords: "fb link og vorschau quer",
  }),
  px(
    "facebook-titelbild",
    "facebook",
    "Facebook-Titelbild",
    "Seite / Profil",
    1640,
    624,
    ["Am Handy werden links und rechts je ca. 10 % abgeschnitten."],
    { exportAs: "jpeg", keywords: "fb cover header titelbild" },
  ),
  px("facebook-event", "facebook", "Facebook-Veranstaltung", "Titelbild für Events", 1920, 1005, [], {
    keywords: "fb event veranstaltung",
  }),
  video(
    "facebook-reel",
    "facebook",
    "Facebook-Reel",
    "Video 9:16",
    1080,
    1920,
    {
      ideal: [15, 30],
      max: 90,
      note: "15–30 Sekunden sind ideal; bis 90 Sekunden zählen als Reel.",
    },
    [HOOK_TIP, STORY_TIP, CAPTION_TIP],
    { keywords: "fb reel reels" },
  ),
  px("facebook-story", "facebook", "Facebook-Story", "Story 9:16", 1080, 1920, [STORY_TIP], { keywords: "fb story" }),
  // LinkedIn
  px("linkedin-post", "linkedin", "LinkedIn-Post", "Feed, quadratisch", 1080, 1080, [], { keywords: "li beitrag" }),
  px("linkedin-hochformat", "linkedin", "LinkedIn-Hochformat", "Feed 4:5", 1080, 1350, [], {
    keywords: "li beitrag portrait",
  }),
  px("linkedin-quer", "linkedin", "LinkedIn-Querformat", "Feed / Link 1,91:1", 1200, 628, [], {
    popular: true,
    keywords: "li link quer",
  }),
  px(
    "linkedin-dokument",
    "linkedin",
    "LinkedIn-Dokument (Carousel)",
    "PDF zum Durchblättern",
    1080,
    1350,
    ["Als PDF exportieren und bei LinkedIn als „Dokument“ hochladen."],
    { multi: true, exportAs: "pdf", keywords: "li carousel pdf dokument slides" },
  ),
  video(
    "linkedin-video",
    "linkedin",
    "LinkedIn-Video",
    "Video 4:5 im Feed",
    1080,
    1350,
    {
      ideal: [30, 90],
      max: 600,
      note: "30–90 Sekunden für den Feed; Ton ist meist aus – Untertitel sind Pflicht.",
    },
    [CAPTION_TIP, "Gleich am Anfang sagen, worum es geht und was man lernt."],
    { keywords: "li video" },
  ),
  px(
    "linkedin-banner",
    "linkedin",
    "LinkedIn-Profilbanner",
    "Hintergrundbild Profil",
    1584,
    396,
    ["Unten links liegt das Profilfoto darüber – Text nach rechts."],
    { keywords: "li banner header hintergrund profil" },
  ),
  px("linkedin-unternehmen", "linkedin", "LinkedIn-Unternehmensbanner", "Titelbild Unternehmensseite", 1128, 191, [], {
    keywords: "li firma company cover",
  }),
  // X
  px("x-post", "x", "X-Post", "Bild 16:9", 1600, 900, [], { keywords: "twitter tweet x beitrag" }),
  px("x-quadrat", "x", "X-Post quadratisch", "Bild 1:1", 1080, 1080, [], { keywords: "twitter tweet" }),
  video(
    "x-video",
    "x",
    "X-Video",
    "Video 16:9",
    1920,
    1080,
    {
      ideal: [15, 45],
      max: 140,
      note: "Ohne Abo bis 2:20 Minuten; 15–45 Sekunden passen am besten.",
    },
    [HOOK_TIP, CAPTION_TIP],
    { keywords: "twitter tweet video" },
  ),
  px("x-header", "x", "X-Header", "Profil-Titelbild 3:1", 1500, 500, [], { keywords: "twitter header banner" }),
  // Pinterest
  px("pinterest-pin", "pinterest", "Pinterest-Pin", "Standard-Pin 2:3", 1000, 1500, [], {
    popular: true,
    keywords: "pin pinterest",
  }),
  px("pinterest-quadrat", "pinterest", "Pinterest quadratisch", "Pin 1:1", 1000, 1000, [], { keywords: "pin" }),
  video(
    "pinterest-video",
    "pinterest",
    "Pinterest Video-Pin",
    "Video 9:16",
    1080,
    1920,
    {
      ideal: [6, 15],
      max: 300,
      note: "6–15 Sekunden; Pins laufen ohne Ton in Schleife.",
    },
    ["Text groß und lange genug sichtbar – Pins werden im Vorbeiscrollen gesehen."],
    { keywords: "pin idea" },
  ),
  // Threads, WhatsApp, Snapchat, Twitch, Google
  px("threads-post", "threads", "Threads-Post", "Hochformat 4:5", 1080, 1350, [], { keywords: "threads meta" }),
  px("whatsapp-status", "whatsapp", "WhatsApp-Status", "Status 9:16", 1080, 1920, [], {
    exportAs: "jpeg",
    keywords: "whatsapp status story",
  }),
  video(
    "whatsapp-status-video",
    "whatsapp",
    "WhatsApp-Status (Video)",
    "Bewegter Status 9:16",
    1080,
    1920,
    {
      ideal: [5, 30],
      max: 60,
      note: "Bis 60 Sekunden je Status; kleine Datei: im Export „WhatsApp klein“ wählen.",
    },
    [],
    { keywords: "whatsapp status video" },
  ),
  px("whatsapp-bild", "whatsapp", "WhatsApp-Bild / Kanal", "Bild 1:1", 1080, 1080, [], {
    exportAs: "jpeg",
    keywords: "whatsapp kanal channel",
  }),
  px("snapchat", "snapchat", "Snapchat", "Story 9:16", 1080, 1920, [], { keywords: "snap story" }),
  px("twitch-offline", "twitch", "Twitch-Offline-Bild", "16:9", 1920, 1080, [], { keywords: "twitch offline stream" }),
  px("twitch-banner", "twitch", "Twitch-Profilbanner", "Banner", 1200, 480, [], { keywords: "twitch banner" }),
  px("twitch-panel", "twitch", "Twitch-Panel", "Info-Kasten unter dem Stream", 320, 160, [], {
    keywords: "twitch panel",
  }),
  px("google-beitrag", "google", "Google-Beitrag", "Unternehmensprofil 4:3", 1200, 900, [], {
    keywords: "google maps business profil beitrag",
  }),
  // Web & E-Mail
  px(
    "web-hero",
    "web",
    "Website-Titelbild",
    "Hero, Full HD",
    1920,
    1080,
    ["Text links oder mittig, rechts darf das Motiv sein."],
    {
      exportAs: "webp",
      keywords: "website hero header startseite",
    },
  ),
  video(
    "web-video",
    "web",
    "Website-Video (Hintergrund)",
    "Bewegter Hero 16:9",
    1920,
    1080,
    {
      ideal: [6, 20],
      max: 60,
      note: "6–20 Sekunden in Schleife, ohne Ton – als WebM exportieren (kleiner) und MP4 als Ersatz.",
    },
    ["Ruhige Bewegung, damit Text darüber lesbar bleibt.", "Im Export „Website (WebM)“ wählen, Ton aus."],
    { keywords: "website hero hintergrund loop webm" },
  ),
  video(
    "animiertes-gif",
    "web",
    "Animiertes GIF",
    "Für E-Mail, Chat, Website",
    800,
    800,
    {
      ideal: [2, 6],
      max: 15,
      note: "GIFs werden schnell groß: 2–6 Sekunden, wenig Farbverläufe.",
    },
    [
      "GIF hat höchstens 256 Farben – flächige Designs sehen am besten aus.",
      "E-Mail-Programme zeigen oft nur das erste Bild: Das Wichtigste gehört in Szene 1.",
    ],
    { exportAs: "gif", keywords: "gif animation email newsletter sticker" },
  ),
  px("web-banner", "web", "Website-Banner", "Breites Band 3:1", 1500, 500, [], {
    exportAs: "webp",
    keywords: "banner header",
  }),
  px(
    "blog-titelbild",
    "web",
    "Blog- / Vorschaubild",
    "Open-Graph 1,91:1",
    1200,
    630,
    ["So erscheinen Links in WhatsApp, LinkedIn, Facebook und Slack."],
    { popular: true, exportAs: "jpeg", keywords: "og open graph link vorschau blog artikel" },
  ),
  px(
    "email-header",
    "web",
    "E-Mail-Header",
    "Newsletter-Kopf",
    1200,
    400,
    ["Im Mailprogramm 600 px breit – das hier ist die scharfe doppelte Größe."],
    {
      exportAs: "jpeg",
      keywords: "email mail newsletter kopf",
    },
  ),
  px(
    "email-signatur",
    "web",
    "E-Mail-Signatur-Banner",
    "Unter der Signatur",
    1200,
    300,
    ["Im Mailprogramm auf 600 px Breite setzen."],
    {
      exportAs: "png",
      keywords: "signatur email",
    },
  ),
  px(
    "app-icon",
    "web",
    "Icon / Profilbild",
    "Quadratisch 512 px",
    512,
    512,
    ["Im Profil oft rund zugeschnitten – Wichtiges in die Mitte."],
    {
      keywords: "favicon profilbild avatar logo icon",
    },
  ),
  // Werbebanner (IAB)
  px("ad-medium-rectangle", "ads", "Medium Rectangle", "Werbebanner 300 × 250", 300, 250, [], {
    exportAs: "jpeg",
    keywords: "ad anzeige mpu",
  }),
  px("ad-leaderboard", "ads", "Leaderboard", "Werbebanner 728 × 90", 728, 90, [], {
    exportAs: "jpeg",
    keywords: "ad anzeige",
  }),
  px("ad-skyscraper", "ads", "Wide Skyscraper", "Werbebanner 160 × 600", 160, 600, [], {
    exportAs: "jpeg",
    keywords: "ad anzeige",
  }),
  px("ad-half-page", "ads", "Half Page", "Werbebanner 300 × 600", 300, 600, [], {
    exportAs: "jpeg",
    keywords: "ad anzeige",
  }),
  px("ad-billboard", "ads", "Billboard", "Werbebanner 970 × 250", 970, 250, [], {
    exportAs: "jpeg",
    keywords: "ad anzeige",
  }),
  px("ad-mobile", "ads", "Mobile Banner", "Werbebanner 320 × 100", 320, 100, [], {
    exportAs: "jpeg",
    keywords: "ad anzeige handy",
  }),
  // Präsentation & Bildschirm
  px("praesentation-16-9", "praesentation", "Präsentation 16:9", "Folien in Full HD", 1920, 1080, [], {
    popular: true,
    multi: true,
    exportAs: "pdf",
    keywords: "folien slides powerpoint keynote beamer",
  }),
  px("praesentation-4-3", "praesentation", "Präsentation 4:3", "Ältere Beamer", 1600, 1200, [], {
    multi: true,
    exportAs: "pdf",
    keywords: "folien slides beamer",
  }),
  px("bildschirm-4k", "praesentation", "Bildschirm 4K", "Fernseher, Digital Signage", 3840, 2160, [], {
    exportAs: "jpeg",
    keywords: "tv fernseher monitor uhd signage",
  }),
  px("bildschirm-hochkant", "praesentation", "Bildschirm hochkant", "Info-Monitor 9:16", 1080, 1920, [], {
    exportAs: "jpeg",
    keywords: "digital signage stele monitor schaufenster",
  }),
  px(
    "hintergrund-video",
    "praesentation",
    "Videokonferenz-Hintergrund",
    "Teams, Zoom 16:9",
    1920,
    1080,
    ["Die Mitte bleibt hinter Ihnen verdeckt – Logo oben links oder rechts."],
    { exportAs: "jpeg", keywords: "teams zoom meet hintergrund" },
  ),
  // Druck
  print("flyer-a4", "druck", "Flyer A4", "Einseitig", "a4-1", "portrait", "210×297 mm", [], {
    popular: true,
    keywords: "din a4 blatt aushang",
  }),
  print(
    "flyer-a4-beidseitig",
    "druck",
    "Flyer A4 beidseitig",
    "Vorder- und Rückseite",
    "a4-2",
    "portrait",
    "210×297 mm",
    [],
    {
      keywords: "din a4 speisekarte",
    },
  ),
  print("flyer-a5", "druck", "Flyer A5", "Einseitig", "a5-1", "portrait", "148×210 mm", [], {
    popular: true,
    keywords: "din a5 handzettel",
  }),
  print(
    "flyer-a5-beidseitig",
    "druck",
    "Flyer A5 beidseitig",
    "Vorder- und Rückseite",
    "a5-2",
    "portrait",
    "148×210 mm",
    [],
    {
      keywords: "din a5",
    },
  ),
  print("postkarte-a6", "druck", "Postkarte A6", "Vorder- und Rückseite", "a6-2", "landscape", "148×105 mm", [], {
    keywords: "karte einladung gutschein",
  }),
  print("din-lang", "druck", "DIN lang", "Flyer 99 × 210 mm", "dl-2", "portrait", "99×210 mm", [], {
    keywords: "dl flyer gutschein",
  }),
  print("wickelfalz", "druck", "Wickelfalz-Flyer", "6 Seiten, gefalzt", "wickelfalz", "landscape", "297×210 mm", [], {
    keywords: "falzflyer 6 seiten prospekt",
  }),
  print("zickzack", "druck", "Zickzackfalz-Flyer", "6 Seiten, Leporello", "zickzack", "landscape", "297×210 mm", [], {
    keywords: "leporello falzflyer",
  }),
  print("klappkarte", "druck", "Klappkarte A5", "A4 einmal gefalzt", "klappkarte", "landscape", "297×210 mm", [], {
    keywords: "einladung grusskarte karte",
  }),
  print("visitenkarte", "druck", "Visitenkarte", "85 × 55 mm", "business-card", "landscape", "85×55 mm", [], {
    popular: true,
    keywords: "business card kontakt",
  }),
  mm("flyer-quadrat", "druck", "Quadratischer Flyer", "210 × 210 mm", 210, 210, [], { keywords: "quadrat" }),
  mm("us-letter", "druck", "US Letter", "Amerikanisches Briefformat", 215.9, 279.4, [], { keywords: "letter usa" }),
  mm("einladung-a6", "druck", "Einladung A6 einseitig", "Karte 105 × 148 mm", 105, 148, [], {
    keywords: "einladung karte",
  }),
  mm("gutschein-dl", "druck", "Gutschein DIN lang einseitig", "210 × 99 mm", 210, 99, [], {
    keywords: "gutschein voucher",
  }),
  mm("ticket", "druck", "Eintrittskarte", "150 × 60 mm", 150, 60, [], { keywords: "ticket eintritt karte" }),
  mm(
    "aufkleber-rund",
    "druck",
    "Aufkleber 50 × 50 mm",
    "Rund oder eckig",
    50,
    50,
    ["Für runde Aufkleber eine Kreisform als Hintergrund nutzen."],
    {
      keywords: "sticker etikett label",
    },
  ),
  mm("etikett", "druck", "Etikett 70 × 37 mm", "Flaschen, Gläser, Versand", 70, 37, [], { keywords: "etikett label" }),
  mm("tischaufsteller", "druck", "Tischaufsteller A6", "Hoch, einseitig", 105, 148, [], {
    keywords: "aufsteller tisch",
  }),
  mm("urkunde", "druck", "Urkunde A4 quer", "Zertifikat, Gutschein", 297, 210, [], {
    keywords: "zertifikat urkunde quer",
  }),
  mm(
    "briefpapier",
    "druck",
    "Briefpapier A4",
    "Briefbogen",
    210,
    297,
    ["Oben Logo, unten Kontakt – der Brieftext bleibt frei."],
    {
      keywords: "brief papier geschaeftspapier",
    },
  ),
  // Poster & Großformat
  print("poster-a3", "grossformat", "Poster A3", "297 × 420 mm", "a3-poster", "portrait", "297×420 mm", [], {
    popular: true,
    keywords: "plakat aushang",
  }),
  mm("poster-a2", "grossformat", "Poster A2", "420 × 594 mm", 420, 594, [], { keywords: "plakat" }),
  mm("poster-a1", "grossformat", "Poster A1", "594 × 841 mm", 594, 841, [], { keywords: "plakat" }),
  mm("poster-a0", "grossformat", "Poster A0", "841 × 1189 mm", 841, 1189, [], { keywords: "plakat" }),
  mm("poster-50-70", "grossformat", "Poster 50 × 70 cm", "Bilderrahmen-Format", 500, 700, [], {
    keywords: "plakat rahmen",
  }),
  mm(
    "rollup-1-2",
    "grossformat",
    "Roll-up 85 × 200 cm (1:2)",
    "Messe-Aufsteller, halbe Größe",
    425,
    1000,
    [
      "Im Maßstab 1:2 angelegt – der Druckerei „Maßstab 1:2, bitte auf 85 × 200 cm skalieren“ sagen.",
      "Unten ca. 10 cm (hier 5 cm) verschwinden im Fuß – dort nichts Wichtiges.",
    ],
    { keywords: "rollup roll-up messe banner aufsteller" },
  ),
  mm(
    "banner-quer",
    "grossformat",
    "Banner 300 × 100 cm (1:3)",
    "Zaun, Bühne – Maßstab 1:3",
    1000,
    333.3,
    ["Im Maßstab 1:3 angelegt – der Druckerei sagen."],
    { keywords: "transparent plane zaunbanner" },
  ),
];

export const PRESET_BY_ID: Record<string, FormatPreset> = Object.fromEntries(
  FORMAT_PRESETS.map(preset => [preset.id, preset]),
);

const fold = (value: string) =>
  value
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "");

/** Suche über Name, Zweck, Plattform, Maße, Verhältnis und Suchwörter; alle Wörter müssen passen. */
export function searchPresets(query: string, list: FormatPreset[] = FORMAT_PRESETS): FormatPreset[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return list;
  return list.filter(preset => {
    const haystack = fold(
      `${preset.id} ${preset.name} ${preset.use} ${PLATFORM_BY_ID[preset.platform].name} ${preset.dims} ${preset.dims.replace(/\./g, "")} ${preset.ratio} ${preset.keywords} ${preset.exportAs}`,
    );
    return words.every(word => haystack.includes(word));
  });
}

/** Passendes Katalogformat zu einem Design (gespeichertes doc.preset, sonst über Typ und Größe). */
export function presetFor(doc: { type: FlyerType; size?: CustomSize; preset?: string }): FormatPreset | null {
  if (doc.preset && PRESET_BY_ID[doc.preset]) return PRESET_BY_ID[doc.preset];
  if (doc.type !== "custom") return FORMAT_PRESETS.find(preset => preset.type === doc.type) ?? null;
  const size = doc.size;
  if (!size) return null;
  return (
    FORMAT_PRESETS.find(
      preset =>
        preset.size &&
        preset.size.unit === size.unit &&
        Math.abs(preset.size.width - size.width) < 0.3 &&
        Math.abs(preset.size.height - size.height) < 0.3,
    ) ?? null
  );
}

/** Was „Anlegen“ braucht: Typ, Ausrichtung (nur bei drehbaren Druckformaten frei) und ggf. eigene Größe. */
export function choiceOf(preset: FormatPreset): {
  type: FlyerType;
  orientation: Orientation;
  size?: CustomSize;
  preset: string;
} {
  const info = formatInfo[preset.type];
  const orientation = info.orientable
    ? preset.orientation
    : info.px && info.px.width > info.px.height
      ? "landscape"
      : "portrait";
  return { type: preset.type, orientation, ...(preset.size ? { size: preset.size } : {}), preset: preset.id };
}
