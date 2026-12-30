import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import content from "./fixtures/starter-content.json";
import { columnField, framePlaces, legalField, menuField, placeAt } from "../src/components/admin/area/frame-places";
import { linkName, linkRows, linkTarget, movedLinks, type LinkGroup } from "../src/components/admin/area/link-order";
import {
  changedSettings,
  keepTyped,
  moduleOn,
  openSettings,
  settingValue,
  switchableModules,
  type SettingFacts,
} from "../src/components/admin/area/setting-values";
import { onHistoryStep } from "../src/components/admin/area/use-step";
import { ownerSettingTabs, settingTabs } from "../src/components/admin/setting-tabs";
import { interpolateAdminMessage as t } from "../src/lib/admin-i18n/locale";
import { adminWorkspaceEnglish } from "../src/lib/admin-i18n/workspace.en";
import { findSettingFields, settingFields } from "../src/lib/admin-settings-search";
import type { DesignVariant, SiteConfig, SiteSettings } from "../src/lib/types";
import { websiteSchema } from "../src/lib/validation";

// The settings: one subject at a time, a search that knows every field, and links as one list to put in order.

const site = () => websiteSchema.parse(content).config;
const settings = (): SiteSettings =>
  ({
    siteUrl: "https://beispiel.example",
    retentionDays: 180,
    smtp: { enabled: false, host: "", port: 587, secure: false, user: "", from: "", to: "" },
  }) as unknown as SiteSettings;
const facts = (): SettingFacts => ({
  config: site(),
  settings: settings(),
  now: new Date("2026-12-24T11:00:00Z"),
  language: "de",
  scheme: "auto",
});
const link = (label: string, href = "/" + label.toLowerCase()) => ({ label, href });
const keyOf = (entry: { label: string }) => entry.label;

test("a link moves within its list, by dragging and step by step", () => {
  const groups: LinkGroup[] = [{ id: "menu", title: "", links: [link("A"), link("B"), link("C"), link("D")] }];
  const rows = linkRows(groups, keyOf);
  const order = (list: LinkGroup[]) => list[0].links.map(entry => entry.label).join("");
  assert.equal(order(movedLinks(groups, rows, "A", 2)), "BCAD");
  assert.equal(order(movedLinks(groups, rows, "D", 0)), "DABC");
  assert.equal(order(movedLinks(groups, rows, "B", 1)), "ABCD");
  assert.equal(order(groups), "ABCD", "the list before stays as it was, so a step can be undone");
});

test("columns and their links are one list: a link joins the heading above it, a heading takes its links along", () => {
  const groups: LinkGroup[] = [
    { id: "one", title: "Eins", links: [link("A"), link("B")] },
    { id: "two", title: "Zwei", links: [link("C")] },
    { id: "three", title: "Drei", links: [] },
  ];
  const shape = { headings: true };
  const rows = linkRows(groups, keyOf, shape);
  assert.deepEqual(
    rows.map(row => row.key),
    ["one", "A", "B", "two", "C", "three"],
  );
  const spoken = (list: LinkGroup[]) => list.map(group => `${group.id}:${group.links.map(keyOf).join("")}`).join(" ");
  // Below the heading of the second column.
  assert.equal(spoken(movedLinks(groups, rows, "A", 3, shape)), "one:B two:AC three:");
  // The empty column is a place, too.
  assert.equal(spoken(movedLinks(groups, rows, "C", 5, shape)), "one:AB two: three:C");
  // A heading passes a whole column at once.
  assert.equal(spoken(movedLinks(groups, rows, "one", 0, shape, 1)), "two:C one:AB three:");
  assert.equal(spoken(movedLinks(groups, rows, "one", 0, shape, -1)), "one:AB two:C three:", "there is nothing above");
  // Into a folded column a link goes to the end.
  const folded = { headings: true, closed: new Set(["one"]) };
  const short = linkRows(groups, keyOf, folded);
  assert.deepEqual(
    short.map(row => row.key),
    ["one", "two", "C", "three"],
  );
  assert.equal(spoken(movedLinks(groups, short, "C", 1, folded)), "one:ABC two: three:");
  // No link is ever lost or doubled.
  for (const row of rows.filter(entry => entry.link !== undefined))
    for (let to = 0; to < rows.length; to++) {
      const all = movedLinks(groups, rows, row.key, to, shape).flatMap(group => group.links.map(keyOf));
      assert.deepEqual(all.toSorted(), ["A", "B", "C"]);
    }
});

