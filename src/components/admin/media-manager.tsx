"use client";

import dynamic from "next/dynamic";
import {
  useCallback,
  useContext,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from "react";
import { ImagePlus, Images, ListChecks, PenLine, Replace, Shapes, Trash2, Upload } from "lucide-react";
import { SiteInteractionContext } from "@/components/site/editable";
import { isolatedMediaUrl, replaceImageSource } from "@/lib/isolated-media";
import type { ImageValue, MediaAsset } from "@/lib/types";
import { MEDIA_UPLOAD_ACCEPT } from "@/lib/media-upload-rules";
import { prepareImageForUpload } from "@/lib/media-upload-prepare";
import { mediaPlaces, usedMedia } from "@/lib/media-usage";
import { Button, Field, Input, Modal, Notice, SearchField, Toggle, errorMessage } from "./admin-ui";
import { useAdminLanguage } from "./admin-language";
import { transition } from "./cms-motion";
import {
  Area,
  AreaEmpty,
  AreaHead,
  AreaTools,
  MoreMenu,
  SINGLE_PANE,
  SearchButton,
  Segments,
  UndoHint,
  areaStyles,
  typingElsewhere,
  useFill,
  useMedia,
  useUndo,
  type AreaSearch,
} from "./area/area";
import { Crops, FocusPoint } from "./area/focus-point";
import { MediaView } from "./area/media-view";
import { PictureWall, SelectionBar, isPicture, type UploadEntry } from "./area/picture-wall";
import { useSiteContent } from "./area/site-context";
import { onHistoryStep } from "./area/use-step";
import { countWord } from "./area/words";
import { SiteMiniature } from "./site-miniature";
import styles from "./media-manager.module.css";

const MotifStudio = dynamic(() => import("./motif-studio").then(module => module.MotifStudio), { ssr: false });

export interface MediaActions {
  /** `alt` is the description, where it is known already. */
  onUpload: (file: File, alt?: string) => Promise<MediaAsset>;
  onUpdate: (asset: MediaAsset) => Promise<void>;
  onDelete?: (asset: MediaAsset) => Promise<void>;
}

/* ---------- Uploading ---------- */

/** Formats every current browser can show without the server's help. */
const showable = /^image\/(?:jpeg|png|webp|gif|avif)$/;
const proportions = (url: string) =>
  new Promise<number | undefined>(resolve => {
    const image = new Image();
    image.onload = () => resolve(image.naturalWidth ? image.naturalWidth / image.naturalHeight : undefined);
    image.onerror = () => resolve(undefined);
    image.src = url;
  });

/**
 * Files on their way into the library. Every file stands in the wall at once with its own picture; one at a time is
 * prepared (opening large photos takes memory on a phone), up to two are sent side by side.
 */
function useUploads(onUpload: MediaActions["onUpload"], onUploaded?: (assets: MediaAsset[]) => void) {
  const { t } = useAdminLanguage();
  const [entries, setEntries] = useState<UploadEntry[]>([]);
  const [previews, setPreviews] = useState<ReadonlyMap<string, string>>(new Map());
  const [round, setRound] = useState({ done: 0, total: 0 });
  const files = useRef(new Map<string, File>());
  const queue = useRef<string[]>([]);
  const running = useRef(0);
  const preparing = useRef<Promise<unknown>>(Promise.resolve());
  const uploaded = useRef<MediaAsset[]>([]);
  const urls = useRef(new Set<string>());
  const count = useRef(0);
  const actions = useRef({ onUpload, onUploaded });
  actions.current = { onUpload, onUploaded };
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    const made = urls.current;
    return () => {
      here.current = false;
      made.forEach(url => URL.revokeObjectURL(url));
    };
  }, []);
  const change = useCallback(
    (id: string, next: Partial<UploadEntry>) =>
      setEntries(list => list.map(entry => (entry.id === id ? { ...entry, ...next } : entry))),
    [],
  );
  const show = useCallback(
    (id: string, file: File) => {
      if (!showable.test(file.type)) return "";
      const url = URL.createObjectURL(file);
      urls.current.add(url);
      void proportions(url).then(ratio => change(id, ratio ? { url, ratio } : { url: "" }));
      return url;
    },
    [change],
  );
  const work = useCallback(async () => {
    if (running.current >= 2) return;
    const id = queue.current.shift();
    if (!id) return;
    running.current++;
    const file = files.current.get(id)!;
    try {
      const prepared = await (preparing.current = preparing.current
        .catch(() => {})
        .then(async () => {
          change(id, { stage: "prepare" });
          return await prepareImageForUpload(file);
        }));
      const local = prepared as File;
      const url = local === file && showable.test(file.type) ? "" : show(id, local);
      change(id, { stage: "send" });
      const asset = await actions.current.onUpload(local);
      uploaded.current.push(asset);
      files.current.delete(id);
      setEntries(list => {
        const entry = list.find(item => item.id === id);
        const picture = url || entry?.url;
        if (picture) setPreviews(before => new Map(before).set(asset.id, picture));
        return list.filter(item => item.id !== id);
      });
    } catch (error) {
      change(id, { stage: "error", error: errorMessage(error) });
    } finally {
      running.current--;
      setRound(({ done, total }) => ({ done: done + 1, total }));
      if (queue.current.length) void work();
      else if (!running.current) {
        const assets = uploaded.current;
        uploaded.current = [];
        setRound({ done: 0, total: 0 });
        // Closed meanwhile: the picture is in the library, but nobody waits for it at this place any more.
        if (assets.length && here.current) actions.current.onUploaded?.(assets);
      }
    }
  }, [change, show]);
  const start = useCallback(
    (ids: string[]) => {
      setRound(({ done, total }) => ({ done, total: total + ids.length }));
      queue.current.push(...ids);
      void work();
      void work();
    },
    [work],
  );
  const add = useCallback(
    (list: Iterable<File> | null) => {
      const chosen = [...(list ?? [])];
      if (!chosen.length) return;
      const next = chosen.map(file => {
        const id = "upload-" + ++count.current;
        files.current.set(id, file);
        return { id, name: file.name, url: show(id, file), stage: "waiting" as const };
      });
      setEntries(before => [...next, ...before]);
      start(next.map(entry => entry.id));
    },
    [show, start],
  );
  const retry = useCallback(
    (id: string) => {
      change(id, { stage: "waiting", error: undefined });
      start([id]);
    },
    [change, start],
  );
  const dismiss = useCallback((id: string) => {
    files.current.delete(id);
    setEntries(list => list.filter(entry => entry.id !== id));
  }, []);
  const sending = entries.some(entry => entry.stage === "send");
  const step = { p1: Math.min(round.done + 1, round.total), p2: round.total };
  const status = !round.total
    ? ""
    : sending
      ? round.total > 1
        ? t("Bild {p1} von {p2} wird hochgeladen …", step)
        : t("Wird hochgeladen …")
      : round.total > 1
        ? t("Bild {p1} von {p2} wird vorbereitet …", step)
        : t("Bild wird vorbereitet …");
  return { entries, previews, add, retry, dismiss, status };
}

