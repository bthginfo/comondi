"use client";

import { useAdminLanguage } from "./admin-language";
import { Field, Input, Select } from "./admin-ui";
import type { MenuPlacement, RestaurantMenu } from "@/lib/restaurant-menu/model";

export function RestaurantMenuFields({
  value,
  menu,
  onChange,
}: {
  value?: MenuPlacement;
  menu?: RestaurantMenu;
  onChange: (placement: MenuPlacement) => void;
}) {
  const { t } = useAdminLanguage();
  const placement = value ?? { layout: "full" };
  const categories = menu?.categories ?? [];
  const selected = new Set(placement.categoryIds);
  return (
    <div className="cms-inspector-group">
      <Field label={t("Was dieser Abschnitt zeigt")}>
        <Select
          value={placement.layout}
          onChange={event => onChange({ ...placement, layout: event.target.value as MenuPlacement["layout"] })}
        >
          <option value="full">{t("Die ganze Karte")}</option>
          <option value="compact">{t("Eine kurze Vorschau")}</option>
          <option value="feature">{t("Empfehlungen zuerst")}</option>
        </Select>
      </Field>
      {categories.length > 0 && (
        <fieldset className="cms-menu-selection">
          <legend>{t("Rubriken")}</legend>
          <p className="cms-hint">{t("Ohne Auswahl erscheinen alle.")}</p>
          {categories.map(category => (
            <label key={category.id}>
              <input
                type="checkbox"
                checked={selected.has(category.id)}
                onChange={event => {
                  const next = new Set(selected);
                  if (event.target.checked) next.add(category.id);
                  else next.delete(category.id);
                  onChange({ ...placement, categoryIds: [...next] });
                }}
              />
              {category.name || t("Rubrik ohne Namen")}
            </label>
          ))}
        </fieldset>
      )}
      <Field
        label={t("Höchstens so viele Einträge je Rubrik")}
        hint={t("Leer lassen, dann entscheidet die Darstellung.")}
      >
        <Input
          type="number"
          min={1}
          max={50}
          value={placement.limitPerCategory ?? ""}
          onChange={event => {
            const limit = event.target.valueAsNumber;
            onChange({
              ...placement,
              limitPerCategory: Number.isInteger(limit) ? Math.min(50, Math.max(1, limit)) : undefined,
            });
          }}
        />
      </Field>
      <a className="cms-text-link" href="/admin?view=restaurant-menu">
        {t("Karte bearbeiten")}
      </a>
    </div>
  );
}
