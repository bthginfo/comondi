import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import content from "../src/data/content.json";
import { comondiOrdinaryWords, comondiSamples, comondiWords } from "../src/components/admin/comondi-library";
import { isSampleText, samplesInSection, sampleSection } from "../src/components/admin/section-samples";
import { itemLimit } from "../src/components/admin/section-capabilities";
import {
  comondiPlanetLabels,
  comondiSectionGuides,
  comondiSectionKinds,
  isComondiSection,
} from "../src/lib/comondi-sections";
import { adminWorkspaceEnglish } from "../src/lib/admin-i18n/workspace.en";
import { sectionKind } from "../src/lib/section-kinds";
import { SECTION_TYPES, type WebsiteContent } from "../src/lib/types";

const types = SECTION_TYPES.filter(isComondiSection);

test("every co:mondi section stands in the library with its name, its use and texts that say what belongs there", () => {
  assert.equal(types.length, 30);
  assert.deepEqual(Object.keys(comondiWords).sort(), [...types].sort());
  assert.deepEqual(Object.keys(comondiSamples).sort(), [...types].sort());
  assert.equal(new Set(types.map(type => comondiWords[type].name)).size, types.length, "every name once");
  for (const type of types) {
    const { name, use, find, ratio } = comondiWords[type];
    assert(name.length <= 28 && use.endsWith(".") && find && ratio > 0, type);
    assert.equal(sectionKind(type), comondiSectionKinds[type]);
    const { content: sample } = sampleSection(type);
    assert(sample.heading, `${type} arrives with a heading`);
    const guide = comondiSectionGuides[type];
    const items = sample.items ?? [];
    assert(items.length <= itemLimit(type), `${type}: ${items.length} entries`);
    if (!guide) continue;
    // Nothing is filled in that the section does not show.
    for (const field of ["subheading", "text", "quote", "attribution", "caption"] as const)
      if (guide.section[field] === null) assert(!comondiSamples[type][field], `${type}: ${field}`);
    if (guide.section.primary === null) assert(!sample.primaryLabel, `${type}: button`);
    for (const item of items)
      for (const [field, name] of Object.entries(guide.item ?? {}))
        if (name === null)
          assert(
            !(item[field as keyof typeof item] as string | string[] | undefined)?.length,
            `${type}: ${field} of an entry`,
          );
  }
});

test("a new section is recognised as a sample, the texts of the website are not", () => {
  for (const type of types)
    if (type !== "comondi-proof") assert(samplesInSection(sampleSection(type)) > 0, `${type} is reported`);
  for (const word of comondiOrdinaryWords) assert.equal(isSampleText(word), false, word);
  for (const page of (content as unknown as WebsiteContent).pages)
    for (const section of page.sections)
      assert.equal(samplesInSection(section), 0, `${page.title}: ${section.name} counts as unfinished`);
});

test("everything co:mondi adds to the CMS has an English text", () => {
  const english: Record<string, string> = Object.assign({}, ...[...adminWorkspaceEnglish].reverse());
  const german = new Set<string>([...Object.values(comondiSectionKinds), ...Object.values(comondiPlanetLabels)]);
  for (const type of types) {
    const { name, use, find } = comondiWords[type];
    [name, use, find].forEach(text => german.add(text));
    const guide = comondiSectionGuides[type];
    if (!guide) continue;
    german.add(guide.hint);
    for (const name of [...Object.values(guide.section), ...Object.values(guide.item ?? {})])
      if (name) german.add(name);
  }
  for (const file of ["comondi-section-fields.tsx", "design/comondi-motion.tsx", "design/logo-topic.tsx"])
    for (const [, text] of readFileSync(`src/components/admin/${file}`, "utf8").matchAll(/\bt\(\s*"([^"]+)"/g))
      german.add(text);
  for (const file of readdirSync("src/components/site/comondi").filter(name => name.endsWith(".tsx")))
    for (const [, text] of readFileSync(`src/components/site/comondi/${file}`, "utf8").matchAll(
      /derivedFrom\(\s*(?:props\.)?editable,\s*["`]([^"`]+)["`]/g,
    ))
      german.add(text);
  assert.deepEqual(
    [...german].filter(text => !(text in english)),
    [],
  );
});
