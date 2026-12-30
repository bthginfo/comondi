"use client";

import { createContext, useContext, useMemo, ViewTransition, type ReactNode } from "react";
import type { PageContent } from "@/lib/types";

/**
 * Page changes of designs 6–8. A picture that leads to a page grows into the opening picture of that page: both carry
 * the same name, taken from the address. React and the browser do the rest; without support for View Transitions, with
 * reduced motion or when the browser's back button is used, the page simply changes.
 *
 * A name may exist once per page, otherwise the browser drops the whole transition. `MorphScope` therefore hands every
 * address to the first entry that links to it.
 */
const pathOf = (href?: string) => {
  const path = href?.trim().replace(/[?#].*$/, "");
  return path?.startsWith("/") && !path.startsWith("//") ? path.replace(/^\/+|\/+$/g, "") : undefined;
};
const MorphOwners = createContext<ReadonlyMap<string, string> | undefined>(undefined);

/** `active` is false in the CMS: canvas and page pictures show the same page several times at once. */
export function MorphScope({ page, active, children }: { page: PageContent; active: boolean; children: ReactNode }) {
  const owners = useMemo(() => {
    if (!active) return undefined;
    const map = new Map<string, string>();
    const items = page.sections.flatMap(section => section.content.items ?? []);
    for (const item of page.post?.next ? [...items, page.post.next] : items) {
      const path = pathOf(item.href);
      if (path && path !== page.slug && item.image?.src && !map.has(path)) map.set(path, item.id);
    }
    return map;
  }, [page, active]);
  return <MorphOwners.Provider value={owners}>{children}</MorphOwners.Provider>;
}

const nameOf = (path: string) => "page-" + path.replace(/[^a-z0-9-]+/gi, "-");

/** The picture of an entry that leads to a page of the website. */
export function MorphSource({ href, itemId, children }: { href?: string; itemId: string; children: ReactNode }) {
  const owners = useContext(MorphOwners);
  const path = pathOf(href);
  if (!path || owners?.get(path) !== itemId) return <>{children}</>;
  return (
    <ViewTransition name={nameOf(path)} share="morph" default="none">
      {children}
    </ViewTransition>
  );
}

/** The opening picture of the page itself. */
export function MorphTarget({ slug, children }: { slug: string; children: ReactNode }) {
  const active = useContext(MorphOwners) !== undefined;
  if (!slug || !active) return <>{children}</>;
  return (
    <ViewTransition name={nameOf(slug)} share="morph" default="none">
      {children}
    </ViewTransition>
  );
}

/** The page itself: the old one leaves quickly, the new one arrives. Only for links that name a direction. */
export function PageChange({ active, children }: { active: boolean; children: ReactNode }) {
  if (!active) return <>{children}</>;
  return (
    <ViewTransition
      enter={{ forward: "page-in", back: "page-in", default: "none" }}
      exit={{ forward: "page-out", back: "page-out", default: "none" }}
      default="none"
    >
      {children}
    </ViewTransition>
  );
}
