"use client";

import { useState } from "react";
import type { MediaAsset, PageContent, SiteConfig } from "@/lib/types";
import { SHARE_DESCRIPTION_MAX, SHARE_TITLE_MAX, shareTexts, type ShareImageSource } from "@/lib/share-metadata";
import { useAdminLanguage } from "./admin-language";
import { Button, Field, Input, Textarea, Toggle } from "./admin-ui";
import { MediaPicker, type MediaActions } from "./media-manager";
import styles from "./share-fields.module.css";
import { previewHost } from "@/lib/preview-host";

type Seo = PageContent["seo"];

/**
 * Sharing under the search preview of pages, templates and posts: optional own texts for shared links, the share card
 * with the texts and the image the website uses, and the choice of the preview image. Turning the own texts off
 * removes `seo.share`; what was typed stays in this session in case they are turned on again.
 */
export function ShareFields({
  seo,
  search,
  shared,
  image,
  onChange,
  media,
  onUpload,
  template = false,
  host,
}: {
  seo: Seo;
  /** The search texts the website uses (also the placeholders of the own texts). */
  search: { title: string; description: string };
  /** The texts the website uses for shared links, when they differ from `seo.share` + `search` (e.g. a template). */
  shared?: { title: string; description: string };
  /** The preview image the website uses; templates without their own image have none. */
  image: { src?: string; source: ShareImageSource };
  onChange: (seo: Seo) => void;
  media: MediaAsset[];
  onUpload: MediaActions["onUpload"];
  template?: boolean;
  /** Host of the share card (previewHost); without it the host the CMS runs on. */
  host?: string;
}) {
  const { t } = useAdminLanguage();
  const [picker, setPicker] = useState(false);
  const [remembered, setRemembered] = useState(seo.share);
  const own = Boolean(seo.share);
  const texts = shared ?? shareTexts(seo.share, search);
  function setOwn(on: boolean) {
    if (on) {
      onChange({ ...seo, share: remembered ?? {} });
      return;
    }
    setRemembered(seo.share);
    const { share: _share, ...rest } = seo;
    onChange(rest);
  }
  function setText(key: "title" | "description", value: string) {
    onChange({ ...seo, share: { ...seo.share, [key]: value } });
  }
  function resetImage() {
    const { image: _image, ...rest } = seo;
    onChange(rest);
  }
  const title = seo.share?.title ?? "",
    description = seo.share?.description ?? "";
  const status =
    image.source === "page"
      ? t("Eigenes Bild")
      : image.source === "cover"
        ? t("Titelbild des Beitrags")
        : template
          ? t("Bild der jeweiligen Seite")
          : t("Standard-Vorschaubild");
  const statusHint =
    image.source === "site"
      ? t("Festgelegt unter Einstellungen › Allgemein.")
      : image.source === "automatic" && !template
        ? t(
            "Automatisch das erste Bild der Seite. Ein Standard-Vorschaubild für die ganze Website legen Sie unter Einstellungen › Allgemein fest.",
          )
        : image.source === "cover"
          ? t("Ohne eigenes Vorschaubild wird das Titelbild des Beitrags verwendet.")
          : undefined;
  return (
    <div className="cms-inspector-group">
      <h3>{t("Beim Teilen")}</h3>
      <Toggle
        label={t("Eigene Texte fürs Teilen")}
        checked={own}
        onChange={setOwn}
        hint={
          own
            ? undefined
            : t("Geteilte Links (WhatsApp, LinkedIn, Facebook …) zeigen Titel und Beschreibung aus der Suche.")
        }
      />
      {own && (
        <>
          <Field
            label={t("Titel beim Teilen")}
            hint={
              title.trim()
                ? t("{p1} Zeichen · ideal sind etwa 60–70 Zeichen.", { p1: String(title.trim().length) })
                : t("Leer: Es gilt der Titel aus der Suche.")
            }
          >
            <Input
              value={title}
              maxLength={SHARE_TITLE_MAX}
              placeholder={search.title}
              onChange={event => setText("title", event.target.value)}
            />
          </Field>
          <Field
            label={t("Beschreibung beim Teilen")}
            hint={
              description.trim()
                ? t("{p1} Zeichen · ideal sind etwa 100–200 Zeichen.", { p1: String(description.trim().length) })
                : t("Leer: Es gilt die Beschreibung aus der Suche.")
            }
          >
            <Textarea
              rows={4}
              value={description}
              maxLength={SHARE_DESCRIPTION_MAX}
              placeholder={search.description}
              onChange={event => setText("description", event.target.value)}
            />
          </Field>
        </>
      )}
      <figure className={styles.card}>
        <figcaption>{t("So erscheint ein geteilter Link")}</figcaption>
        <div className={styles.frame}>
          {image.src ? <img src={image.src} alt="" /> : <span className={styles.placeholder}>{status}</span>}
          <div className={styles.text}>
            <small>{host || previewHost()}</small>
            <strong>{texts.title}</strong>
            {texts.description && <p>{texts.description}</p>}
          </div>
        </div>
      </figure>
      <div className={styles.image}>
        <div className={styles.status}>
          <span className="cms-label">{t("Vorschaubild beim Teilen")}</span>
          <strong>{status}</strong>
        </div>
        {statusHint && <p className="cms-hint">{statusHint}</p>}
        <div className={styles.actions}>
          <Button onClick={() => setPicker(true)}>{t("Bild ändern")}</Button>
          {seo.image && (
            <Button variant="quiet" onClick={resetImage}>
              {t("Standard verwenden")}
            </Button>
          )}
        </div>
      </div>
      {picker && (
        <MediaPicker
          media={media}
          onUpload={onUpload}
          onClose={() => setPicker(false)}
          onSelect={asset => {
            onChange({ ...seo, image: asset.url });
            setPicker(false);
          }}
        />
      )}
    </div>
  );
}

