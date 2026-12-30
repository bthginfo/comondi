#!/usr/bin/env node
// Brings one or more starter releases into a customer website. Run it inside the customer repository:
//
//   node <starter>/scripts/apply-starter-release.mjs <starter folder | git URL> [--from 1.58.4] [--to 1.58.6]
//
// Every changed starter file is merged three ways (starter before, the website's file, starter after). The website's
// content, project notes, media, environment files and local data are never touched, and package.json/package-lock.json
// keep the website's own name and version. See docs/starter-update.md.
//
//   --check            lists what is still open, one line per file with the command that resolves it (writes nothing)
//   --diff [file]      the open conflicts: a summary per file, then the places; with a file, that file in full
//   --take starter|website <file>[:n]  resolves a file, or its n-th conflict, with one side
//   --continue         after resolving: records the new starter version (template.manifest.json, project/origin.json)
//   --abort            takes the last run back
//   --remove-old-copy  deletes an old copy of this tool and its test from the website
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { chmod, lstat, mkdir, mkdtemp, readFile, realpath, rm, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const MANIFEST = 'template.manifest.json';
const ORIGIN = 'project/origin.json';
const STATE = 'starter-release.json';
const PACKAGE_FILES = ['package.json', 'package-lock.json'];
/** Tools that run from the starter checkout. A website needs no copy; an older copy there is left alone. */
const STARTER_ONLY = ['scripts/apply-starter-release.mjs', 'tests/apply-starter-release.test.ts'];
/**
 * A test of the starter that pins starter defaults says so in a comment: `// starter-defaults: <what it pins>`.
 * `// starter-defaults-entries: <module>` adds that the test names every file importing that module; files of the
 * website that import it and are not named in the test are then listed.
 */
const DEFAULTS_MARKER = '^[[:space:]]*// starter-defaults(-entries)?:';
const TEST_FILE = /^tests\/.*\.test\.[cm]?[jt]sx?$/;
const quoted = file => (/^[\w./@+-]+$/.test(file) ? file : `'${file.replace(/'/g, `'\\''`)}'`);
/** Paths that belong to the website, not to the starter. A release never changes them, whatever its diff says. */
const protectedRules = [
  [/^src\/data\/(?:content|media)\.json$/, 'Inhalte der Website'],
  [/^project\//, 'Projektunterlagen'],
  [/^public\/media\//, 'Medien der Website'],
  [/(?:^|\/)\.env(?!\.example$)[^/]*$/, 'Umgebungsdatei'],
  [/(?:^|\/)\.data(?:\/|$)/, 'lokale Daten'],
  [/(?:^|\/)(?:\.git|\.vercel|node_modules)(?:\/|$)/, 'gehört nicht zum Starter'],
];
export function protectedReason(relative) {
  return protectedRules.find(([pattern]) => pattern.test(relative))?.[1] ?? null;
}
const regularPath = relative =>
  !relative.split('/').some(part => !part || part === '.' || part === '..' || /[\\:\x00-\x1f]/.test(part));

function git(cwd, args, { allowed = [0], input } = {}) {
  const result = spawnSync('git', args, { cwd, input, maxBuffer: 256 * 1024 * 1024, windowsHide: true });
  if (result.error) throw result.error;
  if (!allowed.includes(result.status))
    throw new Error(result.stderr.toString('utf8').trim() || `git ${args[0]} ist fehlgeschlagen.`);
  return result;
}
const gitText = (cwd, args) => git(cwd, args).stdout.toString('utf8').trim();
const blob = (cwd, hash) => git(cwd, ['cat-file', 'blob', hash]).stdout;
const isBinary = bytes => bytes.subarray(0, 8000).includes(0);

// Line endings: a website checked out with CRLF (Windows, core.autocrlf) is merged in LF like the starter and written
// back in its own line ending. Otherwise every line differs and a four-line addition becomes a whole-file conflict.
const latin = bytes => bytes.toString('latin1');
export function lineEnding(bytes) {
  const text = latin(bytes),
    crlf = text.split('\r\n').length - 1,
    all = text.split('\n').length - 1;
  return crlf > all - crlf ? '\r\n' : '\n';
}
const toLf = bytes => (bytes.includes(13) ? Buffer.from(latin(bytes).replace(/\r\n/g, '\n'), 'latin1') : bytes);
const withEnding = (bytes, ending) =>
  ending === '\r\n' ? Buffer.from(latin(toLf(bytes)).replace(/\n/g, '\r\n'), 'latin1') : bytes;

/** Lines of conflict markers as git merge-file writes them. A lone ======= is not counted (Markdown underlines). */
export function conflictMarkers(bytes) {
  if (isBinary(bytes)) return 0;
  return latin(bytes)
    .split('\n')
    .filter(line => /^<{7} /.test(line)).length;
}
/**
 * A merged text (git merge-file --diff3) as a list of parts: `{ lines }` for plain text and
 * `{ line, raw, ours, base, theirs }` for a conflict (`line` is the 1-based line of its first marker).
 */
export function mergedParts(text) {
  const lines = text.split('\n'),
    parts = [];
  let plain = [];
  for (let index = 0; index < lines.length; index++) {
    if (!/^<{7} /.test(lines[index])) {
      plain.push(lines[index]);
      continue;
    }
    let close = index + 1;
    while (close < lines.length && !/^>{7} /.test(lines[close]) && !/^<{7} /.test(lines[close])) close++;
    if (close >= lines.length || !/^>{7} /.test(lines[close])) {
      plain.push(lines[index]);
      continue;
    }
    const inner = lines.slice(index + 1, close);
    const baseAt = inner.findIndex(line => /^\|{7}(?: |\r?$)/.test(line));
    const middle = inner.findIndex((line, at) => at > baseAt && /^={7}\r?$/.test(line));
    if (middle < 0) {
      plain.push(lines[index]);
      continue;
    }
    if (plain.length) parts.push({ lines: plain });
    plain = [];
    parts.push({
      line: index + 1,
      raw: lines.slice(index, close + 1),
      ours: inner.slice(0, baseAt < 0 ? middle : baseAt),
      base: baseAt < 0 ? [] : inner.slice(baseAt + 1, middle),
      theirs: inner.slice(middle + 1),
    });
    index = close;
  }
  if (plain.length) parts.push({ lines: plain });
  return parts;
}
const joinParts = parts => parts.flatMap(part => part.raw ?? part.lines).join('\n');

const CODE = /\.(?:tsx?|mjs|cjs|jsx?|css)$/;
/** From this many shared lines on, a new file counts as the new home of code taken out of an existing one. */
const SPLIT_LINES = 8;
const PIECE = /"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|\s+|[^\s"']+|["']/g;
/**
 * Lines of JS, TS or CSS reduced to what a build reads: no whole-line comments, no blank lines, no indentation, one
 * space for a run of spaces, one quote style, no semicolon after a bare import. Line breaks stay, strings stay as
 * written. Returns null where that cannot be told safely (template literals, a comment that shares its line with code).
 * `inComment` says whether the first line continues a block comment; the result reports the same for the last line.
 */
export function significantLines(lines, { css = false, inComment = false } = {}) {
  const kept = [];
  let block = inComment;
  for (const raw of lines) {
    const line = raw.trim();
    if (block) {
      const end = line.indexOf('*/');
      if (end < 0) continue;
      if (line.slice(end + 2).trim()) return null;
      block = false;
      continue;
    }
    if (!line || (!css && line.startsWith('//'))) continue;
    if (!css && /^\{\/\*.*\*\/\}$/.test(line) && line.indexOf('*/') === line.length - 3) continue;
    if (line.startsWith('/*')) {
      const end = line.indexOf('*/', 2);
      if (end < 0) {
        block = true;
        continue;
      }
      if (line.slice(end + 2).trim()) return null;
      continue;
    }
    if (line.includes('`')) return null;
    const pieces = line
      .match(PIECE)
      .map(piece => (/^\s+$/.test(piece) ? ' ' : /^'[^'"\\]*'$/.test(piece) ? `"${piece.slice(1, -1)}"` : piece));
    let text = pieces.join('');
    if (!css && /^import\s*"[^"]*";$/.test(text)) text = text.slice(0, -1);
    kept.push(text);
  }
  return { lines: kept, inComment: block };
}
/** Whether the line before `index` leaves a block comment open (`/*` at the start of a line, then lines starting with `*`). */
function opensComment(lines, index) {
  let at = index - 1;
  while (at >= 0 && /^\*(?!\/)/.test(lines[at].trim()) && !lines[at].includes('*/')) at--;
  return at >= 0 && lines[at].trim().startsWith('/*') && !lines[at].includes('*/');
}
/**
 * Conflicts in which the website's lines equal the starter's, or the starter's previous ones, apart from comments,
 * whitespace and quote style are no decision for a person: the starter's lines are taken.
 */
export function resolveNoise(text, relative) {
  if (!CODE.test(relative)) return { text, resolved: 0, remaining: mergedParts(text).filter(part => part.raw).length };
  const css = relative.endsWith('.css'),
    parts = mergedParts(text),
    before = [];
  let resolved = 0,
    remaining = 0;
  const next = parts.map(part => {
    if (!part.raw) {
      before.push(...part.lines);
      return part;
    }
    // Inside a template literal every space counts: an odd number of backticks above means the place may be in one.
    const template = before.join('\n').split('`').length % 2 === 0;
    const inComment = opensComment(before, before.length);
    const [ours, base, theirs] = [part.ours, part.base, part.theirs].map(lines =>
      template ? null : significantLines(lines, { css, inComment }),
    );
    const same = (a, b) =>
      a &&
      b &&
      a.inComment === b.inComment &&
      a.lines.length === b.lines.length &&
      a.lines.every((line, at) => line === b.lines[at]);
    if (same(ours, theirs) || same(ours, base)) {
      resolved++;
      before.push(...part.theirs);
      return { lines: part.theirs };
    }
    remaining++;
    before.push(...part.ours);
    return part;
  });
  return { text: resolved ? joinParts(next) : text, resolved, remaining };
}

const WORD = /[\p{L}\p{N}_$-]+|\s+|[^\p{L}\p{N}_$\s-]/gu;
const clip = (text, length = 70) => (text.length > length ? `${text.slice(0, length - 1)}…` : text);
/** The first token in which two lines differ: `{ at, a, b }` with the character position in each line, or null. */
function firstDifference(a, b) {
  const left = a.match(WORD) ?? [],
    right = b.match(WORD) ?? [];
  let index = 0,
    at = 0;
  while (index < left.length && index < right.length && left[index] === right[index]) at += left[index++].length;
  return index >= left.length && index >= right.length ? null : { at, a: left[index] ?? '', b: right[index] ?? '' };
}
/** What changed from line `a` to line `b`, token by token: `[{ removed, added }]` in reading order. */
export function tokenChanges(a, b) {
  let left = a.match(WORD) ?? [],
    right = b.match(WORD) ?? [],
    head = 0;
  while (head < left.length && head < right.length && left[head] === right[head]) head++;
  let tail = 0;
  while (
    tail < left.length - head &&
    tail < right.length - head &&
    left[left.length - 1 - tail] === right[right.length - 1 - tail]
  )
    tail++;
  left = left.slice(head, left.length - tail);
  right = right.slice(head, right.length - tail);
  if (!left.length && !right.length) return [];
  if (left.length * right.length > 4_000_000) return [{ removed: left.join(''), added: right.join('') }];
  const width = right.length + 1,
    table = new Uint16Array((left.length + 1) * width);
  for (let i = left.length - 1; i >= 0; i--)
    for (let j = right.length - 1; j >= 0; j--)
      table[i * width + j] =
        left[i] === right[j]
          ? table[(i + 1) * width + j + 1] + 1
          : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
  const changes = [];
  let open = null,
    gap = '';
  const change = (removed, added) => {
    if (open && !gap.trim() && gap.length < 3) {
      open.removed += gap + removed;
      open.added += gap + added;
    } else changes.push((open = { removed, added }));
    gap = '';
  };
  for (let i = 0, j = 0; i < left.length || j < right.length;) {
    if (i < left.length && j < right.length && left[i] === right[j]) {
      gap += left[i];
      i++;
      j++;
    } else if (j < right.length && (i >= left.length || table[i * width + j + 1] >= table[(i + 1) * width + j]))
      change('', right[j++]);
    else change(left[i++], '');
  }
  return changes
    .map(entry => ({ removed: entry.removed.trim(), added: entry.added.trim() }))
    .filter(entry => entry.removed || entry.added);
}
const describeChanges = changes =>
  changes.length
    ? changes
        .slice(0, 8)
        .map(entry =>
          entry.removed && entry.added
            ? `„${clip(entry.removed)}“ → „${clip(entry.added)}“`
            : entry.added
              ? `+ „${clip(entry.added)}“`
              : `− „${clip(entry.removed)}“`,
        )
        .join(' · ') + (changes.length > 8 ? ` · … ${changes.length - 8} weitere` : '')
    : 'nur Leerraum';

const LONG_LINE = 220;
/**
 * The conflicts of a merged text for --diff: every place with line numbers and three lines around it. A very long line
 * (minified CSS, a JSX line of a thousand characters) is cut to a window around the first token that differs from the
 * other side, and that token is named. Where each side is a single line, the changed tokens follow. `full` prints
 * every line as it is and without a limit.
 */
function conflictHunks(bytes, { full = false, limit = 240 } = {}) {
  const text = toLf(bytes).toString('utf8'),
    lines = text.split('\n'),
    conflicts = mergedParts(text).filter(part => part.raw);
  const hunks = [];
  let printed = 0,
    longest = 0;
  for (const part of conflicts) {
    const last = part.line + part.raw.length - 1,
      from = Math.max(1, part.line - 3),
      to = Math.min(lines.length, last + 3);
    const oursAt = part.line + 1,
      baseAt = oursAt + part.ours.length + 1,
      theirsAt = last - part.theirs.length;
    // The line of the other side that a long line is compared with: the one it shares the longest beginning with.
    const closest = (line, candidates) => {
      let best,
        shared = 19;
      for (const candidate of candidates) {
        if (candidate === line) continue;
        let length = 0;
        while (length < line.length && length < candidate.length && line[length] === candidate[length]) length++;
        if (length > shared) {
          best = candidate;
          shared = length;
        }
      }
      return best;
    };
    const other = (number, line) =>
      number >= oursAt && number < oursAt + part.ours.length
        ? closest(line, part.theirs)
        : number >= theirsAt && number < last
          ? closest(line, part.ours)
          : part.base.length && number >= baseAt && number < baseAt + part.base.length
            ? (closest(line, part.ours) ?? closest(line, part.theirs))
            : undefined;
    const out = [];
    for (let number = from; number <= to; number++) {
      if (!full && printed >= limit) break;
      printed++;
      let line = lines[number - 1];
      longest = Math.max(longest, line.length);
      if (!full && line.length > LONG_LINE) {
        const counterpart = other(number, line),
          difference = counterpart === undefined ? null : firstDifference(line, counterpart);
        if (difference) {
          const start = Math.max(0, difference.at - 80);
          line = `${start ? '… ' : ''}${line.slice(start, difference.at + 140)} … [${line.length} Zeichen; erster Unterschied bei Zeichen ${difference.at + 1}: „${clip(difference.a, 40)}“ statt „${clip(difference.b, 40)}“]`;
        } else line = `${line.slice(0, LONG_LINE)} … [${line.length} Zeichen]`;
      }
      out.push(`${String(number).padStart(5)}  ${line}`);
    }
    if (part.ours.length === 1 && part.theirs.length === 1 && out.length) {
      if (part.base.length === 1)
        out.push(
          `       Website gegenüber vorher: ${describeChanges(tokenChanges(part.base[0], part.ours[0]))}`,
          `       Starter gegenüber vorher: ${describeChanges(tokenChanges(part.base[0], part.theirs[0]))}`,
        );
      else out.push(`       Website → Starter: ${describeChanges(tokenChanges(part.ours[0], part.theirs[0]))}`);
    }
    if (out.length) hunks.push(out.join('\n'));
    if (!full && printed >= limit) {
      hunks.push(`      … gekürzt; vollständig mit --diff <Datei>`);
      break;
    }
  }
  const count = key => conflicts.reduce((sum, part) => sum + part[key].length, 0);
  return {
    hunks,
    summary: {
      hunks: conflicts.length,
      websiteLines: count('ours'),
      starterLines: count('theirs'),
      longestLine: longest,
    },
  };
}

/** Module specifiers a source file loads (import, export from, import(), require, @import). */
function importedSpecifiers(text) {
  const code = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  return [...code.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\(\s*|@import\s+(?:url\()?)['"]([^'"]+)['"]/g)].map(
    match => match[1],
  );
}

/** Every release of the starter: the commit that set this version in template.manifest.json, oldest first. */
export function starterReleases(starter, ref = 'HEAD') {
  const commits = gitText(starter, ['log', '--reverse', '--format=%H', ref, '--', MANIFEST])
    .split('\n')
    .filter(Boolean);
  const releases = [];
  for (const commit of commits) {
    let version;
    try {
      version = JSON.parse(gitText(starter, ['show', `${commit}:${MANIFEST}`])).version;
    } catch {
      continue;
    }
    if (typeof version === 'string' && !releases.some(release => release.version === version))
      releases.push({ version, commit });
  }
  return releases;
}

function resolvePoint(starter, releases, value, label) {
  const release = releases.find(entry => entry.version === value);
  if (release) return { commit: release.commit, name: release.version };
  const found = git(starter, ['rev-parse', '--verify', '--quiet', `${value}^{commit}`], { allowed: [0, 1, 128] });
  if (found.status !== 0)
    throw new Error(
      `${label} „${value}“ ist weder eine Version des Starters noch ein Commit. Bekannte Versionen enden bei ${releases.at(-1)?.version ?? '–'}.`,
    );
  const commit = found.stdout.toString('utf8').trim();
  return { commit, name: commit.slice(0, 9) };
}

/**
 * A website created between two releases already holds the starter commits after its version. project/origin.json names
 * the exact commit; starting there keeps those changes from colliding with themselves. Counts only for the version the
 * website still carries, and only when that commit follows the release it names.
 */
async function createdAt(starter, project, releases, version) {
  const release = releases.find(entry => entry.version === version);
  const origin = await readJson(path.join(project, ORIGIN));
  if (!release || origin?.version !== version || !/^[0-9a-f]{7,40}$/.test(origin.sourceCommit ?? '')) return null;
  const found = git(starter, ['rev-parse', '--verify', '--quiet', `${origin.sourceCommit}^{commit}`], {
    allowed: [0, 1, 128],
  });
  const commit = found.stdout.toString('utf8').trim();
  if (found.status !== 0 || commit === release.commit) return null;
  const follows = git(starter, ['merge-base', '--is-ancestor', release.commit, commit], { allowed: [0, 1] });
  return follows.status === 0 ? commit : null;
}

function changedFiles(starter, from, to) {
  const fields = git(starter, ['diff-tree', '-r', '-z', '--no-renames', from, to]).stdout.toString('utf8').split('\0');
  const files = [];
  for (let index = 0; index + 1 < fields.length; index += 2) {
    const [oldMode, newMode, oldHash, newHash] = fields[index].replace(/^:/, '').split(' ');
    files.push({
      relative: fields[index + 1],
      oldMode,
      newMode,
      oldHash: /^0+$/.test(oldHash) ? null : oldHash,
      newHash: /^0+$/.test(newHash) ? null : newHash,
    });
  }
  return files.sort((a, b) => a.relative.localeCompare(b.relative));
}

/**
 * package.json and package-lock.json: the starter's name and version are replaced by the website's before merging. In
 * template.manifest.json the version line stands still the same way: the website keeps its own while a run is unfinished,
 * so a release commit after a resolved conflict would otherwise collide with it. recordVersion writes the new one.
 */
function withIdentity(relative, bytes, identity) {
  if (bytes && identity?.manifestVersion && relative === MANIFEST) {
    const text = bytes.toString('utf8');
    const line = /("version"\s*:\s*)"[^"]*"/g;
    if (text.match(line)?.length !== 1) return bytes;
    return Buffer.from(text.replace(line, (_, lead) => lead + JSON.stringify(identity.manifestVersion)));
  }
  if (!bytes || !identity || !PACKAGE_FILES.includes(relative)) return bytes;
  const text = bytes.toString('utf8');
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    return bytes;
  }
  if (JSON.stringify(value, null, 2) + '\n' !== text) return bytes; // unusual formatting: merge the text as it is
  for (const target of [value, relative === 'package-lock.json' ? value.packages?.[''] : null]) {
    if (!target) continue;
    for (const key of ['name', 'version'])
      if (key in target && identity[key] !== undefined) target[key] = identity[key];
  }
  return Buffer.from(JSON.stringify(value, null, 2) + '\n');
}

