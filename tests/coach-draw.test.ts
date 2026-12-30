import assert from "node:assert/strict";
import { test } from "node:test";
import { aimLens, flatCamera, standCamera, toScreen, wideLens } from "../src/lib/coach/camera";
import {
  addMovement,
  aimRoute,
  bendTo,
  changePiece,
  copyPiece,
  fitStroke,
  followingPhase,
  movePiece,
  nextNumber,
  placePiece,
  removePiece,
  resizeArea,
  shiftPiece,
} from "../src/lib/coach/draw";
import { legendEntries } from "../src/lib/coach/export-parts";
import { makeCoachHtml } from "../src/lib/coach/exports";
import { routeShape } from "../src/lib/coach/figures";
import { makeCoachPlay, playDuration, type CoachPiece, type CoachPlay } from "../src/lib/coach/model";
import { sampleCoachPieces } from "../src/lib/coach/motion";
import { coachTemplates } from "../src/lib/coach/presets";
import { COACH_SPORTS, coachSports } from "../src/lib/coach/sports";
import { renderCoachBoard } from "../src/lib/coach/scene";
import { coachPlaySchema } from "../src/lib/coach/validation";
import { applyMatrix, coachView, phaseSpan } from "../src/lib/coach/view";

const title = (number: number) => "Phase " + number;
const figure = (id: string, kind: CoachPiece["kind"], x: number, y: number, label = ""): CoachPiece => ({
  id,
  kind,
  x,
  y,
  label,
});
function corner(): CoachPlay {
  let play = makeCoachPlay("de", "football");
  play = placePiece(play, 0, figure("a", "attack", 200, 200, "7"));
  play = placePiece(play, 0, figure("b", "attack", 600, 300, "9"));
  return placePiece(play, 0, figure("ball", "ball", 208, 206));
}
const at = (play: CoachPlay, phase: number, id: string) => play.frames[phase].items.find(item => item.id === id)!;

test("a freehand line becomes an arrow with one even bend", () => {
  const bend = Array.from({ length: 21 }, (_, index) => {
    const t = index / 20;
    // A quadratic curve with a bend of 80 board units and a trembling hand.
    return { x: 100 + 400 * t, y: 300 + 2 * t * (1 - t) * 80 + (index % 2 ? 1.5 : -1.5) };
  });
  const arrow = fitStroke(bend);
  assert.equal(arrow.x2, 500);
  assert(Math.abs(arrow.curve - 80) < 6, String(arrow.curve));
  assert.equal(
    fitStroke([
      { x: 0, y: 0 },
      { x: 60, y: 2 },
      { x: 200, y: 0 },
    ]).curve,
    0,
  );
  assert.equal(fitStroke([{ x: 5, y: 5 }]).curve, 0);
});

test("the first stroke creates the next phase, and the movement can be played", () => {
  const play = corner();
  const moved = addMovement(
    play,
    0,
    "a",
    { kind: "run", end: { x: 400, y: 240 }, curve: 60 },
    { route: "r", phase: "p" },
    title,
  );
  assert.equal(moved.frames.length, 2);
  assert.equal(moved.frames[1].title, "Phase 2");
  assert.deepEqual([at(moved, 1, "a").x, at(moved, 1, "a").y], [400, 240]);
  // The ball at his feet goes with him, the arrow stays in the phase it was drawn in.
  assert.deepEqual([at(moved, 1, "ball").x, at(moved, 1, "ball").y], [408, 246]);
  assert.equal(
    moved.frames[1].items.some(item => item.kind === "run"),
    false,
  );
  assert(playDuration(moved) > 0);
  const half = sampleCoachPieces(moved, 1).find(item => item.id === "a")!;
  assert(half.x > 200 && half.x < 400 && Math.abs(half.y - 220) > 10);
  assert.equal(coachPlaySchema.safeParse(moved).success, true);
  assert.equal(play.frames.length, 1);

  const again = addMovement(
    moved,
    0,
    "a",
    { kind: "run", end: { x: 300, y: 100 }, curve: 0 },
    { route: "r2", phase: "p2" },
    title,
  );
  assert.equal(again.frames.length, 2);
  assert.equal(again.frames[0].items.filter(item => item.kind === "run").length, 1);
  assert.deepEqual([at(again, 1, "a").x, at(again, 1, "a").y], [300, 100]);
});

