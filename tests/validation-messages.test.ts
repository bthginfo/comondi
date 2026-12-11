import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import content from "../src/data/content.json";
import { settingsSchema, websiteSchema } from "../src/lib/validation";
import { publishIssues } from "../src/lib/publish-check";
import { createSection } from "../src/lib/section-library";

test("a too short or too long retention period is explained in plain German", () => {
  const settings = {
    smtp: {
      enabled: false,
      host: "",
      port: 465,
      secure: true,
      user: "",
      from: "a@example.org",
      to: "a@example.org",
      password: "",
    },
    retentionDays: 2,
    onboardingComplete: false,
    siteUrl: "https://example.org",
    storageRegion: "fra1",
    databaseRegion: "fra1",
  };
  const short = settingsSchema.safeParse(settings);
  assert.equal(short.success, false);
  assert.equal(
    short.error!.issues.find(issue => issue.path.includes("retentionDays"))?.message,
    "Bitte mindestens 7 angeben.",
  );
  const long = settingsSchema.safeParse({ ...settings, retentionDays: 4000 });
  assert.equal(
    long.error!.issues.find(issue => issue.path.includes("retentionDays"))?.message,
    "Bitte höchstens 3650 angeben.",
  );
});

test("a new blog post with an intro paragraph without heading can be published, an empty one cannot", () => {
  const site = websiteSchema.parse(content);
  const paragraph = createSection("richtext");
  paragraph.name = "Textabsatz";
  paragraph.content = { heading: "", text: "Ein erster Absatz." };
  const post = {
    id: "neu",
    slug: "neu",
    title: "Neu",
    excerpt: "",
    author: "",
    date: "2026-12-04",
    updatedAt: new Date().toISOString(),
    status: "published" as const,
    sections: [paragraph],
    seo: { title: "", description: "" },
  };
  const before = publishIssues(site);
  assert.deepEqual(publishIssues({ ...site, posts: [...(site.posts ?? []), post] }), before);
  paragraph.content.text = "";
  assert.deepEqual(publishIssues({ ...site, posts: [...(site.posts ?? []), post] }), [
    ...before,
    "„Neu“, Abschnitt „Textabsatz“: Bitte ergänzen Sie Text oder blenden Sie den Abschnitt aus.",
  ]);
});

test("sign-in and password forms read what the browser filled in and explain missing values themselves", () => {
  const login = readFileSync("src/components/admin/admin-login.tsx", "utf8");
  assert.match(login, /new FormData\(event\.currentTarget\)/);
  assert.doesNotMatch(login, /disabled=\{!password/);
  const settings = readFileSync("src/components/admin/site-settings.tsx", "utf8");
  assert.match(settings, /(?:\(\s*)?<form\s+className\s*=\s*"cms-form-section"\s+noValidate/);
  assert.match(settings, /local\.retentionDays < 7 \|\| local\.retentionDays > 3650/);
  // The "CMS" avatar in the header is exposed as an image with its label.
  assert.match(
    readFileSync("src/components/admin/admin-app.tsx", "utf8"),
    /<span className="cms-avatar" role="img" aria-label=/,
  );
});
