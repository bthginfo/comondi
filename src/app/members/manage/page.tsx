import { notFound, redirect } from "next/navigation";
import { ClubAdminPage, type ClubAdminQuery } from "@/components/club/admin/club-record-page";
import { clubSession } from "@/lib/club/auth";
import { clubManager } from "@/lib/club/data";
import { requireClubPage } from "@/lib/club/enabled";

export default async function Page({ searchParams }: { searchParams: Promise<ClubAdminQuery> }) {
  const feature = await requireClubPage();
  const actor = await clubSession();
  if (!actor) redirect("/members/login");
  if (!clubManager(actor)) notFound();
  return <ClubAdminPage actor={actor} feature={feature} searchParams={searchParams} />;
}
