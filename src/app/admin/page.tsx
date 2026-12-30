import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { AdminApp, type AdminView } from "@/components/admin/admin-app";
import { WorkspaceAreaPreload } from "@/components/admin/workspace-areas";
import { canOpenWorkspace, workspaceHome } from "@/lib/team/permissions";
import { queryViews } from "@/lib/workspace-views";

const views: readonly string[] = queryViews;
/** One plain value of the address, short enough for an id. */
const text = (value: string | string[] | undefined) =>
  typeof value === "string" && value.length > 0 && value.length <= 500 ? value : undefined;

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<Record<"view" | "page" | "section" | "tab", string | string[] | undefined>>;
}) {
  const session = await getSession();
  if (!session?.role) redirect("/admin/login");
  const role = session.role;
  const query = await searchParams;
  const view = text(query.view);
  const requested =
    view && views.includes(view) && canOpenWorkspace(role, view) ? (view as AdminView) : workspaceHome(role);
  // /admin?view=editor&page=<id>&section=<id> opens that page at that section ("Bearbeiten" on the live page); the
  // workspace checks that the page exists in the draft.
  const editing = requested === "editor";
  return (
    <>
      {/* The area this address opens is fetched while the workspace loads its data. */}
      <WorkspaceAreaPreload view={requested} />
      <AdminApp
        initialView={requested}
        initialPageId={editing ? text(query.page) : undefined}
        initialSectionId={editing ? text(query.section) : undefined}
        initialSettingsTab={requested === "settings" ? text(query.tab) : undefined}
        role={role}
      />
    </>
  );
}
