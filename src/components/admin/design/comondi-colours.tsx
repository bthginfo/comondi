"use client";

import { Info } from "lucide-react";
import { useAdminLanguage } from "@/components/admin/admin-language";
import { comondiDesigns } from "@/lib/comondi-designs";
import type { SiteConfig } from "@/lib/types";
import { comondiDesignOf } from "./comondi";
import styles from "./topics.module.css";

/**
 * Colours of a co:mondi design with scenes of its own. They are part of its pictures, so there is no wheel that would
 * turn without a result. A single section still takes colours of its own in the editor.
 */
export function ComondiColours({ config }: { config: SiteConfig }) {
  const { t } = useAdminLanguage();
  const { name, colors } = comondiDesigns[comondiDesignOf(config)];
  return (
    <>
      <div className={styles.set} role="img" aria-label={t("Farben von {p1}", { p1: name })}>
        {colors.map(colour => (
          <i key={colour} style={{ background: colour }} />
        ))}
      </div>
      <p className={styles.reading}>
        <Info size={17} aria-hidden="true" />
        <span>
          {t(
            "{p1} hat eigene Farben, passend zu seinen Bildern. Einzelne Abschnitte färben Sie im Editor unter „Gestaltung“.",
            { p1: name },
          )}
        </span>
      </p>
    </>
  );
}
