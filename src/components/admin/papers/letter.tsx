"use client";

import { useCallback } from "react";
import type { BusinessSettings } from "@/lib/business/settings";
import { useAdminLanguage } from "../admin-language";
import { Mail, type MailWidth } from "./mail";
import { placeNames, type Place } from "./sheets";

export interface LetterView {
  subject: string;
  text: string;
  html: string;
}
export type LetterWidth = MailWidth;

/** The first words after the greeting line, as a mailbox shows them behind the subject. */
const firstWords = (text: string, brand: string) =>
  text
    .replace(/\s+/g, " ")
    .trim()
    .replace(new RegExp("^" + brand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*"), "")
    .slice(0, 150);

/** Where a click in the message leads: the parts of the frame that can be changed, from top to bottom. */
function mark(page: Document, names: (place: Place) => string) {
  const cells = [...page.querySelectorAll<HTMLElement>("td.pad")];
  const spots: [Element | null | undefined, Place][] = [
    [cells[0]?.querySelector("img"), "logo"],
    [cells[0]?.querySelector("strong"), "brand"],
    [cells[1]?.querySelector(":scope > div"), "message"],
    [cells[1]?.querySelector("a"), "accent"],
    [cells[2], "sender"],
  ];
  for (const [element, place] of spots) {
    if (!element) continue;
    const spot = element as HTMLElement;
    spot.dataset.place = place;
    spot.title = names(place);
    spot.style.cursor = "pointer";
  }
}

/** An automatic message of the website as it arrives. A click on a part of it leads to its field. */
export function Letter({
  view,
  settings,
  width,
  active,
  onPick,
}: {
  view: LetterView | null;
  settings: BusinessSettings;
  width: LetterWidth;
  active: string | null;
  onPick: (place: Place) => void;
}) {
  const { t } = useAdminLanguage();
  const brand = settings.design.brandName;
  const ready = useCallback((page: Document) => mark(page, place => t(placeNames[place])), [t]);
  return (
    <Mail
      sender={brand}
      address={settings.profile.email || "kontakt@example.invalid"}
      colour={settings.design.accent}
      subject={view?.subject}
      teaser={view && firstWords(view.text, brand)}
      html={view?.html ?? ""}
      width={width}
      title={t("Gestaltete E-Mail-Vorschau")}
      lineLabel={t(placeNames.subject)}
      active={active === "subject"}
      onLine={() => onPick("subject")}
      onReady={ready}
      onPick={place => onPick(place as Place)}
    />
  );
}