async function current(project, relative) {
  const absolute = path.join(project, relative);
  let info;
  try {
    info = await lstat(absolute);
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return { exists: false };
    throw error;
  }
  if (!info.isFile()) return { exists: true, irregular: true };
  return { exists: true, bytes: await readFile(absolute), executable: Boolean(info.mode & 0o100) };
}

async function insideProject(project, relative) {
  let folder = path.dirname(path.join(project, relative));
  for (;;) {
    try {
      const real = await realpath(folder);
      return real === project || real.startsWith(project + path.sep);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      folder = path.dirname(folder);
    }
  }
}

/**
 * Prettier with the target release's rules, or null when the release has no .prettierrc or Prettier is not installed
 * next to this tool (the starter checkout) or in the website. Used only to merge files a formatting change tore apart.
 */
async function releaseFormatter(starter, project, to, work) {
  const show = name => git(starter, ['show', `${to}:${name}`], { allowed: [0, 128] });
  const config = show('.prettierrc');
  if (config.status !== 0) return null;
  let prettier = null;
  for (const from of [
    import.meta.url,
    pathToFileURL(path.join(starter, 'package.json')),
    pathToFileURL(path.join(project, 'package.json')),
  ]) {
    try {
      const loaded = await import(pathToFileURL(createRequire(from).resolve('prettier')).href);
      prettier = loaded.format ? loaded : loaded.default;
      break;
    } catch {}
  }
  if (!prettier?.format) return null;
  const root = path.join(work, 'format');
  await mkdir(root, { recursive: true });
  const configPath = path.join(root, '.prettierrc'),
    ignorePath = path.join(root, '.prettierignore'),
    ignore = show('.prettierignore');
  await writeFile(configPath, config.stdout);
  await writeFile(ignorePath, ignore.status === 0 ? ignore.stdout : '');
  return async (relative, bytes) => {
    const filepath = path.join(root, relative);
    try {
      const info = await prettier.getFileInfo(filepath, { ignorePath });
      if (info.ignored || !info.inferredParser) return null;
      const options = (await prettier.resolveConfig(filepath, { config: configPath, editorconfig: false })) ?? {};
      return Buffer.from(await prettier.format(bytes.toString('utf8'), { ...options, filepath }), 'utf8');
    } catch {
      return null; // a file Prettier cannot read stays as it is
    }
  };
}
/** Lines between conflict markers on the website's side: how much is left to read. */
function conflictLines(bytes) {
  return mergedParts(latin(bytes)).reduce(
    (sum, part) => sum + (part.ours ? part.ours.length + part.theirs.length : 0),
    0,
  );
}

