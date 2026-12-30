import test from "node:test";
import assert from "node:assert/strict";
import { FORMAT_PRESETS, PLATFORMS, choiceOf, presetFor, searchPresets } from "../src/lib/flyers/format-catalog";
import { FLYER_TYPES, formatInfo, panelsFor } from "../src/lib/flyers/formats";
import { blankDocument, documentSchema, type FlyerDocument } from "../src/lib/flyers/schema";
import { captionsFromText, parseSubtitles, timelineOf, toSrt } from "../src/lib/flyers/video";
import { flyerMediaId, flyerMediaSource, flyerMediaType, flyerMediaUploadSchema } from "../src/lib/flyers/media";
import { FLYER_MEDIA_SOURCE } from "../src/lib/flyers/media-source";
import library from "../src/lib/flyers/template-library.json";

// QR placeholders in the layouts point to the reserved example.com; everything else comes from the website.
// The Design Studio on top of the former Flyer Studio: the format catalogue, the layout library, the video mode and its
// private media. The print rules and the module wiring are tested in flyer-templates and flyer-studio-module.

test("every format of the catalogue opens as a valid blank design, sorted by platform and searchable", () => {
  assert(FORMAT_PRESETS.length >= 80, `${FORMAT_PRESETS.length} formats`);
  const ids = new Set(FORMAT_PRESETS.map(preset => preset.id));
  assert.equal(ids.size, FORMAT_PRESETS.length, "ids are unique");
  const platforms = new Set(PLATFORMS.map(platform => platform.id));
  for (const preset of FORMAT_PRESETS) {
    assert(platforms.has(preset.platform), `${preset.id}: known platform`);
    assert(FLYER_TYPES.includes(preset.type), `${preset.id}: known type`);
    assert(preset.name && preset.use && preset.dims, `${preset.id}: named and measured`);
    const choice = choiceOf(preset);
    const doc = { ...blankDocument(choice.type, choice.orientation, choice.size), preset: choice.preset };
    const parsed = documentSchema.safeParse(doc);
    assert(parsed.success, `${preset.id}: ${parsed.success ? "" : JSON.stringify(parsed.error.issues[0])}`);
    assert.equal(doc.panels.length, panelsFor(choice.type, choice.orientation, { size: choice.size }).length);
    assert.equal(presetFor(doc)?.id, preset.id, `${preset.id}: the design remembers its format`);
  }
  // Search finds formats by platform, size and purpose, also in English words.
  assert(searchPresets("tiktok").every(preset => /tiktok/i.test(JSON.stringify(preset))));
  assert(searchPresets("tiktok").length > 0);
  assert(searchPresets("a4").some(preset => preset.type.startsWith("a4")));
  assert(searchPresets("16:9").length > 0);
  assert.deepEqual(searchPresets("xyzxyz"), []);
});

test("the layout library holds valid designs in the studio's formats, without media of another website", () => {
  const entries = library as { id: string; name: string; group: string; doc: unknown }[];
  assert(entries.length >= 50, `${entries.length} layouts`);
  assert.equal(new Set(entries.map(entry => entry.id)).size, entries.length, "ids are unique");
  for (const entry of entries) {
    assert.match(entry.id, /^[a-z0-9-]{1,60}$/, `${entry.id}: id`);
    assert(entry.name && entry.group, `${entry.id}: named and grouped`);
    const parsed = documentSchema.safeParse(entry.doc);
    assert(parsed.success, `${entry.id}: ${parsed.success ? "" : JSON.stringify(parsed.error.issues[0])}`);
    assert(
      !/\/media\/|blob\.vercel-storage|https?:\/\/(?!example\.com)/.test(JSON.stringify(entry.doc)),
      `${entry.id}: no foreign media`,
    );
    assert(formatInfo[(entry.doc as FlyerDocument).type], `${entry.id}: known format`);
  }
});

