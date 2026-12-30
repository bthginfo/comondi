"use client";

// The sheets on the left of the Social Studio: templates, text, shapes, media, brand, layers and the text of the post.

import { useEffect, useMemo, useState } from "react";
import {
  AlignHorizontalDistributeCenter,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Eye,
  EyeOff,
  Film,
  Group,
  ImagePlus,
  Lock,
  Shapes,
  Sparkles,
  Type,
  Ungroup,
  Unlock,
  Upload,
} from "lucide-react";
import { Button, Field, IconButton, Input, SearchField, Select, Textarea } from "@/components/admin/admin-ui";
import { announce, Segmented } from "@/components/admin/admin-kit";
import { useAdminLanguage } from "@/components/admin/admin-language";
import { equal } from "@/lib/publication-changes";
import { ARTWORK_NAMES, clone, createElement, paletteOf, SHAPE_NAMES, uid } from "@/lib/social/editing";
import { downloadBlob, safeFilename } from "@/lib/social/export";
import { familyOf, FONTS, loadFont } from "@/lib/social/fonts";
import {
  ARTWORKS,
  formatOf,
  SHAPES,
  type SocialAsset,
  type SocialBrandProfile,
  type SocialElement,
  type SocialProject,
} from "@/lib/social/model";
import { filterStudioMedia, type StudioMediaFilter } from "@/lib/social/studio-media-search";
import { isVideoAsset } from "@/lib/social/video-model";
import { CanvasPreview } from "./canvas-preview";
import type { LibraryId, MediaApi, StudioApi } from "./studio-api";
import { ButtonRow, ColorRow, MiniButton } from "./studio-fields";
import styles from "./social.module.css";

export const LIBRARY_TITLES: Record<LibraryId, string> = {
  templates: "Vorlagen",
  text: "Text",
  shapes: "Formen",
  images: "Bilder und Videos",
  brand: "Marke",
  layers: "Ebenen",
  caption: "Begleittext",
};

/** Templates in the colours of the website. One goes into the empty page, otherwise it becomes a page of its own. */
export function TemplateSheet({
  api,
  templates,
  onUse,
}: {
  api: StudioApi;
  templates: SocialProject[];
  onUse: (template: SocialProject) => void;
}) {
  const { t } = useAdminLanguage();
  const empty = isEmptyPage(api.slide.elements);
  const reel = api.project.kind === "reel";
  // The templates of this format first; every other one is set anew for it.
  const list = templates.filter(item => (reel ? item.kind === "reel" : item.kind === "post"));
  return (
    <>
      <p className={styles.help}>
        {empty
          ? t("Eine Vorlage füllt diese Seite. Texte und Bilder tauschen Sie danach aus.")
          : t("Eine Vorlage kommt als neue Seite dazu. Ihre Seiten bleiben, wie sie sind.")}
      </p>
      <div className={styles.templates} data-shape={reel ? "tall" : undefined}>
        {list.map(item => (
          <button
            key={item.id}
            type="button"
            data-template={item.id}
            disabled={api.readonly || (!empty && api.project.slides.length >= 30)}
            aria-label={item.title}
            onClick={() => onUse(item)}
          >
            <CanvasPreview project={item} label="" width={150} />
            <span>{t(item.title)}</span>
          </button>
        ))}
      </div>
    </>
  );
}
export const isEmptyPage = (elements: SocialElement[]) =>
  elements.every(element => element.type === "logo") && elements.length < 2;

