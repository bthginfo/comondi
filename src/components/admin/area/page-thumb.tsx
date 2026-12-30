"use client";

import type { CSSProperties } from "react";
import { hasBilingualHomepage, publishedPagePath } from "@/lib/site-languages";
import type { BlogPost, PageContent, WebsiteContent } from "@/lib/types";
import { SiteMiniature } from "../site-miniature";
import { useSiteContent } from "./site-context";
import styles from "./page-thumb.module.css";

export interface SitePlace {
  title: string;
  path: string;
  page?: PageContent;
  post?: BlogPost;
}

/** The page or post behind an address of the website, without query and trailing slash. */
export function placeForPath(content: WebsiteContent | undefined, address: string): SitePlace {
  let path = address.split(/[?#]/)[0];
  try {
    path = decodeURI(path);
  } catch {
    /* an address that is no valid URL is shown as it is */
  }
  if (path.length > 1) path = path.replace(/\/+$/, "");
  const fallback = { title: path === "/" ? "Startseite" : path, path };
  if (!content) return fallback;
  const bilingual = hasBilingualHomepage(content.pages);
  const page =
    content.pages.find(candidate => publishedPagePath(candidate.slug, bilingual) === path) ??
    (path === "/" ? content.pages.find(candidate => candidate.slug === "" || candidate.slug === "en") : undefined);
  if (page) return { title: page.title, path, page };
  const blog = "/" + (content.config.blog?.slug ?? "blog");
  if (path === blog) return { title: content.config.blog?.navLabel || content.config.blog?.title || path, path };
  const post = content.posts?.find(candidate => `${blog}/${candidate.slug}` === path);
  return post ? { title: post.title, path, post } : fallback;
}

/** The page itself, small. Posts show their cover, unknown addresses the colours of the website. */
export function PageThumb({
  place,
  className,
  aspect = "16 / 10",
  device,
  label,
  style,
  eager,
}: {
  place: SitePlace;
  className?: string;
  aspect?: string;
  device?: "desktop" | "mobile";
  label?: string;
  style?: CSSProperties;
  eager?: boolean;
}) {
  const site = useSiteContent();
  const theme = site?.content.config.theme;
  return (
    <span className={[styles.thumb, className].filter(Boolean).join(" ")} style={{ aspectRatio: aspect, ...style }}>
      {place.page && site ? (
        <SiteMiniature
          content={site.content}
          pageId={place.page.id}
          device={device}
          aspect={aspect}
          label={label}
          eager={eager}
        />
      ) : place.post?.cover?.src ? (
        // eslint-disable-next-line @next/next/no-img-element -- a small picture of the CMS, already in the right size
        <img src={place.post.cover.src} alt={label ?? ""} loading="lazy" />
      ) : (
        <span
          className={styles.plain}
          style={{ background: theme?.primary, color: theme?.accent }}
          role={label ? "img" : undefined}
          aria-label={label}
        >
          <i />
          <i />
          <i />
        </span>
      )}
    </span>
  );
}
