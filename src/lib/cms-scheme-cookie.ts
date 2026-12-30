/**
 * Light or dark for the workspace in this browser. The choice lives in the browser's storage (cms-scheme.tsx); this
 * cookie is its copy for the server, so the first picture of the workspace already has the right colours.
 */
export const CMS_SCHEME_COOKIE = "ws_admin_scheme";

export const parseCmsScheme = (value: string | undefined): "auto" | "light" | "dark" =>
  value === "light" || value === "dark" ? value : "auto";
