import assert from "node:assert/strict";
import test from "node:test";
import { calmLine, datedDays, roundScale } from "../src/components/admin/area/curve-shape";
import {
  busiestDay,
  dayAt,
  daysBetween,
  lastDays,
  periodName,
  reportCsv,
  sourceName,
  spokenPeriod,
  spokenSeconds,
  spokenShare,
  visitsHeading,
} from "../src/components/admin/area/visit-words";
import { interpolateAdminMessage as t } from "../src/lib/admin-i18n/locale";
import type { AnalyticsReport } from "../src/lib/analytics/report";

// The visitor statistics say their numbers in sentences and draw them as one line. Both are free of the browser.

const now = new Date("2026-12-24T11:00:00Z");
const report = (visits: number[], before?: number[]) =>
  ({
    filters: {
      ...lastDays(visits.length, now),
      compare: true,
      device: "",
      path: "",
      source: "",
      campaign: "",
      country: "",
    },
    current: { visits: visits.reduce((sum, value) => sum + value, 0) },
    previous: before && { visits: before.reduce((sum, value) => sum + value, 0) },
    days: visits.map((value, index) => ({
      date: dayAt(visits.length - 1 - index, now),
      visits: value,
      views: value * 2,
      previousVisits: before?.[index] ?? 0,
      previousViews: (before?.[index] ?? 0) * 2,
    })),
  }) as unknown as AnalyticsReport;

test("the heading of the statistics says what came in and what changed", () => {
  assert.equal(visitsHeading(report([3, 4, 5], [2, 3, 4]), t, "de", now), "12 Besuche in 3 Tagen, 3 mehr als davor");
  assert.equal(visitsHeading(report([2, 3, 4], [3, 4, 5]), t, "de", now), "9 Besuche in 3 Tagen, 3 weniger als davor");
  assert.equal(visitsHeading(report([2, 2], [1, 3]), t, "de", now), "4 Besuche in 2 Tagen, genauso viele wie davor");
  assert.equal(visitsHeading(report([1]), t, "de", now), "Ein Besuch heute");
  // Nothing before and nothing now is one sentence, not a comparison of two empty times.
  assert.equal(visitsHeading(report([0, 0], [0, 0]), t, "de", now), "Kein Besuch in 2 Tagen");
  assert.equal(visitsHeading(report([1200, 34]), t, "de", now), "1.234 Besuche in 2 Tagen");
});

test("a period is named by its days, whichever days they are", () => {
  assert.equal(spokenPeriod(lastDays(30, now), t, "de", now), "in 30 Tagen");
  // As a name in the legend "in 30 Tagen" would mean a day to come.
  assert.equal(periodName(lastDays(30, now), t, "de", now), "Letzte 30 Tage");
  assert.equal(periodName(lastDays(1, now), t, "de", now), "Heute");
  assert.equal(periodName({ from: "2026-12-13", to: "2026-12-13" }, t, "de", now), "am 13. Dezember");
  assert.equal(spokenPeriod({ from: "2026-12-13", to: "2026-12-13" }, t, "de", now), "am 13. Dezember");
  assert.equal(
    spokenPeriod({ from: "2026-11-28", to: "2026-12-03" }, t, "de", now),
    "vom 28. November bis 3. Dezember",
  );
  assert.deepEqual(lastDays(7, now), { from: "2026-12-18", to: "2026-12-24" });
  assert.equal(daysBetween("2026-12-18", "2026-12-24"), 7);
  // The change to summer time does not shift a day: days are counted in UTC.
  assert.equal(daysBetween("2026-03-28", "2026-03-30"), 3);
});

test("a busiest day is only named when one stands out", () => {
  assert.equal(busiestDay(report([1, 5, 2]).days)?.visits, 5);
  assert.equal(busiestDay(report([3, 3, 3]).days), null);
  assert.equal(busiestDay(report([0, 1, 0]).days), null);
  assert.equal(busiestDay(report([1, 9]).days), null, "two days are no comparison");
});

