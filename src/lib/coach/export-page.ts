import { exportColors, inWords, legendEntries, planEntries, type CoachExportOptions } from "./export-parts";
import { frameTimes, playDuration, type CoachPlay } from "./model";
import { coachMotionProgress, coachTracks, sampleCoachTrack } from "./motion";
import { bindCoachTracks, describeCoachTrack, paintCoachTracks, viewTracks } from "./motion-dom";
import { escapeCoachText, renderCoachBoard, renderCoachFloor, renderCoachPieces } from "./scene";
import { coachSport } from "./sports";
import { coachGround } from "./surface";
import { coachView, phaseSpan } from "./view";

/**
 * The field in both directions. The numbers are picture units; in the window a camera fills the free area with the part
 * that a phase needs, until a shirt is `shirt` pixels wide.
 */
const sides = [
  { width: 1000, height: 620, figure: 1, shirt: 80 },
  { width: 400, height: 600, figure: 1.12, shirt: 64 },
] as const;
const edge = { top: 10, right: 10, bottom: 10, left: 10 };
/** The same question in the styles and in the script. */
const upright = "(max-aspect-ratio:4/5)";

const icon = (path: string, size = 24) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
const icons = {
  previous: icon('<path d="M19 20 9 12l10-8zM5 19V5"/>'),
  next: icon('<path d="m5 4 10 8-10 8zM19 5v14"/>'),
  play: icon('<path fill="currentColor" d="m7 4 13 8-13 8z"/>', 28),
  pause: icon('<path fill="currentColor" d="M6.5 4.5h3v15h-3zM14.5 4.5h3v15h-3z"/>', 28),
  loop: icon('<path d="m17 2 4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3"/>', 21),
  all: icon('<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>', 21),
};

