// Runs before every production build (`prebuild` in package.json).
// `next build` stores the published CMS content it reads in this folder and takes it over into the next build in the same
// place: on an own server, in a CI job that keeps .next/cache, or locally. A publication in between does not reach the
// folder, so the website would show the texts of the previous build again. Only this folder goes; the compiler cache next
// to it keeps builds fast. Vercel keeps such content in its own data cache, which every publication renews.
import { readdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const folder = fileURLToPath(new URL('../.next/cache/fetch-cache', import.meta.url));
const entries = await readdir(folder).catch(() => []);
await rm(folder, { recursive: true, force: true });
if (entries.length) console.log(`Zwischengespeicherte Inhalte des vorigen Builds entfernt: ${entries.length}`);