test("origins, times and shares are written the way people say them", () => {
  assert.equal(sourceName("www.google.de", t), "Google");
  assert.equal(sourceName("l.instagram.com", t), "Instagram");
  assert.equal(sourceName("t.co", t), "X");
  assert.equal(sourceName("www.hafenkante.example", t), "hafenkante.example");
  assert.equal(sourceName("direkt", t), "Direkt aufgerufen");
  assert.equal(spokenSeconds(42, t), "42 Sek.");
  assert.equal(spokenSeconds(120, t), "2 Min.");
  assert.equal(spokenSeconds(92.4, t), "1 Min. 32 Sek.");
  assert.equal(spokenShare(1, 3, "de").replace(/\s/g, " "), "33 %");
  assert.equal(spokenShare(1, 900, "de").replace(/\s/g, " "), "< 1 %", "something that happened is never 0 %");
  assert.equal(spokenShare(0, 900, "de").replace(/\s/g, " "), "0 %");
  assert.equal(spokenShare(1, 0, "de"), "");
});

test("the numbers open in a German spreadsheet and leave a missing comparison empty", () => {
  const [head, first] = reportCsv(report([3, 4])).split("\r\n");
  assert.equal(head, "\uFEFFDatum (UTC);Seitenaufrufe;Besuche;Vorzeitraum Aufrufe;Vorzeitraum Besuche");
  assert.equal(first, "2026-12-23;6;3;;");
  assert.equal(reportCsv(report([3, 4], [1, 2])).split("\r\n")[2], "2026-12-24;8;4;4;2");
});

test("the scale of the curve has a few round lines and always room for the highest value", () => {
  for (const highest of [0, 1, 2, 3, 7, 10, 23, 48, 99, 101, 640, 1234, 98_765]) {
    const { top, lines } = roundScale(highest);
    assert(top >= highest, `${highest} fits below ${top}`);
    assert(lines.length >= 1 && lines.length <= 4, `${highest}: ${lines.length} lines`);
    assert(lines.every(Number.isInteger), `${highest}: nobody counts half a visit`);
    assert.equal(lines.at(-1), top);
  }
  assert.deepEqual(roundScale(23), { top: 30, lines: [10, 20, 30] });
});

test("the curve never rises above or falls below the days it connects", () => {
  const heights = [0, 40, 40, 12, 90, 3, 3, 60];
  const path = calmLine(heights.map((y, x) => ({ x: x * 10, y })));
  const numbers = path.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
  assert.equal(path.match(/C/g)?.length, heights.length - 1);
  let from = numbers[1];
  for (let at = 2; at < numbers.length; at += 6) {
    const to = numbers[at + 5];
    const [low, high] = [Math.min(from, to), Math.max(from, to)];
    for (const control of [numbers[at + 1], numbers[at + 3]])
      assert(control >= low - 0.1 && control <= high + 0.1, `${control} between ${low} and ${high}`);
    from = to;
  }
  assert.equal(calmLine([]), "");
  assert.equal(
    calmLine([
      { x: 1, y: 2 },
      { x: 3, y: 4 },
    ]),
    "M1 2L3 4",
  );
});

test("dates below the curve stand in equal steps that end with the last day", () => {
  assert.deepEqual(datedDays(30, 1068), [1, 8, 15, 22, 29], "whole weeks: every date is the same day of the week");
  assert.deepEqual(datedDays(30, 310), [1, 15, 29]);
  assert.deepEqual(datedDays(7, 1068), [0, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(datedDays(7, 310), [0, 2, 4, 6]);
  assert.deepEqual(datedDays(1, 300), [0]);
  assert.deepEqual(datedDays(0, 300), []);
  for (const count of [2, 14, 90, 180, 366])
    for (const width of [250, 330, 700, 1100]) {
      const days = datedDays(count, width);
      assert.equal(days.at(-1), count - 1);
      const steps = new Set(days.slice(1).map((day, index) => day - days[index]));
      assert(steps.size <= 1, `${count} days on ${width} px`);
      assert((days.length - 1) * 92 <= width, `${count} days on ${width} px have room`);
    }
});