const styles = `
*{box-sizing:border-box;margin:0}
html{background:var(--around);-webkit-text-size-adjust:100%;text-size-adjust:100%}
body{font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--ink);background:var(--sheet);font-variant-numeric:tabular-nums}
button,select{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;-webkit-tap-highlight-color:transparent}
.stage{--words:clamp(290px,31vw,460px);--safe:env(safe-area-inset-bottom,0px);position:relative;height:100vh;height:100svh;min-height:280px;overflow:hidden;color:var(--on-ground);background:var(--around)}
.stage :focus-visible{outline:3px solid #fff;outline-offset:2px}
.field{position:absolute;inset:76px 16px calc(116px + var(--safe))}
.board{position:absolute;top:0;left:0;width:${sides[0].width}px;height:${sides[0].height}px;transform-origin:0 0}
.board.soft{transition:transform .8s cubic-bezier(.3,0,.1,1)}
.ground,#pitch,#pitch svg{position:absolute;inset:0;width:100%;height:100%}
#pitch{cursor:pointer;touch-action:manipulation}
#pitch svg{overflow:visible}
.ground svg{position:absolute;left:-100%;top:-100%;width:300%;height:300%}
.ground::after{position:absolute;inset:-100%;background:var(--grain) 0 0/256px;content:""}
.standing{display:none}
header{position:absolute;z-index:3;top:calc(12px + env(safe-area-inset-top,0px));right:12px;left:12px;display:flex;align-items:flex-start;justify-content:space-between;gap:10px;pointer-events:none}
h1,.all{min-height:48px;border-radius:17px;background:var(--ground);box-shadow:0 8px 24px -10px rgb(4 12 8/.55)}
h1{display:flex;align-items:center;max-width:min(560px,72vw);padding:8px 18px;font-size:19px;font-weight:680;line-height:1.2;letter-spacing:-.015em;overflow-wrap:anywhere;text-wrap:balance}
.all{display:inline-flex;flex:none;align-items:center;gap:9px;padding:0 18px 0 14px;color:inherit;font-size:15px;font-weight:600;text-decoration:none;pointer-events:auto}
.words{position:absolute;z-index:2;bottom:calc(12px + var(--safe));left:12px;display:flex;width:var(--words);min-height:88px;border-radius:22px;background:var(--ground);box-shadow:0 10px 28px -12px rgb(4 12 8/.6);overflow:hidden}
.words>b{display:grid;min-width:46px;flex:none;place-items:center;padding:0 10px;color:var(--on-live);background:var(--live);font-size:24px;line-height:1}
.words>div{min-width:0;align-self:center;padding:10px 16px 11px 14px}
.words h2{font-size:17px;font-weight:650;line-height:1.3;letter-spacing:-.01em;overflow-wrap:anywhere}
.words p{display:-webkit-box;margin-top:2px;color:var(--on-ground-2);font-size:15px;line-height:1.42;white-space:pre-line;overflow:hidden;overflow-wrap:anywhere;-webkit-box-orient:vertical;-webkit-line-clamp:3}
.player{position:absolute;z-index:2;right:12px;bottom:calc(12px + var(--safe));left:calc(24px + var(--words));display:grid;min-height:88px;grid-template-columns:auto minmax(0,1fr) auto auto;align-items:center;gap:12px;padding:10px 14px;border-radius:26px;background:var(--ground);box-shadow:0 10px 28px -12px rgb(4 12 8/.6)}
.buttons,.extra{display:flex;align-items:center;gap:8px}
.player button{display:grid;width:48px;height:48px;flex:none;place-items:center;border-radius:50%}
.player button:disabled{opacity:.34;cursor:default}
.player #play{position:relative;width:68px;height:68px;color:#0c1512;background:#fff}
.player #play:disabled{opacity:.5}
#play>svg:first-of-type{translate:2px 0}
#play[aria-pressed=true]>svg:first-of-type,#play[aria-pressed=false]>svg:nth-of-type(2){display:none}
.ring{position:absolute;inset:-6px;width:80px;height:80px;rotate:-90deg;fill:none;stroke-width:4}
.ring circle{stroke:rgb(255 255 255/.36)}
.ring circle+circle{stroke:var(--live);stroke-dasharray:1 1;stroke-dashoffset:calc(1 - var(--run,0))}
#loop[aria-pressed=true]{color:var(--on-live);background:var(--live)}
.line{position:relative;height:44px}
.line i{position:absolute;top:15px;width:2px;height:14px;border-radius:1px;background:rgb(255 255 255/.5);pointer-events:none}
#position{display:block;width:100%;height:44px;margin:0;appearance:none;-webkit-appearance:none;background:none;cursor:pointer}
#position::-webkit-slider-runnable-track{height:6px;border-radius:3px;background:linear-gradient(90deg,#fff calc(10px + (100% - 20px)*var(--at,0)),rgb(255 255 255/.28) 0)}
#position::-webkit-slider-thumb{width:20px;height:20px;margin-top:-7px;-webkit-appearance:none;border-radius:50%;background:#fff;box-shadow:0 0 0 3px var(--ground)}
#position::-moz-range-track{height:6px;border-radius:3px;background:rgb(255 255 255/.28)}
#position::-moz-range-progress{height:6px;border-radius:3px;background:#fff}
#position::-moz-range-thumb{width:20px;height:20px;border:0;border-radius:50%;background:#fff;box-shadow:0 0 0 3px var(--ground)}
output{color:var(--on-ground-2);font-size:15px;white-space:nowrap}
select{height:44px;padding:0 8px;border-radius:12px;font-size:15px;font-weight:650;appearance:none;-webkit-appearance:none;text-align:center}
option{color:#111;background:#fff}
@media(hover:hover){.player button:not(#play,:disabled,[aria-pressed=true]):hover,select:hover{background:rgb(255 255 255/.14)}.all:hover{text-decoration:underline;text-underline-offset:4px}}
header,.player{transition:opacity .32s}.words{transition:translate .4s cubic-bezier(.3,0,.1,1)}
[data-quiet] :is(header,.player){opacity:0;pointer-events:none}
@media ${upright}{
.board{width:${sides[1].width}px;height:${sides[1].height}px}
.standing{display:block}.lying{display:none}
}
@media(max-width:899px) and (min-height:521px){
.field{inset:calc(70px + env(safe-area-inset-top,0px)) 8px calc(240px + var(--safe))}
header{top:calc(8px + env(safe-area-inset-top,0px));right:8px;left:8px}
h1{font-size:17px;line-height:1.16}
.all{width:48px;padding:0;justify-content:center}.all span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.words,.player{right:8px;left:8px;width:auto;max-width:560px;margin-inline:auto}
.words{bottom:calc(146px + var(--safe))}
.player{bottom:calc(8px + var(--safe));grid-template-columns:48px minmax(0,1fr) auto 48px;gap:0;padding:4px 12px 10px}
.line{grid-area:1/1/2/3;margin-right:12px}output{grid-area:1/3/2/5;padding-right:4px;font-size:14px}
.buttons{grid-area:2/1/3/5;justify-self:center;gap:12px}
.extra{display:contents}#loop{grid-area:2/1}select{width:48px;grid-area:2/4}.player :is(#loop,select){z-index:1}
[data-quiet] .words{translate:0 126px}
}
@media(max-width:899px) and (min-height:521px) and (max-height:700px){.words p{-webkit-line-clamp:2}.buttons{gap:6px}}
@media(max-height:520px){
.stage{--words:clamp(150px,22vw,210px);--safe:max(0px,calc(env(safe-area-inset-bottom,0px) - 14px))}
.field{inset:8px calc(8px + env(safe-area-inset-right,0px)) calc(78px + var(--safe)) calc(16px + var(--words) + env(safe-area-inset-left,0px))}
header{top:8px;right:calc(8px + env(safe-area-inset-right,0px));left:calc(8px + env(safe-area-inset-left,0px))}
h1{width:var(--words);min-height:44px;padding:5px 12px;font-size:16px;line-height:1.16}
.all{width:44px;min-height:44px;padding:0;justify-content:center}.all span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.words{bottom:calc(78px + var(--safe));left:calc(8px + env(safe-area-inset-left,0px));display:block;min-height:0}
.words>b{width:max-content;min-width:0;padding:7px 11px;border-radius:0 0 10px;font-size:15px}
.words>div{padding:7px 12px 11px}.words h2{font-size:16px}.words p{font-size:14px;-webkit-line-clamp:6}
.player{right:calc(8px + env(safe-area-inset-right,0px));bottom:calc(8px + var(--safe));left:calc(8px + env(safe-area-inset-left,0px));min-height:62px;padding:4px 14px 4px 10px;border-radius:31px}
.player #play{width:54px;height:54px}.ring{width:66px;height:66px}
[data-quiet] .words{translate:0 62px}
}
.sheet{padding:52px max(18px,calc(50vw - 570px)) 64px}
.sheet :focus-visible{outline:3px solid var(--ink);outline-offset:3px}
.sheet h2{font-size:clamp(28px,4vw,40px);font-weight:700;line-height:1.1;letter-spacing:-.025em}
.sheet>p{max-width:62ch;margin-top:10px;color:var(--ink-2);font-size:17px;white-space:pre-line}
.paper{display:none}
.sheet>.paper{max-width:none;color:var(--ink);font-size:36px;font-weight:700;line-height:1.1;letter-spacing:-.025em}
ol,ul{padding:0;list-style:none}
ol{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr));gap:30px 22px;margin-top:26px}
.card{display:block;width:100%;text-align:start;border-radius:18px}
.picture{position:relative;display:block;aspect-ratio:8/5;border-radius:18px;overflow:hidden;box-shadow:0 14px 30px -20px rgb(4 12 8/.55)}
.picture svg{display:block;width:100%;height:100%}
.card[aria-current] .picture::after{position:absolute;inset:0;border:4px solid var(--live);border-radius:18px;content:""}
.name{display:flex;align-items:baseline;gap:9px;margin-top:12px;font-size:17px;font-weight:650;line-height:1.35}
.name b{min-width:26px;flex:none;padding:1px 7px;border-radius:8px;color:var(--on-ground);background:var(--ground);font-size:15px;text-align:center}
.card[aria-current] .name b{color:var(--on-live);background:var(--live)}
.note{display:block;margin-top:4px;color:var(--ink-2);white-space:pre-line}
dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:20px 28px;margin-top:44px;padding-top:26px;border-top:1px solid var(--line)}
dt{font-weight:650}dd{color:var(--ink-2);white-space:pre-line}
ul{display:flex;flex-wrap:wrap;gap:10px 22px;margin-top:36px;color:var(--ink-2);font-size:15px}
li{min-width:0}ul li{display:flex;align-items:center;gap:8px}
@media(prefers-reduced-motion:reduce){header,.player,.words{transition:none}}
@media print{@page{size:A4 landscape;margin:12mm}
html,body{color:#111;background:#fff}.stage{display:none}.paper{display:block}.sheet{padding:0;--ink:#111;--ink-2:#444;--line:#ccc}.sheet h2{display:none}
ol{grid-template-columns:repeat(3,1fr);gap:16px}.card,dl,ul{break-inside:avoid}.picture{box-shadow:none;print-color-adjust:exact;-webkit-print-color-adjust:exact}
.card[aria-current] .picture::after{display:none}.name b,.card[aria-current] .name b{color:#fff;background:#111;print-color-adjust:exact;-webkit-print-color-adjust:exact}}
`;

