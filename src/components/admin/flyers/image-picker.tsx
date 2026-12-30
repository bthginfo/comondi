"use client";

// Choosing a picture: the wall of the website's media library, with an upload that adds the picture to the library (the
// same storage, rules and size limits as everywhere in the CMS), so it can be reused on the website and in other flyers.

import { useEffect, useMemo, useRef, useState } from "react";
import { Upload } from "lucide-react";
import { isAllowedImageSource } from "@/lib/flyers/schema";
import type { MediaAsset } from "@/lib/types";
import { MEDIA_UPLOAD_TYPES } from "@/lib/media-upload-rules";
import { prepareImageForUpload } from "@/lib/media-upload-prepare";
import { Button, Modal, Notice, SearchField, api, errorMessage } from "../admin-ui";
import { PictureWall, type UploadEntry } from "../area/picture-wall";
import { useFlyerText } from "./i18n";
import styles from "./image-picker.module.css";

export interface PickedImage {
  src: string;
  natural: { w: number; h: number };
  name: string;
}

/** Reads the pixel size of an image without a stored size. */
export function naturalSize(src: string): Promise<{ w: number; h: number }> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve({ w: image.naturalWidth || 1200, h: image.naturalHeight || 800 });
    image.onerror = () => reject(new Error("Das Bild konnte nicht geladen werden."));
    image.src = src;
  });
}

/**
 * Uploads into the media library (stored as WebP of at most 2560 px by the CMS) and returns the new asset. Large photos
 * are reduced in the browser first, with the preparation every upload of the CMS uses (media-upload-prepare.ts), so
 * they stay below the 4 MB limit of the media library. The Flyer Studio takes the formats it always took.
 */
export async function uploadToMediaLibrary(file: File): Promise<MediaAsset> {
  if (!(MEDIA_UPLOAD_TYPES as readonly string[]).includes(file.type))
    throw new Error("Bitte wählen Sie ein JPG-, PNG- oder WebP-Bild.");
  const form = new FormData();
  form.append("file", await prepareImageForUpload(file));
  form.append("alt", "");
  return (await api<{ asset: MediaAsset }>("/api/admin/media", { method: "POST", body: form })).asset;
}

export const usableImages = (media: MediaAsset[]) =>
  media.filter(asset => asset.type.startsWith("image/") && isAllowedImageSource(asset.url));

export async function pickedFromAsset(asset: MediaAsset): Promise<PickedImage> {
  const natural = asset.width && asset.height ? { w: asset.width, h: asset.height } : await naturalSize(asset.url);
  return { src: asset.url, natural, name: asset.alt || asset.name };
}

export function ImagePicker({
  title,
  media,
  onUploaded,
  onPick,
  onClose,
}: {
  title: string;
  media: MediaAsset[];
  onUploaded: (asset: MediaAsset) => void;
  onPick: (image: PickedImage) => void;
  onClose: () => void;
}) {
  const { t } = useFlyerText();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dropping, setDropping] = useState(0);
  const [query, setQuery] = useState("");
  /** The picture on its way: it stands in the wall from the first moment. */
  const [sending, setSending] = useState<UploadEntry | null>(null);
  const address = sending?.url;
  useEffect(() => (address ? () => URL.revokeObjectURL(address) : undefined), [address]);
  const input = useRef<HTMLInputElement>(null);
  const usable = useMemo(() => usableImages(media), [media]);
  const images = useMemo(() => {
    const words = query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
    return usable.filter(asset => words.every(word => `${asset.name} ${asset.alt}`.toLocaleLowerCase().includes(word)));
  }, [usable, query]);

  async function upload(files: FileList | File[]) {
    const file = Array.from(files)[0];
    if (!file || busy) return;
    setBusy(true);
    setError("");
    setSending({ id: "sending", name: file.name, url: URL.createObjectURL(file), stage: "send" });
    try {
      const asset = await uploadToMediaLibrary(file);
      onUploaded(asset);
      onPick(await pickedFromAsset(asset));
    } catch (problem) {
      setError(errorMessage(problem, t));
    } finally {
      setSending(null);
      setBusy(false);
    }
  }
  async function pick(asset: MediaAsset) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      onPick(await pickedFromAsset(asset));
    } catch (problem) {
      setError(errorMessage(problem, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title={title}
      description={t("Aus den Medien Ihrer Website. Für den Druck ab 1500 Pixeln Breite.")}
      onClose={onClose}
      wide
      busy={busy}
      help="flyer-image"
    >
      <div
        className={styles.picker}
        data-dropping={dropping > 0 || undefined}
        aria-busy={busy}
        onDragOver={event => {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          setDropping(1);
        }}
        onDragLeave={event => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropping(0);
        }}
        onDrop={event => {
          if (!event.dataTransfer.files.length) return;
          event.preventDefault();
          setDropping(0);
          void upload(event.dataTransfer.files);
        }}
      >
        <div className={styles.tools}>
          {usable.length > 0 && (
            <SearchField
              value={query}
              onChange={setQuery}
              label={t("Bilder suchen")}
              placeholder={t("Name oder Beschreibung …")}
            />
          )}
          <Button
            variant={usable.length ? "default" : "primary"}
            onClick={() => input.current?.click()}
            disabled={busy}
            data-action="upload-image"
          >
            <Upload size={17} strokeWidth={1.75} aria-hidden="true" />
            {t("Neues Bild hochladen")}
          </Button>
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={event => {
              if (event.target.files) void upload(event.target.files);
              event.target.value = "";
            }}
          />
        </div>
        {error && <Notice tone="error">{error}</Notice>}
        <p className={styles.status} role="status">
          {busy
            ? t("Bild wird vorbereitet …")
            : query && images.length
              ? t("{count} Bilder", { count: images.length })
              : ""}
        </p>
        {images.length || sending || dropping ? (
          <PictureWall
            compact
            marks={false}
            label={t("Medienbibliothek")}
            media={images}
            uploads={sending ? [sending] : []}
            dropping={dropping}
            onOpen={asset => void pick(asset)}
          />
        ) : (
          <div className={styles.empty}>
            <p>
              {query
                ? t("Kein Bild passt zur Suche.")
                : t("Die Medienbibliothek der Website enthält noch keine Bilder.")}
            </p>
            {query ? (
              <button type="button" onClick={() => setQuery("")}>
                {t("Suche leeren")}
              </button>
            ) : (
              <span>{t("Laden Sie eines hoch oder ziehen Sie es in dieses Fenster.")}</span>
            )}
          </div>
        )}
        <p className={styles.note}>
          {t("JPG, PNG oder WebP. Neue Bilder liegen danach auch in den Medien Ihrer Website.")}
        </p>
      </div>
    </Modal>
  );
}
