import { WithdrawalPage, withdrawalMetadata } from "@/components/creator/withdrawal-page";

// Reads only the published content, so it is prerendered and revalidated with every publication.
export const revalidate = false;

export const generateMetadata = () => withdrawalMetadata("de");

export default function Page() {
  return <WithdrawalPage language="de" />;
}
