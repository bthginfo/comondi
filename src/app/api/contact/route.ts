import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { handler, ipKey, json, readJson, sameOrigin } from "@/lib/http";
import { AppError, rateLimit, setRecord, updateExistingRecord } from "@/lib/db";
import { inquirySchema } from "@/lib/validation";
import { isRepeatedContact } from "@/lib/contact-limits";
import { mailEnabled, notifyInquiry } from "@/lib/mail";
import { cachedSettings } from "@/lib/settings-cache";
import type { Inquiry } from "@/lib/types";
import { outcomeProof } from "@/lib/server/analytics/outcome-proof";
import { publishedContent } from "@/lib/content";
import { notifyWorkspaceAccounts } from "@/lib/workspace-push/store";

export const runtime = "nodejs";
export const maxDuration = 30;
/**
 * The page the message was sent from, so the inbox can show what the person was looking at. Browsers name it within the
 * website itself (Referrer-Policy strict-origin-when-cross-origin); the path only, never the query.
 */
function sentFrom(request: Request) {
  try {
    const referrer = new URL(request.headers.get("referer") ?? "");
    const path = decodeURI(referrer.pathname);
    return referrer.origin === request.headers.get("origin") && path.length <= 200 ? path : undefined;
  } catch {
    return undefined;
  }
}
export const POST = handler(async (request: Request) => {
  sameOrigin(request);
  const body = await readJson(request, 20000);
  if (body && typeof body === "object" && "website" in body && body.website) return json({ ok: true });
  // Nobody fills in name, email, message and consent in under 1.5 s: such posts are dropped silently, like the honeypot.
  if (
    body &&
    typeof body === "object" &&
    "elapsedMs" in body &&
    typeof body.elapsedMs === "number" &&
    body.elapsedMs >= 0 &&
    body.elapsedMs < 1500
  )
    return json({ ok: true });
  const data = inquirySchema.parse(body);
  await rateLimit(ipKey(request, "contact"), 5, 15 * 60);
  const now = new Date().toISOString();
  const settings = await cachedSettings();
  if (data.kind === "partnership" && !(await publishedContent()).config.modules?.creator?.enabled)
    throw new AppError("Das Kooperationsformular ist derzeit nicht verfügbar.", 404);
  const inquiry: Inquiry = {
    id: randomUUID(),
    name: data.name,
    email: data.email,
    phone: data.phone,
    subject: data.kind === "partnership" ? "Kooperation · " + data.subject : data.subject,
    kind: data.kind,
    message: data.message,
    createdAt: now,
    status: "new",
    note: "",
    consentAt: now,
    page: sentFrom(request),
    emailStatus: mailEnabled(settings.smtp) ? "pending" : "not-configured",
  };
  if (await isRepeatedContact(rateLimit, inquiry))
    throw new AppError("Diese Nachricht ist bereits bei uns eingegangen. Wir melden uns bei Ihnen.", 409);
  await setRecord("inquiries", inquiry.id, inquiry);
  after(() => notifyWorkspaceAccounts("cms", ["cms-owner"], "inquiries"));
  // The inquiry is stored; a slow mail server must not hold back the visitor's confirmation.
  if (inquiry.emailStatus === "pending")
    after(async () => {
      const emailStatus = await notifyInquiry(inquiry, settings).catch(() => {
        console.warn("Inquiry notification could not be delivered");
        return "failed" as const;
      });
      await updateExistingRecord<Inquiry>("inquiries", inquiry.id, current => ({ ...current, emailStatus }));
    });
  return json(
    {
      ok: true,
      message: "Vielen Dank. Ihre Anfrage ist bei uns eingegangen. Wir melden uns bei Ihnen.",
      statisticsProof: outcomeProof(data.kind ?? "contact", inquiry.id, now),
    },
    201,
  );
});