const player = `
const data = JSON.parse(document.getElementById('data').textContent);
const at = id => document.getElementById(id);
const pitch = at('pitch'), slider = at('position'), play = at('play'), speed = at('speed'), loop = at('loop');
const previous = at('previous'), next = at('next'), title = at('phase'), notes = at('notes'), output = at('time');
const number = at('number'), root = document.documentElement, board = pitch.parentElement;
const cards = Array.from(document.querySelectorAll('[data-phase]'));
const calm = matchMedia('(prefers-reduced-motion:reduce)'), upright = matchMedia('${upright}');
const format = new Intl.NumberFormat(data.locale, {minimumFractionDigits:1, maximumFractionDigits:1});
const last = data.frames.length - 1;
let index = -1, side = 0, time = 0, running = false, repeat = false, goal = null, before = 0, request = 0, rest = 0, moving = [];
/* The camera shows what the phase needs and goes along to the next one. */
function aim(soft) {
  if (!board) return;
  const [left, top, width, height] = calm.matches ? data.whole[side] : data.frames[index].views[side].part;
  const {clientWidth, clientHeight} = board.parentElement;
  const scale = Math.min(clientWidth / width, clientHeight / height, data.most[side]);
  board.classList.toggle('soft', soft);
  board.style.transform = 'translate(' + (clientWidth / 2 - (left + width / 2) * scale) + 'px,' + (clientHeight / 2 - (top + height / 2) * scale) + 'px) scale(' + scale + ')';
}
function paint() {
  let step = 0;
  for (let phase = 1; phase <= last && data.times[phase] <= time; phase++) step = phase;
  const frame = data.frames[step], turn = upright.matches ? 1 : 0;
  if (step !== index || turn !== side) {
    pitch.innerHTML = frame.views[turn].svg;
    moving = bind(pitch, frame.views[turn].tracks);
    if (step !== index) {
      title.textContent = frame.title;
      notes.textContent = frame.notes;
      if (number) number.textContent = step + 1;
      cards.forEach((card, phase) => phase === step ? card.setAttribute('aria-current', 'step') : card.removeAttribute('aria-current'));
    }
    const same = turn === side && index >= 0;
    index = step;
    side = turn;
    aim(same && !calm.matches);
  }
  paintTracks(moving, progress(time, data.times[step], frame.hold, frame.seconds), sample, describe, !calm.matches);
  slider.value = time;
  slider.setAttribute('aria-valuetext', frame.title + ', ' + format.format(time) + ' s');
  output.value = format.format(time) + ' / ' + format.format(data.duration) + ' s';
  previous.disabled = time === 0;
  next.disabled = time >= data.duration;
  if (root) {
    const span = frame.hold + (step < last ? frame.seconds : 0);
    root.style.setProperty('--at', data.duration ? time / data.duration : 0);
    root.style.setProperty('--run', span ? Math.min(1, (time - data.times[step]) / span) : 0);
  }
}
/* The controls step aside while the play runs and nobody touches anything. */
function wake() {
  if (!root) return;
  clearTimeout(rest);
  delete root.dataset.quiet;
  if (running) rest = setTimeout(() => { if (!document.querySelector(':focus-visible')) root.dataset.quiet = ''; }, 2200);
}
function state(on) {
  running = on;
  play.setAttribute('aria-pressed', String(on));
  play.setAttribute('aria-label', on ? data.labels.pause : data.labels.play);
  wake();
}
function pause() {
  goal = null;
  cancelAnimationFrame(request);
  state(false);
}
function tick(now) {
  if (!running) return;
  time += Math.min(now - before, 100) / 1000 * Number(speed.value);
  before = now;
  const end = goal === null ? data.duration : goal;
  if (time >= end) {
    if (goal === null && repeat) time %= data.duration;
    else {
      time = end;
      paint();
      return pause();
    }
  }
  paint();
  request = requestAnimationFrame(tick);
}
function run(until) {
  goal = until;
  if (time >= data.duration) time = 0;
  before = performance.now();
  if (running) return;
  state(true);
  request = requestAnimationFrame(tick);
}
function toggle() {
  if (running) pause();
  else if (data.duration) run(null);
}
function seek(value) {
  pause();
  time = value;
  paint();
}
/* One phase further: its movement runs, then the play waits there. */
function forward() {
  if (goal !== null || index >= last || calm.matches) seek(index >= last ? data.duration : data.times[index + 1]);
  else run(data.times[index + 1]);
}
function back() {
  seek(data.times[time > data.times[index] + .4 ? index : Math.max(0, index - 1)]);
}
play.addEventListener('click', toggle);
pitch.addEventListener('click', toggle);
previous.addEventListener('click', back);
next.addEventListener('click', forward);
slider.addEventListener('input', () => seek(Number(slider.value)));
loop.addEventListener('click', () => {
  repeat = !repeat;
  loop.setAttribute('aria-pressed', String(repeat));
});
cards.forEach((card, phase) => card.addEventListener('click', () => {
  seek(data.times[phase]);
  scrollTo({top: 0, behavior: calm.matches ? 'auto' : 'smooth'});
}));
upright.addEventListener?.('change', paint);
globalThis.addEventListener?.('resize', () => aim(false));
for (const name of ['pointermove', 'pointerdown', 'keydown', 'focusin']) document.addEventListener?.(name, wake, {passive: true});
document.addEventListener?.('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.target.closest('input,select')) return;
  if (event.key === ' ' && !event.target.closest('button,a')) { event.preventDefault(); if (!event.repeat) toggle(); }
  else if (event.key === 'ArrowRight') { event.preventDefault(); forward(); }
  else if (event.key === 'ArrowLeft') { event.preventDefault(); back(); }
});
paint();
`;

