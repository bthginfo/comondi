"use client";

// Design Studio area (module flag "flyer-studio"): the start with the formats on their shelf and the recent designs.
// Loaded on demand by flyer-studio-loader.tsx, so a CMS without the module never downloads this code; the editor, the
// exports and the video mode load only when a design is opened.

import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
  type ComponentType,
  type LazyExoticComponent,
  type ReactNode,
} from "react";
import { Copy, LayoutTemplate, Pencil, SquarePen, Trash2 } from "lucide-react";
import { MenuItem, MenuLine } from "../admin-kit";
import { Button, Field, Input, Modal, Notice, api, errorMessage } from "../admin-ui";
import { AreaTools, Segments } from "../area/area";
import { localeOf, shortTime, spokenTime, daysAgo } from "../area/words";
import { transition } from "../cms-motion";
import { FormatShelf, StartPage, StartSection, WorkCard, WorkGrid, type WorkBox } from "../studio/start";
import { needsTools, nearby } from "../studio/overview";
import { FlyerBrandContext, type FlyerBrand } from "./brand-context";
import { DeleteDialog } from "./delete-dialog";
import { designTransitionName } from "./design-name";
import { FlyerFonts, PanelView } from "./element-view";
import { useFlyerText } from "./i18n";
import { naturalSize } from "./image-picker";
import { NewDesign, useTemplates, type NewDesignView } from "./new-design";
import { PLAIN_FORMAT, START_FORMATS } from "./start-formats";
import { loadFlyerMedia } from "./video/upload";
import { officeFromConfig, siteSwatches, type FlyerLanguage } from "@/lib/flyers/brand";
import { siteFonts } from "@/lib/flyers/fonts";
import { formatInfo, panelsFor, type FormatGroup } from "@/lib/flyers/formats";
import { FLYER_MEDIA_PREFIX } from "@/lib/flyers/media";
import { summary, type FlyerProject, type FlyerSummary } from "@/lib/flyers/schema";
import type { MediaAsset, SiteConfig } from "@/lib/types";
import styles from "./flyers.module.css";

import type { EditorProps, FlyerUnsaved } from "./flyer-editor";

// Once the editor is there it is drawn at once, so the picture of a design can grow into its page.
let ready: ComponentType<EditorProps> | null = null;
const loadEditor = () =>
  import("./flyer-editor").then(module => {
    ready = module.default;
    return module;
  });
const LazyEditor: LazyExoticComponent<ComponentType<EditorProps>> = lazy(loadEditor);
const OPEN_KEY = "ws-flyer-open";

export interface FlyerStudioProps {
  /** The saved draft's site settings: brand, contact details and languages. */
  config: SiteConfig;
  /** Published address from the settings, for QR codes and the web address in templates. */
  siteUrl: string;
  media: MediaAsset[];
  onMediaUploaded: (asset: MediaAsset) => void;
  toast: (text: string, error?: boolean) => void;
  /** Unsaved changes of the open design, so the workspace can ask before leaving. */
  onUnsavedChange?: (state: FlyerUnsaved) => void;
  /** Quick search "Neues Design gestalten" opens the template choice right away. */
  createRequest?: string;
}

type Filter = "alle" | FormatGroup;
const FILTER_LABELS: Record<Filter, string> = {
  alle: "Alle",
  social: "Social Media",
  screen: "Bildschirm",
  print: "Druck",
  custom: "Eigene Größe",
};
/** The page of a design as it lies in the overview. */
const coverOf = (flyer: FlyerSummary) => panelsFor(flyer.type, flyer.orientation, { size: flyer.size })[0];

