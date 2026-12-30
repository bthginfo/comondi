import type { Metadata } from "next";
import { CommerceReceiptPage, type ReceiptSearch } from "@/components/creator/commerce-receipt-page";
import { DocumentLanguage } from "@/components/site/document-language";
import { preloadWorkspaceFont } from "@/lib/font-preload";
export const metadata: Metadata = {
  title: "Order status",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export const dynamic = "force-dynamic";
export default function Receipt({ searchParams }: { searchParams: ReceiptSearch }) {
  preloadWorkspaceFont();
  return (
    <>
      <DocumentLanguage lang="en" />
      <CommerceReceiptPage searchParams={searchParams} language="en" />
    </>
  );
}
