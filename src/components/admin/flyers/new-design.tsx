"use client";

// "Neues Design": pick a format, then an empty page or a template. The templates wear the colours and typefaces of the
// website and carry its name, contact details and logo; one click makes a design of it and opens it.

import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Search, Trash2 } from "lucide-react";
import { PRESET_BY_ID } from "@/lib/flyers/format-catalog";
import { officeFromConfig, siteSwatches, type FlyerLanguage } from "@/lib/flyers/brand";
import type { FlyerFontId } from "@/lib/flyers/fonts";
import { formatInfo, panelsFor, sizeLabel, specsOf } from "@/lib/flyers/formats";
import { applyFontPair, applyPalette } from "@/lib/flyers/palettes";
import { blankDocument, type FlyerDocument, type FlyerProject } from "@/lib/flyers/schema";
import { fileTemplate, isFileTemplate, type TemplateFile } from "@/lib/flyers/template-files";
import {
  FLYER_TEMPLATES,
  buildTemplate,
  templateImages,
  type FlyerTemplate,
  type TemplateImage,
} from "@/lib/flyers/templates";
import type { MediaAsset, SiteConfig } from "@/lib/types";
import { MenuItem, Segmented, announce } from "../admin-kit";
import { Button, LoaderCircle, Modal, Notice, Select, api, errorMessage } from "../admin-ui";
import { WorkCard, WorkGrid, type WorkBox } from "../studio/start";
import { DeleteDialog } from "./delete-dialog";
import { FormatCatalog, type CatalogChoice } from "./format-catalog";
import { PanelView } from "./element-view";
import { useFlyerText } from "./i18n";
import { usableImages } from "./image-picker";
import { START_FORMATS, blankStart, startFormatOf, type BlankStart, type StartFormatId } from "./start-formats";
import { matchesSearch, templateFormat } from "./template-gallery";
import styles from "./new-design.module.css";

/** Built-in file templates (src/lib/flyers/template-library.json): an own chunk, fetched when they are first shown. */
const loadLibrary = () =>
  import("@/lib/flyers/template-library.json").then(module => module.default as unknown as TemplateFile[]);

export type NewDesignView = StartFormatId | "alle" | "groesse";