async function mergeText(work, base, ours, theirs, labels) {
  const names = ['ours', 'base', 'theirs'].map(name => path.join(work, name));
  await Promise.all([writeFile(names[0], ours), writeFile(names[1], base), writeFile(names[2], theirs)]);
  const result = git(
    work,
    ['merge-file', '-p', '--diff3', '-L', labels[0], '-L', labels[1], '-L', labels[2], ...names],
    { allowed: [...Array(128).keys()] },
  );
  return { bytes: result.stdout, conflicts: result.status };
}

/**
 * Merges the starter's changes between two commits into the project folder.
 * Returns what happened per file; with `dryRun` nothing is written.
 * A conflict carries `stages` (base, the website's file, the starter's file) for the index and, with `diff`, its hunks.
 */
async function applyRange({ starter, project, from, to, labels, dryRun, work, identity, diff }) {
  let formatter; // loaded with the first conflict in a source file
  const outcome = {
    applied: [],
    unchanged: [],
    conflicts: [],
    skipped: [],
    noise: [],
    formatted: [],
    splits: [],
    sources: new Map(),
    touched: [],
    removed: new Set(),
  };
  // Files the website changed and the starter took lines out of: the lines may have moved into a new file.
  const reduced = [];
  // Import lines say little: a file that takes over a few imports is not the new home of the code.
  const meaningful = bytes =>
    new Set(
      latin(bytes)
        .split('\n')
        .map(line => line.trim())
        .filter(
          line =>
            line.length >= 12 &&
            /[\p{L}\p{N}]{3}/u.test(line) &&
            !/^(?:import\b|export\s.*\sfrom\s|\}\s*from\s|@import\b)/.test(line),
        ),
    );
  for (const change of changedFiles(starter, from, to)) {
    const { relative } = change;
    const reason = protectedReason(relative);
    if (reason) {
      outcome.skipped.push({ file: relative, reason });
      continue;
    }
    if (!regularPath(relative) || !(await insideProject(project, relative))) {
      outcome.skipped.push({ file: relative, reason: 'unzulässiger Pfad' });
      continue;
    }
    const modes = [change.oldHash && change.oldMode, change.newHash && change.newMode].filter(Boolean);
    if (modes.some(mode => !['100644', '100755'].includes(mode))) {
      outcome.conflicts.push({ file: relative, reason: 'Verknüpfung oder Untermodul, bitte von Hand übernehmen' });
      continue;
    }
    const mine = await current(project, relative);
    if (STARTER_ONLY.includes(relative)) {
      outcome.skipped.push({
        file: relative,
        reason: mine.exists
          ? 'Werkzeug des Starters; die ältere Kopie in der Website bleibt unverändert und kann gelöscht werden (--remove-old-copy)'
          : 'Werkzeug des Starters, läuft aus dem Starter-Checkout',
      });
      continue;
    }
    const rawBase = withIdentity(relative, change.oldHash ? blob(starter, change.oldHash) : null, identity);
    const rawTheirs = withIdentity(relative, change.newHash ? blob(starter, change.newHash) : null, identity);
    if (mine.irregular) {
      outcome.conflicts.push({ file: relative, reason: 'im Projekt keine normale Datei' });
      continue;
    }
    const rawOurs = mine.exists ? mine.bytes : null;
    const binary = [rawBase, rawOurs, rawTheirs].some(bytes => bytes && isBinary(bytes));
    // Text is compared and merged with LF and written back in the line ending of the website's file.
    const ending = rawOurs && !binary ? lineEnding(rawOurs) : '\n';
    const [base, ours, theirs] = [rawBase, rawOurs, rawTheirs].map(bytes => (bytes && !binary ? toLf(bytes) : bytes));
    const absolute = path.join(project, relative);
    const mode = change.newMode === '100755' ? '100755' : '100644';
    const write = async bytes => {
      const out = rawOurs && !binary ? withEnding(bytes, ending) : bytes;
      if (CODE.test(relative) && !binary) outcome.sources.set(relative, out.toString('utf8'));
      if (dryRun) return;
      outcome.touched.push({ file: relative, before: rawOurs, executable: mine.executable });
      await mkdir(path.dirname(absolute), { recursive: true });
      await writeFile(absolute, out);
      if (change.newMode === '100755') await chmod(absolute, 0o755);
    };
    const conflict = (reason, { merged, stages } = {}) => {
      const shown =
        diff && merged && (diff === true || diff === relative)
          ? conflictHunks(merged, { full: diff === relative })
          : null;
      outcome.conflicts.push({
        file: relative,
        reason,
        ...(stages ? { stages: { ...stages, mode } } : {}),
        ...(shown ? { hunks: shown.hunks, summary: shown.summary } : {}),
      });
    };
    // Conflicts that differ in comments, whitespace or quote style only take the starter's lines (JS, TS and CSS).
    const settle = merged => {
      const result = resolveNoise(latin(merged.bytes), relative);
      if (result.resolved) outcome.noise.push({ file: relative, places: result.resolved });
      return {
        bytes: result.resolved ? Buffer.from(result.text, 'latin1') : merged.bytes,
        conflicts: result.remaining,
        settled: result.resolved,
      };
    };
    const places = merged =>
      `${merged.conflicts} Konfliktstelle${merged.conflicts === 1 ? '' : 'n'} mit Marken (<<<<<<<) in der Datei${merged.settled ? `; ${merged.settled} weitere unterschied${merged.settled === 1 ? '' : 'en'} sich nur in Kommentaren, Leerraum oder Anführungszeichen und folg${merged.settled === 1 ? 't' : 'en'} dem Starter` : ''}`;
    if (base && theirs && base.equals(theirs)) {
      outcome.unchanged.push({ file: relative, reason: 'nur Name oder Version' });
      continue;
    }
    if (!theirs) {
      // removed in the starter
      if (!ours) outcome.unchanged.push({ file: relative, reason: 'bereits entfernt' });
      else if (base && ours.equals(base)) {
        if (!dryRun) {
          outcome.touched.push({ file: relative, before: rawOurs, executable: mine.executable });
          await unlink(absolute);
        }
        outcome.removed.add(relative);
        outcome.applied.push({ file: relative, action: 'entfernt' });
      } else conflict('im Starter entfernt, im Projekt verändert; Datei bleibt', { stages: { base, ours } });
      continue;
    }
    if (ours && ours.equals(theirs)) {
      outcome.unchanged.push({ file: relative, reason: 'bereits auf dem neuen Stand' });
      continue;
    }
    if (!base) {
      // new in the starter
      if (!ours) {
        await write(theirs);
        outcome.applied.push({ file: relative, action: 'neu' });
        continue;
      }
      if (binary) {
        conflict('neu im Starter, im Projekt liegt eine andere Binärdatei; Datei bleibt', { stages: { ours, theirs } });
        continue;
      }
      const merged = settle(await mergeText(work, Buffer.alloc(0), ours, theirs, labels));
      await write(merged.bytes);
      if (merged.conflicts)
        conflict(`neu im Starter, im Projekt mit anderem Inhalt vorhanden; ${places(merged)}`, {
          merged: merged.bytes,
          stages: { ours, theirs },
        });
      else outcome.applied.push({ file: relative, action: 'aktualisiert' });
      continue;
    }
    if (!ours) {
      // A deleted test is a decision of the website, but the starter's guard goes with it.
      conflict(
        `im Starter geändert, im Projekt gelöscht; nicht wiederhergestellt${TEST_FILE.test(relative) ? '. Der Schutz, den dieser Test im Starter gibt, fehlt damit in der Website' : ''}`,
        { stages: { base, theirs } },
      );
      continue;
    }
    if (ours.equals(base)) {
      await write(theirs);
      outcome.applied.push({ file: relative, action: 'aktualisiert' });
      continue;
    }
    if (binary) {
      conflict('Binärdatei auf beiden Seiten geändert; Datei bleibt', { stages: { base, ours, theirs } });
      continue;
    }
    const noiseBefore = outcome.noise.length;
    let merged = settle(await mergeText(work, base, ours, theirs, labels)),
      stages = { base, ours, theirs },
      uniform = false;
    // A release that reformats a file changes every line of it, so the website's own lines collide with all of them.
    // Formatting the three sides alike first leaves only the places where both really changed the same code.
    if (merged.conflicts && CODE.test(relative)) {
      const noise = outcome.noise.length;
      formatter ??= (await releaseFormatter(starter, project, to, work)) ?? false;
      const sides = formatter ? await Promise.all([base, ours, theirs].map(bytes => formatter(relative, bytes))) : [];
      if (sides.length && sides.every(Boolean)) {
        const again = settle(await mergeText(work, sides[0], sides[1], sides[2], labels));
        if (!again.conflicts || conflictLines(again.bytes) < conflictLines(merged.bytes)) {
          merged = again;
          stages = { base: sides[0], ours: sides[1], theirs: sides[2] };
          uniform = true;
          outcome.noise.splice(noiseBefore, noise - noiseBefore);
          outcome.formatted.push({ file: relative, conflicts: again.conflicts });
        } else outcome.noise.length = noise;
      }
    }
    await write(merged.bytes);
    if (merged.conflicts)
      conflict(`${places(merged)}${uniform ? '; vor dem Zusammenführen einheitlich formatiert' : ''}`, {
        merged: merged.bytes,
        stages,
      });
    else
      outcome.applied.push({
        file: relative,
        action: 'zusammengeführt',
        ...(uniform ? { note: 'vor dem Zusammenführen einheitlich formatiert' } : {}),
      });
    if (CODE.test(relative)) {
      const after = meaningful(theirs),
        gone = [...meaningful(base)].filter(line => !after.has(line));
      if (gone.length >= SPLIT_LINES)
        reduced.push({ file: relative, gone, kept: meaningful(ours), conflict: merged.conflicts > 0 });
    }
  }
  // The release is formatted with these rules and `npm run format:check` reads them. A website that never had the
  // files gets them, although this range of the starter did not change them.
  for (const relative of ['.prettierrc', '.prettierignore']) {
    if ([...outcome.applied, ...outcome.conflicts, ...outcome.skipped].some(entry => entry.file === relative)) continue;
    const theirs = git(starter, ['show', `${to}:${relative}`], { allowed: [0, 128] });
    if (theirs.status !== 0 || (await current(project, relative)).exists) continue;
    if (!dryRun) {
      outcome.touched.push({ file: relative, before: null, executable: false });
      await writeFile(path.join(project, relative), theirs.stdout);
    }
    outcome.applied.push({ file: relative, action: 'neu', note: 'fehlte in der Website' });
  }
  // A new file that holds lines the starter took out of a file the website changed: the starter split that file.
  for (const { file } of outcome.applied.filter(entry => entry.action === 'neu' && outcome.sources.has(entry.file))) {
    const lines = meaningful(Buffer.from(outcome.sources.get(file), 'utf8'));
    for (const old of reduced) {
      const moved = old.gone.filter(line => lines.has(line)),
        changed = moved.filter(line => !old.kept.has(line)).length;
      if (moved.length >= SPLIT_LINES && (old.conflict || changed))
        outcome.splits.push({ file: old.file, into: file, lines: moved.length, changed });
    }
  }
  return outcome;
}

