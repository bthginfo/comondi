import "server-only";
import { cache } from "react";
import { revalidateTag, unstable_cache } from "next/cache";
import { cookies } from "next/headers";
import { databaseCacheNamespace } from "@/lib/db";
import { getClubAppearance } from "./appearance";
import { DEFAULT_CLUB_APPEARANCE } from "./appearance-model";

const tag = "ws-club-entrance";
const entranceOf = async () => {
  const { theme, imageMode } = await getClubAppearance();
  return { theme, lines: imageMode === "default" };
};
// Bots probe /members all day. Without a session the colours come from the Data Cache and no request wakes the database.
const cachedEntrance = unstable_cache(entranceOf, ["ws-club-entrance-v1", databaseCacheNamespace], { tags: [tag] });

/** What anybody sees of the member area before signing in: the colours of the club and its field markings. */
export const clubEntrance = cache(async () => {
  const signedIn = (await cookies()).has("ws_club_session");
  return (signedIn ? entranceOf() : cachedEntrance()).catch(() => ({
    theme: DEFAULT_CLUB_APPEARANCE.theme,
    lines: true,
  }));
});

export function refreshClubEntrance() {
  revalidateTag(tag, { expire: 0 });
}
