import { redirect } from "next/navigation";

/** co:mondi sends no newsletter (retiredViews in src/lib/team/permissions.ts): the old address opens the start. */
export default function Page() {
  redirect("/admin");
}
