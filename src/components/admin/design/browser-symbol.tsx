"use client";

import { useEffect, useRef, useState } from "react";
import type { SiteConfig } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { Segmented } from "../admin-kit";
import { Button, Notice } from "../admin-ui";
import { paletteOf } from "./design-model";
import styles from "./topics.module.css";

type Ground = "site" | "brand" | "transparent";

/** The small picture in the browser tab, made from the logo. It is stored on its own and applies at once. */
export function BrowserSymbol({ url, config }: { url: string; config: SiteConfig }) {
  const { t } = useAdminLanguage();
  const [size, setSize] = useState(1);
  const [ground, setGround] = useState<Ground>("site");
  const [state, setState] = useState<"idle" | "busy" | "saved" | "owner" | "failed">("idle");
  const canvas = useRef<HTMLCanvasElement>(null);
  const { accent, background } = paletteOf(config);
  const fill = ground === "brand" ? accent : ground === "site" ? background : "";
  useEffect(() => {
    let current = true;
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.src = url;
    image.decode().then(
      () => {
        const context = canvas.current?.getContext("2d");
        if (!current || !context) return;
        const side = context.canvas.width;
        context.clearRect(0, 0, side, side);
        if (fill) {
          context.fillStyle = fill;
          context.beginPath();
          context.roundRect(0, 0, side, side, side * 0.22);
          context.fill();
        }
        const scale = Math.min(side / image.width, side / image.height) * 0.78 * size;
        const width = image.width * scale,
          height = image.height * scale;
        context.drawImage(image, (side - width) / 2, (side - height) / 2, width, height);
      },
      () => {},
    );
    return () => {
      current = false;
    };
  }, [url, size, fill]);
  async function save() {
    setState("busy");
    try {
      const blob = await new Promise<Blob | null>(resolve => canvas.current!.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("canvas");
      const body = new FormData();
      body.set("file", new File([blob], "favicon.png", { type: "image/png" }));
      const { ok, status } = await fetch("/api/workspace-branding/favicon", {
        method: "PUT",
        body,
        credentials: "same-origin",
      });
      setState(ok ? "saved" : status === 401 || status === 403 ? "owner" : "failed");
    } catch {
      setState("failed");
    }
  }
  return (
    <div className={styles.symbol}>
      <div className={styles.tab}>
        <canvas ref={canvas} width={256} height={256} role="img" aria-label={t("Vorschau des Symbols")} />
        <span>{config.name}</span>
      </div>
      <label className={styles.slide}>
        <span>
          {t("Größe")}
          <output>{Math.round(size * 100)} %</output>
        </span>
        <input
          type="range"
          className="cms-range"
          min="0.6"
          max="1.3"
          step="0.05"
          value={size}
          onChange={event => setSize(Number(event.target.value))}
        />
      </label>
      <Segmented
        label={t("Hintergrund des Symbols")}
        value={ground}
        options={[
          { value: "site", label: t("Seite") },
          { value: "brand", label: t("Farbe") },
          { value: "transparent", label: t("Ohne") },
        ]}
        onChange={setGround}
      />
      <Button onClick={() => void save()} busy={state === "busy"} done={state === "saved"}>
        {t("Symbol übernehmen")}
      </Button>
      <p className={styles.words}>
        {t("Das Symbol gilt sofort, auch ohne Veröffentlichung. Browser zeigen es nach dem nächsten Laden.")}
      </p>
      {(state === "owner" || state === "failed") && (
        <Notice tone="error">
          {state === "owner"
            ? t("Das Symbol ändert nur der Inhaber-Zugang.")
            : t("Das Symbol wurde nicht gespeichert. Das Bild muss aus Ihrer Mediathek stammen.")}
        </Notice>
      )}
    </div>
  );
}
