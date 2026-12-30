// A preview shows the website in the size of another screen, inside the CMS. The page asks the browser window for its
// size in two ways: with viewport units (100svh, 4vw) and with media queries (max-width: 760px). Both would answer with
// the size of the CMS window. This file gives every element with data-cms-view its own answer: next to each public rule
// of that kind it adds a copy that counts inside previews only, with the size of the shown device. The website itself,
// its stylesheets on the server and the public page stay as they are.

export type PreviewScreen = "desktop" | "tablet" | "mobile";

/** The screens a preview stands for. Heights are what is visible of a page at first sight, not the page height. */
export const previewScreens: Record<PreviewScreen, { width: number; height: number }> = {
  desktop: { width: 1440, height: 900 },
  tablet: { width: 768, height: 1024 },
  mobile: { width: 390, height: 844 },
};

/** Attributes and custom properties of an element that holds a preview. `width` overrides the device width. */
export function previewView(screen: PreviewScreen, width = previewScreens[screen].width) {
  return {
    "data-cms-view": screen,
    style: {
      "--cms-view-w": `${width / 100}px`,
      "--cms-view-h": `${previewScreens[screen].height / 100}px`,
    } as Record<`--${string}`, string>,
  };
}

const viewportUnit = /(-?(?:\d+\.?\d*|\.\d+))[sdl]?(vw|vh|vi|vb|vmin|vmax)\b/gi;
const hasViewportUnit = (text: string) => text.search(viewportUnit) >= 0;
const unitValue: Record<string, string> = {
  vw: "var(--cms-view-w)",
  vi: "var(--cms-view-w)",
  vh: "var(--cms-view-h)",
  vb: "var(--cms-view-h)",
  vmin: "min(var(--cms-view-w), var(--cms-view-h))",
  vmax: "max(var(--cms-view-w), var(--cms-view-h))",
};

/** 100svh → calc(100 * var(--cms-view-h)) */
export function previewUnits(value: string) {
  return value.replace(
    viewportUnit,
    (_match, amount: string, unit: string) => `calc(${amount} * ${unitValue[unit.toLowerCase()]})`,
  );
}

/** Splits at a separator outside brackets and quotes: selector lists, media queries, declarations. */
export function splitTopLevel(text: string, separator: "," | ";" | " and ") {
  const parts: string[] = [];
  let depth = 0,
    quote = "",
    start = 0;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (char === "\\") {
      index++;
      continue;
    }
    if (quote) {
      if (char === quote) quote = "";
      continue;
    }
    if (char === '"' || char === "'") quote = char;
    else if (char === "(" || char === "[") depth++;
    else if (char === ")" || char === "]") depth--;
    else if (!depth && text.startsWith(separator, index)) {
      parts.push(text.slice(start, index));
      index += separator.length - 1;
      start = index + 1;
    }
  }
  parts.push(text.slice(start));
  return parts.map(part => part.trim()).filter(Boolean);
}

const inside = ":where([data-cms-view])";
const outside = ":not(:where([data-cms-view] *))";

/** The same selector, only for elements inside a preview. The weight of the rule stays the same. */
export const insidePreview = (selector: string) =>
  splitTopLevel(selector, ",")
    .map(part => `${inside} ${part}`)
    .join(", ");

/** The same selector without the elements of previews; the exclusion goes before a pseudo-element. */
export const outsidePreview = (selector: string) =>
  splitTopLevel(selector, ",")
    .map(part => {
      const pseudo =
        /::[\w-]+(?:\([^)]*\))?(?::[\w-]+(?:\([^)]*\))?)*$|:(?:before|after|first-line|first-letter)$/.exec(part);
      return pseudo ? part.slice(0, pseudo.index) + outside + pseudo[0] : part + outside;
    })
    .join(", ");