test("a target is written in words, and a new link takes its name from it", () => {
  const pages = [
    {
      href: "/leistungen",
      title: "Leis\u00adtungen",
      sections: [{ id: "s1", anchor: "preise", name: "Preise", content: { heading: "Was es kostet" } }],
    },
  ] as unknown as Parameters<typeof linkTarget>[1]["pages"];
  const target = (href: string) => linkTarget(href, { pages }, t)?.text;
  assert.equal(target("/leistungen/"), "Seite Leistungen");
  assert.equal(target("/leistungen#preise"), "Abschnitt Was es kostet");
  assert.equal(target("mailto:anna@beispiel.example?subject=Hallo"), "E-Mail an anna@beispiel.example");
  assert.equal(target("https://beispiel.example/karte/"), "beispiel.example/karte");
  assert.equal(target("#"), undefined);
  assert.equal(linkName("/leistungen", { pages }), "Leistungen");
  assert.equal(linkName("https://www.beispiel.example/karte", { pages }), "beispiel.example");
});

test("where a link leads is written out in full, and the row grows with it", () => {
  const styles = readFileSync("src/components/admin/area/link-list.module.css", "utf8");
  const target = [...styles.matchAll(/\.target[^{}]*\{([^}]*)\}/g)].map(([, rule]) => rule).join("\n");
  assert.match(target, /overflow-wrap: anywhere/);
  assert.doesNotMatch(target, /line-clamp|nowrap|ellipsis|overflow: hidden|(?<!-)height: \d/);
});

test("an area without content stays within the window, however wide the examples in it are", () => {
  const styles = readFileSync("src/components/admin/area/area.module.css", "utf8");
  // A column without a smallest width of nothing grows with a row that scrolls sideways, and the words with it.
  assert.match(styles.match(/\n\.empty \{([^}]*)\}/)?.[1] ?? "", /grid-template-columns: minmax\(0, 1fr\)/);
  // „Auch per E-Mail benachrichtigen lassen“ is wider than the smallest phones.
  assert.match(styles, /\.emptyActions > \* \{[^}]*max-width: 100%;[^}]*white-space: normal;/);
});

