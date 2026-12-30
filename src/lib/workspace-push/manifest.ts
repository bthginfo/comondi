import { workspaceAppPath, type WorkspaceAppScope } from "./model";
import { brandIconPath, brandIconVersion } from "./branding";

export function workspaceManifest(
  scope: WorkspaceAppScope,
  brandName: string,
  language: "de" | "en" = "en",
  version?: string,
  /** The CMS brings the colours of its frame (src/lib/server/cms-appearance.ts). */
  colors: { theme: string; background: string } = {
    theme: scope === "cms" ? "#1b1e24" : "#112d25",
    background: scope === "cms" ? "#fdfdfd" : "#f3f4ef",
  },
) {
  const path = workspaceAppPath(scope);
  const area = scope === "cms" ? "CMS" : language === "de" ? "Mitglieder" : "Members";
  const prefix = "/workspace-app/" + scope + "-";
  return {
    id: path,
    name: brandName + " · " + area,
    short_name: scope === "cms" ? "CMS" : area,
    start_url: path + "?source=app",
    scope: path,
    display: "standalone",
    orientation: "any",
    lang: language,
    theme_color: colors.theme,
    background_color: colors.background,
    icons: [
      {
        src: version ? brandIconPath(scope, "192", version) : prefix + "192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: version ? brandIconPath(scope, "512", version) : prefix + "512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: version ? brandIconPath(scope, "maskable", version) : prefix + "maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}

export async function manifestResponse(
  scope: WorkspaceAppScope,
  brandName: string,
  language: "de" | "en",
  colors?: { theme: string; background: string },
) {
  const manifest = workspaceManifest(scope, brandName, language, await brandIconVersion(scope), colors);
  return new Response(JSON.stringify(manifest), {
    headers: { "Content-Type": "application/manifest+json; charset=utf-8", "Cache-Control": "no-cache" },
  });
}
