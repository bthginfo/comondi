import { MemberAuth } from "@/components/club/member/member-auth";
import { requireClubPage } from "@/lib/club/enabled";
import { clubEntrance } from "@/lib/club/entrance";

export default async function Page() {
  const [{ brandName, logo }, entrance] = await Promise.all([requireClubPage(), clubEntrance()]);
  return <MemberAuth mode="join" brandName={brandName} logo={logo} {...entrance} />;
}
