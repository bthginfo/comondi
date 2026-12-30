"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { canShip, PricingError, quoteCommerce } from "@/lib/commerce/pricing";
import type { CommerceProduct, SiteModules } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { Select } from "../admin-ui";
import { countries, rateText, shopMoney } from "./shop-text";
import styles from "./example.module.css";

type Config = NonNullable<SiteModules["commerce"]>;

/** What an order costs with the rules as they stand in the form, as the receipt the buyer would get. */
export function ShopExample({ config, name }: { config: Config; name: string }) {
  const { language, t } = useAdminLanguage();
  const [chosen, setChosen] = useState({ product: "", country: "" });
  const [quantity, setQuantity] = useState(1);
  const standIn: CommerceProduct = {
    id: "example",
    slug: "example",
    title: t("Beispielprodukt"),
    description: "",
    kind: "physical",
    priceCents: 2500,
    active: true,
    ...(config.taxRules?.length ? { taxRuleId: config.taxRules[0].id } : {}),
  };
  const offered = config.products.filter(product => product.active);
  const products = offered.length ? offered : config.products.length ? config.products : [standIn];
  const product =
    products.find(entry => entry.id === chosen.product) ??
    products.find(entry => entry.kind === "physical") ??
    products[0];
  const zones = (config.shippingZones ?? []).filter(zone => zone.active);
  const codes = [...new Set(zones.flatMap(zone => zone.countries))];
  const country = codes.includes(chosen.country) ? chosen.country : codes.includes("DE") ? "DE" : codes[0];
  const sent = canShip(product);
  let quote: ReturnType<typeof quoteCommerce> | undefined;
  let problem = "";
  try {
    quote = quoteCommerce(
      { ...config, products: products.map(entry => ({ ...entry, active: true })) },
      [{ productId: product.id, variant: product.variants?.[0], quantity }],
      country,
      product.kind === "physical" && !sent ? "pickup" : "shipping",
    );
  } catch (reason) {
    const code = reason instanceof PricingError ? reason.code : "";
    problem =
      code === "TAX_UNCONFIGURED"
        ? t("Dafür fehlt noch die Steuerregel.")
        : code === "PICKUP_UNCONFIGURED"
          ? t("Dafür fehlt noch der Abholort.")
          : code === "SHIPPING_UNAVAILABLE" || code === "SHIPPING_COUNTRY_REQUIRED"
            ? t("Dorthin wird gerade nicht geliefert.")
            : t("Bitte zuerst die Beträge prüfen.");
  }
  const zone = zones.find(entry => country && entry.countries.includes(country));
  const free = zone ? zone.freeAboveCents : zones.length ? undefined : config.freeShippingAboveCents;
  const place = country ? countries([country], language)[0] : "";
  return (
    <section className={styles.example} aria-labelledby="shop-example">
      <h2 id="shop-example">{t("Was eine Bestellung kostet")}</h2>
      <div className={styles.ask}>
        <Select
          aria-label={t("Produkt")}
          value={product.id}
          onChange={event => setChosen({ ...chosen, product: event.target.value })}
        >
          {products.map(entry => (
            <option key={entry.id} value={entry.id}>
              {entry.title || t("Ohne Namen")}
            </option>
          ))}
        </Select>
        {codes.length > 0 && sent && (
          <Select
            aria-label={t("Lieferland")}
            value={country}
            onChange={event => setChosen({ ...chosen, country: event.target.value })}
          >
            {codes
              .map((code, index) => [code, countries(codes, language)[index]] as const)
              .sort((one, two) => one[1].localeCompare(two[1], language))
              .map(([code, label]) => (
                <option key={code} value={code}>
                  {t("nach {p1}", { p1: label })}
                </option>
              ))}
          </Select>
        )}
        <span className={styles.count} role="group" aria-label={t("Menge")}>
          <button
            type="button"
            aria-label={t("Eins weniger")}
            disabled={quantity <= 1}
            onClick={() => setQuantity(quantity - 1)}
          >
            <Minus size={17} strokeWidth={2} aria-hidden="true" />
          </button>
          <output>{quantity}</output>
          <button
            type="button"
            aria-label={t("Eins mehr")}
            disabled={quantity >= 20}
            onClick={() => setQuantity(quantity + 1)}
          >
            <Plus size={17} strokeWidth={2} aria-hidden="true" />
          </button>
        </span>
      </div>
      <div className={styles.shadow}>
        <div className={styles.slip} aria-live="polite">
          <p>{name}</p>
          {quote ? (
            <dl>
              <div>
                <dt>{quantity > 1 ? `${quantity} × ${product.title}` : product.title}</dt>
                <dd>{shopMoney(quote.subtotalCents, language)}</dd>
              </div>
              {quote.pickup && (
                <div>
                  <dt>{t("Abholung")}</dt>
                  <dd>{t("kostenlos")}</dd>
                </div>
              )}
              {sent && (
                <div>
                  <dt>{place ? t("Versand nach {p1}", { p1: place }) : t("Versand")}</dt>
                  <dd>{quote.shippingCents ? shopMoney(quote.shippingCents, language) : t("kostenlos")}</dd>
                </div>
              )}
              <div data-total="">
                <dt>{t("Zusammen")}</dt>
                <dd>{shopMoney(quote.totalCents, language)}</dd>
              </div>
              {quote.taxGroups?.map(group => (
                <div key={group.rate} data-small="">
                  <dt>{t("darin {p1} Umsatzsteuer", { p1: rateText(group.rate, language, t) })}</dt>
                  <dd>{shopMoney(group.taxCents, language)}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className={styles.problem}>{problem}</p>
          )}
        </div>
      </div>
      {quote && sent && free !== undefined && Number.isFinite(free) && (
        <p className={styles.hint}>
          {quote.subtotalCents >= free
            ? t("Der Versand ist kostenlos, weil {p1} erreicht sind.", { p1: shopMoney(free, language) })
            : t("Noch {p1}, dann ist der Versand kostenlos.", {
                p1: shopMoney(free - quote.subtotalCents, language),
              })}
        </p>
      )}
    </section>
  );
}
