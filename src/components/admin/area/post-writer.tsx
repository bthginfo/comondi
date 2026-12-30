"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Copy,
  ExternalLink,
  Eye,
  Monitor,
  PenLine,
  SlidersHorizontal,
  Smartphone,
  Tablet,
  Trash2,
  Undo2,
} from "lucide-react";
import { blogPostPage } from "@/lib/blog";
import { defaultBlog } from "@/lib/site-config";
import { isUntouched, takeOut } from "@/lib/post-writing";
import type { BlogPost, ImageValue, MediaAsset, SectionType, WebsiteContent } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { Button, Modal } from "../admin-ui";
import { Menu, MenuItem, MenuLine, Segmented, StateLine, announce, useCommandKey, useConfirmed } from "../admin-kit";
import { transition } from "../cms-motion";
import { CurrentLinkPageProvider } from "../link-picker";
import { ImageEditor, type MediaActions } from "../media-manager";
import { SectionInspector } from "../section-inspector";
import { SectionLibraryDialog } from "../section-library-dialog";
import { SiteMiniature } from "../site-miniature";
import { SINGLE_PANE, UndoHint, areaStyles, useMedia, useUndo } from "./area";
import { PostDetails, type DetailField } from "./post-details";
import { siteFace } from "./post-face";
import { coverTransitionName, differs } from "./post-state";
import styles from "./post-writer.module.css";
import { SidePanel } from "./side-panel";
import { TITLE } from "./use-writing";
import { WritingDesk, type DeskHandle, type DeskTarget } from "./writing-desk";

export type PostStep = "save" | "publish" | "unpublish" | "delete";
type Device = "desktop" | "tablet" | "mobile";
type Panel =
  | { kind: "details"; field?: DetailField }
  | { kind: "cover" }
  | { kind: "picture"; section: string; index: number }
  | { kind: "block"; section: string };

/**
 * Writing without distraction. The post takes the whole window in the typeface and colours of the website; the tools
 * wait in two capsules at the upper corners, step back while somebody types and return with the pointer.
 */
