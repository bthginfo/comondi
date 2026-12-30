import type { Metadata } from "next";
import { CommerceReceiptPage, type ReceiptSearch } from "@/components/creator/commerce-receipt-page";
import { preloadWorkspaceFont } from "@/lib/font-preload";
export const metadata: Metadata = {
  title: "Bestellstatus",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export const dynamic = "force-dynamic";
export default function Receipt({ searchParams }: { searchParams: ReceiptSearch }) {
  preloadWorkspaceFont();
  return <CommerceReceiptPage searchParams={searchParams} language="de" />;
}
