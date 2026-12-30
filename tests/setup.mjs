import Module from 'node:module';

// Mark test workers explicitly before any server module selects its data source.
process.env.NODE_ENV = 'test';
// Tests that let the starter tools commit must not depend on the machine's git identity (CI runners have none).
process.env.GIT_AUTHOR_NAME ??= 'Starter Test';
process.env.GIT_AUTHOR_EMAIL ??= 'starter@example.invalid';
process.env.GIT_COMMITTER_NAME ??= 'Starter Test';
process.env.GIT_COMMITTER_EMAIL ??= 'starter@example.invalid';
// New websites draw their own pictures; tests only need the right files, not the full size.
process.env.WS_MOTIFS ??= 'draft';

// co:mondi's Atlas typeface comes from next/font/local, a marker only the Next.js compiler replaces with a font.
const load = Module._load;
const localFont = () => ({ className: 'font', variable: 'font-variable', style: { fontFamily: 'sans-serif' } });
Module._load = function (request, ...rest) {
  return request === 'next/font/local' ? { __esModule: true, default: localFont } : load.call(this, request, ...rest);
};