export function TextSheet({ api }: { api: StudioApi }) {
  const { t } = useAdminLanguage();
  const { brand } = api.project;
  useEffect(() => {
    for (const font of FONTS) void loadFont(font.id).catch(() => undefined);
  }, []);
  const chosen = api.selected.length > 0 && api.selected.every(item => item.type === "text" && !item.locked);
  return (
    <>
      <div className={styles.types}>
        <button
          type="button"
          disabled={api.readonly}
          style={{ fontFamily: `"${familyOf(brand.headlineFont)}"`, fontSize: 32, fontWeight: 700 }}
          onClick={() =>
            api.add("text", {
              name: "Überschrift",
              text: t("Ihre nächste Idee."),
              height: 300,
              fontSize: 104,
              fontWeight: 700,
            })
          }
        >
          {t("Überschrift")}
        </button>
        <button
          type="button"
          disabled={api.readonly}
          style={{ fontFamily: `"${familyOf(brand.headlineFont)}"`, fontSize: 22, fontWeight: 500 }}
          onClick={() =>
            api.add("text", {
              name: "Zwischenüberschrift",
              text: t("Das macht den Unterschied."),
              fontSize: 54,
              fontWeight: 500,
              height: 150,
            })
          }
        >
          {t("Zwischenzeile")}
        </button>
        <button
          type="button"
          disabled={api.readonly}
          style={{ fontFamily: `"${familyOf(brand.bodyFont)}"`, fontSize: 16, fontWeight: 400 }}
          onClick={() =>
            api.add("text", {
              name: "Fließtext",
              text: t("Hier ist Platz für Ihre Botschaft. Kurz, verständlich und persönlich."),
              fontId: brand.bodyFont,
              fontSize: 40,
              fontWeight: 400,
              lineHeight: 1.4,
              height: 230,
            })
          }
        >
          {t("Fließtext")}
        </button>
      </div>
      <h3 className={styles.subtitle}>{t("Schriften")}</h3>
      <p className={styles.help}>
        {chosen
          ? t("Ein Klick ändert die Schrift des ausgewählten Textes.")
          : t("Ein Klick legt einen Text in dieser Schrift auf die Seite.")}
      </p>
      <div className={styles.fonts}>
        {FONTS.map(font => (
          <button
            type="button"
            key={font.id}
            disabled={api.readonly}
            style={{ fontFamily: `"${familyOf(font.id)}"` }}
            onClick={() =>
              chosen
                ? api.patchSelected({ fontId: font.id })
                : api.add("text", { text: font.name, name: font.name, fontId: font.id, fontSize: 86 })
            }
          >
            {font.name}
          </button>
        ))}
      </div>
    </>
  );
}