export function PostWriter({
  post,
  online,
  content,
  media,
  onUpload,
  onChange,
  onPicture,
  siteUrl,
  address,
  visible,
  dirty,
  pending,
  slugTaken,
  onSave,
  onPublish,
  onUnpublish,
  onDelete,
  onShowBlog,
  onBack,
}: {
  post: BlogPost;
  /** The version on the website, if there is one. */
  online?: BlogPost;
  content: WebsiteContent;
  media: MediaAsset[];
  onUpload: MediaActions["onUpload"];
  onChange: (post: BlogPost) => void;
  onPicture: (section: string | null, image: ImageValue) => void;
  siteUrl?: string;
  /** Where the post stands or will stand on the website. */
  address: string;
  /** Whether visitors see the blog at all. While it is switched off, nothing here is "online". */
  visible: boolean;
  dirty: boolean;
  /** `settings`: the blog itself is on its way to the website. */
  pending: PostStep | "settings" | null;
  /** The title of the post that already has this address. */
  slugTaken?: string;
  onSave: () => Promise<boolean>;
  /** Only the owner publishes. */
  onPublish?: () => Promise<boolean>;
  /** Takes the post off the website and says so in `hint`, with a way back where there is one. */
  onUnpublish?: (hint: Pick<ReturnType<typeof useUndo>, "show">) => Promise<void>;
  onDelete?: () => Promise<boolean>;
  /** Present while the blog itself is hidden on the website. */
  onShowBlog?: () => void;
  onBack: () => void;
}) {
  const { language, t } = useAdminLanguage();
  const command = useCommandKey(language);
  const narrow = useMedia(SINGLE_PANE);
  const desk = useRef<DeskHandle>(null);
  const root = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"write" | "view">("write");
  const [device, setDevice] = useState<Device>("desktop");
  const [panel, setPanel] = useState<Panel | null>(null);
  const [library, setLibrary] = useState(false);
  const [typing, setTyping] = useState(false);
  const [checked, setChecked] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [saved, confirmSaved] = useConfirmed();
  const [live, confirmLive] = useConfirmed(2600);
  const undo = useUndo();
  const blog = content.config.blog ?? defaultBlog;
  const page = useMemo(() => blogPostPage(post, content), [post, content]);
  const face = useMemo(() => siteFace(content.config), [content.config]);
  const changed = !online || post.status !== "published" || dirty || differs(post, online);
  const locked = pending !== null && pending !== "save";
  /** A new sheet nobody has written on: there is nothing to save yet. */
  const untouched = !online && isUntouched(post);

  // The tools step back while somebody writes. They return as soon as the pointer moves or the writing pauses, and
  // then say what has become of the words: changed, saved or online.
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const pause = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(pause.current), []);
  useEffect(() => {
    if (!typing) return;
    const move = (event: PointerEvent) => {
      const from = pointer.current;
      pointer.current = { x: event.clientX, y: event.clientY };
      if (from && Math.hypot(from.x - event.clientX, from.y - event.clientY) > 3) setTyping(false);
    };
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, [typing]);
  // Whether the cover is still behind the tools: without it they get a soft edge of paper behind them.
  const [covered, setCovered] = useState(Boolean(post.cover));
  useEffect(() => {
    const opening = root.current?.querySelector("[data-opening]");
    if (!opening) return setCovered(false);
    const seen = new IntersectionObserver(
      ([entry]) => setCovered(Boolean(post.cover) && entry.boundingClientRect.top > 72),
      { rootMargin: "-72px 0px 0px 0px", threshold: [0, 1] },
    );
    seen.observe(opening);
    return () => seen.disconnect();
  }, [post.cover, mode]);

  async function save() {
    desk.current?.flush();
    if (await onSave()) confirmSaved(t("Gesichert"));
  }
  /** Leads to the place that still needs something instead of a list of errors. */
  function ready() {
    if (!post.title.trim()) {
      setChecked(true);
      setMode("write");
      setPanel(null);
      requestAnimationFrame(() => desk.current?.write(TITLE));
      return false;
    }
    if (!post.slug || slugTaken) {
      setPanel({ kind: "details", field: "slug" });
      return false;
    }
    if (!post.date) {
      setPanel({ kind: "details", field: "date" });
      return false;
    }
    return true;
  }
  async function publish() {
    desk.current?.flush();
    if (!onPublish || !ready()) return;
    if (!(await onPublish())) return;
    confirmLive();
    if (!visible)
      undo.show(
        t("Der Beitrag ist fertig. Zu sehen ist er, sobald der Blog auf der Website eingeschaltet ist."),
        onShowBlog,
        false,
        t("Blog einschalten"),
      );
  }
  async function unpublish() {
    desk.current?.flush();
    await onUnpublish?.(undo);
  }
  const actions = useRef({ save, publish });
  actions.current = { save, publish };
  useEffect(() => {
    // Before the frame: it would store the draft without the words that are still only on the paper.
    const keys = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.key.toLowerCase() !== "s") return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) void actions.current.save();
    };
    window.addEventListener("keydown", keys, true);
    return () => window.removeEventListener("keydown", keys, true);
  }, []);

  function open(target: DeskTarget) {
    desk.current?.flush();
    setPanel(target);
  }
  function show(next: "write" | "view") {
    desk.current?.flush();
    if (next === mode) return;
    setPanel(null);
    const from = window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    transition("cms-view", () => setMode(next));
    // The same part of the post stays in view.
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        window.scrollTo({ top: from * (document.documentElement.scrollHeight - window.innerHeight) }),
      ),
    );
  }
  const update = (change: Partial<BlogPost>) => onChange({ ...post, ...change });
  const newest = useRef(post);
  newest.current = post;
  /** Changes the post as it stands by then: a way back must not take along what was written since. */
  const amend = (run: (post: BlogPost) => BlogPost) =>
    desk.current ? desk.current.amend(run) : onChange(run(newest.current));
  const section =
    panel && (panel.kind === "block" || panel.kind === "picture")
      ? post.sections.find(candidate => candidate.id === panel.section)
      : undefined;
  const updateSection = (next: BlogPost["sections"][number]) =>
    update({ sections: post.sections.map(candidate => (candidate.id === next.id ? next : candidate)) });

  const state =
    pending === "save" ? (
      <StateLine>{t("Wird gesichert …")}</StateLine>
    ) : saved ? (
      <StateLine>{t("Gesichert")}</StateLine>
    ) : post.status !== "published" ? (
      <StateLine tone="idle">{t("Entwurf")}</StateLine>
    ) : changed ? (
      <StateLine tone="waiting">
        {visible ? t("Online, Änderungen noch nicht") : t("Änderungen noch nicht veröffentlicht")}
      </StateLine>
    ) : visible ? (
      <StateLine tone="online">{t("Online")}</StateLine>
    ) : (
      <StateLine tone="idle">{t("Fertig, der Blog ist aus")}</StateLine>
    );
  const publishing = pending === "publish" || pending === "settings";
  const main = !onPublish ? (
    <Button
      size="small"
      variant="primary"
      data-help="post-save"
      disabled={!dirty && !saved}
      busy={pending === "save"}
      onClick={() => void save()}
    >
      {t("Sichern")}
    </Button>
  ) : changed || live || publishing ? (
    <Button
      size="small"
      variant="live"
      data-help="post-publish"
      busy={publishing}
      done={live}
      doneLabel={visible ? t("Jetzt online") : t("Fertig")}
      onClick={() => void publish()}
    >
      {publishing
        ? visible || pending === "settings"
          ? t("Geht online …")
          : t("Wird veröffentlicht …")
        : online && post.status === "published" && !narrow
          ? t("Änderungen veröffentlichen")
          : t("Veröffentlichen")}
    </Button>
  ) : !visible ? (
    onShowBlog && (
      <Button size="small" variant="live" onClick={onShowBlog}>
        {t("Blog einschalten")}
      </Button>
    )
  ) : (
    <a className="cms-button cms-button--small" href={address} target="_blank" rel="noreferrer">
      {narrow ? <StateLine tone="online">{t("Online ansehen")}</StateLine> : t("Online ansehen")}
      <ExternalLink size={15} strokeWidth={1.8} aria-hidden="true" />
    </a>
  );

  return (
    <CurrentLinkPageProvider pageId={page.id}>
      <div
        ref={root}
        className={styles.writer}
        style={face}
        data-post-writer=""
        data-mode={mode}
        data-typing={typing || undefined}
        data-covered={(covered && mode === "write") || undefined}
        data-panel={(panel && !narrow) || undefined}
        onInput={event => {
          if (!(event.target instanceof Element) || !event.target.closest("[data-write]")) return;
          clearTimeout(pause.current);
          pause.current = setTimeout(() => setTyping(false), 1900);
          if (typing) return;
          pointer.current = null;
          setTyping(true);
        }}
      >
        <h1 className={areaStyles.hidden}>{post.title || t("Neuer Beitrag")}</h1>
        <div className={styles.bar}>
          <div className={styles.capsule} data-side="start">
            <button
              type="button"
              className={styles.back}
              data-help="post-back"
              aria-label={narrow ? t("Zurück zu den Beiträgen") : undefined}
              onClick={() => {
                desk.current?.flush();
                onBack();
              }}
            >
              <ArrowLeft size={18} strokeWidth={1.8} aria-hidden="true" />
              {!narrow && t("Beiträge")}
            </button>
            <span className={styles.state} role="status" data-brief={pending === "save" || saved || undefined}>
              {state}
            </span>
            {dirty && onPublish && !untouched && pending !== "save" && (
              <button
                type="button"
                className={styles.save}
                data-help="post-save"
                title={t("Sichern ({p1} S)", { p1: command })}
                onClick={() => void save()}
              >
                {t("Sichern")}
              </button>
            )}
          </div>
          <div className={styles.capsule} data-side="end" data-help="post-actions">
            {narrow ? (
              <button
                type="button"
                className="cms-icon-button"
                aria-pressed={mode === "view"}
                aria-label={mode === "view" ? t("Weiterschreiben") : t("Ansehen, wie es auf der Website steht")}
                onClick={() => show(mode === "view" ? "write" : "view")}
              >
                {mode === "view" ? (
                  <PenLine size={19} strokeWidth={1.7} aria-hidden="true" />
                ) : (
                  <Eye size={20} strokeWidth={1.7} aria-hidden="true" />
                )}
              </button>
            ) : (
              <Segmented
                label={t("Schreiben oder ansehen")}
                value={mode}
                options={[
                  { value: "write", label: t("Schreiben") },
                  { value: "view", label: t("Ansicht") },
                ]}
                onChange={show}
              />
            )}
            {!narrow && (
              <button
                type="button"
                className={styles.text}
                aria-pressed={panel?.kind === "details"}
                onClick={() => (panel?.kind === "details" ? setPanel(null) : open({ kind: "details" }))}
              >
                {t("Angaben")}
              </button>
            )}
            <Menu label={t("Weitere Aktionen")} align="end">
              {narrow && (
                <MenuItem icon={SlidersHorizontal} onSelect={() => open({ kind: "details" })}>
                  {t("Angaben")}
                </MenuItem>
              )}
              <MenuItem
                icon={Undo2}
                onSelect={() => desk.current?.undo()}
                disabled={mode !== "write"}
                end={!narrow && <kbd className="cms-kbd">{command} Z</kbd>}
              >
                {t("Rückgängig")}
              </MenuItem>
              {visible && online && post.status === "published" && (
                <MenuItem icon={ExternalLink} href={address} external>
                  {t("Auf der Website ansehen")}
                </MenuItem>
              )}
              <MenuItem
                icon={Copy}
                onSelect={() => {
                  void navigator.clipboard?.writeText(address);
                  announce(t("Adresse kopiert"));
                }}
              >
                {t("Adresse kopieren")}
              </MenuItem>
              {onDelete && <MenuLine />}
              {onUnpublish && post.status === "published" && (
                <MenuItem icon={Undo2} onSelect={() => void unpublish()}>
                  {t("Von der Website nehmen")}
                </MenuItem>
              )}
              {onDelete && (
                <MenuItem icon={Trash2} tone="danger" onSelect={() => setDeleting(true)}>
                  {t("Beitrag löschen …")}
                </MenuItem>
              )}
            </Menu>
            {main}
          </div>
        </div>

        {mode === "write" ? (
          <div inert={locked}>
            <WritingDesk
              ref={desk}
              post={post}
              content={content}
              media={media}
              onUpload={onUpload}
              onChange={onChange}
              onPicture={onPicture}
              onOpen={open}
              onLibrary={() => setLibrary(true)}
              onRemoved={(text, back) => undo.show(text, () => amend(back))}
              missingTitle={checked}
              selected={section?.id}
              coverName={coverTransitionName(post.id)}
            />
          </div>
        ) : (
          <div className={styles.stage}>
            <div className={styles.page} data-device={narrow ? "mobile" : device}>
              <SiteMiniature
                content={content}
                page={page}
                device={narrow ? "mobile" : device}
                aspect="auto"
                whole
                eager
                label={t("Der Beitrag, wie er auf der Website steht")}
              />
            </div>
            {!narrow && (
              <div className={styles.devices}>
                <Segmented
                  label={t("Gerät")}
                  value={device}
                  options={[
                    { value: "desktop", label: t("Computer"), icon: Monitor },
                    { value: "tablet", label: t("Tablet"), icon: Tablet },
                    { value: "mobile", label: t("Handy"), icon: Smartphone },
                  ]}
                  onChange={setDevice}
                />
              </div>
            )}
          </div>
        )}

        {panel?.kind === "details" && (
          <SidePanel title={t("Angaben")} help="post-details" onClose={() => setPanel(null)}>
            <PostDetails
              key={post.id + (panel.field ?? "")}
              selected={post}
              page={page}
              content={content}
              blog={blog}
              siteUrl={siteUrl}
              focus={panel.field}
              online={Boolean(online)}
              slugError={
                slugTaken
                  ? t("Diese Adresse hat schon der Beitrag „{p1}“.", { p1: slugTaken })
                  : panel.field === "slug" && !post.slug
                    ? t("Der Beitrag braucht eine Adresse.")
                    : undefined
              }
              onChange={onChange}
              media={media}
              onUpload={onUpload}
            />
          </SidePanel>
        )}
        {panel?.kind === "cover" && (
          <SidePanel title={t("Titelbild")} onClose={() => setPanel(null)}>
            <ImageEditor
              label={t("Titelbild")}
              value={post.cover}
              onChange={cover => update({ cover })}
              media={media}
              onUpload={onUpload}
            />
          </SidePanel>
        )}
        {panel?.kind === "picture" && section?.content.images?.[panel.index] && (
          <SidePanel title={t("Bild")} onClose={() => setPanel(null)}>
            <ImageEditor
              label={t("Bild")}
              value={section.content.images[panel.index]}
              onChange={image =>
                updateSection({
                  ...section,
                  content: {
                    ...section.content,
                    images: image
                      ? section.content.images!.map((candidate, index) => (index === panel.index ? image : candidate))
                      : section.content.images!.filter((_, index) => index !== panel.index),
                  },
                })
              }
              media={media}
              onUpload={onUpload}
            />
            <button
              type="button"
              className={styles.more}
              onClick={() => setPanel({ kind: "block", section: section.id })}
            >
              {t("Weitere Bilder und Darstellung")}
            </button>
          </SidePanel>
        )}
        {panel?.kind === "block" && section && (
          <SidePanel title={t(section.name)} onClose={() => setPanel(null)}>
            <SectionInspector
              key={section.id}
              products={content.config.modules?.commerce?.products}
              section={section}
              onChange={updateSection}
              onDuplicate={() => {
                const copy = structuredClone(section);
                copy.id = crypto.randomUUID();
                delete copy.anchor;
                copy.content.items = copy.content.items?.map(item => ({ ...item, id: crypto.randomUUID() }));
                const at = post.sections.findIndex(candidate => candidate.id === section.id);
                update({ sections: post.sections.toSpliced(at + 1, 0, copy) });
              }}
              onDelete={() => {
                const out = takeOut(post.sections, section.id);
                if (!out) return;
                amend(now => ({ ...now, sections: now.sections.filter(candidate => candidate.id !== section.id) }));
                setPanel(null);
                undo.show(t("Der Baustein wurde entfernt."), () =>
                  amend(now => ({ ...now, sections: out.back(now.sections) })),
                );
              }}
              media={media}
              onUpload={onUpload}
            />
          </SidePanel>
        )}
        {library && (
          <SectionLibraryDialog
            blog
            title={t("Was kommt als Nächstes?")}
            onClose={() => setLibrary(false)}
            onSelect={(_type: SectionType, added) => {
              setLibrary(false);
              desk.current?.insert(added);
              setPanel({ kind: "block", section: added.id });
            }}
          />
        )}
        {deleting && (
          <Modal
            title={t("Beitrag löschen?")}
            busy={pending === "delete"}
            onClose={() => setDeleting(false)}
            footer={
              <>
                <Button data-dialog-close="">{t("Behalten")}</Button>
                <Button variant="danger" busy={pending === "delete"} onClick={() => void onDelete?.()}>
                  {t("Endgültig löschen")}
                </Button>
              </>
            }
          >
            <p>
              {online
                ? t("„{p1}“ verschwindet von der Website und aus dem CMS. Das lässt sich nicht zurücknehmen.", {
                    p1: post.title || t("Ohne Titel"),
                  })
                : t("„{p1}“ wird gelöscht. Das lässt sich nicht zurücknehmen.", { p1: post.title || t("Ohne Titel") })}
            </p>
          </Modal>
        )}
        <UndoHint entry={undo.entry} onClose={undo.close} />
      </div>
    </CurrentLinkPageProvider>
  );
}
