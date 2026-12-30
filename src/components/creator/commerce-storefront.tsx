"use client";

import { usePathname } from "next/navigation";
import { useContext, useEffect, useId, useRef, useState, type CSSProperties } from "react";
import type { CreatorSectionProps } from "@/lib/creator/types";
import {
  allowedCheckoutUrl,
  type CheckoutResult,
  type CommerceBillingAddress,
  type CommerceInventory,
  type CommercePaymentProvider,
} from "@/lib/commerce/contracts";
import { gridSizes, SIZES_HALF } from "@/lib/responsive-image";
import { ContentLink, EditableImage, EditableText, SiteInteractionContext } from "@/components/site/editable";
import { useSectionHeadingLevel } from "@/components/site/heading-level";
import {
  CheckoutAttemptLimitError,
  clearCheckoutAttempt,
  markCheckoutAttemptSubmitted,
  prepareCheckoutAttempt,
  readCheckoutAttempt,
  saveCheckoutAttempt,
  type CheckoutAttempt,
} from "@/lib/commerce/checkout-attempt";
import { buttonInk, defaultDocumentDesign } from "@/lib/business/design-defaults";
import { typedCartQuantity } from "@/lib/commerce/cart-quantity";
import {
  canPickUp,
  canShip,
  deliveryConflict,
  deliveryMethods,
  quoteCommerce,
  DELIVERY_COUNTRIES,
  type DeliveryMethod,
} from "@/lib/commerce/pricing";
import {
  basePriceNote,
  deliveryTimeNote,
  measureText,
  priceNote,
  shippingNote,
  GUARANTEE_NOTICE,
} from "@/lib/commerce/price-notes";
import { shopRequest, ShopRequestError } from "@/lib/commerce/shop-request";
import { categorySlug, productCopy, productSlug, shopSearchPath, shopSearchPathEn } from "@/lib/commerce/route-pages";
import { TEMPLATE_CONTENT_ID } from "@/lib/route-template-keys";
import { WITHDRAWAL_LABEL, WITHDRAWAL_LABEL_EN, withdrawalPath } from "@/lib/commerce/withdrawal";
import { creatorMoney, useCreatorCart } from "./shop/cart-state";
import { COMMERCE_MESSAGES_EN } from "@/lib/commerce/messages-en";
import styles from "./commerce.module.css";

