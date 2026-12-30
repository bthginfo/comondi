"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { PageContent, Section, WebsiteContent } from "@/lib/types";
import { SiteMiniature } from "../site-miniature";
import { findOnPage } from "./where";
import styles from "./command.module.css";

/**
 * The page or the section a result leads to, as it looks on the website; `block` is a section that could be inserted,
 * `page` a page that could be created.
 * Loaded with the first result that has a picture.
 */
export function CommandPreview({
  content,
  pageId,
  page: planned,
  sectionId,
  block,
}: {
  content: WebsiteContent;
  pageId?: string;
  /** A page that is only planned. */
  page?: PageContent;
  sectionId?: string;
  block?: Section;
}) {
  if (!block && !sectionId)
    return (
      <div className={styles.page}>
        <SiteMiniature key={pageId} content={content} pageId={pageId} page={planned} aspect="fill" eager />
      </div>
    );
  const page = block && {
    id: "command--" + block.id,
    title: block.name,
    slug: "abschnitt",
    seo: { title: "", description: "" },
    sections: [block],
  };
  return (
    <div className={styles.section}>
      <SiteMiniature
        key={block?.id ?? pageId + "/" + sectionId}
        content={content}
        pageId={pageId}
        page={page as PageContent | undefined}
        sections={[block?.id ?? sectionId!]}
        device="tablet"
        aspect="auto"
        eager
      />
    </div>
  );
}

/**
 * The place on the website where a detail stands, close up and in the light. It follows what is typed as soon as the
 * hands rest; when the design writes the value differently, there is no picture.
 */
export function DetailPicture({
  content,
  pageId,
  sectionId,
  value,
}: {
  content: WebsiteContent;
  pageId: string;
  /** A section of the page, or "header" and "footer" of the website. */
  sectionId: string;
  value: string;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const [spot, setSpot] = useState<Record<"--shift" | "--x" | "--y" | "--w" | "--h", string>>();
  const [drawn, setDrawn] = useState(0);
  useLayoutEffect(() => {
    if (!drawn || !frame.current || !sheet.current) return;
    const found = findOnPage(sheet.current, value);
    if (!found) return setSpot(undefined);
    const whole = sheet.current.getBoundingClientRect(),
      at = found.getBoundingClientRect(),
      room = frame.current.clientHeight;
    const middle = room * 0.46 - (at.top - whole.top + at.height / 2);
    setSpot({
      "--shift": Math.round(Math.max(Math.min(0, room - whole.height), Math.min(0, middle))) + "px",
      "--x": at.left - whole.left + "px",
      "--y": at.top - whole.top + "px",
      "--w": at.width + "px",
      "--h": at.height + "px",
    });
    // The picture that is on the screen shows this value only after it has been drawn.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawn]);
  return (
    <div ref={frame} className={styles.spot} data-found={spot ? "" : undefined} aria-hidden="true">
      <div ref={sheet} style={spot as CSSProperties | undefined}>
        <SiteMiniature
          key={pageId + "/" + sectionId}
          content={content}
          pageId={pageId}
          sections={[sectionId]}
          device="mobile"
          aspect="auto"
          eager
          onShown={() => requestAnimationFrame(() => setDrawn(count => count + 1))}
        />
        {spot && <i />}
      </div>
    </div>
  );
}