/**
 * Records a conflict in the index like a merge does: stage 1 the starter before, 2 the website, 3 the starter after.
 * `git status` then lists the file as unmerged, and `git mergetool`, `git checkout --ours|--theirs <file>` and
 * `git diff` work on it. `git add <file>` marks it as resolved.
 */
function writeIndexStages(project, conflicts) {
  const lines = [];
  for (const { file, stages } of conflicts) {
    if (!stages) continue;
    const hash = bytes =>
      git(project, ['hash-object', '-w', '--stdin'], { input: bytes }).stdout.toString('utf8').trim();
    // The website's side is the committed file where there is one (the index entry), else the file on disk.
    const entry = git(project, ['ls-files', '-s', '--', file])
      .stdout.toString('utf8')
      .match(/^(\d+) ([0-9a-f]+) 0\t/m);
    const ours = entry
      ? { mode: entry[1], hash: entry[2] }
      : stages.ours
        ? { mode: stages.mode, hash: hash(stages.ours) }
        : null;
    lines.push(`0 ${'0'.repeat(40)}\t${file}`);
    if (stages.base) lines.push(`${stages.mode} ${hash(stages.base)} 1\t${file}`);
    if (ours && stages.ours) lines.push(`${ours.mode} ${ours.hash} 2\t${file}`);
    if (stages.theirs) lines.push(`${stages.mode} ${hash(stages.theirs)} 3\t${file}`);
  }
  if (lines.length) git(project, ['update-index', '--index-info'], { input: lines.join('\n') + '\n' });
}

const IMPORT_ENDINGS = [
  '',
  '.ts',
  '.tsx',
  '.mjs',
  '.js',
  '.jsx',
  '.cjs',
  '.json',
  '.css',
  '.d.ts',
  '/index.ts',
  '/index.tsx',
  '/index.js',
];
/**
 * What the imports of the cleanly applied files say:
 * - `dependents`: files that load a file with an open conflict; they may not build until the conflict is resolved.
 * - `missingImports`: files that load a file of the starter the website does not have (a feature it never took, or
 *   removed). Only relative and `@/` imports that resolve in the starter are looked at.
 */
async function importReport(project, starter, steps, commit) {
  const conflicted = new Set(steps.flatMap(step => step.conflicts.map(conflict => conflict.file)));
  const known = new Set(steps.flatMap(step => [...step.sources.keys()])),
    removed = new Set(steps.flatMap(step => [...step.removed]));
  const inStarter = new Set(
    git(starter, ['ls-tree', '-r', '-z', '--name-only', commit]).stdout.toString('utf8').split('\0'),
  );
  const inWebsite = async relative =>
    !removed.has(relative) &&
    (known.has(relative) || conflicted.has(relative) || (await current(project, relative)).bytes !== undefined);
  const start = (from, specifier) =>
    specifier.startsWith('@/')
      ? path.posix.join('src', specifier.slice(2))
      : specifier.startsWith('.')
        ? path.posix.join(path.posix.dirname(from), specifier)
        : null;
  const dependents = [],
    missingImports = [],
    seen = new Set();
  for (const step of steps)
    for (const { file } of step.applied) {
      const source = step.sources.get(file);
      if (source === undefined || conflicted.has(file) || seen.has(file)) continue;
      seen.add(file);
      const open = new Set(),
        missing = new Set();
      for (const specifier of importedSpecifiers(source)) {
        const base = start(file, specifier);
        if (!base) continue;
        const candidates = IMPORT_ENDINGS.map(ending => base + ending);
        let found = null;
        for (const candidate of candidates)
          if (await inWebsite(candidate)) {
            found = candidate;
            break;
          }
        if (found) {
          if (conflicted.has(found)) open.add(found);
          continue;
        }
        const theirs = candidates.find(candidate => inStarter.has(candidate));
        if (theirs) missing.add(theirs);
      }
      if (open.size) dependents.push({ file, imports: [...open].sort() });
      if (missing.size) missingImports.push({ file, imports: [...missing].sort() });
    }
  const byFile = (a, b) => a.file.localeCompare(b.file);
  return { dependents: dependents.sort(byFile), missingImports: missingImports.sort(byFile) };
}

async function readJson(file) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch {
    return null;
  }
}

const statePath = project => path.resolve(project, gitText(project, ['rev-parse', '--git-path', STATE]));
const readState = project => readJson(statePath(project));
const head = project =>
  git(project, ['rev-parse', '--verify', '-q', 'HEAD'], { allowed: [0, 1] })
    .stdout.toString('utf8')
    .trim() || null;

