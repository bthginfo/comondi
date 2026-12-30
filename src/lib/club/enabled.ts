import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { getDraftConfig } from "@/lib/db";
import { CLUB_TIME_ZONE } from "./clock";

export const clubFeatures = cache(async () => {
  const config = await getDraftConfig();
  const enabled = config.modules?.clubManagement?.enabled === true;
  return {
    enabled,
    coachStudio: enabled && config.modules?.coachStudio?.enabled === true,
    brandName: config.name || "Website",
    /** The club's own clock: every date in the member area and the club administration follows it. */
    timeZone: config.modules?.clubManagement?.timeZone || CLUB_TIME_ZONE,
    /** The logo of the website is the crest of the member area. */
    logo: config.theme?.logo?.url || undefined,
  };
});

export async function requireClubPage(tactics = false) {
  const feature = await clubFeatures();
  if (!feature.enabled || (tactics && !feature.coachStudio)) notFound();
  return feature;
}
