import "server-only";

import type { Viewport } from "next";
import { cookies } from "next/headers";
import { cache } from "react";
import type { SignInScene } from "@/components/admin/admin-login";
import type { WorkspaceOpening } from "@/components/admin/workspace-opening";
import { getSession } from "@/lib/auth";
import { cmsAccentVariables, cmsBrand, deriveCmsAccent } from "@/lib/cms-accent";
import { CMS_SCHEME_COOKIE, parseCmsScheme } from "@/lib/cms-scheme-cookie";
import { cmsTitleVariables } from "@/lib/cms-title";
import { canonicalUrl, publicPageSnapshot, publishedContent } from "@/lib/content";
import { getDraftConfig } from "@/lib/db";
import { isPersonPlaceholder } from "@/lib/motif/images.mjs";
import { responsiveSrcSet } from "@/lib/responsive-image";
import { workspaceViewVisible } from "@/lib/team/permissions";
import type { SiteConfig } from "@/lib/types";
import { workspaceViews } from "@/lib/workspace-views";

/**
 * How the workspace looks for this website before a single line of its code runs: the frame in the dark brand colour
 * and titles in the heading face. The layouts put `style` on a wrapper, so the first picture already belongs to the
 * website; the workspace itself then follows the draft (admin-app.tsx). Reads the published version only.
 */
export const cmsAppearance = cache(async () => {
  const config = (await publishedContent().catch(() => undefined))?.config;
  const palette = deriveCmsAccent(cmsBrand(config));
  return {
    config,
    style: look(config),
    ground: { light: palette.light.ground, dark: palette.dark.ground },
    sheet: { light: palette.light.sheet, dark: palette.dark.sheet },
  };
});

/** What the published home page shows first, for the sign-in page: its first picture and its first sentence. */
export const signInScene = cache(async (): Promise<SignInScene | undefined> => {
  // The home page on its own: `publishedContent` is the index of all pages and carries no sections.
  const home = await publicPageSnapshot("").catch(() => undefined);
  const page = home?.content.pages.find(entry => entry.slug === "");
  const sections = page?.sections.filter(section => section.visible !== false) ?? [];
  const pictures = sections
    .slice(0, 4)
    .flatMap(({ content }) => [content.image, ...(content.images ?? [])])
    .filter(image => image && !image.cutout && !isPersonPlaceholder(image.src) && !image.src.startsWith("/assets/"));
  const image = pictures[0];
  const heading = sections.map(section => section.content.heading?.trim()).find(Boolean);
  return {
    heading: heading && heading.length <= 90 ? heading : undefined,
    image: image && {
      src: image.src,
      srcSet: image.original ? undefined : (responsiveSrcSet(image.src, image.width) ?? image.srcSet),
      position: image.position,
    },
  };
});

const look = (config: SiteConfig | undefined) => ({
  ...cmsAccentVariables(deriveCmsAccent(cmsBrand(config))),
  ...cmsTitleVariables(config),
});

/**
 * The frame of a signed-in person before the workspace has its data: name, colours and areas of the draft, which is
 * what the workspace shows a moment later. Nothing for anybody else.
 */
export const workspaceOpening = cache(async (): Promise<{ frame: WorkspaceOpening; style: object } | null> => {
  const [session, config, siteUrl, store] = await Promise.all([
    getSession().catch(() => null),
    getDraftConfig().catch(() => undefined),
    canonicalUrl().catch(() => ""),
    cookies(),
  ]);
  const role = session?.role;
  if (!role || !config) return null;
  return {
    frame: {
      name: config.name,
      siteUrl,
      person: session.name,
      areas: workspaceViews.filter(view => workspaceViewVisible(role, view, config.modules)),
      scheme: parseCmsScheme(store.get(CMS_SCHEME_COOKIE)?.value),
    },
    style: look(config),
  };
});

/** The bars of the browser and of the installed app continue the frame; the page reaches under a notch. */
export async function cmsViewport(): Promise<Viewport> {
  const { ground } = await cmsAppearance();
  return {
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover",
    themeColor: [
      { media: "(prefers-color-scheme: light)", color: ground.light },
      { media: "(prefers-color-scheme: dark)", color: ground.dark },
    ],
  };
}
