import { mkdirSync, readdirSync, symlinkSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

/**
 * co:mondi has its own brand package in the Presentation Studio (brands/site, with its own start deck) and no picture
 * set of the starter in public/media/motifs. The starter's tests describe a website without the first and with the
 * second: this links the studio's files into `root`, leaves the brand package out, adds a small picture set and works
 * there. co:mondi's own side is covered by tests/comondi-presentation-studio.test.ts.
 */
export async function enterNeutralProject(root: string) {
  const repository = process.cwd();
  const studio = "src/lib/presentation-studio";
  const entries = [
    ...readdirSync(path.join(repository, studio))
      .filter(name => name !== "brands")
      .map(name => path.join(studio, name)),
    path.join(studio, "brands/neutral"),
    "src/assets/flyer-fonts",
  ];
  for (const entry of entries) {
    mkdirSync(path.dirname(path.join(root, entry)), { recursive: true });
    symlinkSync(path.join(repository, entry), path.join(root, entry));
  }
  const pictures = path.join(root, "public/media/motifs");
  mkdirSync(pictures, { recursive: true });
  for (const [index, name] of ["hero-wide", "stage", "quarter", "band-1"].entries())
    await sharp({ create: { width: 64, height: 36, channels: 3, background: { r: 40 + index * 50, g: 90, b: 120 } } })
      .webp()
      .toFile(path.join(pictures, `${name}.webp`));
  process.chdir(root);
  return () => process.chdir(repository);
}
