import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test, { before } from "node:test";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import seed from "./fixtures/starter-content.json";
import {
  startExternalTrackers,
  stopExternalTrackers,
  trackExternalPageView,
} from "../src/lib/analytics/external-trackers";
import { newsletterConsent } from "../src/lib/newsletter/consent";
import { subscribeInput, type Mail, type State } from "../src/lib/newsletter/model";
import { createNewsletter } from "../src/lib/newsletter/service";
import { openingState, weeklySpans } from "../src/lib/opening-status";
import { withResponsiveImages } from "../src/lib/responsive-image";
import { createSection } from "../src/lib/section-library";
import { footerConfig, siteInitial } from "../src/lib/site-config";
import type {
  BlogPost,
  ContentItem,
  DesignVariant,
  PageContent,
  Section,
  SiteConfig,
  SiteLanguage,
  WebsiteContent,
} from "../src/lib/types";

// Components import their stylesheets; Node only needs the class names of the modules.
createRequire(import.meta.url).extensions[".css"] = module => {
  module.exports = new Proxy({}, { get: (_, name) => (name === "__esModule" ? false : String(name)) });
};
let BlogFeed: typeof import("../src/components/site/blog-feed").BlogFeed;
let ExternalMedia: typeof import("../src/components/site/consent").ExternalMedia;
let ContactForm: typeof import("../src/components/site/contact-form").ContactForm;
let NewsletterSignup: typeof import("../src/components/site/newsletter-signup").NewsletterSignup;
let Copyright: typeof import("../src/components/site/site-language").Copyright;
let isContactPage: typeof import("../src/components/site/site-language").isContactPage;
let SiteLanguageProvider: typeof import("../src/components/site/site-language").SiteLanguageProvider;
let SiteView: typeof import("../src/components/site/site-view").SiteView;
let EditorialSite: typeof import("../src/components/site/variants/editorial").EditorialSite;
let ImmersiveSite: typeof import("../src/components/site/variants/immersive").ImmersiveSite;
let NoirSite: typeof import("../src/components/site/variants/noir").NoirSite;
let NavySite: typeof import("../src/components/site/variants/navy").NavySite;
before(async () => {
  ({ BlogFeed } = await import("../src/components/site/blog-feed"));
  ({ ExternalMedia } = await import("../src/components/site/consent"));
  ({ ContactForm } = await import("../src/components/site/contact-form"));
  ({ NewsletterSignup } = await import("../src/components/site/newsletter-signup"));
  ({ Copyright, isContactPage, SiteLanguageProvider } = await import("../src/components/site/site-language"));
  ({ EditorialSite } = await import("../src/components/site/variants/editorial"));
  ({ ImmersiveSite } = await import("../src/components/site/variants/immersive"));
  ({ NoirSite } = await import("../src/components/site/variants/noir"));
  ({ NavySite } = await import("../src/components/site/variants/navy"));
  ({ SiteView } = await import("../src/components/site/site-view"));
});

const read = (file: string) => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const config = (changes: Partial<SiteConfig> = {}): SiteConfig => ({
  ...structuredClone((seed as unknown as WebsiteContent).config),
  name: "Beispiel Atelier",
  ...changes,
});
const page = (slug: string, sections: Section[]): PageContent => ({
  id: "test-page",
  slug,
  title: "Test",
  locale: "de",
  seo: { title: "Test", description: "Test" },
  sections,
});
const inLanguage = (language: SiteLanguage, node: ReactNode, year?: number) =>
  renderToStaticMarkup(createElement(SiteLanguageProvider, { language, year, children: node }));

