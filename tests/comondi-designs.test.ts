import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { COMONDI_DESIGNS, comondiDesigns, isComondiDesign, isStageDesign } from "../src/lib/comondi-designs";
import { comondiMotionSchema } from "../src/lib/validation";
import { defaultComondiMotion } from "../src/lib/comondi-motion";
import { comondiDesigns as designChoices } from "../src/components/admin/design/comondi";
import type { SiteConfig, WebsiteContent } from "../src/lib/types";
import { filmOrder, nearestStop } from "../src/components/site/comondi/designs/film";
import { restingPosition } from "../src/components/site/comondi/designs/motion";
import { footerContent, ownPicture } from "../src/components/site/comondi/designs/kit";
import seed from "../src/data/content.json";
import { withSmallImages } from "../src/components/admin/site-miniature-tree";

const root = new URL("../", import.meta.url).pathname;
const read = (file: string) => readFileSync(path.join(root, file), "utf8");

test("every design has a name, a note and colours, can be saved and is offered in the CMS and in the design switch", () => {
  for (const design of COMONDI_DESIGNS) {
    assert(isComondiDesign(design));
    assert(comondiDesigns[design].name && comondiDesigns[design].note.length > 20);
    assert.equal(new Set(comondiDesigns[design].colors).size, 4);
    assert(comondiMotionSchema.safeParse({ ...defaultComondiMotion, design }).success);
  }
  assert(!isComondiDesign("anders") && !isComondiDesign(undefined));
  assert(!comondiMotionSchema.safeParse({ ...defaultComondiMotion, design: "anders" }).success);
  const switcher = "src/components/site/comondi/design-switch.tsx";
  assert.match(read(switcher), /COMONDI_DESIGNS\.map\(/, `${switcher} lists every design`);
  // The design area of the CMS offers all of them and marks the chosen one.
  const config = { comondiMotion: { ...defaultComondiMotion, design: "gipfel" } } as SiteConfig;
  const choices = designChoices(config);
  assert.deepEqual(
    choices.map(choice => choice.key),
    COMONDI_DESIGNS.map(design => "design-" + design),
  );
  assert.deepEqual(
    choices.filter(choice => choice.chosen).map(choice => choice.name),
    ["Gipfel"],
  );
});

test("a design with its own frame loads on demand: neither its code nor its stylesheet is part of the other designs", () => {
  const index = read("src/components/site/comondi/designs/index.tsx");
  for (const design of COMONDI_DESIGNS.filter(isStageDesign)) {
    assert(existsSync(path.join(root, `src/components/site/comondi/designs/${design}/index.tsx`)));
    assert.doesNotMatch(index, new RegExp(`from "\\./${design}`), `${design} is only loaded with import()`);
    assert.equal(index.match(new RegExp(`import\\("\\./${design}"\\)`, "g"))?.length, 3);
  }
});

test("the film loads its stops first, then the way between them from coarse to fine", () => {
  const order = filmOrder(20, [0, 9, 19, 40]);
  assert.deepEqual(order.slice(0, 3), [0, 9, 19]);
  assert.deepEqual(order.slice(3, 5), [8, 16]);
  assert.equal(new Set(order).size, 20);
  assert.equal(order.length, 20);
  assert.deepEqual(filmOrder(20, [0, 9, 19], true), [0, 9, 19], "reduced motion only needs the stops");
  assert.equal(nearestStop([0, 9, 19], 13), 9);
});

test("the camera rests at every stop and moves only between them", () => {
  assert.equal(restingPosition(0, 5), 0);
  assert.equal(restingPosition(1, 5), 4);
  assert.equal(restingPosition(0.25, 5), 1);
  assert.equal(restingPosition(0.25 + 0.04, 5), 1, "just behind a stop the scene still stands");
  assert(restingPosition(0.375, 5) > 1.4 && restingPosition(0.375, 5) < 1.6);
  let last = 0;
  for (let step = 0; step <= 100; step++) {
    const now = restingPosition(step / 100, 5);
    assert(now >= last, "never backwards");
    last = now;
  }
});

test("pictures of the design scenes stay small enough for a phone connection", () => {
  const folder = path.join(root, "public/comondi");
  for (const design of COMONDI_DESIGNS.filter(isStageDesign)) {
    if (!existsSync(path.join(folder, design))) continue;
    const files = readdirDeep(path.join(folder, design));
    for (const file of files) assert(statSync(file).size < 420_000, `${file} is too large`);
  }
});
function readdirDeep(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory() ? readdirDeep(path.join(dir, entry.name)) : [path.join(dir, entry.name)],
  );
}

test("the planet of the older designs gives way to a scene, also as a small picture of the CMS", () => {
  const picture = (src: string) => ({ src, alt: "", position: "50% 50%" });
  assert.equal(ownPicture(picture("/comondi/planet-poster.webp")), undefined);
  const [small] = withSmallImages([picture("/comondi/planet-poster.webp")]);
  assert.notEqual(small.src, "/comondi/planet-poster.webp");
  assert.equal(ownPicture(small), undefined);
  assert.equal(ownPicture(picture("/media/team.webp"))?.src, "/media/team.webp");
  assert.equal(ownPicture(undefined), undefined);
});

test("every design names its typefaces itself, so that two designs on one screen keep their own letters", () => {
  const files = (dir: string): string[] =>
    readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap(entry =>
      entry.isDirectory() ? files(`${dir}/${entry.name}`) : /\.tsx?$/.test(entry.name) ? [`${dir}/${entry.name}`] : [],
    );
  const names = files("src/components").flatMap(file =>
    [...read(file).matchAll(/const (\w+) = localFont\(/g)].map(match => match[1]),
  );
  assert(names.length >= 8);
  assert.deepEqual(
    names.filter((name, index) => names.indexOf(name) !== index),
    [],
  );
});

test("the footer of the designs replaces the tokens of the copyright line", () => {
  const site = structuredClone((seed as unknown as WebsiteContent).config);
  site.legalName = "Beispiel GmbH";
  site.footer = { ...site.footer!, copyright: "© {year} {name}" };
  assert.equal(footerContent(site, false).copyright, `© ${new Date().getFullYear()} Beispiel GmbH`);
  assert.equal(footerContent({ ...site, footer: undefined }, false).copyright.includes("{"), false);
});
