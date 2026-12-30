import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { AdminLanguageProvider } from "@/components/admin/admin-language-provider";
import { ClubSchemeProvider } from "@/components/club/club-scheme";
import { readAdminLanguagePreferences } from "@/lib/admin-i18n/server";
import { WorkspaceWorkerRegistration } from "@/components/workspace-app/worker-registration";
import { requireClubPage } from "@/lib/club/enabled";
import { clubEntrance } from "@/lib/club/entrance";
import { clubPalette } from "@/lib/club/palette";
import { CLUB_SCHEME_COOKIE, parseClubScheme } from "@/lib/club/scheme";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const [{ brandName }, { workspaceLanguage }] = await Promise.all([requireClubPage(), readAdminLanguagePreferences()]);
  return {
    title: brandName + (workspaceLanguage === "en" ? " member area" : " Mitgliederbereich"),
    robots: { index: false, follow: false },
    manifest: "/members/manifest.webmanifest",
    appleWebApp: { capable: true, title: brandName, statusBarStyle: "default" },
    icons: { icon: "/workspace-branding/favicon-32.png", apple: "/workspace-branding/member-180.png" },
  };
}

const chosenScheme = async () => parseClubScheme((await cookies()).get(CLUB_SCHEME_COOKIE)?.value);

/**
 * The bars around the page continue the stage and the page reaches under a notch. While somebody types, the page gets
 * smaller instead of disappearing behind the keyboard, so the line for a message stays in reach.
 */
export async function generateViewport(): Promise<Viewport> {
  const [{ theme }, scheme] = await Promise.all([clubEntrance(), chosenScheme()]);
  const { light, dark } = clubPalette(theme);
  return {
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover",
    interactiveWidget: "resizes-content",
    themeColor: [
      { media: "(prefers-color-scheme: light)", color: (scheme === "dark" ? dark : light).stage },
      { media: "(prefers-color-scheme: dark)", color: (scheme === "light" ? light : dark).stage },
    ],
  };
}

export default async function MembersLayout({ children }: { children: React.ReactNode }) {
  await requireClubPage();
  const [language, scheme] = await Promise.all([readAdminLanguagePreferences(), chosenScheme()]);
  return (
    <AdminLanguageProvider
      scope="members"
      initialWorkspaceLanguage={language.workspaceLanguage}
      initialPreferredLanguage={language.preferredLanguage}
    >
      <WorkspaceWorkerRegistration scope="member" />
      <ClubSchemeProvider initial={scheme}>{children}</ClubSchemeProvider>
    </AdminLanguageProvider>
  );
}
