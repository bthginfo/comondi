"use client";

import { useEffect, useRef, useState } from "react";
import { FileLock2, Trash2 } from "lucide-react";
import type { CommerceAssetStatus, CommerceInventory } from "@/lib/commerce/contracts";
import { basePriceNote, measureUnit } from "@/lib/commerce/price-notes";
import { canPickUp, MEASURE_UNITS, type ProductDelivery, type ProductMeasure } from "@/lib/commerce/pricing";
import type { CommerceProduct, MediaAsset, SiteModules } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { Button, Field, formatBytes, formatDate, Input, Notice, Select, Textarea, Toggle } from "../admin-ui";
import { BusinessNumberInput } from "../business-number-input";
import type { commerceProductIssues } from "../commerce-admin-model";
import { KeptInput } from "../day/kept-input";
import { ImageEditor } from "../media-manager";
import { rateText } from "./shop-text";
import styles from "./product-panel.module.css";

type Config = NonNullable<SiteModules["commerce"]>;

/** Everything about one product. What everybody needs stands first, the rest waits behind one line. */
export function ProductPanel({
  product,
  fresh = false,
  config,
  issues = {},
  inventory,
  media,
  onUpload,
  busy,
  file,
  onChange,
  onRemove,
}: {
  product: CommerceProduct;
  /** Just added: the name waits to be written. */
  fresh?: boolean;
  config: Config;
  issues?: ReturnType<typeof commerceProductIssues>[string];
  inventory?: CommerceInventory;
  media: MediaAsset[];
  onUpload?: (file: File) => Promise<MediaAsset>;
  busy: boolean;
  /** The protected file of a download; missing in the local example. */
  file?: ProductFileProps;
  onChange: (product: CommerceProduct) => void;
  onRemove: () => void;
}) {
  const { language, t } = useAdminLanguage();
  const english = language === "en";
  const set = (patch: Partial<CommerceProduct>) => onChange({ ...product, ...patch });
  const hidden = Boolean(issues.slug || issues.variants);
  const [unit, setUnit] = useState<ProductMeasure["unit"]>(product.measure?.unit ?? "ml");
  const base = basePriceNote(product, language);
  const [more, setMore] = useState(false);
  const fields = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!fresh) return;
    const frame = requestAnimationFrame(() => fields.current?.querySelector("input")?.select());
    return () => cancelAnimationFrame(frame);
  }, [fresh]);
  const groups = config.productGroups ?? [],
    rules = config.taxRules ?? [];
  const sold = inventory?.allocated ?? 0;
  return (
    <fieldset className={styles.product} disabled={busy}>
      {onUpload ? (
        <ImageEditor
          label={t("Produktbild")}
          value={product.image}
          media={media}
          onUpload={onUpload}
          onChange={image => set({ image })}
        />
      ) : (
        <Field label={t("Bildbeschreibung")}>
          <Input
            value={product.image?.alt ?? ""}
            onChange={event =>
              set({
                image: {
                  src: product.image?.src ?? "",
                  alt: event.target.value,
                  position: product.image?.position ?? "50% 50%",
                },
              })
            }
          />
        </Field>
      )}
      <div ref={fields} className={styles.fields} data-help="commerce-product">
        <Field label={t("Name")} error={issues.title && t(issues.title)}>
          <Input maxLength={500} value={product.title} onChange={event => set({ title: event.target.value })} />
        </Field>
        <div className={styles.pair}>
          <Field label={t("Preis in Euro")} error={issues.priceCents && t(issues.priceCents)}>
            <BusinessNumberInput
              value={product.priceCents}
              min={50}
              max={99999999}
              money
              onChange={value => set({ priceCents: value ?? Number.NaN })}
            />
          </Field>
          {product.kind !== "digital" && (
            <Field label={t("Stückzahl")} error={issues.stock && t(issues.stock)}>
              <KeptInput
                inputMode="numeric"
                placeholder={t("unbegrenzt")}
                value={product.stock === undefined || !Number.isFinite(product.stock) ? "" : String(product.stock)}
                kept={Boolean(issues.stock)}
                onText={text => set({ stock: text.trim() ? Number(text) : undefined })}
              />
            </Field>
          )}
        </div>
        {product.stock !== undefined && product.kind !== "digital" && !issues.stock && (
          <p className={styles.note}>
            {sold > 0
              ? t("Davon sind {p1} bestellt, {p2} sind noch da.", {
                  p1: sold,
                  p2: Math.max(0, inventory?.available ?? product.stock - sold),
                })
              : t("Die Stückzahl zählt alle, auch schon bestellte.")}
          </p>
        )}
        <Field label={t("Beschreibung")}>
          <Textarea
            maxLength={30000}
            rows={4}
            value={product.description}
            onChange={event => set({ description: event.target.value })}
          />
        </Field>
        <Field label={t("Was ist es?")}>
          <Select value={product.kind} onChange={event => set({ kind: event.target.value as CommerceProduct["kind"] })}>
            <option value="physical">{t("Eine Ware")}</option>
            <option value="digital">{t("Zum Herunterladen")}</option>
            <option value="service">{t("Eine Dienstleistung")}</option>
          </Select>
        </Field>
        {product.kind === "physical" && (
          <>
            <Field
              label={t("Wie kommt es zum Kunden?")}
              hint={
                canPickUp(product) && !config.pickup?.place.trim()
                  ? t("Der Abholort fehlt noch. Er steht unter „Versand und Steuern“.")
                  : undefined
              }
            >
              <Select
                value={product.delivery ?? "shipping"}
                onChange={event => set({ delivery: event.target.value as ProductDelivery })}
              >
                <option value="shipping">{t("Nur mit Versand")}</option>
                <option value="both">{t("Mit Versand oder zur Abholung")}</option>
                <option value="pickup">{t("Nur zur Abholung")}</option>
              </Select>
            </Field>
            <div className={styles.pair}>
              <Field label={t("Inhalt")} error={issues.measure && t(issues.measure)}>
                <BusinessNumberInput
                  value={product.measure?.amount}
                  optional
                  max={1000000}
                  decimals={3}
                  onChange={amount => set({ measure: amount === undefined ? undefined : { amount, unit } })}
                />
              </Field>
              <Field label={t("Einheit")}>
                <Select
                  value={unit}
                  onChange={event => {
                    const next = event.target.value as ProductMeasure["unit"];
                    setUnit(next);
                    if (product.measure) set({ measure: { ...product.measure, unit: next } });
                  }}
                >
                  {MEASURE_UNITS.map(entry => (
                    <option key={entry} value={entry}>
                      {measureUnit(entry)}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <p className={styles.note}>
              {base
                ? t("Im Shop steht dazu der Grundpreis: {p1}.", { p1: base })
                : t(
                    "Nur nötig, wenn nach Menge verkauft wird, etwa 250 ml oder 500 g. Daraus entsteht der Grundpreis.",
                  )}
            </p>
          </>
        )}
        {rules.length > 0 && (
          <Field
            label={t("Steuer")}
            hint={t("Die gewählte Steuer ist im Endpreis enthalten.")}
            error={product.active && !product.taxRuleId ? t("Bitte Regel wählen") : undefined}
          >
            <Select
              value={product.taxRuleId || ""}
              onChange={event => set({ taxRuleId: event.target.value || undefined })}
            >
              <option value="">{t("Bitte Regel wählen")}</option>
              {rules.map(rule => (
                <option key={rule.id} value={rule.id}>
                  {t("{p1}, {p2}", { p1: rule.name, p2: rateText(rule.rate, language, t) })}
                </option>
              ))}
            </Select>
          </Field>
        )}
        {(groups.length > 0 || product.groupId) && (
          <Field label={t("Gruppe")}>
            <Select value={product.groupId || ""} onChange={event => set({ groupId: event.target.value || undefined })}>
              <option value="">{t("Ohne Gruppe")}</option>
              {groups.map(group => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
            </Select>
          </Field>
        )}
        {product.kind === "digital" && file && <ProductFile {...file} active={product.active} />}
        <div className={styles.switches}>
          <Toggle
            label={t("Im Shop anbieten")}
            checked={product.active}
            onChange={active => set({ active })}
            hint={t("Auf der Website gilt es nach dem Veröffentlichen.")}
          />
        </div>
        <details className={styles.more} open={more || hidden} onToggle={event => setMore(event.currentTarget.open)}>
          <summary>{t("Varianten, Hersteller, Englisch, Adresse")}</summary>
          <div>
            <Field
              label={t("Varianten")}
              hint={t("Durch Komma trennen, z. B. S, M, L. Ohne Varianten leer lassen.")}
              error={issues.variants && t(issues.variants)}
            >
              <KeptInput
                value={product.variants?.join(", ") ?? ""}
                kept={Boolean(issues.variants)}
                onText={text =>
                  set({
                    variants: text
                      .split(",")
                      .map(value => value.trim())
                      .filter(Boolean),
                  })
                }
              />
            </Field>
            <Field label={t("Hergestellt von")} hint={t("Steht im Shop beim Produkt. Kann leer bleiben.")}>
              <Input
                maxLength={500}
                value={product.manufacturer ?? ""}
                onChange={event => set({ manufacturer: event.target.value || undefined })}
              />
            </Field>
            <Field label={english ? "Product title in English" : "Produktname auf Englisch"}>
              <Input
                maxLength={500}
                value={product.titleEn ?? ""}
                onChange={event => set({ titleEn: event.target.value })}
              />
            </Field>
            <Field label={english ? "Description in English" : "Beschreibung auf Englisch"}>
              <Textarea
                maxLength={30000}
                rows={4}
                value={product.descriptionEn ?? ""}
                onChange={event => set({ descriptionEn: event.target.value })}
              />
            </Field>
            <Field
              label={t("Produktadresse")}
              hint={t("Eindeutig, nur Kleinbuchstaben, Zahlen und Bindestriche, z. B. keramik-becher.")}
              error={issues.slug && t(issues.slug)}
            >
              <Input
                maxLength={200}
                spellCheck={false}
                autoCapitalize="none"
                value={product.slug}
                onChange={event => set({ slug: event.target.value })}
              />
            </Field>
            <Toggle
              label={english ? "Sample product" : "Beispielprodukt"}
              checked={product.sample === true}
              hint={
                english
                  ? "Visitors can try it in their cart. Payment is disabled for sample products."
                  : "Der Artikel kann im Warenkorb ausprobiert werden. Für Beispielprodukte ist die Zahlung gesperrt."
              }
              onChange={sample => set({ sample })}
            />
          </div>
        </details>
        <div className={styles.remove}>
          <Button variant="quiet" onClick={onRemove}>
            <Trash2 size={17} strokeWidth={1.8} aria-hidden="true" />
            {t("Produkt entfernen")}
          </Button>
          <small>{t("Bestellungen dazu bleiben erhalten.")}</small>
        </div>
      </div>
    </fieldset>
  );
}

export interface ProductFileProps {
  asset?: CommerceAssetStatus;
  /** The product is part of the saved draft, only then a file can be attached. */
  saved: boolean;
  /** The protected store is missing. */
  closed: boolean;
  uploading: boolean;
  retry?: () => void;
  onFile: (file: File) => void;
  onSetUp: () => void;
}
/** The file buyers get after the payment. It never lies in the public media. */
function ProductFile({
  asset,
  saved,
  closed,
  uploading,
  retry,
  onFile,
  onSetUp,
  active,
}: ProductFileProps & { active: boolean }) {
  const { t } = useAdminLanguage();
  const ready = asset?.status === "ready";
  return (
    <section className={styles.file}>
      <h3>
        <FileLock2 size={18} strokeWidth={1.7} aria-hidden="true" />
        {ready ? asset.filename : t("Die Datei zum Herunterladen fehlt noch")}
      </h3>
      {ready && (
        <p>
          {[
            asset.size !== undefined && formatBytes(asset.size),
            asset.createdAt && t("Hochgeladen am {0}", { 0: formatDate(asset.createdAt) }),
          ]
            .filter(Boolean)
            .join(", ")}
        </p>
      )}
      <Field
        label={ready ? t("Datei ersetzen") : t("Datei hochladen")}
        hint={
          closed
            ? t(
                "Der geschützte Speicher dafür fehlt noch. Was Ihr technischer Ansprechpartner braucht, steht unter „Was noch fehlt“.",
              )
            : !saved
              ? t("Sichern Sie das Produkt zuerst, danach nimmt es die Datei an.")
              : t(
                  "ZIP, PDF, PNG, JPG oder WebP bis 4 MB. Eine neue Datei gilt sofort, auch für alle, die schon gekauft haben.",
                )
        }
      >
        <Input
          type="file"
          disabled={!saved || uploading || closed}
          accept=".zip,.pdf,.png,.jpg,.jpeg,.webp"
          aria-busy={uploading}
          onChange={event => {
            const chosen = event.target.files?.[0];
            event.target.value = "";
            if (chosen) onFile(chosen);
          }}
        />
      </Field>
      {closed && <Button onClick={onSetUp}>{t("Ansehen, was noch fehlt")}</Button>}
      {retry && (
        <Button disabled={uploading} onClick={retry}>
          {t("Upload erneut versuchen")}
        </Button>
      )}
      {uploading && <p role="status">{t("Die Datei wird geprüft und privat hochgeladen …")}</p>}
      {asset?.status === "missing" && active && (
        <Notice>{t("Ohne Datei lässt sich dieses Produkt nicht bezahlen.")}</Notice>
      )}
    </section>
  );
}
