import { cmsTypeface } from "./cms-typefaces";
import { inkOn, letteringOn, smallLineOn } from "./design-tones";
import { designTypefaces } from "./design-typefaces";
import { paletteFor } from "./theme";
import type { DesignVariant, ImageValue, NavItem, SiteConfig, WebsiteContent } from "./types";

/**
 * What the not-found page needs to belong to its website: colours and typefaces of the design, the name, the pages it
 * can point to and one picture. Next.js puts the root not-found page into the data of every page, so this stays around
 * one kilobyte and carries neither the page renderer nor the whole configuration.
 */
export interface SystemLook {
  design: DesignVariant;
  /** Colours: ground and text at 4.5:1, `mark` for large lines at 3:1, `small` for small type at 4.5:1. */
  ground: string;
  text: string;
  mark: string;
  small: string;
  body?: string;
  display?: string;
}
export interface SystemSite {
  look: SystemLook;
  name: string;
  logo?: string;
  email?: string;
  links: { de: NavItem[]; en?: NavItem[] };
  picture?: Pick<ImageValue, "src" | "srcSet" | "position" | "cutout" | "width" | "height">;
}

export function systemLook(site: SiteConfig): SystemLook {
  const design = site.designVariant ?? 1;
  const palette = paletteFor(site, design);
  // Designs 3 and 6 open on their main colour, the others on the colour of their pages.
  const ground = design === 3 || design === 6 ? palette.primary : palette.background;
  const text = inkOn(ground, {
    primary: palette.text,
    background: design === 4 || design === 5 ? palette.text : palette.background,
  });
  // As on the public pages (site-view.tsx): the pairing chosen in the CMS, else the faces of the design, else the base.
  const typefaces = designTypefaces[design];
  const { bodyFont, headingFont, font } = site.theme;
  const body =
    cmsTypeface(bodyFont) ??
    typefaces?.body ??
    (font === "manrope" ? "'Manrope Variable', 'Manrope', sans-serif" : undefined);
  const display =
    cmsTypeface(headingFont) ?? typefaces?.display ?? (font === "dm-sans" ? (body ?? "var(--font-body)") : undefined);
  return {
    design,
    ground,
    text,
    mark: letteringOn(ground, palette.accent, text),
    small: smallLineOn(ground, palette.accent, text),
    ...(body ? { body } : {}),
    ...(display ? { display } : {}),
  };
}

const MOST_LINKS = 5;
/** Pages of the website itself, each once and without the home page, which always comes first in the list. */
const pages = (links: NavItem[]) =>
  links
    .filter(link => /^\/(?!\/|en\/?$|de\/?$|$)/.test(link.href) && !link.href.includes("#"))
    .filter((link, index, list) => list.findIndex(other => other.href === link.href) === index)
    .slice(0, MOST_LINKS)
    .map(({ label, href }) => ({ label, href }));

/** The first picture of the home page. A magazine opens on its newest story, so that is the cover of this one. */
function firstPicture(home: Pick<WebsiteContent, "pages" | "posts">): ImageValue | undefined {
  const covers = (home.posts ?? [])
    .filter(post => post.status === "published")
    .sort((a, b) => b.date.localeCompare(a.date))
    .map(post => post.cover);
  const sections = home.pages.find(page => page.slug === "")?.sections.filter(section => section.visible) ?? [];
  return sections
    .flatMap(({ type, content }) =>
      type.startsWith("blog-")
        ? covers
        : [content.image, ...(content.images ?? []), ...(content.items ?? []).map(item => item.image)],
    )
    .find(picture => picture?.src);
}

export function systemSite(
  content: Pick<WebsiteContent, "config">,
  home: Pick<WebsiteContent, "pages" | "posts">,
): SystemSite {
  const { config } = content;
  const picture = firstPicture(home);
  return {
    look: systemLook(config),
    name: config.name,
    ...(config.theme.logo?.url ? { logo: config.theme.logo.url } : {}),
    ...(config.email ? { email: config.email } : {}),
    links: {
      de: pages(config.navigation),
      ...(config.locales?.en ? { en: pages(config.locales.en.navigation) } : {}),
    },
    ...(picture
      ? {
          picture: {
            src: picture.src,
            srcSet: picture.srcSet,
            position: picture.position,
            cutout: picture.cutout,
            width: picture.width,
            height: picture.height,
          },
        }
      : {}),
  };
}
