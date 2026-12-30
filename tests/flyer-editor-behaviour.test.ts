import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { imagePages, pixelSize } from "../src/components/admin/flyers/image-export";
import { composeFrame, type ComposeContext } from "../src/components/admin/flyers/video/compose";
import { adminFlyerEnglish } from "../src/lib/admin-i18n/flyers.en";
import { adminWorkspaceEnglish } from "../src/lib/admin-i18n/workspace.en";
import { hasElement } from "../src/lib/flyers/geometry";
import { textStyleKey } from "../src/lib/flyers/rich-text";
import { resizeDocument } from "../src/lib/flyers/resize";
import { serialized } from "../src/lib/flyers/save-queue";
import { blankDocument, documentSchema, type FlyerDocument } from "../src/lib/flyers/schema";
import { wheelZoom } from "../src/lib/flyers/touch";
import { enteredNumber } from "../src/lib/flyers/units";
import { enteredSeconds } from "../src/lib/flyers/video";

const source = (file: string) => readFileSync(path.join("src/components/admin", file), "utf8");

test("saves that wait for the same running save go out one after another, each with the newest revision", async () => {
  // The server of this test accepts a save only on the current revision, like PUT /api/admin/flyers/item.
  let stored = 1;
  let revision = 1;
  const answers: string[] = [];
  const running: { current: Promise<boolean> | null } = { current: null };
  const save = (name: string) =>
    serialized(running, async () => {
      const sent = revision;
      await new Promise(resolve => setTimeout(resolve, 5));
      if (sent !== stored) {
        answers.push(`${name} 409`);
        return false;
      }
      revision = ++stored;
      answers.push(`${name} ok`);
      return true;
    });
  await Promise.all([save("first"), save("autosave"), save("Ctrl+S"), save("leave")]);
  assert.deepEqual(answers, ["first ok", "autosave ok", "Ctrl+S ok", "leave ok"]);
  assert.equal(running.current, null);
  await assert.rejects(serialized(running, () => Promise.reject(new Error("offline"))));
  assert.equal(running.current, null, "a failed save does not block the next one");
  assert.match(source("flyers/flyer-editor.tsx"), /serialized\(saving,/);
});

test("„Format ändern“ stores the converted document as a new design", () => {
  const copy = resizeDocument(blankDocument("a5-1"), "story", "portrait");
  assert.equal(documentSchema.parse(copy).type, "story");
  // /duplicate copies the stored original and refuses a document; the converted one goes to the create address.
  const dialog = source("flyers/flyer-editor.tsx").split("function ResizeDialog(")[1];
  assert.match(dialog, /"\/api\/admin\/flyers", \{\s*method: "POST"/);
  assert(!dialog.includes("/api/admin/flyers/duplicate"));
});

test("images of folded formats have the chosen resolution and one image per side of the sheet", () => {
  for (const [type, width, height, count] of [
    ["wickelfalz", 297, 210, 2],
    ["zickzack", 297, 210, 2],
    ["a5-1", 148, 210, 1],
  ] as const) {
    const pages = imagePages(blankDocument(type));
    assert.equal(pages.length, count, type);
    for (const page of pages) {
      assert(Math.abs(page.width - width) < 0.01 && Math.abs(page.height - height) < 0.01, type);
      const dpi = pixelSize(page.width, page.height, "300").width / (width / 25.4);
      assert(Math.abs(dpi - 300) < 1, `${type}: ${dpi} dpi`);
    }
  }
  assert.deepEqual(pixelSize(imagePages(blankDocument("story"))[0].width, 1, "1x").width, 1080);
});

test("a caption time can be typed digit by digit and is limited only when the entry is done", () => {
  // Start 5 s, end between 5.1 and 30 s: "1" on the way to "12" is not applied and not replaced by 5.1.
  assert.equal(enteredSeconds("1", 5.1, 30), null);
  assert.equal(enteredSeconds("12", 5.1, 30), 12);
  assert.equal(enteredSeconds("1", 5.1, 30, true), 5.1);
  assert.equal(enteredSeconds("99", 5.1, 30, true), 30);
  assert.equal(enteredSeconds("7,25", 5.1, 30), 7.25);
  assert.equal(enteredSeconds("", 0, 30, true), null);
});

test("leaving a number field without typing changes nothing", () => {
  // 10.04 is shown as "10": applying the shown text would move the element.
  assert.equal(enteredNumber("10", "10"), null);
  assert.equal(enteredNumber("", "10"), null);
  assert.equal(enteredNumber("abc", "10"), null);
  assert.equal(enteredNumber("10,5", "10"), 10.5);
  assert.equal(enteredNumber("500", "10", 0, 200), 200);
});

test("continuous text style changes share one undo step per text, others do not", () => {
  assert.equal(textStyleKey({ color: "#111111" }, ["a"]), textStyleKey({ color: "#222222" }, ["a"]));
  assert.notEqual(textStyleKey({ color: "#111111" }, ["a"]), textStyleKey({ color: "#111111" }, ["b"]));
  assert.notEqual(textStyleKey({ color: "#111111" }, ["a"]), textStyleKey({ size: 12 }, ["a"]));
  assert.equal(textStyleKey({ weight: 700 }, ["a"]), "");
});

test("after undo a removed element counts as missing", () => {
  const doc = blankDocument("a5-1");
  assert.equal(hasElement(doc, "text-1"), false);
  doc.panels[0].elements.push({ id: "text-1" } as FlyerDocument["panels"][number]["elements"][number]);
  assert.equal(hasElement(doc, "text-1"), true);
});

test("wheel zoom follows a trackpad pinch gently and a mouse notch by a quarter", () => {
  const limits = { min: 0.5, max: 40 };
  const pinch = wheelZoom(2, { deltaY: -2, deltaMode: 0 }, limits);
  assert(pinch > 2 && pinch < 2.05, String(pinch));
  assert.equal(wheelZoom(2, { deltaY: -120, deltaMode: 0 }, limits), 2.5);
  assert.equal(wheelZoom(2, { deltaY: 3, deltaMode: 1 }, limits), 1.6);
  assert.equal(wheelZoom(0.5, { deltaY: 100, deltaMode: 0 }, limits), 0.5);
  assert.equal(wheelZoom(40, { deltaY: -100, deltaMode: 0 }, limits), 40);
});

test("a crossfade in the exported video blends the finished scene, not each element", async () => {
  const doc: FlyerDocument = { ...blankDocument("story"), video: { fps: 30 } };
  doc.panels = [
    { ...doc.panels[0], id: "one", scene: { duration: 2 } },
    { ...doc.panels[0], id: "two", scene: { duration: 2, transition: "fade", transitionDuration: 1 } },
  ];
  type Draw = { image: unknown; alpha: number };
  const surface = () => {
    const draws: Draw[] = [];
    const saved: number[] = [];
    const context = {
      canvas: {},
      globalAlpha: 1,
      save: () => saved.push(context.globalAlpha),
      restore: () => (context.globalAlpha = saved.pop() ?? 1),
      fillRect: () => draws.push({ image: "background", alpha: context.globalAlpha }),
      drawImage: (image: unknown) => draws.push({ image, alpha: context.globalAlpha }),
      clearRect() {},
      translate() {},
      scale() {},
    };
    return { draws, context: context as unknown as CanvasRenderingContext2D };
  };
  const output = surface();
  const scene = surface();
  const layer = (name: string) => ({ kind: "bitmap", bitmap: name, x: 0, y: 0, w: 1, h: 1 });
  await composeFrame(
    {
      doc,
      layers: [
        { panelId: "one", items: [layer("old")] },
        { panelId: "two", items: [layer("new")] },
      ],
      clips: {},
      width: 108,
      height: 192,
      page: { width: 270, height: 480 },
      k: 0.4,
      scene: scene.context,
      filters: false,
    } as unknown as ComposeContext,
    output.context,
    2.3,
  );
  assert.deepEqual(scene.draws, [
    { image: "background", alpha: 1 },
    { image: "new", alpha: 1 },
  ]);
  const blended = output.draws.filter(draw => draw.alpha < 1);
  assert.equal(blended.length, 1, "exactly one transparent drawing: the finished scene");
  assert.equal(blended[0].image, scene.context.canvas);
});

test("progress messages and choices from lists have an English text", () => {
  const english = (key: string) =>
    [...adminWorkspaceEnglish, adminFlyerEnglish].some(dictionary => Object.hasOwn(dictionary, key));
  const missing: string[] = [];
  let count = 0;
  for (const directory of ["flyers", "flyers/video"])
    for (const file of readdirSync(path.join("src/components/admin", directory)).filter(name => /\.tsx?$/.test(name)))
      for (const [, quote, text] of source(`${directory}/${file}`).matchAll(
        /\b(?:progress|onProgress)\?\.\(\s*(["`])((?:(?!\1).)+)\1/g,
      )) {
        count++;
        if (quote === '"' ? !english(text) : /[a-zäöü]{3}/.test(text.replace(/\$\{[^}]*\}/g, "")))
          missing.push(`${file}: ${text}`);
      }
  assert(count > 6, `${count} messages found`);
  assert.deepEqual(missing, []);
  const layouts = source("area/blog-setup.tsx").match(/const layoutNames[^{]*\{([^}]+)\}/)![1];
  for (const [, label] of layouts.matchAll(/"([^"]+)"/g)) assert(english(label), label);
  const areas = readdirSync("src/components/admin/area")
    .filter(name => /\.tsx?$/.test(name))
    .map(name => `area/${name}`);
  for (const file of ["admin-app.tsx", "site-settings.tsx", "section-inspector-controls.tsx", ...areas])
    for (const [, text] of source(file).matchAll(/\b(?:t|adminText)\(\s*"((?:[^"\\]|\\.)+)"/g))
      assert(english(JSON.parse(`"${text}"`)), `${file}: ${text}`);
});

test("the workspace asks before it leaves a design whose changes could not be saved", () => {
  const app = source("admin-app.tsx");
  assert.match(app, /onUnsavedChange=\{setFlyerUnsaved\}/);
  assert.match(app, /flyerUnsaved === "failed" &&\s*view === "flyers" &&\s*next !== view &&\s*!window\.confirm/);
  assert.match(app.split("async function logout(")[1].slice(0, 700), /flyerUnsaved !== null/);
});

test("undoing back to the stored design ends the unsaved state, but follows a save that is still running", () => {
  const editor = readFileSync("src/components/admin/flyers/flyer-editor.tsx", "utf8");
  assert.match(editor, /if \(dirtyJson === saved\.current && !saving\.current\) \{\s*setSave\("saved"\);\s*return;/);
});

test("the second layer of a hero heading breaks its lines like the h1", () => {
  const panorama = readFileSync("src/styles/site.css", "utf8");
  for (const limit of ["10 4 4", "13 5 5"])
    assert.match(
      panorama,
      new RegExp(`\\.ws-section \\.ws-panorama-heading-cut \\{\\s*hyphenate-limit-chars: ${limit};`),
    );
  const cinema = readFileSync("src/styles/variant-immersive.css", "utf8");
  assert.match(cinema, /\.iv-cinema-heading \{[^}]*text-wrap: balance;/);
});