/** One drawing alone on a page, so the library shows exactly what lands in the design. */
function artwork(name: SocialElement["artwork"], brand: SocialBrandProfile): SocialProject {
  return {
    id: "artwork-" + name,
    brand,
    kind: "post",
    title: "",
    caption: "",
    tags: [],
    formatId: "square",
    schemaVersion: 1,
    slides: [
      {
        id: "artwork-" + name,
        name: "",
        durationMs: 5000,
        background: "transparent",
        transition: "none",
        transitionMs: 0,
        elements: [
          createElement("artwork", brand, {
            id: "a",
            artwork: name,
            x: 90,
            y: 210,
            width: 900,
            height: 660,
            color: brand.ink,
            fill: brand.accent,
          }),
        ],
      },
    ],
  };
}
export function ShapeSheet({ api }: { api: StudioApi }) {
  const { t } = useAdminLanguage();
  const { brand } = api.project;
  const drawings = useMemo(
    () => ARTWORKS.map(name => ({ name, project: artwork(name, brand) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- drawn again only when a colour or the name changes
    [brand.ink, brand.accent, brand.paper, brand.name],
  );
  return (
    <>
      <div className={styles.glyphs}>
        {SHAPES.map(shape => (
          <button
            type="button"
            key={shape}
            disabled={api.readonly}
            aria-label={t(SHAPE_NAMES[shape])}
            title={t(SHAPE_NAMES[shape])}
            onClick={() =>
              api.add("shape", {
                name: SHAPE_NAMES[shape],
                shape,
                ...(shape === "line" ? { height: 8, width: 600 } : {}),
              })
            }
          >
            <ShapeGlyph shape={shape} />
          </button>
        ))}
      </div>
      <h3 className={styles.subtitle}>{t("Zeichnungen")}</h3>
      <div className={styles.drawings}>
        {drawings.map(({ name, project }) => (
          <button
            type="button"
            key={name}
            disabled={api.readonly}
            onClick={() => api.add("artwork", { name: ARTWORK_NAMES[name], artwork: name, width: 650, height: 480 })}
          >
            <CanvasPreview project={project} label="" width={96} />
            <span>{t(ARTWORK_NAMES[name])}</span>
          </button>
        ))}
      </div>
    </>
  );
}

export function MediaSheet({
  api,
  media,
  replacing,
  onStopReplacing,
}: {
  api: StudioApi;
  media: MediaApi;
  /** The layer that gets another picture or video. */
  replacing?: SocialElement;
  onStopReplacing: () => void;
}) {
  const { t, language } = useAdminLanguage();
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<StudioMediaFilter>("all");
  const filter = replacing ? (replacing.type === "video" ? "video" : "image") : kind;
  const visible = filterStudioMedia(media.assets, query, filter);
  const hasVideos = media.assets.some(isVideoAsset);
  return (
    <>
      {replacing && (
        <div className={styles.mode} role="status">
          <p>{t("Neues Bild oder Video wählen. Platz, Größe und Gestaltung bleiben.")}</p>
          <Button onClick={onStopReplacing}>{t("Doch nicht ersetzen")}</Button>
        </div>
      )}
      <div className={styles.pair}>
        <Button disabled={api.readonly || replacing?.type === "video"} onClick={() => media.onImage()}>
          <Upload size={17} strokeWidth={1.75} aria-hidden="true" />
          {t("Bild hochladen")}
        </Button>
        <Button disabled={api.readonly || replacing?.type === "image"} onClick={media.onVideo}>
          <Film size={17} strokeWidth={1.75} aria-hidden="true" />
          {media.videoProgress === null
            ? t("Video hochladen")
            : media.videoProgress === 0
              ? t("Video wird geprüft …")
              : `${media.videoProgress} %`}
        </Button>
      </div>
      {media.assets.length > 8 && (
        <SearchField label={t("Medien suchen")} placeholder={t("Name des Bildes")} value={query} onChange={setQuery} />
      )}
      {!replacing && hasVideos && (
        <Segmented
          label={t("Medien filtern")}
          value={kind}
          options={[
            { value: "all", label: t("Alle") },
            { value: "image", label: t("Bilder") },
            { value: "video", label: t("Videos") },
          ]}
          onChange={setKind}
        />
      )}
      <AssetGrid assets={visible} onSelect={media.onUse} disabled={api.readonly} language={language} />
      {!visible.length && (query || filter !== "all") && (
        <p className={styles.help} role="status">
          {t("Kein passendes Bild oder Video.")}
        </p>
      )}
      <p className={styles.help}>
        {media.assets.length
          ? t("Bilder als JPEG, PNG oder WebP. Videos als MP4 oder WebM bis 60 MB und 90 Sekunden.")
          : t("Hier erscheinen die Bilder Ihrer Website. Laden Sie das erste gleich hier hoch.")}
      </p>
    </>
  );
}

function AssetGrid({
  assets,
  onSelect,
  disabled,
  language,
}: {
  assets: SocialAsset[];
  onSelect: (asset: SocialAsset) => void;
  disabled?: boolean;
  language: string;
}) {
  return (
    <div className={styles.assets}>
      {assets.map(asset => (
        <button
          type="button"
          key={`${asset.src}-${asset.id}`}
          disabled={disabled}
          title={asset.name}
          aria-label={asset.name}
          onClick={() => onSelect(asset)}
        >
          {isVideoAsset(asset) ? (
            <span className={styles.clip}>
              <Film size={22} strokeWidth={1.6} aria-hidden="true" />
              <small>
                {(asset.durationMs / 1000).toLocaleString(language === "en" ? "en-GB" : "de-DE", {
                  maximumFractionDigits: 1,
                })}{" "}
                s
              </small>
            </span>
          ) : (
            <img
              src={asset.src}
              alt=""
              loading="lazy"
              decoding="async"
              style={asset.width && asset.height ? { aspectRatio: `${asset.width}/${asset.height}` } : undefined}
            />
          )}
        </button>
      ))}
    </div>
  );
}

export function BrandSheet({
  api,
  media,
  defaultBrand,
  saving,
  onSave,
}: {
  api: StudioApi;
  media: MediaApi;
  defaultBrand: SocialBrandProfile;
  saving: boolean;
  onSave: () => void;
}) {
  const { t, language } = useAdminLanguage();
  const { brand } = api.project;
  const change = <K extends keyof SocialBrandProfile>(field: K, value: SocialBrandProfile[K]) =>
    api.update(draft => {
      draft.brand[field] = value;
    }, `brand-${field}`);
  const same = equal(brand, defaultBrand);
  const colors = { accent: t("Akzent"), ink: t("Dunkel"), paper: t("Hell") };
  return (
    <fieldset className={styles.plain} disabled={api.readonly}>
      <div className={styles.brandCard} style={{ background: brand.ink, color: brand.paper }} aria-hidden="true">
        {brand.logoSrc ? (
          <img src={brand.logoSrc} alt="" />
        ) : (
          <strong style={{ fontFamily: `"${familyOf(brand.headlineFont)}"` }}>{brand.name}</strong>
        )}
        <i style={{ background: brand.accent }} />
        <i style={{ background: brand.paper }} />
      </div>
      <div className={styles.pair}>
        <Button onClick={() => api.add("logo", { variant: "wordmark" })}>{t("Schriftzug einfügen")}</Button>
        <Button onClick={() => api.add("logo", { variant: "mark", width: 140, height: 140 })}>
          {t("Zeichen einfügen")}
        </Button>
      </div>
      <Field label={t("Name")}>
        <Input value={brand.name} maxLength={100} onChange={event => change("name", event.target.value)} />
      </Field>
      <Field label={t("Website")} hint={t("Vollständige Adresse mit https:// oder leer lassen.")}>
        <Input
          value={brand.website}
          maxLength={300}
          inputMode="url"
          placeholder="https://ihre-website.de"
          onChange={event => change("website", event.target.value)}
        />
      </Field>
      {(["accent", "ink", "paper"] as const).map(field => (
        <ColorRow
          key={field}
          label={colors[field]}
          value={brand[field]}
          palette={paletteOf(brand)}
          onChange={value => change(field, value)}
        />
      ))}
      {(["headlineFont", "bodyFont"] as const).map(field => (
        <Field key={field} label={field === "headlineFont" ? t("Schrift der Überschriften") : t("Schrift der Texte")}>
          <Select
            value={brand[field]}
            onChange={event => change(field, event.target.value as SocialBrandProfile[typeof field])}
          >
            {FONTS.map(font => (
              <option key={font.id} value={font.id}>
                {font.name}
              </option>
            ))}
          </Select>
        </Field>
      ))}
      <div className={styles.group}>
        <h3 className={styles.subtitle}>{t("Logo")}</h3>
        {!brand.logoSrc && (
          <p className={styles.help}>{t("Ohne Bild steht der Name oder sein Anfangsbuchstabe als Logo im Design.")}</p>
        )}
        <div className={styles.pair}>
          <Button busy={media.uploading} onClick={() => media.onImage(true)}>
            {t("Logo hochladen")}
          </Button>
          {brand.logoSrc && (
            <Button
              onClick={() =>
                api.update(draft => {
                  delete draft.brand.logoSrc;
                })
              }
            >
              {t("Logo entfernen")}
            </Button>
          )}
        </div>
        <details className="cms-details">
          <summary>{t("Aus vorhandenen Bildern wählen")}</summary>
          <AssetGrid
            assets={media.assets.filter(asset => !isVideoAsset(asset))}
            onSelect={media.onLogo}
            disabled={api.readonly}
            language={language}
          />
        </details>
      </div>
      <div className={styles.group}>
        <p className={styles.help}>
          {same
            ? t("Dieses Design verwendet das Markenprofil Ihrer Website.")
            : t("Diese Angaben gelten nur für dieses Design, bis Sie sie als Standard übernehmen.")}
        </p>
        <div className={styles.pair}>
          <Button busy={saving} disabled={api.readonly || same} onClick={onSave}>
            {t("Als Standard übernehmen")}
          </Button>
          <Button
            disabled={api.readonly || same}
            onClick={() =>
              api.update(draft => {
                draft.brand = clone(defaultBrand);
              })
            }
          >
            {t("Zurück zum Standard")}
          </Button>
        </div>
      </div>
    </fieldset>
  );
}

const LAYER_ICONS = { text: Type, image: ImagePlus, video: Film, shape: Shapes, logo: Sparkles, artwork: Sparkles };

export function LayerSheet({ api }: { api: StudioApi }) {
  const { t } = useAdminLanguage();
  const { slide, selected, selectedIds, readonly } = api;
  const free = selected.filter(item => !item.locked);
  if (!slide.elements.length) return <p className={styles.help}>{t("Auf dieser Seite liegt noch nichts.")}</p>;
  return (
    <>
      <p className={styles.help}>{t("Was oben steht, liegt vorne. Mit der Umschalttaste wählen Sie mehrere aus.")}</p>
      <ButtonRow label={t("Mehrere Ebenen")}>
        <MiniButton
          label={t("Gruppieren")}
          text
          disabled={readonly || selected.length < 2}
          onClick={() => api.patchSelected({ groupId: uid() })}
        >
          <Group size={17} strokeWidth={1.75} aria-hidden="true" />
        </MiniButton>
        <MiniButton
          label={t("Gruppierung lösen")}
          disabled={readonly || !selected.some(item => item.groupId)}
          onClick={() => api.patchSelected({ groupId: undefined })}
        >
          <Ungroup size={17} strokeWidth={1.75} aria-hidden="true" />
        </MiniButton>
        <MiniButton label={t("Gleichmäßig verteilen")} disabled={readonly || free.length < 3} onClick={api.distribute}>
          <AlignHorizontalDistributeCenter size={17} strokeWidth={1.75} aria-hidden="true" />
        </MiniButton>
      </ButtonRow>
      <ol className={styles.layers}>
        {[...slide.elements].reverse().map((element, index) => {
          const Icon = LAYER_ICONS[element.type];
          const name = layerName(element, t);
          return (
            <li
              key={element.id}
              data-on={selectedIds.includes(element.id) || undefined}
              data-off={element.hidden || undefined}
            >
              <button
                type="button"
                aria-pressed={selectedIds.includes(element.id)}
                onClick={event =>
                  api.select(
                    event.shiftKey || event.ctrlKey || event.metaKey
                      ? selectedIds.includes(element.id)
                        ? selectedIds.filter(id => id !== element.id)
                        : [...selectedIds, element.id]
                      : [element.id],
                  )
                }
              >
                <Icon size={17} strokeWidth={1.75} aria-hidden="true" />
                <span>{name}</span>
                {element.groupId && <small>{t("Gruppe")}</small>}
              </button>
              <IconButton
                label={t("Nach vorne: {0}", { 0: name })}
                disabled={readonly || index === 0 || element.locked}
                onClick={() => api.stepLayer(element.id, 1)}
              >
                <ChevronUp size={16} />
              </IconButton>
              <IconButton
                label={t("Nach hinten: {0}", { 0: name })}
                disabled={readonly || index === slide.elements.length - 1 || element.locked}
                onClick={() => api.stepLayer(element.id, -1)}
              >
                <ChevronDown size={16} />
              </IconButton>
              <IconButton
                label={element.hidden ? t("Einblenden: {0}", { 0: name }) : t("Ausblenden: {0}", { 0: name })}
                disabled={readonly}
                onClick={() => api.patchElement(element.id, { hidden: !element.hidden })}
              >
                {element.hidden ? <EyeOff size={16} /> : <Eye size={16} />}
              </IconButton>
              <IconButton
                label={element.locked ? t("Entsperren: {0}", { 0: name }) : t("Sperren: {0}", { 0: name })}
                disabled={readonly}
                onClick={() => api.patchElement(element.id, { locked: !element.locked })}
              >
                {element.locked ? <Lock size={16} /> : <Unlock size={16} />}
              </IconButton>
            </li>
          );
        })}
      </ol>
    </>
  );
}
/** A text is called by its first words, anything else by its name. */
function layerName(element: SocialElement, t: (text: string) => string) {
  const words = element.type === "text" ? (element.text || "").replace(/\s+/g, " ").trim() : "";
  return words ? words.slice(0, 48) : t(element.name || "Ebene");
}

const LIMIT = 2200;
export function CaptionSheet({ api }: { api: StudioApi }) {
  const { t, language } = useAdminLanguage();
  const { project } = api;
  const [problem, setProblem] = useState(false);
  const number = (value: number) => value.toLocaleString(language === "en" ? "en-GB" : "de-DE");
  async function copy() {
    try {
      await navigator.clipboard.writeText(project.caption);
      setProblem(false);
      announce(t("Begleittext kopiert."));
    } catch {
      setProblem(true);
    }
  }
  return (
    <>
      <Field
        label={t("Text unter dem Beitrag")}
        hint={t("{count} von {limit} Zeichen", { count: number(project.caption.length), limit: number(LIMIT) })}
      >
        <Textarea
          rows={14}
          maxLength={LIMIT}
          value={project.caption}
          data-autofocus=""
          disabled={api.readonly}
          onChange={event =>
            api.update(draft => {
              draft.caption = event.target.value;
            }, "caption")
          }
        />
      </Field>
      <div className={styles.pair}>
        <Button disabled={!project.caption} onClick={() => void copy()}>
          <Copy size={16} strokeWidth={1.75} aria-hidden="true" />
          {t("Kopieren")}
        </Button>
        <Button
          disabled={!project.caption}
          onClick={() =>
            downloadBlob(
              new Blob([project.caption], { type: "text/plain;charset=utf-8" }),
              `${safeFilename(project.title)}-text.txt`,
            )
          }
        >
          <Download size={16} strokeWidth={1.75} aria-hidden="true" />
          {t("Als Textdatei")}
        </Button>
      </div>
      {problem && (
        <p className={styles.help} role="alert">
          {t("Kopieren ist gerade nicht möglich. Markieren Sie den Text im Feld und kopieren Sie ihn von Hand.")}
        </p>
      )}
      <Field label={t("Stichworte")} hint={t("Mit Kommas getrennt. Sie helfen nur bei der Suche in Ihren Designs.")}>
        <Input
          value={project.tags.join(", ")}
          disabled={api.readonly}
          onChange={event =>
            api.update(draft => {
              draft.tags = event.target.value
                .split(",")
                .slice(0, 20)
                .map(value => value.trim().slice(0, 60));
            }, "tags")
          }
        />
      </Field>
    </>
  );
}

const PATHS: Record<string, string> = {
  triangle: "M16 4 29 28H3Z",
  diamond: "M16 2 30 16 16 30 2 16Z",
  hexagon: "M9 3H23L31 16 23 29H9L1 16Z",
  star: "m16 2 4 9 10 1-8 7 2 11-8-5-9 5 2-11-7-7 10-1Z",
  arrow: "M2 11H19V4L30 16 19 28V21H2Z",
  lightning: "M18 1 5 18H15L12 31 28 12H18Z",
  speech: "M3 3H29V23H15L7 30V23H3Z",
  arch: "M4 30V16C4 0 28 0 28 16V30Z",
  cross: "M11 2H21V11H30V21H21V30H11V21H2V11H11Z",
  heart: "M16 29 3 16C-6 4 10-4 16 7 22-4 38 4 29 16Z",
  check: "m3 15 8 8L29 5 31 9 11 29 1 19Z",
  wave: "M1 12Q8 2 16 12T31 12V22Q24 32 16 22T1 22Z",
  bracket: "M20 2H10V30H20V26H14V6H20Z",
  burst: "m16 1 3 6 5-4 0 7 7-1-4 6 5 3-6 2 2 6-7-1 0 6-5-4-4 5-2-6-6 3 1-7-7 0 4-5-4-5 7-1-2-6 7 1 1-6Z",
};
function ShapeGlyph({ shape }: { shape: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      {PATHS[shape] ? (
        <path d={PATHS[shape]} />
      ) : shape === "ellipse" ? (
        <circle cx="16" cy="16" r="14" />
      ) : shape === "ring" ? (
        <circle cx="16" cy="16" r="11.5" fill="none" stroke="currentColor" strokeWidth="5" />
      ) : shape === "line" ? (
        <path d="M2 16H30" stroke="currentColor" strokeWidth="3" />
      ) : shape === "ticket" ? (
        <path d="M2 6H30V13a3 3 0 0 0 0 6V26H2V19a3 3 0 0 0 0-6Z" />
      ) : (
        <rect
          x="2"
          y={shape === "pill" ? 9 : 5}
          width="28"
          height={shape === "pill" ? 14 : 22}
          rx={shape === "pill" ? 7 : 1}
        />
      )}
    </svg>
  );
}
/** The size a preview of a project takes in a box. */
export const ratioOf = (project: Pick<SocialProject, "formatId">) => formatOf(project).width / formatOf(project).height;
