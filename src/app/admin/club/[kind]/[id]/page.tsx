import { ClubRecordPage } from "@/components/club/admin/club-record-page";
import { adminMetadata } from "@/lib/admin-i18n/server";
import { ownerClubActor } from "@/lib/club/auth";
import { requireClubPage } from "@/lib/club/enabled";
import { clubLookInCms } from "@/lib/club/look";
import { requireOwnerPage } from "@/lib/team/owner-page";

export function generateMetadata() {
  return adminMetadata("/admin/club");
}

export default async function Page({ params }: { params: Promise<{ kind: string; id: string }> }) {
  const feature = await requireClubPage();
  await requireOwnerPage();
  return <ClubRecordPage actor={ownerClubActor()} feature={feature} params={params} look={await clubLookInCms()} />;
}
