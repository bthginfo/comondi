import test from "node:test";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createSite, normalizeBrief, parseFeatures, projectSlug } from "../scripts/lib/scaffold.mjs";
import { applyStarterLayout, startDesigns } from "../scripts/lib/starter-layouts.mjs";
import { websiteSchema } from "../src/lib/validation";
import { DEFAULT_ADMIN_LANGUAGE } from "../src/lib/admin-i18n/locale";
import { publishIssues } from "../src/lib/publish-check";
import { variantNames } from "../src/lib/theme";
import { contentIcon } from "../src/components/site/content-icon-set";
import { artworkSources } from "../src/lib/starter-visuals.mjs";
import { motifName } from "../src/lib/motif/images.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const exampleLibrary = path.join(root, "examples/frontends");

test(
  "frontend examples generate editable pages, working navigation and only the selected design",
  { skip: existsSync(path.join(root, "project/origin.json")) },
  async () => {
    await temporary(async directory => {
      const source = await neutralSource(path.join(directory, "starter"));
      await cp(exampleLibrary, path.join(source, "examples/frontends"), { recursive: true });
      const routes = {
        "material-studio": "eisenrand",
        "night-programme": "tiefer-takt",
        "field-notes": "etappenblatt",
        "tax-office": "ratgeber",
      };
      for (const [example, detail] of Object.entries(routes)) {
        const output = path.join(directory, example);
        const brief = {
          example,
          projectName: "Eigenes Beispiel",
          hero: { heading: "Eigener Auftakt" },
          modules: { clubManagement: { enabled: true } },
        };
        await createSite({ sourceRoot: source, outputDir: output, brief });
        const content = websiteSchema.parse(
          JSON.parse(await readFile(path.join(output, "src/data/content.json"), "utf8")),
        );
        const home = content.pages.find(page => page.slug === "")!;
        assert.equal(home.sections[0].content.heading, brief.hero.heading);
        assert.equal(content.config.name, brief.projectName);
        // The stylesheet of an example speaks to one design, whatever design its profile starts with.
        const style = await readFile(path.join(exampleLibrary, example, "style.css"), "utf8");
        assert.deepEqual(
          [...new Set(style.match(/\bws-design-\d/g))],
          [`ws-design-${content.config.designVariant}`],
          `${example}: design and stylesheet`,
        );
        // A page of the profile that no way leads to would still stand in the sitemap.
        const reached = new Set(["", "impressum", "datenschutz"]);
        const follow = (part: unknown) => {
          for (const [, slug] of JSON.stringify(part).matchAll(/"\/([^"#?]*)/g)) {
            const next = content.pages.find(page => page.slug === slug);
            if (!next || reached.has(slug)) continue;
            reached.add(slug);
            follow(next);
          }
        };
        follow([content.config.navigation, content.config.footer, home]);
        assert.deepEqual(
          content.pages.map(page => page.slug).filter(slug => !reached.has(slug)),
          [],
          `${example}: every page is reached from the start page`,
        );
        assert(content.pages.find(page => page.slug === detail)?.sections.length);
        assert.equal(content.config.navigation.filter(item => item.href === "/members").length, 1);
        assert.equal(content.config.footer?.columns[0].links.filter(item => item.href === "/members").length, 1);
        assert.equal(JSON.parse(await readFile(path.join(output, "project/origin.json"), "utf8")).example, example);
        assert.deepEqual(
          await readFile(path.join(output, "src/styles/project.css")),
          await readFile(path.join(exampleLibrary, example, "style.css")),
        );
        assert.deepEqual(
          await readFile(path.join(output, "src/components/site/project-hero-art.tsx")),
          await readFile(path.join(exampleLibrary, example, "hero-art.tsx")),
        );
        assert.equal(existsSync(path.join(output, "examples")), false);
        if (example === "field-notes") {
          const stage = home.sections.find(section => section.id === "grat-wegpunkte")!;
          const unrelated = { ...stage, id: "another-stage", content: { ...stage.content, items: [] } };
          const { ProjectHeroArt } = await import(
            pathToFileURL(path.join(exampleLibrary, example, "hero-art.tsx")).href
          );
          const renderProfile = (sections: typeof home.sections) =>
            renderToStaticMarkup(
              createElement(ProjectHeroArt, {
                section: home.sections[0],
                pageSections: sections,
                language: "de",
                editable: false,
              }),
            );
          assert.match(renderProfile([unrelated, stage]), /Höhenprofil/);
          assert.equal(renderProfile([unrelated, { ...stage, visible: false }]), "");
        }
        if (example === "tax-office") {
          // The modern service pattern: proof chips and status, topic search, bento with photo, face row, steps, advice, closing.
          assert.deepEqual(
            home.sections.map(section => section.type),
            ["showcase-hero", "topic-search", "stats", "face-row", "steps", "cards", "cta"],
          );
          assert.equal(home.sections[0].content.items?.length, 3);
          assert.equal(home.sections[0].content.liveStatus, true);
          assert(home.sections[2].content.image?.src);
          const people = content.pages
            .find(page => page.slug === "team")!
            .sections.find(section => section.type === "team")!.content.items!;
          assert(people.length >= 4 && people.every(person => person.image?.src.startsWith("/media/example/")));
          const guide = content.pages.find(page => page.slug === "ratgeber")!;
          for (const card of home.sections[5].content.items!)
            assert(
              guide.sections.some(section => "/ratgeber#" + section.anchor === card.href),
              card.href,
            );
          assert.deepEqual(publishIssues(content), []);
          const { ProjectHeroArt } = await import(
            pathToFileURL(path.join(exampleLibrary, example, "hero-art.tsx")).href
          );
          const render = (sections: typeof home.sections) =>
            renderToStaticMarkup(
              createElement(ProjectHeroArt, {
                section: home.sections[0],
                pageSections: sections,
                language: "de",
                editable: false,
              }),
            );
          assert.match(render(home.sections), /Was Sie mitbringen[\s\S]*Lohnsteuerbescheinigung/);
          assert.equal(render(home.sections.filter(section => section.type !== "topic-search")), "");
        }
        for (const match of JSON.stringify(content).matchAll(/"(\/media\/example\/[\w.-]+)"/g)) {
          assert(existsSync(path.join(output, "public", match[1])), match[1]);
        }
      }
    });
  },
);
async function temporary<T>(run: (directory: string) => Promise<T>) {
  const directory = await mkdtemp(path.join(tmpdir(), "website-starter-test-"));
  try {
    return await run(directory);
  } finally {
    const absolute = path.resolve(directory);
    assert(
      absolute.startsWith(path.resolve(tmpdir()) + path.sep) &&
        path.basename(absolute).startsWith("website-starter-test-"),
    );
    await rm(absolute, { recursive: true, force: true });
  }
}
const exists = async (file: string) => {
  try {
    await stat(file);
    return true;
  } catch {
    return false;
  }
};
/** Test only the maintained neutral fixture, even when the suite runs inside a generated customer app. */
async function neutralSource(directory: string) {
  await mkdir(directory, { recursive: true });
  for (const entry of [
    "template.manifest.json",
    "profiles",
    "src",
    "scripts",
    "package.json",
    "package-lock.json",
    ".env.example",
  ])
    await cp(path.join(root, entry), path.join(directory, entry), {
      recursive: true,
      filter: candidate => !path.basename(candidate).startsWith(".env") || path.basename(candidate) === ".env.example",
    });
  await cp(path.join(root, "tests/fixtures/starter-content.json"), path.join(directory, "src/data/content.json"));
  await cp(path.join(root, "tests/fixtures/starter-media.json"), path.join(directory, "src/data/media.json"));
  await cp(path.join(root, "tests/fixtures/creator-demo.json"), path.join(directory, "src/data/creator-demo.json"));
  return directory;
}

test("every profile generates a valid independent CMS project with the requested identity", async () => {
  await temporary(async directory => {
    const source = await neutralSource(path.join(directory, "neutral-template"));
    const rhythms = new Set<string>();
    for (const profile of ["services", "portfolio", "consulting", "editorial", "creator"]) {
      const output = path.join(directory, profile);
      const result = await createSite({
        sourceRoot: source,
        outputDir: output,
        profile,
        brief: {
          projectName: "Neue Hände GmbH",
          legalName: "Neue Hände GmbH",
          email: "kontakt@example.org",
          style: "Warm und ruhig",
          hero: { heading: "Wir bauen im Bestand.", text: "Wir klären früh, was sich erhalten lässt." },
          colors: { primary: "#243a31" },
          functions: ["CMS", "Podcast"],
        },
      });
      assert.equal(result.slug, "neue-hande-gmbh");
      const content = websiteSchema.parse(
        JSON.parse(await readFile(path.join(output, "src/data/content.json"), "utf8")),
      );
      assert.equal(content.config.name, "Neue Hände GmbH");
      assert.equal(content.config.email, "kontakt@example.org");
      assert.equal(content.config.theme.primary, "#243a31");
      assert.equal(content.config.theme.presentation, profile === "creator" ? undefined : profile);
      assert.equal(content.config.theme.aesthetic, undefined);
      assert.equal(content.config.blog?.enabled, profile === "editorial");
      assert.equal(content.config.modules?.creator?.enabled === true, profile === "creator");
      assert.notEqual(content.config.modules?.commerce?.enabled, true);
      assert.notEqual(content.config.modules?.socialStudio?.enabled, true);
      assert.notEqual(content.config.modules?.aiAssistant?.enabled, true);
      assert.notEqual(content.config.modules?.socialPublishing?.enabled, true);
      assert.notEqual(content.config.modules?.coachStudio?.enabled, true);
      const home = content.pages.find(page => page.slug === "")!;
      assert.equal(
        home.sections.some(section => section.type === "creator-engagement"),
        profile === "creator",
      );
      const cover = home.sections[0];
      // Every profile opens in its own way: a stage, a line that grows, a sentence to complete, the newest story.
      const openings: Record<string, [type: string, design: number | undefined]> = {
        services: ["showcase-hero", 6],
        portfolio: ["showcase-hero", 7],
        consulting: ["topic-search", 7],
        editorial: ["blog-editorial", 8],
        creator: ["creator-hero", undefined],
      };
      const [opening, variant] = openings[profile];
      assert.equal(cover.type, opening);
      assert.equal(cover.design.animation, "reveal");
      assert.equal(cover.content.heading, "Wir bauen im Bestand.");
      assert.equal(cover.content.text, "Wir klären früh, was sich erhalten lässt.");
      if (profile !== "creator") {
        assert.equal(content.config.designVariant, variant);
        // The newer designs bring their own typefaces; one chosen in the CMS would replace them.
        for (const page of content.pages)
          for (const section of page.sections)
            assert.equal(section.design.headingTypeface, undefined, `${profile} ${page.slug} ${section.type}`);
        const picture = profile === "editorial" ? content.posts?.[0].cover : cover.content.image;
        assert(picture?.alt, `${profile}: the first screen shows a picture`);
        if (profile !== "consulting")
          assert.match(picture.src, /^\/placeholders\/visual-starter\/[^/]+\.webp$/, profile);
        const works = home.sections.find(section => /^(?:project-stage|scene-sequence)$/.test(section.type));
        const entries =
          profile === "editorial" ? content.posts?.map(post => ({ image: post.cover })) : works?.content.items;
        assert(entries && entries.length >= 3, `${profile} shows works, scenes or stories`);
        assert(entries.every(item => !item.image || item.image.alt));
        // A complete start page: opening, proof, what one can ask for, FAQ. The closing action is the footer, whose
        // largest words are the next step; a call above it would say the same twice.
        assert(home.sections.length >= 4 && home.sections.length <= 7, profile);
        assert.equal(home.sections.at(-1)?.type, "faq");
        assert(!home.sections.some(section => section.type === "cta"));
        assert(content.config.footer?.ctaLabel && content.config.footer.ctaHref.startsWith("/kontakt"));
        assert.equal(new Set(home.sections.map(section => section.id)).size, home.sections.length);
        rhythms.add(home.sections.map(section => `${section.type}:${section.design.theme}`).join());
        const faq = home.sections.find(section => section.type === "faq")!;
        assert((faq.content.items?.length ?? 0) >= 3);
        assert(
          faq.content.items!.some(item => /Preis|kostet|abgerechnet/.test(item.title)),
          "FAQ covers the price logic",
        );
        assert(
          faq.content.items!.some(item => /lange|dauert/.test(item.title)),
          "FAQ covers the duration",
        );
        // Services and portfolio name one person to talk to; consulting and the magazine show the whole team.
        const teamPage = content.pages.find(page => page.slug === (profile === "editorial" ? "ueber-uns" : "team"));
        const people =
          profile === "services" || profile === "portfolio"
            ? home.sections.find(section => section.type === "team")?.content.items
            : teamPage?.sections.find(section => section.type === "team")?.content.items;
        assert(people?.length);
        assert(people.every(person => /Beispielprofil/.test(person.meta ?? "")));
        if (people.length === 1) assert.equal(people[0].email, "kontakt@example.org");
        const texts = [
          ...content.pages.flatMap(page => page.sections),
          ...(content.posts ?? []).flatMap(post => post.sections),
        ].flatMap(({ content: c }) => [c.text, ...(c.items ?? []).flatMap(item => [item.meta, item.text])]);
        assert(
          texts.some(text => /Beispiel/.test(text ?? "")),
          "example data stays marked",
        );
        if (profile === "editorial") {
          const stories = content.posts!.filter(post => post.status === "published");
          assert(stories.length >= 5, "a magazine starts with a full front page");
          for (const story of stories) {
            assert.match(story.excerpt, /^Beispielbeitrag: /);
            assert.match(story.seo.title, /Beispielbeitrag$/);
            assert(story.sections.length >= 3, `${story.slug}: an article, not a teaser`);
          }
          assert.deepEqual(
            stories.map(post => post.date),
            stories
              .map(post => post.date)
              .toSorted()
              .reverse(),
            "the newest story comes first",
          );
          // One subject without its background, one photo, one story without a picture: the pages differ by themselves.
          assert(stories.some(post => post.cover?.cutout));
          assert(stories.some(post => post.cover && !post.cover.cutout));
          assert(stories.some(post => !post.cover));
          assert.equal(content.config.navigation[0].href, "/blog", "the magazine comes first");
          const slugs = new Set(content.pages.map(page => "/" + page.slug));
          for (const { href } of content.config.navigation.slice(1)) assert(slugs.has(href), href);
          const topics = home.sections.find(section => section.type === "editorial-index")!;
          for (const item of topics.content.items!)
            assert(
              stories.some(post => item.href === "/blog/" + post.slug && item.label === post.title),
              `${item.title} leads to a story`,
            );
        } else {
          const projects = content.pages.find(page => page.slug === "projekte")?.sections[1];
          assert.equal(projects?.type, profile === "consulting" ? "project-stage" : "project-index");
          assert(projects?.content.items?.every(item => item.meta));
          const offering = content.pages.find(page => page.slug === "leistungen")?.sections[1];
          assert.equal(offering?.type, "editorial-index");
          assert(offering.content.items!.length >= 3 && offering.content.items!.every(item => item.details?.length));
          const workflow = content.pages.find(page => page.slug === "ablauf")?.sections[1];
          assert.equal(workflow?.type, "timeline");
          assert(workflow.content.items!.length >= 4);
        }
        if (profile === "consulting") {
          // Topic search and face row (1.55): eight topics with search terms, and the people of the team page.
          assert(
            (cover.content.items?.length ?? 0) >= 8 &&
              cover.content.items!.every(item => item.tags?.length && item.href?.startsWith("/kontakt?thema=")),
          );
          const faces = home.sections.find(section => section.type === "face-row");
          assert.equal(faces?.content.primaryHref, "/team");
          assert.equal(people.length, 4);
        }
      }
      if (profile === "creator") {
        const kit = content.pages.find(page => page.slug === "media-kit");
        assert.equal(kit?.sections[0].content.creatorPartnership, true);
        assert(content.config.navigation.some(link => link.href === "/media-kit"));
        const engagement = home.sections.find(section => section.type === "creator-engagement")!;
        assert.equal(engagement.anchor, "inhalte");
        assert.equal(engagement.content.primaryHref, "/kontakt");
        assert.deepEqual(
          engagement.content,
          JSON.parse(await readFile(path.join(source, "profiles/creator-engagement.json"), "utf8")),
        );
        assert.equal(
          home.sections.some(section => section.type === "creator-remix"),
          false,
        );
      }
      assert.deepEqual(publishIssues(content), []);
      if (profile === "creator") assert.equal(cover.content.subheading, "", "the brand stays in the navigation only");
      const brief = JSON.parse(await readFile(path.join(output, "project/brief.json"), "utf8"));
      assert.equal(brief.style, "Warm und ruhig");
      assert.deepEqual(brief.functions, ["CMS", "Podcast"]);
      const pkg = JSON.parse(await readFile(path.join(output, "package.json"), "utf8"));
      const lock = JSON.parse(await readFile(path.join(output, "package-lock.json"), "utf8"));
      assert.equal(pkg.name, result.slug);
      assert.equal(lock.packages[""].name, result.slug);
      for (const excluded of [".git", ".env.local", ".data", ".vercel", "node_modules", ".next"])
        assert.equal(await exists(path.join(output, excluded)), false, excluded);
      assert.equal(await exists(path.join(output, "src/components/admin/admin-app.tsx")), true);
      assert.equal(await exists(path.join(output, "src/app/api/admin/[...action]/route.ts")), true);
    }
    assert.equal(rhythms.size, 4, "each standard profile composes its own start page");
  });
});

test("start designs show every picture once per page, keep details apart from their source and open with one clear step", async () => {
  await temporary(async directory => {
    const source = await neutralSource(path.join(directory, "neutral-template"));
    const sources = artworkSources as Record<string, string>;
    for (const profile of ["services", "portfolio", "consulting", "editorial"]) {
      const output = path.join(directory, profile);
      await createSite({ sourceRoot: source, outputDir: output, profile, brief: { projectName: "Bildprobe" } });
      const content = websiteSchema.parse(
        JSON.parse(await readFile(path.join(output, "src/data/content.json"), "utf8")),
      );
      const leads = new Map<string, string>();
      for (const page of content.pages) {
        const seen = new Map<string, string>();
        for (const section of page.sections.filter(entry => entry.visible)) {
          const pictures = [
            section.content.image,
            ...(section.content.images ?? []),
            ...(section.content.items ?? []).map(item => item.image),
          ]
            .map(image => image?.src)
            .filter((src): src is string => Boolean(src) && !src!.endsWith(".svg"));
          for (const src of pictures) {
            assert(!seen.has(src), `${profile} /${page.slug}: ${src} in ${seen.get(src)} and ${section.id}`);
            seen.set(src, section.id);
          }
          const families = pictures.map(src => {
            const name = path.basename(src).replace(/\.\w+$/, "");
            return sources[name] ?? name;
          });
          assert.equal(
            new Set(families).size,
            families.length,
            `${profile} /${page.slug} ${section.id}: a detail next to its source motif`,
          );
          // The motifs of a website are drawn while it is created; tests/motifs.test.ts looks for their files.
          for (const src of pictures.filter(src => !motifName(src)))
            assert(existsSync(path.join(root, "public", src)), src);
        }
        // The page of a single work opens with that work, also when the home page shows it already.
        const work = page.slug.startsWith("projekte/");
        const lead = page.sections[0]?.content.image?.src;
        if (lead) {
          const place = work ? "projekte/" + lead : lead;
          assert(!leads.has(place), `${profile}: /${page.slug} and /${leads.get(place)} open with ${lead}`);
          leads.set(place, page.slug);
        }
      }
      // Editors add and remove entries: a start text that counts them would soon be wrong. Alternative texts may count
      // what their picture shows.
      assert.doesNotMatch(
        JSON.stringify(content.pages, (key, value) => (key === "alt" ? undefined : value)),
        /\b(?:zwei|drei|vier|fünf|sechs|sieben|acht) (?:Leistungen|Schritte|Arbeiten|Projekte|Themen|Personen|Angebote|Geschichten|Fragen)\b/i,
        `${profile}: a number that depends on the entries`,
      );
      // The first screen asks for one thing: an enquiry, a look at the works, a topic to pick or the newest story.
      const { content: cover } = content.pages.find(page => page.slug === "")!.sections[0];
      if (profile === "editorial") assert.equal(cover.primaryHref, "/blog");
      else assert(cover.primaryLabel && /^(?:\/kontakt|#home-)/.test(cover.primaryHref ?? ""), profile);
      assert.equal(cover.liveStatus === true, profile === "services", "opening hours belong to a workshop");
      for (const post of content.posts ?? []) {
        const pictures = [post.cover, ...post.sections.flatMap(section => section.content.images ?? [])].flatMap(
          image => (image ? [path.basename(image.src, ".webp")] : []),
        );
        const families = pictures.map(name => sources[name] ?? name);
        assert.equal(new Set(families).size, families.length, `${post.slug}: a picture shown twice`);
        for (const image of pictures)
          assert(existsSync(path.join(root, "public/placeholders/visual-starter", image + ".webp")), image);
      }
    }
  });
});

test("publishing opt-in requires Social-Studio and rejects private configuration", async () => {
  assert.deepEqual(parseFeatures("social-publishing,ai-assistant"), ["social-publishing", "ai-assistant"]);
  assert.equal(
    normalizeBrief({ projectName: "Planung", modules: { socialPublishing: true } }).modules?.socialStudio?.enabled,
    true,
  );
  assert.throws(
    () => normalizeBrief({ projectName: "Planung", modules: { socialStudio: false, socialPublishing: true } }),
    /Social-Studio/,
  );
  assert.throws(() =>
    normalizeBrief({
      projectName: "Planung",
      modules: { socialPublishing: { enabled: true, accessToken: "private" } },
    }),
  );
  await temporary(async directory => {
    const source = await neutralSource(path.join(directory, "source"));
    const output = path.join(directory, "planned");
    await createSite({
      sourceRoot: source,
      outputDir: output,
      brief: { projectName: "Planung", modules: { socialPublishing: { enabled: true } } },
    });
    const content = websiteSchema.parse(JSON.parse(await readFile(path.join(output, "src/data/content.json"), "utf8")));
    assert.equal(content.config.modules?.socialStudio?.enabled, true);
    assert.equal(content.config.modules?.socialPublishing?.enabled, true);
    assert(
      !websiteSchema.safeParse({
        ...content,
        config: { ...content.config, modules: { ...content.config.modules, socialStudio: { enabled: false } } },
      }).success,
    );
    assert(
      !websiteSchema.safeParse({
        ...content,
        config: {
          ...content.config,
          modules: { ...content.config.modules, socialPublishing: { enabled: true, accessToken: "private" } },
        },
      }).success,
    );
    for (const args of [["--social-publishing"], ["--features", "social-publishing,ai-assistant"]]) {
      const target = path.join(directory, args.length === 1 ? "alias" : "combined");
      await promisify(execFile)(
        process.execPath,
        [path.join(source, "scripts/create-site.mjs"), "--name", "Planung", "--out", target, ...args],
        { windowsHide: true },
      );
      const created = websiteSchema.parse(
        JSON.parse(await readFile(path.join(target, "src/data/content.json"), "utf8")),
      );
      assert.equal(created.config.modules?.socialPublishing?.enabled, true);
      assert.equal(created.config.modules?.socialStudio?.enabled, true);
      assert.equal(created.config.modules?.aiAssistant?.enabled === true, args.length > 1);
    }
  });
});

test("the generator excludes credentials, resource links and runtime data even if present in the source", async () => {
  await temporary(async directory => {
    const source = await neutralSource(path.join(directory, "source"));
    for (const entry of [
      ".env.local",
      ".data/private.json",
      ".vercel/project.json",
      ".git/config",
      "src/data/.env.local",
      "project/infrastructure.json",
      "project/customer-secret.json",
      ".github/dependabot.yml",
      ".github/workflows/security.yml",
      "docs/features.md",
      "docs/shop-verification-2026-11-04.md",
    ]) {
      const file = path.join(source, entry);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, "DO-NOT-COPY");
    }
    const output = path.join(directory, "new-project");
    await createSite({
      sourceRoot: source,
      outputDir: output,
      brief: { projectName: "Sauberer Start", password: "DO-NOT-COPY" },
    });
    for (const entry of [
      ".env.local",
      ".data",
      ".vercel",
      ".git",
      "src/data/.env.local",
      "project/infrastructure.json",
      "project/customer-secret.json",
    ])
      assert.equal(await exists(path.join(output, entry)), false, entry);
    assert.equal((await readFile(path.join(output, "project/brief.json"), "utf8")).includes("DO-NOT-COPY"), false);
    assert.equal(await exists(path.join(output, ".env.example")), true);
    assert.equal(await exists(path.join(output, ".github/dependabot.yml")), false);
    assert.equal(await exists(path.join(output, ".github/workflows/security.yml")), true);
    // Dated test records of the starter stay there; the guides come along.
    assert.equal(await exists(path.join(output, "docs/shop-verification-2026-11-04.md")), false);
    assert.equal(await exists(path.join(output, "docs/features.md")), true);
  });
});

test("existing projects and invalid profiles are rejected before writing", async () => {
  await temporary(async directory => {
    const source = await neutralSource(path.join(directory, "neutral-template"));
    const existing = path.join(directory, "existing");
    await mkdir(existing);
    await writeFile(path.join(existing, "keep.txt"), "preserve");
    await assert.rejects(
      createSite({ sourceRoot: source, outputDir: existing, brief: { projectName: "Test" } }),
      /existiert bereits/,
    );
    assert.equal(await readFile(path.join(existing, "keep.txt"), "utf8"), "preserve");
    await assert.rejects(
      createSite({ sourceRoot: root, outputDir: path.join(root, "nested-test"), brief: { projectName: "Test" } }),
      /außerhalb/,
    );
    const invalid = path.join(directory, "invalid");
    await assert.rejects(
      createSite({ sourceRoot: source, outputDir: invalid, profile: "../../other", brief: { projectName: "Test" } }),
      /Unbekanntes Profil/,
    );
    assert.equal(await exists(invalid), false);
  });
});

test("briefing validates contact/domain inputs and never accepts a credential-bearing URL", () => {
  assert.equal(projectSlug("Ähren & Holz"), "ahren-holz");
  assert.throws(() => projectSlug("CON"));
  assert.throws(() => normalizeBrief({ projectName: "Test", email: "no-address" }));
  assert.throws(() => normalizeBrief({ projectName: "Test", siteUrl: "https://user:password@example.org" }));
  assert.throws(() => normalizeBrief({ projectName: "Test", siteUrl: "http://example.org" }));
  assert.equal(normalizeBrief({ projectName: "Test", siteUrl: "https://example.org/" }).siteUrl, "https://example.org");
});

test("a brief imports its own hero image, alt and crop into the editable cover", async () => {
  await temporary(async directory => {
    const source = await neutralSource(path.join(directory, "template"));
    const assets = path.join(directory, "brief", "bilder");
    await mkdir(assets, { recursive: true });
    const sample = path.join(root, "public/placeholders/visual-starter/workshop-compact.webp");
    await cp(sample, path.join(assets, "innenhof.webp"));
    const brief = {
      projectName: "Atelier",
      hero: {
        heading: "Innenhof",
        image: {
          file: "bilder/innenhof.webp",
          alt: "Blick in den Innenhof",
          position: "100% 50%",
        },
      },
    };
    const briefPath = path.join(directory, "brief", "auftrag.json");
    await writeFile(briefPath, JSON.stringify(brief));
    const output = path.join(directory, "atelier");
    await promisify(execFile)(
      process.execPath,
      [path.join(source, "scripts/create-site.mjs"), "--brief", briefPath, "--out", output],
      { cwd: directory, windowsHide: true },
    );
    const content = websiteSchema.parse(JSON.parse(await readFile(path.join(output, "src/data/content.json"), "utf8")));
    const cover = content.pages.find(page => page.slug === "")!.sections[0];
    assert.deepEqual(cover.content.image, {
      src: "/media/project/hero.webp",
      alt: brief.hero.image.alt,
      position: brief.hero.image.position,
    });
    assert.equal(cover.content.caption, undefined);
    assert.deepEqual(await readFile(path.join(output, "public/media/project/hero.webp")), await readFile(sample));
    assert.throws(
      () =>
        normalizeBrief({ ...brief, hero: { ...brief.hero, image: { ...brief.hero.image, file: "../innenhof.webp" } } }),
      /hero.image/,
    );
    await writeFile(path.join(assets, "innenhof.webp"), "not an image");
    const rejected = path.join(directory, "rejected");
    await assert.rejects(
      createSite({ sourceRoot: source, outputDir: rejected, briefDirectory: path.dirname(briefPath), brief }),
      /Dateityp/,
    );
    assert.equal(await exists(rejected), false);
  });
});

test("generated customer projects are explicitly rejected as scaffold sources", async () => {
  await temporary(async directory => {
    const source = await neutralSource(path.join(directory, "customer"));
    await mkdir(path.join(source, "project"));
    await writeFile(path.join(source, "project/origin.json"), "{}");
    await assert.rejects(
      createSite({
        sourceRoot: source,
        outputDir: path.join(directory, "unsafe-copy"),
        brief: { projectName: "Blocked" },
      }),
      /neutralen Starter/,
    );
  });
});

test("Social-Studio opt-in is independent of every profile and does not alter its website content", async () => {
  await temporary(async directory => {
    const source = await neutralSource(path.join(directory, "source"));
    for (const profile of ["services", "portfolio", "consulting", "editorial", "creator"]) {
      const baseline = path.join(directory, profile + "-default");
      const enabled = path.join(directory, profile + "-social");
      await createSite({ sourceRoot: source, outputDir: baseline, profile, brief: { projectName: "Eigenes Studio" } });
      await createSite({
        sourceRoot: source,
        outputDir: enabled,
        profile,
        brief: { projectName: "Eigenes Studio", modules: { socialStudio: { enabled: true } } },
      });
      const base = websiteSchema.parse(
        JSON.parse(await readFile(path.join(baseline, "src/data/content.json"), "utf8")),
      );
      const content = websiteSchema.parse(
        JSON.parse(await readFile(path.join(enabled, "src/data/content.json"), "utf8")),
      );
      assert.deepEqual(content.config.modules?.socialStudio, { enabled: true });
      assert.equal(content.config.modules?.creator?.enabled === true, profile === "creator");
      assert.notEqual(content.config.modules?.commerce?.enabled, true);
      const { socialStudio: flag, ...otherModules } = content.config.modules!;
      assert.deepEqual(otherModules, base.config.modules ?? {});
      if (base.config.modules) content.config.modules = base.config.modules;
      else delete content.config.modules;
      assert.deepEqual(content, base);
      const brief = JSON.parse(await readFile(path.join(enabled, "project/brief.json"), "utf8"));
      assert.deepEqual(brief.modules, { socialStudio: { enabled: true } });
    }
    const disabled = path.join(directory, "explicit-off");
    await createSite({
      sourceRoot: source,
      outputDir: disabled,
      brief: { projectName: "Eigenes Studio", modules: { socialStudio: { enabled: false } } },
    });
    const config = JSON.parse(await readFile(path.join(disabled, "src/data/content.json"), "utf8")).config;
    assert.deepEqual(config.modules, { socialStudio: { enabled: false } });
  });
});

test("Social-Studio brief and public config accept only the activation flag", async () => {
  assert.deepEqual(normalizeBrief({ projectName: "Test", modules: { socialStudio: true } }).modules, {
    socialStudio: { enabled: true },
  });
  assert.deepEqual(normalizeBrief({ projectName: "Test", modules: { socialStudio: false } }).modules, {
    socialStudio: { enabled: false },
  });
  assert.equal(normalizeBrief({ projectName: "Test" }).modules, undefined);
  for (const modules of [
    null,
    [],
    { other: true },
    { socialStudio: "true" },
    { socialStudio: null },
    { socialStudio: {} },
    { socialStudio: { enabled: 1 } },
    { socialStudio: { enabled: true, caption: "private" } },
    { socialStudio: { enabled: true, brand: { name: "private" } } },
  ]) {
    assert.throws(() => normalizeBrief({ projectName: "Test", modules }));
  }
  const content = JSON.parse(await readFile(path.join(root, "tests/fixtures/starter-content.json"), "utf8"));
  content.config.modules = { socialStudio: { enabled: true } };
  assert.deepEqual(websiteSchema.parse(content).config.modules, { socialStudio: { enabled: true } });
  content.config.modules.socialStudio.caption = "private";
  assert.equal(websiteSchema.safeParse(content).success, false);
});

test("CLI enables Social-Studio and Coach Studio explicitly and rejects unknown features before writing", async () => {
  assert.deepEqual(parseFeatures(" social-studio,social-studio "), ["social-studio"]);
  assert.deepEqual(normalizeBrief({ projectName: "Test", modules: { coachStudio: false } }).modules, {
    coachStudio: { enabled: false },
  });
  assert.throws(() =>
    normalizeBrief({ projectName: "Test", modules: { coachStudio: { enabled: true, token: "private" } } }),
  );
  assert.deepEqual(
    normalizeBrief({ projectName: "Test", modules: { coachStudio: { enabled: true, sport: "handball" } } }).modules,
    { coachStudio: { enabled: true, sport: "handball" } },
  );
  assert.throws(() =>
    normalizeBrief({ projectName: "Test", modules: { coachStudio: { enabled: true, sport: "quidditch" } } }),
  );
  for (const value of ["", "unknown", "social-studio,", "social-studio,unknown"])
    assert.throws(() => parseFeatures(value));
  await temporary(async directory => {
    const source = await neutralSource(path.join(directory, "source"));
    const cli = path.join(source, "scripts/create-site.mjs");
    const briefFile = path.join(directory, "brief.json");
    await writeFile(
      briefFile,
      JSON.stringify({
        projectName: "CLI Studio",
        modules: { socialStudio: { enabled: false }, coachStudio: { enabled: false } },
      }),
    );
    for (const flags of [
      ["--features", "social-studio,coach-studio"],
      ["--social-studio", "--coach-studio"],
    ]) {
      const output = path.join(directory, flags[0].slice(2));
      await promisify(execFile)(process.execPath, [cli, "--brief", briefFile, "--out", output, ...flags], {
        cwd: directory,
        windowsHide: true,
      });
      const content = websiteSchema.parse(
        JSON.parse(await readFile(path.join(output, "src/data/content.json"), "utf8")),
      );
      assert.deepEqual(content.config.modules?.socialStudio, { enabled: true });
      assert.deepEqual(content.config.modules?.coachStudio, { enabled: true });
      assert.notEqual(content.config.modules?.aiAssistant?.enabled, true);
    }
    for (const flags of [
      ["--features", "unknown"],
      ["--features", "social-studio,unknown"],
      ["--features"],
      ["--unknown-feature"],
    ]) {
      const output = path.join(directory, "rejected");
      await assert.rejects(
        promisify(execFile)(process.execPath, [cli, "--name", "Test", "--out", output, ...flags], {
          cwd: directory,
          windowsHide: true,
        }),
      );
      assert.equal(await exists(output), false);
    }
  });
});

test("Creator generation replaces only the Home remix with the shared neutral engagement scene", async () => {
  await temporary(async directory => {
    const source = await neutralSource(path.join(directory, "source"));
    const file = path.join(source, "src/data/content.json");
    const content = JSON.parse(await readFile(file, "utf8"));
    const remix = { ...structuredClone(content.pages[0].sections[1]), type: "creator-remix", id: "home-remix" };
    content.pages[0].sections.splice(1, 0, remix);
    content.pages[1].sections.push({ ...structuredClone(remix), id: "other-page-remix" });
    await writeFile(file, JSON.stringify(content));
    const output = path.join(directory, "creator");
    await createSite({
      sourceRoot: source,
      outputDir: output,
      profile: "creator",
      brief: { projectName: "Neue Community" },
    });
    const generated = websiteSchema.parse(
      JSON.parse(await readFile(path.join(output, "src/data/content.json"), "utf8")),
    );
    const home = generated.pages.find(page => page.slug === "")!;
    assert.equal(home.sections.filter(section => section.type === "creator-engagement").length, 1);
    assert.equal(
      home.sections.some(section => section.type === "creator-remix"),
      false,
    );
    assert.equal(
      generated.pages[1].sections.some(section => section.type === "creator-remix"),
      true,
    );
    assert.equal(generated.config.modules?.socialStudio, undefined);
  });
});

test("AI assistant is independent, default off and composes with Social-Studio in all five profiles", async () => {
  assert.deepEqual(parseFeatures("social-studio,ai-assistant"), ["social-studio", "ai-assistant"]);
  assert.deepEqual(
    normalizeBrief({ projectName: "Test", modules: { aiAssistant: false, socialStudio: true } }).modules,
    { socialStudio: { enabled: true }, aiAssistant: { enabled: false } },
  );
  assert.throws(() =>
    normalizeBrief({ projectName: "Test", modules: { aiAssistant: { enabled: true, apiKey: "not-public" } } }),
  );
  await temporary(async directory => {
    const source = await neutralSource(path.join(directory, "source"));
    for (const profile of ["services", "portfolio", "consulting", "editorial", "creator"]) {
      const output = path.join(directory, profile);
      await createSite({
        sourceRoot: source,
        outputDir: output,
        profile,
        brief: { projectName: "Unabhaengiger Entwurf", modules: { aiAssistant: true, socialStudio: true } },
      });
      const content = websiteSchema.parse(
        JSON.parse(await readFile(path.join(output, "src/data/content.json"), "utf8")),
      );
      assert.deepEqual(content.config.modules?.aiAssistant, { enabled: true });
      assert.deepEqual(content.config.modules?.socialStudio, { enabled: true });
      assert.equal(content.config.modules?.creator?.enabled === true, profile === "creator");
      assert.notEqual(content.config.modules?.commerce?.enabled, true);
    }
    const cli = path.join(source, "scripts/create-site.mjs"),
      output = path.join(directory, "cli");
    await promisify(execFile)(
      process.execPath,
      [cli, "--name", "AI Beispiel", "--out", output, "--features", "social-studio,ai-assistant"],
      { cwd: directory, windowsHide: true },
    );
    const content = websiteSchema.parse(JSON.parse(await readFile(path.join(output, "src/data/content.json"), "utf8")));
    assert.deepEqual(content.config.modules, { socialStudio: { enabled: true }, aiAssistant: { enabled: true } });
    content.config.modules!.aiAssistant = { enabled: false };
    assert.deepEqual(websiteSchema.parse(content).config.modules?.aiAssistant, { enabled: false });
    (content.config.modules!.aiAssistant as Record<string, unknown>).apiKey = "never-public";
    assert.equal(websiteSchema.safeParse(content).success, false);
  });
});

test("the CMS starts in German and in English when the briefing or the CLI asks for it", async () => {
  assert.throws(() => normalizeBrief({ projectName: "Studio", cmsLanguage: "fr" }), /cmsLanguage/);
  await temporary(async directory => {
    const source = await neutralSource(path.join(directory, "source"));
    const language = async (output: string) =>
      websiteSchema.parse(JSON.parse(await readFile(path.join(output, "src/data/content.json"), "utf8"))).config
        .defaultAdminLanguage ?? DEFAULT_ADMIN_LANGUAGE;
    const german = path.join(directory, "german");
    await createSite({ sourceRoot: source, outputDir: german, brief: { projectName: "Studio" } });
    assert.equal(await language(german), "de");
    const briefed = path.join(directory, "briefed");
    await createSite({ sourceRoot: source, outputDir: briefed, brief: { projectName: "Studio", cmsLanguage: "en" } });
    assert.equal(await language(briefed), "en");
    const output = path.join(directory, "cli");
    await promisify(execFile)(
      process.execPath,
      [path.join(source, "scripts/create-site.mjs"), "--name", "Studio", "--out", output, "--cms-language", "en"],
      { windowsHide: true },
    );
    assert.equal(await language(output), "en");
    assert.equal(JSON.parse(await readFile(path.join(output, "project/brief.json"), "utf8")).cmsLanguage, "en");
  });
});

test("every profile starts in any of the eight designs, chosen by number or name", async () => {
  assert.deepEqual(startDesigns, Object.values(variantNames));
  for (const design of [3, "3", "Fotobühne", "fotobuehne"])
    assert.equal(normalizeBrief({ projectName: "Studio", design }).design, 3);
  assert.throws(() => normalizeBrief({ projectName: "Studio", design: 9 }), /1 bis 8 oder Panorama/);
  assert.throws(() => normalizeBrief({ projectName: "Studio", design: 6, aesthetic: "liquid-glass" }), /Panorama/);

  const seed = await readFile(path.join(root, "tests/fixtures/starter-content.json"), "utf8");
  for (const profile of ["services", "portfolio", "consulting", "editorial"])
    for (let design = 1; design <= 8; design++) {
      const label = `${profile} in ${startDesigns[design - 1]}`;
      const draft = JSON.parse(seed);
      applyStarterLayout(draft, profile, "standard", design);
      const content = websiteSchema.parse(draft);
      const home = content.pages.find(page => page.slug === "")!;
      assert.equal(content.config.designVariant, design, label);
      assert.deepEqual(publishIssues(content), [], label);
      assert(home.sections[0].content.heading, label);
      // The line below the name and the one in the footer speak to visitors, not to the owner of a template.
      assert.doesNotMatch(`${content.config.tagline} ${content.config.footerText}`, /Vorlage|ersetzen|Ihr Angebot/);
      // Designs 6–8 close with the large next step of their footer, the others with a section of their own.
      assert.equal(home.sections.at(-1)!.type === "cta", design < 6, label);
      // Panorama takes the heading typeface of the profile, every other design brings its own.
      assert.equal(home.sections[0].design.headingTypeface !== undefined, design === 1, label);
    }

  // The base content tells its owner what to write. A new website already speaks to visitors, in its search texts, too;
  // only the start page keeps a marked placeholder there, which the check before the launch asks for.
  for (const profile of ["services", "portfolio", "consulting", "editorial", "creator"]) {
    const draft = JSON.parse(seed);
    applyStarterLayout(draft, profile);
    if (profile === "creator")
      draft.config.modules = { creator: { enabled: true, surface: "profile", demoBasePath: "/demo/creator" } };
    const content = websiteSchema.parse(draft);
    const pages = content.pages.filter(page => page.slug && !["impressum", "datenschutz"].includes(page.slug));
    for (const { slug, seo, sections } of pages)
      assert.doesNotMatch(
        JSON.stringify([seo, sections]),
        /(?:Beschreiben|Ersetzen|Ergänzen|Erklären|Hier (?:stellen|erklären)) Sie|Ihre[ms] (?:Unternehmen|Betrieb)|vor dem Start/,
        `${profile} ${slug}`,
      );
    assert.equal(new Set(pages.map(page => page.seo.description)).size, pages.length, profile);
    // An icon the website does not know would appear as the arrow of a link.
    for (const { icon, title } of content.pages.flatMap(page =>
      page.sections.flatMap(({ content }) => content.items ?? []),
    ))
      if (icon && icon !== "none" && icon !== "ArrowUpRight")
        assert.notEqual(contentIcon(icon), contentIcon("ArrowUpRight"), `${profile} ${title}: ${icon}`);
  }

  await temporary(async directory => {
    const source = await neutralSource(path.join(directory, "source"));
    const output = path.join(directory, "noir");
    await promisify(execFile)(
      process.execPath,
      [path.join(source, "scripts/create-site.mjs"), "--name", "Studio", "--out", output, "--design", "noir"],
      { windowsHide: true },
    );
    const content = JSON.parse(await readFile(path.join(output, "src/data/content.json"), "utf8"));
    assert.equal(content.config.designVariant, 4);
    assert.equal(content.config.theme.presentation, "services");
    assert.equal(JSON.parse(await readFile(path.join(output, "project/brief.json"), "utf8")).design, 4);
    const creator = { sourceRoot: source, outputDir: path.join(directory, "creator"), profile: "creator" };
    await assert.rejects(createSite({ ...creator, brief: { projectName: "Studio", design: 4 } }), /Creator-Profil/);
    assert.equal(await exists(creator.outputDir), false);
  });
});

test("Liquid Glass is an explicit independent aesthetic in briefing and CLI", async () => {
  assert.throws(() => normalizeBrief({ projectName: "Studio", aesthetic: "automatic" }), /aesthetic/);
  await temporary(async directory => {
    const source = await neutralSource(path.join(directory, "source"));
    const output = path.join(directory, "glass");
    await promisify(execFile)(
      process.execPath,
      [
        path.join(source, "scripts/create-site.mjs"),
        "--name",
        "Own Studio",
        "--out",
        output,
        "--profile",
        "consulting",
        "--aesthetic",
        "liquid-glass",
      ],
      { windowsHide: true },
    );
    const content = websiteSchema.parse(JSON.parse(await readFile(path.join(output, "src/data/content.json"), "utf8")));
    assert.equal(content.config.theme.aesthetic, "liquid-glass");
    assert.equal(content.config.theme.presentation, "consulting");
    assert.equal(content.config.designVariant, 1);
    assert.equal(content.config.theme.glass?.background, "aurora");
    assert.equal(content.config.theme.palettes?.[1]?.text, "#eff3ff");
    assert.equal(JSON.parse(await readFile(path.join(output, "project/brief.json"), "utf8")).aesthetic, "liquid-glass");
    assert.equal(content.config.modules?.scroll3d?.enabled, undefined);
    await assert.rejects(
      createSite({
        sourceRoot: source,
        outputDir: path.join(directory, "creator-glass"),
        profile: "creator",
        brief: { projectName: "Studio", aesthetic: "liquid-glass" },
      }),
      /Creator-Profil/,
    );
    assert.equal(await exists(path.join(directory, "creator-glass")), false);
  });
});

test("Photo Atlas is explicitly selected in the CLI or brief and retains editable profile content", async () => {
  await temporary(async directory => {
    const source = await neutralSource(path.join(directory, "source"));
    const output = path.join(directory, "atlas");
    const brief = { projectName: "Atelier Linden", aesthetic: "photo-atlas", colors: { accent: "#c7d5bb" } };
    assert.equal(normalizeBrief(brief).aesthetic, "photo-atlas");
    const briefFile = path.join(directory, "brief.json");
    await writeFile(briefFile, JSON.stringify(brief));
    await promisify(execFile)(
      process.execPath,
      [
        path.join(source, "scripts/create-site.mjs"),
        "--name",
        brief.projectName,
        "--out",
        output,
        "--profile",
        "portfolio",
        "--aesthetic",
        "photo-atlas",
        "--brief",
        briefFile,
      ],
      { windowsHide: true },
    );
    const content = websiteSchema.parse(JSON.parse(await readFile(path.join(output, "src/data/content.json"), "utf8")));
    assert.equal(content.config.theme.presentation, "portfolio");
    assert.equal(content.config.theme.aesthetic, "photo-atlas");
    assert.equal(content.config.theme.accent, brief.colors.accent);
    assert.equal(content.config.theme.glass, undefined);
    const home = content.pages.find(page => page.slug === "")!;
    const hero = home.sections[0];
    assert.equal(hero.type, "showcase-hero");
    assert.equal(hero.design.heroLayout, "split");
    assert.equal(hero.design.headingTypeface, "dm-sans");
    assert.ok(hero.content.image?.srcSet);
    assert.ok(home.sections.some(section => "#" + section.id === hero.content.primaryHref));
    await assert.rejects(
      createSite({ sourceRoot: source, outputDir: path.join(directory, "creator"), profile: "creator", brief }),
      /Creator-Profil/,
    );
  });
});
