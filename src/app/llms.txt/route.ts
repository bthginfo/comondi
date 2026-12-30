import { canonicalUrl, publishedContent, pageUrl } from "@/lib/content";
import { publicPages } from "@/lib/blog";
import { hasBilingualHomepage, localizedSite } from "@/lib/site-languages";
import type { PageContent } from "@/lib/types";
export const revalidate = false;
const legal =
  /^(?:en\/)?(?:impressum|datenschutz|privacy|legal-notice|imprint|agb|terms|widerruf|cancellation)(?:\/|$)/;
/**
 * Summary for AI assistants (llmstxt.org): name, short description, contact and opening hours, then every indexable
 * published page with its description from the search settings: pages, blog posts and, under "Optional", the legal
 * pages. Pages excluded from search engines are left out. A supplement, not a ranking factor.
 */
export async function GET() {
  const [site, base] = await Promise.all([publishedContent(), canonicalUrl()]);
  const bilingual = hasBilingualHomepage(site.pages);
  const english = bilingual && site.config.defaultWebsiteLanguage !== "de";
  const config = localizedSite(site.config, english ? "en" : "de");
  const label = (de: string, en: string) => (english ? en : de);
  const pages = publicPages(site).filter(page => !page.seo.noindex);
  const link = (page: PageContent) =>
    `- [${page.title}](${pageUrl(base, page.slug, bilingual)})${page.seo.description ? `: ${page.seo.description}` : ""}`;
  const posts = pages.filter(page => page.id.startsWith("post-"));
  const legalPages = pages.filter(page => !page.id.startsWith("post-") && legal.test(page.slug));
  const main = pages.filter(page => !posts.includes(page) && !legalPages.includes(page));
  const contact = [
    config.address && `- ${label("Anschrift", "Address")}: ${config.address}, ${config.postalCode} ${config.city}`,
    config.phone?.trim() ? `- ${label("Telefon", "Phone")}: ${config.phone.trim()}` : "",
    config.email && `- ${label("E-Mail", "Email")}: ${config.email}`,
  ].filter(Boolean);
  const hours = (config.openingHours ?? [])
    .filter(row => row.day.trim() && row.hours.trim())
    .map(row => `- ${row.day}: ${row.hours}`);
  const lines = [
    `# ${config.legalName || config.name}`,
    "",
    ...(config.tagline ? [`> ${config.tagline}`, ""] : []),
    ...(contact.length ? [`## ${label("Kontakt", "Contact")}`, "", ...contact, ""] : []),
    ...(hours.length ? [`## ${label("Öffnungszeiten", "Opening hours")}`, "", ...hours, ""] : []),
    `## ${label("Inhalte", "Content")}`,
    "",
    ...main.map(link),
    "",
    ...(posts.length ? [`## ${label("Beiträge", "Posts")}`, "", ...posts.map(link), ""] : []),
    ...(legalPages.length ? ["## Optional", "", ...legalPages.map(link), ""] : []),
  ];
  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "X-Content-Type-Options": "nosniff" },
  });
}