/** Everything that decides how the templates look: the details of the website, its pictures, colours and typefaces. */
export function useTemplates({
  config,
  siteUrl,
  logo,
  media,
  language,
  original = false,
  library: wantLibrary = true,
}: {
  config: SiteConfig;
  siteUrl: string;
  logo: { width: number; height: number } | null;
  media: MediaAsset[];
  language: FlyerLanguage;
  /** Shows the library in its own colours instead of those of the website. */
  original?: boolean;
  library?: boolean;
}) {
  const office = useMemo(
    () => officeFromConfig(config, { language, siteUrl, logo }),
    [config, language, siteUrl, logo],
  );
  const images: TemplateImage[] = useMemo(
    () => templateImages(usableImages(media), config.theme.logo?.url),
    [media, config.theme.logo?.url],
  );
  const [library, setLibrary] = useState<TemplateFile[]>([]);
  useEffect(() => {
    if (!wantLibrary) return;
    let active = true;
    void loadLibrary()
      .then(result => active && setLibrary(result))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [wantLibrary]);
  const colours = useMemo(() => siteSwatches(config).map(swatch => swatch.value), [config]);
  const heading = config.theme.headingFont as FlyerFontId | undefined;
  const body = (config.theme.bodyFont ?? heading) as FlyerFontId | undefined;
  const build = useCallback(
    (entry: FlyerTemplate, turn = 0) => {
      // Neighbours start with another photo of the library, so a row of templates does not show one picture throughout.
      const first = images.length ? turn % images.length : 0;
      let doc = buildTemplate(entry, { office, images: [...images.slice(first), ...images.slice(0, first)] });
      // Own templates stay as they were saved; the built-in ones follow the website by themselves.
      if (!original && isFileTemplate(entry) && !entry.mine) {
        doc = applyPalette(doc, colours);
        if (heading && body) doc = applyFontPair(doc, heading, body);
      }
      return doc;
    },
    [office, images, original, colours, heading, body],
  );
  const templates = useMemo(() => [...FLYER_TEMPLATES, ...library.map(fileTemplate)], [library]);
  return { templates, build, images };
}

export function NewDesign({
  start,
  config,
  siteUrl,
  logo,
  media,
  websiteLanguage,
  onClose,
  onCreated,
}: {
  start: NewDesignView;
  config: SiteConfig;
  siteUrl: string;
  logo: { width: number; height: number } | null;
  media: MediaAsset[];
  websiteLanguage: FlyerLanguage;
  onClose: () => void;
  onCreated: (flyer: FlyerProject) => void;
}) {
  const { t, locale } = useFlyerText();
  const [view, setView] = useState<NewDesignView>(start);
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const [original, setOriginal] = useState(false);
  const [language, setLanguage] = useState<FlyerLanguage>(websiteLanguage);
  const [choice, setChoice] = useState<CatalogChoice>({
    type: "ig-post",
    orientation: "portrait",
    preset: "instagram-post",
  });
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [own, setOwn] = useState<TemplateFile[]>([]);
  const [deleting, setDeleting] = useState<FlyerTemplate | null>(null);
  useEffect(() => {
    let active = true;
    void api<{ templates: TemplateFile[] }>("/api/admin/flyers/templates")
      .then(result => active && setOwn(result.templates))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  const { templates: builtIn, build, images } = useTemplates({ config, siteUrl, logo, media, language, original });
  // Own templates lie on top.
  const templates = useMemo(() => [...own.map(fileTemplate), ...builtIn], [own, builtIn]);
  const groups = useMemo(() => [...new Set(templates.map(template => template.group))].sort(), [templates]);
  const format = startFormatOf(view);
  const search = useDeferredValue(query);
  const shown = useMemo(
    () =>
      templates.filter(
        template =>
          (!format || format.types.includes(template.type)) &&
          (!group || template.group === group) &&
          matchesSearch(template, search),
      ),
    [templates, format, group, search],
  );
  const deferred = useDeferredValue(shown);
  const templateName = (entry: FlyerTemplate) => (language === "en" ? entry.nameEn : entry.name);

  async function create(id: string, name: string, doc: FlyerDocument, template?: FlyerTemplate) {
    if (busy) return;
    setBusy(id);
    setError("");
    try {
      const templateId = template?.id.replace(/^datei:/, "").slice(0, 60);
      const { flyer } = await api<{ flyer: FlyerProject }>("/api/admin/flyers", {
        method: "POST",
        body: JSON.stringify({
          name: name.slice(0, 120) || t("Neues Design"),
          doc,
          ...(templateId && /^[a-z0-9-]+$/.test(templateId) ? { templateId, language } : {}),
        }),
      });
      onCreated(flyer);
    } catch (problem) {
      setError(errorMessage(problem, t));
      setBusy("");
    }
  }
  const today = () => new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" }).format(new Date());
  const startEmpty = (start: BlankStart, label: string) =>
    create(start.id, t("{format} vom {date}", { format: label, date: today() }), blankStart(start));
  function startChoice() {
    const preset = choice.preset ? PRESET_BY_ID[choice.preset] : undefined;
    void create(
      "groesse",
      t("{format} vom {date}", { format: t(preset?.name ?? formatInfo[choice.type].label), date: today() }),
      {
        ...blankDocument(choice.type, choice.orientation, choice.size),
        ...(choice.preset ? { preset: choice.preset } : {}),
        // Video formats (Reel, TikTok, Short …) start as a video right away.
        ...(preset?.video ? { video: { fps: 30 as const } } : {}),
      },
    );
  }
  /** Runs from the question in DeleteDialog only: a template cannot be brought back. */
  async function removeTemplate(entry: FlyerTemplate) {
    await api("/api/admin/flyers/templates", {
      method: "DELETE",
      body: JSON.stringify({ id: entry.id.replace(/^datei:/, "") }),
    });
    setOwn(current => current.filter(item => `datei:${item.id}` !== entry.id));
    setDeleting(null);
    announce(t("„{name}“ wurde gelöscht.", { name: templateName(entry) }));
    // Its card is gone: the focus goes on at the chosen format instead of getting lost behind the dialog.
    requestAnimationFrame(() =>
      tabs.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus({ preventScroll: true }),
    );
  }

  const tabs = useRef<HTMLDivElement>(null);
  useEffect(() => {
    tabs.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: "nearest", inline: "center", behavior: "instant" });
  }, []);
  const views: { id: NewDesignView; label: string }[] = [
    { id: "alle", label: t("Alle") },
    ...START_FORMATS.map(entry => ({ id: entry.id, label: t(entry.label) })),
    { id: "groesse", label: t("Andere Größe") },
  ];

  return (
    <>
      <Modal
        title={t("Neues Design")}
        description={
          view === "groesse"
            ? t("Formate der großen Plattformen und für den Druck, oder Ihre eigenen Maße.")
            : images.length
              ? t("Ein Klick legt das Design an. Name, Kontaktdaten, Logo und Fotos kommen aus Ihrer Website.")
              : t("Ein Klick legt das Design an. Name, Kontaktdaten und Logo kommen aus Ihrer Website.")
        }
        onClose={onClose}
        wide
        busy={Boolean(busy)}
        help="flyer-new-dialog"
        footer={
          view === "groesse" ? (
            <>
              <span className={styles.chosen}>
                {t(PRESET_BY_ID[choice.preset ?? ""]?.name ?? "Eigene Größe")}
                <small>
                  {PRESET_BY_ID[choice.preset ?? ""]?.dims ??
                    t(sizeLabel(choice.type, choice.orientation, locale, choice.size))}
                </small>
              </span>
              <Button
                variant="primary"
                busy={busy === "groesse"}
                data-help="flyer-create"
                data-action="create-size"
                onClick={startChoice}
              >
                {t("Leer beginnen")}
              </Button>
            </>
          ) : undefined
        }
      >
        <div className={styles.dialog}>
          <div
            ref={tabs}
            className={styles.formats}
            role="tablist"
            aria-label={t("Format")}
            onKeyDown={event => {
              const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
              if (!step) return;
              event.preventDefault();
              const next = views[(views.findIndex(entry => entry.id === view) + step + views.length) % views.length];
              setView(next.id);
              const tab = tabs.current?.querySelector<HTMLElement>(`[data-view="${next.id}"]`);
              tab?.focus();
              tab?.scrollIntoView({ block: "nearest", inline: "nearest" });
            }}
          >
            {views.map(entry => {
              const ratio = startFormatOf(entry.id)?.blanks[0].ratio;
              return (
                <button
                  key={entry.id}
                  type="button"
                  role="tab"
                  aria-selected={view === entry.id}
                  tabIndex={view === entry.id ? 0 : -1}
                  data-view={entry.id}
                  data-autofocus={entry.id === start ? "" : undefined}
                  onClick={() => setView(entry.id)}
                >
                  {ratio && <Outline ratio={ratio} size={18} folds={entry.id === "faltblatt"} />}
                  {entry.label}
                </button>
              );
            })}
          </div>
          {error && <Notice tone="error">{error}</Notice>}
          {view === "groesse" ? (
            <FormatCatalog value={choice} onChange={setChoice} />
          ) : (
            <>
              <div className={styles.tools}>
                <label className="cms-search">
                  <Search size={17} aria-hidden="true" />
                  <input
                    type="search"
                    enterKeyHint="search"
                    value={query}
                    aria-label={t("Vorlagen durchsuchen")}
                    placeholder={t("Einladung, Angebot, Zitat …")}
                    onChange={event => setQuery(event.target.value)}
                  />
                </label>
                <Select value={group} aria-label={t("Thema")} onChange={event => setGroup(event.target.value)}>
                  <option value="">{t("Alle Themen")}</option>
                  {groups.map(entry => (
                    <option key={entry} value={entry}>
                      {t(entry)}
                    </option>
                  ))}
                </Select>
                <span className={styles.space} />
                <Segmented
                  label={t("Farben und Schriften der Vorlagen")}
                  value={original ? "original" : "website"}
                  options={[
                    { value: "website", label: t("Ihre Farben") },
                    { value: "original", label: t("Bunt") },
                  ]}
                  onChange={value => setOriginal(value === "original")}
                />
                <div className="cms-segmented" role="group" aria-label={t("Sprache der Vorlagentexte")}>
                  {(["de", "en"] as const).map(entry => (
                    <button
                      key={entry}
                      type="button"
                      lang={entry}
                      title={entry === "de" ? "Deutsch" : "English"}
                      aria-pressed={language === entry}
                      data-template-language={entry}
                      onClick={() => setLanguage(entry)}
                    >
                      {entry.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
              {format && !query && !group && (
                <div className={styles.blanks} role="group" aria-label={t("Leer beginnen")}>
                  <span>{t("Leer beginnen")}</span>
                  {format.blanks.map(entry => (
                    <button
                      key={entry.id}
                      type="button"
                      disabled={Boolean(busy)}
                      aria-busy={busy === entry.id || undefined}
                      data-quick={entry.id}
                      onClick={() => void startEmpty(entry, t(entry.label))}
                    >
                      {busy === entry.id ? (
                        <LoaderCircle size={18} className="cms-spin" aria-hidden="true" />
                      ) : (
                        <Outline ratio={entry.ratio} size={22} plus />
                      )}
                      {t(entry.label)}
                    </button>
                  ))}
                </div>
              )}
              {deferred.length ? (
                <WorkGrid
                  label={t("Vorlagen")}
                  items={deferred}
                  itemKey={template => template.id}
                  ratio={template => {
                    const page = panelsFor(template.type, template.orientation)[0];
                    return page.width / page.height;
                  }}
                  square={190}
                  className={styles.templates}
                >
                  {(template, size) => (
                    <TemplateCard
                      template={template}
                      name={templateName(template)}
                      description={language === "en" ? template.descriptionEn : template.description}
                      size={size}
                      build={build}
                      turn={FLYER_TEMPLATES.indexOf(template)}
                      busy={busy === template.id}
                      onUse={doc => void create(template.id, templateName(template), doc, template)}
                      onDelete={isFileTemplate(template) && template.mine ? () => setDeleting(template) : undefined}
                    />
                  )}
                </WorkGrid>
              ) : (
                <p className={styles.none}>
                  {t("Dazu gibt es noch keine Vorlage.")}{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setGroup("");
                      setView("alle");
                    }}
                  >
                    {t("Alle Vorlagen zeigen")}
                  </button>
                </p>
              )}
            </>
          )}
        </div>
      </Modal>
      {deleting && (
        <DeleteDialog
          title={t("Vorlage löschen?")}
          description={t(
            "„{name}“ wird endgültig gelöscht und lässt sich nicht zurückholen. Designs, die Sie damit begonnen haben, bleiben.",
            { name: templateName(deleting) },
          )}
          onDelete={() => removeTemplate(deleting)}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}

/** The bare shape of a format. */
function Outline({ ratio, size, plus, folds }: { ratio: number; size: number; plus?: boolean; folds?: boolean }) {
  const width = ratio >= 1 ? size : size * ratio;
  const height = ratio >= 1 ? size / ratio : size;
  return (
    <span
      className={styles.outline}
      style={{ width: folds ? width * 1.9 : width, height }}
      data-plus={plus || undefined}
      data-folds={folds || undefined}
      aria-hidden="true"
    />
  );
}

/** A template as it will look. Moving the pointer across it leafs through its pages. */
function TemplateCard({
  template,
  name,
  description,
  size,
  build,
  turn,
  busy,
  onUse,
  onDelete,
}: {
  template: FlyerTemplate;
  name: string;
  description: string;
  size: WorkBox;
  build: (template: FlyerTemplate, turn?: number) => FlyerDocument;
  turn: number;
  busy: boolean;
  onUse: (doc: FlyerDocument) => void;
  onDelete?: () => void;
}) {
  const { t } = useFlyerText();
  const doc = useMemo(() => build(template, Math.max(0, turn)), [build, template, turn]);
  const pages = useMemo(() => specsOf(doc), [doc]);
  const [page, setPage] = useState(0);
  const spec = pages[Math.min(page, pages.length - 1)];
  return (
    <WorkCard
      name={name}
      meta={
        pages.length > 1
          ? t("{format}, {count} Seiten", { format: templateFormat(template, t), count: pages.length })
          : templateFormat(template, t)
      }
      openLabel={t("Vorlage „{name}“ verwenden", { name })}
      title={description}
      size={size}
      opening={busy}
      pages={pages.length}
      page={page}
      onPage={setPage}
      onOpen={() => onUse(doc)}
      data={{ "data-template": template.id }}
      menuLabel={t("Aktionen für {name}", { name })}
      menu={
        onDelete && (
          <MenuItem icon={Trash2} tone="danger" onSelect={onDelete}>
            {t("Löschen …")}
          </MenuItem>
        )
      }
    >
      <PanelView
        panel={doc.panels.find(entry => entry.id === spec.id) ?? doc.panels[0]}
        width={spec.width}
        height={spec.height}
        scale={size.width / spec.width / 8}
      />
    </WorkCard>
  );
}
