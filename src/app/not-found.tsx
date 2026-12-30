import { NotFoundPage } from "@/components/site/system-page";
import { publicPageSnapshot, publishedContent } from "@/lib/content";
import { withResponsiveImages } from "@/lib/responsive-image";
import { systemSite, type SystemSite } from "@/lib/system-look";

/**
 * Next.js renders this page into the data of every page. It reads the published content from the same caches as the
 * public pages, no request data, and hands only a few lines of it to the browser (src/lib/system-look.ts).
 */
async function site(): Promise<SystemSite | undefined> {
  try {
    const [index, home] = await Promise.all([publishedContent(), publicPageSnapshot("")]);
    return withResponsiveImages(systemSite(index, home.content));
  } catch {
    // Before the first start and while the database is away the page still has to answer.
    return undefined;
  }
}

export default async function NotFound() {
  return <NotFoundPage site={await site()} />;
}
