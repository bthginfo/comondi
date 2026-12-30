import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

// The control imports its stylesheet; Node only needs the class names of the module.
createRequire(import.meta.url).extensions[".css"] = module => {
  module.exports = new Proxy({}, { get: (_, name) => (name === "__esModule" ? false : String(name)) });
};

// On a phone two buttons and the way back share one line. An older stylesheet took the words and the symbol away there,
// and the save button was an empty grey square. The longer words go; what is left still says what the button does.
test("on a phone neither the button to save nor the one to publish is ever empty", async () => {
  const { PublishControl } = await import("../src/components/admin/workspace-frame");
  const html = renderToStaticMarkup(
    createElement(PublishControl, {
      status: { kind: "waiting", count: 3, unsaved: 2 },
      onSave: () => {},
      onPublish: () => {},
    }),
  );
  const buttons = [...html.matchAll(/<button[^>]*>.*?<\/button>/gs)].map(match => match[0]);
  assert.equal(buttons.length, 2);
  const [save, publish] = buttons;
  assert.match(save, /<span>2 Änderungen<\/span><strong>Sichern<\/strong>/);
  assert.match(publish, /aria-label="Veröffentlichen, 3 Änderungen"/);
  const without = (button: string) => button.replace(/<span[^>]*>.*?<\/span>/gs, "");
  assert.match(without(save), /<strong>Sichern<\/strong>/);
  assert.match(without(publish), /<svg[\s\S]*<b>3<\/b>/);

  // A phone hides the words in <span>, or the arrow in front of them, never both of one button.
  for (const file of ["editor/editor.module.css", "design/design.module.css"]) {
    const css = readFileSync(`src/components/admin/${file}`, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const hidden = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter(([, selector, body]) => selector.includes("publish-state") && /display:\s*none/.test(body))
      .flatMap(([, selector]) => selector.split(/,(?![^(]*\))/));
    const arrow = '.design[data-phone] [data-help="publish-state"] > button:only-child > svg';
    for (const selector of hidden.map(selector => selector.trim()))
      if (selector !== arrow) assert.match(selector, /> span$/, `${file}: ${selector}`);
    if (!hidden.some(selector => selector.trim() === arrow)) continue;
    // Where a button stands alone and has its words, the arrow goes; on the narrowest screens they change places.
    const words = arrow.replace("> svg", "> span");
    const narrow = css.slice(css.indexOf("@media (max-width: 359px)"));
    assert.ok(!css.slice(0, css.indexOf("@media (max-width: 359px)")).includes(words), `${file}: words stay`);
    assert.ok(narrow.includes(`${arrow} {\n    display: block;`) && narrow.includes(`${words} {\n    display: none;`));
  }
});

test("without a change the control only says that the website is online, and saving can be seen", async () => {
  const { PublishControl } = await import("../src/components/admin/workspace-frame");
  const render = (props: Parameters<typeof PublishControl>[0]) =>
    renderToStaticMarkup(createElement(PublishControl, props));
  const online = render({ status: { kind: "online" }, onSave: () => {}, onPublish: () => {} });
  assert.doesNotMatch(online, /<button/);
  assert.match(online, /Online/);
  const saving = render({ status: { kind: "saving", count: 1 }, onSave: () => {}, onPublish: () => {} });
  assert.match(saving, /Wird gesichert …/);
  assert.match(saving, /<button[^>]*disabled=""[^>]*aria-label="Veröffentlichen, 1 Änderung"/);
  // Without the right to publish the state is told and nothing can be pressed for it.
  const editor = render({ status: { kind: "waiting", count: 2, unsaved: 0 }, onSave: () => {} });
  assert.doesNotMatch(editor, /<button/);
  assert.match(editor, /2 Änderungen bereit/);
});
