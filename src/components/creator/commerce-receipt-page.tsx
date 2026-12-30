import { publicOrder } from "@/lib/commerce/service";
import { publishedContent } from "@/lib/content";
import { withdrawalPath } from "@/lib/commerce/withdrawal";
import { CommerceReceipt } from "./commerce-receipt";
import styles from "./commerce.module.css";

export type ReceiptSearch = Promise<Record<string, string | string[] | undefined>>;

export async function CommerceReceiptPage({
  searchParams,
  language,
}: {
  searchParams: ReceiptSearch;
  language: "de" | "en";
}) {
  const params = await searchParams;
  const id = typeof params.order === "string" ? params.order.slice(0, 100) : "",
    key = typeof params.key === "string" ? params.key.slice(0, 100) : "";
  try {
    const [initial, consumerSales] = await Promise.all([
      publicOrder(id, key),
      publishedContent()
        .then(content => content.config.modules?.commerce?.consumerSales)
        .catch(() => false),
    ]);
    return (
      <CommerceReceipt
        initial={initial}
        accessKey={key}
        canceled={params.canceled === "1"}
        returned={params.returned === "1"}
        withdrawalHref={consumerSales ? withdrawalPath(language) : undefined}
        language={language}
      />
    );
  } catch {
    const t = (de: string, en: string) => (language === "en" ? en : de);
    return (
      <main className={styles.receiptPage} id="hauptinhalt">
        <div className={styles.receiptContent}>
          <h1>{t("Bestellung gerade nicht verfügbar.", "This order is not available right now.")}</h1>
          <p>
            {t(
              "Bitte öffne den vollständigen persönlichen Bestelllink. Wenn du ihn bereits verwendest, versuche es in einem Moment erneut oder wende dich mit deiner Bestellnummer an den Shop.",
              "Please open your complete personal order link. If you are already using it, try again in a moment or contact the shop with your order number.",
            )}
          </p>
          <a href={language === "en" ? "/en" : "/"}>{t("Zur Website", "Go to the website")}</a>
        </div>
      </main>
    );
  }
}