test("documents of the former Flyer Studio stay valid; video settings are optional additions", () => {
  for (const type of ["a5-2", "wickelfalz", "klappkarte", "dl-2"] as const) {
    const doc = blankDocument(type);
    assert(!("video" in doc) && !("preset" in doc), "nothing new is added to a print design");
    assert(documentSchema.safeParse(doc).success, type);
  }
  const reel = blankDocument("story");
  reel.panels[0].scene = { duration: 3 };
  reel.panels.push({
    ...structuredClone(reel.panels[0]),
    id: "seite-2",
    scene: { duration: 5, transition: "fade", transitionDuration: 0.4 },
  });
  const music = flyerMediaSource({ id: "0b0c4f6e-3f2a-4c1d-9e8f-1a2b3c4d5e6f", mimeType: "audio/mpeg" });
  reel.video = { fps: 30, music: { src: music, name: "Song.mp3", volume: 0.8, duck: true } };
  assert(documentSchema.safeParse(reel).success, JSON.stringify(documentSchema.safeParse(reel).error?.issues[0]));
  const timeline = timelineOf(reel);
  assert.equal(timeline.scenes.length, 2);
  assert.equal(timeline.scenes[1].transition, "fade");
  assert.equal(timeline.scenes[0].start, 0);
  assert(timeline.total >= 7.5 && timeline.total <= 8, `${timeline.total} s`);
  // Music and clips only from the studio's own private storage.
  const foreign = structuredClone(reel);
  foreign.video = { fps: 30, music: { src: "https://example.org/song.mp3" } };
  assert.equal(documentSchema.safeParse(foreign).success, false, "music from elsewhere is refused");
  const wrongKind = structuredClone(reel);
  wrongKind.video = { fps: 30, music: { src: music.replace(/\.mp3$/, ".mp4") } };
  assert.equal(documentSchema.safeParse(wrongKind).success, false, "a video is not music");
});

test("captions: SRT and WebVTT in, SRT out, text spread over the video", () => {
  const items = parseSubtitles(
    "WEBVTT\n\n00:00:01.000 --> 00:00:02.500\nHallo\n\n00:00:03,000 --> 00:00:04,000\nWelt\n",
  );
  assert.deepEqual(items, [
    { start: 1, end: 2.5, text: "Hallo" },
    { start: 3, end: 4, text: "Welt" },
  ]);
  assert.deepEqual(parseSubtitles(toSrt(items)), items, "SRT round trip");
  const spread = captionsFromText("eins zwei drei vier fünf sechs sieben acht neun zehn", 0, 10, 5);
  assert.equal(spread.length, 2);
  assert.equal(spread[0].start, 0);
  assert.equal(spread.at(-1)!.end, 10);
});

test("uploads of videos and music: known types, size limits, ids and private addresses only", () => {
  assert.equal(flyerMediaType({ type: "video/mp4", name: "clip.mp4" }), "video/mp4");
  assert.equal(flyerMediaType({ type: "audio/x-m4a", name: "song.m4a" }), "audio/mp4");
  assert.equal(flyerMediaType({ type: "", name: "song.mp3" }), "audio/mpeg");
  assert.equal(flyerMediaType({ type: "image/png", name: "bild.png" }), null);
  const id = "0b0c4f6e-3f2a-4c1d-9e8f-1a2b3c4d5e6f";
  const ok = (input: object) =>
    flyerMediaUploadSchema.safeParse({ id, name: "clip.mp4", mimeType: "video/mp4", size: 1000, ...input }).success;
  assert(ok({}));
  assert(!ok({ size: 201 * 1024 * 1024 }), "videos up to 200 MB");
  assert(!ok({ mimeType: "audio/mpeg", name: "song.mp3", size: 41 * 1024 * 1024 }), "music up to 40 MB");
  assert(!ok({ mimeType: "application/octet-stream" }));
  assert(!ok({ id: "../../etc/passwd" }));
  const src = flyerMediaSource({ id, mimeType: "video/mp4" });
  assert.equal(src, `/api/admin/flyers/media/${id}.mp4`);
  assert.match(src, FLYER_MEDIA_SOURCE);
  assert.equal(flyerMediaId(src), id);
  assert.equal(flyerMediaId("/api/admin/flyers/media/../x.mp4"), null);
  assert.equal(flyerMediaId("https://example.org/api/admin/flyers/media/" + id + ".mp4"), null);
});
