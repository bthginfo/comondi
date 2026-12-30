"use client";

import {
  Archive,
  ArchiveRestore,
  Copy,
  FileDown,
  FileText,
  MonitorPlay,
  Pencil,
  Printer,
  SquarePen,
  Trash2,
  WifiOff,
} from "lucide-react";
import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ComponentType,
  type ReactNode,
} from "react";
import { announce, MenuItem, MenuLabel, MenuLine } from "../admin-kit";
import { Button, Field, Input, Modal, Notice, api, errorMessage } from "../admin-ui";
import { AreaTools, Segments } from "../area/area";
import { useSiteContent } from "../area/site-context";
import { spokenTime } from "../area/words";
import { transition } from "../cms-motion";
import { needsTools } from "../studio/overview";
import { StartPage, StartSection, WorkCard, WorkGrid, type WorkBox } from "../studio/start";
import type { DeckSlide } from "@/lib/presentation-studio/deck-format.mjs";
import { startDeckOf } from "@/lib/presentations/start-decks";
import type { MediaAsset } from "@/lib/types";
import type { AiConnection, Person, PresentationSummary, PresentationView } from "@/lib/presentations/model";
import { AiGuide } from "./ai-guide";
import { CreateDialog, type CreateRequest } from "./create-dialog";
import { deckLanguage } from "./deck-language";
import { usePresentationText } from "./i18n";
import { lookOf, slideLook, type SlideLook } from "./slide-look";
import { SlideSketch } from "./slide-sketch";
import { DeckShelf, type DeckId, type StartLooks } from "./start-slides";
import styles from "./presentations.module.css";

import type PresentationEditor from "./presentation-editor";

// Once the editor is there it is drawn at once instead of after a pause.
type EditorProps = ComponentProps<typeof PresentationEditor>;
let ready: ComponentType<EditorProps> | null = null;
const loadEditor = () =>
  import("./presentation-editor").then(module => {
    ready = module.default;
    return module;
  });
const LazyEditor = lazy(loadEditor);

export type PresentationStudioProps = {
  media: MediaAsset[];
  initialId?: string;
  createRequest?: string;
  toast: (message: string, error?: boolean) => void;
  onDirtyChange?: (dirty: boolean) => void;
  websiteLanguage: "de" | "en";
  /** Opens the AI connections of the CMS ("KI verbinden", /admin/agents with an optional anchor); only for people who may manage them (the owner). */
  onOpenAgents?: (anchor?: string) => void;
};

type Filter = "all" | "mine" | "mentions" | "archive";
export type Directory = {
  presentations: PresentationSummary[];
  people: Person[];
  me: Person;
  siteRole: string;
  ai?: AiConnection;
  /** Language of the website as the server reads it (German unless the site has English texts and puts them first). */
  language?: "de" | "en";
  /** Palettes, the look of new presentations and the website's own start deck. */
  looks?: StartLooks;
};

