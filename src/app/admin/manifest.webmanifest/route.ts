import { cmsAppearance } from "@/lib/server/cms-appearance";
import { studioLanguage } from "@/lib/site-languages";
import { manifestResponse } from "@/lib/workspace-push/manifest";

export async function GET() {
  const { config, ground, sheet } = await cmsAppearance();
  return manifestResponse("cms", config?.name ?? "Website", config ? studioLanguage(config) : "en", {
    theme: ground.light,
    background: sheet.light,
  });
}