/**
 * What is still open after a run: files with conflict markers of this tool and files the index lists as unmerged.
 * Writes nothing. `open` is false when the website can be committed. `todo` has one entry per open file with what it
 * waits for and the commands that settle it.
 */
export async function checkStarterRelease({ project }) {
  project = await realpath(project);
  const found = git(project, ['grep', '-c', '-I', '--untracked', '-E', '^<<<<<<< Website', '--', '.'], {
    allowed: [0, 1],
  }).stdout.toString('utf8');
  const markers = found
    .split('\n')
    .filter(Boolean)
    .map(line => ({
      file: line.slice(0, line.lastIndexOf(':')),
      count: Number(line.slice(line.lastIndexOf(':') + 1)),
    }));
  const stages = new Map();
  for (const line of git(project, ['ls-files', '-u', '-z']).stdout.toString('utf8').split('\0').filter(Boolean)) {
    const [meta, file] = line.split('\t');
    stages.set(file, [...(stages.get(file) ?? []), Number(meta.split(' ')[2])]);
  }
  const unmerged = [...stages.keys()];
  const todo = [];
  for (const entry of markers) {
    const name = quoted(entry.file);
    todo.push({
      file: entry.file,
      state: `${entry.count} Konfliktstelle${entry.count === 1 ? '' : 'n'} mit Marken`,
      commands: [`in der Datei lösen (oder --take starter|website ${name}), dann: git add ${name}`],
    });
  }
  for (const [file, list] of stages) {
    if (markers.some(entry => entry.file === file)) continue;
    const name = quoted(file),
      onDisk = (await current(project, file)).exists;
    if (!list.includes(2) && !onDisk)
      todo.push({
        file,
        state: 'im Starter geändert, in der Website gelöscht',
        commands: [
          `gelöscht lassen: git rm ${name}`,
          `Starter-Datei nehmen: git checkout --theirs ${name} && git add ${name}`,
        ],
      });
    else if (!list.includes(3) && onDisk)
      todo.push({
        file,
        state: 'im Starter entfernt, in der Website verändert',
        commands: [`behalten: git add ${name}`, `entfernen: git rm ${name}`],
      });
    else if (!onDisk) todo.push({ file, state: 'Datei fehlt, im Index noch ungelöst', commands: [`git rm ${name}`] });
    else todo.push({ file, state: 'ohne Marken, im Index noch als ungelöst vermerkt', commands: [`git add ${name}`] });
  }
  todo.sort((a, b) => a.file.localeCompare(b.file));
  const state = await readState(project);
  return {
    markers,
    unmerged,
    todo,
    open: markers.length > 0 || unmerged.length > 0,
    pending: state?.pending ? { from: state.from, to: state.to, resumeFrom: state.resumeFrom ?? null } : null,
  };
}
const todoLine = entry => `${entry.file} · ${entry.state} · ${entry.commands.join(' · ')}`;

/** Sets a "key": "value" pair in a JSON file and keeps its formatting. Returns false when the file is missing or no JSON. */
async function setJsonValues(project, relative, values) {
  const file = path.join(project, relative);
  const text = await readFile(file, 'utf8').catch(() => null);
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return false;
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  let next = text,
    rewrite = false;
  for (const [key, value] of Object.entries(values)) {
    if (data[key] === value) continue;
    const pattern = new RegExp(`("${key}"\\s*:\\s*)"[^"]*"`);
    if (
      typeof data[key] === 'string' &&
      pattern.test(next) &&
      next.match(new RegExp(`"${key}"\\s*:`, 'g')).length === 1
    )
      next = next.replace(pattern, (_, lead) => lead + JSON.stringify(value));
    else rewrite = true;
  }
  if (rewrite) next = JSON.stringify({ ...data, ...values }, null, 2) + (text.includes('\r\n') ? '\r\n' : '\n');
  if (next !== text) await writeFile(file, next);
  return true;
}

/**
 * Records the starter version the website now stands on: `template.manifest.json` and, where the website has one,
 * `project/origin.json` (version and sourceCommit). `npm run upgrade:site` reads its starting point from there, so this
 * one file under project/ is written although the folder is otherwise never touched.
 */
async function recordVersion(project, version, commit) {
  const written = [],
    origin = await originChange(project, version, commit);
  if (await setJsonValues(project, MANIFEST, { version })) written.push(MANIFEST);
  if (await setJsonValues(project, ORIGIN, { version, sourceCommit: commit })) written.push(ORIGIN);
  if (written.length) git(project, ['add', '--', ...written]);
  return { written, origin };
}
/** What project/origin.json records now and what it will record: null without the file or when nothing changes. */
async function originChange(project, version, commit) {
  const data = await readJson(path.join(project, ORIGIN));
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const before = { version: data.version ?? null, sourceCommit: data.sourceCommit ?? null };
  return before.version === version && before.sourceCommit === commit
    ? null
    : { before, after: { version, sourceCommit: commit } };
}
/** One line for the change in project/origin.json; says so when the file did not hold the version the run started from. */
function originLine(origin, from) {
  const short = value => (value === null ? '–' : /^[0-9a-f]{12,}$/.test(value) ? value.slice(0, 9) : value);
  const stale = origin.before.version !== null && from && origin.before.version !== from;
  return `${ORIGIN}: version ${short(origin.before.version)} → ${origin.after.version}, sourceCommit ${short(origin.before.sourceCommit)} → ${short(origin.after.sourceCommit)}${stale ? ` (dort stand noch ${origin.before.version}, nicht der Ausgangsstand ${from}: frühere Übernahmen haben die Datei nicht nachgeführt)` : ''}`;
}

/** After the conflicts are resolved: records the version the last run held back. */
export async function continueStarterRelease({ project }) {
  project = await realpath(project);
  const state = await readState(project);
  if (!state?.pending) throw new Error('Es gibt keinen Lauf, der auf den Abschluss wartet.');
  if (state.resumeFrom)
    throw new Error(
      `Der Lauf hat nach einem Commit mit Konflikten angehalten. Nach dem Lösen und Committen weiter mit: --mode commits --from ${state.resumeFrom}`,
    );
  const check = await checkStarterRelease({ project });
  if (check.open) throw new Error(`Noch offen:\n${check.todo.map(entry => '  ' + todoLine(entry)).join('\n')}`);
  const { written, origin } = await recordVersion(project, state.targetVersion, state.targetCommit);
  await writeFile(statePath(project), JSON.stringify({ ...state, pending: false }, null, 2) + '\n');
  return { from: state.from, to: state.to, manifestVersion: state.targetVersion, written, origin };
}

/**
 * Resolves conflicts of one file with one side: `target` is `<file>` for every place or `<file>:2` / `<file>:1,3` for
 * single ones, counted as --diff <file> shows them now. The rest of the file, with everything that merged cleanly,
 * stays. A file without markers (deleted on one side, binary) is taken or removed as a whole. A file without open
 * places is staged.
 */
export async function takeSide({ project, side, target }) {
  if (!['starter', 'website'].includes(side)) throw new Error('--take kennt „starter“ und „website“.');
  project = await realpath(project);
  const pick = target.match(/^(.*?):(\d+(?:,\d+)*)$/),
    wanted = pick ? pick[2].split(',').map(Number) : null;
  const file = path
    .relative(project, path.resolve(project, pick ? pick[1] : target))
    .split(path.sep)
    .join('/');
  if (!regularPath(file) || !(await insideProject(project, file)))
    throw new Error(`${file} liegt nicht in der Website.`);
  const mine = await current(project, file),
    name = quoted(file);
  const text = mine.bytes && !isBinary(mine.bytes) ? latin(mine.bytes) : null;
  const parts = text === null ? [] : mergedParts(text),
    total = parts.filter(part => part.raw).length;
  if (!total) {
    const stages = git(project, ['ls-files', '-u', '--', file])
      .stdout.toString('utf8')
      .split('\n')
      .filter(Boolean)
      .map(line => Number(line.split(/\s+/)[2]));
    if (!stages.length) throw new Error(`${file} hat keine offenen Konfliktstellen.`);
    if (wanted) throw new Error(`${file} hat keine Marken; die Datei geht nur als Ganzes: --take ${side} ${name}`);
    const stage = side === 'starter' ? 3 : 2;
    if (stages.includes(stage)) {
      git(project, ['checkout', side === 'starter' ? '--theirs' : '--ours', '--', file]);
      git(project, ['add', '--', file]);
      return { file, side, taken: 'file', remaining: 0, staged: true };
    }
    git(project, ['rm', '-q', '-f', '--', file]);
    return { file, side, taken: 'removed', remaining: 0, staged: true };
  }
  if (wanted?.some(number => number < 1 || number > total))
    throw new Error(`${file} hat ${total} offene Konfliktstelle${total === 1 ? '' : 'n'}.`);
  let number = 0,
    taken = 0;
  const next = parts.map(part => {
    if (!part.raw || (wanted && !wanted.includes(++number))) return part;
    taken++;
    return { lines: side === 'starter' ? part.theirs : part.ours };
  });
  await writeFile(path.join(project, file), Buffer.from(joinParts(next), 'latin1'));
  const remaining = total - taken;
  if (!remaining) git(project, ['add', '--', file]);
  return { file, side, taken, remaining, staged: !remaining };
}

/** The open conflicts as they stand in the files now (after a run): for --diff without a starter. */
export async function openConflicts({ project, file = undefined }) {
  project = await realpath(project);
  const only = file ? path.relative(project, path.resolve(project, file)).split(path.sep).join('/') : null;
  const check = await checkStarterRelease({ project }),
    list = [];
  for (const entry of check.markers) {
    if (only && entry.file !== only) continue;
    const shown = conflictHunks((await current(project, entry.file)).bytes, { full: Boolean(only) });
    list.push({ file: entry.file, hunks: shown.hunks, summary: shown.summary });
  }
  if (only && !list.length) throw new Error(`${only} hat keine offenen Konfliktstellen.`);
  return {
    conflicts: list,
    todo: check.todo.filter(entry => !check.markers.some(marker => marker.file === entry.file)),
  };
}

