import { redirect } from "next/navigation";

/** co:mondi works without the "Vorlagen" area (retiredViews in admin-app.tsx): the old address opens the overview. */
export default function TemplatesPage() {
  redirect("/admin");
}