test("a pass finds its receiver, and deleting the arrow takes the movement back", () => {
  const passed = addMovement(
    corner(),
    0,
    "ball",
    { kind: "pass", end: { x: 580, y: 280 }, curve: 0 },
    { route: "r", phase: "p" },
    title,
  );
  const ball = at(passed, 1, "ball");
  assert(Math.hypot(ball.x - 600, ball.y - 300) < 12);
  const back = removePiece(passed, 0, "r");
  assert.deepEqual([at(back, 1, "ball").x, at(back, 1, "ball").y], [208, 206]);
});

test("moving a figure takes its arrows, its ball and untouched later phases along", () => {
  const play = addMovement(
    corner(),
    0,
    "b",
    { kind: "run", end: { x: 700, y: 200 }, curve: 0 },
    { route: "r", phase: "p" },
    title,
  );
  const start = movePiece(play, 0, "a", { x: 250, y: 260 });
  assert.deepEqual([at(start, 1, "a").x, at(start, 0, "ball").x, at(start, 1, "ball").y], [250, 258, 266]);
  const target = movePiece(play, 1, "b", { x: 720, y: 150 });
  assert.deepEqual([at(target, 0, "r").x2, at(target, 0, "r").y2], [720, 150]);
  assert.equal(at(target, 0, "b").x, 600);
  assert.equal(movePiece(play, 0, "a", { x: 2000, y: -50 }).frames[0].items[0].x, 994);
});

test("a pass stays tied to the ball and to its receiver, whatever is moved afterwards", () => {
  const ids = { route: "pass", phase: "p" };
  const passed = addMovement(corner(), 0, "ball", { kind: "pass", end: { x: 600, y: 300 }, curve: 0 }, ids, title);
  const lands = (play: CoachPlay) => {
    const [route, ball] = [at(play, 0, "pass"), at(play, 1, "ball")];
    assert.deepEqual([route.x, route.y], [at(play, 0, "ball").x, at(play, 0, "ball").y], "starts at the ball");
    assert.deepEqual([route.x2, route.y2], [ball.x, ball.y], "ends where the ball arrives");
    assert(Math.hypot(ball.x - at(play, 1, "b").x, ball.y - at(play, 1, "b").y) < 12, "at the feet of the receiver");
  };
  lands(passed);
  lands(movePiece(passed, 0, "a", { x: 260, y: 380 }));
  lands(movePiece(passed, 1, "b", { x: 720, y: 150 }));
  // The run of the receiver drawn after the pass: the ball is played into his path.
  const run = { kind: "run" as const, end: { x: 700, y: 180 }, curve: 20 };
  const intoPath = addMovement(passed, 0, "b", run, { route: "run", phase: "q" }, title);
  lands(intoPath);
  assert.deepEqual([at(intoPath, 0, "run").x2, at(intoPath, 0, "run").y2], [700, 180]);
  lands(removePiece(intoPath, 0, "run"));
  // Pulled a little further by its head, the arrow ends exactly where it was let go.
  const longer = { kind: "run" as const, end: { x: 712, y: 190 }, curve: 20 };
  const corrected = aimRoute(intoPath, 0, at(intoPath, 0, "run"), longer, { route: "run", phase: "q" }, title);
  assert.deepEqual([at(corrected, 0, "run").x2, at(corrected, 0, "run").y2, at(corrected, 1, "b").x], [712, 190, 712]);
  lands(corrected);
  // Somebody who runs to the same spot keeps his own aim.
  const pressed = addMovement(
    placePiece(passed, 0, figure("d", "defence", 820, 300, "4")),
    0,
    "d",
    { kind: "run", end: { x: 606, y: 300 }, curve: 0 },
    { route: "press", phase: "q" },
    title,
  );
  const escaped = movePiece(pressed, 1, "b", { x: 720, y: 150 });
  assert.deepEqual([at(escaped, 0, "press").x2, at(escaped, 1, "d").x], [606, 606]);
  // A later phase in which he still stood there keeps its arrow as well.
  const later = addMovement(
    addMovement(
      corner(),
      0,
      "a",
      { kind: "run", end: { x: 300, y: 240 }, curve: 0 },
      { route: "1", phase: "p2" },
      title,
    ),
    1,
    "b",
    { kind: "run", end: { x: 700, y: 200 }, curve: 0 },
    { route: "2", phase: "p3" },
    title,
  );
  const earlier = movePiece(later, 0, "b", { x: 560, y: 340 });
  assert.deepEqual([at(earlier, 1, "b").x, at(earlier, 1, "2").x, at(earlier, 1, "2").x2], [560, 560, 700]);
});