test("Google Analytics receives its commands as arguments objects, Matomo one view per page", () => {
  const scripts: { src: string }[] = [];
  const fakeDocument = {
    title: "Start",
    createElement: () => ({ dataset: {}, src: "" }),
    head: { appendChild: (script: { src: string }) => scripts.push(script) },
    querySelectorAll: () => [],
  };
  type Tracking = { dataLayer?: unknown[]; _paq?: unknown[][]; location: { href: string } };
  const fakeWindow: Tracking = { location: { href: "https://example.test/" } };
  const scope = globalThis as unknown as { window?: unknown; document?: unknown };
  const before = { window: scope.window, document: scope.document };
  scope.window = fakeWindow;
  scope.document = fakeDocument;
  try {
    const analytics = { googleId: "G-TEST123", matomoUrl: "https://stats.example.test/", matomoSiteId: "4" };
    startExternalTrackers(analytics);
    assert.equal(scripts.length, 2);
    // gtag.js looks for "[object Arguments]"; plain arrays never reach its commands.
    assert.deepEqual(
      fakeWindow.dataLayer!.map(entry => Object.prototype.toString.call(entry)),
      ["[object Arguments]", "[object Arguments]", "[object Arguments]"],
    );
    assert.equal((fakeWindow.dataLayer![2] as IArguments)[0], "config");

    const views = () => fakeWindow._paq!.filter(entry => entry[0] === "trackPageView").length;
    trackExternalPageView(analytics);
    assert.equal(views(), 1, "the first page counts once");
    fakeWindow.location.href = "https://example.test/#kontakt";
    trackExternalPageView(analytics);
    assert.equal(views(), 1, "an anchor is no page view");

    // The next page mounts its own component; the document keeps the scripts.
    fakeWindow.location.href = "https://example.test/leistungen";
    fakeDocument.title = "Leistungen";
    startExternalTrackers(analytics);
    trackExternalPageView(analytics);
    trackExternalPageView(analytics);
    assert.equal(scripts.length, 2);
    assert.equal(views(), 2);
    assert.deepEqual(fakeWindow._paq!.slice(-4), [
      ["setReferrerUrl", "https://example.test/"],
      ["setCustomUrl", "https://example.test/leistungen"],
      ["setDocumentTitle", "Leistungen"],
      ["trackPageView"],
    ]);
    stopExternalTrackers(analytics);
    fakeWindow.location.href = "https://example.test/team";
    trackExternalPageView(analytics);
    assert.equal(views(), 2, "nothing is reported after the consent is withdrawn");
  } finally {
    scope.window = before.window;
    scope.document = before.document;
  }
});

test("hidden sections stay out of the published page and visible in the CMS preview", () => {
  const source = read("src/components/site/published-page.tsx");
  assert.match(source, /sections: stored\.sections\.filter\(section => section\.visible\)/);
  assert.equal(source.match(/\bstored\b/g)?.length, 4, "only the filtered page is used after that");
  const hidden: Section = {
    ...createSection("richtext"),
    id: "hidden",
    visible: false,
    content: { heading: "Geheimer Entwurf", text: "" },
  };
  const html = renderToStaticMarkup(
    createElement(SiteView, { site: config(), page: page("", [hidden]), editable: true }),
  );
  assert.match(html, /Geheimer Entwurf/);
});

test("a step of design 3 shows its arrow only when it leads somewhere", () => {
  const steps = createSection("steps");
  const items = [
    { id: "ohne", title: "Kennenlernen", text: "Ein Gespräch." },
    { id: "mit", title: "Umsetzen", text: "Gemeinsam.", href: "/leistungen", label: "Leistungen" },
  ];
  const html = renderToStaticMarkup(
    createElement(ImmersiveSite, {
      site: config(),
      page: page("", [{ ...steps, content: { ...steps.content, items } }]),
      fallback: () => null,
    }),
  );
  const [without, withLink] = html.match(/<li data-item-id="(?:ohne|mit)"[\s\S]*?<\/li>/g)!;
  assert.doesNotMatch(without, /<svg|<a /);
  assert.match(withLink, /<a [^>]*href="\/leistungen"/);
  assert.match(withLink, /iv-process-arrow/);
  // The arrow lies above the corner of the link, so a click on it has to reach the link.
  const styles = read("src/styles/variant-immersive.css");
  assert.match(styles, /\.iv-process-arrow \{[^}]*pointer-events: none;/);
  assert.match(styles, /\.iv-process-panel \.iv-underline-link::after \{[^}]*width: 44px;\s*height: 44px;/);
});

