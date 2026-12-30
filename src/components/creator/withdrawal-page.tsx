import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { PublishedPage, publishedPageMetadata } from "@/components/site/published-page";
import { publishedContent } from "@/lib/content";
import { WITHDRAWAL_LABEL, WITHDRAWAL_LABEL_EN, withdrawalPath } from "@/lib/commerce/withdrawal";
import type { SiteLanguage } from "@/lib/types";
import { WithdrawalForm } from "./withdrawal-form";
import styles from "./withdrawal.module.css";

const label = (language: SiteLanguage) => (language === "en" ? WITHDRAWAL_LABEL_EN : WITHDRAWAL_LABEL);

export async function withdrawalMetadata(language: SiteLanguage): Promise<Metadata> {
  const { config } = await publishedContent();
  return config.modules?.commerce?.consumerSales
    ? { title: label(language), robots: { index: false, follow: true } }
    : publishedPageMetadata(withdrawalPath(language).slice(1));
}

/** The withdrawal function, or an ordinary page of the website at this address while the function is switched off. */
export async function WithdrawalPage({ language }: { language: SiteLanguage }) {
  const { config, pages } = await publishedContent();
  if (!config.modules?.commerce?.consumerSales) return <PublishedPage path={withdrawalPath(language).slice(1)} />;
  const english = language === "en";
  const home = english && pages.some(page => page.slug === "en") ? "/en" : "/";
  const privacy = english && pages.some(page => page.slug === "en/privacy") ? "/en/privacy" : "/datenschutz";
  return (
    <main
      id="hauptinhalt"
      lang={language}
      className={styles.page}
      style={
        {
          "--withdrawal-bg": config.theme.background,
        } as CSSProperties
      }
    >
      <div className={styles.content}>
        <a href={home} className={styles.brand}>
          {config.name}
        </a>
        <h1>{label(language)}</h1>
        <p>
          {english
            ? "Tell us which contract, or which part of it, you want to withdraw from. You can then check your details and confirm the withdrawal."
            : "Geben Sie an, welchen Vertrag oder Teil des Vertrags Sie widerrufen möchten. Anschließend können Sie Ihre Angaben prüfen und den Widerruf bestätigen."}
        </p>
        <WithdrawalForm language={language} />
        <a href={privacy} className={styles.privacy}>
          {english ? "Privacy" : "Datenschutz"}
        </a>
      </div>
    </main>
  );
}
