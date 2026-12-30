"use client";

import {
  Download,
  FileDown,
  FileText,
  History,
  ImageDown,
  LoaderCircle,
  MessageSquare,
  Pencil,
  Play,
  Printer,
  Share2,
  WandSparkles,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Menu, MenuItem, MenuLine } from "../admin-kit";
import { Button, Notice, api, errorMessage } from "../admin-ui";
import { useQuestion } from "../studio/question";
import { DockItem, DockRow, PHONE_ROOM, RoomAction, Workroom, groundButtonClass, useMedia } from "../studio/workroom";
import type { MediaAsset } from "@/lib/types";
import type { Person, PresentationView } from "@/lib/presentations/model";
import { useStudioBridge, type SaveAnswer, type StudioApi } from "@/components/presentations/studio-bridge";
import { CommentsPanel, ConflictDialog, MediaDialog, SharePanel, VersionsPanel, personHue, initials } from "./panels";
import { usePresentationText } from "./i18n";
import styles from "./presentations.module.css";

type Options = { present?: boolean; importFile?: File; export?: string };
type Panel = "comments" | "versions" | "share" | null;

const tab = () =>
  (crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`).toLowerCase();

/** ASCII file names like the studio's own exports (umlauts spelled out); Chromium saved a name with umlauts as "download", without extension. */
function fileStem(title: string) {
  const map: Record<string, string> = { ä: "ae", ö: "oe", ü: "ue", ß: "ss", Ä: "Ae", Ö: "Oe", Ü: "Ue" };
  return (
    title
      .replace(/[äöüßÄÖÜ]/g, char => map[char])
      .normalize("NFKD")
      .replace(/[^\w\- ]+/g, "")
      .trim()
      .replace(/[\s-]+/g, "-")
      .slice(0, 60) || "Folie"
  );
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

async function json<T>(
  url: string,
  init?: RequestInit & { keepalive?: boolean },
): Promise<{ status: number; body: T }> {
  const response = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
    credentials: "same-origin",
  });
  const body = (await response.json().catch(() => ({}))) as T & { error?: string; reason?: string };
  if (response.status === 401)
    throw new Error(
      "Ihre Sitzung ist abgelaufen. Bitte melden Sie sich in einem anderen Tab erneut an und speichern Sie dann.",
    );
  // A 409 is an answer only when it names its reason (merge conflict, old base, missing files); otherwise an error.
  if (!response.ok && !(response.status === 409 && body.reason))
    throw new Error(body.error || "Die Anfrage konnte nicht ausgeführt werden.");
  return { status: response.status, body };
}

export default function PresentationEditor({
  id,
  media,
  toast,
  options,
  onClose,
  onDirtyChange,
  onOpenAgents,
}: {
  id: string;
  media: MediaAsset[];
  toast: (message: string, error?: boolean) => void;
  options: Options;
  onClose: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  onOpenAgents?: (anchor?: string) => void;
}) {
  const { t } = usePresentationText();
  const [data, setData] = useState<{ presentation: PresentationView; people: Person[]; me: Person } | null>(null);
  const [error, setError] = useState("");
  const [studioKey, setStudioKey] = useState(0);
  useEffect(() => {
    api<{ presentation: PresentationView; people: Person[]; me: Person }>(
      `/api/admin/presentations/item?id=${encodeURIComponent(id)}&people=1`,
    )
      .then(setData)
      .catch(problem => setError(errorMessage(problem, t)));
  }, [id, studioKey, t]);
  // The room stands at once; the presentation follows into it.
  if (error || !data)
    return (
      <Workroom
        label={t("Präsentation")}
        back={{ label: t("Alle Präsentationen"), onClick: onClose }}
        name=""
        state="saved"
        stateText={error ? "" : t("Präsentation wird geladen …")}
      >
        {error && (
          <div className={styles.page}>
            <Notice tone="error">{error}</Notice>
            <div>
              <Button onClick={onClose}>{t("Alle Präsentationen")}</Button>
            </div>
          </div>
        )}
      </Workroom>
    );
  return (
    <Editor
      key={studioKey}
      {...data}
      media={media}
      toast={toast}
      options={options}
      onClose={onClose}
      onDirtyChange={onDirtyChange}
      onOpenAgents={onOpenAgents}
      onReload={() => setStudioKey(key => key + 1)}
    />
  );
}

function Editor({
  presentation,
  people,
  me,
  media,
  toast,
  options,
  onClose,
  onDirtyChange,
  onOpenAgents,
  onReload,
}: {
  presentation: PresentationView;
  people: Person[];
  me: Person;
  media: MediaAsset[];
  toast: (message: string, error?: boolean) => void;
  options: Options;
  onClose: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  onOpenAgents?: (anchor?: string) => void;
  onReload: () => void;
}) {
  const { t, when } = usePresentationText();
  const readonly = presentation.role === "view";
  const tabId = useRef(tab());
  const [picker, setPicker] = useState<((value: { data: string; alt: string } | null) => void) | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [busy, setBusy] = useState("");
  const [ask, question] = useQuestion();
  const phone = useMedia(PHONE_ROOM);
  const title = presentation.title;
  const [comments, setComments] = useState(presentation.comments);
  const done = useRef(false);
  const base = "/api/admin/presentations";
  const studioApi: StudioApi = useMemo(
    () => ({
      save: async body => (await json<SaveAnswer>(`${base}/item`, { method: "PUT", body: JSON.stringify(body) })).body,
      uploadAsset: async (name, data) => {
        await json(`${base}/asset`, { method: "POST", body: JSON.stringify({ id: presentation.id, name, data }) });
      },
      assets: async names =>
        (
          await json<{ assets: Record<string, string>; later?: string[] }>(
            `${base}/assets?id=${presentation.id}&names=${encodeURIComponent(names.join(","))}`,
          )
        ).body,
      item: async () =>
        (await json<{ presentation: PresentationView }>(`${base}/item?id=${presentation.id}`)).body.presentation,
      presence: async (body, keepalive) =>
        (
          await json<{ presence: []; revision: number; updatedBy: string }>(`${base}/presence`, {
            method: "POST",
            keepalive,
            body: JSON.stringify({ id: presentation.id, tab: tabId.current, ...body }),
          })
        ).body,
      pickImage: () => new Promise(resolve => setPicker(() => resolve)),
      thumbnail: async (data, revision) => {
        await json(base, {
          method: "PATCH",
          body: JSON.stringify({ id: presentation.id, thumbnail: { data, revision } }),
        });
      },
    }),
    [presentation.id],
  );
  // The studio's dialog "Mit KI" asks the page to open the AI connections or to export the offline file.
  const requests = useRef<{ agents?: (anchor?: string) => void; download?: () => void }>({});
  const bridge = useStudioBridge({
    presentation,
    api: studioApi,
    readonly,
    requests: {
      navigate: (_to, anchor) => requests.current.agents?.(anchor),
      download: () => requests.current.download?.(),
    },
  });
  useEffect(() => {
    onDirtyChange?.(bridge.dirty || bridge.state === "saving" || bridge.state === "pending");
  }, [bridge.dirty, bridge.state, onDirtyChange]);

  const runExport = useCallback(
    async (format: string) => {
      if (format === "md" || format === "txt") {
        await bridge.flush();
        window.location.assign(`${base}/export?id=${presentation.id}&format=${format}`);
        return;
      }
      setBusy(format);
      try {
        if (format === "pdf") {
          await bridge.print();
          return;
        }
        if (format === "png") {
          const blob = await bridge.capture(bridge.slide.index, 1920);
          download(blob, `${fileStem(presentation.title)}-${bridge.slide.index + 1}.png`);
          return;
        }
        const file = await bridge.exportFile(format as "pptx" | "html");
        download(file.blob, file.name);
        toast(
          t("{name} wurde heruntergeladen ({size}).", {
            name: file.name,
            size: `${(file.blob.size / 1048576).toFixed(1)} MB`,
          }),
        );
      } catch (problem) {
        toast(
          t("Der Export ist fehlgeschlagen: {error}", {
            error: problem instanceof Error ? problem.message : String(problem),
          }),
          true,
        );
      } finally {
        setBusy("");
      }
    },
    [bridge, presentation.id, presentation.title, t, toast],
  );

  // Requests from the overview: import a PowerPoint file or download once the studio and its images are there.
  useEffect(() => {
    if (!bridge.ready || done.current) return;
    if (options.importFile) {
      done.current = true;
      void bridge.importPptx(options.importFile);
    } else if (options.export && bridge.assetsLoaded) {
      done.current = true;
      void runExport(options.export);
    }
  }, [bridge, bridge.ready, bridge.assetsLoaded, options.export, options.importFile, runExport]);

  /** Saves pending changes first; `then` closes the editor or opens another area of the CMS. */
  async function leave(then: () => void = onClose) {
    // Always ask the studio: a text that is still being typed is only known there until it is committed.
    if (bridge.ready && !readonly) {
      setBusy("leave");
      const saved = await bridge.flush();
      setBusy("");
      if (
        !saved &&
        !(await ask({
          title: t("Ohne Speichern schließen?"),
          description: t("Die letzten Änderungen konnten nicht gespeichert werden und gehen dabei verloren."),
          action: t("Trotzdem schließen"),
          stay: t("Weiter bearbeiten"),
          danger: true,
        }))
      )
        return;
    }
    then();
  }
  requests.current = {
    agents: onOpenAgents ? anchor => void leave(() => onOpenAgents(anchor)) : undefined,
    download: () => void runExport("html"),
  };
  async function present() {
    try {
      await bridge.setEdit(false);
    } catch {
      /* not ready yet */
    }
    const element = bridge.frame.current;
    try {
      await element?.requestFullscreen?.();
    } catch {
      /* the browser refuses: present in the window */
    }
    element?.focus();
  }

  // Leaving the full screen returns to where one was: to editing, not to a presentation in a small window.
  const { ready, setEdit } = bridge;
  useEffect(() => {
    if (readonly || !ready) return;
    let full = Boolean(document.fullscreenElement);
    const change = () => {
      if (full && !document.fullscreenElement) void setEdit(true).catch(() => undefined);
      full = Boolean(document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, [readonly, ready, setEdit]);
  const others = bridge.presence.filter(person => person.person !== me.id);
  const status =
    bridge.state === "saving"
      ? t("Wird gespeichert …")
      : bridge.state === "pending"
        ? t("Ungespeicherte Änderungen")
        : bridge.state === "error"
          ? bridge.error
            ? t(bridge.error)
            : t("Speichern fehlgeschlagen")
          : bridge.state === "conflict"
            ? t("Gleichzeitig geändert, bitte entscheiden")
            : readonly
              ? t("Nur ansehen")
              : t("Gespeichert {when}", { when: when(bridge.savedAt) });
  const editParam = readonly || options.present ? "" : "&edit=1";
  const show = (next: Exclude<Panel, null>) => setPanel(panel === next ? null : next);
  // The same tools in the head on a computer and in the dock on a phone.
  const tools: (ToolProps & { id: string })[] = [
    ...(readonly
      ? []
      : [
          {
            id: "ai",
            icon: WandSparkles,
            label: t("KI"),
            title: t("Mit KI erstellen oder überarbeiten"),
            disabled: !bridge.ready,
            onClick: bridge.openAi,
          },
        ]),
    {
      id: "comments",
      icon: MessageSquare,
      label: t("Kommentare"),
      count: comments,
      expanded: panel === "comments",
      help: "presentation-comments",
      onClick: () => show("comments"),
    },
    {
      id: "versions",
      icon: History,
      label: t("Versionen"),
      expanded: panel === "versions",
      onClick: () => show("versions"),
    },
    ...(presentation.role === "owner"
      ? [
          {
            id: "share",
            icon: Share2,
            label: t("Teilen"),
            expanded: panel === "share",
            help: "presentation-share",
            onClick: () => show("share"),
          },
        ]
      : []),
  ];
  const downloading = Boolean(busy) && busy !== "leave";
  const downloads = (
    <Downloads
      phone={phone}
      busy={downloading}
      disabled={!bridge.ready || Boolean(busy)}
      onPick={format => void runExport(format)}
    />
  );
  return (
    <Workroom
      label={t("Präsentation: {name}", { name: title })}
      back={{ label: t("Alle Präsentationen"), onClick: () => void leave(), disabled: busy === "leave" }}
      name={title}
      state={bridge.state === "pending" ? "dirty" : bridge.state}
      stateText={status}
      end={
        <>
          {others.length > 0 && (
            <span className={styles.people} role="group" aria-label={t("Gerade dabei")}>
              {others.slice(0, 5).map(person => (
                <span
                  key={person.person + person.at}
                  className={styles.avatar}
                  style={{ ["--hue" as string]: personHue(person.person) }}
                  data-editing={person.editing ? "" : undefined}
                  role="img"
                  aria-label={person.name}
                  title={[person.name, person.slide && t("Folie {n}", { n: person.index + 1 }), when(person.at)]
                    .filter(Boolean)
                    .join(", ")}
                >
                  {initials(person.name)}
                </span>
              ))}
              {others.length > 5 && (
                <span className={styles.avatar} style={{ ["--hue" as string]: 220 }}>
                  +{others.length - 5}
                </span>
              )}
            </span>
          )}
          {!phone && tools.map(({ id, ...tool }) => <HeadTool key={id} {...tool} />)}
          {!phone && downloads}
          {!readonly && bridge.ready && !bridge.slide.edit && (
            <HeadTool icon={Pencil} label={t("Bearbeiten")} onClick={() => void bridge.setEdit(true)} />
          )}
          <RoomAction
            icon={Play}
            disabled={!bridge.ready}
            onClick={() => void present()}
            data-help="presentation-present"
          >
            {t("Vorführen")}
          </RoomAction>
        </>
      }
      dock={
        phone ? (
          <DockRow label={t("Werkzeuge")}>
            {tools.map(({ id, icon: Icon, label, count, help, expanded, disabled, onClick }) => (
              <DockItem
                key={id}
                icon={
                  <span className={styles.dockIcon}>
                    <Icon size={21} strokeWidth={1.75} />
                    {Boolean(count) && <i>{count}</i>}
                  </span>
                }
                label={label}
                expanded={expanded}
                disabled={disabled}
                data-help={help}
                onClick={onClick}
              />
            ))}
            {downloads}
          </DockRow>
        ) : undefined
      }
    >
      <div
        className={styles.frameWrap}
        data-beside={panel && !phone ? "" : undefined}
        data-help="presentation-studio-frame"
        data-ready={bridge.ready && bridge.assetsLoaded ? "" : undefined}
      >
        {bridge.key && (
          <iframe
            ref={bridge.frame}
            className={styles.frame}
            title={t("Präsentations-Studio: {name}", { name: title })}
            src={`/api/presentations/studio/${presentation.id}?k=${bridge.key}${editParam}`}
            sandbox="allow-scripts allow-popups allow-modals allow-downloads"
            allow="fullscreen; clipboard-write"
            allowFullScreen
            data-presentation-frame=""
          />
        )}
        {!bridge.ready && (
          <div className={styles.frameLoading} role="status">
            <LoaderCircle className="cms-spin" size={20} aria-hidden="true" />
            {t("Studio wird geöffnet …")}
          </div>
        )}
      </div>
      {panel === "comments" && (
        <CommentsPanel
          presentation={presentation}
          people={people}
          me={me}
          slide={bridge.slide}
          onGoTo={slideId => void bridge.goTo(slideId)}
          onCount={setComments}
          onClose={() => setPanel(null)}
        />
      )}
      {panel === "versions" && (
        <VersionsPanel
          presentation={presentation}
          readonly={readonly}
          revision={bridge.revision}
          flush={bridge.flush}
          onRestored={() => {
            toast(t("Die Version wurde wiederhergestellt. Der vorige Stand liegt ebenfalls in den Versionen."));
            onReload();
          }}
          onClose={() => setPanel(null)}
        />
      )}
      {panel === "share" && (
        <SharePanel
          presentation={presentation}
          people={people}
          me={me}
          onBrandChanged={() => {
            toast(t("Das Aussehen wurde geändert."));
            onReload();
          }}
          onClose={() => setPanel(null)}
        />
      )}
      {bridge.conflict && (
        <ConflictDialog
          conflict={bridge.conflict}
          onResolve={async choices => {
            const answer = await bridge.resolve(choices);
            if (answer?.ok) toast(t("Die Änderungen wurden zusammengeführt."));
          }}
        />
      )}
      {picker && (
        <MediaDialog
          media={media}
          presentationId={presentation.id}
          onDone={value => {
            picker(value);
            setPicker(null);
          }}
        />
      )}
      {bridge.error && bridge.state === "error" && (
        <div className={styles.problem}>
          <Notice tone="error">{t(bridge.error)}</Notice>
        </div>
      )}
      {question}
    </Workroom>
  );
}

type ToolProps = {
  icon: LucideIcon;
  label: string;
  title?: string;
  count?: number;
  expanded?: boolean;
  disabled?: boolean;
  help?: string;
  onClick: () => void;
};

/** A tool in the head: its word where there is room, its icon on smaller screens. */
function HeadTool({ icon: Icon, label, title, count, expanded, disabled, help, onClick }: ToolProps) {
  return (
    <button
      type="button"
      className={`${groundButtonClass} ${styles.headTool}`}
      aria-label={count ? `${label}, ${count}` : label}
      aria-expanded={expanded}
      title={title ?? label}
      disabled={disabled}
      data-help={help}
      onClick={onClick}
    >
      <Icon size={19} strokeWidth={1.75} aria-hidden="true" />
      <span aria-hidden="true">{label}</span>
      {Boolean(count) && <i aria-hidden="true">{count}</i>}
    </button>
  );
}

/** Everything the presentation can be taken along as, from the head and from the dock of a phone. */
function Downloads({
  phone,
  busy,
  disabled,
  onPick,
}: {
  phone: boolean;
  busy: boolean;
  disabled: boolean;
  onPick: (format: string) => void;
}) {
  const { t } = usePresentationText();
  const icon = busy ? (
    <LoaderCircle className="cms-spin" size={phone ? 21 : 19} aria-hidden="true" />
  ) : (
    <Download size={phone ? 21 : 19} strokeWidth={1.75} aria-hidden="true" />
  );
  if (phone && disabled) return <DockItem icon={icon} label={t("Laden")} disabled data-help="presentation-download" />;
  if (disabled)
    return (
      <button
        type="button"
        className={`${groundButtonClass} ${styles.headTool}`}
        aria-label={t("Herunterladen")}
        aria-busy={busy || undefined}
        data-help="presentation-download"
        disabled
      >
        {icon}
        <span aria-hidden="true">{t("Herunterladen")}</span>
      </button>
    );
  return (
    <Menu
      label={t("Herunterladen")}
      help="presentation-download"
      className={phone ? styles.dockMenu : `${groundButtonClass} ${styles.headTool}`}
      align="end"
      side={phone ? "top" : "bottom"}
      trigger={
        <>
          {icon}
          <span>{phone ? t("Laden") : t("Herunterladen")}</span>
        </>
      }
    >
      <div className={styles.downloads} data-help="presentation-download-menu">
        <MenuItem icon={Printer} hint={t("zum Drucken und Verschicken")} onSelect={() => onPick("pdf")}>
          {t("PDF")}
        </MenuItem>
        <MenuItem icon={FileDown} hint={t("zum Weiterarbeiten in PowerPoint")} onSelect={() => onPick("pptx")}>
          {t("PowerPoint")}
        </MenuItem>
        <MenuItem icon={WifiOff} hint={t("zum Vorführen und Bearbeiten ohne Internet")} onSelect={() => onPick("html")}>
          {t("Datei für unterwegs")}
        </MenuItem>
        <MenuItem icon={ImageDown} hint={t("nur die Folie, die Sie gerade sehen")} onSelect={() => onPick("png")}>
          {t("Bild dieser Folie")}
        </MenuItem>
        <MenuLine />
        <MenuItem icon={FileText} onSelect={() => onPick("md")}>
          {t("Text der Folien (.md)")}
        </MenuItem>
        <MenuItem icon={FileText} onSelect={() => onPick("txt")}>
          {t("Text der Folien (.txt)")}
        </MenuItem>
      </div>
    </Menu>
  );
}
