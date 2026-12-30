import { ProposalPage, proposalMetadata } from "@/components/site/proposal-page";

export const dynamic = "force-dynamic";
export const generateMetadata = () => proposalMetadata("en");

export default function Page() {
  return <ProposalPage language="en" />;
}