test("links in the first sentence of an area are large enough for a finger", () => {
  const styles = readFileSync("src/components/admin/area/area.module.css", "utf8");
  const [, room] =
    styles.match(/@media \(pointer: coarse\) \{\s*\.area \.state :is\(button, a\) \{[^}]*padding-block: (\d+)px;/) ??
    [];
  const line = Number(styles.match(/\n\.state \{[^}]*line-height: (\d+)px;/)?.[1]);
  assert.ok(line + 2 * Number(room) >= 44, `${line} px and twice ${room} px`);
});

test("every field of the menu and the page end is known by what it says on the website", () => {
  const config = site();
  const menu = framePlaces(config, "menu", "de");
  assert.deepEqual(
    config.navigation.map((entry, index) => [menuField(index), [entry.label]]),
    menu.slice(0, config.navigation.length).map(place => [place.field, place.texts]),
  );
  const fields = new Set(framePlaces(config, "footer", "de").map(place => place.field));
  for (const field of [
    "footer-brand",
    "footer-text",
    "footer-cta",
    "footer-address",
    "footer-hours",
    "footer-copyright",
  ])
    assert(fields.has(field), field);
  if (config.footer?.columns?.length) assert(fields.has(columnField(0)));
  if (config.footer?.legalLinks?.length) assert(fields.has(legalField(0)));
  // A click between two places means the smaller one, with a little room around it.
  const box = (left: number, top: number, width: number, height: number) => ({ left, top, width, height });
  const places = [
    { field: "footer-columns", box: box(0, 0, 300, 200) },
    { field: "column-0-1", box: box(20, 40, 80, 16) },
  ];
  assert.equal(placeAt(places, 40, 48)?.field, "column-0-1");
  assert.equal(placeAt(places, 40, 59)?.field, "column-0-1");
  assert.equal(placeAt(places, 200, 150)?.field, "footer-columns");
  assert.equal(placeAt(places, 400, 150), undefined);
});

test("the settings say what is set, what is still open and what is not saved yet", () => {
  const { config } = facts();
  assert.equal(settingValue("email", facts(), t), "nicht eingerichtet");
  assert.equal(settingValue("data", facts(), t), "180 Tage");
  assert.equal(settingValue("security", { ...facts(), twoSteps: true }, t), "in zwei Schritten");
  const switched = structuredClone(config);
  switched.modules = {
    ...switched.modules,
    reservations: { ...switched.modules?.reservations, enabled: true },
  } as never;
  assert(moduleOn(switched, "reservations"));
  assert.equal(new Set(switchableModules).size, switchableModules.length);

  const open = openSettings({ ...config, name: " " }, { ...settings(), siteUrl: "" }, true).map(entry => entry.field);
  assert(open.includes("name") && open.includes("site-url") && open.includes("smtp"));
  // An editor cannot set the address or the mail account and is not reminded of them.
  const seen = openSettings(config, { ...settings(), siteUrl: "" }, false).map(entry => entry.field);
  assert(!seen.includes("site-url") && !seen.includes("smtp"));

  assert.deepEqual(changedSettings(config, structuredClone(config), settings(), settings()), []);
  assert.deepEqual(changedSettings({ ...config, phone: "040 1" }, config, settings(), settings()), ["contact"]);
  assert.deepEqual(changedSettings(config, config, { ...settings(), retentionDays: 30 }, settings()), ["data"]);
});

test("the search knows every field by its name, by other words for it and in English", () => {
  const areas = new Set(settingTabs.map(tab => tab.id as string));
  for (const tab of ownerSettingTabs) assert(areas.has(tab), tab);
  assert.equal(new Set(settingFields.map(field => `${field.tab}/${field.id}`)).size, settingFields.length);
  for (const field of settingFields) assert(areas.has(field.tab), `${field.label}: ${field.tab}`);
  const tabs = [...areas];
  const english: Record<string, string> = Object.assign({}, ...[...adminWorkspaceEnglish].reverse());
  const first = (query: string, translate?: (text: string) => string) =>
    findSettingFields(query, tabs, translate)[0]?.id;
  assert.equal(first("Telefonnummer"), "phone");
  assert.equal(first("Dark Mode"), "scheme");
  assert.equal(first("Linkspalten"), "footer-columns");
  assert.equal(first("smtp server"), "smtp-host");
  assert.equal(
    first("opening", text => english[text] ?? text),
    "hours",
  );
  assert.deepEqual(findSettingFields("gibtesnicht", tabs), []);
  // Somebody only finds what they may set.
  assert.deepEqual(
    findSettingFields(
      "smtp",
      settingTabs.map(tab => tab.id as string).filter(id => id !== "email"),
    ),
    [],
  );
  // Each field really stands on its page under this address: the search leads to it and marks it.
  const code = [
    ...readdirSync("src/components/admin/area").map(name => "src/components/admin/area/" + name),
    "src/components/admin/site-settings.tsx",
    "src/components/admin/consent-settings.tsx",
    "src/components/admin/brand-icon-settings.tsx",
    "src/components/admin/team-panel.tsx",
    "src/components/workspace-app/workspace-app-settings.tsx",
  ]
    .filter(name => name.endsWith(".tsx") || name.endsWith(".ts"))
    .map(name => readFileSync(name, "utf8"))
    .join("\n");
  for (const field of settingFields) assert(code.includes(`"${field.id}"`), `${field.label} (${field.id}) has a place`);
});

test("every text of these areas has an English version", () => {
  const english: Record<string, string> = Object.assign({}, ...[...adminWorkspaceEnglish].reverse());
  const files = [
    ...["area", "people", "safety", "papers", "connections", "newsletter"].flatMap(area =>
      readdirSync("src/components/admin/" + area)
        .filter(name => /\.tsx?$/.test(name))
        .map(name => `src/components/admin/${area}/${name}`),
    ),
    "src/components/admin/inquiry-inbox.tsx",
    "src/components/admin/media-manager.tsx",
    "src/components/admin/blog-manager.tsx",
    "src/components/admin/proposal-panel.tsx",
    "src/components/admin/site-settings.tsx",
    "src/components/admin/consent-settings.tsx",
    "src/components/admin/share-fields.tsx",
    "src/components/admin/brand-icon-settings.tsx",
    "src/components/admin/agent-consent.tsx",
  ];
  const missing = new Set<string>();
  for (const file of files)
    for (const [, text] of readFileSync(file, "utf8").matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)) {
      const german = JSON.parse(`"${text}"`) as string;
      if (!Object.hasOwn(english, german)) missing.add(`${file}: ${german}`);
    }
  for (const field of settingFields) if (!Object.hasOwn(english, field.label)) missing.add(`search: ${field.label}`);
  assert.deepEqual([...missing], []);
});