/**
 * Settings › Allgemein: the default preview image of the whole website (`config.seo.shareImage`). "Automatisch" keeps
 * the website's previous choice; "Eigenes Bild" is used by every page and post without its own preview image.
 */
export function DefaultShareImageSetting({
  config,
  onChange,
  media,
  onUpload,
}: {
  config: SiteConfig;
  onChange: (config: SiteConfig) => void;
  media: MediaAsset[];
  onUpload: MediaActions["onUpload"];
}) {
  const { t } = useAdminLanguage();
  const [picker, setPicker] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const value = config.seo?.shareImage;
  const custom = Boolean(value) || choosing;
  function set(shareImage: string | undefined) {
    const { seo, ...rest } = config;
    const { shareImage: _previous, ...other } = seo ?? {};
    const next = shareImage ? { ...other, shareImage } : other;
    onChange(Object.keys(next).length ? { ...rest, seo: next } : rest);
  }
  function automatic() {
    setChoosing(false);
    set(undefined);
  }
  return (
    <div className="cms-form-section">
      <h3>{t("Standard-Vorschaubild")}</h3>
      <p>{t("Erscheint, wenn ein Link zu Ihrer Website geteilt wird und die Seite kein eigenes Vorschaubild hat.")}</p>
      <div className="cms-segmented" role="radiogroup" aria-label={t("Standard-Vorschaubild")}>
        <button type="button" role="radio" aria-checked={!custom} onClick={automatic}>
          {t("Automatisch")}
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={custom}
          onClick={() => {
            setChoosing(true);
            if (!value) setPicker(true);
          }}
        >
          {t("Eigenes Bild")}
        </button>
      </div>
      {!custom && (
        <p className={`cms-hint ${styles.siteHint}`}>
          {t("Automatisch: Seiten ohne eigenes Vorschaubild zeigen ihr erstes Bild, Beiträge ihr Titelbild.")}
        </p>
      )}
      {custom && value && <img className={styles.siteImage} src={value} alt={t("Standard-Vorschaubild")} />}
      {custom && (
        <div className={styles.actions}>
          <Button onClick={() => setPicker(true)}>{value ? t("Bild ändern") : t("Bild auswählen")}</Button>
          {value && (
            <Button variant="quiet" onClick={automatic}>
              {t("Entfernen")}
            </Button>
          )}
        </div>
      )}
      {picker && (
        <MediaPicker
          media={media}
          onUpload={onUpload}
          onClose={() => setPicker(false)}
          onSelect={asset => {
            set(asset.url);
            setPicker(false);
          }}
        />
      )}
    </div>
  );
}
