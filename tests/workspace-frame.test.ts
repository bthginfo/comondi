import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import starter from "./fixtures/starter-content.json";
import { areaWords } from "../src/components/admin/command/commands";
import { closeTopLayer } from "../src/components/admin/sheet-gesture";
import { adminWorkspaceEnglish } from "../src/lib/admin-i18n/workspace.en";
import { publicPages, resolvePage } from "../src/lib/blog";
import { CMS_SESSION_HINT_COOKIE } from "../src/lib/cms-session-hint";
import { recoveryDecision, recoveryRecord } from "../src/lib/draft-recovery";
import { editAddress, editsHere, editsSection, putAwayForVisit } from "../src/lib/edit-mark";
import { adoptAnswer, equal } from "../src/lib/publication-changes";
import { SHOP_SEARCH_SLUG } from "../src/lib/route-template-keys";
import { defaultBlog } from "../src/lib/site-config";
import { canOpenWorkspace, workspaceViewVisible } from "../src/lib/team/permissions";
import { websiteSchema } from "../src/lib/validation";
import {
  navigationEntry,
  queryViews,
  viewAddress,
  viewFamilies,
  viewFamily,
  viewFromAddress,
  workspaceViews,
} from "../src/lib/workspace-views";

// The frame of the workspace: every area has one name, one symbol and one address, and the live website leads into it.

// Components import their stylesheets; Node only needs the class names of a module.
createRequire(import.meta.url).extensions[".css"] = module => {
  module.exports = new Proxy({}, { get: (_, name) => (name === "__esModule" ? false : String(name)) });
};

const read = (file: string) => readFileSync(file, "utf8");
const app = read("src/components/admin/admin-app.tsx");
const english: Record<string, string> = Object.assign({}, ...[...adminWorkspaceEnglish].reverse());
const nav = [
  ...app
    .slice(app.indexOf("const nav = ["), app.indexOf("] as const;", app.indexOf("const nav = [")))
    .matchAll(/\{ id: "([\w-]+)", label: "([^"]+)", icon: (\w+) \}/g),
].map(([, id, label, icon]) => ({ id, label, icon }));

test("an area has one word and one symbol, and no symbol stands for two things", () => {
  assert(nav.length > 20);
  for (const key of ["id", "label", "icon"] as const)
    assert.equal(new Set(nav.map(item => item[key])).size, nav.length, `${key} is used twice`);
  // A symbol of an area does not turn up in the frame with another meaning either; the area itself may.
  const frame = read("src/components/admin/workspace-frame.tsx");
  const used = /import \{([^}]+)\} from "lucide-react"/.exec(frame)?.[1].match(/\b[A-Z]\w+/g) ?? [];
  assert(used.length);
  assert.deepEqual(
    used.filter(name => nav.some(item => item.icon === name && !frame.includes(`{t("${item.label}")}`))),
    [],
  );
  // Every area says in one sentence what it is for, in both languages of the workspace.
  for (const { id, label } of nav) {
    const words = areaWords[id as keyof typeof areaWords];
    assert(words?.about.endsWith("."), id);
    assert(english[words.about], words.about);
    assert(english[label] ?? /^(?:Design|Shop|Newsletter|Design Studio|Coach Studio)$/.test(label), label);
  }
  // While an area is fetched it already has the name of its entry in the navigation.
  const loading = [...read("src/components/admin/workspace-areas.tsx").matchAll(/= area\("([^"]+)"/g)].map(
    match => match[1],
  );
  assert(loading.length > 15);
  assert.deepEqual(
    loading.filter(name => !nav.some(item => item.label === name)),
    ["App & Benachrichtigungen"],
    "a part of the settings, not an area",
  );
});

