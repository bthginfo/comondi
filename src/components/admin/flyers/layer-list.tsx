"use client";

// The layers of the open page, the topmost first: choose (also what lies behind something else), hide, lock.

import { Eye, EyeOff, Lock, Unlock } from "lucide-react";
import { graphicLabel } from "@/lib/flyers/graphics";
import { flyerIcon } from "@/lib/flyers/icons";
import { plainText } from "@/lib/flyers/rich-text";
import type { FlyerElement } from "@/lib/flyers/schema";
import { elementLabel, type ElementUpdates } from "./canvas";
import { useFlyerText, type FlyerText } from "./i18n";
import styles from "./flyers.module.css";

export function LayerList({
  elements,
  selection,
  onSelect,
  onUpdate,
}: {
  elements: FlyerElement[];
  selection: string[];
  onSelect: (ids: string[]) => void;
  onUpdate: (updates: ElementUpdates) => void;
}) {
  const { t, language } = useFlyerText();
  if (!elements.length) return <p className={styles.hint}>{t("Diese Seite ist noch leer.")}</p>;
  return (
    <ul className={styles.layerList} aria-label={t("Ebenen dieser Seite")}>
      {[...elements].reverse().map(element => {
        const layer = layerName(element, t, language);
        const chosen = selection.includes(element.id);
        return (
          <li
            key={element.id}
            className={styles.layer}
            data-selected={chosen}
            data-hidden={element.hidden || undefined}
          >
            <button
              type="button"
              className={styles.layerName}
              aria-pressed={chosen}
              onClick={event =>
                onSelect(
                  event.shiftKey
                    ? chosen
                      ? selection.filter(entry => entry !== element.id)
                      : [...selection, element.id]
                    : [element.id],
                )
              }
            >
              <span>{layer}</span>
            </button>
            <button
              type="button"
              aria-label={t(element.hidden ? "{layer} einblenden" : "{layer} ausblenden", { layer })}
              title={element.hidden ? t("Einblenden") : t("Ausblenden")}
              data-on={element.hidden || undefined}
              onClick={() => onUpdate({ [element.id]: { hidden: element.hidden ? undefined : true } })}
            >
              {element.hidden ? <EyeOff size={17} strokeWidth={1.75} /> : <Eye size={17} strokeWidth={1.75} />}
            </button>
            <button
              type="button"
              aria-label={t(element.locked ? "{layer} entsperren" : "{layer} sperren", { layer })}
              title={element.locked ? t("Entsperren") : t("Sperren")}
              data-on={element.locked || undefined}
              onClick={() => onUpdate({ [element.id]: { locked: element.locked ? undefined : true } })}
            >
              {element.locked ? <Lock size={17} strokeWidth={1.75} /> : <Unlock size={17} strokeWidth={1.75} />}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function layerName(element: FlyerElement, t: FlyerText, language: "de" | "en"): string {
  if (element.type === "text") {
    const text = plainText(element.paragraphs).trim().replace(/\s+/g, " ");
    return text
      ? language === "en"
        ? `“${text.slice(0, 32)}${text.length > 32 ? "…" : ""}”`
        : `„${text.slice(0, 32)}${text.length > 32 ? "…" : ""}“`
      : t("Leeres Textfeld");
  }
  if (element.type === "image") return element.alt ? t("Bild: {name}", { name: element.alt.slice(0, 28) }) : t("Bild");
  if (element.type === "icon") {
    const icon = flyerIcon(element.icon);
    return t("Symbol: {name}", { name: (language === "en" ? icon?.labelEn : icon?.label) ?? element.icon });
  }
  if (element.type === "graphic") return t("Grafik: {name}", { name: graphicLabel(element.graphic, language) });
  return t(elementLabel(element, language));
}
