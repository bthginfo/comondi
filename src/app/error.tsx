"use client";
import { useState } from "react";
import { FailedPage, lookOfFailedPage } from "@/components/site/system-page";

/** `retry` fetches the page again; `reset` would draw the same failure once more. */
export default function ErrorPage({ retry }: { retry: () => void }) {
  const [site] = useState(lookOfFailedPage);
  return <FailedPage site={site} onRetry={retry} />;
}