export default function FlyerStudio({
  config,
  siteUrl,
  media,
  onMediaUploaded,
  toast,
  onUnsavedChange,
  createRequest,
}: FlyerStudioProps) {
  const { t, language: adminLanguage } = useFlyerText();
  const [flyers, setFlyers] = useState<FlyerSummary[] | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<{ id: string; project?: FlyerProject } | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [creating, setCreating] = useState<NewDesignView | null>(null);
  const [naming, setNaming] = useState<{ flyer: FlyerSummary; as: "name" | "template" } | null>(null);
  const [deleting, setDeleting] = useState<FlyerSummary | null>(null);
  const [filter, setFilter] = useState<Filter>("alle");
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  /** Private clips and music of the studio; listed in the editor next to the images of the media library. */
  const [avMedia, setAvMedia] = useState<MediaAsset[]>([]);
  useEffect(() => {
    if (createRequest) setCreating("alle");
  }, [createRequest]);

  // The logo's pixel size for templates and the "Logo" tool: from the media library, else read from the file once.
  const logoUrl = config.theme.logo?.url;
  const [logoSize, setLogoSize] = useState<{ width: number; height: number } | null>(null);
  useEffect(() => {
    let active = true;
    setLogoSize(null);
    if (!logoUrl) return;
    const asset = media.find(entry => entry.url === logoUrl);
    if (asset?.width && asset.height) {
      setLogoSize({ width: asset.width, height: asset.height });
      return;
    }
    void naturalSize(logoUrl)
      .then(size => {
        if (active) setLogoSize({ width: size.w, height: size.h });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [logoUrl, media]);
  // Template texts follow the language the website's details are written in: English only with an English copy.
  const websiteLanguage: FlyerLanguage = config.defaultWebsiteLanguage === "en" && config.locales?.en ? "en" : "de";
  const brand: FlyerBrand = useMemo(() => {
    const office = officeFromConfig(config, { language: websiteLanguage, siteUrl, logo: logoSize });
    return {
      office,
      palette: office.palette,
      swatches: siteSwatches(config),
      siteFonts: siteFonts(config.theme),
    };
  }, [config, websiteLanguage, siteUrl, logoSize]);

  const load = useCallback(async () => {
    try {
      setFlyers((await api<{ flyers: FlyerSummary[] }>("/api/admin/flyers")).flyers);
      setError("");
    } catch (problem) {
      setError(errorMessage(problem, t));
    }
  }, [t]);
  useEffect(() => {
    void load();
    try {
      const stored = sessionStorage.getItem(OPEN_KEY);
      if (stored) setOpen({ id: stored });
    } catch {
      /* storage blocked */
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const openId = open?.id;
  useEffect(() => {
    try {
      if (openId) sessionStorage.setItem(OPEN_KEY, openId);
      else sessionStorage.removeItem(OPEN_KEY);
    } catch {
      /* storage blocked */
    }
    if (openId) void loadFlyerMedia().then(setAvMedia);
  }, [openId]);

  // A design is fetched as soon as the pointer is on it, so the click finds it there.
  const [designs] = useState(() =>
    nearby(id =>
      api<{ flyer: FlyerProject }>(`/api/admin/flyers/item?id=${encodeURIComponent(id)}`).then(result => result.flyer),
    ),
  );
  const near = useCallback(
    (id: string) => {
      void loadEditor().catch(() => undefined);
      void designs.get(id).catch(() => undefined);
    },
    [designs],
  );
  async function openDesign(id: string) {
    if (opening) return;
    setOpening(id);
    try {
      const [project] = await Promise.all([designs.get(id), loadEditor()]);
      transition("cms-open", () => {
        setOpen({ id, project });
        setOpening(null);
      });
    } catch (problem) {
      setOpening(null);
      toast(errorMessage(problem, t), true);
    }
  }
  function closeDesign(latest?: FlyerProject) {
    if (latest) {
      const next = summary(latest);
      designs.forget(next.id);
      setFlyers(current => (current ? [next, ...current.filter(entry => entry.id !== next.id)] : current));
    }
    transition("cms-close", () => setOpen(null));
    void load();
  }

  async function duplicate(flyer: FlyerSummary) {
    try {
      const { flyer: copy } = await api<{ flyer: FlyerSummary }>("/api/admin/flyers/duplicate", {
        method: "POST",
        body: JSON.stringify({ id: flyer.id, copyLabel: t("Kopie") }),
      });
      setFlyers(current => (current ? [copy, ...current] : [copy]));
      toast(t("„{name}“ wurde angelegt.", { name: copy.name }));
    } catch (problem) {
      toast(errorMessage(problem, t), true);
    }
  }

  const counts = (group: Filter) =>
    (flyers ?? []).filter(flyer => group === "alle" || formatInfo[flyer.type].group === group).length;
  const filters = (["alle", "social", "print", "screen", "custom"] as Filter[]).filter(
    entry => entry === "alle" || entry === filter || counts(entry) > 0,
  );
  const visible = (flyers ?? []).filter(
    flyer =>
      (filter === "alle" || formatInfo[flyer.type].group === filter) &&
      (!query.trim() || flyer.name.toLowerCase().includes(query.trim().toLowerCase())),
  );
  const last = flyers?.[0];
  const Editor = ready ?? LazyEditor;

  return (
    <FlyerBrandContext.Provider value={brand}>
      <FlyerFonts />
      <div inert={Boolean(open)}>
        <StartPage
          data-flyer-studio=""
          title="Design Studio"
          state={
            last ? (
              <p>
                {t("Zuletzt bearbeitet:")}{" "}
                <button type="button" onPointerEnter={() => near(last.id)} onClick={() => void openDesign(last.id)}>
                  {last.name}
                </button>
                {`, ${spokenTime(last.updatedAt, adminLanguage)}.`}
              </p>
            ) : (
              flyers && <p>{t("Farben, Schriften, Logo und Kontaktdaten kommen aus Ihrer Website.")}</p>
            )
          }
          actions={
            <Button variant="primary" data-help="flyer-new" onClick={() => setCreating("alle")}>
              {t("Neues Design")}
            </Button>
          }
        >
          <Shelf
            config={config}
            siteUrl={siteUrl}
            logo={logoSize}
            media={media}
            language={websiteLanguage}
            onOpen={setCreating}
          />
          <StartSection
            title={t("Weiterarbeiten")}
            end={
              flyers && needsTools(flyers.length, query, filter !== "alle") ? (
                <AreaTools
                  search={{
                    value: query,
                    onChange: setQuery,
                    label: t("Designs suchen"),
                    placeholder: t("Name des Designs"),
                    open: searching,
                    onOpen: setSearching,
                  }}
                >
                  {(filters.length > 2 || filter !== "alle") && (
                    <Segments
                      label={t("Designs filtern")}
                      value={filter}
                      options={filters.map(entry => ({ value: entry, label: t(FILTER_LABELS[entry]) }))}
                      onChange={setFilter}
                    />
                  )}
                </AreaTools>
              ) : undefined
            }
          >
            {error && (
              <Notice tone="error">
                {error} <Button onClick={() => void load()}>{t("Erneut laden")}</Button>
              </Notice>
            )}
            {!flyers && !error && <Waiting label={t("Designs werden geladen …")} />}
            {flyers && !flyers.length && (
              <p className={styles.quiet}>
                {t("Hier liegen später Ihre Designs. Ein Klick auf ein Format oben, und das erste entsteht.")}
              </p>
            )}
            {flyers && flyers.length > 0 && !visible.length && (
              <p className={styles.quiet}>
                {query.trim() ? t("Kein Design mit diesem Namen.") : t("Hier liegt noch nichts.")}
              </p>
            )}
            {visible.length > 0 && (
              <WorkGrid
                label={t("Designs")}
                items={visible}
                itemKey={flyer => flyer.id}
                ratio={flyer => coverOf(flyer).width / coverOf(flyer).height}
              >
                {(flyer, size) => (
                  <DesignCard
                    flyer={flyer}
                    size={size}
                    opening={opening === flyer.id}
                    travels={open?.id !== flyer.id}
                    onNear={() => near(flyer.id)}
                    onOpen={() => void openDesign(flyer.id)}
                    menu={
                      <>
                        <MenuItem icon={SquarePen} onSelect={() => void openDesign(flyer.id)}>
                          {t("Öffnen")}
                        </MenuItem>
                        <MenuItem icon={Pencil} onSelect={() => setNaming({ flyer, as: "name" })}>
                          {t("Umbenennen")}
                        </MenuItem>
                        <MenuItem icon={Copy} onSelect={() => void duplicate(flyer)}>
                          {t("Duplizieren")}
                        </MenuItem>
                        <MenuItem icon={LayoutTemplate} onSelect={() => setNaming({ flyer, as: "template" })}>
                          {t("Als Vorlage speichern")}
                        </MenuItem>
                        <MenuLine />
                        <MenuItem icon={Trash2} tone="danger" onSelect={() => setDeleting(flyer)}>
                          {t("Löschen …")}
                        </MenuItem>
                      </>
                    }
                  />
                )}
              </WorkGrid>
            )}
          </StartSection>
        </StartPage>
      </div>
      {open && (
        <div className={styles.root} data-flyer-editor="">
          <Suspense fallback={null}>
            <Editor
              key={open.id}
              id={open.id}
              initial={open.project}
              media={avMedia.length ? [...avMedia, ...media] : media}
              onMediaUploaded={asset => {
                if (asset.url.startsWith(FLYER_MEDIA_PREFIX))
                  setAvMedia(current => [asset, ...current.filter(entry => entry.id !== asset.id)]);
                else onMediaUploaded(asset);
              }}
              toast={toast}
              onUnsavedChange={onUnsavedChange}
              onOpen={next => setOpen({ id: next })}
              onClose={closeDesign}
            />
          </Suspense>
        </div>
      )}
      {creating && (
        <NewDesign
          start={creating}
          config={config}
          siteUrl={siteUrl}
          logo={logoSize}
          media={media}
          websiteLanguage={websiteLanguage}
          onClose={() => setCreating(null)}
          onCreated={flyer => {
            void loadEditor()
              .catch(() => undefined)
              .then(() =>
                transition("cms-open", () => {
                  setCreating(null);
                  setOpen({ id: flyer.id, project: flyer });
                }),
              );
          }}
        />
      )}
      {naming && (
        <NameDialog
          {...naming}
          onClose={() => setNaming(null)}
          onRenamed={next => {
            designs.forget(next.id);
            setNaming(null);
            setFlyers(current => current?.map(entry => (entry.id === next.id ? next : entry)) ?? null);
          }}
          onTemplate={() => {
            setNaming(null);
            toast(t("Als Vorlage gespeichert. Sie finden sie unter „Neues Design“ ganz vorne."));
          }}
        />
      )}
      {deleting && (
        <DeleteDialog
          title={t("Design löschen?")}
          description={t(
            "„{name}“ wird endgültig gelöscht und lässt sich nicht zurückholen. Bereits heruntergeladene Dateien bleiben erhalten.",
            { name: deleting.name },
          )}
          onClose={() => setDeleting(null)}
          onDelete={async () => {
            await api("/api/admin/flyers", { method: "DELETE", body: JSON.stringify({ id: deleting.id }) });
            setFlyers(current => current?.filter(entry => entry.id !== deleting.id) ?? null);
            setDeleting(null);
            toast(t("„{name}“ wurde gelöscht.", { name: deleting.name }));
          }}
        />
      )}
    </FlyerBrandContext.Provider>
  );
}

/** The five formats people ask for by name, each as a stack of templates in the look of the website. */
function Shelf({
  config,
  siteUrl,
  logo,
  media,
  language,
  onOpen,
}: {
  config: SiteConfig;
  siteUrl: string;
  logo: { width: number; height: number } | null;
  media: MediaAsset[];
  language: FlyerLanguage;
  onOpen: (view: NewDesignView) => void;
}) {
  const { t } = useFlyerText();
  // The second and third sheet come from the library, which may arrive after the first picture.
  const [later, setLater] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLater(true), 600);
    return () => clearTimeout(timer);
  }, []);
  const { templates, build } = useTemplates({ config, siteUrl, logo, media, language, library: later });
  const stacks = useMemo(
    () =>
      START_FORMATS.filter(format => format.shelf).map((format, place) => ({
        format,
        docs: format.shelf!.templates.flatMap(id => {
          const template = templates.find(entry => entry.id === id);
          return template ? [build(template, place)] : [];
        }),
      })),
    [templates, build],
  );
  return (
    <FormatShelf
      label={t("Format wählen")}
      formats={stacks.map(({ format, docs }) => ({
        id: format.id,
        label: t(format.label),
        note: t(format.note),
        tall: format.shelf!.tall,
        ratio: format.shelf!.ratio,
        data: { "data-shelf": format.id },
        onOpen: () => onOpen(format.id),
        sheets: size =>
          docs.map((doc, index) => {
            const spec = panelsFor(doc.type, doc.orientation, { size: doc.size })[0];
            // Fills its sheet: templates of one format may differ by a few millimetres.
            const scale = Math.max(size.width / spec.width, size.height / spec.height);
            return (
              <PanelView key={index} panel={doc.panels[0]} width={spec.width} height={spec.height} scale={scale / 8} />
            );
          }),
      }))}
      more={{
        label: t("Andere Größe"),
        note: t("alle Formate"),
        data: { "data-shelf": "groesse" },
        onOpen: () => onOpen("groesse"),
      }}
    />
  );
}

function DesignCard({
  flyer,
  size,
  opening,
  travels,
  menu,
  onNear,
  onOpen,
}: {
  flyer: FlyerSummary;
  size: WorkBox;
  opening: boolean;
  travels: boolean;
  menu: ReactNode;
  onNear: () => void;
  onOpen: () => void;
}) {
  const { t, language } = useFlyerText();
  const spec = coverOf(flyer);
  const format = t(PLAIN_FORMAT[flyer.type]);
  const days = daysAgo(flyer.updatedAt);
  const when =
    days === 0
      ? t("heute, {time}", { time: shortTime(flyer.updatedAt, language) })
      : days === 1
        ? t("gestern, {time}", { time: shortTime(flyer.updatedAt, language) })
        : new Intl.DateTimeFormat(localeOf(language), { day: "numeric", month: "long" }).format(
            new Date(flyer.updatedAt),
          );
  return (
    <WorkCard
      name={flyer.name}
      meta={flyer.pages > 1 ? t("{format}, {count} Seiten", { format, count: flyer.pages }) : format}
      hint={when}
      openLabel={t("{name} öffnen", { name: flyer.name })}
      size={size}
      opening={opening}
      transitionName={travels ? designTransitionName(flyer.id) : undefined}
      onNear={onNear}
      onOpen={onOpen}
      menuLabel={t("Aktionen für {name}", { name: flyer.name })}
      menu={menu}
      data={{ "data-open-flyer": flyer.name }}
    >
      <PanelView panel={flyer.cover} width={spec.width} height={spec.height} scale={size.width / spec.width / 8} />
    </WorkCard>
  );
}

/** Empty sheets in the places the designs will take, only when it takes long enough to notice. */
function Waiting({ label }: { label: string }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setShown(true), 400);
    return () => clearTimeout(timer);
  }, []);
  return (
    <>
      <span className={styles.srOnly} role="status">
        {label}
      </span>
      {shown && (
        <WorkGrid
          label={label}
          items={[0.71, 1, 0.56, 1.78]}
          itemKey={ratio => String(ratio)}
          ratio={ratio => ratio}
          aria-hidden="true"
        >
          {(_, size) => (
            <span className={styles.waiting}>
              <span className="cms-skeleton">
                <span style={size} />
              </span>
            </span>
          )}
        </WorkGrid>
      )}
    </>
  );
}

