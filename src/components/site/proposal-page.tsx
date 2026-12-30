import type { Metadata } from "next";
import { publishedContent } from "@/lib/content";
import { proposalPath } from "@/lib/proposals/model";
import { PublishedPage, publishedPageMetadata } from "@/components/site/published-page";
import { ProposalDecision } from "@/components/site/proposal-decision";
import { resolvePage } from "@/lib/blog";
import type { SiteLanguage } from "@/lib/types";
import styles from "@/components/creator/withdrawal.module.css";

export async function proposalMetadata(language: SiteLanguage): Promise<Metadata> {
  const slug = proposalPath(language).slice(1);
  if (resolvePage(await publishedContent(), slug)) return publishedPageMetadata(slug);
  return {
    title: language === "en" ? "Project approval" : "Projektfreigabe",
    robots: { index: false, follow: false },
    referrer: "no-referrer",
  };
}
/** The page behind a personal approval link, or the website's own page at this address. */
export async function ProposalPage({ language }: { language: SiteLanguage }) {
  const content = await publishedContent();
  const slug = proposalPath(language).slice(1);
  if (resolvePage(content, slug)) return <PublishedPage path={slug} />;
  const english = language === "en";
  const ownPage = (path: string, fallback: string) =>
    english && content.pages.some(page => "/" + page.slug === path) ? path : fallback;
  return (
    <main id="hauptinhalt" lang={language} className={styles.page}>
      <div className={styles.content}>
        <a href={ownPage("/en", "/")} className={styles.brand}>
          {content.config.name}
        </a>
        <h1>{english ? "Your proposal" : "Ihr Vorschlag"}</h1>
        <ProposalDecision language={language} />
        <a href={ownPage("/en/privacy", "/datenschutz")} className={styles.privacy}>
          {english ? "Privacy" : "Datenschutz"}
        </a>
      </div>
    </main>
  );
}
