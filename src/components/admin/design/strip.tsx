"use client";

import { memo, useEffect, useMemo, useRef } from "react";
import type { WebsiteContent } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { SiteMiniature } from "../site-miniature";
import { Choices, type Choice } from "./choices";
import styles from "./design.module.css";

/** The own start page in every design there is. It stands still while a colour or a typeface is tried on. */
export const DesignStrip = memo(function DesignStrip({
  content,
  homeId,
  choices,
  phone,
}: {
  content: WebsiteContent;
  homeId: string;
  choices: readonly Choice[];
  phone: boolean;
}) {
  const { t } = useAdminLanguage();
  const root = useRef<HTMLDivElement>(null);
  const looks = useMemo(
    () => new Map(choices.map(choice => [choice.key, { ...content, config: choice.config }])),
    [choices, content],
  );
  const chosen = choices.find(choice => choice.chosen)?.key;
  // The design in use is to be seen when the row opens; afterwards it scrolls only by hand or with the arrow keys.
  useEffect(() => {
    const row = root.current?.firstElementChild,
      element = row?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (row && element) row.scrollLeft = element.offsetLeft - (row.clientWidth - element.offsetWidth) / 2;
  }, []);
  return (
    <div ref={root} className={styles.strip} data-chosen={chosen}>
      <Choices label={t("Design der Website")} choices={choices} className={styles.row}>
        {choice => (
          <>
            <span className={styles.thumb}>
              <SiteMiniature
                content={looks.get(choice.key)!}
                pageId={homeId}
                device={phone ? "mobile" : "desktop"}
                aspect={phone ? "9 / 16" : "16 / 10"}
                dressed
              />
            </span>
            <b>{t(choice.name)}</b>
          </>
        )}
      </Choices>
    </div>
  );
});
