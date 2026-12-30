import { AdminLanguageProvider } from "@/components/admin/admin-language-provider";
import { cmsMetadata, readAdminLanguagePreferences } from "@/lib/admin-i18n/server";
import { WorkspaceOpeningProvider } from "@/components/admin/workspace-opening";
import { cmsAppearance, cmsViewport, workspaceOpening } from "@/lib/server/cms-appearance";
import { WorkspaceWorkerRegistration } from "@/components/workspace-app/worker-registration";
import "../../styles/admin.css";
import "../../styles/blog-admin.css";
import "../../styles/canvas-editor.css";
import "../../styles/admin-refinements.css";
import "../../styles/cms-collections.css";
import "../../styles/guided-tour.css";
import "../../styles/cms-saas.css";
import "../../styles/team.css";
import "../../styles/hospitality-admin.css";
import "../../styles/cms-glass.css";
import "../cms-font";
export function generateMetadata() {
  return cmsMetadata("/admin");
}
export const generateViewport = cmsViewport;
export const dynamic = "force-dynamic";
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const [{ workspaceLanguage, preferredLanguage }, { style }, opening] = await Promise.all([
    readAdminLanguagePreferences(),
    cmsAppearance(),
    workspaceOpening(),
  ]);
  return (
    <AdminLanguageProvider initialWorkspaceLanguage={workspaceLanguage} initialPreferredLanguage={preferredLanguage}>
      <WorkspaceWorkerRegistration scope="cms" />
      {/* Colours and title type of the website, also for the moment before the workspace has its draft. */}
      <div style={{ display: "contents", ...(opening?.style ?? style) }}>
        <WorkspaceOpeningProvider value={opening?.frame ?? null}>{children}</WorkspaceOpeningProvider>
      </div>
    </AdminLanguageProvider>
  );
}