/** Deletes old copies of this tool and its test from the website (staged, like git rm). The tool runs from the starter. */
export async function removeOldCopies({ project, running = undefined }) {
  project = await realpath(project);
  const removed = [];
  for (const file of STARTER_ONLY) {
    const absolute = path.join(project, file);
    if (!(await current(project, file)).exists) continue;
    if (running && (await realpath(absolute)) === (await realpath(running)))
      throw new Error(`${file} ist das laufende Skript. Bitte das Skript aus dem Starter-Checkout starten.`);
    const tracked = git(project, ['ls-files', '--error-unmatch', '--', file], { allowed: [0, 1] }).status === 0;
    if (tracked) git(project, ['rm', '-q', '-f', '--', file]);
    else await unlink(absolute);
    removed.push(file);
  }
  return { removed };
}

/** Takes the last run back: every file it wrote gets the content it had before, new files go, the index follows HEAD (also for conflicts without a written file). */
export async function abortStarterRelease({ project }) {
  project = await realpath(project);
  const state = await readState(project);
  if (!state) throw new Error('Es gibt keinen Lauf, der zurückgenommen werden kann.');
  if (state.head !== head(project))
    throw new Error(
      `Seit dem Lauf wurde committet. Zurück geht es mit git: git reset --hard ${state.head ?? '<Commit vor dem Lauf>'} (verwirft alles danach) oder git revert für einzelne Commits.`,
    );
  const restored = [];
  for (const entry of state.files) {
    if (!regularPath(entry.file) || !(await insideProject(project, entry.file))) continue;
    const absolute = path.join(project, entry.file);
    if (entry.before) {
      await mkdir(path.dirname(absolute), { recursive: true });
      await writeFile(absolute, blob(project, entry.before));
      await chmod(absolute, entry.executable ? 0o755 : 0o644);
    } else await rm(absolute, { force: true });
    const tracked =
      state.head &&
      git(project, ['cat-file', '-e', `${state.head}:${entry.file}`], { allowed: [0, 1, 128] }).status === 0;
    if (tracked) git(project, ['reset', '-q', state.head, '--', entry.file]);
    else git(project, ['rm', '-q', '--cached', '--ignore-unmatch', '--', entry.file]);
    restored.push(entry.file);
  }
  // Conflicts the run recorded in the index without writing the file (one side deleted it, binary files).
  for (const file of state.conflicts ?? []) {
    if (restored.includes(file) || !regularPath(file) || !(await insideProject(project, file))) continue;
    const theirs = state.starterBlobs?.[file];
    const tracked =
      state.head && git(project, ['cat-file', '-e', `${state.head}:${file}`], { allowed: [0, 1, 128] }).status === 0;
    const now = await current(project, file);
    if (tracked) {
      git(project, ['reset', '-q', state.head, '--', file]);
      if (!now.exists) git(project, ['checkout', state.head, '--', file]);
    } else {
      git(project, ['rm', '-q', '--cached', '--ignore-unmatch', '--', file]);
      // The starter's file, taken while resolving, goes again; anything else in its place stays.
      if (
        now.bytes &&
        theirs &&
        git(project, ['hash-object', '--stdin'], { input: now.bytes }).stdout.toString('utf8').trim() === theirs
      )
        await rm(path.join(project, file), { force: true });
    }
    restored.push(file);
  }
  await rm(statePath(project), { force: true });
  return { from: state.from, to: state.to, restored };
}

/**
 * @param {{starter:string, project:string, from?:string, to?:string, ref?:string, mode?:'patch'|'commits', dryRun?:boolean, commit?:boolean, allowDirty?:boolean, diff?:boolean|string}} options
 * `starter` is a local git checkout of the starter. Returns the steps with their files and whether everything was applied.
 * `diff` adds the conflicting places to every conflict; a file name limits that to one file, shown in full.
 */
export async function applyStarterRelease({
  starter,
  project,
  from,
  to,
  ref = 'HEAD',
  mode = 'patch',
  dryRun = false,
  commit = false,
  allowDirty = false,
  diff = false,
}) {
  if (!['patch', 'commits'].includes(mode)) throw new Error('--mode kennt „patch“ und „commits“.');
  project = await realpath(project);
  if (typeof diff === 'string') diff = path.relative(project, path.resolve(project, diff)).split(path.sep).join('/');
  starter = await realpath(starter);
  const top = await realpath(gitText(project, ['rev-parse', '--show-toplevel']));
  if (top !== project) throw new Error('Bitte im Stammordner des Website-Repositorys ausführen.');
  if ((await realpath(gitText(starter, ['rev-parse', '--show-toplevel']))) === project)
    throw new Error('Starter und Website sind derselbe Ordner.');
  // A second run over open conflicts would merge into files that still carry markers.
  const before = await checkStarterRelease({ project });
  if (before.open)
    throw new Error(
      `Aus einem früheren Lauf sind noch Konflikte offen (${[...new Set([...before.markers.map(entry => entry.file), ...before.unmerged])].slice(0, 5).join(', ')}${before.markers.length + before.unmerged.length > 5 ? ', …' : ''}). Mit --check auflisten, lösen oder mit --abort zurücknehmen.`,
    );
  if (!allowDirty && gitText(project, ['status', '--porcelain', '--untracked-files=no']))
    throw new Error(
      'Das Website-Repository hat ungespeicherte Änderungen. Bitte zuerst committen oder mit --allow-dirty ausdrücklich zulassen.',
    );
  const releases = starterReleases(starter, ref);
  if (!releases.length) throw new Error(`Im Starter wurde keine Version in ${MANIFEST} gefunden.`);
  const manifest = await readJson(path.join(project, MANIFEST));
  const fromValue = from ?? manifest?.version;
  if (!fromValue) throw new Error(`Die Website nennt in ${MANIFEST} keine Version. Bitte --from angeben.`);
  const start = resolvePoint(starter, releases, fromValue, 'Ausgangsstand');
  if (!from) start.commit = (await createdAt(starter, project, releases, fromValue)) ?? start.commit;
  const end = to
    ? resolvePoint(starter, releases, to, 'Zielstand')
    : { commit: releases.at(-1).commit, name: releases.at(-1).version };
  if (start.commit === end.commit)
    return {
      from: start.name,
      to: end.name,
      steps: [],
      complete: true,
      upToDate: true,
      conflicts: [],
      dependents: [],
      missingImports: [],
      splits: [],
      noise: [],
      formatted: [],
      starterTests: [],
      origin: null,
      versionPending: false,
      manifestVersion: manifest?.version ?? null,
    };
  if (git(starter, ['merge-base', '--is-ancestor', start.commit, end.commit], { allowed: [0, 1] }).status !== 0)
    throw new Error(`${start.name} liegt nicht vor ${end.name}. Rückwärts wird nichts angewendet.`);
  const pkg = await readJson(path.join(project, 'package.json'));
  const identity = { name: pkg?.name, version: pkg?.version, manifestVersion: manifest?.version };
  const ranges =
    mode === 'commits'
      ? gitText(starter, ['rev-list', '--reverse', '--first-parent', `${start.commit}..${end.commit}`])
          .split('\n')
          .filter(Boolean)
          .map(hash => ({
            from: gitText(starter, ['rev-parse', `${hash}^`]),
            to: hash,
            title: `${hash.slice(0, 9)} ${gitText(starter, ['log', '-1', '--format=%s', hash])}`,
          }))
      : [{ from: start.commit, to: end.commit, title: `Starter ${start.name} → ${end.name}` }];
  const work = await mkdtemp(path.join(tmpdir(), 'starter-release-'));
  const startHead = head(project);
  const touched = new Map();
  const touch = async (file, bytes, executable) => {
    if (!touched.has(file))
      touched.set(file, {
        file,
        before: bytes
          ? git(project, ['hash-object', '-w', '--stdin'], { input: bytes }).stdout.toString('utf8').trim()
          : null,
        executable: Boolean(executable),
      });
  };
  const steps = [];
  let complete = true;
  try {
    for (const range of ranges) {
      const labels = ['Website', `Starter ${range.from.slice(0, 9)}`, `Starter ${range.to.slice(0, 9)}`];
      const outcome = await applyRange({
        starter,
        project,
        from: range.from,
        to: range.to,
        labels,
        dryRun,
        work,
        identity,
        diff,
      });
      const step = { ...range, ...outcome };
      steps.push(step);
      if (!dryRun) {
        for (const entry of outcome.touched) await touch(entry.file, entry.before, entry.executable);
        const clean = outcome.applied.map(entry => entry.file);
        if (clean.length) git(project, ['add', '-A', '--', ...clean]);
        writeIndexStages(project, outcome.conflicts);
        if (commit && !outcome.conflicts.length && clean.length && mode === 'commits')
          git(project, ['commit', '-q', '-m', `Starter: ${range.title}`]);
      }
      if (outcome.conflicts.length && range !== ranges.at(-1)) {
        complete = false;
        step.stoppedHere = true;
        break;
      }
    }
  } finally {
    await rm(work, { recursive: true, force: true });
  }
  const conflicts = steps.flatMap(step => step.conflicts);
  const { dependents, missingImports } = await importReport(project, starter, steps, steps.at(-1).to);
  const target = JSON.parse(gitText(starter, ['show', `${end.commit}:${MANIFEST}`])).version;
  // The recorded starter version follows the result: it moves to the target only when the whole range is in and no
  // conflict is open. Until then the website keeps the version it had, and --continue records the new one.
  const done = complete && !conflicts.length;
  let manifestVersion = done ? target : (manifest?.version ?? null);
  // What project/origin.json records: written now when everything is in, otherwise by --continue.
  let origin = done ? await originChange(project, target, end.commit) : null;
  if (!dryRun) {
    for (const relative of [MANIFEST, ORIGIN]) {
      const now = await current(project, relative);
      if (now.exists) await touch(relative, now.bytes, now.executable);
    }
    if (done) origin = (await recordVersion(project, target, end.commit)).origin;
    else if (
      manifest?.version &&
      !conflicts.some(conflict => conflict.file === MANIFEST) &&
      (await setJsonValues(project, MANIFEST, { version: manifest.version }))
    )
      git(project, ['add', '--', MANIFEST]);
    manifestVersion = (await readJson(path.join(project, MANIFEST)))?.version ?? manifestVersion;
  }
  if (!dryRun && commit && !conflicts.length && complete && gitText(project, ['diff', '--cached', '--name-only']))
    git(project, [
      'commit',
      '-q',
      '-m',
      mode === 'patch' ? `Starter ${start.name} → ${end.name}` : `Starter: Stand ${end.name} vermerkt`,
    ]);
  const stopped = steps.find(step => step.stoppedHere);
  // The manifest's other fields are in, its version is not: the list of applied files says so.
  if (!done)
    for (const step of steps)
      for (const entry of step.applied)
        if (entry.file === MANIFEST)
          entry.note = `übrige Felder übernommen; „version“ ${dryRun ? 'bliebe' : 'bleibt'} ${manifestVersion ?? 'auf dem alten Stand'}, bis --continue ${target} einträgt`;
  // Tests of the starter that pin its own defaults (fonts, cache headers, seed content). A customised website adapts them.
  const changedTests = new Set(steps.flatMap(step => [...step.applied, ...step.conflicts].map(entry => entry.file)));
  const starterTests = [];
  for (const line of git(starter, ['grep', '-E', DEFAULTS_MARKER, end.commit, '--', 'tests'], { allowed: [0, 1] })
    .stdout.toString('utf8')
    .split('\n')
    .filter(Boolean)) {
    const [, file, entries, text] = line.match(/^[^:]+:([^:]+):\s*\/\/ starter-defaults(-entries)?:\s*(.*)$/) ?? [];
    if (!file) continue;
    let test = starterTests.find(entry => entry.file === file);
    if (!test) starterTests.push((test = { file, note: '', changed: changedTests.has(file) }));
    if (!entries) {
      test.note = test.note || text.trim();
      continue;
    }
    // The test names every file that imports this module. Files of the website that import it and are not named there:
    const module = text.trim(),
      testSource =
        steps.map(step => step.sources.get(file)).findLast(source => source !== undefined) ??
        (await current(project, file)).bytes?.toString('utf8');
    if (!module || testSource === undefined) continue;
    const importers = new Map();
    for (const name of git(project, ['grep', '-l', '-I', '-z', '--untracked', '-F', '-e', module, '--', 'src'], {
      allowed: [0, 1],
    })
      .stdout.toString('utf8')
      .split('\0')
      .filter(Boolean))
      importers.set(name, (await current(project, name)).bytes?.toString('utf8') ?? '');
    for (const step of steps)
      for (const [name, source] of step.sources) if (name.startsWith('src/')) importers.set(name, source);
    const unlisted = [...importers]
      .filter(
        ([name, source]) =>
          CODE.test(name) &&
          !conflictMarkers(Buffer.from(source)) &&
          importedSpecifiers(source).includes(module) &&
          !testSource.includes(name),
      )
      .map(([name]) => name)
      .sort();
    if (unlisted.length) test.unlisted = [...(test.unlisted ?? []), { module, files: unlisted }];
  }
  // The starter's side of every conflict by blob name: --abort recognises a starter file taken while resolving.
  const starterBlobs = Object.fromEntries(
    conflicts
      .filter(conflict => conflict.stages?.theirs)
      .map(conflict => [
        conflict.file,
        git(project, ['hash-object', '--stdin'], { input: conflict.stages.theirs }).stdout.toString('utf8').trim(),
      ]),
  );
  if (!dryRun) {
    await writeFile(
      statePath(project),
      JSON.stringify(
        {
          from: start.name,
          to: end.name,
          targetVersion: target,
          targetCommit: end.commit,
          head: startHead,
          pending: !done,
          resumeFrom: stopped ? stopped.to : null,
          conflicts: conflicts.map(conflict => conflict.file),
          starterBlobs,
          files: [...touched.values()],
        },
        null,
        2,
      ) + '\n',
    );
  }
  for (const step of steps) {
    delete step.sources;
    delete step.touched;
    delete step.removed;
    for (const conflict of step.conflicts) delete conflict.stages;
  }
  return {
    from: start.name,
    to: end.name,
    steps,
    complete,
    conflicts,
    dependents,
    missingImports,
    splits: steps.flatMap(step => step.splits),
    noise: steps.flatMap(step => step.noise),
    formatted: steps.flatMap(step => step.formatted),
    starterTests,
    origin,
    versionPending: !done,
    manifestVersion,
    targetVersion: target,
    resumeFrom: stopped ? stopped.to : null,
    unreleased: Number(gitText(starter, ['rev-list', '--count', `${releases.at(-1).commit}..${ref}`])),
  };
}

