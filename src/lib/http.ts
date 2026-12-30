import { limitedBody, BodyLimitError } from "./business/request-body";
import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { AppError } from "./db";
import { CommerceError } from "./commerce/model";
import { digest } from "./security";
import { clientNetwork } from "./client-network";
import { formatErrorLog } from "./error-log";
import type { SiteLanguage } from "./types";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}
export function sameOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  const allowed = new Set([new URL(request.url).origin]);
  const host = request.headers.get("host");
  if (host) allowed.add(new URL(request.url).protocol + "//" + host);
  if (process.env.NEXT_PUBLIC_SITE_URL)
    try {
      allowed.add(new URL(process.env.NEXT_PUBLIC_SITE_URL).origin);
    } catch {}
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "same-site" && site !== "none")
    throw new AppError("Diese Anfrage ist nicht zulässig.", 403);
  if (!origin || !allowed.has(origin))
    throw new AppError("Diese Anfrage ist nicht zulässig. Bitte öffnen Sie die Seite erneut.", 403);
}
/** The body as text; stops reading as soon as it is larger than allowed. */
export async function readText(request: Request, max: number): Promise<string> {
  try {
    return new TextDecoder().decode(await limitedBody(request, max));
  } catch (error) {
    if (error instanceof BodyLimitError) throw new AppError(error.message, 413);
    throw error;
  }
}
export async function readJson(request: Request, max = 3 * 1024 * 1024): Promise<unknown> {
  if (!request.headers.get("content-type")?.includes("application/json"))
    throw new AppError("Bitte senden Sie die Anfrage im vorgesehenen Format.", 415);
  const body = await readText(request, max);
  try {
    return JSON.parse(body);
  } catch {
    throw new AppError("Die Anfrage konnte nicht gelesen werden.", 400);
  }
}
export function ipKey(request: Request, purpose: string): string {
  const ip =
    request.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() ||
    request.headers.get("x-real-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    "local";
  return digest(`${purpose}:${clientNetwork(ip)}:${process.env.AUTH_SECRET || "development"}`);
}
export function apiError(error: unknown, language: SiteLanguage = "de"): NextResponse {
  if (error instanceof CommerceError) return json({ error: error.message, code: error.code }, error.status);
  if (error instanceof AppError && error.status === 429) {
    const { retryAfter } = error;
    const message = language === "en" ? "Please try again in a few minutes." : error.message;
    const response = json({ error: message, ...(retryAfter ? { retryAfter } : {}) }, 429);
    if (retryAfter) response.headers.set("Retry-After", String(retryAfter));
    return response;
  }
  if (error instanceof AppError) return json({ error: error.message, messages: error.messages }, error.status);
  if (error instanceof z.ZodError)
    return json({ error: error.issues[0]?.message || "Bitte prüfen Sie Ihre Angaben." }, 400);
  const reference = crypto.randomUUID().slice(0, 8);
  console.error(formatErrorLog(`ws-api:${reference}`, error));
  return json(
    {
      error:
        language === "en"
          ? `Your request could not be processed right now. Please try again. Error reference: ${reference}`
          : `Die Anfrage konnte gerade nicht verarbeitet werden. Bitte versuchen Sie es erneut. Fehlerkennung: ${reference}`,
    },
    500,
  );
}
/** `language` is for errors that a visitor of an English page reads as sent. */
export function handler(fn: (request: Request) => Promise<Response>, language?: SiteLanguage) {
  return async (request: Request) => {
    try {
      return await fn(request);
    } catch (error) {
      return apiError(error, language);
    }
  };
}
