import { redirect } from "next/navigation";

/** co:mondi works without the newsletter (retiredViews in admin-app.tsx): the old address opens the overview. */
export default function NewsletterPage() {
  redirect("/admin");
}
