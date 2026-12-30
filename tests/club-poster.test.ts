import test from "node:test";
import assert from "node:assert/strict";
import { nameRows, posterHeight, setPoster, shirtText, wordStretch, type PosterLine } from "../src/lib/club/poster";

const one = (text: string, size: number, more: { min?: number; max?: number } = {}): PosterLine => {
  const lines = setPoster([{ text, size, ...more }]);
  assert.equal(lines.length, 1, text);
  return lines[0];
};

test("every line of the poster fills the measure at the wished size by changing the width of its letters", () => {
  const time = one("18:30", 54);
  assert(time.stretch >= 62 && time.stretch < 75, "figures stand narrow to stand tall: " + time.stretch);
  assert(Math.abs(time.size - 54) < 1.2, "size " + time.size);
  const question = one("Bist du dabei?", 14);
  assert(Math.abs(question.size - 14) < 0.3 && question.stretch > 90 && question.stretch < 125);
  const score = one("3:1", 54);
  assert.equal(score.stretch, 125, "a short score takes the widest letters");
  assert(score.size > 50 && score.size < 62);
});

test("long names break into balanced lines, one long word keeps its letters and shrinks", () => {
  const lines = setPoster([{ text: "gegen SV Blau-Weiß Hinterwalden Oberbach", size: 14, min: 9 }]);
  assert.equal(lines.length, 2);
  assert.equal(lines.map(line => line.text).join(" "), "gegen SV Blau-Weiß Hinterwalden Oberbach");
  for (const line of lines) assert(line.size >= 9, line.text + " " + line.size);
  const [word, ...rest] = setPoster([{ text: "Spielvereinigungsgemeinschaft", size: 14, min: 12 }]);
  assert.equal(rest.length, 0);
  assert.equal(word.stretch, 62);
  assert(word.size > 8 && word.size < 12);
  // Places with a hyphen may break there; the hyphen stays at the end of its line.
  const places = setPoster([{ text: "gegen Oberwiesenthal-Hammerunterwiesenthal", size: 13, min: 9.4, max: 24 }]);
  assert.deepEqual(
    places.map(line => line.text),
    ["gegen Oberwiesenthal-", "Hammerunterwiesenthal"],
  );
});

test("the name of a club is always complete and fills one to three lines", () => {
  const lines = (name: string) => nameRows(name).map(row => row.text);
  assert.deepEqual(lines("TSV Au"), ["TSV Au"]);
  assert.deepEqual(lines("1. FC Köln"), ["1. FC Köln"]);
  assert.deepEqual(lines("TSV Musterstadt"), ["TSV", "Musterstadt"]);
  assert.deepEqual(lines("SpVgg Unterhaching-Ottobrunn 1925 e. V."), ["SpVgg Unterhaching-", "Ottobrunn 1925 e. V."]);
  assert.deepEqual(lines("SG Beispiel/Musterheim"), ["SG Beispiel/", "Musterheim"]);
  assert.equal(lines("Turn- und Sportverein Eintracht 1848 Hinterwalden-Oberbach e. V.").length, 3);
  assert.deepEqual(lines("Spielvereinigungsgemeinschaft Au"), ["Spielvereinigungsgemeinschaft", "Au"]);
  assert.deepEqual(setPoster(nameRows("  ")), []);
  for (const name of [
    "TSV Au",
    "TSV Musterstadt",
    "SpVgg Unterhaching-Ottobrunn 1925 e. V.",
    "Turn- und Sportverein Eintracht 1848 Hinterwalden-Oberbach e. V.",
    "Spielvereinigungsgemeinschaft Au",
  ]) {
    const set = setPoster(nameRows(name));
    assert.equal(
      set
        .map(line => line.text)
        .join(" ")
        .replace(/([-/]) /gu, "$1"),
      name.replace("Turn- und", "Turn-und"),
    );
    // The same line without a limit fills the measure exactly, so a size up to that one never leaves the stage.
    for (const line of set) {
      const [full] = setPoster([{ text: line.text, size: line.size, max: 900 }]);
      assert(line.size <= full.size + 0.02, `${line.text}: ${line.size} of ${full.size}`);
    }
    assert(posterHeight(set) < 60, `${name} is ${posterHeight(set)} high`);
  }
  const [long, rest] = setPoster(nameRows("Spielvereinigungsgemeinschaft Au"));
  assert(rest.size <= long.size * 1.81, "a short rest never towers over the name");
});

