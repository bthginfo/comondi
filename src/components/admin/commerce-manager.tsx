"use client";

import { useRef, useState } from "react";
import {
  ExternalLink,
  EyeOff,
  LayoutTemplate,
  ListChecks,
  MonitorPlay,
  Pencil,
  Plus,
  RefreshCw,
  Shapes,
} from "lucide-react";
import { catalogRuleIssues, type ProductGroup } from "@/lib/commerce/pricing";
import type { CommerceOrder } from "@/lib/commerce/model";
import type { CommerceProduct, MediaAsset, SiteModules, WebsiteContent } from "@/lib/types";
import { useAdminLanguage } from "./admin-language";
import { announce, Skeleton } from "./admin-kit";
import { ApiError, Button, Notice, Select } from "./admin-ui";
import { Area, AreaEmpty, AreaHead, AreaTools, MoreMenu, UndoHint, useUndo, type MenuEntry } from "./area/area";
import { latestMail } from "@/lib/commerce/contracts";
import { SidePanel } from "./area/side-panel";
import {
  commerceMessage,
  commerceProductIssues,
  newCommerceProductSlug,
  prepareCommercePages,
} from "./commerce-admin-model";
import { CommerceRules } from "./commerce-rules";
import { AboveBar, DraftBar } from "./day/draft-bar";
import { useUnpublished } from "./day/use-unpublished";
import { ViewSwitch } from "./day/view-switch";
import { GroupsPanel } from "./shop/groups-panel";
import { OrderDetail, type OrderAction } from "./shop/order-detail";
import { Orders } from "./shop/orders";
import { noteOf } from "./shop/parcel-note";
import { ProductPanel } from "./shop/product-panel";
import { ProductWall } from "./shop/product-wall";
import {
  buyerName,
  isSent,
  ordersHeadline,
  productsHeadline,
  rulesHeadline,
  waitsForUs,
  type OrderStep,
} from "./shop/shop-text";
import { shopError, useShop } from "./shop/use-shop";
import { ShopWay } from "./shop/way";
import styles from "./commerce-manager.module.css";

type Props = {
  liveStatus?: boolean;
  onSetLive?: (value: boolean) => void;
  liveBusy?: boolean;
  /** The local example: no orders, no server. */
  isolated?: boolean;
  ordersOnly?: boolean;
  content: WebsiteContent;
  savedContent?: WebsiteContent;
  media?: MediaAsset[];
  onUpload?: (file: File) => Promise<MediaAsset>;
  onChange: (value: WebsiteContent) => void;
  onSave: () => Promise<void>;
  onOpenEditor?: () => void;
  onOpenTemplates?: () => void;
  onOpenSettings?: () => void;
  dirty: boolean;
  busy: boolean;
};
type View = "orders" | "products" | "shipping" | "setup";
const emptyConfig: NonNullable<SiteModules["commerce"]> = {
  enabled: false,
  currency: "EUR",
  shippingCents: 0,
  products: [],
};
/** What lies open beside the list. */
type Beside =
  { kind: "order"; order: CommerceOrder } | { kind: "product"; id: string; fresh?: boolean } | { kind: "groups" };

