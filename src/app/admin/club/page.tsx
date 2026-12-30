import { ClubAdminPage, type ClubAdminQuery } from "@/components/club/admin/club-record-page";
import { adminMetadata } from "@/lib/admin-i18n/server";
import { ownerClubActor } from "@/lib/club/auth";
import { requireClubPage } from "@/lib/club/enabled";
import { clubLookInCms } from "@/lib/club/look";
import { requireOwnerPage } from "@/lib/team/owner-page";

export function generateMetadata() {
  return adminMetadata("/admin/club");
}

export default async function Page({ searchParams }: { searchParams: Promise<ClubAdminQuery> }) {
  const feature = await requireClubPage();
  await requireOwnerPage();
  return (
    <ClubAdminPage
      actor={ownerClubActor()}
      feature={feature}
      searchParams={searchParams}
      look={await clubLookInCms()}
    />
  );
}
