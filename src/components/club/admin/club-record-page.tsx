import "server-only";
import { notFound } from "next/navigation";
import type { requireClubPage } from "@/lib/club/enabled";
import type { ClubActor } from "@/lib/club/model";
import { clubRecordRef } from "@/lib/club/records";
import { clubWorkspace } from "@/lib/club/workspace";
import { ClubAdmin } from "./club-admin";
import type { AdminLook } from "./club-admin-frame";

type Feature = Awaited<ReturnType<typeof requireClubPage>>;
export type ClubAdminQuery = Partial<Record<"view" | "team" | "talk" | "play", string | string[]>>;

const text = (value: string | string[] | undefined) => (typeof value === "string" ? value : undefined);

/** The administration at one of its lists. The address names the list, a team, a conversation or a play to assign. */
export async function ClubAdminPage({
  actor,
  feature,
  searchParams,
  look,
}: {
  actor: ClubActor;
  feature: Feature;
  searchParams: Promise<ClubAdminQuery>;
  look?: Pick<AdminLook, "style" | "scheme">;
}) {
  const query = await searchParams;
  return (
    <ClubAdmin
      initial={await clubWorkspace(actor, "manage", feature)}
      initialView={text(query.view)}
      initialTeam={text(query.team)}
      initialTalk={text(query.talk)}
      initialPlayId={text(query.play)}
      timeZone={feature.timeZone}
      logo={feature.logo}
      loadedAt={new Date().getTime()}
      {...look}
    />
  );
}

/** One entry on its own page. */
export async function ClubRecordPage({
  actor,
  feature,
  params,
  look,
}: {
  actor: ClubActor;
  feature: Feature;
  params: Promise<{ kind: string; id: string }>;
  look?: Pick<AdminLook, "style" | "scheme">;
}) {
  const { kind, id } = await params;
  const detail = clubRecordRef(kind, id);
  if (!detail) notFound();
  const initial = await clubWorkspace(actor, "manage", feature);
  if (!initial[detail.kind].some(item => item.id === detail.id)) notFound();
  return (
    <ClubAdmin
      initial={initial}
      initialDetail={detail}
      timeZone={feature.timeZone}
      logo={feature.logo}
      loadedAt={new Date().getTime()}
      {...look}
    />
  );
}
