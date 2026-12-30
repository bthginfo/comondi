import { redirect } from "next/navigation";

/** co:mondi works without the "Vorlagen" area (retiredViews in src/lib/team/permissions.ts): the old address opens the start. */
export default function Page() {
  redirect("/admin");
}
