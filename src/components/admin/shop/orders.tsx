"use client";

import { useState, type ReactNode } from "react";
import type { CommerceAdminSnapshot } from "@/lib/commerce/contracts";
import type { CommerceOrder } from "@/lib/commerce/model";
import type { CommerceProduct } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { Button } from "../admin-ui";
import { AreaEmpty } from "../area/area";
import { OrderList } from "./order-list";
import { buyerName, waitsForUs, type OrderStep } from "./shop-text";
import { useArchive } from "./use-shop";
import styles from "./orders.module.css";

const PAGE = 50;

/** All orders: first what is to be done, then the rest. Below them the archive. */
export function Orders({
  snapshot,
  products,
  search,
  status,
  busy,
  selected,
  empty,
  onOpen,
  onStep,
}: {
  snapshot: CommerceAdminSnapshot;
  products: readonly CommerceProduct[];
  search: string;
  /** Payment state the list is narrowed to, or "all". */
  status: string;
  busy: Record<string, string>;
  selected?: string | null;
  /** What stands there before the first order. */
  empty: ReactNode;
  onOpen: (order: CommerceOrder) => void;
  onStep: (order: CommerceOrder, step: OrderStep) => void;
}) {
  const { t } = useAdminLanguage();
  const [limit, setLimit] = useState(PAGE);
  const archive = useArchive(search, status);
  const known = new Set(snapshot.orders.map(order => order.id));
  const wanted = search.trim().toLocaleLowerCase("de");
  // An archived order that was changed is back among the current ones.
  const orders = [...snapshot.orders, ...archive.orders.filter(order => !known.has(order.id))].filter(
    order =>
      (status === "all" || order.status === status) &&
      `${order.id} ${buyerName(order)} ${order.email ?? ""} ${order.documentNumber ?? ""} ${order.items.map(item => item.title).join(" ")}`
        .toLocaleLowerCase("de")
        .includes(wanted),
  );
  const plain = !wanted && status === "all";
  // Who has waited longest comes first.
  const waiting = plain ? orders.filter(waitsForUs).sort((a, b) => a.createdAt.localeCompare(b.createdAt)) : [];
  const rest = plain ? orders.filter(order => !waitsForUs(order)) : orders;
  const parts = [
    { id: "waiting", title: t("Zu erledigen"), orders: waiting },
    { id: "rest", title: waiting.length ? t("Alle anderen") : "", orders: rest.slice(0, limit) },
  ].filter(part => part.orders.length);
  if (!snapshot.orders.length && !snapshot.archivedOrders) return empty;
  return (
    <div data-help="commerce-orders" className={styles.orders}>
      {parts.map(part => (
        <section key={part.id} aria-label={part.title || t("Bestellungen")}>
          {part.title && parts.length > 1 && <h2>{part.title}</h2>}
          <OrderList
            orders={part.orders}
            products={products}
            busy={busy}
            selected={selected}
            onOpen={onOpen}
            onStep={onStep}
          />
        </section>
      ))}
      {!orders.length && snapshot.orders.length > 0 && (
        <AreaEmpty title={t("Keine passenden Bestellungen")}>
          {t("Passen Sie Suchbegriff oder Zahlungsstatus an.")}
        </AreaEmpty>
      )}
      {rest.length > limit ? (
        <Button onClick={() => setLimit(limit + PAGE)}>{t("Weitere Bestellungen anzeigen")}</Button>
      ) : (
        snapshot.archivedOrders > 0 && (
          <footer className={styles.archive}>
            <p role="status">
              {!["all", "paid", "refunded"].includes(status)
                ? t("Offene und abgelaufene Bestellungen werden nicht archiviert.")
                : archive.asked && !archive.orders.length
                  ? t("Im Archiv gibt es keine passende Bestellung.")
                  : archive.asked && !archive.more
                    ? t("Das waren alle Bestellungen.")
                    : t("{p1} ältere Bestellungen liegen im Archiv.", { p1: snapshot.archivedOrders })}
            </p>
            {archive.error && <p role="alert">{t(archive.error)}</p>}
            {["all", "paid", "refunded"].includes(status) && archive.more && (
              <Button
                busy={archive.busy}
                onClick={() => {
                  setLimit(limit + PAGE);
                  void archive.load();
                }}
              >
                {archive.asked ? t("Weitere aus dem Archiv laden") : t("Im Archiv suchen")}
              </Button>
            )}
          </footer>
        )
      )}
    </div>
  );
}
