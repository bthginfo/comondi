import "server-only";
import { after } from "next/server";
import { getSettings } from "../db";
import type { WorkspacePushCategory } from "../workspace-push/model";

export type OwnerNotice = {
  category: WorkspacePushCategory;
  /** The CMS view that shows the entry. */
  view: "commerce" | "reservations" | "inquiries";
  subject: string;
  lines: string[];
};

/**
 * Tells the website owner about something new by push and by email to the recipient of the contact form. Runs after
 * the response and never fails the request. Customer details stay out of the message; they are in the CMS.
 */
export function notifyOwner(notice: OwnerNotice) {
  try {
    after(() => deliverOwnerNotice(notice));
  } catch {
    console.warn("[owner-notice] No request is running, the message was not sent.");
  }
}

async function deliverOwnerNotice({ category, view, subject, lines }: OwnerNotice) {
  try {
    // Loaded here, so public routes do not start with the mail and push code.
    const [{ notifyWorkspaceAccounts }, { sendReservationMail }, settings] = await Promise.all([
      import("../workspace-push/store"),
      import("../mail"),
      getSettings(),
    ]);
    await notifyWorkspaceAccounts("cms", ["cms-owner"], category);
    if (!settings.smtp.enabled || process.env.SMTP_ENABLED === "false" || !settings.smtp.to) return;
    const link = settings.siteUrl.replace(/\/$/u, "") + "/admin?view=" + view;
    await sendReservationMail({ to: settings.smtp.to, subject, text: lines.join("\n") + "\n\nIm CMS öffnen: " + link });
  } catch {
    console.warn("[owner-notice] The message to the website owner could not be sent.");
  }
}
