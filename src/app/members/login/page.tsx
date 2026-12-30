import { redirect } from "next/navigation";
import { MemberAuth } from "@/components/club/member/member-auth";
import { clubSession } from "@/lib/club/auth";
import { requireClubPage } from "@/lib/club/enabled";
import { clubEntrance } from "@/lib/club/entrance";

export default async function Page() {
  const [{ brandName, logo }, entrance] = await Promise.all([requireClubPage(), clubEntrance()]);
  if (await clubSession()) redirect("/members");
  return <MemberAuth mode="login" brandName={brandName} logo={logo} {...entrance} />;
}