export function CommerceManager({
  liveStatus,
  onSetLive,
  liveBusy,
  isolated = false,
  ordersOnly = false,
  content,
  savedContent,
  media = [],
  onUpload,
  onChange,
  onSave,
  onOpenEditor,
  onOpenTemplates,
  onOpenSettings,
  dirty,
  busy,
}: Props) {
  const { t, language } = useAdminLanguage();
  const config = content.config.modules?.commerce ?? emptyConfig;
  const latest = useRef({ content, config });
  latest.current = { content, config };
  const canSetLive = !isolated && !ordersOnly && liveStatus !== undefined && Boolean(onSetLive);
  const live = liveStatus === true;
  const savedShop = savedContent?.config.modules?.commerce;
  const shop = useShop(isolated, JSON.stringify(savedShop));
  const { snapshot } = shop;
  const unpublished = useUnpublished("commerce", savedShop) && !isolated && !ordersOnly;
  const undo = useUndo();
  const [chosen, setChosen] = useState<View | null>(ordersOnly ? "orders" : isolated ? "products" : null),
    [beside, setBeside] = useState<Beside | null>(null),
    [search, setSearch] = useState(""),
    [searching, setSearching] = useState(false),
    [status, setStatus] = useState("all"),
    [group, setGroup] = useState(""),
    [problem, setProblem] = useState<{ id: string; text: string } | null>(null),
    [failedUpload, setFailedUpload] = useState<{ productId: string; file: File } | null>(null);
  const selling = !ordersOnly && snapshot?.connection.checkout === true;
  const view: View | null =
    chosen ?? (!snapshot && !shop.loadError ? null : selling || snapshot?.orders.some(waitsForUs) ? "orders" : "setup");

  const change = (next: typeof config) => {
    const { content } = latest.current;
    onChange({ ...content, config: { ...content.config, modules: { ...content.config.modules, commerce: next } } });
  };
  function show(next: View) {
    setChosen(next);
    setBeside(null);
    setSearch("");
    setSearching(false);
    setProblem(null);
  }
  const issues = commerceProductIssues(config.products);
  const invalidProducts = Object.keys(issues);
  const ruleIssues = catalogRuleIssues(config);
  const shippingInvalid =
    !Number.isInteger(config.shippingCents) ||
    config.shippingCents < 0 ||
    config.shippingCents > 100000 ||
    (config.freeShippingAboveCents !== undefined &&
      (!Number.isInteger(config.freeShippingAboveCents) ||
        config.freeShippingAboveCents < 0 ||
        config.freeShippingAboveCents > 10000000));
  const ruleIssue = shippingInvalid
    ? t("Bitte gültige Beträge verwenden. Versandkosten: 0 bis 1.000 €.")
    : ruleIssues.length
      ? commerceMessage(t, ruleIssues[0])
      : undefined;
  const blocked = invalidProducts.length > 0 || shippingInvalid || ruleIssues.length > 0;

  function openProduct(id: string, fresh?: boolean) {
    if (view !== "products") show("products");
    setBeside({ kind: "product", id, fresh });
  }
  /** Where the first thing stands that keeps the draft from being saved. */
  function toFault() {
    const untaxed = config.products.find(product => product.active && !product.taxRuleId);
    if (invalidProducts.length) openProduct(invalidProducts[0]);
    else if (config.productGroups?.some(entry => !entry.name.trim())) {
      show("products");
      setBeside({ kind: "groups" });
    } else if (config.taxRules?.length && untaxed) openProduct(untaxed.id);
    else show("shipping");
  }
  function addProduct() {
    const product: CommerceProduct = {
      id: crypto.randomUUID(),
      slug: newCommerceProductSlug(config.products),
      title: "Neues Produkt",
      description: "",
      priceCents: 1000,
      kind: "physical",
      active: false,
      ...(group ? { groupId: group } : {}),
    };
    change({ ...config, products: [...config.products, product] });
    openProduct(product.id, true);
  }
  function removeProduct(product: CommerceProduct) {
    const place = config.products.indexOf(product);
    change({ ...config, products: config.products.filter(entry => entry.id !== product.id) });
    setBeside(null);
    undo.show(t("„{p1}“ ist entfernt.", { p1: product.title.trim() || t("Neues Produkt") }), () => {
      const now = latest.current.config;
      if (now.products.some(entry => entry.id === product.id)) return;
      change({ ...now, products: [...now.products.slice(0, place), product, ...now.products.slice(place)] });
    });
  }
  function removeGroup(entry: ProductGroup) {
    const groups = config.productGroups ?? [];
    const place = groups.indexOf(entry);
    change({ ...config, productGroups: groups.filter(other => other.id !== entry.id) });
    undo.show(t("„{p1}“ ist entfernt.", { p1: entry.name || t("Ohne Namen") }), () => {
      const now = latest.current.config.productGroups ?? [];
      if (now.some(other => other.id === entry.id)) return;
      change({ ...latest.current.config, productGroups: [...now.slice(0, place), entry, ...now.slice(place)] });
    });
  }

  async function act(order: CommerceOrder, action: OrderAction, tracking?: string) {
    setProblem(null);
    const name = buyerName(order) || order.id.slice(0, 8);
    try {
      const next = await shop.act(order.id, action, tracking);
      if (action === "fulfill" && next?.fulfillment === "fulfilled")
        undo.show(
          next.pickup
            ? next.pickupMail?.status === "sent"
              ? t("Die Bestellung von {p1} liegt bereit, die Mail dazu ist verschickt.", { p1: name })
              : t("Die Bestellung von {p1} liegt bereit. Die Mail dazu ist noch nicht verschickt.", { p1: name })
            : isSent(next)
              ? t("Die Bestellung von {p1} ist verschickt.", { p1: name })
              : t("Die Bestellung von {p1} ist erledigt.", { p1: name }),
          () => void act(next, "reopen"),
        );
      else if (action === "reopen")
        announce(t("Die Auslieferung ist zurückgenommen. Die Bestellung gilt wieder als noch nicht ausgeliefert."));
      else if (action === "release")
        undo.show(
          next?.status === "expired" || next?.status === "failed"
            ? t("Die Bestellung ist freigegeben. Die reservierten Artikel sind wieder verfügbar.")
            : t("Zu dieser Bestellung gibt es eine Zahlung. Der aktuelle Stand wurde übernommen."),
        );
      else if (action === "retry-mail") {
        const mail = next && latestMail(next).status;
        if (mail === "sent") announce(t("Der Versand der Bestellmail wurde bestätigt."));
        else
          fail(
            order,
            mail === "not-configured"
              ? "Die Bestellmail wurde nicht versendet. Richten Sie zuerst den E-Mail-Versand ein."
              : mail === "failed"
                ? "Die Bestellmail konnte nicht versendet werden. Prüfen Sie die E-Mail-Verbindung und versuchen Sie es erneut."
                : "Der Versand ist noch nicht bestätigt. Aktualisieren Sie den Bestellstatus.",
          );
      }
    } catch (reason) {
      fail(order, shopError(reason));
    }
  }
  /** Beside the order when it lies open, otherwise at the lower edge. */
  function fail(order: CommerceOrder, message: string) {
    setProblem({ id: order.id, text: t(message) });
    if (beside?.kind !== "order" || beside.order.id !== order.id) undo.show(t(message), undefined, true);
  }
  function step(order: CommerceOrder, next: OrderStep) {
    if (next === "done") void act(order, "fulfill", noteOf(order));
    else if (next === "mail") void act(order, "retry-mail");
    else setBeside({ kind: "order", order });
  }
  async function upload(productId: string, file: File) {
    setFailedUpload(null);
    try {
      const result = await shop.upload(productId, file);
      if (result)
        undo.show(
          t("„{0}“ ist im privaten Speicher hinterlegt. Die Datei wird sofort für dieses Produkt verwendet.", {
            0: result.filename,
          }),
        );
    } catch (reason) {
      undo.show(t(shopError(reason)), undefined, true);
      if (file.size > 0 && file.size <= 4 * 1024 * 1024 && (!(reason instanceof ApiError) || reason.status >= 500))
        setFailedUpload({ productId, file });
    }
  }

  const leftOf = (product: CommerceProduct) =>
    snapshot?.inventory?.find(entry => entry.productId === product.id)?.available ?? product.stock;
  const toSetup = !isolated && !ordersOnly && view !== "setup" && Boolean(snapshot) && !selling;
  const headline =
    view === "products"
      ? productsHeadline(config.products, leftOf, language, t)
      : view === "shipping"
        ? {
            title: rulesHeadline(config, language, t),
            state: t("Der Beleg rechnet mit, während Sie schreiben."),
          }
        : view === "setup"
          ? selling
            ? { title: t("Der Shop verkauft."), state: t("Alles Nötige ist eingerichtet.") }
            : {
                title: live
                  ? t("Der Shop ist zu sehen, verkauft aber noch nicht.")
                  : t("Der Shop verkauft noch nicht."),
                state: t("Das fehlt noch, am besten in dieser Reihenfolge."),
              }
          : snapshot
            ? ordersHeadline(snapshot.orders, language, t)
            : { title: ordersOnly ? t("Bestellungen") : t("Shop"), state: "" };
  const wanted = search.trim().toLocaleLowerCase("de");
  const inGroup = config.products.some(product => product.groupId === group) ? group : "";
  const shown = config.products.filter(
    product =>
      (!inGroup || product.groupId === inGroup) &&
      `${product.title} ${product.titleEn ?? ""} ${product.slug}`.toLocaleLowerCase("de").includes(wanted),
  );
  const menu: MenuEntry[] = [
    ...(isolated ? [] : [{ label: t("Neu laden"), icon: RefreshCw, onSelect: () => void shop.refresh() }]),
    ...(ordersOnly
      ? []
      : [
          {
            label: t("Produktgruppen"),
            icon: Shapes,
            onSelect: () => {
              if (view !== "products") show("products");
              setBeside({ kind: "groups" });
            },
          },
        ]),
    ...(onOpenTemplates
      ? [{ label: t("Vorlagen für Shop-Seiten"), icon: LayoutTemplate, onSelect: onOpenTemplates }]
      : []),
    ...(onOpenEditor && !ordersOnly
      ? [{ label: t("Vorschau und veröffentlichen"), icon: MonitorPlay, onSelect: onOpenEditor }]
      : []),
    ...(selling ? [{ label: t("Einrichtung ansehen"), icon: ListChecks, onSelect: () => show("setup") }] : []),
    ...(canSetLive && live
      ? [
          {
            label: t("Kasse, Rechnung und Mails ansehen"),
            icon: ExternalLink,
            href: language === "en" ? "/en/checkout/preview" : "/checkout/vorschau",
            external: true,
          },
          {
            label: t("Shop von der Website nehmen"),
            icon: EyeOff,
            separated: true,
            disabled: liveBusy,
            onSelect: () => onSetLive?.(false),
          },
        ]
      : []),
  ];
  const add = (primary: boolean) => (
    <Button
      variant={primary ? "primary" : undefined}
      data-help="commerce-add-product"
      disabled={busy}
      onClick={addProduct}
    >
      <Plus size={17} strokeWidth={1.9} aria-hidden="true" />
      {t("Produkt hinzufügen")}
    </Button>
  );
  const product = beside?.kind === "product" ? config.products.find(entry => entry.id === beside.id) : undefined;
  const order =
    beside?.kind === "order"
      ? (snapshot?.orders.find(entry => entry.id === beside.order.id) ?? beside.order)
      : undefined;
  const close = () => setBeside(null);
  const barShown = !ordersOnly && (dirty || busy || (unpublished && Boolean(onOpenEditor)));
  return (
    <Area className={styles.shop}>
      <AreaHead
        title={headline.title}
        inline={view !== "products" || !config.products.length}
        actions={
          <>
            {view === "products" && config.products.length > 0 && add(true)}
            {menu.length > 0 && <MoreMenu label={t("Weitere Aktionen")} items={menu} />}
          </>
        }
      >
        {headline.state && <p>{headline.state}</p>}
        {isolated && (
          <p>
            {t(
              "Lokales Shop-Beispiel. Es werden keine Zahlungen ausgelöst, Dateien ausgeliefert oder echten Bestellungen angelegt.",
            )}
          </p>
        )}
        {toSetup && (
          <p>
            {live ? t("Der Shop ist zu sehen, verkauft aber noch nicht.") : t("Der Shop verkauft noch nicht.")}{" "}
            <button type="button" onClick={() => show("setup")}>
              {t("Was noch fehlt")}
            </button>
          </p>
        )}
      </AreaHead>
      {!isolated && shop.loadError && (
        <div className={styles.failed}>
          <Notice tone="error">
            {t("Der aktuelle Shopstatus konnte nicht geladen werden.")} {t(shop.loadError)}
          </Notice>
          <Button busy={shop.loading} onClick={() => void shop.refresh()}>
            {t("Erneut laden")}
          </Button>
        </div>
      )}
      {!isolated && (
        <AreaTools
          className={styles.tools}
          search={
            view === "orders" && snapshot && snapshot.orders.length + snapshot.archivedOrders > 0
              ? {
                  value: search,
                  onChange: setSearch,
                  open: searching,
                  onOpen: setSearching,
                  label: t("Bestellungen suchen"),
                  placeholder: t("Name, E-Mail, Produkt oder Nummer"),
                }
              : view === "products" && (config.products.length > 6 || searching)
                ? {
                    value: search,
                    onChange: setSearch,
                    open: searching,
                    onOpen: setSearching,
                    label: t("Produkte suchen"),
                    placeholder: t("Produkt suchen …"),
                  }
                : undefined
          }
          end={
            view === "orders" &&
            snapshot &&
            (snapshot.orders.length > 4 || status !== "all") && (
              <Select
                className={styles.filter}
                aria-label={t("Bestellungen nach Zahlungsstatus filtern")}
                value={status}
                onChange={event => setStatus(event.target.value)}
              >
                <option value="all">{t("Alle Zahlungsstände")}</option>
                <option value="pending">{t("Zahlung offen")}</option>
                <option value="processing">{t("Zahlung wird verarbeitet")}</option>
                <option value="paid">{t("Bezahlt")}</option>
                <option value="expired">{t("Abgelaufen")}</option>
                <option value="failed">{t("Fehlgeschlagen")}</option>
                <option value="refunded">{t("Erstattet")}</option>
              </Select>
            )
          }
        >
          {!ordersOnly && (
            <div className={styles.views}>
              <ViewSwitch
                label={t("Shop-Bereiche")}
                help="commerce-tabs"
                value={view ?? "orders"}
                options={[
                  {
                    value: "orders" as View,
                    label: t("Bestellungen"),
                    count: snapshot?.orders.filter(waitsForUs).length,
                  },
                  { value: "products", label: t("Produkte") },
                  { value: "shipping", label: t("Versand und Steuern") },
                  ...(selling ? [] : [{ value: "setup" as View, label: t("Was noch fehlt") }]),
                ]}
                onChange={show}
              />
            </div>
          )}
        </AreaTools>
      )}
      <div className={styles.view}>
        {view === null && <Skeleton lines={5} />}
        {view === "orders" &&
          (snapshot ? (
            <Orders
              snapshot={snapshot}
              products={config.products}
              search={search}
              status={status}
              busy={shop.pending}
              selected={order?.id}
              empty={
                <div data-help="commerce-orders">
                  <AreaEmpty
                    title={selling ? t("Der Shop ist offen") : t("Hier kommen die Bestellungen an")}
                    action={
                      !ordersOnly && !selling ? (
                        <Button variant="primary" onClick={() => show("setup")}>
                          {t("Ansehen, was noch fehlt")}
                        </Button>
                      ) : undefined
                    }
                  >
                    {t("Jede Bestellung steht hier mit Adresse, Beleg und dem, was als Nächstes zu tun ist.")}
                  </AreaEmpty>
                </div>
              }
              onOpen={entry => setBeside({ kind: "order", order: entry })}
              onStep={step}
            />
          ) : (
            !shop.loadError && <Skeleton lines={6} />
          ))}
        {view === "products" && (
          <div className={styles.wall}>
            {config.products.length ? (
              <>
                {Boolean(config.productGroups?.length) && (
                  <div className={styles.groups} role="group" aria-label={t("Produktgruppen")}>
                    <button type="button" aria-pressed={!inGroup} onClick={() => setGroup("")}>
                      {t("Alle")}
                    </button>
                    {config.productGroups!.map(entry => (
                      <button
                        key={entry.id}
                        type="button"
                        aria-pressed={inGroup === entry.id}
                        disabled={!config.products.some(product => product.groupId === entry.id)}
                        onClick={() => setGroup(entry.id)}
                      >
                        {entry.name || t("Ohne Namen")}
                      </button>
                    ))}
                    <button type="button" className={styles.edit} onClick={() => setBeside({ kind: "groups" })}>
                      <Pencil size={15} strokeWidth={1.8} aria-hidden="true" />
                      {t("Gruppen bearbeiten")}
                    </button>
                  </div>
                )}
                {shown.length ? (
                  <ProductWall
                    products={shown}
                    inventory={snapshot?.inventory ?? []}
                    wrong={new Set(invalidProducts)}
                    selected={product?.id}
                    sortable={!busy && shown.length === config.products.length}
                    onOpen={id => setBeside({ kind: "product", id })}
                    onMove={(id, index) => {
                      const moved = config.products.find(entry => entry.id === id);
                      if (!moved) return;
                      const others = config.products.filter(entry => entry.id !== id);
                      change({ ...config, products: [...others.slice(0, index), moved, ...others.slice(index)] });
                    }}
                  />
                ) : (
                  <AreaEmpty title={t("Kein Produkt heißt so")}>
                    {t("Suchen Sie nach einem Teil des Namens.")}
                  </AreaEmpty>
                )}
              </>
            ) : (
              <AreaEmpty title={t("Ihr erstes Produkt")} action={add(true)}>
                {t(
                  "Ein Bild, ein Name und ein Preis genügen für den Anfang. Es bleibt unsichtbar, bis Sie es anbieten.",
                )}
              </AreaEmpty>
            )}
          </div>
        )}
        {view === "shipping" && (
          <CommerceRules
            config={config}
            name={content.config.name}
            onChange={change}
            onRemoved={(text, back) => undo.show(text, back)}
          />
        )}
        {view === "setup" && (
          <ShopWay
            content={content}
            config={config}
            checks={snapshot?.connection.checks ?? []}
            wrong={invalidProducts.length}
            ruleIssue={ruleIssue}
            canSetLive={canSetLive}
            live={live}
            selling={selling}
            busy={Boolean(liveBusy)}
            onAdd={addProduct}
            onProducts={() => show("products")}
            onPages={() => {
              onChange(prepareCommercePages(content));
              announce(
                t(
                  "Die Shop-Seiten sind im Browser-Entwurf vorbereitet. Bitte prüfen, speichern und anschließend veröffentlichen.",
                ),
              );
            }}
            onRules={() => show("shipping")}
            onSetLive={value => onSetLive?.(value)}
            onEnable={enabled => change({ ...config, enabled })}
            onOpenMail={onOpenSettings}
            onOpenTemplates={onOpenTemplates}
          />
        )}
      </div>
      {order && (
        <SidePanel title={buyerName(order) || t("Bestellung {p1}", { p1: order.id.slice(0, 8) })} onClose={close}>
          <OrderDetail
            key={order.id}
            order={order}
            products={config.products}
            sender={[content.config.name, content.config.address, content.config.city]
              .map(line => line?.trim())
              .filter(Boolean)
              .join(", ")}
            busy={shop.pending[order.id]}
            problem={problem?.id === order.id ? problem.text : undefined}
            onAction={(entry, action, tracking) => void act(entry, action, tracking)}
            onOpenSettings={onOpenSettings}
          />
        </SidePanel>
      )}
      {product && (
        <SidePanel title={product.title.trim() || t("Neues Produkt")} onClose={close}>
          <ProductPanel
            key={product.id}
            product={product}
            fresh={beside?.kind === "product" && beside.fresh}
            config={config}
            issues={issues[product.id]}
            inventory={snapshot?.inventory?.find(entry => entry.productId === product.id)}
            media={media}
            onUpload={onUpload}
            busy={busy}
            file={
              isolated
                ? undefined
                : {
                    asset: snapshot?.assets?.find(entry => entry.productId === product.id),
                    saved: Boolean(
                      savedShop?.products.some(entry => entry.id === product.id && entry.kind === "digital"),
                    ),
                    closed: snapshot?.connection.privateDownloads === false,
                    uploading: shop.pending[product.id] === "upload",
                    retry:
                      failedUpload?.productId === product.id
                        ? () => void upload(product.id, failedUpload.file)
                        : undefined,
                    onFile: file => void upload(product.id, file),
                    onSetUp: () => show("setup"),
                  }
            }
            onChange={next =>
              change({
                ...latest.current.config,
                products: latest.current.config.products.map(entry => (entry.id === next.id ? next : entry)),
              })
            }
            onRemove={() => removeProduct(product)}
          />
        </SidePanel>
      )}
      {beside?.kind === "groups" && (
        <SidePanel title={t("Produktgruppen")} onClose={close}>
          <GroupsPanel config={config} onChange={change} onRemove={removeGroup} />
        </SidePanel>
      )}
      {!ordersOnly && (
        <DraftBar
          shown={barShown}
          title={dirty ? t("Noch nicht gesichert") : t("Gesichert")}
          text={
            !dirty
              ? t("Auf der Website steht noch der alte Stand.")
              : invalidProducts.length
                ? invalidProducts.length === 1
                  ? t("Bei einem Produkt fehlt noch etwas.")
                  : t("Bei {p1} Produkten fehlt noch etwas.", { p1: invalidProducts.length })
                : (ruleIssue ?? t("Besucher sehen noch den alten Stand."))
          }
          problem={dirty && blocked}
          help="commerce-actions"
        >
          {dirty && blocked && <Button onClick={toFault}>{t("Zeigen")}</Button>}
          {dirty || busy || !onOpenEditor ? (
            <Button
              variant="primary"
              data-step="save"
              disabled={!dirty || busy || blocked}
              busy={busy}
              onClick={() => void onSave()}
            >
              {t("Sichern")}
            </Button>
          ) : (
            <Button variant="primary" data-step="publish" onClick={onOpenEditor}>
              {t("Vorschau und veröffentlichen")}
            </Button>
          )}
        </DraftBar>
      )}
      <AboveBar lifted={barShown}>
        <UndoHint entry={undo.entry} onClose={undo.close} />
      </AboveBar>
    </Area>
  );
}
