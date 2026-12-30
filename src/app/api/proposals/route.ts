import { rateLimit } from "@/lib/db";
import { handler, ipKey, json, readJson, sameOrigin } from "@/lib/http";
import { proposalAccess } from "@/lib/proposals/model";
import { accessProposal } from "@/lib/proposals/service";
import { notifyOwner } from "@/lib/server/owner-notice";
import { outcomeProof } from "@/lib/server/analytics/outcome-proof";

export const runtime = "nodejs";
export const POST = handler(async request => {
  sameOrigin(request);
  await rateLimit(ipKey(request, "project-proposal"), 24, 60);
  const { key, action } = proposalAccess.parse(await readJson(request, 3000));
  const { id, decided, proposal } = await accessProposal(key, action);
  if (decided)
    notifyOwner({
      category: "inquiries",
      view: "inquiries",
      subject: action === "accept" ? "Vorschlag angenommen" : "Vorschlag abgelehnt",
      lines: ["Ein Vorschlag aus einer Anfrage wurde " + (action === "accept" ? "angenommen." : "abgelehnt.")],
    });
  return json({
    proposal,
    statisticsProof:
      action === "accept" && proposal.decidedAt
        ? outcomeProof(proposal.kind, id + ":" + proposal.revision, proposal.decidedAt)
        : undefined,
  });
});
