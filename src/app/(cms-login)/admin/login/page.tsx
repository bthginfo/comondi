import { adminMetadata } from "@/lib/admin-i18n/server";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { AdminLogin } from "@/components/admin/admin-login";
import { staffLogin } from "@/lib/team/model";
import { cmsAppearance, signInScene } from "@/lib/server/cms-appearance";
import { consentReturnPath } from "@/lib/agents/oauth";
import { databaseReadOnly } from "@/lib/db";
import { CMS_SCHEME_COOKIE, parseCmsScheme } from "@/lib/cms-scheme-cookie";
import { cookies } from "next/headers";

export function generateMetadata() {
  return adminMetadata("/admin/login");
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ konto?: string | string[]; next?: string | string[] }>;
}) {
  const query = await searchParams;
  // Only the consent page of an agent connection may be the way back (docs/mcp-agent-access.md); no open redirect.
  const returnTo = consentReturnPath(Array.isArray(query.next) ? query.next[0] : query.next) ?? undefined;
  if (await getSession()) redirect(returnTo ?? "/admin");
  const [{ config, style }, scene, store] = await Promise.all([cmsAppearance(), signInScene(), cookies()]);
  const login = staffLogin.safeParse(query.konto);
  return (
    <AdminLogin
      siteName={config?.name}
      accentStyle={style}
      scene={scene}
      scheme={parseCmsScheme(store.get(CMS_SCHEME_COOKIE)?.value)}
      teamLogin={login.success ? login.data : undefined}
      returnTo={returnTo}
      unavailable={databaseReadOnly()}
    />
  );
}