/**
 * A dialog opens after React has applied `autoFocus`, and then hands the focus
 * to its close button. The field asks for the caret again once it is open.
 */
function useDialogField(select = false) {
  const id = useId();
  useEffect(() => {
    const field = document.getElementById(id) as HTMLInputElement | null;
    field?.focus({ preventScroll: true });
    if (select) field?.select();
  }, [id, select]);
  return id;
}

/** One name: the new one of a design, or the one a template gets. */
function NameDialog({
  flyer,
  as,
  onClose,
  onRenamed,
  onTemplate,
}: {
  flyer: FlyerSummary;
  as: "name" | "template";
  onClose: () => void;
  onRenamed: (flyer: FlyerSummary) => void;
  onTemplate: () => void;
}) {
  const { t } = useFlyerText();
  const [name, setName] = useState(flyer.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const field = useDialogField(true);
  async function save() {
    if (!name.trim()) return;
    setBusy(true);
    try {
      if (as === "name") {
        const { flyer: next } = await api<{ flyer: FlyerSummary }>("/api/admin/flyers", {
          method: "PATCH",
          body: JSON.stringify({ id: flyer.id, name }),
        });
        onRenamed(next);
        return;
      }
      const { flyer: project } = await api<{ flyer: FlyerProject }>(
        `/api/admin/flyers/item?id=${encodeURIComponent(flyer.id)}`,
      );
      await api("/api/admin/flyers/templates", {
        method: "POST",
        body: JSON.stringify({ name: name.trim(), doc: project.doc }),
      });
      onTemplate();
    } catch (problem) {
      setError(errorMessage(problem, t));
      setBusy(false);
    }
  }
  return (
    <Modal
      title={as === "name" ? t("Design umbenennen") : t("Als Vorlage speichern")}
      description={
        as === "template"
          ? t("Neue Designs beginnen dann mit genau diesem Stand. Das Design selbst bleibt.")
          : undefined
      }
      onClose={onClose}
      busy={busy}
      dirty={as === "name" && name !== flyer.name}
      footer={
        <>
          <Button onClick={onClose}>{t("Abbrechen")}</Button>
          <Button variant="primary" busy={busy} disabled={!name.trim()} onClick={() => void save()}>
            {as === "name" ? t("Umbenennen") : t("Vorlage speichern")}
          </Button>
        </>
      }
    >
      <form
        onSubmit={event => {
          event.preventDefault();
          void save();
        }}
      >
        <Field label={as === "name" ? t("Name") : t("Name der Vorlage")}>
          <Input
            id={field}
            value={name}
            maxLength={as === "name" ? 120 : 80}
            autoFocus
            onChange={event => setName(event.target.value)}
          />
        </Field>
      </form>
      {error && <Notice tone="error">{error}</Notice>}
    </Modal>
  );
}
