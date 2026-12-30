// Content-Security-Policy of the CMS (/admin) and the members area (/members): scripts run only with the nonce of
// their request. src/proxy.ts sends the policy; Next.js reads the nonce from the request header and puts it on its
// own script tags. 'strict-dynamic' lets those scripts load their chunks, 'self' serves browsers without it.
// Styles are not restricted: the editor and the studios set inline styles.

/** 128 random bits, base64. */
export function createNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
}

export function workspaceContentSecurityPolicy(nonce: string, development = false): string {
  return [
    // React rebuilds server error stacks with eval in development only.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ""}`,
    // The service worker of the installable app and the PDF preview's worker are files of this origin. The video
    // export of the Social Studio (mediabunny) starts helper workers from blob: addresses, for example for clips
    // with transparency; only a script that already runs with the nonce can create one.
    "worker-src 'self' blob:",
    "base-uri 'self'",
    "object-src 'none'",
    // co:mondi: forms of the CMS and the members area only post to this origin.
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}