test("content with its keys in another order is no change, after saving, after publishing and after a crash", () => {
  const draft = websiteSchema.parse(starter);
  // The database (`jsonb`) returns every object with its keys in an order of its own; the local store hides that.
  const answer: typeof draft = JSON.parse(JSON.stringify(draft), (_key, entry) =>
    entry && typeof entry === "object" && !Array.isArray(entry)
      ? Object.fromEntries(Object.entries(entry).reverse())
      : entry,
  );
  assert.notEqual(JSON.stringify(answer), JSON.stringify(draft), "the answer really has another order");
  assert.equal(equal(draft, answer), true, "nothing is open");
  // The answer takes the place of what is equal to it, so nothing is open for any later comparison either.
  assert.equal(JSON.stringify(adoptAnswer(draft, answer)), JSON.stringify(answer));
  // What was written while the answer was on its way stays, and it counts.
  const typed = structuredClone(draft);
  typed.pages[0].title = "Weitergeschrieben";
  assert.equal(adoptAnswer(typed, answer), typed);
  assert.equal(equal(typed, answer), false);
  // The emergency copy of this browser: the stored draft says the same, so there is nothing to bring back.
  assert.equal(recoveryDecision(recoveryRecord(draft, 7), 8, answer), "none");
  assert.equal(recoveryDecision(recoveryRecord(typed, 7), 7, answer), "restore");
  // A missing field and one without a value are the same; order in a list, an empty text and null are not.
  assert.equal(equal({ a: 1, b: undefined }, { a: 1 }), true);
  assert.equal(equal({ a: 1 }, { a: 1, b: 2 }), false);
  assert.equal(equal({ toString: 1 }, {}), false);
  assert.equal(equal({}, { toString: 1 }), false);
  assert.equal(equal([1, 2], [2, 1]), false);
  assert.equal(equal({ a: "" }, {}), false);
  assert.equal(equal({ a: null }, {}), false);
  // The frame asks in this way only: saving, publishing, the switch of the shop, restoring, the return to the tab.
  assert.doesNotMatch(app, /[!=]== JSON\.stringify\(|JSON\.stringify\([\w.!]+\) [!=]==|saved\.current/);
  assert.match(
    app,
    /useMemo\(\(\) => Boolean\(content && stored && !equal\(content, stored\)\), \[content, stored\]\)/,
  );
});

test("whoever may not change the settings is not led to them", () => {
  // The server keeps the configuration for owners (src/lib/team/editor-draft.ts); colours, type and logo are part of it.
  for (const view of ["design", "settings", "agents", "team"]) {
    assert.equal(canOpenWorkspace("owner", view), true, view);
    assert.equal(canOpenWorkspace("editor", view), false, view);
    assert.equal(workspaceViewVisible("editor", view), false, `${view}: navigation, "Mehr", tour and guides`);
  }
  for (const view of ["pages", "editor", "templates", "blog", "media"]) assert(canOpenWorkspace("editor", view), view);
  // The command field: "Farben", "Schrift" and "Logo" with the area, fields and switches of the settings for owners.
  const commands = app.slice(app.indexOf("const commands = ("), app.indexOf("const availableViews"));
  assert.match(commands, /visibleNav\.some\(item => item\.id === "design"\)\s*\? \(\["colors", "fonts", "logo"\]/);
  assert.match(commands, /\.\.\.\(owner\s*\? \[\s*\.\.\.settingCommands\(/);
  // The editor offers "Design" only where the area opens.
  assert.match(app, /menuOpen=\{drawerOpen\}\s*onOpenDesign=\{availableViews\.includes\("design"\) \?/);
});

test("one step back closes one thing: the dialog, not the message below it as well", () => {
  const browser = globalThis as Record<string, unknown>;
  const before = browser.document;
  const heard: string[] = [];
  const dialog = (name: string) => ({ dispatchEvent: (event: Event) => heard.push(`${name} ${event.type}`) });
  try {
    browser.document = { querySelectorAll: () => [dialog("picture"), dialog("question")] };
    assert.equal(closeTopLayer(), true);
    assert.deepEqual(heard, ["question cancel"], "the topmost alone");
    browser.document = { querySelectorAll: () => [] };
    assert.equal(closeTopLayer(), false, "nothing lies above the view, the step is its own");
  } finally {
    browser.document = before;
  }
  // The step is taken back before the areas hear of it (their listeners come after the capturing one).
  assert.match(
    app,
    /if \(!place\(\) \|\| !closeTopLayer\(\)\) return;\s*event\.stopImmediatePropagation\(\);\s*stay\(\);/,
  );
  assert.match(app, /window\.addEventListener\("popstate", closeAbove, true\);/);
  // A command that is a step of its own (one post from another) starts when the panel is gone.
  assert.match(read("src/components/admin/command/command-panel.tsx"), /flushSync\(onClose\);\s*then\(\);/);
});

test("a failed publication is said where somebody works, and the next attempt takes along what was written since", () => {
  const confirm = app.slice(app.indexOf("async function confirmPublication("), app.indexOf("async function restore("));
  assert.match(confirm, /if \(unsaved\(\)\) return publish\(\);/, "saved and listed first, as every publication");
  assert.match(confirm, /if \(!reviewOpen\.current\) \{[\s\S]*toast\(/);
  assert.doesNotMatch(confirm, /setPublicationReview\(true\)/, "no dialog opens over somebody who went on writing");
  const publish = app.slice(app.indexOf("async function publish("), app.indexOf("async function confirmPublication("));
  assert.match(publish, /if \(unsaved\(\)\) return setPublicationReview\(false\);/, "the reason lies behind no dialog");
});

test("settings that are not saved stay marked until somebody really leaves them", () => {
  const navigate = app.slice(app.indexOf("function navigate("), app.indexOf("const navigateRef"));
  assert.match(navigate, /if \(next !== view\) \{\s*setSettingsDirty\(false\);/);
  assert.equal(navigate.split("setSettingsDirty(").length, 2);
});

test("the tour shows the workspace it explains, the sign-in page the website it belongs to", () => {
  // `.cms-root.cms-app--glass` paints the workspace. A weaker rule would put an empty sheet over it.
  const tour = /\.cms-root\.cms-app--glass\.cms-guided-tour \{([^}]*)\}/.exec(read("src/styles/guided-tour.css"));
  assert.match(tour?.[1] ?? "", /background: transparent;/);
  // `publishedContent` is the index of all pages and carries no sections; the picture needs the home page itself.
  assert.match(
    read("src/lib/server/cms-appearance.ts"),
    /signInScene = cache\(async[\s\S]{0,300}publicPageSnapshot\(""\)/,
  );
  assert.match(read("src/app/(cms-login)/admin/login/page.tsx"), /scene=\{scene\}/);
});

test("a short view on a phone begins right below the bar, and without a number the button is one word", async () => {
  // Two rows that both grow share the free height, and the title begins in the middle of an empty sheet.
  const glass = read("src/styles/cms-glass.css");
  const phone = glass.slice(glass.indexOf("/* Phone: the sheet has the full width"));
  assert.match(phone, /^[^}]*\.cms-root\.cms-app--glass\.cms-app \{[^}]*grid-template-rows: auto 1fr;/);
  const { PublishControl } = await import("../src/components/admin/workspace-frame");
  const button = renderToStaticMarkup(
    createElement(PublishControl, { status: { kind: "waiting", count: 0, unsaved: 0 }, onPublish: () => {} }),
  );
  assert.match(button, /<button[^>]*aria-label="Veröffentlichen"/);
  assert.doesNotMatch(button, /<b>|0 Änderungen/);
  assert.match(
    read("src/components/admin/workspace-frame.module.css"),
    /\.topbar \.publishButton:not\(:has\(> b\)\) \{\s*justify-content: center;/,
  );
});

test("an address opens the area it was taken from, down to the section", () => {
  const back = (address: string) => {
    const { pathname, search } = new URL(address, "https://beispiel.de");
    return viewFromAddress(pathname, search, "dashboard");
  };
  // The club and the coach studio are applications of their own with their own addresses.
  for (const view of workspaceViews.filter(view => view !== "club" && view !== "coach"))
    assert.equal(back(viewAddress(view))?.view, view, view);
  assert.deepEqual(back(viewAddress("editor", { page: "home", section: "kontakt" })), {
    view: "editor",
    page: "home",
    section: "kontakt",
    tab: undefined,
  });
  assert.equal(back(viewAddress("settings", { tab: "email" }))?.tab, "email");
  assert.equal(back("/admin/social/planner")?.view, "planner", "the longest address wins");
  assert.equal(back("/admin/presentations/abc")?.view, "presentations");
  assert.equal(back("/admin?view=gibtesnicht"), undefined);
  assert.equal(back("/leistungen"), undefined);
});

test("areas that belong together share one entry of the navigation", () => {
  for (const family of Object.values(viewFamilies))
    for (const view of family) assert.equal(navigationEntry(view), family[0], view);
  assert.equal(navigationEntry("editor"), "pages");
  assert.equal(viewFamily("media"), undefined);
  assert.equal(new Set(Object.values(viewFamilies).flat()).size, Object.values(viewFamilies).flat().length);
  for (const view of ["design", "templates"]) assert((queryViews as readonly string[]).includes(view));
});

test("the live website offers the way into the editor only where somebody is signed in", () => {
  const store = new Map<string, string>();
  const browser = globalThis as Record<string, unknown>;
  const before = { window: browser.window, document: browser.document, sessionStorage: browser.sessionStorage };
  const window: { parent?: unknown } = {};
  window.parent = window;
  const document = { cookie: "" };
  Object.defineProperty(browser, "sessionStorage", {
    configurable: true,
    writable: true,
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
    },
  });
  Object.assign(browser, { window, document });
  try {
    assert.equal(editsHere(), false, "a visitor gets nothing");
    document.cookie = CMS_SESSION_HINT_COOKIE + "=1";
    assert.equal(editsHere(), true);
    window.parent = {};
    assert.equal(editsHere(), false, "not in a page that is shown inside another one");
    window.parent = window;
    putAwayForVisit();
    assert.equal(editsHere(), false, "put away for this visit");
  } finally {
    Object.assign(browser, before);
  }
  assert.equal(editAddress("leistungen", "ablauf"), viewAddress("editor", { page: "leistungen", section: "ablauf" }));
  assert.equal(editAddress("leistungen"), viewAddress("editor", { page: "leistungen" }));
  assert.equal(editAddress("post-abc", "text"), "/admin?view=blog&post=abc");
  // Pages the website builds from posts and products are in no draft: they lead to the area their content comes from.
  assert.equal(editAddress("blog-index", "blog-feed"), "/admin?view=blog");
  assert.equal(editAddress("shop/produkt/becher", "shop-dynamic-content"), "/admin?view=commerce");
  assert.equal(editAddress("en/shop/search"), "/admin?view=commerce");
  const site = websiteSchema.parse(starter);
  site.config.blog = { ...defaultBlog, enabled: true };
  site.config.modules = {
    ...site.config.modules,
    commerce: {
      enabled: true,
      currency: "EUR",
      shippingCents: 0,
      productGroups: [{ id: "keramik", slug: "keramik", name: "Keramik" }],
      products: [
        {
          id: "becher",
          slug: "becher",
          title: "Becher",
          description: "",
          priceCents: 1800,
          active: true,
          groupId: "keramik",
        },
      ],
    } as never,
  };
  const built = [...publicPages(site), resolvePage(site, SHOP_SEARCH_SLUG)!].filter(
    page => !site.pages.some(own => own.id === page.id),
  );
  assert(built.length >= 4, "the overview of the blog, a product, a category and the search");
  for (const page of built) {
    assert.equal(editsSection(page.id), false, `${page.id}: no frame around a section that does not open`);
    const view = viewFromAddress("/admin", editAddress(page.id).slice("/admin".length), "dashboard")?.view;
    assert.equal(view, page.slug.startsWith("shop/") ? "commerce" : "blog", page.slug);
  }
  for (const page of site.pages) assert.equal(editsSection(page.id), true, page.id);
  // Visitors download the check, not the button; the page itself stays the same for everybody.
  const link = read("src/components/site/edit-link.tsx");
  assert.match(link, /import\("\.\/edit-here"\)/);
  assert.doesNotMatch(link, /from "\.\/edit-here"/);
  assert.match(
    read("src/components/site/published-page.tsx"),
    /<EditLink page=\{page\.id\} tone=\{\[ground, onGround\]\} \/>/,
  );
});
