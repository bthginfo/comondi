// Plain helpers shared with the browser tracker. Kept free of zod so public pages do not download the schema library.
export function safeAnalyticsPath(input: string) {
  try {
    const url = new URL(input, "https://analytics.invalid");
    const p = decodeURIComponent(url.pathname);
    if (
      url.origin !== "https://analytics.invalid" ||
      p.length > 240 ||
      !/^\/[a-zA-Z0-9/_\-äöüÄÖÜß.]*$/.test(p) ||
      /(?:^|\/)(?:admin|api|_next|portal|kundenportal|login|logout|anmelden|abmelden|zugang|auth|account|checkout|freigabe|warenkorb|cart|reset|passwort|verify|magic|token|demo|studio-embed)(?:\/|$)/i.test(
        p,
      ) ||
      /[a-f0-9]{24,}/i.test(p)
    )
      return null;
    return p.replace(/\/+$/, "") || "/";
  } catch {
    return null;
  }
}
export function cleanDimension(value: string, max = 100) {
  if (/@|\d{7,}|[a-f0-9]{24,}/i.test(value)) return "";
  return value
    .normalize("NFKC")
    .replace(/[^a-zA-Z0-9 _.:/-]/g, "")
    .trim()
    .slice(0, max);
}
export function sourceHostname(value: string, ownHost: string) {
  try {
    const host = new URL(value).hostname.toLowerCase();
    return host === ownHost ? "direkt" : host.slice(0, 120);
  } catch {
    return "direkt";
  }
}