test("numbers belong to the player, not to the phase", () => {
  const play = addMovement(
    corner(),
    0,
    "a",
    { kind: "run", end: { x: 400, y: 240 }, curve: 0 },
    { route: "r", phase: "p" },
    title,
  );
  const named = changePiece(play, 0, { ...at(play, 0, "a"), label: "7 Lena" });
  assert.equal(at(named, 1, "a").label, "7 Lena");
  assert.equal(at(named, 1, "a").x, 400);
  // The 1 belongs to whoever is put into the goal; a football team starts with the 2 everywhere else.
  assert.equal(nextNumber(play, 0, "attack"), "2");
  const view = coachView(play);
  const metres = (x: number, y: number) => {
    const point = applyMatrix(view.metric!, x, y);
    return applyMatrix(view.inverse, point.x, point.y);
  };
  assert.equal(nextNumber(play, 0, "defence", metres(103, 34)), "1");
  assert.equal(nextNumber(play, 0, "defence", metres(80, 34)), "2");
  assert.equal(nextNumber(makeCoachPlay("de"), 0, "attack"), "1", "rugby has no keeper");
  const twin = placePiece(named, 0, copyPiece(named, 0, at(named, 0, "a"), "twin"));
  assert.deepEqual([at(twin, 0, "twin").label, at(twin, 1, "twin").label], ["2", "2"], "a copy has its own number");
  assert.equal(
    removePiece(play, 0, "a").frames.every(frame => !frame.items.some(item => item.id === "a")),
    true,
  );
  assert.equal(followingPhase(play, 0, "x", "Phase 2").items.find(item => item.id === "a")?.x, 400);
});

