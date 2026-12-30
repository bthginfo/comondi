"use client";

import { useRef, useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import {
  canPickUp,
  canShip,
  DELIVERY_COUNTRIES,
  catalogRuleIssues,
  type PickupPoint,
  type ShippingZone,
  type TaxRule,
} from "@/lib/commerce/pricing";
import type { SiteModules } from "@/lib/types";
import { useAdminLanguage } from "./admin-language";
import { Button, Field, Input, Notice, Select, Textarea, Toggle } from "./admin-ui";
import { BusinessNumberInput } from "./business-number-input";
import { commerceMessage } from "./commerce-admin-model";
import { ShopExample } from "./shop/example";
import { RuleRow } from "./shop/rule-row";
import { countries, rateText, shopMoney } from "./shop/shop-text";
import styles from "./shop/rules.module.css";

type Config = NonNullable<SiteModules["commerce"]>;

/** Shipping and taxes as lines that say what they do, and beside them the receipt they lead to. */
export function CommerceRules({
  config,
  name,
  onChange,
  onRemoved,
}: {
  config: Config;
  /** The name of the website, it stands on the receipt. */
  name: string;
  onChange: (config: Config) => void;
  onRemoved: (text: string, undo: () => void) => void;
}) {
  const { language, t } = useAdminLanguage();
  const [open, setOpen] = useState<string | null>(null);
  const latest = useRef(config);
  latest.current = config;
  const rules = config.taxRules || [],
    zones = config.shippingZones || [];
  const issues = catalogRuleIssues(config);
  const toggle = (id: string) => setOpen(open === id ? null : id);
  const money = (cents: number) => shopMoney(cents, language);
  const goods = config.products.some(canShip);
  const things = config.products.filter(product => product.kind === "physical"),
    collected = things.filter(canPickUp).length;
  const pickup = config.pickup;
  function setPickup(patch: Partial<PickupPoint>) {
    const next = { place: "", ...pickup, ...patch };
    const { pickup: _pickup, ...rest } = config;
    onChange(next.place || next.note || next.noteEn ? { ...config, pickup: next } : rest);
  }
  function setDays(patch: Partial<NonNullable<Config["deliveryDays"]>>) {
    const next = { ...config.deliveryDays, ...patch };
    const { deliveryDays: _days, ...rest } = config;
    // One number is enough; the other field follows until it gets its own.
    const min = next.min ?? next.max,
      max = next.max ?? next.min;
    onChange(min === undefined || max === undefined ? rest : { ...config, deliveryDays: { min, max } });
  }

  const setZone = (id: string, patch: Partial<ShippingZone>) =>
    onChange({ ...config, shippingZones: zones.map(zone => (zone.id === id ? { ...zone, ...patch } : zone)) });
  const setRule = (id: string, patch: Partial<TaxRule>) =>
    onChange({ ...config, taxRules: rules.map(rule => (rule.id === id ? { ...rule, ...patch } : rule)) });
  function addZone() {
    const id = crypto.randomUUID();
    const first = !zones.length;
    onChange({
      ...config,
      shippingZones: [
        ...zones,
        // The first area takes over what applied everywhere until now.
        {
          id,
          name: first ? "Deutschland" : "Neues Liefergebiet",
          countries: first ? ["DE"] : [],
          shippingCents: first && Number.isInteger(config.shippingCents) ? config.shippingCents : 0,
          ...(first && Number.isInteger(config.freeShippingAboveCents)
            ? { freeAboveCents: config.freeShippingAboveCents }
            : {}),
          // With a single rule there is nothing to choose.
          ...(rules.length === 1 ? { taxRuleId: rules[0].id } : {}),
          active: true,
        },
      ],
    });
    setOpen(id);
  }
  function addRule() {
    const id = crypto.randomUUID();
    onChange({ ...config, taxRules: [...rules, { id, name: "Neue Steuerregel", rate: 0, note: "" }] });
    setOpen(id);
  }
  function removeZone(zone: ShippingZone) {
    const place = zones.indexOf(zone);
    onChange({ ...config, shippingZones: zones.filter(entry => entry.id !== zone.id) });
    onRemoved(t("„{p1}“ ist entfernt.", { p1: zone.name || t("Ohne Namen") }), () => {
      const now = latest.current.shippingZones || [];
      if (now.some(entry => entry.id === zone.id)) return;
      onChange({ ...latest.current, shippingZones: [...now.slice(0, place), zone, ...now.slice(place)] });
    });
  }
  function removeRule(rule: TaxRule) {
    const place = rules.indexOf(rule);
    onChange({ ...config, taxRules: rules.filter(entry => entry.id !== rule.id) });
    onRemoved(t("„{p1}“ ist entfernt.", { p1: rule.name || t("Ohne Namen") }), () => {
      const now = latest.current.taxRules || [];
      if (now.some(entry => entry.id === rule.id)) return;
      onChange({ ...latest.current, taxRules: [...now.slice(0, place), rule, ...now.slice(place)] });
    });
  }
  const priceOf = (cents: number, free?: number) =>
    !Number.isFinite(cents)
      ? t("Preis prüfen")
      : !cents
        ? t("kostenlos")
        : free !== undefined && Number.isFinite(free)
          ? t("{p1}, ab {p2} kostenlos", { p1: money(cents), p2: money(free) })
          : money(cents);
  const placesOf = (codes: readonly string[]) => {
    const names = countries(codes, language);
    return names.length > 4
      ? t("{p1} und {p2} weitere Länder", { p1: names.slice(0, 3).join(", "), p2: names.length - 3 })
      : names.join(", ");
  };
  return (
    <div className={styles.layout}>
      <div>
        {issues.length > 0 && (
          <Notice tone="error">
            {issues
              .slice(0, 3)
              .map(issue => commerceMessage(t, issue))
              .join(" ")}
          </Notice>
        )}
        <section className={styles.set} aria-labelledby="shop-shipping">
          <header>
            <h2 id="shop-shipping">{t("Versand")}</h2>
            <p>
              {zones.length
                ? t("Das Lieferland wählt der Besucher vor der Kasse. Geliefert wird nur in diese Länder.")
                : goods
                  ? t("Ohne Liefergebiete gilt überall derselbe Preis.")
                  : t("Nur Produkte, die verschickt werden, brauchen das.")}
            </p>
          </header>
          {zones.length ? (
            <ul className={styles.rows}>
              {zones.map(zone => {
                const taken = new Set(
                  zones.filter(entry => entry.id !== zone.id && entry.active).flatMap(entry => entry.countries),
                );
                return (
                  <RuleRow
                    key={zone.id}
                    id={zone.id}
                    title={zone.name || t("Ohne Namen")}
                    detail={
                      zone.countries.length
                        ? zone.countries.length === 1 && countries(zone.countries, language)[0] === zone.name
                          ? undefined
                          : placesOf(zone.countries)
                        : t("Noch ohne Land")
                    }
                    value={zone.active ? priceOf(zone.shippingCents, zone.freeAboveCents) : t("ausgeschaltet")}
                    quiet={!zone.active}
                    open={open === zone.id}
                    onToggle={() => toggle(zone.id)}
                  >
                    <Field label={t("Name")}>
                      <Input
                        maxLength={100}
                        value={zone.name}
                        onChange={event => setZone(zone.id, { name: event.target.value })}
                      />
                    </Field>
                    <Field label={t("Länder")} hint={t("Jedes Land gehört zu höchstens einem aktiven Gebiet.")}>
                      <Select
                        value=""
                        onChange={event =>
                          event.target.value && setZone(zone.id, { countries: [...zone.countries, event.target.value] })
                        }
                      >
                        <option value="">{t("Land hinzufügen")}</option>
                        {Object.keys(DELIVERY_COUNTRIES)
                          .filter(code => !zone.countries.includes(code) && !taken.has(code))
                          .map(code => [code, countries([code], language)[0]] as const)
                          .sort((one, two) => one[1].localeCompare(two[1], language))
                          .map(([code, label]) => (
                            <option value={code} key={code}>
                              {label}
                            </option>
                          ))}
                      </Select>
                    </Field>
                    {zone.countries.length > 0 && (
                      <ul className={styles.countries}>
                        {countries(zone.countries, language).map((label, index) => (
                          <li key={zone.countries[index]}>
                            {label}
                            <button
                              type="button"
                              aria-label={t("{0} aus dem Liefergebiet entfernen", { 0: label })}
                              onClick={() =>
                                setZone(zone.id, { countries: zone.countries.filter((_, place) => place !== index) })
                              }
                            >
                              <X size={15} strokeWidth={2} aria-hidden="true" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className={styles.pair}>
                      <Field label={t("Versandkosten in Euro")}>
                        <BusinessNumberInput
                          value={zone.shippingCents}
                          money
                          max={100000}
                          onChange={value => setZone(zone.id, { shippingCents: value ?? Number.NaN })}
                        />
                      </Field>
                      <Field label={t("Kostenlos ab")} hint={t("Kann leer bleiben.")}>
                        <BusinessNumberInput
                          value={zone.freeAboveCents}
                          optional
                          money
                          max={10000000}
                          onChange={value => setZone(zone.id, { freeAboveCents: value })}
                        />
                      </Field>
                    </div>
                    {rules.length > 0 && (
                      <Field label={t("Steuer auf den Versand")}>
                        <Select
                          value={zone.taxRuleId || ""}
                          onChange={event => setZone(zone.id, { taxRuleId: event.target.value || undefined })}
                        >
                          <option value="">{t("Steuerregel wählen")}</option>
                          {rules.map(rule => (
                            <option key={rule.id} value={rule.id}>
                              {t("{p1}, {p2}", { p1: rule.name, p2: rateText(rule.rate, language, t) })}
                            </option>
                          ))}
                        </Select>
                      </Field>
                    )}
                    <Toggle
                      label={t("Hierhin liefern")}
                      checked={zone.active}
                      onChange={active => setZone(zone.id, { active })}
                    />
                    <Button variant="quiet" className={styles.remove} onClick={() => removeZone(zone)}>
                      <Trash2 size={17} strokeWidth={1.8} aria-hidden="true" />
                      {t("Liefergebiet entfernen")}
                    </Button>
                  </RuleRow>
                );
              })}
            </ul>
          ) : (
            <div className={styles.pair}>
              <Field label={t("Versandkosten in Euro")} hint={t("0 = kostenloser Versand.")}>
                <BusinessNumberInput
                  value={config.shippingCents}
                  money
                  max={100000}
                  onChange={value => onChange({ ...config, shippingCents: value ?? Number.NaN })}
                />
              </Field>
              <Field label={t("Kostenlos ab")} hint={t("Kann leer bleiben.")}>
                <BusinessNumberInput
                  value={config.freeShippingAboveCents}
                  optional
                  money
                  max={10000000}
                  onChange={value => onChange({ ...config, freeShippingAboveCents: value })}
                />
              </Field>
            </div>
          )}
          <Button onClick={addZone} disabled={zones.length >= 20}>
            <Plus size={17} strokeWidth={1.9} aria-hidden="true" />
            {t("Liefergebiet hinzufügen")}
          </Button>
          {goods && (
            <div className={styles.pair}>
              <Field
                label={t("Lieferzeit von")}
                hint={t("In Werktagen. Steht im Shop bei jedem Produkt, das verschickt wird.")}
              >
                <BusinessNumberInput
                  value={config.deliveryDays?.min}
                  optional
                  min={1}
                  max={365}
                  decimals={0}
                  onChange={min => (min === undefined ? setDays({ min, max: undefined }) : setDays({ min }))}
                />
              </Field>
              <Field label={t("bis")}>
                <BusinessNumberInput
                  value={config.deliveryDays?.max}
                  optional
                  min={1}
                  max={365}
                  decimals={0}
                  onChange={max => (max === undefined ? setDays({ min: undefined, max }) : setDays({ max }))}
                />
              </Field>
            </div>
          )}
        </section>
        <section className={styles.set} aria-labelledby="shop-pickup">
          <header>
            <h2 id="shop-pickup">{t("Abholung")}</h2>
            <p>
              {!things.length
                ? t("Nur Produkte zum Anfassen lassen sich abholen.")
                : !collected
                  ? t("Noch kein Produkt lässt sich abholen. Das stellen Sie beim Produkt ein oder hier für alle.")
                  : collected === things.length
                    ? t("Alle Produkte lassen sich abholen, ohne Versandkosten.")
                    : t("{p1} von {p2} Produkten lassen sich abholen, ohne Versandkosten.", {
                        p1: collected,
                        p2: things.length,
                      })}
            </p>
          </header>
          <div className={styles.column}>
            <Field label={t("Abholort")} hint={t("Steht im Shop, in der Bestellung und in der Mail.")}>
              <Input
                maxLength={200}
                value={pickup?.place ?? ""}
                onChange={event => setPickup({ place: event.target.value })}
              />
            </Field>
            <Field label={t("Hinweis zur Abholung")} hint={t("Zum Beispiel, wann jemand da ist.")}>
              <Textarea
                rows={2}
                maxLength={400}
                value={pickup?.note ?? ""}
                onChange={event => setPickup({ note: event.target.value || undefined })}
              />
            </Field>
            <Field label={t("Hinweis auf Englisch")} hint={t("Kann leer bleiben.")}>
              <Textarea
                rows={2}
                maxLength={400}
                value={pickup?.noteEn ?? ""}
                onChange={event => setPickup({ noteEn: event.target.value || undefined })}
              />
            </Field>
          </div>
          {things.length > 0 && !collected && (
            <Button
              onClick={() =>
                onChange({
                  ...config,
                  products: config.products.map(product =>
                    product.kind === "physical" ? { ...product, delivery: "both" } : product,
                  ),
                })
              }
            >
              {t("Abholung bei allen Produkten anbieten")}
            </Button>
          )}
        </section>
        <section className={styles.set} aria-labelledby="shop-taxes">
          <header>
            <h2 id="shop-taxes">{t("Steuern")}</h2>
            <p>
              {rules.length
                ? t("Alle Preise im Shop sind Endpreise. Die Steuer steckt darin und steht auf dem Beleg.")
                : t(
                    "Noch steht keine Umsatzsteuer auf dem Beleg. Sobald es eine Regel gibt, braucht jedes Produkt im Angebot eine davon.",
                  )}
            </p>
          </header>
          {rules.length > 0 && (
            <ul className={styles.rows}>
              {rules.map(rule => {
                const used = config.products.filter(product => product.taxRuleId === rule.id).length;
                const needed = used > 0 || zones.some(zone => zone.taxRuleId === rule.id);
                return (
                  <RuleRow
                    key={rule.id}
                    id={rule.id}
                    title={rule.name || t("Ohne Namen")}
                    detail={
                      used === 1
                        ? t("Gilt für ein Produkt")
                        : used
                          ? t("Gilt für {p1} Produkte", { p1: used })
                          : undefined
                    }
                    value={rateText(rule.rate, language, t)}
                    quiet={!needed}
                    open={open === rule.id}
                    onToggle={() => toggle(rule.id)}
                  >
                    <div className={styles.pair}>
                      <Field label={t("Name")}>
                        <Input
                          maxLength={100}
                          value={rule.name}
                          onChange={event => setRule(rule.id, { name: event.target.value })}
                        />
                      </Field>
                      <Field label={t("Satz in Prozent")}>
                        <BusinessNumberInput
                          value={rule.rate}
                          min={0}
                          max={100}
                          onChange={value => setRule(rule.id, { rate: value ?? Number.NaN })}
                        />
                      </Field>
                    </div>
                    <Field
                      label={t("Hinweis auf dem Beleg")}
                      hint={t("Optional, zum Beispiel die für Ihr Unternehmen zutreffende Steuerbefreiung.")}
                    >
                      <Textarea
                        rows={3}
                        maxLength={400}
                        value={rule.note || ""}
                        onChange={event => setRule(rule.id, { note: event.target.value })}
                      />
                    </Field>
                    <p className={styles.note}>
                      {t("Der Satz gilt in jedem Lieferland gleich, er passt sich nicht von selbst an.")}
                    </p>
                    {needed ? (
                      <p className={styles.note}>
                        {t("Entfernen geht, sobald kein Produkt und kein Versand sie mehr braucht.")}
                      </p>
                    ) : (
                      <Button variant="quiet" className={styles.remove} onClick={() => removeRule(rule)}>
                        <Trash2 size={17} strokeWidth={1.8} aria-hidden="true" />
                        {t("Steuerregel entfernen")}
                      </Button>
                    )}
                  </RuleRow>
                );
              })}
            </ul>
          )}
          <Button onClick={addRule} disabled={rules.length >= 30}>
            <Plus size={17} strokeWidth={1.9} aria-hidden="true" />
            {t("Steuerregel hinzufügen")}
          </Button>
        </section>
      </div>
      <aside className={styles.beside}>
        <ShopExample config={config} name={name} />
      </aside>
    </div>
  );
}
