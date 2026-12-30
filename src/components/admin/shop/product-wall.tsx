"use client";

import { useRef, type CSSProperties } from "react";
import type { CommerceInventory } from "@/lib/commerce/contracts";
import type { CommerceProduct } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { useSortable } from "../sortable";
import { shopMoney, stockOf } from "./shop-text";
import styles from "./product-wall.module.css";

/** The picture of a product. Without one its name takes the place, in the heading face of the website. */
export function ProductPicture({ product, name }: { product: CommerceProduct; name: string }) {
  return product.image?.src ? (
    // eslint-disable-next-line @next/next/no-img-element -- pictures from the own media store, shown as they are
    <img
      className={styles.picture}
      src={product.image.src}
      alt=""
      loading="lazy"
      draggable={false}
      style={{ objectPosition: product.image.position }}
    />
  ) : (
    <span className={styles.picture} data-name="" aria-hidden="true">
      {name}
    </span>
  );
}

/**
 * Everything the shop offers, as pictures on a shelf. The board below a picture is as long as there is stock left, so
 * what runs out can be seen from afar.
 */
export function ProductWall({
  products,
  inventory,
  wrong,
  selected,
  sortable,
  onOpen,
  onMove,
}: {
  products: readonly CommerceProduct[];
  inventory: readonly CommerceInventory[];
  /** Products with an entry that cannot be saved. */
  wrong: ReadonlySet<string>;
  selected?: string;
  sortable: boolean;
  onOpen: (id: string) => void;
  /** `index` is the new place among the shown products. */
  onMove: (id: string, index: number) => void;
}) {
  const { language, t } = useAdminLanguage();
  const wall = useRef<HTMLUListElement>(null);
  const nameOf = (product: CommerceProduct) => product.title.trim() || t("Ohne Namen");
  useSortable(wall, {
    ids: products.map(product => product.id),
    name: id => nameOf(products.find(product => product.id === id)!),
    onMove,
    grid: true,
    disabled: !sortable,
    t,
  });
  return (
    <ul ref={wall} className={styles.wall}>
      {products.map(product => {
        const left = inventory.find(entry => entry.productId === product.id)?.available;
        const stock = stockOf(product, left, t);
        const share =
          product.stock === undefined || !Number.isFinite(product.stock)
            ? 1
            : product.stock > 0
              ? Math.min(1, Math.max(0, (left ?? product.stock) / product.stock))
              : 0;
        const name = nameOf(product);
        const faulty = wrong.has(product.id);
        const about = stock?.text ?? (product.kind === "service" ? t("Dienstleistung") : t("Immer da"));
        return (
          <li
            key={product.id}
            data-sort-id={product.id}
            data-off={!product.active || undefined}
            data-open={selected === product.id || undefined}
          >
            <button
              type="button"
              className={styles.tile}
              aria-pressed={selected === product.id}
              onClick={() => onOpen(product.id)}
            >
              <ProductPicture product={product} name={name} />
              <span
                className={styles.board}
                data-endless={product.stock === undefined || undefined}
                style={{ "--left": share } as CSSProperties}
                aria-hidden="true"
              />
              <span className={styles.line}>
                <strong>{name}</strong>
                <span>{shopMoney(product.priceCents, language)}</span>
              </span>
              <small data-tone={faulty ? "wrong" : product.active ? stock?.tone : undefined}>
                {faulty
                  ? t("Hier fehlt noch etwas")
                  : !product.active
                    ? t("Nicht im Angebot")
                    : product.sample
                      ? t("{p1}, als Beispiel", { p1: about })
                      : about}
              </small>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