export type PreviewQuery = { container: string; media: string };
const sizeFeature = /(?:^|[(\s<>=])(?:(?:min|max)-)?(?:device-)?(width|height|aspect-ratio|inline-size)\b|orientation/;

/**
 * What a media query means inside a preview: the width becomes a container condition, the height is answered with the
 * height of the shown screens, everything else (motion, pointer, print) still asks the browser. Returns null when the
 * query does not depend on the window size; a query no preview can fulfil is left out.
 */
export function previewQueries(media: string): PreviewQuery[] | null {
  if (!sizeFeature.test(media)) return null;
  const result: PreviewQuery[] = [];
  for (const query of splitTopLevel(media, ",")) {
    const widths: string[] = [],
      rest: string[] = [];
    let possible = true;
    for (const feature of splitTopLevel(query.replace(/\s+/g, " "), " and ")) {
      if (!sizeFeature.test(feature)) rest.push(feature);
      else if (/orientation/.test(feature))
        widths.push(/landscape/.test(feature) ? "(min-width: 1000px)" : "(max-width: 999px)");
      else if (/aspect-ratio/.test(feature)) possible = false;
      else if (/height/.test(feature)) {
        const size = lengthOf(feature);
        // The three screens are 844 to 1024 px high; the desktop height decides between them.
        const fits = /max-height|height\s*<|>\s*=?\s*height/.test(feature) ? size >= 900 : size <= 900;
        if (!fits) possible = false;
      } else widths.push(feature.replace(/device-width/g, "width"));
    }
    if (possible) result.push({ container: widths.join(" and "), media: rest.join(" and ") });
  }
  return result;
}
function lengthOf(feature: string) {
  const match = /(\d+\.?\d*|\.\d+)(px|r?em)?/.exec(feature);
  return match ? Number(match[1]) * (match[2] && match[2] !== "px" ? 16 : 1) : 0;
}

const workspaceSelector = /\.cms-|\.cm-|data-cms-|(?:^|[\s,(])(?:html|body|:root)\b/;
const viewportDeclarations = (declarations: string) =>
  splitTopLevel(declarations, ";").filter(hasViewportUnit).map(previewUnits).join("; ");

const isStyleRule = (rule: CSSRule): rule is CSSStyleRule => "selectorText" in rule && "style" in rule;
const isGroup = (rule: CSSRule): rule is CSSGroupingRule => "cssRules" in rule && "insertRule" in rule;
const isMedia = (rule: CSSRule): rule is CSSMediaRule => "media" in rule && isGroup(rule);
/** "@container ws-site (max-width: 700px)" of a grouping rule. */
const prelude = (rule: CSSRule) => rule.cssText.slice(0, rule.cssText.indexOf("{")).trim();

/** The rules of a media query, written for the inside of a preview. */
function copyForPreview(rules: CSSRuleList): string {
  let text = "";
  for (const rule of rules) {
    if (isStyleRule(rule)) {
      if (!workspaceSelector.test(rule.selectorText))
        text += `${insidePreview(rule.selectorText)} { ${previewUnits(rule.style.cssText)} }\n`;
    } else if (isGroup(rule)) {
      const inner = copyForPreview(rule.cssRules);
      if (inner) text += `${prelude(rule)} { ${inner} }\n`;
    }
  }
  return text;
}
function leaveOutPreviews(rules: CSSRuleList) {
  for (const rule of rules) {
    if (isStyleRule(rule)) {
      if (!workspaceSelector.test(rule.selectorText) && !rule.selectorText.includes(outside))
        rule.selectorText = outsidePreview(rule.selectorText);
    } else if (isGroup(rule)) leaveOutPreviews(rule.cssRules);
  }
}

function adapt(owner: CSSStyleSheet | CSSGroupingRule) {
  const rules = owner.cssRules;
  // From the end, so an added rule never moves one that is still to come.
  for (let index = rules.length - 1; index >= 0; index--) {
    const rule = rules[index];
    try {
      if (isStyleRule(rule)) {
        const text = rule.style.cssText;
        if (!hasViewportUnit(text) || workspaceSelector.test(rule.selectorText)) continue;
        const own = viewportDeclarations(text);
        if (own) owner.insertRule(`${insidePreview(rule.selectorText)} { ${own} }`, index + 1);
      } else if (isMedia(rule)) {
        const queries = previewQueries(rule.media.mediaText);
        if (!queries) {
          adapt(rule);
          continue;
        }
        const copy = copyForPreview(rule.cssRules);
        if (!copy) continue;
        leaveOutPreviews(rule.cssRules);
        for (const query of queries.reverse()) {
          const sized = query.container ? `@container cms-view ${query.container} { ${copy} }` : copy;
          // Without any condition left the rules would have to be added one by one; "all" keeps them together.
          owner.insertRule(`@media ${query.media || "all"} { ${sized} }`, index + 1);
        }
      } else if (isGroup(rule)) adapt(rule);
    } catch {
      // A selector this browser cannot read back stays as the page has it.
    }
  }
}

const adapted = new WeakSet<CSSStyleSheet>();
function adaptStylesheets(document: Document) {
  for (const sheet of document.styleSheets) {
    if (adapted.has(sheet)) continue;
    try {
      // Throws for stylesheets of other origins and while a stylesheet is still loading.
      if (!sheet.cssRules.length) continue;
      adapted.add(sheet);
      adapt(sheet);
    } catch {
      continue;
    }
  }
}

let watching = false;
/**
 * Call before the first preview is shown. Stylesheets that arrive later (a design that loads with its first page, a
 * section with its own file) are adapted when they are there.
 */
export function preparePreviewViewport() {
  if (typeof document === "undefined") return;
  adaptStylesheets(document);
  if (watching) return;
  watching = true;
  let waiting = 0;
  const soon = () => {
    window.clearTimeout(waiting);
    waiting = window.setTimeout(() => adaptStylesheets(document), 0);
  };
  new MutationObserver(soon).observe(document.head, { childList: true });
  // A linked stylesheet has its rules only after loading; "load" does not bubble, so it is caught on the way down.
  document.head.addEventListener("load", soon, true);
}
