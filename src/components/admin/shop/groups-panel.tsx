"use client";

import { Plus, Trash2 } from "lucide-react";
import type { ProductGroup } from "@/lib/commerce/pricing";
import type { SiteModules } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { Button, Field, Input } from "../admin-ui";
import styles from "./rules.module.css";

type Config = NonNullable<SiteModules["commerce"]>;

/** The groups visitors can choose in the shop. A group that is still used cannot be removed. */
export function GroupsPanel({
  config,
  onChange,
  onRemove,
}: {
  config: Config;
  onChange: (config: Config) => void;
  onRemove: (group: ProductGroup) => void;
}) {
  const { t } = useAdminLanguage();
  const groups = config.productGroups || [];
  const set = (id: string, patch: Partial<ProductGroup>) =>
    onChange({ ...config, productGroups: groups.map(group => (group.id === id ? { ...group, ...patch } : group)) });
  return (
    <div className={styles.groups}>
      <p>
        {groups.length
          ? t("Besucher können im Shop nach diesen Gruppen auswählen.")
          : t("Legen Sie zum Beispiel Merch, Downloads und persönliche Leistungen als Gruppen an.")}
      </p>
      {groups.map(group => {
        const count = config.products.filter(product => product.groupId === group.id).length;
        return (
          <div key={group.id} className={styles.group}>
            <Field
              label={t("Name")}
              error={group.name.trim() ? undefined : t("Bitte jeder Produktgruppe einen Namen geben.")}
            >
              <Input
                maxLength={120}
                value={group.name}
                onChange={event => set(group.id, { name: event.target.value })}
              />
            </Field>
            <Field label={t("Beschreibung")}>
              <Input
                maxLength={500}
                placeholder={t("Kann leer bleiben.")}
                value={group.description || ""}
                onChange={event => set(group.id, { description: event.target.value })}
              />
            </Field>
            <footer>
              {count ? (
                count === 1 ? (
                  t("Ein Produkt gehört dazu.")
                ) : (
                  t("{p1} Produkte gehören dazu.", { p1: count })
                )
              ) : (
                <>
                  {t("Noch kein Produkt.")}
                  <Button variant="quiet" onClick={() => onRemove(group)}>
                    <Trash2 size={17} strokeWidth={1.8} aria-hidden="true" />
                    {t("Entfernen")}
                  </Button>
                </>
              )}
            </footer>
          </div>
        );
      })}
      <Button
        disabled={groups.length >= 50}
        onClick={() =>
          onChange({
            ...config,
            productGroups: [...groups, { id: crypto.randomUUID(), name: "Neue Produktgruppe", description: "" }],
          })
        }
      >
        <Plus size={17} strokeWidth={1.9} aria-hidden="true" />
        {t("Gruppe hinzufügen")}
      </Button>
    </div>
  );
}