test("the sheet of the panorama reaches over the photo only where the page is shown smaller", () => {
  const sheet = read("src/styles/site.css").match(/\n\.ws-panorama-intro \{[^}]*\}/)![0];
  assert.equal(sheet.match(/var\(--preview-pixel, 0px\)/g)?.length, 4, "online the page has no such value");
  assert.match(read("src/components/admin/site-miniature.module.css"), /--preview-pixel: calc\(1px \/ var\(--mini/);
  assert.match(read("src/components/admin/editor/canvas.tsx"), /"--preview-pixel": `\$\{1 \/ scale\}px`/);
  for (const file of ["src/components/site/site-view.tsx", "src/app/layout.tsx"])
    assert.doesNotMatch(read(file), /preview-pixel/);
});

test("forms, media and controls speak the language of the page", () => {
  const form = createElement(ContactForm, {});
  assert.match(inLanguage("en", form), /Send message/);
  assert.match(inLanguage("de", form), /Nachricht senden/);

  const map = createElement(ExternalMedia, { kind: "map", address: "Musterweg 1", title: "Anfahrt" });
  const english = inLanguage("en", map);
  assert.match(english, /Load Google Maps once/);
  assert.match(english, /href="\/en\/privacy"/);
  assert.doesNotMatch(english, /laden|Datenschutz/);
  assert.match(inLanguage("de", map), /Google Maps einmalig laden/);

  const signup = inLanguage("en", createElement(NewsletterSignup, { label: "" }));
  assert.match(signup, /Email address/);
  assert.match(signup, /\/en\/privacy#newsletter/);
  assert(signup.includes(newsletterConsent("en").copy.replaceAll("'", "&#x27;")));
  assert.notEqual(newsletterConsent("en").version, newsletterConsent("de").version);
});

test("no design keeps German labels or a German start page on English pages", () => {
  const site = config({ phone: "+49 30 000000" });
  site.locales = undefined;
  site.footer = {
    ...footerConfig(site),
    brandText: "Beispiel Atelier",
    showBackToTop: true,
    columns: [],
    legalLinks: [],
  };
  site.navigation = [{ label: "Contact", href: "/en/contact" }];
  const props = { site, page: page("en", []), fallback: () => null };
  const shells = {
    standard: createElement(SiteView, { site, page: props.page, home: "/en" }),
    editorial: createElement(EditorialSite, props),
    immersive: createElement(ImmersiveSite, props),
    noir: createElement(NoirSite, props),
    navy: createElement(NavySite, props),
  };
  for (const [name, shell] of Object.entries(shells)) {
    const html = renderToStaticMarkup(
      createElement(SiteLanguageProvider, { language: "en", home: "/en", children: shell }),
    );
    assert.match(html, /aria-label="Main navigation"/, name);
    assert.match(html, /aria-label="Back to top"/, name);
    assert.match(html, /href="\/en"/, name);
    assert.doesNotMatch(
      html,
      /href="\/"|Menü|Zum Seitenanfang|navigation öffnen|Hauptnavigation|Schließen|Startseite/,
      name,
    );
  }
  for (const file of ["editorial", "immersive", "noir", "navy", "panorama", "cinematic-inner", "cinematic-scenes"]) {
    const source = read(`src/components/site/variants/${file}.tsx`);
    assert.doesNotMatch(source, /aria-label="/, file);
    assert.doesNotMatch(source, /href="\/"/, file);
    assert.doesNotMatch(source, /\|\| "(Mehr erfahren|Vita und Qualifikationen)"/, file);
  }
  assert(isContactPage("/kontakt") && isContactPage("/en/contact") && isContactPage("/en/contact?thema=x"));
  assert(!isContactPage("/en/contact-lenses"));
});

test("the copyright year of a prerendered page is the rendered one until the browser takes over", () => {
  const site = config();
  site.footer = { ...footerConfig(site), copyright: "© {year} {name}" };
  assert.equal(inLanguage("de", createElement(Copyright, { site }), 2020), "© 2020 Beispiel Atelier");
  assert.match(read("src/components/site/published-page.tsx"), /year=\{new Date\(\)\.getFullYear\(\)\}/);
  for (const file of [
    ...["editorial", "immersive", "noir", "navy"].map(name => `src/components/site/variants/${name}.tsx`),
    "src/components/site/site-view.tsx",
    "src/components/creator/marketing/creator-marketing-layout.tsx",
    "src/components/creator/profile/creator-profile-layout.tsx",
  ])
    assert.match(read(file), /<Copyright site=\{site\} \/>/, file);
});

test("opening hours past midnight and a single weekly day give the right status", () => {
  const rows = [
    { day: "Mo – Do", hours: "17–23 Uhr" },
    { day: "Fr – Sa", hours: "17:00–01:00 Uhr" },
  ];
  // 2026-11-06 is a Friday; Berlin is UTC+1.
  assert.equal(openingState(rows, new Date("2026-11-06T19:30:00Z"))?.detail, "bis 01:00 Uhr");
  const night = openingState(rows, new Date("2026-11-07T23:30:00Z"));
  assert.deepEqual([night?.open, night?.detail], [true, "bis 01:00 Uhr"]);
  assert.equal(openingState(rows, new Date("2026-11-08T00:00:00Z"))?.detail, "öffnet morgen um 17:00 Uhr");

  const market = [{ day: "Samstag", hours: "9–13 Uhr" }];
  assert.equal(openingState(market, new Date("2026-11-07T15:00:00Z"))?.detail, "öffnet Samstag um 09:00 Uhr");
  // Twelve-hour times are no opening through the night.
  for (const hours of ["9–5", "9 am – 5 pm", "10–2 pm"])
    assert.deepEqual(weeklySpans([{ day: "Monday", hours }]).flat(), [], hours);
});

test("type on the accent, buttons and veils take the colours of the design in use", async () => {
  const { contrastRatio, defaultPalettes } = await import("../src/lib/theme");
  const root = (designVariant: 1 | 2 | 3 | 4 | 5, primary = "#0a2e23") => {
    const site = config({ designVariant });
    Object.assign(site.theme, { primary, accent: "#00794f", background: "#ffffff" });
    const html = renderToStaticMarkup(createElement(SiteView, { site, page: page("", []) }));
    return (name: string) => new RegExp(`${name}:([^;"]+)`).exec(html)?.[1] ?? "";
  };
  // Two greens of similar depth: white type on the accent, a white button on dark sections.
  assert.equal(root(1)("--ws-on-accent"), "#ffffff");
  assert.equal(root(1)("--ws-button-dark"), "#ffffff");
  // Designs 2–5 bring their own colours. Those of the first design change neither their buttons nor their type.
  for (const variant of [2, 3, 4, 5] as const) {
    assert.equal(root(variant)("--ws-button-dark"), "", `design ${variant}`);
    assert(contrastRatio(root(variant)("--ws-on-accent"), defaultPalettes[variant].accent) >= 4.5, `design ${variant}`);
  }
  // The veil over a photo is the brand colour at night, also when the brand is as light as yellow.
  assert.equal(root(1)("--ws-night"), "#0a2e23");
  assert(contrastRatio("#ffffff", root(1, "#ffd400")("--ws-night")) >= 12);
});

test("the header offers a phone link only with a number, creator pages have the skip link", () => {
  const html = (site: SiteConfig) => renderToStaticMarkup(createElement(SiteView, { site, page: page("", []) }));
  assert.match(html(config({ phone: "+49 30 000000" })), /ws-mobile-phone/);
  assert.doesNotMatch(html(config({ phone: "" })), /href="tel:"/);
  const creator = config();
  creator.modules = { ...creator.modules, creator: { enabled: true } } as SiteConfig["modules"];
  assert.match(html(creator), /class="ws-skip-link" href="#hauptinhalt"/);
});

test("anchor links leave modified clicks alone and keep the address", () => {
  const source = read("src/components/site/site-view.tsx");
  assert.match(source, /event\.defaultPrevented \|\| event\.button \|\| event\.metaKey \|\| event\.ctrlKey/);
  assert.match(source, /window\.history\.pushState\(null, "", link\.hash\)/);
  assert.match(source, /target\.tabIndex = -1;/);
  assert.match(read("src/components/site/variants/editorial.tsx"), /closest\("a"\)\) setMenuOpen\(false\)/);
});

test("post pictures offer phone widths, posts without a picture get no empty link", () => {
  const site = config();
  site.blog = { ...site.blog!, enabled: true };
  const image = { src: "/media/post.jpg", alt: "Werkstatt", position: "50% 50%" } as ContentItem["image"];
  const items: ContentItem[] = [
    { id: "a", title: "Mit Bild", text: "", href: "/blog/a", image },
    { id: "b", title: "Ohne Bild", text: "", href: "/blog/b" },
  ];
  for (const [type, link] of [
    ["blog-cards", "ws-blog-image-link"],
    ["blog-editorial", "ws-blog-image-link"],
    ["blog-list", "ws-blog-list-thumb"],
  ] as const) {
    const base = createSection(type);
    const html = (list: ContentItem[]) =>
      renderToStaticMarkup(
        createElement(BlogFeed, {
          site,
          section: withResponsiveImages({ ...base, id: "blog-feed", content: { ...base.content, items: list } }),
        }),
      );
    assert.match(html(items), /srcSet="[^"]*w=640/i, type);
    assert.match(html(items), /sizes="/, type);
    assert.equal(html(items).split(`"${link}"`).length - 1, 1, type);
    assert(!html([items[1]]).includes(link), type);
  }
});

test("shop pictures get phone widths in the public page", () => {
  assert.match(read("src/components/site/published-page.tsx"), /products: withResponsiveImages\(commerce\.products\)/);
  assert.match(
    read("src/components/creator/commerce-storefront.tsx"),
    /<EditableImage image=\{product\.image\} sizes=/,
  );
});

test("the Noir ornament is the initial of the website", () => {
  assert.equal(siteInitial("beispiel Atelier"), "B");
  assert.equal(siteInitial("  „Öl & Holz“"), "Ö");
  assert.equal(siteInitial("4 Wände"), "4");
  assert.equal(siteInitial("—"), "&");
  for (const file of ["noir", "noir-sculpture"])
    assert.doesNotMatch(read(`src/components/site/variants/${file}.tsx`), /§|&amp;/, file);
});

test("the stored newsletter consent is the wording of the page the person signed up on", async () => {
  for (const [source, language] of [
    ["/en/news", "en"],
    ["/entdecken", "de"],
  ] as const) {
    let state: State | null = null;
    const mail: Mail[] = [];
    const newsletter = createNewsletter({
      read: async () => structuredClone(state),
      mutate: async change => (state = change(structuredClone(state))),
      ready: async () => true,
      brand: async () => ({
        name: "Beispielwerk",
        legalName: "Beispiel GmbH",
        origin: "https://example.test",
        address: "Musterweg 1, Musterstadt",
        email: "info@example.test",
      }),
      now: () => new Date("2026-11-02T10:00:00Z"),
      mail: async message => mail.push(message),
    });
    await newsletter.command({ action: "settings", settings: { revision: 0, enabled: true, provider: "Beispiel" } });
    await newsletter.subscribe(subscribeInput.parse({ email: "a@example.test", consent: true, source }));
    await newsletter.confirm(mail[0].text.match(/token=([a-f0-9]{64})/)![1]);
    const consent = (state as State | null)!.subscribers[0].consent!;
    assert.deepEqual({ copy: consent.copy, version: consent.version }, newsletterConsent(language));
  }
});

test("the error and not-found pages follow the language of the address", async () => {
  const { PathnameContext } = await import("next/dist/shared/lib/hooks-client-context.shared-runtime");
  const { NotFoundPage } = await import("../src/components/site/system-page");
  const { default: ErrorPage } = await import("../src/app/error");
  const at = (path: string, node: ReactNode) =>
    renderToStaticMarkup(createElement(PathnameContext.Provider, { value: path }, node));
  const missing = createElement(NotFoundPage),
    failed = createElement(ErrorPage, { retry: () => {} });
  assert.match(at("/en/unknown", missing), /lang="en"[\s\S]*This page doesn’t exist\. These do\.[\s\S]*href="\/"/);
  assert.match(at("/unbekannt", missing), /Diese Seite gibt es nicht, diese schon\./);
  assert.match(at("/energie", missing), /Diese Seite gibt es nicht, diese schon\./);
  assert.match(at("/en", failed), /This page isn’t loading right now\.[\s\S]*Load again/);
  assert.match(at("/", failed), /Diese Seite lädt gerade nicht\./);
  // `reset` draws the failed page once more without fetching it again.
  assert.match(read("src/app/error.tsx"), /<FailedPage[^>]*onRetry=\{retry\}/);
});

test("a link in the website menu closes it before the page answers the click", async () => {
  const { closeOnLink } = await import("../src/components/site/site-menu");
  /** Stands for the dialog and for what was clicked in it. */
  class Menu extends EventTarget {
    open = true;
    link = true;
    closest(selector: string) {
      assert.equal(selector, "a[href]");
      return this.link ? {} : null;
    }
    close() {
      this.open = false;
    }
  }
  const click = (menu: Menu, more: Partial<MouseEvent> = {}) =>
    menu.dispatchEvent(Object.assign(new Event("click"), { button: 0 }, more));
  const menu = new Menu();
  const order: string[] = [];
  // The page itself listens further out and moves the focus to the place the link leads to.
  const remove = closeOnLink(menu as unknown as HTMLDialogElement, () => order.push(`menu ${menu.open}`));
  menu.addEventListener("click", () => order.push(`page ${menu.open}`));
  click(menu, { ctrlKey: true });
  menu.link = false;
  click(menu);
  assert.equal(menu.open, true, "a new tab and a click beside the links leave the menu open");
  menu.link = true;
  order.length = 0;
  click(menu);
  assert.deepEqual(order, ["menu false", "page false"]);
  menu.open = true;
  remove();
  click(menu);
  assert.equal(menu.open, true, "a closed menu no longer listens");
  for (const design of ["showcase", "directory", "issue"])
    assert.match(read(`src/components/site/variants/${design}/header.tsx`), /useSiteMenu\(\{ open, setOpen,/, design);
  assert.doesNotMatch(read("src/components/site/site-menu.ts"), /\.focus\(\)/, "the page keeps its place");
});

test("the not-found page belongs to its website in every design and stays small enough for the data of every page", async () => {
  const { PathnameContext } = await import("next/dist/shared/lib/hooks-client-context.shared-runtime");
  const { NotFoundPage } = await import("../src/components/site/system-page");
  const { systemSite } = await import("../src/lib/system-look");
  const { contrastRatio } = await import("../src/lib/theme");
  const { DESIGN_VARIANTS } = await import("../src/lib/types");
  const content = structuredClone(seed) as unknown as WebsiteContent;
  for (const designVariant of DESIGN_VARIANTS) {
    content.config.designVariant = designVariant;
    const site = systemSite(content, content);
    assert(JSON.stringify(site).length < 1600, `design ${designVariant}: ${JSON.stringify(site).length} characters`);
    assert(contrastRatio(site.look.text, site.look.ground) >= 4.5, `design ${designVariant}: text`);
    assert(contrastRatio(site.look.mark, site.look.ground) >= 3, `design ${designVariant}: lines`);
    const html = renderToStaticMarkup(
      createElement(PathnameContext.Provider, { value: "/unbekannt" }, createElement(NotFoundPage, { site })),
    );
    assert.equal(html.match(/<h1/g)?.length, 1);
    assert(html.includes(content.config.name), "the name of the website leads home");
    assert.match(html, /<a href="\/">Startseite<\/a>/);
    for (const link of site.links.de) assert(html.includes(`href="${link.href}"`), link.href);
    assert.equal(/@font-face/.test(html), designVariant > 5, "designs 6–8 bring their own typefaces");
    assert.doesNotMatch(html, /404/);
    // English addresses lead to the English home page only where there is one.
    const english = (links: typeof site.links) =>
      renderToStaticMarkup(
        createElement(
          PathnameContext.Provider,
          { value: "/en/unknown" },
          createElement(NotFoundPage, { site: { ...site, links } }),
        ),
      );
    assert.match(english({ de: [], en: [{ label: "Contact", href: "/en/contact" }] }), /<a href="\/en">Home page<\/a>/);
    assert.match(english({ de: site.links.de }), /<a href="\/">Home page<\/a>/);
  }
});

test("the not-found page is set in the typefaces of its website", async () => {
  const { systemLook } = await import("../src/lib/system-look");
  const { config } = structuredClone(seed) as unknown as WebsiteContent;
  const faces = (theme: Partial<typeof config.theme>, designVariant: DesignVariant = 1) => {
    const { body, display } = systemLook({
      ...config,
      designVariant,
      theme: { ...config.theme, bodyFont: undefined, headingFont: undefined, ...theme },
    });
    return [body, display];
  };
  // DM Sans may stay away on a first visit (font-display: optional), so a website set in Manrope never asks for it.
  assert.deepEqual(faces({ font: "manrope" }), ["'Manrope Variable', 'Manrope', sans-serif", undefined]);
  assert.deepEqual(faces({ font: "dm-sans" }), [undefined, "var(--font-body)"]);
  assert.deepEqual(faces({ font: "dm-sans", bodyFont: "inter" }), [
    '"CMS Inter", sans-serif',
    '"CMS Inter", sans-serif',
  ]);
  assert.deepEqual(faces({ font: "manrope", headingFont: "fraunces" })[1], '"CMS Fraunces", serif');
  const [body, display] = faces({ font: "manrope" }, 7);
  assert(body && display && !/Manrope/.test(body + display), "design 7 brings its own faces");
  assert.equal(faces({ font: "manrope", headingFont: "oswald" }, 7)[1], '"CMS Oswald", sans-serif');
});

test("the not-found page of a magazine shows the cover of its newest published story", async () => {
  const { systemSite } = await import("../src/lib/system-look");
  const { createSection } = await import("../src/lib/section-library");
  const content = structuredClone(seed) as unknown as WebsiteContent;
  const story = (id: string, date: string, status: "draft" | "published"): BlogPost => ({
    id,
    slug: id,
    title: id,
    excerpt: "",
    author: "",
    date,
    updatedAt: "",
    status,
    cover: { src: `/${id}.webp`, alt: "", position: "50% 50%" },
    sections: [],
    seo: { title: "", description: "" },
  });
  content.pages.find(page => page.slug === "")!.sections = [createSection("blog-editorial")];
  content.posts = [
    story("older", "2026-03-02", "published"),
    story("draft", "2026-09-01", "draft"),
    story("newest", "2026-05-04", "published"),
  ];
  assert.equal(systemSite(content, content).picture?.src, "/newest.webp");
});

test("the magazine fills every row of its stories, whatever their number", async () => {
  const { spans } = await import("../src/components/site/variants/issue/stories");
  for (let count = 1; count <= 24; count++) {
    const widths = spans(count);
    assert.equal(widths.length, count);
    let row = 0;
    for (const width of widths) {
      row += width;
      assert(row <= 12, `${count} stories: ${widths}`);
      if (row === 12) row = 0;
    }
    assert.equal(row, 0, `${count} stories leave a gap: ${widths}`);
  }
});

test("creator widgets show no fixed German text on English pages", async () => {
  const { CreatorSocial } = await import("../src/components/creator/social/creator-social");
  const { CreatorOrbit } = await import("../src/components/creator/orbit/creator-orbit");
  const { CreatorEngagement } = await import("../src/components/creator/engagement/creator-engagement");
  const { CreatorShop } = await import("../src/components/creator/shop/creator-shop");
  const { CreatorMediaKit, CreatorLinks } = await import("../src/components/creator/profile/creator-sections");
  const { CreatorScrollStory } = await import("../src/components/creator/story/creator-scroll-story");
  const { SiteInteractionContext } = await import("../src/components/site/editable");
  const product = {
    id: "p",
    slug: "p",
    title: "Item",
    description: "",
    priceCents: 1900,
    kind: "digital",
    active: true,
    image: { src: "/a.webp", alt: "" },
  };
  const site = config({ name: "Atelier", modules: { commerce: { enabled: true, products: [product] } } as never });
  const item = (platform: string): ContentItem => ({
    id: platform,
    title: "Item",
    text: "",
    platform: platform as never,
  });
  const socials = ["youtube", "instagram", "tiktok", "twitch", "spotify", "discord"].map(item);
  const render = (
    language: SiteLanguage,
    Component: unknown,
    content: Partial<Section["content"]>,
    isolated = true,
  ) => {
    const section = { ...createSection("richtext"), id: "s", content: { heading: "", ...content } };
    return inLanguage(
      language,
      createElement(
        SiteInteractionContext.Provider,
        { value: { isolated } },
        createElement(Component as typeof CreatorSocial, { section, site, editable: false }),
      ),
    );
  };
  const cases: [unknown, Partial<Section["content"]>, RegExp, RegExp, boolean?][] = [
    [CreatorSocial, { items: socials }, /Alle Feeds[\s\S]*Beispielwerte/, /All feeds[\s\S]*Sample figures/],
    [CreatorSocial, { caption: "videos", items: socials }, /Alle Clips/, /All clips[\s\S]*Save clip/],
    [CreatorOrbit, { items: [] }, /Füge Inhalte hinzu\./, /Add some content\.[\s\S]*All together/],
    [CreatorEngagement, {}, /Gefällt mir/, /Like/],
    [
      CreatorScrollStory,
      { items: [{ id: "a", title: "A", text: "", details: ["One"] }] },
      /Beispielablauf/,
      /Example steps/,
    ],
    [CreatorShop, {}, /kein echter Kauf/, /no real purchase[\s\S]*€\d/],
    [CreatorShop, {}, /isolierten Demo-Modus/, /isolated demo mode/, false],
    [
      CreatorShop,
      { caption: "product", items: [{ id: "p", title: "Item", text: "", productId: "p" }] },
      /Zurück zum Drop/,
      /Back to the drop[\s\S]*Increase quantity/,
    ],
    [CreatorShop, { caption: "cart" }, /wird geladen/, /Loading your demo cart/],
    [CreatorShop, { caption: "confirmation" }, /0,00 € bezahlt/, /€0\.00 paid/],
    [
      CreatorMediaKit,
      { caption: "program", items: [{ id: "a", title: "A", text: "", meta: "Mo|1|18:00" }] },
      /Fiktives Programm/,
      /Fictional program/,
    ],
    [CreatorMediaKit, { caption: "community", items: [] }, /Lokale Demo-Abstimmung/, /Local demo poll/],
    [CreatorLinks, { items: [item("youtube")] }, /Platzhalter/, /Placeholder/],
  ];
  for (const [Component, content, german, english, isolated] of cases) {
    assert.match(render("de", Component, content, isolated), german);
    const html = render("en", Component, content, isolated);
    assert.match(html, english);
    assert.doesNotMatch(
      html.replace(/label="Deutsch"/g, ""),
      /[äöüßÄÖÜ„]|\b(?:Beispiel|Platzhalter|Menge|Eigener|Kein|Zum|Demo-Shop|Dein)\b/,
    );
  }
});

test("the newsletter showcase and the demo editor get English texts on English pages", () => {
  // Every fixed text of the showcase goes through say(); the sample letter has an English version of its own.
  const showcase = read("src/lib/workspace/newsletter-showcase.ts");
  for (const text of ["Besucher", "Seitenaufrufe", "Alle Geräte", "Vorzeitraum", "Alle Abonnenten", "Ausgabe erhalten"])
    assert.match(showcase, new RegExp(`say\\(\\s*"${text}",\\s*"`), text);
  assert.match(read("src/components/site/newsletter-showcase.tsx"), /creators \? "creators" : "standard", language\)/);
  const demo = read("src/components/creator/demo/demo-cms.tsx");
  assert.match(demo, /useEnglishCatalogue\(english, useSiteLanguage\(\)\.language\)/);
  const upload = "„{0}“ ist im privaten Speicher hinterlegt. Die Datei wird sofort für dieses Produkt verwendet.";
  assert.ok(read("src/components/admin/commerce-manager.tsx").includes(`t("${upload}"`));
  assert.ok(read("src/lib/admin-i18n/modules.en.ts").includes(`"${upload}":`));
});