const help = `Übernimmt Starter-Versionen in eine Website. Im Repository der Website ausführen:

  node <starter>/scripts/apply-starter-release.mjs <Starter-Ordner | Git-Adresse> [Optionen]

  --from <Version|Commit>  Ausgangsstand (Standard: Version in template.manifest.json der Website)
  --to <Version|Commit>    Zielstand (Standard: neueste Version des Starters)
  --ref <Branch>           Branch des Starters (Standard: HEAD bzw. Standardbranch der Adresse)
  --mode patch|commits     ein Schritt für alles (Standard) oder Commit für Commit
  --commit                 saubere Schritte gleich committen
  --dry-run                nur anzeigen, nichts schreiben
  --diff [Datei]           Konflikte zeigen: Übersicht je Datei, dann die Stellen mit Zeilennummern (auch im Probelauf).
                           Sehr lange Zeilen sind auf den ersten Unterschied gekürzt; mit Datei: diese Datei ungekürzt
  --json                   Ergebnis als JSON ausgeben
  --allow-dirty            auch mit ungespeicherten Änderungen arbeiten
  --project <Ordner>       Website-Repository (Standard: aktueller Ordner)

Nach einem Lauf, ohne Starter-Angabe:

  --check                  was noch offen ist, je Datei eine Zeile mit dem Befehl, der sie löst (schreibt nichts)
  --diff [Datei]           die offenen Konfliktstellen, wie sie jetzt in den Dateien stehen
  --take starter|website <Datei>[:n]
                           eine Datei oder ihre n-te Konfliktstelle (auch :1,3) mit einer Seite lösen; der Rest bleibt
  --continue               nach dem Lösen: neue Starter-Version in template.manifest.json und project/origin.json
                           eintragen und beide Dateien vormerken (git add)
  --abort                  den letzten Lauf zurücknehmen
  --remove-old-copy        alte Kopie dieses Skripts und seines Tests in der Website löschen (vorgemerkt)`;

/** Summary per file, then the places: the text form of --diff. */
function printConflicts(conflicts) {
  const shown = conflicts.filter(entry => entry.summary);
  if (!shown.length) return;
  console.log(`\nKonfliktstellen je Datei (${shown.length})`);
  for (const { file, summary } of shown)
    console.log(
      `  ${file} · ${summary.hunks} Stelle${summary.hunks === 1 ? '' : 'n'} · Website ${summary.websiteLines} Zeile${summary.websiteLines === 1 ? '' : 'n'}, Starter ${summary.starterLines}${summary.longestLine > LONG_LINE ? ` · längste Zeile ${summary.longestLine} Zeichen` : ''}`,
    );
  for (const entry of shown)
    entry.hunks.forEach((hunk, index) =>
      console.log(
        /^\s+…/.test(hunk) ? hunk : `\n--- ${entry.file} · Stelle ${index + 1} von ${entry.summary.hunks}\n${hunk}`,
      ),
    );
}

