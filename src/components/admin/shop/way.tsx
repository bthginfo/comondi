"use client";

import { useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import type { CommerceSetupCheck } from "@/lib/commerce/contracts";
import { canShip } from "@/lib/commerce/pricing";
import { commercePageRoutes } from "@/lib/commerce/pages";
import type { SiteModules, WebsiteContent } from "@/lib/types";
import { viewAddress } from "@/lib/workspace-views";
import { useAdminLanguage } from "../admin-language";
import { useConfirmed } from "../admin-kit";
import { Button, Toggle } from "../admin-ui";
import { siteFace } from "../area/post-face";
import paper from "../area/post-paper.module.css";
import { useSiteContent } from "../area/site-context";
import { countWord } from "../area/words";
import { commerceMessage } from "../commerce-admin-model";
import { ProductPicture } from "./product-wall";
import { shopMoney } from "./shop-text";
import styles from "./way.module.css";

type Config = NonNullable<SiteModules["commerce"]>;
interface Station {
  id: string;
  done: boolean;
  title: string;
  text?: string;
  /** Stands below the text while the step is open. */
  more?: ReactNode;
  action?: ReactNode;
}
export const checkLabels = {
  ready: "Eingerichtet",
  missing: "Fehlt noch",
  unverified: "Noch zu prüfen",
  off: "Ausgeschaltet",
};
const TECHNICAL = ["stripe", "paypal-account", "webhook", "access", "downloads", "gate"];

/** Label, state and what is behind it, for everybody who has to look closely. */
export function CheckList({ checks }: { checks: readonly CommerceSetupCheck[] }) {
  const { t } = useAdminLanguage();
  return (
    <ul className={styles.checks}>
      {checks.map(check => (
        <li key={check.id} data-state={check.state}>
          <strong>{t(check.label)}</strong>
          <span>{t(checkLabels[check.state])}</span>
          <p>{commerceMessage(t, check.detail)}</p>
        </li>
      ))}
    </ul>
  );
}

/** What is still missing until the first order, in the order in which it can be done. Only one step is open. */
export function ShopWay({
  content,
  config,
  checks,
  wrong,
  ruleIssue,
  canSetLive,
  live,
  selling,
  busy,
  onAdd,
  onProducts,
  onPages,
  onRules,
  onSetLive,
  onEnable,
  onOpenMail,
  onOpenTemplates,
}: {
  content: WebsiteContent;
  config: Config;
  checks: readonly CommerceSetupCheck[];
  /** Number of products with an entry that cannot be saved. */
  wrong: number;
  /** The first thing that is not right with shipping and taxes, as a sentence. */
  ruleIssue?: string;
  canSetLive: boolean;
  live: boolean;
  /** Everything is in place and visitors can pay. */
  selling: boolean;
  busy: boolean;
  onAdd: () => void;
  onProducts: () => void;
  onPages: () => void;
  onRules: () => void;
  onSetLive: (live: boolean) => void;
  onEnable: (enabled: boolean) => void;
  onOpenMail?: () => void;
  onOpenTemplates?: () => void;
}) {
  const { language, t } = useAdminLanguage();
  const [opened, setOpened] = useState<string | null>(null);
  const [copied, confirmCopied] = useConfirmed();
  const published = useSiteContent()?.published;
  const lacking = (id: string) => {
    const check = checks.find(entry => entry.id === id);
    return check?.required && (check.state === "missing" || check.state === "off") ? check : undefined;
  };
  const offered = config.products.filter(product => product.active);
  // A sample can be tried in the cart, but nobody can pay for it.
  const real = offered.filter(product => !product.sample).length;
  const routes = commercePageRoutes(content);
  const shown = published ? commercePageRoutes(published) : routes;
  const goods = offered.some(canShip);
  const zones = (config.shippingZones ?? []).filter(zone => zone.active && zone.countries.length);
  const nowhere = goods && !zones.length && lacking("shipping");
  const technical = checks.filter(check => check.required && TECHNICAL.includes(check.id));
  const open = technical.filter(check => check.state === "missing" || check.state === "off");
  const paying = technical.length > 0 && !open.length;
  const file = lacking("assets");
  const settings = (check: CommerceSetupCheck, title: string, action: ReactNode): Station => ({
    id: check.id,
    done: false,
    title,
    text: commerceMessage(t, check.detail),
    action,
  });
  const address = lacking("domain"),
    mail = lacking("withdrawal"),
    tax = lacking("taxes");
  const stations: Station[] = [
    {
      id: "products",
      done: real > 0 && !wrong && !file,
      title: !config.products.length
        ? t("Das erste Produkt anlegen")
        : !offered.length
          ? t("Ein Produkt ins Angebot nehmen")
          : wrong
            ? t("Angaben bei den Produkten ergänzen")
            : file
              ? t("Die Datei zum Herunterladen hinterlegen")
              : !real
                ? t("Eigene Produkte anbieten")
                : real === 1
                  ? t("Ein Produkt ist im Angebot")
                  : t("{p1} Produkte sind im Angebot", { p1: countWord(real, language) }),
      text: !config.products.length
        ? t("Ein Bild, ein Name und ein Preis genügen für den Anfang.")
        : !offered.length
          ? t("Angelegt ist schon etwas. Schalten Sie bei einem Produkt „Im Shop anbieten“ ein.")
          : file && !wrong
            ? t("Käufer bekommen sie nach dem Bezahlen, vorher sieht sie niemand.")
            : !real && !wrong
              ? t(
                  "Bisher liegen nur Beispiele im Shop, bezahlen lassen sie sich nicht. Machen Sie eins zu Ihrem Produkt und schalten Sie „Beispielprodukt“ aus.",
                )
              : undefined,
      action: config.products.length ? (
        <Button variant="primary" onClick={onProducts}>
          {t("Produkte öffnen")}
        </Button>
      ) : (
        <Button variant="primary" onClick={onAdd}>
          {t("Produkt hinzufügen")}
        </Button>
      ),
    },
    {
      id: "pages",
      done: Boolean(routes.catalog && routes.cart),
      title:
        routes.catalog && routes.cart
          ? t("Shop und Warenkorb haben ihre Seiten")
          : t("Seiten für Shop und Warenkorb anlegen"),
      text:
        routes.catalog && routes.cart
          ? shown.catalog && shown.cart
            ? t("Zu finden unter {p1} und {p2}.", { p1: routes.catalog.href, p2: routes.cart.href })
            : t("Sie liegen im Entwurf und erscheinen mit dem nächsten Veröffentlichen.")
          : t("Beide kommen mit einem Link ins Menü. Danach lassen sie sich wie jede andere Seite gestalten."),
      action: (
        <Button
          variant="primary"
          disabled={!content.config.modules?.creator?.enabled && !content.config.modules?.commerce}
          onClick={onPages}
        >
          {t("Seiten anlegen")}
        </Button>
      ),
    },
    {
      id: "rules",
      done: !ruleIssue && !tax && !nowhere,
      title: nowhere
        ? t("Festlegen, wohin geliefert wird")
        : ruleIssue || tax
          ? t("Versand und Steuern vervollständigen")
          : goods
            ? t("Der Versand ist geregelt")
            : t("Versand ist nicht nötig"),
      text: nowhere
        ? t("Jedes Land bekommt seinen Preis. Ein Rechenbeispiel zeigt sofort, was eine Bestellung kostet.")
        : (ruleIssue ??
          (tax
            ? commerceMessage(t, tax.detail)
            : !goods
              ? undefined
              : zones.length
                ? zones
                    .map(zone =>
                      zone.shippingCents
                        ? t("{p1} für {p2}", { p1: zone.name, p2: shopMoney(zone.shippingCents, language) })
                        : t("{p1} kostenlos", { p1: zone.name }),
                    )
                    .join(", ")
                : config.shippingCents
                  ? t("Überall für {p1}", { p1: shopMoney(config.shippingCents, language) })
                  : t("Überall kostenlos"))),
      action: (
        <Button variant="primary" onClick={onRules}>
          {t("Versand und Steuern öffnen")}
        </Button>
      ),
    },
    ...(address
      ? [
          settings(
            address,
            t("Die Adresse der Website eintragen"),
            <a className="cms-button cms-button--primary" href={viewAddress("settings")}>
              {t("Einstellungen öffnen")}
            </a>,
          ),
        ]
      : []),
    ...(mail
      ? [
          settings(
            mail,
            t("Den E-Mail-Versand einrichten"),
            onOpenMail ? (
              <Button variant="primary" onClick={onOpenMail}>
                {t("E-Mail-Einstellungen öffnen")}
              </Button>
            ) : (
              <a className="cms-button cms-button--primary" href={viewAddress("settings", { tab: "email" })}>
                {t("E-Mail-Einstellungen öffnen")}
              </a>
            ),
          ),
        ]
      : []),
    {
      id: "payment",
      done: paying,
      title: paying ? t("Die Bezahlung ist angeschlossen") : t("Die Bezahlung anschließen lassen"),
      text: paying
        ? t("Machen Sie vor dem Start einen Testkauf.")
        : checks.some(check => check.id === "paypal-account")
          ? t(
              "Bezahlt wird mit PayPal, über Ihr eigenes Geschäftskonto. Das richtet Ihr technischer Ansprechpartner ein. Zugangsschlüssel gehören nicht in die Inhalte der Website.",
            )
          : t(
              "Bezahlt wird über Stripe, mit Ihrem eigenen Konto. Das richtet Ihr technischer Ansprechpartner ein. Zugangsschlüssel gehören nicht in die Inhalte der Website.",
            ),
      more: technical.length > 0 && (
        <details className={styles.technical}>
          <summary>{t("Was genau fehlt")}</summary>
          <CheckList checks={open} />
        </details>
      ),
      action: open.length > 0 && (
        <Button
          variant="primary"
          done={copied}
          doneLabel={t("Kopiert")}
          onClick={() =>
            void navigator.clipboard
              .writeText(
                [
                  t("Für den Shop auf der Website von {p1} fehlt noch:", { p1: content.config.name }),
                  "",
                  ...open.map(check => `- ${t(check.label)}: ${commerceMessage(t, check.detail)}`),
                ].join("\n"),
              )
              .then(
                () => confirmCopied(t("Kopiert")),
                () => undefined,
              )
          }
        >
          <Copy size={17} strokeWidth={1.8} aria-hidden="true" />
          {t("Nachricht an die Technik kopieren")}
        </Button>
      ),
    },
    {
      id: "show",
      done: canSetLive && live,
      title: canSetLive && live ? t("Der Shop ist auf der Website zu sehen") : t("Den Shop auf der Website zeigen"),
      text:
        canSetLive && live
          ? undefined
          : paying
            ? t("Ab dann können Besucher bestellen.")
            : t("Das geht auch jetzt schon: Besucher sehen die Produkte, bezahlen können sie noch nicht."),
      more: !canSetLive && (
        <Toggle
          label={t("Neue Verkäufe auf der Website aktivieren")}
          checked={config.enabled}
          onChange={onEnable}
          hint={t(
            "Als Entwurf speichern und anschließend die Website veröffentlichen. Eine eingerichtete Zahlungsanbindung ist zusätzlich erforderlich. Bestellungen bleiben auch nach dem Ausschalten verwaltbar.",
          )}
        />
      ),
      action: canSetLive && (
        <Button variant="live" busy={busy} disabled={busy} onClick={() => onSetLive(true)}>
          {t("Shop zeigen")}
        </Button>
      ),
    },
  ];
  const first = stations.find(station => !station.done)?.id;
  const current = opened ?? first;
  const needed = checks.filter(check => check.required),
    extras = checks.filter(check => !check.required);
  return (
    <div className={styles.layout}>
      <div>
        <ol className={styles.way}>
          {stations.map((station, index) => {
            const now = station.id === current && !station.done;
            return (
              <li key={station.id} data-done={station.done || undefined} data-now={now || undefined}>
                <span className={styles.mark}>
                  {station.done ? <Check size={16} strokeWidth={2.4} aria-label={t("Erledigt")} /> : index + 1}
                </span>
                {station.done ? (
                  <h2>{station.title}</h2>
                ) : (
                  <h2>
                    <button type="button" aria-expanded={now} onClick={() => setOpened(station.id)}>
                      {station.title}
                    </button>
                  </h2>
                )}
                {(now || station.done) && station.text && <p>{station.text}</p>}
                {now && station.more}
                {now && station.action && (
                  <div data-help={station.id === "show" ? "commerce-visibility" : undefined}>{station.action}</div>
                )}
                {station.done && station.id === "pages" && onOpenTemplates && (
                  <button type="button" className={styles.link} onClick={onOpenTemplates}>
                    {t("Vorlagen für Shop-Seiten ansehen")}
                  </button>
                )}
              </li>
            );
          })}
        </ol>
        {extras.length > 0 && (
          <details className={styles.extras}>
            <summary>
              {extras.some(check => check.id === "paypal")
                ? t("Kann noch dazukommen: Bestellmails und PayPal")
                : t("Kann noch dazukommen: Bestellmails")}
            </summary>
            <CheckList checks={extras} />
          </details>
        )}
        {needed.length > 0 && (
          <details className={styles.extras}>
            <summary>{t("Alle Voraussetzungen im Einzelnen")}</summary>
            <CheckList checks={needed} />
          </details>
        )}
      </div>
      <ShopWindow content={content} config={config} open={selling} />
    </div>
  );
}

/** The shop window: the products as they stand there for the website, with the sign in the door. */
export function ShopWindow({ content, config, open }: { content: WebsiteContent; config: Config; open: boolean }) {
  const { language, t } = useAdminLanguage();
  const offered = config.products.filter(product => product.active);
  const shown = (offered.length ? offered : config.products).slice(0, 4);
  return (
    <figure className={`${paper.paper} ${styles.window}`} style={siteFace(content.config)}>
      <figcaption className={styles.sign}>
        <span className={paper.heading}>{open ? t("Geöffnet") : t("Geschlossen")}</span>
      </figcaption>
      <p className={paper.heading}>{content.config.name}</p>
      {shown.length ? (
        <ul>
          {shown.map(product => (
            <li key={product.id}>
              <ProductPicture product={product} name={product.title.trim() || t("Ohne Namen")} />
              <span>{product.title}</span>
              <span>{shopMoney(product.priceCents, language)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.bare}>{t("Hier steht bald Ihr erstes Produkt.")}</p>
      )}
    </figure>
  );
}
