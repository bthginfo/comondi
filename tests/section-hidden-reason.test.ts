import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sectionHiddenReason } from "../src/lib/blog";
import { adminWorkspaceEnglish } from "../src/lib/admin-i18n/workspace.en";
import type { BlogPost, Section, WebsiteContent } from "../src/lib/types";

const section = (type: string, visible = true, id = "s1") =>
  ({ id, type, name: "Abschnitt", visible, content: {}, design: {} }) as unknown as Section;
const site = (enabled: boolean, posts: Array<Pick<BlogPost, "status">>) =>
  ({ config: { blog: { enabled } }, posts }) as unknown as Pick<WebsiteContent, "config" | "posts">;

test("the editor names why the website leaves a section out, by the rule of the public post lists", () => {
  const published = site(true, [{ status: "published" }]);
  assert.equal(sectionHiddenReason(section("text", false), published), "Ausgeblendet");
  assert.equal(sectionHiddenReason(section("text"), site(false, [])), undefined, "other sections only by their switch");
  assert.equal(
    sectionHiddenReason(section("blog-cards"), site(false, [{ status: "published" }])),
    "Beiträge sind ausgeschaltet",
  );
  assert.equal(
    sectionHiddenReason(section("blog-list"), site(true, [{ status: "draft" }])),
    "Noch kein veröffentlichter Beitrag",
  );
  assert.equal(
    sectionHiddenReason(section("blog-editorial", true, "blog-feed"), site(true, [])),
    undefined,
    "the overview of all posts shows its empty state",
  );
  assert.equal(sectionHiddenReason(section("blog-cards"), published), undefined);
  for (const text of [
    "Beiträge sind ausgeschaltet",
    "Noch kein veröffentlichter Beitrag",
    "Ausgeblendet",
    "Nicht auf der Website: {reason}.",
    "Beiträge öffnen",
  ])
    assert.ok(
      adminWorkspaceEnglish.some(words => Object.hasOwn(words, text)),
      text,
    );
  const editor = readFileSync("src/components/admin/page-editor.tsx", "utf8");
  assert.match(editor, /hiddenReason=\{entry => sectionHiddenReason\(entry, content\)\}/);
  // The outline says it in words below the name, for a switched off section and for one the website leaves out.
  const outline = readFileSync("src/components/admin/editor/outline.tsx", "utf8");
  assert.match(outline, /const reason = section\.visible \? hiddenReason\(section\) : t\("Ausgeblendet"\);/);
  assert.match(outline, /\{reason && <small>\{section\.visible \? t\(reason\) : reason\}<\/small>\}/);
  assert.match(editor, /<SectionInspector[^>]*?hiddenReason=\{sectionHiddenReason\(section, content\)\}/);
  assert.match(editor, /<SectionInspector[\s\S]*?onOpenPosts=\{onOpenPosts\}/);
  const inspector = readFileSync("src/components/admin/section-inspector-controls.tsx", "utf8");
  assert.match(
    inspector,
    /\{section\.visible && hiddenReason && \(\s*<div className="cms-inspector-canvas-hint cms-inspector-canvas-hint--hidden" role="note">/,
  );
  assert.match(
    readFileSync("src/components/admin/admin-app.tsx", "utf8"),
    /onOpenPosts=\{availableViews\.includes\("blog"\) \? \(\) => navigate\("blog"\) : undefined\}/,
  );
});