/** Files may be dropped anywhere on the area. `dropping` is how many hover over it at the moment. */
function useDropArea(add: (files: File[]) => void) {
  const [dropping, setDropping] = useState(0);
  const depth = useRef(0);
  const carries = (event: DragEvent) => [...event.dataTransfer.types].includes("Files");
  const reset = () => {
    depth.current = 0;
    setDropping(0);
  };
  return {
    dropping,
    area: {
      onDragEnter: (event: DragEvent) => {
        if (!carries(event)) return;
        event.preventDefault();
        depth.current++;
        setDropping([...event.dataTransfer.items].filter(item => item.kind === "file").length || 1);
      },
      onDragOver: (event: DragEvent) => {
        if (!carries(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      },
      onDragLeave: (event: DragEvent) => {
        if (carries(event) && --depth.current <= 0) reset();
      },
      onDrop: (event: DragEvent) => {
        if (!carries(event)) return;
        event.preventDefault();
        reset();
        add([...event.dataTransfer.files]);
      },
    },
  };
}

/** The button that opens the file dialog of the device. */
function UploadButton({
  onFiles,
  variant = "primary",
  label,
  short,
}: {
  onFiles: (files: File[]) => void;
  variant?: "default" | "primary";
  label?: string;
  /** Only the symbol, beside the title of a narrow screen. */
  short?: boolean;
}) {
  const { t } = useAdminLanguage();
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
        hidden
        type="file"
        multiple
        accept={MEDIA_UPLOAD_ACCEPT}
        onChange={event => {
          onFiles([...(event.target.files ?? [])]);
          event.target.value = "";
        }}
      />
      <Button
        variant={variant}
        data-help="media-upload"
        className={short ? styles.uploadShort : undefined}
        title={short ? t("Bilder hochladen") : undefined}
        onClick={() => input.current?.click()}
      >
        <Upload size={short ? 20 : 17} strokeWidth={1.8} aria-hidden="true" />
        <span className={short ? styles.hidden : undefined}>{label ?? t("Bilder hochladen")}</span>
      </Button>
    </>
  );
}
/** Opens "Motiv gestalten": a picture in the colours of the website for everybody without a photo. */
function MotifButton({ onClick }: { onClick: () => void }) {
  const { t } = useAdminLanguage();
  return (
    <Button data-help="media-motif" onClick={onClick}>
      <Shapes size={17} strokeWidth={1.8} aria-hidden="true" />
      {t("Motiv gestalten")}
    </Button>
  );
}
function UploadHint({ compact }: { compact?: boolean }) {
  const { t } = useAdminLanguage();
  return (
    <p className={styles.uploadHint}>
      {compact
        ? t("Große Fotos werden automatisch verkleinert")
        : t("JPG, PNG, WebP, AVIF oder HEIC · große Fotos werden automatisch verkleinert")}
    </p>
  );
}

const matches = (asset: MediaAsset, search: string) =>
  `${asset.name} ${asset.alt}`.toLocaleLowerCase("de").includes(search.trim().toLocaleLowerCase("de"));

/* ---------- Choosing a picture for a place on the website ---------- */

export function MediaPicker({
  media,
  onUpload,
  onSelect,
  onClose,
  imageOnly = true,
  motifs = imageOnly,
  current,
}: {
  media: MediaAsset[];
  onUpload: MediaActions["onUpload"];
  onSelect: (asset: MediaAsset) => void;
  onClose: () => void;
  imageOnly?: boolean;
  /** Whether a drawn motif suits this place; a logo is something else. */
  motifs?: boolean;
  /** Address of the picture that stands there now. */
  current?: string;
}) {
  const { t } = useAdminLanguage();
  const { localMediaOnly } = useContext(SiteInteractionContext);
  const [search, setSearch] = useState("");
  const [drawing, setDrawing] = useState(false);
  const uploads = useUploads(onUpload, assets => {
    if (assets.length === 1) onSelect(assets[0]);
  });
  const drop = useDropArea(uploads.add);
  const available = media.filter(
    asset => (!localMediaOnly || Boolean(isolatedMediaUrl(asset.url))) && (!imageOnly || isPicture(asset)),
  );
  const found = available.filter(asset => matches(asset, search));
  return (
    <>
      <Modal title={imageOnly ? t("Bild auswählen") : t("Datei auswählen")} onClose={onClose} wide>
        <div className={styles.picker} data-dropping={drop.dropping > 0 || undefined} {...drop.area}>
          <div className={styles.pickerTools}>
            {available.length > 0 && (
              <SearchField
                value={search}
                onChange={setSearch}
                label={t("Bilder durchsuchen")}
                placeholder={t("Name oder Beschreibung …")}
              />
            )}
            <UploadButton
              variant={available.length ? "default" : "primary"}
              onFiles={uploads.add}
              label={available.length ? t("Neues Bild hochladen") : undefined}
            />
            {motifs && <MotifButton onClick={() => setDrawing(true)} />}
          </div>
          <div role="status" className={styles.hidden}>
            {uploads.status}
          </div>
          {found.length || uploads.entries.length || drop.dropping ? (
            <PictureWall
              compact
              marks={false}
              label={t("Bilder zur Auswahl")}
              media={found}
              uploads={uploads.entries}
              previews={uploads.previews}
              dropping={drop.dropping}
              current={current}
              onOpen={onSelect}
              onRetry={uploads.retry}
              onDismiss={uploads.dismiss}
            />
          ) : (
            <div className={styles.pickerEmpty}>
              <p>
                {search ? t("Nichts gefunden für „{query}“.", { query: search.trim() }) : t("Hier ist noch kein Bild.")}
              </p>
              {search ? (
                <button type="button" className={styles.link} onClick={() => setSearch("")}>
                  {t("Suche leeren")}
                </button>
              ) : (
                <span>{t("Laden Sie eines hoch oder ziehen Sie es in dieses Fenster.")}</span>
              )}
            </div>
          )}
          <UploadHint compact />
        </div>
      </Modal>
      {/* Beside the picker, not inside it: Escape and "Abbrechen" of the inner dialog would close both otherwise. */}
      {drawing && (
        <MotifStudio
          action={t("Dieses Motiv verwenden")}
          onUpload={onUpload}
          onCreated={onSelect}
          onClose={() => setDrawing(false)}
        />
      )}
    </>
  );
}

/** A picture in the side panel of an editor: the picture itself with its most important spot, and the words about it. */
export function ImageEditor({
  value,
  onChange,
  media,
  onUpload,
  label = "Bild",
}: {
  value?: ImageValue;
  onChange: (value: ImageValue | undefined) => void;
  media: MediaAsset[];
  onUpload: MediaActions["onUpload"];
  label?: string;
}) {
  const { t } = useAdminLanguage();
  const [picker, setPicker] = useState(false);
  const { localMediaOnly } = useContext(SiteInteractionContext);
  const safeSource = (localMediaOnly ? isolatedMediaUrl(value?.src) : value?.src) ?? "";
  const position = value?.position || "50% 50%";
  const [spot, setSpot] = useState<string>(position);
  useEffect(() => setSpot(position), [position]);
  return (
    <div className={`cms-image-editor ${styles.editor}`}>
      <span className="cms-label">{t(label)}</span>
      {value?.src ? (
        <>
          <div className={styles.editorPicture}>
            <FocusPoint
              key={safeSource}
              src={safeSource}
              alt={value.alt || t("Ausgewähltes Bild")}
              position={position}
              onMove={setSpot}
              onChange={next => onChange({ ...value, position: next })}
            />
          </div>
          <div className={styles.editorActions}>
            <Button size="small" onClick={() => setPicker(true)}>
              <Replace size={15} aria-hidden="true" />
              {t("Ersetzen")}
            </Button>
            <Button
              size="small"
              variant="quiet"
              aria-label={t("Bild aus diesem Abschnitt entfernen")}
              onClick={() => onChange(undefined)}
            >
              {t("Entfernen")}
            </Button>
          </div>
        </>
      ) : (
        <button className={styles.editorAdd} type="button" onClick={() => setPicker(true)}>
          <ImagePlus size={20} strokeWidth={1.7} aria-hidden="true" />
          <span>{t("Bild auswählen")}</span>
        </button>
      )}
      {value && (
        <>
          <Field
            label={t("Was ist zu sehen?")}
            hint={t("Wird vorgelesen, wenn jemand das Bild nicht sehen kann, und hilft bei der Google-Suche.")}
          >
            <Input value={value.alt} onChange={event => onChange({ ...value, alt: event.target.value })} />
          </Field>
          {value.src && (
            <div className="cms-field">
              <span className="cms-label">{t("So wird zugeschnitten")}</span>
              <Crops src={safeSource} position={spot} />
              <span className="cms-hint">{t("Ziehen Sie den Ring im Bild auf das Wichtigste.")}</span>
            </div>
          )}
          <Field label={t("Bildunterschrift")}>
            <Input
              value={value.caption || ""}
              onChange={event => onChange({ ...value, caption: event.target.value })}
            />
          </Field>
          <details className="cms-details">
            <summary>{t("Mehr zum Bild")}</summary>
            <Field
              label={localMediaOnly ? t("Lokale Demo-Datei") : t("Dateipfad oder HTTPS-Adresse")}
              hint={
                localMediaOnly
                  ? t(
                      "Bilder über die Bildauswahl ersetzen. Externe Adressen und geschützte CMS-Pfade werden in der Demo nicht geladen.",
                    )
                  : undefined
              }
            >
              <Input
                value={value.src}
                readOnly={localMediaOnly}
                onChange={localMediaOnly ? undefined : event => onChange(replaceImageSource(value, event.target.value))}
              />
            </Field>
            <Toggle
              label={t("Originaldatei ausliefern")}
              hint={t(
                "Für Bildschirmfotos und Grafiken mit feiner Schrift: Die Website lädt genau diese Datei und keine verkleinerte Fassung.",
              )}
              checked={value.original === true}
              onChange={original => onChange({ ...value, original: original || undefined })}
            />
          </details>
        </>
      )}
      {picker && (
        <MediaPicker
          media={media}
          onUpload={onUpload}
          current={value?.src}
          onClose={() => setPicker(false)}
          onSelect={asset => {
            onChange({
              src: asset.url,
              alt: asset.alt,
              position: asset.position || "50% 50%",
              ...(value?.caption ? { caption: value.caption } : {}),
            });
            setPicker(false);
          }}
        />
      )}
    </div>
  );
}

/* ---------- The library ---------- */

type Filter = "all" | "unused" | "missing";
const undescribed = (asset: MediaAsset) => isPicture(asset) && !asset.alt.trim();

export function MediaManager({
  media,
  onUpload,
  onUpdate,
  onDelete,
  usage,
}: { media: MediaAsset[]; usage?: (asset: MediaAsset) => string[] } & MediaActions) {
  const { language, t } = useAdminLanguage();
  const site = useSiteContent();
  const root = useRef<HTMLDivElement>(null);
  const single = useMedia(SINGLE_PANE);
  const [search, setSearch] = useState("");
  const [searching, setSearching] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  /** The pictures still to be described, in their order, while that way is taken. */
  const [describing, setDescribing] = useState<string[] | null>(null);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [choosing, setChoosing] = useState(false);
  const [deleting, setDeleting] = useState<MediaAsset[] | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  /** Pictures that came in while this area was open and have no description yet. */
  const [fresh, setFresh] = useState<string[]>([]);
  const undo = useUndo();
  const uploads = useUploads(onUpload, assets => setFresh(before => [...assets.map(asset => asset.id), ...before]));
  const drop = useDropArea(uploads.add);
  useFill(root);

  const missing = media.filter(undescribed);
  const deferred = useDeferredValue(media);
  const used = useMemo(
    () =>
      site
        ? usedMedia(
            deferred.map(asset => asset.url),
            site.content,
            site.published,
          )
        : null,
    [deferred, site],
  );
  const unused = used ? media.filter(asset => !used.has(asset.url)) : [];
  const filtered = media.filter(
    asset =>
      matches(asset, search) &&
      (filter === "all" || (filter === "missing" ? undescribed(asset) : !used?.has(asset.url))),
  );
  // A picture described a moment ago stays in its place until the filter is chosen anew.
  const order = describing ?? filtered.map(asset => asset.id);
  const opened = openId ? media.find(asset => asset.id === openId) : undefined;
  const position = opened ? order.indexOf(opened.id) : -1;
  const selecting = choosing || selected.size > 0;
  const chosen = media.filter(asset => selected.has(asset.id));

  // The large view is a step of its own in the browser history: the back key of a phone leads to the wall. The wall
  // returns to where it was, with the focus on the picture that was open.
  /** `true` while the large view is a step of the history, "back" once the step back was asked for here. */
  const stepped = useRef<boolean | "back">(false);
  const place = useRef<{ top: number; id: string } | null>(null);
  const scroller = () => {
    let node = root.current?.parentElement;
    while (node && node !== document.body) {
      if (/(auto|scroll)/.test(getComputedStyle(node).overflowY) && node.scrollHeight > node.clientHeight) return node;
      node = node.parentElement;
    }
    return document.scrollingElement as HTMLElement;
  };
  const shut = useCallback(() => {
    transition("cms-close", () => {
      setOpenId(null);
      setDescribing(null);
    });
  }, []);
  useEffect(
    () =>
      onHistoryStep(covered => {
        // A dialog above takes the step for itself, except when it is only on its way out (deleting the last picture).
        if (!stepped.current || (covered && stepped.current !== "back")) return;
        stepped.current = false;
        shut();
      }),
    [shut],
  );
  function open(id: string, queue: string[] | null = null) {
    if (!openId) place.current = { top: scroller().scrollTop, id };
    if (!stepped.current) {
      window.history.pushState(null, "", window.location.href);
      stepped.current = true;
    }
    transition("cms-open", () => {
      setOpenId(id);
      setDescribing(queue);
    });
  }
  const close = () => {
    if (!stepped.current) return shut();
    stepped.current = "back";
    window.history.back();
  };
  const wasOpen = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (openId) {
      wasOpen.current = openId;
      scroller().scrollTop = 0;
      return;
    }
    if (!wasOpen.current) return;
    const id = wasOpen.current;
    wasOpen.current = null;
    if (place.current) scroller().scrollTop = place.current.top;
    const tile = root.current?.querySelector<HTMLElement>(`[data-media-id="${CSS.escape(id)}"]`);
    tile?.focus({ preventScroll: true });
    tile?.scrollIntoView({ block: "nearest" });
  }, [openId]);
  const step = (by: number) => {
    const next = order[position + by];
    if (next) setOpenId(next);
  };

  function describe(assets: MediaAsset[]) {
    if (assets.length)
      open(
        assets[0].id,
        assets.map(asset => asset.id),
      );
  }
  function described() {
    if (position < order.length - 1) step(1);
    else {
      const count = order.length;
      close();
      undo.show(
        count === 1
          ? t("Das Bild ist beschrieben.")
          : t("{n} Bilder sind beschrieben.", { n: countWord(count, language) }),
      );
    }
  }

  const lastToggled = useRef<string | null>(null);
  function toggle(asset: MediaAsset, range: boolean) {
    setSelected(before => {
      const next = new Set(before);
      const from = filtered.findIndex(item => item.id === lastToggled.current);
      const to = filtered.findIndex(item => item.id === asset.id);
      if (range && from >= 0 && to >= 0)
        for (const item of filtered.slice(Math.min(from, to), Math.max(from, to) + 1)) next.add(item.id);
      else if (next.has(asset.id)) next.delete(asset.id);
      else next.add(asset.id);
      return next;
    });
    lastToggled.current = asset.id;
  }
  const clear = () => {
    setSelected(new Set());
    setChoosing(false);
  };

  const add = uploads.add;
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const files = [...(event.clipboardData?.files ?? [])];
      if (
        !files.length ||
        (event.target as Element | null)?.closest?.("input, textarea, [contenteditable='true'], dialog")
      )
        return;
      event.preventDefault();
      add(files);
    };
    const onKey = (event: KeyboardEvent) => {
      if (typingElsewhere(event, root.current)) return;
      if (event.key === "/") {
        event.preventDefault();
        setSearching(true);
        root.current?.querySelector<HTMLInputElement>("input[type=search]")?.focus();
      } else if (event.key === "Escape") clear();
    };
    window.addEventListener("paste", onPaste);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("paste", onPaste);
      window.removeEventListener("keydown", onKey);
    };
  }, [add]);

  // Deleting a file is final. A file that is still used stays, and the dialog names the places.
  const placesOf = (asset: MediaAsset) =>
    site
      ? mediaPlaces(asset.url, site.content, site.published).map(item =>
          item.kind === "settings" ? t("Einstellungen der Website") : item.title,
        )
      : (usage?.(asset) ?? []);
  const free = deleting?.filter(asset => !placesOf(asset).length) ?? [];
  const kept = deleting?.filter(asset => placesOf(asset).length) ?? [];
  async function remove() {
    if (!onDelete) return;
    setBusy(true);
    setError("");
    try {
      for (const asset of free) {
        const next = order[position + 1] ?? order[position - 1];
        await onDelete(asset);
        if (asset.id === openId) {
          if (next) setOpenId(next);
          else close();
        }
      }
      setDeleting(null);
      clear();
      undo.show(
        free.length === 1
          ? t("„{name}“ ist gelöscht.", { name: free[0].name })
          : t("{n} Dateien sind gelöscht.", { n: countWord(free.length, language) }),
      );
    } catch (reason) {
      setError(errorMessage(reason, t));
    } finally {
      setBusy(false);
    }
  }

  const pictures = media.every(isPicture);
  const freshMissing = fresh
    .map(id => media.find(asset => asset.id === id))
    .filter((asset): asset is MediaAsset => Boolean(asset && undescribed(asset)));
  const title = pictures
    ? t(media.length === 1 ? "{n} Bild" : "{n} Bilder", { n: countWord(media.length, language, false) })
    : t(media.length === 1 ? "{n} Datei" : "{n} Dateien", { n: countWord(media.length, language) });
  const toDescribe = freshMissing.length ? freshMissing : missing;

  const dialog = deleting && (
    <Modal
      title={
        !free.length
          ? deleting.length === 1
            ? t("Dieses Bild wird noch gebraucht")
            : t("Diese Bilder werden noch gebraucht")
          : free.length === 1
            ? t("Datei endgültig löschen?")
            : t("{n} Dateien endgültig löschen?", { n: countWord(free.length, language) })
      }
      onClose={() => {
        if (!busy) {
          setDeleting(null);
          setError("");
        }
      }}
      busy={busy}
      footer={
        <>
          <Button data-dialog-close disabled={busy}>
            {free.length ? t("Behalten") : t("Schließen")}
          </Button>
          {free.length > 0 && (
            <Button variant="danger" busy={busy} onClick={() => void remove()}>
              <Trash2 size={16} aria-hidden="true" />
              {free.length === 1 ? t("Datei löschen") : t("Dateien löschen")}
            </Button>
          )}
        </>
      }
    >
      {free.length > 0 && (
        <div className={styles.strip}>
          {free.slice(0, 6).map(asset =>
            isPicture(asset) ? (
              // eslint-disable-next-line @next/next/no-img-element -- already loaded in the wall
              <img key={asset.id} src={asset.url} alt={asset.alt || asset.name} />
            ) : (
              <span key={asset.id}>{asset.name}</span>
            ),
          )}
        </div>
      )}
      {free.length > 0 && (
        <p>
          {free.length === 1
            ? t("„{name}“ verschwindet aus Ihren Medien. Das lässt sich nicht rückgängig machen.", {
                name: free[0].name,
              })
            : t("Diese Dateien verschwinden aus Ihren Medien. Das lässt sich nicht rückgängig machen.")}
        </p>
      )}
      {kept.length > 0 && (
        <div className={styles.kept}>
          <p>
            {free.length
              ? t("Diese bleiben, weil sie noch verwendet werden:")
              : t("Ersetzen oder entfernen Sie es zuerst an diesen Stellen:")}
          </p>
          <ul>
            {kept.slice(0, 6).map(asset => (
              <li key={asset.id}>
                {kept.length > 1 && <strong>{asset.name}: </strong>}
                {[...new Set(placesOf(asset))].join(", ")}
              </li>
            ))}
          </ul>
        </div>
      )}
      {error && <Notice tone="error">{t(error)}</Notice>}
    </Modal>
  );

  if (opened)
    return (
      <Area wide ref={root} className={styles.opened}>
        <MediaView
          key={opened.id}
          asset={opened}
          position={position}
          total={order.length}
          left={order.length - 1 - position}
          describing={describing !== null}
          usage={usage?.(opened)}
          preview={uploads.previews.get(opened.id)}
          onUpdate={onUpdate}
          onStep={step}
          onClose={close}
          onDescribed={described}
          onRemove={onDelete && (() => setDeleting([opened]))}
        />
        <UndoHint entry={undo.entry} onClose={undo.close} />
        {dialog}
      </Area>
    );

  const studio = drawing && (
    <MotifStudio
      onUpload={onUpload}
      onCreated={asset => void onUpdate(asset).catch(() => {})}
      onClose={() => setDrawing(false)}
    />
  );
  const front = site?.content.pages[0];
  if (!media.length && !uploads.entries.length && !drop.dropping)
    return (
      <Area ref={root} {...drop.area}>
        <AreaEmpty
          level="h1"
          className={areaStyles.whole}
          title={t("Noch keine eigenen Bilder")}
          figure={
            site && front ? (
              <SiteMiniature className={styles.front} content={site.content} pageId={front.id} aspect="4 / 3" eager />
            ) : undefined
          }
          action={
            <>
              <UploadButton onFiles={uploads.add} />
              <MotifButton onClick={() => setDrawing(true)} />
            </>
          }
        >
          <p>
            {t(
              "Ihre Fotos machen aus der Vorlage Ihre Website. Ziehen Sie sie einfach hierher, auch mehrere auf einmal.",
            )}
          </p>
          <UploadHint />
        </AreaEmpty>
        {studio}
      </Area>
    );

  const more = (
    <MoreMenu
      label={t("Weitere Aktionen")}
      items={[
        ...(single ? [{ label: t("Motiv gestalten"), icon: Shapes, onSelect: () => setDrawing(true) }] : []),
        {
          label: selecting ? t("Auswahl aufheben") : t("Mehrere auswählen"),
          icon: ListChecks,
          onSelect: () => (selecting ? clear() : setChoosing(true)),
        },
        {
          label: t("Alle auswählen"),
          icon: Images,
          onSelect: () => setSelected(new Set(filtered.map(asset => asset.id))),
        },
      ]}
    />
  );
  const find: AreaSearch = {
    value: search,
    onChange: setSearch,
    label: t("Medien durchsuchen"),
    placeholder: t("Name oder Beschreibung …"),
    open: searching,
    onOpen: setSearching,
    onLeave: () => root.current?.querySelector<HTMLElement>("[data-media-id]")?.focus(),
  };
  const choice = (
    <Segments
      label={t("Bilder filtern")}
      value={filter}
      options={[
        { value: "all", label: t("Alle") },
        ...(unused.length || filter === "unused"
          ? [{ value: "unused" as const, label: t("Unbenutzt"), count: unused.length }]
          : []),
        ...(missing.length || filter === "missing"
          ? [{ value: "missing" as const, label: t("Ohne Beschreibung"), count: missing.length }]
          : []),
      ]}
      onChange={setFilter}
    />
  );
  return (
    <Area wide ref={root} className={styles.library} data-dropping={drop.dropping > 0 || undefined} {...drop.area}>
      <AreaHead
        className={styles.head}
        inline
        title={
          drop.dropping
            ? drop.dropping === 1
              ? t("Loslassen, dann ist es da")
              : t("{n} Bilder loslassen", { n: countWord(drop.dropping, language, false) })
            : title
        }
        actions={
          <>
            {single && <SearchButton search={find} />}
            {single && more}
            {!single && <MotifButton onClick={() => setDrawing(true)} />}
            <UploadButton onFiles={uploads.add} short={single} />
          </>
        }
      >
        <p>
          {uploads.status ? (
            uploads.status
          ) : toDescribe.length ? (
            <>
              {freshMissing.length
                ? t(
                    freshMissing.length === 1
                      ? "Das neue Bild hat noch keine Beschreibung."
                      : "{n} neue Bilder haben noch keine Beschreibung.",
                    { n: countWord(freshMissing.length, language, false) },
                  )
                : t(missing.length === 1 ? "{n} hat noch keine Beschreibung." : "{n} haben noch keine Beschreibung.", {
                    n:
                      countWord(missing.length, language, false) +
                      (missing.length === 1 && language === "de" ? "s" : ""),
                  })}{" "}
              <button type="button" onClick={() => describe(toDescribe)}>
                {t("Jetzt beschreiben")}
              </button>
            </>
          ) : (
            t("Alle Bilder sind beschrieben.")
          )}
        </p>
      </AreaHead>
      <div role="status" className={styles.hidden}>
        {uploads.status}
      </div>
      <AreaTools
        className={styles.tools}
        help="media-search"
        search={single && searching ? find : undefined}
        end={
          single ? undefined : (
            <>
              <SearchField value={search} onChange={setSearch} label={find.label} placeholder={find.placeholder} />
              {more}
            </>
          )
        }
      >
        {choice}
      </AreaTools>
      {filtered.length || uploads.entries.length || drop.dropping ? (
        <PictureWall
          help="media-grid"
          label={t("Ihre Bilder und Dokumente")}
          media={filtered}
          uploads={uploads.entries}
          previews={uploads.previews}
          dropping={drop.dropping}
          selected={selected}
          selecting={selecting}
          onOpen={asset => open(asset.id)}
          onToggle={toggle}
          onRetry={uploads.retry}
          onDismiss={uploads.dismiss}
        />
      ) : (
        <div className={styles.none}>
          <p>
            {search
              ? t("Nichts gefunden für „{query}“.", { query: search.trim() })
              : filter === "missing"
                ? t("Alle Bilder sind beschrieben.")
                : t("Jedes Bild wird irgendwo verwendet.")}
          </p>
          <button
            type="button"
            className={styles.link}
            onClick={() => {
              setSearch("");
              setFilter("all");
            }}
          >
            {t("Alle zeigen")}
          </button>
        </div>
      )}
      {selecting && (
        <SelectionBar
          count={
            selected.size ? t("{n} ausgewählt", { n: selected.size }) : t("Tippen Sie auf die Bilder, die Sie meinen.")
          }
          onClear={clear}
        >
          {selected.size > 0 && (
            <>
              <Button
                variant="quiet"
                disabled={!chosen.some(isPicture)}
                onClick={() => {
                  describe(chosen.filter(isPicture));
                  clear();
                }}
              >
                <PenLine size={16} strokeWidth={1.8} aria-hidden="true" />
                {t("Beschreiben")}
              </Button>
              {onDelete && (
                <Button variant="danger" onClick={() => setDeleting(chosen)}>
                  <Trash2 size={16} strokeWidth={1.8} aria-hidden="true" />
                  {t("Löschen …")}
                </Button>
              )}
            </>
          )}
        </SelectionBar>
      )}
      <UndoHint entry={undo.entry} onClose={undo.close} />
      {dialog}
      {studio}
    </Area>
  );
}
