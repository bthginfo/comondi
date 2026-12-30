import { z } from "zod";
import { AppError, rateLimit } from "@/lib/db";
import { ipKey, json, readText } from "@/lib/http";
import { commerceHandler } from "@/lib/commerce/http";
import { CommerceError } from "@/lib/commerce/model";
import { handlePayPalEvent } from "@/lib/commerce/service";
import { revalidateCatalog } from "@/lib/server/public-widgets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 90;

const relevant = new Set([
  "CHECKOUT.ORDER.APPROVED",
  "PAYMENT.CAPTURE.COMPLETED",
  "PAYMENT.CAPTURE.PENDING",
  // PayPal renamed the event for refused payments. Older connections still send the first name.
  "PAYMENT.CAPTURE.DENIED",
  "PAYMENT.CAPTURE.DECLINED",
  "PAYMENT.CAPTURE.REFUNDED",
  "PAYMENT.CAPTURE.REVERSED",
]);
const eventSchema = z.object({
  id: z.string().min(1).max(150),
  event_type: z.string().max(150),
  resource: z.record(z.string(), z.unknown()),
});
const signatureSchema = z.object({
  auth_algo: z.string().min(1).max(40),
  cert_url: z
    .string()
    .regex(/^https:\/\/api(?:-m)?(?:\.sandbox)?\.paypal\.com\/v1\/notifications\/certs\/[A-Za-z0-9_-]+$/),
  transmission_id: z.string().min(1).max(150),
  transmission_sig: z.string().min(1).max(1000),
  transmission_time: z.iso.datetime({ offset: true }),
});

export const POST = commerceHandler(async request => {
  const text = await readText(request, 256000);
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new AppError("Die Nachricht ist ungültig.", 400);
  }
  const event = eventSchema.safeParse(value);
  if (!event.success) throw new AppError("Die Nachricht ist ungültig.", 400);
  if (!relevant.has(event.data.event_type)) return json({ received: true });
  try {
    const header = (name: string) => request.headers.get("paypal-" + name);
    const signature = signatureSchema.safeParse({
      auth_algo: header("auth-algo"),
      cert_url: header("cert-url"),
      transmission_id: header("transmission-id"),
      transmission_sig: header("transmission-sig"),
      transmission_time: header("transmission-time"),
    });
    if (!signature.success)
      throw new CommerceError("Die PayPal-Signatur ist ungültig.", 400, "PAYMENT_SIGNATURE_INVALID");
    await rateLimit(ipKey(request, "paypal-webhook"), 90, 60);
    await handlePayPalEvent(event.data, signature.data, text);
  } catch (error) {
    // Only the kind of notice and the reason: a refused notice would otherwise go unnoticed.
    const reason =
      error instanceof CommerceError ? error.code : error instanceof AppError ? error.status : "UNEXPECTED";
    console.error("[paypal-webhook] " + event.data.event_type + " " + reason);
    throw error;
  }
  revalidateCatalog();
  return json({ received: true });
});
