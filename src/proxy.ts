import { NextResponse, type NextRequest } from "next/server";
import { createNonce, workspaceContentSecurityPolicy } from "@/lib/workspace-csp";

// Runs for the CMS and the members area only (both render per request). Public pages stay prerendered and come from
// the CDN without this function: tests/static-public-pages.test.ts pins the matcher.
export function proxy(request: NextRequest) {
  const policy = workspaceContentSecurityPolicy(createNonce(), process.env.NODE_ENV === "development");
  // Next.js takes the nonce for its script tags from this request header.
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = { matcher: ["/admin/:path*", "/members/:path*"] };
