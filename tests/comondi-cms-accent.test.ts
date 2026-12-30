import test from "node:test";
import assert from "node:assert/strict";
import content from "../src/data/content.json";
import { cmsBrand, contrast, deriveCmsAccent, hexToOklch, normalizeHex } from "../src/lib/cms-accent";
import type { SiteConfig } from "../src/lib/types";

// Since 1.61 the CMS wears two colours of the website: its dark one as frame, its accent on the button that publishes.
// For co:mondi that is the navy of the space scene and the pink of the buttons and highlights.
test("the CMS of co:mondi has a navy frame and publishes in the pink brand accent", () => {
  const config = content.config as unknown as SiteConfig;
  const brand = cmsBrand(config);
  const pink = config.theme.palettes?.[1]?.accent ?? config.theme.accent;
  assert.equal(brand.accent, pink);
  const { source, light, dark } = deriveCmsAccent(brand);
  assert.equal(source, "brand");
  assert.equal(light.live, normalizeHex(pink), "the publish button carries the accent unchanged");
  assert.ok(hexToOklch(light.ground).l < 0.3, "the frame stays dark");
  const hue = hexToOklch(pink).h;
  for (const [scheme, tokens] of Object.entries({ light, dark })) {
    const own = hexToOklch(tokens.accentText).h;
    assert.ok(Math.abs(own - hue) < 12, `${scheme}: selection and links stay pink (${own} close to ${hue})`);
    // Accent text also sits on the tint: current tab, badges, selected rows.
    assert.ok(contrast(tokens.accentText, tokens.tint) >= 4.5, `${scheme}: accent text reads on selected rows`);
  }
});
