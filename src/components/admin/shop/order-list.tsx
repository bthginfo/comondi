"use client";

import { Package } from "lucide-react";
import type { CommerceOrder } from "@/lib/commerce/model";
import type { CommerceProduct } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { Button } from "../admin-ui";
import { daysAgo, shortTime } from "../area/words";
import { buyerName, nextStep, orderState, shopMoney, waitsForUs, type OrderStep } from "./shop-text";
import styles from "./order-list.module.css";

/** What was bought, as small pictures on top of each other. */
export function OrderPictures({ order, products }: { order: CommerceOrder; products: readonly CommerceProduct[] }) {
  const pictures = order.items
    .map(item => products.find(product => product.id === item.productId)?.image?.src)
    .slice(0, 3);
  return (
    <span className={styles.pictures} data-count={pictures.length} aria-hidden="true">
      {pictures.map((src, index) =>
        src ? (
          // eslint-disable-next-line @next/next/no-img-element -- small pictures from the own media store
          <img key={index} src={src} alt="" loading="lazy" />
        ) : (
          <span key={index}>
            <Package size={18} strokeWidth={1.6} />
          </span>
        ),
      )}
    </span>
  );
}

const itemsText = (order: CommerceOrder) =>
  order.items
    .map(
      item =>
        `${item.quantity > 1 ? item.quantity + " × " : ""}${item.title}${item.variant ? `, ${item.variant}` : ""}`,
    )
    .join("; ");

/** Orders one below the other: who, what, how it stands, and the one thing to do next. */
export function OrderList({
  orders,
  products,
  busy,
  selected,
  onOpen,
  onStep,
}: {
  orders: readonly CommerceOrder[];
  products: readonly CommerceProduct[];
  /** What is being done with an order at the moment. */
  busy: Record<string, string>;
  selected?: string | null;
  onOpen: (order: CommerceOrder) => void;
  onStep: (order: CommerceOrder, step: OrderStep) => void;
}) {
  const { language, t } = useAdminLanguage();
  const words: Record<OrderStep, string> = {
    send: t("Verschicken"),
    ready: t("Abholbereit"),
    done: t("Erledigt"),
    release: t("Freigeben"),
    mail: t("Mail erneut senden"),
    document: t("Beleg"),
    open: t("Ansehen"),
  };
  return (
    <ul className={styles.orders}>
      {orders.map(order => {
        const step = nextStep(order);
        const name = buyerName(order) || t("Bestellung {p1}", { p1: order.id.slice(0, 8) });
        return (
          <li
            key={order.id}
            data-order={order.id}
            data-open={selected === order.id || undefined}
            data-quiet={step === "open" || step === "document" || undefined}
          >
            <OrderPictures order={order} products={products} />
            <div className={styles.what}>
              <button
                type="button"
                className={styles.name}
                aria-pressed={selected === order.id}
                onClick={() => onOpen(order)}
              >
                {name}
              </button>
              <span>{itemsText(order)}</span>
              <small>{orderState(order, language, t)}</small>
            </div>
            <span className={styles.sum}>
              <strong>{shopMoney(order.totalCents, language)}</strong>
              <time dateTime={order.createdAt}>
                {daysAgo(order.createdAt) === 1 ? t("Gestern") : shortTime(order.createdAt, language)}
              </time>
            </span>
            {step === "document" ? (
              <a
                className="cms-button cms-button--quiet"
                href={"/api/admin/business-documents/order/" + encodeURIComponent(order.id)}
                aria-label={t("Beleg für {p1}", { p1: name })}
              >
                {words.document}
              </a>
            ) : (
              <Button
                variant={step === "open" ? "quiet" : waitsForUs(order) ? "primary" : undefined}
                busy={Boolean(busy[order.id])}
                aria-label={`${words[step]}: ${name}`}
                onClick={() => onStep(order, step)}
              >
                {words[step]}
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