/** Keeps what is being typed until it is a quantity, so clearing the field to type a new number never drops the line. */
function CartQuantityInput({
  id,
  value,
  disabled,
  onCommit,
}: {
  id: string;
  value: number;
  disabled?: boolean;
  onCommit: (quantity: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      id={id}
      type="number"
      min="1"
      max="20"
      step="1"
      inputMode="numeric"
      value={draft ?? value}
      disabled={disabled}
      onChange={event => {
        const typed = typedCartQuantity(event.target.value);
        setDraft(typed === null ? event.target.value : null);
        if (typed !== null) onCommit(typed);
      }}
      onBlur={() => setDraft(null)}
    />
  );
}

interface PublicCatalog {
  inventory: Pick<CommerceInventory, "productId" | "available">[];
  provider?: CommercePaymentProvider;
  billingRequired?: boolean;
}
const EMPTY_ADDRESS: CommerceBillingAddress = { name: "", street: "", postalCode: "", city: "", country: "DE" };
const ADDRESS_FIELDS = [
  ["name", "Vollständiger Name", "Full name", "billing name", 160],
  ["street", "Straße und Hausnummer", "Street and house number", "billing address-line1", 160],
  ["postalCode", "Postleitzahl", "Postcode", "billing postal-code", 20],
  ["city", "Ort", "Town or city", "billing address-level2", 160],
] as const;

/** The notice of the EU on the legal guarantee: the unchanged picture, and its wording for everybody who needs it. */
function GuaranteeNotice({ language }: { language: "de" | "en" }) {
  const notice = GUARANTEE_NOTICE[language];
  return (
    <section className={styles.guarantee} aria-label={notice.title}>
      <a href={notice.src} target="_blank" rel="noopener">
        {/* eslint-disable-next-line @next/next/no-img-element -- official file, it must stay as it is */}
        <img src={notice.src} alt={notice.open} width={595} height={842} loading="lazy" />
      </a>
      <div>
        <strong>{notice.title}</strong>
        <details>
          <summary>{notice.read}</summary>
          {notice.text.map(line => (
            <p key={line}>{line}</p>
          ))}
        </details>
        <a href={notice.link} target="_blank" rel="noopener">
          {notice.more}
        </a>
        <small>{notice.source}</small>
      </div>
    </section>
  );
}

export function CommerceStorefront({ section, site, editable, onChange }: CreatorSectionProps) {
  const location = usePathname();
  const english = location === "/en" || location?.startsWith("/en/");
  const t = (de: string, en: string) => (english ? en : de);
  const language = english ? "en" : "de";
  // Messages from the shop code are German. An unknown one gets a general sentence on English pages.
  const message = (german: string | undefined, de: string, en: string) =>
    english ? COMMERCE_MESSAGES_EN[german ?? ""] || en : german || de;
  const countryName = (code: string) =>
    english ? (new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code) : (DELIVERY_COUNTRIES[code] ?? code);
  const cartPath = english ? "/en/cart" : "/warenkorb";
  const catalogPath = english ? "/en/shop" : "/shop";
  const formatMoney = english
    ? (cents: number) => new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR" }).format(cents / 100)
    : creatorMoney;
  const config = site.modules?.commerce;
  const { isolated } = useContext(SiteInteractionContext);
  const { state, ready, storageKey, add, quantity, reset } = useCreatorCart();
  const [country, setCountry] = useState(""),
    [group, setGroup] = useState("");
  const [variants, setVariants] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [added, setAdded] = useState("");
  const [inventory, setInventory] = useState<PublicCatalog["inventory"] | null>(null);
  const [provider, setProvider] = useState<CommercePaymentProvider>();
  const [wish, setWish] = useState<DeliveryMethod>("shipping");
  const [billingRequired, setBillingRequired] = useState(false),
    [billing, setBilling] = useState(EMPTY_ADDRESS);
  const [attempt, setAttempt] = useState<CheckoutAttempt | null>(null),
    [terminal, setTerminal] = useState(false);
  const inFlight = useRef(false),
    quantityId = useId(),
    heading = useSectionHeadingLevel(section.id);
  useEffect(() => {
    if (editable || isolated || !config?.enabled) return;
    try {
      const saved = readCheckoutAttempt(sessionStorage);
      setAttempt(saved);
      if (saved?.method) setWish(saved.method);
    } catch {}
    const controller = new AbortController();
    fetch("/api/commerce/catalog", { cache: "no-store", signal: controller.signal })
      .then(async response => {
        if (!response.ok) return;
        const catalog = (await response.json()) as PublicCatalog;
        setInventory(catalog.inventory);
        setProvider(catalog.provider);
        setBillingRequired(catalog.billingRequired === true);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [editable, isolated, config?.enabled, site.name]);
  if (!config?.enabled)
    return editable ? (
      <p>Der Shop ist ausgeschaltet. Produkte und Einrichtung findest du unter „Shop“ im CMS.</p>
    ) : null;
  if (isolated) return <p>Dieses Beispiel verwendet ausschließlich den lokalen Demo-Warenkorb.</p>;
  const c = section.content,
    mode = c.caption || "catalog";
  const colors = defaultDocumentDesign(site.name.slice(0, 100), site.theme.primary);
  if (mode === "confirmation")
    return (
      <div
        className={styles.store}
        style={
          !site.modules?.creator?.enabled
            ? ({ "--ws-accent": colors.accent, "--shop-button-ink": buttonInk(colors.accent) } as CSSProperties)
            : undefined
        }
      >
        <p>
          {editable
            ? "Die echte Bestellbestätigung wird nach der Zahlungsprüfung automatisch unter /checkout/ergebnis angezeigt. Wähle für diesen Abschnitt Produktübersicht, einzelnes Produkt oder Warenkorb."
            : t(
                "Den aktuellen Bestellstatus findest du über deinen persönlichen Bestelllink.",
                "Your personal order link shows the current status of your order.",
              )}
        </p>
      </div>
    );
  const active = config.products.filter(p => p.active);
  const routeLayout = section.id === "shop-dynamic-content" || section.id === TEMPLATE_CONTENT_ID;
  const detail = routeLayout && mode === "product";
  const search = mode === "search",
    category = mode === "category";
  const selectedIds = new Set(c.items?.map(item => item.productId));
  const products =
    mode === "product" || search || category
      ? active.filter(product => selectedIds.has(product.id))
      : active.filter(product => !group || product.groupId === group);
  const groups = config.productGroups?.filter(entry => active.some(product => product.groupId === entry.id)) || [];
  const palette = section.design;
  const style = {
    ...(!site.modules?.creator?.enabled
      ? { "--ws-accent": colors.accent, "--shop-button-ink": buttonInk(colors.accent) }
      : {}),
    ...(routeLayout
      ? {
          "--shop-bg":
            palette.background ||
            (palette.theme === "dark"
              ? "#14211f"
              : palette.theme === "accent"
                ? "var(--ws-accent)"
                : palette.theme === "soft"
                  ? "var(--ws-palette-surface)"
                  : "var(--ws-palette-background)"),
          "--shop-fg":
            palette.textColor ||
            (palette.theme === "dark"
              ? "#f8f8f3"
              : palette.theme === "accent"
                ? buttonInk(colors.accent)
                : "var(--ws-palette-text)"),
          "--shop-radius": palette.radius + "px",
          "--shop-width": palette.width === "normal" ? "950px" : palette.width === "full" ? "100%" : "1240px",
          "--shop-pad":
            palette.spacing === "compact"
              ? "clamp(20px,4cqi,56px)"
              : palette.spacing === "airy"
                ? "clamp(48px,9cqi,120px)"
                : "clamp(30px,6cqi,90px)",
          "--shop-scale": palette.fontScale,
          "--shop-title-font": palette.headingFont === "sans" ? "var(--font-body)" : "var(--font-display)",
          "--shop-align": palette.align === "center" ? "center" : "left",
          "--shop-columns": palette.columns,
          ...(palette.accentColor
            ? { "--ws-accent": palette.accentColor, "--shop-button-ink": buttonInk(palette.accentColor) }
            : {}),
        }
      : {}),
  } as CSSProperties;
  const lines = state.lines
    .map(line => ({ ...line, product: active.find(p => p.id === line.productId) }))
    .filter(line => line.product);
  const pickupNote = ((english && config.pickup?.noteEn) || config.pickup?.note)?.trim();
  const example = lines.find(line => line.product?.sample);
  const hasSample = Boolean(example);
  const previewPath = english ? "/en/checkout/preview" : "/checkout/vorschau";
  const previewHref = example
    ? previewPath + "?" + new URLSearchParams({ product: example.product!.slug, quantity: String(example.quantity) })
    : previewPath;
  const goods = lines.map(line => line.product!).filter(product => product.kind === "physical"),
    pickupPlace = config.pickup?.place.trim() ?? "",
    possible = deliveryMethods(goods),
    methods = possible.filter(entry => entry === "shipping" || pickupPlace),
    method = methods.includes(wish) ? wish : (methods[0] ?? possible[0] ?? "shipping"),
    conflict = deliveryConflict(goods);
  const physical = goods.length > 0 && method === "shipping",
    countries = [...new Set((config.shippingZones || []).filter(z => z.active).flatMap(z => z.countries))];
  const selectedCountry =
    physical && config.shippingZones?.length
      ? countries.includes(country)
        ? country
        : countries.length === 1
          ? countries[0]
          : undefined
      : undefined;
  let quote: ReturnType<typeof quoteCommerce> | null = null,
    quoteError = "";
  if (state.lines.length)
    try {
      quote = quoteCommerce(config, state.lines, selectedCountry, method);
    } catch (e) {
      const names = (list: typeof goods) =>
        [...new Set(list.map(product => t("„", "“") + productCopy(product, language).title + t("“", "”")))].join(", ");
      quoteError = conflict
        ? t(
            `Nur zur Abholung: ${names(conflict.pickupOnly)}. Nur mit Versand: ${names(conflict.shipOnly)}. Bitte bestelle sie nacheinander in zwei Bestellungen.`,
            `Collection only: ${names(conflict.pickupOnly)}. Shipping only: ${names(conflict.shipOnly)}. Please place two separate orders.`,
          )
        : message(e instanceof Error ? e.message : "", "Bitte den Warenkorb prüfen.", "Please check your cart.");
    }
  const subtotal =
      quote?.subtotalCents ?? lines.reduce((sum, line) => sum + line.quantity * line.product!.priceCents, 0),
    shipping = quote?.shippingCents;
  const available = (id: string, capacity?: number) =>
    inventory?.find(p => p.productId === id)?.available ?? (capacity === 0 ? 0 : undefined);
  // An order that was already started holds its own stock, which the public list no longer counts as available.
  const shortage = (line: (typeof lines)[number]) => {
    if (attempt?.orderId) return undefined;
    const left = available(line.productId, line.product!.stock);
    const wanted = lines.reduce((sum, item) => sum + (item.productId === line.productId ? item.quantity : 0), 0);
    return left !== undefined && left < wanted ? left : undefined;
  };
  async function checkout(restart = false) {
    if (editable || isolated || inFlight.current || !lines.length || !quote || hasSample) return;
    if (billingRequired && Object.values(billing).some(value => !value.trim())) {
      setError(t("Bitte ergänze deine Rechnungsanschrift.", "Please complete your billing address."));
      return;
    }
    inFlight.current = true;
    setError("");
    setBusy(true);
    try {
      if (restart) {
        clearCheckoutAttempt(sessionStorage);
        setTerminal(false);
      }
      const items = lines.map(({ productId, quantity, variant }) => ({ productId, quantity, variant }));
      let current: CheckoutAttempt;
      try {
        current = markCheckoutAttemptSubmitted(
          sessionStorage,
          prepareCheckoutAttempt(sessionStorage, items, storageKey, undefined, selectedCountry, method),
        );
      } catch (reason) {
        if (reason instanceof CheckoutAttemptLimitError)
          throw new Error(message(reason.message, reason.message, "Please use your existing order link."));
        throw new Error(
          t(
            "Dein Browser kann die angefangene Kasse nicht sicher speichern. Bitte erlaube den Website-Speicher und versuche es erneut.",
            "Your browser cannot store the checkout safely. Please allow website storage and try again.",
          ),
        );
      }
      setAttempt(current);
      const result = await shopRequest<CheckoutResult>(
        "checkout",
        {
          items,
          country: selectedCountry,
          language,
          ...(goods.length && method === "pickup" ? { method } : {}),
          ...(billingRequired ? { billing } : {}),
          previousKey: current.previousKey,
          previousKeys: current.previousKeys,
        },
        { "Idempotency-Key": current.key },
      ).catch((reason: ShopRequestError) => {
        if (reason.code === "BILLING_REQUIRED") setBillingRequired(true);
        if (reason.code === "OUT_OF_STOCK")
          fetch("/api/commerce/catalog", { cache: "no-store" })
            .then(r => (r.ok ? r.json() : null))
            .then(r => r && setInventory(r.inventory))
            .catch(() => {});
        throw new Error(
          message(
            reason.reason,
            "Die Kasse ist gerade nicht erreichbar. Bitte versuche es gleich noch einmal. Du bestellst dabei nicht doppelt.",
            "The checkout is not available right now. Please try again in a moment. You will not order twice.",
          ),
        );
      });
      if (!/^\/(?:checkout\/ergebnis|en\/checkout\/result)\?/.test(result.statusUrl ?? ""))
        throw new Error(
          t(
            "Der Bestellzugang konnte nicht geprüft werden. Bitte dieselbe Kasse erneut öffnen.",
            "The order link could not be verified. Please open the same checkout again.",
          ),
        );
      const saved = { ...current, orderId: result.orderId, statusUrl: result.statusUrl };
      saveCheckoutAttempt(sessionStorage, saved);
      setAttempt(saved);
      if (result.state === "terminal") {
        setTerminal(true);
        setError(
          t(
            "Diese Kasse ist beendet. Du kannst die Bestellung prüfen oder ausdrücklich eine neue Kasse starten.",
            "This checkout has ended. You can review the order or start a new checkout.",
          ),
        );
        return;
      }
      if (result.state !== "open") {
        window.location.assign(result.statusUrl);
        return;
      }
      const url = allowedCheckoutUrl(result.url);
      if (!url)
        throw new Error(
          t(
            "Die Checkout-Adresse konnte nicht geprüft werden. Bitte dieselbe Kasse erneut öffnen.",
            "The checkout address could not be verified. Please open the same checkout again.",
          ),
        );
      window.location.assign(url);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : t(
              "Die Kasse ist gerade nicht erreichbar. Bitte dieselbe Kasse erneut versuchen.",
              "The checkout is not available right now. Please try the same checkout again.",
            ),
      );
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  return (
    <div
      className={styles.store + (routeLayout ? " " + styles.route : "")}
      data-seb-store
      data-store-view={mode}
      style={style}
    >
      <div className={routeLayout ? styles.routeInner : undefined}>
        <header className={styles.intro}>
          <EditableText
            as={heading}
            value={c.heading}
            editable={editable}
            onChange={value => onChange?.({ ...section, content: { ...c, heading: value } })}
          />
          <EditableText
            value={c.text}
            editable={editable}
            onChange={value => onChange?.({ ...section, content: { ...c, text: value } })}
          />
          {!editable && (
            <ContentLink className={styles.storeLink} href={mode === "cart" ? catalogPath : cartPath}>
              {mode === "cart" ? t("Weiter stöbern", "Continue browsing") : t("Warenkorb öffnen", "Open cart")}
            </ContentLink>
          )}
        </header>
        {mode !== "cart" && mode !== "product" && (active.length > 0 || editable) && (
          <form
            className={styles.search}
            action={english ? shopSearchPathEn : shopSearchPath}
            role="search"
            onSubmit={editable ? event => event.preventDefault() : undefined}
          >
            <label htmlFor={quantityId + "-search"}>{t("Produkte suchen", "Search products")}</label>
            <div>
              <input
                type="search"
                id={quantityId + "-search"}
                name="q"
                placeholder={t("Produktname oder Stichwort", "Product name or keyword")}
                defaultValue={c.searchTerm || ""}
                maxLength={150}
                disabled={editable}
              />
              <button type="submit" disabled={editable}>
                {t("Suchen", "Search")}
              </button>
            </div>
          </form>
        )}
        {mode !== "cart" && groups.length > 0 && (
          <nav className={styles.categoryLinks} aria-label={t("Shop-Kategorien", "Shop categories")}>
            {groups.map(item => (
              <ContentLink key={item.id} href={"/" + categorySlug(item, language)} editable={editable}>
                {item.name}
              </ContentLink>
            ))}
          </nav>
        )}
        {mode !== "cart" && (
          <>
            {mode === "catalog" && config.productGroups?.length ? (
              <nav className={styles.groupFilters} aria-label={t("Produktgruppen", "Product groups")}>
                <button type="button" aria-pressed={!group} onClick={() => setGroup("")}>
                  {t("Alle Produkte", "All products")}
                </button>
                {config.productGroups.map(g => (
                  <button type="button" key={g.id} aria-pressed={group === g.id} onClick={() => setGroup(g.id)}>
                    {g.name}
                  </button>
                ))}
              </nav>
            ) : null}
            {products.length ? (
              <div className={detail ? styles.productDetail : styles.catalog}>
                {products.map(product => {
                  const copy = productCopy(product, language);
                  const remaining = available(product.id, product.stock),
                    soldOut = remaining === 0;
                  return (
                    <article className={styles.product} key={product.id}>
                      <EditableImage image={product.image} sizes={detail ? SIZES_HALF : gridSizes(2)} />
                      <div>
                        {!detail && (
                          <h3>
                            <ContentLink href={"/" + productSlug(product, language)} editable={editable}>
                              {copy.title}
                            </ContentLink>
                          </h3>
                        )}
                        <p className={styles.productKind}>
                          {product.kind === "digital"
                            ? t("Digitaler Download", "Digital download")
                            : product.kind === "service"
                              ? t("Dienstleistung", "Service")
                              : !canShip(product)
                                ? t("Nur zur Abholung", "Collection only")
                                : canPickUp(product) && pickupPlace
                                  ? t("Versand oder Abholung", "Shipping or collection")
                                  : t("Versandprodukt", "Shipped product")}
                        </p>
                        {product.sample && <p className={styles.sample}>{t("Beispielprodukt", "Sample product")}</p>}
                        <p>{copy.description}</p>
                        {product.manufacturer?.trim() && (
                          <p className={styles.priceNote}>
                            {t("Hergestellt von", "Made by")} {product.manufacturer.trim()}
                          </p>
                        )}
                        {product.kind === "physical" && product.measure && (
                          <p className={styles.priceNote}>
                            {t("Inhalt:", "Contents:")} {measureText(product.measure, language)}
                          </p>
                        )}
                        <strong>{formatMoney(product.priceCents)}</strong>
                        <p className={styles.priceNote}>{priceNote(product, config, language)}</p>
                        {detail && canShip(product) && deliveryTimeNote(config, language) && (
                          <p className={styles.priceNote}>{deliveryTimeNote(config, language)}</p>
                        )}
                        {detail && canPickUp(product) && pickupPlace && (
                          <p className={styles.priceNote}>
                            {t("Kostenlose Abholung:", "Free collection:")} {pickupPlace}
                          </p>
                        )}
                        {detail && config.consumerSales && product.kind === "physical" && (
                          <p className={styles.priceNote}>
                            <a href={GUARANTEE_NOTICE[language].src} target="_blank" rel="noopener">
                              {GUARANTEE_NOTICE[language].title}
                            </a>
                          </p>
                        )}
                        {Boolean(product.variants?.length) && (
                          <label>
                            {t("Variante", "Variant")}
                            <select
                              value={variants[product.id] || product.variants?.[0]}
                              disabled={busy}
                              onChange={event => setVariants({ ...variants, [product.id]: event.target.value })}
                            >
                              {product.variants?.map(variant => (
                                <option key={variant}>{variant}</option>
                              ))}
                            </select>
                          </label>
                        )}
                        {remaining !== undefined && remaining > 0 && (
                          <p className={styles.stock}>
                            {t("Verfügbar:", "Available:")} {remaining}
                          </p>
                        )}
                        <button
                          type="button"
                          disabled={editable || !ready || busy || soldOut}
                          onClick={() => {
                            add({
                              productId: product.id,
                              variant: variants[product.id] || product.variants?.[0],
                              quantity: 1,
                            });
                            setAdded(t("Zum Warenkorb hinzugefügt: ", "Added to your cart: ") + copy.title);
                          }}
                        >
                          {soldOut ? t("Zurzeit vergriffen", "Out of stock") : t("In den Warenkorb", "Add to cart")}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <p className={styles.notice}>
                {mode === "product"
                  ? editable
                    ? "Wähle im Abschnitt ein aktives Produkt aus deinem Shop."
                    : t("Dieses Produkt ist gerade nicht verfügbar.", "This product is currently unavailable.")
                  : search
                    ? c.searchTerm
                      ? t("Keine passenden Produkte gefunden.", "No matching products.")
                      : t("Gib einen Suchbegriff ein, um Produkte zu finden.", "Enter a search term to find products.")
                    : t(
                        "Aktuell gibt es keine Artikel zur Direktbestellung.",
                        "There are currently no items for direct purchase.",
                      )}
              </p>
            )}
          </>
        )}
        {added && (
          <p className={styles.notice} role="status">
            {added}
          </p>
        )}
        {(mode === "cart" || lines.length > 0 || Boolean(attempt)) && (
          <aside className={styles.cart} aria-label={t("Warenkorb", "Cart")}>
            {mode !== "cart" && <h3>{t("Dein Warenkorb", "Your cart")}</h3>}
            {!ready ? (
              <p role="status">{t("Warenkorb wird geladen …", "Loading your cart…")}</p>
            ) : !lines.length ? (
              <p>{t("Dein Warenkorb ist leer.", "Your cart is empty.")}</p>
            ) : (
              <>
                <ul>
                  {lines.map((line, index) => (
                    <li key={JSON.stringify([line.productId, line.variant])}>
                      <div>
                        <strong>{productCopy(line.product!, language).title}</strong>
                        {line.variant && <span>{line.variant}</span>}
                        <span>
                          {formatMoney(line.product!.priceCents)} {t("pro Stück", "each")}
                          {basePriceNote(line.product!, language) && `, ${basePriceNote(line.product!, language)}`}
                        </span>
                        {shortage(line) !== undefined && (
                          <span role="status">
                            {shortage(line) === 0
                              ? t("Zurzeit vergriffen", "Out of stock")
                              : t("Nur noch {0} verfügbar", "Only {0} left").replace("{0}", String(shortage(line)))}
                          </span>
                        )}
                      </div>
                      <label htmlFor={quantityId + "-" + index}>
                        {t("Menge", "Quantity")}
                        <CartQuantityInput
                          id={quantityId + "-" + index}
                          value={line.quantity}
                          disabled={busy || editable}
                          onCommit={count => quantity(line.productId, line.variant, count)}
                        />
                      </label>
                      <strong>{formatMoney(line.product!.priceCents * line.quantity)}</strong>
                      <button
                        className={styles.remove}
                        type="button"
                        disabled={busy || editable}
                        onClick={() => quantity(line.productId, line.variant, 0)}
                        aria-label={t("Entfernen: ", "Remove: ") + line.product!.title}
                      >
                        {t("Entfernen", "Remove")}
                      </button>
                    </li>
                  ))}
                </ul>
                {config.consumerSales && goods.length > 0 && <GuaranteeNotice language={language} />}
                {goods.length > 0 && (methods.length > 1 || methods[0] === "pickup") && (
                  <fieldset className={styles.delivery} disabled={busy || editable}>
                    <legend>{t("Wie bekommst du deine Bestellung?", "How would you like to get your order?")}</legend>
                    {methods.map(entry => (
                      <label key={entry}>
                        <input
                          type="radio"
                          name={quantityId + "-delivery"}
                          checked={method === entry}
                          onChange={() => setWish(entry)}
                        />
                        {entry === "pickup" ? (
                          <span>
                            <strong>{t("Kostenlose Abholung", "Free collection")}</strong>
                            <span>{pickupPlace}</span>
                            {pickupNote && <span>{pickupNote}</span>}
                          </span>
                        ) : (
                          <span>
                            <strong>{t("Versand", "Shipping")}</strong>
                            <span>
                              {[shippingNote(config, language), deliveryTimeNote(config, language)]
                                .filter(Boolean)
                                .join(", ")}
                            </span>
                          </span>
                        )}
                      </label>
                    ))}
                  </fieldset>
                )}
                {physical && !conflict && countries.length > 0 && (
                  <label>
                    {t("Lieferland", "Delivery country")}
                    <select value={selectedCountry || ""} disabled={busy} onChange={e => setCountry(e.target.value)}>
                      <option value="">{t("Bitte auswählen", "Select a country")}</option>
                      {countries.map(c => (
                        <option key={c} value={c}>
                          {countryName(c)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {physical && !conflict && methods.length < 2 && deliveryTimeNote(config, language) && (
                  <p>{deliveryTimeNote(config, language)}</p>
                )}
                <dl>
                  <div>
                    <dt>{t("Zwischensumme", "Subtotal")}</dt>
                    <dd>{formatMoney(subtotal)}</dd>
                  </div>
                  <div>
                    <dt>{quote?.pickup ? t("Abholung", "Collection") : t("Versand", "Shipping")}</dt>
                    <dd>
                      {quote?.pickup
                        ? t("Kostenlos", "Free")
                        : conflict
                          ? t("Noch offen", "Pending")
                          : shipping === undefined
                            ? t("Nach Länderauswahl", "After selecting a country")
                            : formatMoney(shipping)}
                    </dd>
                  </div>
                  <div className={styles.total}>
                    <dt>{t("Gesamt", "Total")}</dt>
                    <dd>{quote ? formatMoney(quote.totalCents) : t("Noch offen", "Pending")}</dd>
                  </div>
                  {quote?.taxGroups?.map(t => (
                    <div key={t.rate}>
                      <dt>
                        {english ? "Included VAT" : "Enthaltene USt."}{" "}
                        {t.rate.toLocaleString(english ? "en-GB" : "de-DE")} %
                      </dt>
                      <dd>{formatMoney(t.taxCents)}</dd>
                    </div>
                  ))}
                </dl>
                {quoteError && (
                  <p role="status" className={styles.notice}>
                    {quoteError}
                  </p>
                )}
                {state.lines.some(l => !active.some(p => p.id === l.productId)) && (
                  <p className={styles.notice}>
                    {t(
                      "Ein Produkt ist nicht mehr erhältlich. Bitte den Warenkorb leeren und neu zusammenstellen.",
                      "A product is no longer available. Please empty the cart and add your items again.",
                    )}
                  </p>
                )}
                {hasSample ? (
                  <p className={styles.notice}>
                    {t(
                      "Du kannst Beispielprodukte hier ausprobieren. Für diese Artikel ist die Kasse pausiert.",
                      "Try the sample products in your cart. Checkout is paused for these items.",
                    )}
                  </p>
                ) : (
                  <>
                    {billingRequired && (
                      <fieldset className={styles.billing} disabled={busy || editable}>
                        <legend>{t("Rechnungsanschrift", "Billing address")}</legend>
                        {ADDRESS_FIELDS.map(([name, de, en, autoComplete, max]) => (
                          <label key={name}>
                            {t(de, en)}
                            <input
                              value={billing[name]}
                              autoComplete={autoComplete}
                              maxLength={max}
                              required
                              onChange={event => setBilling({ ...billing, [name]: event.target.value })}
                            />
                          </label>
                        ))}
                        <label>
                          {t("Land", "Country")}
                          <select
                            value={billing.country}
                            autoComplete="billing country"
                            onChange={event => setBilling({ ...billing, country: event.target.value })}
                          >
                            {Object.keys(DELIVERY_COUNTRIES).map(code => (
                              <option key={code} value={code}>
                                {countryName(code)}
                              </option>
                            ))}
                          </select>
                        </label>
                      </fieldset>
                    )}
                    <p>
                      {t(
                        "Bevor du bezahlst, prüfen wir Bestand und Endsumme inklusive anfallender Steuern.",
                        "We check stock and the total including applicable tax before you pay.",
                      )}{" "}
                      {provider === "paypal"
                        ? t("Du bezahlst mit PayPal.", "You pay with PayPal.")
                        : provider === "stripe"
                          ? t(
                              "Deine Zahlungsdaten gibst du bei Stripe Checkout ein.",
                              "Enter your payment details through Stripe Checkout.",
                            )
                          : t(
                              "Deine Zahlungsdaten gibst du beim Zahlungsanbieter ein.",
                              "Enter your payment details with the payment provider.",
                            )}
                    </p>
                    <div className={styles.actions}>
                      <button
                        type="button"
                        disabled={busy || editable || !quote}
                        onClick={() => void checkout(terminal)}
                      >
                        {busy
                          ? t("Kasse wird geprüft …", "Checking checkout…")
                          : t("Zahlungspflichtig bestellen", "Order with obligation to pay")}
                      </button>
                      <button type="button" disabled={busy || editable} onClick={reset}>
                        {t("Warenkorb leeren", "Clear cart")}
                      </button>
                    </div>
                    <p>
                      {t(
                        "Du kannst eine angefangene Kasse später fortsetzen. Wenn du deinen Warenkorb änderst, endet zuerst die bisherige Kasse.",
                        "Resume an interrupted checkout later. If you change your cart, the previous checkout is closed first.",
                      )}
                    </p>
                  </>
                )}
                {hasSample && (
                  <div className={styles.actions}>
                    <ContentLink className={styles.storeLink} href={previewHref} editable={editable}>
                      {t("Kasse ausprobieren", "Try the checkout preview")}
                    </ContentLink>
                    <button type="button" disabled={busy || editable} onClick={reset}>
                      {t("Warenkorb leeren", "Clear cart")}
                    </button>
                  </div>
                )}
              </>
            )}
            {attempt?.statusUrl && (
              <p>
                <a href={attempt.statusUrl}>{t("Bestellung prüfen oder fortsetzen", "Review or resume your order")}</a>
              </p>
            )}
            {error && (
              <p role="alert" className={styles.error}>
                {error}
              </p>
            )}
          </aside>
        )}
        {config.consumerSales && (
          <p>
            <ContentLink href={withdrawalPath(language)} editable={editable} className="ws-withdrawal-link">
              {t(WITHDRAWAL_LABEL, WITHDRAWAL_LABEL_EN)}
            </ContentLink>
          </p>
        )}
        {c.secondaryLabel && (
          <ContentLink href={c.secondaryHref} editField="secondaryHref" editable={editable}>
            {c.secondaryLabel}
          </ContentLink>
        )}
      </div>
    </div>
  );
}