test("a line of the poster never ends inside 1. FC, St. Pauli or e. V.", () => {
  const texts = (text: string) => setPoster([{ text, size: 14, min: 13 }]).map(line => line.text);
  assert.deepEqual(texts("gegen 1. FC Beispielheim"), ["gegen 1. FC", "Beispielheim"]);
  assert.deepEqual(texts("gegen den FC St. Musterberg"), ["gegen den FC", "St. Musterberg"]);
  assert.deepEqual(texts("gegen SV Musterdorf e. V."), ["gegen SV", "Musterdorf e. V."]);
});

test("short words stop at their limit, empty rows disappear and the last line carries no gap", () => {
  assert.equal(one("frei", 20, { max: 30 }).size, 30);
  assert.deepEqual(setPoster([{ text: "  ", size: 10 }]), []);
  const lines = setPoster([
    { text: "Training heute", size: 14 },
    { text: "18:30", size: 54 },
    { text: "Bist du dabei?", size: 14 },
  ]);
  assert.equal(lines.at(-1)?.gap, 0);
  assert(lines[0].gap > lines[1].gap, "the g of Training needs more room than figures");
  const height = posterHeight(lines);
  assert(height > 58 && height < 76, "three lines stay flatter than wide: " + height);
});

test("accents, capitals beyond Latin and unknown signs are set with the widths of their relatives", () => {
  const plain = one("Sahin", 20);
  const accented = one("Şahin", 20);
  assert.equal(accented.size, plain.size);
  assert.equal(accented.stretch, plain.stretch);
  assert(one("東京", 20).size > 0);
});

test("long words in narrow lists get narrower letters before they have to break", () => {
  assert.equal(wordStretch("Training", 10), undefined);
  assert.equal(wordStretch("gegen SpVgg Beispiel", 10), undefined);
  const long = wordStretch("Mannschaftsbesprechung", 10);
  assert(long !== undefined && long > 65 && long < 90, "stretch " + long);
  // A name may break after its hyphen, so only its longest part counts.
  assert.equal(wordStretch("Oberwiesenthal-Hammerunterwiesenthal", 14), undefined);
  assert.equal(wordStretch("Donaudampfschifffahrtsgesellschaftskapitän", 10), 62);
});

test("numbers and short names fit on the chest of a shirt", () => {
  for (const text of ["7", "10", "99", "U17", "Erste", "Frauen", "Herren 2", "Ü40", "Mädchen", "WWWWWW"]) {
    const chest = shirtText(text)!;
    // The same line set by the poster: its size fills the whole measure, so both together give the width in the shirt.
    const [line] = setPoster([{ text: chest.text, size: 300, max: 900 }]);
    assert.equal(line.stretch, 62);
    assert(chest.stretch >= 62 && chest.stretch <= 78, text + " " + chest.stretch);
    assert((chest.size / line.size) * 100 <= 47.5, `${text} is ${(chest.size / line.size) * 100} wide`);
    assert(chest.size >= 14, text + " " + chest.size);
  }
  assert.equal(shirtText("  "), undefined);
  assert.equal(shirtText("Erste Mannschaft")!.text, "Erste");
  assert.equal(shirtText("Spielgemeinschaft Nord")!.text, "SPI");
  assert(shirtText("7")!.size > shirtText("Erste")!.size, "a number is read from the stand");
});