const seconds = (value: number, play: CoachPlay) =>
  value.toLocaleString(play.locale === "en" ? "en-GB" : "de-DE", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

/**
 * A play as one file: the view for the team without a server. The field fills the window, lying or standing like the
 * screen, and below it all phases are laid out to read, to print, and for programs that run no scripts.
 */
export function makeCoachHtml(play: CoachPlay, { brand, look = "field", texture }: CoachExportOptions = {}): string {
  const t = inWords(play);
  const text = escapeCoachText;
  const duration = playDuration(play);
  const times = frameTimes(play);
  // The camera decides which way the field lies, as on the stage of the studio.
  const views = sides.map(({ width, height, figure, shirt }, index) => {
    const air = 34 * figure + 6;
    const view = coachView(play, { width, height, figure, inset: edge, crop: air });
    /** A phase in picture units, with room for the shirts at its edge: left, top, width, height. */
    const part = (frames: CoachPlay["frames"], from: number) => {
      const span = phaseSpan({ frames }, from, view) ?? { left: 0, top: 0, right: width, bottom: height };
      return [span.left - air, span.top - air, span.right - span.left + 2 * air, span.bottom - span.top + 2 * air].map(
        Math.round,
      );
    };
    return { view, part, name: index ? "standing" : "lying", most: shirt / (46 * view.figure) };
  });
  const frames = play.frames.map((frame, frameIndex) => ({
    title: frame.title || t("Phase ", "Phase ") + (frameIndex + 1),
    notes: frame.notes,
    seconds: frame.seconds,
    hold: frame.hold ?? 0,
    views: views.map(({ view, part }) => ({
      part: part(play.frames, frameIndex),
      svg: renderCoachPieces(play, 0, { frameIndex, variant: "play", brand, look, view }),
      tracks: viewTracks(coachTracks(play, frameIndex), view, play, frameIndex),
    })),
  }));
  const data = JSON.stringify({
    locale: play.locale,
    labels: { play: t("Abspielen", "Play"), pause: t("Pause", "Pause") },
    duration,
    times,
    most: views.map(({ most }) => Math.round(most * 1000) / 1000),
    whole: views.map(({ part }) => part([{ ...play.frames[0], items: play.frames.flatMap(frame => frame.items) }], 0)),
    frames,
  }).replaceAll("<", "\\u003c");
  const floors = views
    .map(({ view, name }) => {
      const bleed = { top: view.height, right: view.width, bottom: view.height, left: view.width };
      return `<div class="ground ${name}" aria-hidden="true">${renderCoachFloor(play, { view, look, brand, bleed, sceneKey: name })}</div>`;
    })
    .join("");
  const near = { top: 20, right: 20, bottom: 14, left: 20 };
  const card = coachView(play, { width: 480, height: 300, close: true, figure: 1.3, inset: near });
  const pictures = play.frames.map((frame, index) =>
    renderCoachBoard({ ...play, title: "", description: "", frames: [frame] }, 0, {
      frameIndex: 0,
      view: card,
      look,
      brand,
      names: false,
      detail: false,
      sceneKey: "card" + index,
    }).replace(/role="img" aria-label="[^"]*"/u, 'aria-hidden="true"'),
  );
  const off = duration === 0 ? " disabled" : "";
  const plan = planEntries(play);
  const legend = legendEntries(play, { brand, look });
  const around = coachGround(coachSport(play), play.pitch, look).around;
  const { light, dark } = exportColors(brand);
  const sheet = (tokens: typeof light) =>
    `--sheet:${tokens.sheet};--ink:${tokens.ink};--ink-2:${tokens.ink2};--line:color-mix(in srgb,${tokens.ink} 14%,transparent)`;
  const root = `:root{color-scheme:light dark;--around:${around};--ground:${light.ground};--on-ground:${light.onGround};--on-ground-2:${light.onGround2};--live:${light.groundLive};--on-live:${light.onGroundLive};--grain:${texture?.startsWith("data:image/png;base64,") ? `url(${texture})` : "none"};${sheet(light)}}@media(prefers-color-scheme:dark){:root{${sheet(dark)}}}`;
  const runtime = `
const sample = (${sampleCoachTrack.toString()});
const progress = (${coachMotionProgress.toString()});
const describe = (${describeCoachTrack.toString()});
const bind = (${bindCoachTracks.toString()});
const paintTracks = (${paintCoachTracks.toString()});
${player}`;
  const button = (id: string, label: string, content: string, extra = "") =>
    `<button type="button" id="${id}" aria-label="${label}" title="${label}"${extra}>${content}</button>`;
  const speeds = [0.25, 0.5, 0.75, 1, 1.5, 2]
    .map(value => {
      const shown = value.toLocaleString(play.locale === "en" ? "en-GB" : "de-DE");
      return `<option value="${value}"${value === 1 ? " selected" : ""}>${shown}×</option>`;
    })
    .join("");
  const marks = times
    .slice(1)
    .map(
      time =>
        `<i style="left:calc(9px + (100% - 20px)*${duration ? Math.round((time / duration) * 1e4) / 1e4 : 0})"></i>`,
    )
    .join("");

  return `<!doctype html>
<html lang="${play.locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; script-src 'unsafe-inline'; style-src 'unsafe-inline'">
<title>${text(play.title)}</title><style>${root}${styles}</style><noscript><style>html{background:var(--sheet)}.stage,.sheet h2{display:none}.paper{display:block}</style></noscript></head>
<body><main class="stage"><div class="field"><div class="board">${floors}<div id="pitch">${frames[0]?.views[0].svg ?? ""}</div></div></div>
<header><h1>${text(play.title)}</h1><a class="all" href="#phases">${icons.all}<span>${t("Alle Phasen", "All phases")}</span></a></header>
<section class="words" aria-label="${t("Phase", "Phase")}"><b id="number" aria-hidden="true">1</b><div><h2 id="phase">${text(frames[0]?.title ?? "")}</h2><p id="notes">${text(frames[0]?.notes ?? "")}</p></div></section>
<div class="player" role="group" aria-label="${t("Wiedergabe", "Playback")}">
<div class="buttons">${button("previous", t("Vorherige Phase", "Previous phase"), icons.previous)}
<button type="button" id="play" aria-label="${t("Abspielen", "Play")}" aria-pressed="false"${off}>${icons.play}${icons.pause}<svg class="ring" viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="38"/><circle cx="40" cy="40" r="38" pathLength="1"/></svg></button>
${button("next", t("Nächste Phase", "Next phase"), icons.next)}</div>
<div class="line">${marks}<input type="range" id="position" min="0" max="${duration || 1}" step="any" value="0" aria-label="${t("Stelle im Ablauf", "Position in the play")}"${off}></div>
<output id="time" for="position" aria-live="off">${seconds(0, play)} / ${seconds(duration, play)} s</output>
<div class="extra"><select id="speed" aria-label="${t("Tempo", "Speed")}"${off}>${speeds}</select>${button("loop", t("Immer wieder von vorn", "Play again and again"), icons.loop, ` aria-pressed="false"${off}`)}</div></div></main>
<section class="sheet" id="phases"><p class="paper">${text(play.title)}</p><h2>${t("Alle Phasen", "All phases")}</h2>${play.description ? `<p>${text(play.description)}</p>` : ""}
<ol>${frames
    .map(
      (frame, index) =>
        `<li><button type="button" class="card" data-phase="${index}"${index ? "" : ' aria-current="step"'}><span class="picture">${pictures[index]}</span><span class="name"><b>${index + 1}</b><span>${text(frame.title)}</span></span>${frame.notes ? `<span class="note">${text(frame.notes)}</span>` : ""}</button></li>`,
    )
    .join("")}</ol>
${plan.length ? `<dl>${plan.map(([label, value]) => `<div><dt>${label}</dt><dd>${text(value)}</dd></div>`).join("")}</dl>` : ""}
${legend.length ? `<ul aria-label="${t("Legende", "Legend")}">${legend.map(({ width, body, text: word }) => `<li><svg width="${width}" height="24" viewBox="0 0 ${width} 24" aria-hidden="true">${body}</svg>${text(word)}</li>`).join("")}</ul>` : ""}
</section><script id="data" type="application/json">${data}</script><script>${runtime}</script></body></html>`;
}