test("what is typed while the settings are on their way stays, everything else takes the stored value", () => {
  const before = settings();
  const sent = {
    ...before,
    siteUrl: "https://neu.example",
    smtp: { ...before.smtp, host: "mail.example", password: "x" },
  };
  const stored = { ...sent, revision: 4, smtp: { ...sent.smtp, password: "", passwordSet: true } };
  assert.equal(keepTyped(sent, sent, stored), stored, "nothing typed since: the answer itself, so nothing is open");
  const typed = { ...sent, retentionDays: 90, smtp: { ...sent.smtp, from: "anna@beispiel.example" } };
  const next = keepTyped(typed, sent, stored);
  assert.deepEqual(next, { ...stored, retentionDays: 90, smtp: { ...stored.smtp, from: "anna@beispiel.example" } });
  assert.equal(JSON.stringify({ ...next, retentionDays: 180, smtp: stored.smtp }), JSON.stringify(stored));
  // Emptied, or set back to what stood there before saving: typed as well.
  assert.equal(keepTyped({ ...sent, siteUrl: "" }, sent, stored).siteUrl, "");
  assert.equal(keepTyped({ ...sent, siteUrl: before.siteUrl }, sent, stored).siteUrl, before.siteUrl);

  const source = readFileSync("src/components/admin/site-settings.tsx", "utf8");
  // The answer never replaces the fields as a whole; only „Verwerfen“ does.
  assert.equal(source.match(/setLocal\(settings\)/g)?.length, 1);
  assert.doesNotMatch(source, /setLocal\(next\);\s*return true/);
  assert.match(source, /setLocal\(now => keepTyped\(now, before, next\)\)/);
});

test("the row „Design“ names the typeface the headings of the website really have", () => {
  const face = (designVariant: DesignVariant, headingFont?: SiteConfig["theme"]["headingFont"]) => {
    const config = site();
    const theme = { ...config.theme, font: "manrope" as const, headingFont };
    return settingValue("design", { ...facts(), config: { ...config, designVariant, theme } }, t);
  };
  assert.equal(face(1), "Manrope");
  // Some designs bring a typeface of their own; a chosen one goes before it.
  assert.equal(face(2), "Bodoni Moda");
  assert.equal(face(3), "Barlow Condensed");
  assert.equal(face(7), "Strichpunkt Sans");
  assert.equal(face(7, "playfair-display"), "Playfair Display");
});

test("the same settings in another order of fields are no change", () => {
  // The database (`jsonb`) returns the fields of an object in an order of its own.
  const turned = <T>(value: T): T =>
    (Array.isArray(value)
      ? value.map(turned)
      : value && typeof value === "object"
        ? Object.fromEntries(
            Object.entries(value)
              .toReversed()
              .map(([key, entry]) => [key, turned(entry)]),
          )
        : value) as T;
  const config = site();
  assert.notEqual(JSON.stringify(turned(config)), JSON.stringify(config));
  assert.deepEqual(changedSettings(turned(config), config, turned(settings()), settings()), []);
  assert.deepEqual(changedSettings({ ...turned(config), phone: "0" }, config, settings(), settings()), ["contact"]);
  // The marks „nicht gesichert“ use the same comparison.
  for (const file of ["site-settings.tsx", "blog-manager.tsx", "area/post-state.ts", "area/setting-values.ts"])
    assert.doesNotMatch(
      readFileSync("src/components/admin/" + file, "utf8"),
      /JSON\.stringify\([^()]*\) [!=]== JSON\.stringify/,
      file,
    );
});

test("a password field never sends its form through the address", () => {
  const source = readFileSync("src/components/admin/site-settings.tsx", "utf8");
  const forms = source.match(/<form\b(?:=>|[^>])*>/gu) ?? [];
  assert.equal(forms.length, 1);
  for (const form of forms) assert.match(form, /\bmethod="post"/);
});

test("a step back that closes a dialog leaves the message, the picture or the topic below it open", context => {
  // Safari and Firefox tell the page about every step back; Android closes the topmost layer by itself.
  const { window: windowBefore, document: documentBefore } = globalThis;
  context.after(() => Object.assign(globalThis, { window: windowBefore, document: documentBefore }));
  let above = "";
  const target = new EventTarget();
  Object.assign(globalThis, {
    window: target,
    document: { querySelector: (selector: string) => (above && selector.includes(above) ? {} : null) },
  });
  const steps: boolean[] = [];
  const stop = onHistoryStep(covered => steps.push(covered));
  // The frame closes the layer during the same event.
  target.addEventListener("popstate", () => (above = ""));
  for (const layer of ["dialog:modal", "[data-sheet][aria-modal]", ""]) {
    above = layer;
    target.dispatchEvent(new Event("popstate"));
  }
  assert.deepEqual(steps, [true, true, false]);
  stop();
  target.dispatchEvent(new Event("popstate"));
  assert.equal(steps.length, 3);

  // Nobody listens beside this rule.
  for (const file of ["inquiry-inbox.tsx", "media-manager.tsx", "area/use-step.ts"]) {
    const source = readFileSync("src/components/admin/" + file, "utf8");
    assert.match(source, /onHistoryStep\(covered => \{/, file);
    assert.equal(source.split('addEventListener("popstate"').length - 1, file.endsWith("use-step.ts") ? 2 : 0, file);
  }
});