async function main() {
  // --diff takes an optional file: the word after it is that file unless it is the starter (a folder or a git address).
  const argv = process.argv.slice(2);
  let diffFile;
  const at = argv.indexOf('--diff'),
    word = argv[at + 1];
  if (
    at >= 0 &&
    word &&
    !word.startsWith('-') &&
    !/^[a-z][a-z+.-]*:\/\/|^[\w.-]+@[\w.-]+:|\.git$/.test(word) &&
    !(await lstat(path.resolve(word)).then(
      info => info.isDirectory(),
      () => false,
    ))
  )
    diffFile = argv.splice(at + 1, 1)[0];
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      from: { type: 'string' },
      to: { type: 'string' },
      ref: { type: 'string' },
      mode: { type: 'string' },
      project: { type: 'string' },
      take: { type: 'string' },
      commit: { type: 'boolean' },
      'dry-run': { type: 'boolean' },
      'allow-dirty': { type: 'boolean' },
      diff: { type: 'boolean' },
      json: { type: 'boolean' },
      check: { type: 'boolean' },
      continue: { type: 'boolean' },
      abort: { type: 'boolean' },
      'remove-old-copy': { type: 'boolean' },
      help: { type: 'boolean' },
    },
  });
  const after = ['check', 'continue', 'abort', 'take', 'remove-old-copy'].filter(name => values[name]);
  // --take has the file as its positional; --diff without a starter shows the open conflicts.
  const expected = values.take ? 1 : after.length ? 0 : 1,
    openOnly = values.diff && !after.length && !positionals.length;
  if (values.help || after.length > 1 || (positionals.length !== expected && !openOnly)) {
    console.log(help);
    if (!values.help) process.exitCode = 1;
    return;
  }
  const project = path.resolve(values.project ?? process.cwd());
  const json = values.json;
  const fail = error => {
    if (!json) throw error;
    console.log(JSON.stringify({ error: error.message }, null, 2));
    process.exitCode = 1;
  };
  if (values.check) {
    const result = await checkStarterRelease({ project });
    if (json) console.log(JSON.stringify(result, null, 2));
    else if (!result.open)
      console.log(
        result.pending && !result.pending.resumeFrom
          ? `Keine offenen Konflikte. Abschließen mit --continue (trägt Starter ${result.pending.to} ein und merkt ${MANIFEST} und ${ORIGIN} vor), dann committen.`
          : 'Keine offenen Konflikte.',
      );
    else {
      for (const entry of result.todo) console.log(todoLine(entry));
      console.log(
        `\n${result.todo.length} Datei(en) offen, davon ${result.markers.length} mit Marken. Danach: --continue.`,
      );
    }
    if (result.open) process.exitCode = 2;
    return;
  }
  if (values.continue) {
    try {
      const result = await continueStarterRelease({ project });
      console.log(
        json
          ? JSON.stringify(result, null, 2)
          : `Starter ${result.to} eingetragen in ${result.written.join(' und ')} (vorgemerkt).${result.origin ? `\n${originLine(result.origin, result.from)}` : ''}\nAls Nächstes: npm install, npm run typecheck, npm test, npm run build, dann committen.`,
      );
    } catch (error) {
      fail(error);
    }
    return;
  }
  if (values.abort) {
    try {
      const result = await abortStarterRelease({ project });
      console.log(
        json
          ? JSON.stringify(result, null, 2)
          : `Lauf ${result.from} → ${result.to} zurückgenommen, ${result.restored.length} Datei(en) wiederhergestellt.`,
      );
    } catch (error) {
      fail(error);
    }
    return;
  }
  if (values.take) {
    try {
      const result = await takeSide({ project, side: values.take, target: positionals[0] });
      const side = result.side === 'starter' ? 'Starter' : 'Website';
      console.log(
        json
          ? JSON.stringify(result, null, 2)
          : result.taken === 'removed'
            ? `${result.file} · entfernt wie ${result.side === 'starter' ? 'im Starter' : 'in der Website'} (vorgemerkt).`
            : result.taken === 'file'
              ? `${result.file} · Datei der Seite ${side} genommen (vorgemerkt).`
              : `${result.file} · ${result.taken} Stelle${result.taken === 1 ? '' : 'n'} mit der Seite ${side} gelöst, ${result.remaining ? `${result.remaining} noch offen (neu gezählt: --diff ${quoted(result.file)})` : 'nichts mehr offen, Datei vorgemerkt'}.`,
      );
    } catch (error) {
      fail(error);
    }
    return;
  }
  if (values['remove-old-copy']) {
    try {
      const result = await removeOldCopies({ project, running: process.argv[1] });
      console.log(
        json
          ? JSON.stringify(result, null, 2)
          : result.removed.length
            ? `Gelöscht und vorgemerkt: ${result.removed.join(', ')}. Mit dem nächsten Commit sind die Kopien weg.`
            : 'Die Website hat keine Kopie des Skripts oder seines Tests.',
      );
    } catch (error) {
      fail(error);
    }
    return;
  }
  if (!positionals.length) {
    try {
      const result = await openConflicts({ project, file: diffFile });
      if (json) {
        console.log(JSON.stringify(result, null, 2));
        return;
      }
      if (!result.conflicts.length && !result.todo.length) console.log('Keine offenen Konflikte.');
      printConflicts(result.conflicts);
      if (result.todo.length) {
        console.log('\nOhne Marken');
        for (const entry of result.todo) console.log('  ' + todoLine(entry));
      }
    } catch (error) {
      fail(error);
    }
    return;
  }
  let starter = positionals[0],
    clone;
  const local = await lstat(path.resolve(starter)).then(
    info => info.isDirectory(),
    () => false,
  );
  if (local) starter = path.resolve(starter);
  else {
    clone = await mkdtemp(path.join(tmpdir(), 'starter-clone-'));
    if (!json) console.log(`Hole den Starter von ${starter} …`);
    git(clone, ['clone', '--quiet', '--bare', ...(values.ref ? ['--branch', values.ref] : []), starter, clone]);
    starter = clone;
  }
  try {
    const result = await applyStarterRelease({
      starter,
      project,
      from: values.from,
      to: values.to,
      ref: clone ? 'HEAD' : values.ref,
      mode: values.mode,
      dryRun: values['dry-run'],
      commit: values.commit,
      allowDirty: values['allow-dirty'],
      diff: diffFile ?? values.diff,
    });
    if (result.conflicts.length) process.exitCode = 2;
    if (json) {
      console.log(JSON.stringify({ ...result, dryRun: Boolean(values['dry-run']) }, null, 2));
      return;
    }
    if (result.upToDate) {
      console.log(`Die Website steht bereits auf ${result.to}.`);
      return;
    }
    console.log(
      `Website-Starter ${result.from} → ${result.to}${values['dry-run'] ? ' (Probelauf, nichts geschrieben)' : ''}`,
    );
    const list = (title, entries, text) => {
      if (entries.length) {
        console.log(`\n${title} (${entries.length})`);
        for (const entry of entries) console.log('  ' + text(entry));
      }
    };
    for (const step of result.steps) {
      if (result.steps.length > 1 || values.mode === 'commits') console.log(`\n── ${step.title}`);
      list(
        'Übernommen',
        step.applied,
        entry => `${entry.action.padEnd(15)} ${entry.file}${entry.note ? ` · ${entry.note}` : ''}`,
      );
      list('Ohne Änderung', step.unchanged, entry => `${entry.file} · ${entry.reason}`);
      list('Geschützt, nicht angefasst', step.skipped, entry => `${entry.file} · ${entry.reason}`);
      list('Konflikte, von Hand lösen', step.conflicts, entry => `${entry.file} · ${entry.reason}`);
      if (values.diff) printConflicts(step.conflicts);
    }
    list(
      'Nur Kommentare, Leerraum oder Anführungszeichen verschieden: Starter-Fassung übernommen',
      result.noise,
      entry => `${entry.file} · ${entry.places} Stelle${entry.places === 1 ? '' : 'n'}`,
    );
    list(
      'Vom Starter neu formatiert: Website-Fassung vor dem Zusammenführen gleich formatiert (Prettier)',
      result.formatted,
      entry =>
        `${entry.file} · ${entry.conflicts ? `${entry.conflicts} echte Konfliktstelle${entry.conflicts === 1 ? '' : 'n'} bleib${entry.conflicts === 1 ? 't' : 'en'}` : 'sauber zusammengeführt'}`,
    );
    list(
      'Sauber übernommen, lädt aber eine Datei mit Konflikt',
      result.dependents,
      entry => `${entry.file} · lädt ${entry.imports.join(', ')}`,
    );
    list(
      'Sauber übernommen, importiert aber etwas, das es in der Website nicht gibt',
      result.missingImports,
      entry => `${entry.file} · importiert ${entry.imports.join(', ')}, das es in der Website nicht gibt`,
    );
    list(
      'Im Starter aufgeteilte Dateien',
      result.splits,
      entry =>
        `Eigene Änderungen in ${entry.file} können in die neue Datei ${entry.into} gehören (${entry.lines} Zeilen sind dorthin gewandert${entry.changed ? `, ${entry.changed} davon hat die Website geändert` : ''})`,
    );
    list(
      'Tests mit Vorgaben des Starters, in angepassten Websites nachziehen',
      result.starterTests,
      entry =>
        `${entry.file}${entry.changed ? ' (in diesem Lauf geändert)' : ''} · ${entry.note}${(entry.unlisted ?? []).map(group => `\n      importiert ${group.module}, steht aber nicht im Test: ${group.files.join(', ')}`).join('')}`,
    );
    const count = key => result.steps.reduce((sum, step) => sum + step[key].length, 0);
    console.log(
      `\nGesamt: ${count('applied')} übernommen, ${count('unchanged')} ohne Änderung, ${count('skipped')} geschützt, ${result.conflicts.length} Konflikte.`,
    );
    const here = values['dry-run'] ? 'bliebe' : 'bleibt';
    if (result.resumeFrom)
      console.log(
        `Angehalten nach dem ersten Commit mit Konflikten. Die Version in ${MANIFEST} ${here} ${result.manifestVersion ?? 'auf dem alten Stand'}. Nach dem Lösen und Committen weiter mit: --mode commits --from ${result.resumeFrom}`,
      );
    else if (result.conflicts.length)
      console.log(
        `Die Version in ${MANIFEST} ${here} ${result.manifestVersion ?? 'auf dem alten Stand'}, bis die Konflikte gelöst sind. Lösen (von Hand, git mergetool oder --take starter|website <Datei>[:n]; danach git add), mit --check prüfen, mit --continue Starter ${result.targetVersion} eintragen und committen. Zurück auf den Stand vor dem Lauf: --abort.`,
      );
    else
      console.log(
        `Die Version in ${MANIFEST}${values['dry-run'] ? ' stünde' : ' steht'} auf ${result.manifestVersion}. Als Nächstes: npm install, npm run typecheck, npm test, npm run build.${values['dry-run'] || values.commit ? '' : ' Zurück auf den Stand vor dem Lauf: --abort.'}`,
      );
    if (result.origin) console.log(originLine(result.origin, result.from));
    if (result.unreleased && !values.to)
      console.log(
        `Hinweis: Der Starter hat ${result.unreleased} Commit(s) nach ${result.to}, die noch keiner Version angehören. Sie wurden nicht übernommen.`,
      );
  } catch (error) {
    fail(error);
  } finally {
    if (clone) await rm(clone, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
