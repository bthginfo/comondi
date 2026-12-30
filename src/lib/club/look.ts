import "server-only";
import { cookies } from "next/headers";
import { cmsBrand, deriveCmsAccent } from "@/lib/cms-accent";
import { CMS_SCHEME_COOKIE, parseCmsScheme } from "@/lib/cms-scheme-cookie";
import { getDraftConfig } from "@/lib/db";
import { clubPaletteFromCms, clubPaletteVariables } from "./palette";

/**
 * The club administration has two homes. Inside the CMS it wears the colours of the website and follows the light or
 * dark of the CMS; inside the member area it keeps the colours of the club (memberThemeStyle in member-appearance.tsx).
 */
export async function clubLookInCms() {
  const [config, store] = await Promise.all([getDraftConfig(), cookies()]);
  return {
    style: clubPaletteVariables(clubPaletteFromCms(deriveCmsAccent(cmsBrand(config)))),
    scheme: parseCmsScheme(store.get(CMS_SCHEME_COOKIE)?.value),
  };
}
