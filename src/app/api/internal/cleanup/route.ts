import { cleanupAssistantApprovals } from "@/lib/server/assistant/workspace-next";
import { cleanupAgentAudit } from "@/lib/server/agents/store";
import { cleanupAgentOAuth } from "@/lib/server/agents/access-store";
import { analytics } from "@/lib/server/analytics/store";
import { newsletter } from "@/lib/server/newsletter/store";
import { wakeNewsletter } from "@/lib/server/newsletter/queue";
import { timingSafeEqual } from "node:crypto";
import { dailyCleanup, getDraftConfig, pruneModuleRecords } from "@/lib/db";
import { publishingModuleEnabled } from "@/lib/social/publishing/activation";
import { digest } from "@/lib/security";
import { archiveOldOrders } from "@/lib/commerce/service";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Each step runs on its own: a failure in one module must not keep the others from cleaning up or recovering. */
const steps: Record<string, () => Promise<unknown>> = {
  records: dailyCleanup,
  analytics: () => analytics.cleanup(),
  "agent audit": cleanupAgentAudit,
  // Receipts only answer a repeated call of the same operation.
  "agent operations": () =>
    pruneModuleRecords("mcp-operations", new Date(Date.now() - 30 * 86400000).toISOString(), "createdAt"),
  "agent access": cleanupAgentOAuth,
  "assistant approvals": cleanupAssistantApprovals,
  newsletter: () => newsletter.prune(),
  "order archive": archiveOldOrders,
};
const recoverPublishing = async () =>
  publishingModuleEnabled(await getDraftConfig())
    ? (await import("@/lib/server/social/publishing/runtime")).publishingScheduler.recover()
    : undefined;
export async function GET(request: Request) {
  const expected = process.env.CRON_SECRET;
  const actual = request.headers.get("authorization")?.replace(/^Bearer /, "") || "";
  if (!expected || !timingSafeEqual(Buffer.from(digest(expected)), Buffer.from(digest(actual))))
    return Response.json({ error: "Nicht autorisiert." }, { status: 401 });
  const failed: string[] = [];
  const failure = (name: string) => (error: unknown) => {
    console.error(`Daily cleanup failed: ${name}`, error);
    failed.push(name);
    return undefined;
  };
  for (const [name, step] of Object.entries(steps)) await step().catch(failure(name));
  await wakeNewsletter().catch(() => console.warn("Newsletter queue wake failed"));
  const publishing = await recoverPublishing().catch(failure("publishing recovery"));
  return Response.json(
    { ok: !failed.length, ...(publishing ? { publishing } : {}) },
    { status: failed.length ? 500 : 200, headers: { "Cache-Control": "no-store" } },
  );
}