test("every sport has valid templates in both languages, and the camera keeps them to scale and in the picture", () => {
  for (const sport of COACH_SPORTS)
    for (const locale of ["de", "en"] as const) {
      const templates = coachTemplates(locale, sport);
      assert(templates.length >= 3, sport);
      for (const play of templates) {
        assert.equal(coachPlaySchema.safeParse(play).success, true, sport + " " + play.title);
        assert.equal(play.sport ?? "rugby", sport);
        for (const turned of [undefined, true, false]) {
          const view = coachView(play, { width: 390, height: 844, turned });
          if (view.metric) {
            const [a, b, c, d] = view.metric;
            assert(Math.abs(Math.hypot(a, b) - Math.hypot(c, d)) < 1e-9, "metres are equally long in both directions");
          }
          for (const frame of play.frames)
            for (const item of frame.items) {
              const place = applyMatrix(view.board, item.x, item.y);
              assert(
                place.x > -1 && place.x < 391 && place.y > -1 && place.y < 845,
                `${sport} ${play.title} ${item.id}`,
              );
              const back = applyMatrix(view.inverse, place.x, place.y);
              assert(Math.hypot(back.x - item.x, back.y - item.y) < 1e-6);
            }
        }
        assert.match(renderCoachBoard(play), /^<svg data-coach-pitch="" data-sport="/u);
      }
      for (const pitch of coachSports[sport].pitches)
        for (const look of ["field", "board", "paper"] as const)
          assert(
            !/NaN|undefined|Infinity/u.test(renderCoachBoard({ ...templates[0], pitch }, 0, { look, lift: 0.8 })),
            `${sport} ${pitch} ${look}`,
          );
    }
});

test("football starts with corners, an attack and a drill that have a training plan", () => {
  for (const locale of ["de", "en"] as const) {
    const templates = coachTemplates(locale, "football");
    assert.deepEqual(
      templates.map(play => play.category),
      ["set-piece", "attack", "drill", "set-piece"],
    );
    for (const play of templates) {
      assert.equal(new Set(play.frames.map(frame => frame.id)).size, play.frames.length);
      assert(play.plan?.objective && play.plan.equipment, play.title + " has a training plan");
    }
  }
  assert.equal(coachTemplates("de", "football")[0].title, "Ecke auf den zweiten Pfosten");
});

test("an arrow can be aimed elsewhere and turned into a shot, and the ball arrives where it points", () => {
  const ids = { route: "r", phase: "p2" };
  const pass = addMovement(corner(), 0, "ball", { kind: "pass", end: { x: 600, y: 300 }, curve: 0 }, ids, title);
  const route = pass.frames[0].items.find(item => item.kind === "pass")!;
  const shot = aimRoute(pass, 0, route, { kind: "kick", end: { x: 900, y: 120 }, curve: 30 }, ids, title);
  const arrow = at(shot, 0, "r");
  assert.deepEqual([arrow.kind, arrow.x2, arrow.y2, arrow.curve], ["kick", 900, 120, 30]);
  assert.equal(shot.frames[0].items.filter(item => item.x2 !== undefined).length, 1, "no second arrow is left behind");
  assert.deepEqual([at(shot, 1, "ball").x, at(shot, 1, "ball").y], [900, 120]);
  assert.equal(aimRoute(pass, 0, { ...route, id: "gone" }, { kind: "run", end: route, curve: 0 }, ids, title), pass);
});

test("areas and lines move as a whole, stop at the edge of the board and bend to where they are pulled", () => {
  const zone: CoachPiece = { ...figure("z", "zone", 100, 100), width: 200, height: 80 };
  const pulled = resizeArea(zone, 2, { x: 400, y: 300 });
  assert.deepEqual([pulled.x, pulled.y, pulled.width, pulled.height], [100, 100, 300, 200]);
  const across = resizeArea(zone, 0, { x: 340, y: 240 });
  assert.deepEqual([across.x, across.y, across.width, across.height], [300, 180, 40, 60], "past the opposite corner");
  const line: CoachPiece = { ...figure("l", "line", 100, 100), x2: 300, y2: 100 };
  const moved = shiftPiece(line, 5000, 40);
  assert.equal(moved.x2! - moved.x, 200, "a line keeps its length at the edge");
  assert(moved.x2! <= 1000 && moved.y === 140);
  assert.equal(bendTo(line, { x: 200, y: 140 }), 80);
  assert.equal(bendTo(line, { x: 200, y: 103 }), 0, "nearly straight becomes straight");
});

test("a run, a pass and a shot can be told apart without colour", () => {
  const curve = { end: { x: 200, y: 0 }, control: { x: 100, y: 0 } };
  const parts = (kind: "run" | "pass" | "kick") => routeShape(kind, curve, 1).split("M").length - 1;
  assert.equal(parts("run"), 2, "one line and its head");
  assert.equal(parts("kick"), 3, "two lines side by side and one head");
  assert(parts("pass") > 6, "dashes");
  const play = coachTemplates("de", "football")[0];
  assert.deepEqual(
    legendEntries(play, {}).map(entry => entry.text),
    ["Eigenes Team", "Gegner", "Pass", "Schuss"],
    "the legend explains what this play shows and nothing else",
  );
});

test("whoever watches sees the part of the field that the play needs", () => {
  const room = { left: 8, top: 70, right: 382, bottom: 612 };
  const seat = { width: 390, height: 844, inset: { top: 70, right: 8, bottom: 232, left: 8 }, figure: 0.87 };
  const [set] = coachTemplates("de", "football");
  const whole = coachView(set, seat);
  const near = coachView(set, { ...seat, crop: 36 });
  assert(near.scale > whole.scale * 1.08, "a corner comes closer than the half it is played in");
  for (const view of [near, coachView(set, { ...seat, crop: 36, turned: false })])
    for (const frame of set.frames)
      for (const item of frame.items) {
        const place = applyMatrix(view.board, item.x, item.y);
        assert(place.x > room.left + 30 && place.x < room.right - 30, "room for the shirt at the side");
        assert(place.y > room.top + 18 && place.y < room.bottom - 30, "room for the shirt above and below");
      }
  const corners: CoachPlay = {
    ...makeCoachPlay("de", "football"),
    pitch: "full",
    frames: [
      {
        ...set.frames[0],
        items: [figure("a", "attack", 60, 40), figure("b", "attack", 940, 580), figure("c", "defence", 500, 300)],
      },
    ],
  };
  assert.deepEqual(
    coachView(corners, { ...seat, crop: 36 }).board,
    coachView(corners, seat).board,
    "a play from corner to corner keeps the whole field",
  );
});

test("the camera goes along from phase to phase without showing an edge", () => {
  const inset = { top: 72, right: 24, bottom: 116, left: 24 };
  const play: CoachPlay = {
    ...makeCoachPlay("de", "football"),
    pitch: "full",
    frames: [
      [120, 260],
      [300, 420],
      [820, 900],
    ].map(([from, to], index) => ({
      id: "p" + index,
      title: "",
      notes: "",
      seconds: 1,
      items: [figure("a", "attack", from, 250, "1"), figure("b", "attack", to, 380, "2")],
    })),
  };
  const view = coachView(play, { width: 1440, height: 900, inset });
  const first = phaseSpan(play, 0, view)!;
  const goal = applyMatrix(view.board, 420, 380);
  assert(first.right >= goal.x - 1e-6 && first.bottom >= goal.y - 1e-6, "a phase includes where it leads");
  assert.equal(phaseSpan({ frames: [] }, 0, view), null);
  for (const camera of [flatCamera(1440, 900), standCamera(view, inset)]) {
    const lens = aimLens(camera, inset, first, 40);
    assert(lens.zoom > 1.1 && lens.zoom <= 1.6, String(lens.zoom));
    assert(Math.abs(lens.x) <= ((lens.zoom - 1) * 1440) / 2 && Math.abs(lens.y) <= ((lens.zoom - 1) * 900) / 2);
    for (const [x, y] of [
      [first.left, first.top],
      [first.right, first.top],
      [first.left, first.bottom],
      [first.right, first.bottom],
    ]) {
      const place = toScreen(camera, x, y, lens);
      assert(
        place.x > inset.left && place.x < 1440 - inset.right && place.y > inset.top && place.y < 900 - inset.bottom,
      );
    }
    const all = { left: view.frame.x, top: view.frame.y, right: view.frame.x + view.frame.width, bottom: 700 };
    assert.equal(aimLens(camera, inset, all, 40), wideLens, "what fills the picture already stays as it is");
  }
});

test("the page that plays anywhere needs nothing from outside and reads without scripts", () => {
  const play = coachTemplates("en", "football")[0];
  const page = makeCoachHtml(play, { texture: "https://example.com/grass.png" });
  assert.doesNotMatch(page, /https?:\/\/(?!www\.w3\.org)/u, "no address, and no texture that is not part of the file");
  assert.match(page, /default-src 'none'; img-src data:; script-src 'unsafe-inline'; style-src 'unsafe-inline'/u);
  assert.match(page, /<html lang="en">/u);
  for (const [index, frame] of play.frames.entries())
    assert(page.includes(`data-phase="${index}"`) && page.includes(frame.title), frame.title);
  const data = JSON.parse(/<script id="data" type="application\/json">(.+?)<\/script>/su.exec(page)![1]);
  assert.equal(data.frames.length, play.frames.length);
  for (const frame of data.frames)
    for (const { part } of frame.views)
      assert(part.length === 4 && part.every(Number.isFinite) && part[2] > 0 && part[3] > 0, "the camera has an aim");
});