/** Overview of presentations; the editor opens in the same place (address /admin/presentations/<id>). */
export default function PresentationStudio({
  media,
  initialId,
  createRequest,
  toast,
  onDirtyChange,
  websiteLanguage,
  onOpenAgents,
}: PresentationStudioProps) {
  const { t, language } = usePresentationText();
  const config = useSiteContent()?.content.config;
  const look = useMemo(() => slideLook(config), [config]);
  const [directory, setDirectory] = useState<Directory | null>(null);
  // The shelf shows new presentations, so it waits for the look they begin with (unless the overview cannot be loaded).
  const looks = directory?.looks;
  const fresh = useMemo(() => (looks ? lookOf(look, looks.look, looks.all) : look), [look, looks]);
  const slideLanguage = deckLanguage(config, directory?.language, websiteLanguage);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [openId, setOpenId] = useState<string | null>(initialId ?? null);
  const [openOptions, setOpenOptions] = useState<{ present?: boolean; importFile?: File; export?: string }>({});
  const [creating, setCreating] = useState<CreateRequest | null>(null);
  const [starting, setStarting] = useState<DeckId | null>(null);
  const [renaming, setRenaming] = useState<PresentationSummary | null>(null);
  const [deleting, setDeleting] = useState<PresentationSummary | null>(null);

  async function load() {
    try {
      setDirectory(await api<Directory>("/api/admin/presentations"));
      setError("");
    } catch (problem) {
      setError(errorMessage(problem, t));
    }
  }
  useEffect(() => {
    void load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // A connected AI creates presentations from its chat: coming back to this tab shows them (on the event, no polling).
  const loadedAt = useRef(0);
  useEffect(() => {
    if (openId) return;
    loadedAt.current = Date.now();
    const back = () => {
      if (document.visibilityState === "visible" && Date.now() - loadedAt.current > 15_000) {
        loadedAt.current = Date.now();
        void load();
      }
    };
    document.addEventListener("visibilitychange", back);
    window.addEventListener("focus", back);
    return () => {
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("focus", back);
    };
  }, [openId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (createRequest) setCreating({ source: "start" });
  }, [createRequest]);
  useEffect(() => {
    const present = new URLSearchParams(window.location.search).get("present") === "1";
    if (initialId && present) setOpenOptions({ present: true });
  }, [initialId]);
  useEffect(() => {
    const path = openId ? `/admin/presentations/${openId}` : "/admin/presentations";
    if (window.location.pathname !== path) window.history.replaceState(null, "", path);
  }, [openId]);
  const visible = useMemo(() => {
    if (!directory) return [];
    const needle = query.trim().toLocaleLowerCase();
    return directory.presentations.filter(entry => {
      if (filter === "archive" ? !entry.archivedAt : entry.archivedAt) return false;
      if (filter === "mine" && entry.createdBy.id !== directory.me.id && entry.updatedBy.id !== directory.me.id)
        return false;
      if (filter === "mentions" && !entry.mentions) return false;
      return (
        !needle ||
        entry.title.toLocaleLowerCase().includes(needle) ||
        entry.updatedBy.name.toLocaleLowerCase().includes(needle)
      );
    });
  }, [directory, filter, query]);
  const mentions =
    directory?.presentations.reduce((sum, entry) => sum + (entry.archivedAt ? 0 : entry.mentions), 0) ?? 0;
  const archived = directory?.presentations.filter(entry => entry.archivedAt).length ?? 0;

  async function patch(entry: PresentationSummary, body: Record<string, unknown>, message: string) {
    try {
      await api("/api/admin/presentations", { method: "PATCH", body: JSON.stringify({ id: entry.id, ...body }) });
      announce(t(message, { name: entry.title }));
      await load();
    } catch (problem) {
      toast(errorMessage(problem, t), true);
    }
  }
  async function duplicate(entry: PresentationSummary) {
    try {
      const { presentation } = await api<{ presentation: PresentationSummary }>("/api/admin/presentations/duplicate", {
        method: "POST",
        body: JSON.stringify({ id: entry.id, label: t("Kopie") }),
      });
      announce(t("„{name}“ wurde angelegt.", { name: presentation.title }));
      await load();
    } catch (problem) {
      toast(errorMessage(problem, t), true);
    }
  }

  type OpenOptions = typeof openOptions;
  const near = useCallback(() => void loadEditor().catch(() => undefined), []);
  function open(id: string, options: OpenOptions = {}) {
    const show = () =>
      transition("cms-open", () => {
        setCreating(null);
        setStarting(null);
        setOpenOptions(options);
        setOpenId(id);
      });
    void loadEditor().then(show, show);
  }
  /** A deck from the shelf: created and opened with one click, its title can be changed there. */
  async function start(id: DeckId) {
    if (starting) return;
    setStarting(id);
    const lang = slideLanguage;
    const title =
      (id === "own" && looks?.own?.title) ||
      startDeckOf(id === "own" ? "project" : id, lang, look.site, "", looks?.address).title;
    try {
      near();
      const { presentation } = await api<{ presentation: PresentationView }>("/api/admin/presentations", {
        method: "POST",
        body: JSON.stringify({ title, source: "start", lang, deck: id }),
      });
      open(presentation.id);
    } catch (problem) {
      setStarting(null);
      toast(errorMessage(problem, t), true);
    }
  }

  const Editor = ready ?? LazyEditor;
  if (openId)
    return (
      <div className={styles.root} data-presentation-editor="">
        <Suspense
          fallback={
            <p className={styles.loading} role="status" style={{ padding: 24 }}>
              {t("Studio wird geöffnet …")}
            </p>
          }
        >
          <Editor
            id={openId}
            media={media}
            toast={toast}
            options={openOptions}
            onDirtyChange={onDirtyChange}
            onOpenAgents={onOpenAgents}
            onClose={() => {
              transition("cms-close", () => {
                setOpenId(null);
                setOpenOptions({});
              });
              onDirtyChange?.(false);
              void load();
            }}
          />
        </Suspense>
      </div>
    );

  const presentations = directory?.presentations;
  const last = presentations?.find(entry => !entry.archivedAt);
  const filters: { value: Filter; label: string; count?: number }[] = [
    { value: "all", label: t("Alle") },
    { value: "mine", label: t("Von mir") },
    ...(mentions > 0 || filter === "mentions"
      ? [{ value: "mentions" as const, label: t("Erwähnungen"), count: mentions }]
      : []),
    ...(archived > 0 || filter === "archive"
      ? [{ value: "archive" as const, label: t("Archiv"), count: archived }]
      : []),
  ];
  return (
    <div className={styles.root}>
      <StartPage
        data-presentation-studio=""
        title={t("Präsentationen")}
        state={
          last ? (
            <p>
              {t("Zuletzt bearbeitet:")}{" "}
              <button type="button" onPointerEnter={near} onClick={() => open(last.id)}>
                {last.title}
              </button>
              {`, ${spokenTime(last.updatedAt, language)}.`}
            </p>
          ) : (
            directory && <p>{t("Fertige Folien im Look Ihrer Website. Sie ändern nur, was bei Ihnen anders ist.")}</p>
          )
        }
        actions={
          <>
            <Button onClick={() => setCreating({ source: "ai" })} data-help="presentation-ai">
              {t("Mit KI erstellen")}
            </Button>
            <Button variant="primary" onClick={() => setCreating({ source: "start" })} data-help="presentation-new">
              {t("Neue Präsentation")}
            </Button>
          </>
        }
      >
        <DeckShelf
          look={fresh}
          lang={slideLanguage}
          own={looks?.own}
          address={looks?.address}
          picture={looks?.cover ?? undefined}
          waiting={!directory && !error}
          starting={starting}
          onStart={id => void start(id)}
          onMore={() => setCreating({ source: "start" })}
        />
        <StartSection
          title={t("Weiterarbeiten")}
          end={
            presentations &&
            (needsTools(presentations.length, query, filter !== "all") || archived > 0 || mentions > 0) ? (
              <AreaTools
                search={{
                  value: query,
                  onChange: setQuery,
                  label: t("Präsentationen durchsuchen"),
                  placeholder: t("Titel oder Person"),
                  open: searching,
                  onOpen: setSearching,
                }}
              >
                <Segments label={t("Präsentationen filtern")} value={filter} options={filters} onChange={setFilter} />
              </AreaTools>
            ) : undefined
          }
        >
          {error && (
            <Notice tone="error">
              {error} <Button onClick={() => void load()}>{t("Erneut laden")}</Button>
            </Notice>
          )}
          {!directory && !error && <Waiting label={t("Präsentationen werden geladen …")} />}
          {presentations && !presentations.length && (
            <p className={styles.quiet}>
              {t("Hier liegen später Ihre Präsentationen. Ein Klick auf einen Stapel oben, und die erste entsteht.")}
            </p>
          )}
          {presentations && presentations.length > 0 && !visible.length && (
            <p className={styles.quiet}>
              {query.trim()
                ? t("Keine Präsentation mit diesem Titel oder dieser Person.")
                : t("Hier liegt noch nichts.")}
            </p>
          )}
          {visible.length > 0 && (
            <WorkGrid
              label={t("Präsentationen")}
              items={visible}
              itemKey={entry => entry.id}
              ratio={() => 16 / 9}
              square={226}
            >
              {(entry, size) => (
                <DeckCard
                  entry={entry}
                  size={size}
                  look={look}
                  onNear={near}
                  onOpen={() => open(entry.id)}
                  menu={
                    <>
                      <MenuItem icon={SquarePen} onSelect={() => open(entry.id)}>
                        {entry.role === "view" ? t("Ansehen") : t("Öffnen")}
                      </MenuItem>
                      <MenuItem icon={MonitorPlay} onSelect={() => open(entry.id, { present: true })}>
                        {t("Vorführen")}
                      </MenuItem>
                      {entry.role !== "view" && (
                        <MenuItem icon={Pencil} onSelect={() => setRenaming(entry)}>
                          {t("Umbenennen")}
                        </MenuItem>
                      )}
                      <MenuItem icon={Copy} onSelect={() => void duplicate(entry)}>
                        {t("Duplizieren")}
                      </MenuItem>
                      <MenuLine />
                      <MenuLabel>{t("Herunterladen")}</MenuLabel>
                      <MenuItem icon={Printer} onSelect={() => open(entry.id, { export: "pdf" })}>
                        {t("PDF")}
                      </MenuItem>
                      <MenuItem icon={FileDown} onSelect={() => open(entry.id, { export: "pptx" })}>
                        {t("PowerPoint")}
                      </MenuItem>
                      <MenuItem icon={WifiOff} onSelect={() => open(entry.id, { export: "html" })}>
                        {t("Datei für unterwegs, ohne Internet")}
                      </MenuItem>
                      <MenuItem icon={FileText} href={`/api/admin/presentations/export?id=${entry.id}&format=md`}>
                        {t("Text der Folien")}
                      </MenuItem>
                      {entry.role === "owner" && (
                        <>
                          <MenuLine />
                          <MenuItem
                            icon={entry.archivedAt ? ArchiveRestore : Archive}
                            onSelect={() =>
                              void patch(
                                entry,
                                { archived: !entry.archivedAt },
                                entry.archivedAt
                                  ? "„{name}“ ist wieder in der Übersicht."
                                  : "„{name}“ wurde archiviert.",
                              )
                            }
                          >
                            {entry.archivedAt ? t("Aus dem Archiv holen") : t("Archivieren")}
                          </MenuItem>
                          <MenuItem icon={Trash2} tone="danger" onSelect={() => setDeleting(entry)}>
                            {t("Löschen …")}
                          </MenuItem>
                        </>
                      )}
                    </>
                  }
                />
              )}
            </WorkGrid>
          )}
        </StartSection>
        {directory && (
          <AiGuide
            ai={directory.ai}
            empty={!directory.presentations.length}
            onOpenAgents={onOpenAgents}
            onImport={() => setCreating({ source: "script" })}
          />
        )}
      </StartPage>
      {creating && (
        <CreateDialog
          request={creating}
          websiteLanguage={slideLanguage}
          look={look}
          looks={looks}
          ai={directory?.ai}
          onOpenAgents={
            onOpenAgents
              ? () => {
                  setCreating(null);
                  onOpenAgents();
                }
              : undefined
          }
          onClose={() => setCreating(null)}
          onCreated={(id, options) => open(id, options)}
        />
      )}
      {renaming && (
        <RenameDialog
          entry={renaming}
          onClose={() => setRenaming(null)}
          onDone={() => {
            setRenaming(null);
            toast(t("Der Titel wurde geändert."));
            void load();
          }}
        />
      )}
      {deleting && (
        <DeleteDialog
          entry={deleting}
          onClose={() => setDeleting(null)}
          onDone={() => {
            const name = deleting.title;
            setDeleting(null);
            toast(t("„{name}“ wurde gelöscht.", { name }));
            void load();
          }}
        />
      )}
    </div>
  );
}

/** A presentation on the light table: its first slide, below it what one needs to know today. */
function DeckCard({
  entry,
  size,
  look,
  menu,
  onNear,
  onOpen,
}: {
  entry: PresentationSummary;
  size: WorkBox;
  look: SlideLook;
  menu: ReactNode;
  onNear: () => void;
  onOpen: () => void;
}) {
  const { t, language } = usePresentationText();
  const slides = entry.slides === 1 ? t("eine Folie") : t("{n} Folien", { n: entry.slides });
  const facts = [
    entry.mentions > 0 &&
      (entry.mentions === 1 ? t("eine Erwähnung für Sie") : t("{n} Erwähnungen für Sie", { n: entry.mentions })),
    entry.comments > 0 &&
      (entry.comments === 1 ? t("ein offener Kommentar") : t("{n} offene Kommentare", { n: entry.comments })),
    entry.links > 0 &&
      (entry.links === 1 ? t("über einen Link geteilt") : t("über {n} Links geteilt", { n: entry.links })),
    entry.restricted && t("nur für ausgewählte Personen"),
    entry.brand === "pinned" && t("Aussehen festgehalten"),
    entry.role === "view" && t("nur zum Ansehen"),
  ].filter(Boolean) as string[];
  const first: DeckSlide = { layout: "title", title: entry.title };
  // Until the picture is there its place keeps a calm tone; without a picture the title stands on the slide.
  const [drawn, setDrawn] = useState(false);
  const [lost, setLost] = useState<string>();
  return (
    <WorkCard
      name={entry.title}
      meta={t("{slides}, {when} von {name}", {
        slides,
        when: spokenTime(entry.updatedAt, language),
        name: entry.updatedBy.name,
      })}
      hint={facts.length ? facts.join(", ") : undefined}
      openLabel={t("{name} öffnen", { name: entry.title })}
      size={size}
      onNear={onNear}
      onOpen={onOpen}
      menuLabel={t("Aktionen für {name}", { name: entry.title })}
      menu={menu}
      data={{ "data-open-presentation": entry.title, "data-archived": entry.archivedAt ? "" : undefined }}
    >
      {entry.thumbnail && entry.thumbnail !== lost ? (
        <span className={styles.coverPlace} data-waiting={drawn ? undefined : ""}>
          <img
            className={styles.cover}
            src={entry.thumbnail}
            alt=""
            loading="lazy"
            decoding="async"
            onLoad={() => setDrawn(true)}
            onError={() => setLost(entry.thumbnail)}
          />
        </span>
      ) : (
        <SlideSketch slide={first} look={look} width={size.width} />
      )}
    </WorkCard>
  );
}

/** Empty slides in the places the presentations will take, only when it takes long enough to notice. */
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
          items={[1, 2, 3, 4]}
          itemKey={String}
          ratio={() => 16 / 9}
          square={226}
          aria-hidden="true"
        >
          {(_, size) => (
            <span className="cms-skeleton">
              <span style={{ ...size, display: "block" }} />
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

function RenameDialog({
  entry,
  onClose,
  onDone,
}: {
  entry: PresentationSummary;
  onClose: () => void;
  onDone: () => void;
}) {
  const { t } = usePresentationText();
  const [title, setTitle] = useState(entry.title);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const field = useDialogField(true);
  async function save() {
    setBusy(true);
    try {
      await api("/api/admin/presentations", { method: "PATCH", body: JSON.stringify({ id: entry.id, title }) });
      onDone();
    } catch (problem) {
      setError(errorMessage(problem, t));
      setBusy(false);
    }
  }
  return (
    <Modal
      title={t("Präsentation umbenennen")}
      onClose={onClose}
      busy={busy}
      dirty={title !== entry.title}
      footer={
        <>
          <Button onClick={onClose}>{t("Abbrechen")}</Button>
          <Button variant="primary" busy={busy} disabled={!title.trim()} onClick={() => void save()}>
            {t("Umbenennen")}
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
        <Field label={t("Titel")} hint={t("Der Titel steht auch im Kopfblock der Präsentation.")}>
          <Input id={field} value={title} maxLength={140} autoFocus onChange={event => setTitle(event.target.value)} />
        </Field>
      </form>
      {error && <Notice tone="error">{error}</Notice>}
    </Modal>
  );
}

function DeleteDialog({
  entry,
  onClose,
  onDone,
}: {
  entry: PresentationSummary;
  onClose: () => void;
  onDone: () => void;
}) {
  const { t } = usePresentationText();
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const field = useDialogField();
  async function remove() {
    setBusy(true);
    try {
      await api("/api/admin/presentations", { method: "DELETE", body: JSON.stringify({ id: entry.id, confirm }) });
      onDone();
    } catch (problem) {
      setError(errorMessage(problem, t));
      setBusy(false);
    }
  }
  return (
    <Modal
      title={t("Präsentation löschen?")}
      description={t(
        "„{name}“ wird mit allen Versionen, Kommentaren und Teilen-Links endgültig gelöscht. Heruntergeladene Dateien bleiben erhalten.",
        { name: entry.title },
      )}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <Button onClick={onClose}>{t("Abbrechen")}</Button>
          <Button
            variant="danger"
            busy={busy}
            disabled={confirm.trim() !== entry.title.trim()}
            onClick={() => void remove()}
          >
            {t("Endgültig löschen")}
          </Button>
        </>
      }
    >
      <Field label={t("Zur Bestätigung den Titel eingeben")}>
        <Input
          id={field}
          value={confirm}
          autoFocus
          onChange={event => setConfirm(event.target.value)}
          placeholder={entry.title}
        />
      </Field>
      {error && <Notice tone="error">{error}</Notice>}
    </Modal>
  );
}
