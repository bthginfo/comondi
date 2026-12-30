import { newsletter } from "@/lib/server/newsletter/store";
import { queryToken, submittedToken } from "@/lib/newsletter/http";
import { newsletterActionPage } from "@/lib/newsletter/render";
import { rateLimit } from "@/lib/db";
import { handler, ipKey } from "@/lib/http";

type Props = { params: Promise<{ action: string }> };
export const runtime = "nodejs";
/** Links in mails to English subscribers carry `lang=en`; older links are looked up with their token. */
const linkLanguage = (request: Request) =>
  new URL(request.url).searchParams.get("lang") === "en" ? ("en" as const) : undefined;
const storedLanguage = (token: string) =>
  token ? newsletter.languageFor(token).catch(() => "de" as const) : ("de" as const);
export async function GET(request: Request, { params }: Props) {
  const { action } = await params;
  if (action !== "confirm" && action !== "unsubscribe") return new Response(null, { status: 404 });
  const token = queryToken(request);
  const language = linkLanguage(request) ?? (await storedLanguage(token));
  return newsletterActionPage(action, token, token ? undefined : false, language);
}
export async function POST(request: Request, { params }: Props) {
  const { action } = await params;
  if (action !== "confirm" && action !== "unsubscribe") return new Response(null, { status: 404 });
  const linked = linkLanguage(request);
  return handler(async () => {
    await rateLimit(ipKey(request, "newsletter-action"), 40, 900);
    const token = await submittedToken(request, action === "unsubscribe");
    // Before the change: an expired signup is gone afterwards.
    const language = linked ?? (await storedLanguage(token));
    const success = Boolean(token) && (await newsletter[action](token));
    return newsletterActionPage(action, "", success, language);
  }, linked)(request);
}
