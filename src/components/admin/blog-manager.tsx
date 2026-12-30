"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { defaultBlog } from "@/lib/site-config";
import { normalizeSlug } from "@/lib/slug";
import { isUntouched } from "@/lib/post-writing";
import { equal } from "@/lib/publication-changes";
import type { BlogConfig, BlogPost, ImageValue, MediaAsset, Section, WebsiteContent } from "@/lib/types";
import { useAdminLanguage } from "@/components/admin/admin-language";
import { Button, Modal, Notice, errorMessage, newId } from "./admin-ui";
import { UndoHint, useUndo } from "./area/area";
import { BlogSetup } from "./area/blog-setup";
import { postTools } from "./area/post-outlines";
import { PostOverview } from "./area/post-overview";
import { differs } from "./area/post-state";
import { PostWriter } from "./area/post-writer";
import { useSiteContent } from "./area/site-context";
import { useStep } from "./area/use-step";

type BlogAction = "publish" | "unpublish" | "delete" | "settings";
export interface BlogManagerProps {
  content: WebsiteContent;
  onChange: (content: WebsiteContent) => void;
  media: MediaAsset[];
  onUpload: (file: File) => Promise<MediaAsset>;
  onSave: () => Promise<void>;
  onOpenTemplates?: () => void;
  onAction?: (action: BlogAction, id?: string) => Promise<void>;
  busy: boolean;
  dirty: boolean;
  /** Saved website address (Settings → Allgemein) for the search and share previews. */
  siteUrl?: string;
}
type Change = (content: WebsiteContent) => WebsiteContent;

/** The step of the history that shows the settings of the blog instead of a post. */
const SETUP = "einrichten";

/**
 * Posts of the website. This component holds the data and the order of things (keep, save, publish); what people see
 * is in src/components/admin/area: the overview, the paper to write on and the settings of the blog.
 */
export function BlogManager({
  content,
  onChange,
  media,
  onUpload,
  onSave,
  onAction,
  onOpenTemplates,
  busy,
  dirty,
  siteUrl,
}: BlogManagerProps) {
  const { t } = useAdminLanguage();
  const site = useSiteContent();
  const [screen, go] = useStep("post");
  const [pending, setPending] = useState<BlogAction | "save" | null>(null);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState<BlogPost | null>(null);
  const undo = useUndo();

  // While something is on its way to the server the frame must not see further changes: the answer would run over
  // them. They wait here, stay visible, and are applied to the state that comes back.
  const waiting = useRef<Change[]>([]);
  const [ahead, setAhead] = useState<WebsiteContent | null>(null);
  const shown = ahead ?? content;
  const latest = useRef(shown);
  latest.current = shown;
  const closed = pending !== null || busy;
  const isClosed = useRef(closed);
  isClosed.current = closed;
  function change(apply: Change) {
    const next = apply(latest.current);
    latest.current = next;
    if (isClosed.current) {
      waiting.current.push(apply);
      setAhead(next);
    } else onChange(next);
  }
  useLayoutEffect(() => {
    if (closed || !waiting.current.length) return;
    const next = waiting.current.reduce((state, apply) => apply(state), content);
    waiting.current = [];
    setAhead(null);
    onChange(next);
  }, [closed, content, ahead, onChange]);
  // Somebody goes to another area before the answer is there: what waits goes to the frame, which keeps everything
  // that is newer than what it has sent. After the paper is gone, because that hands over its last words first.
  const hand = useRef(onChange);
  hand.current = onChange;
  useEffect(
    () => () => {
      if (!waiting.current.length) return;
      waiting.current = [];
      hand.current(latest.current);
    },
    [],
  );

  const posts = shown.posts ?? [];
  const blog = shown.config.blog ?? defaultBlog;
  const selected = screen && screen !== SETUP ? posts.find(post => post.id === screen) : undefined;
  const publishedPosts = site?.published?.posts;
  const published = useMemo(
    () => new Map((publishedPosts ?? []).filter(post => post.status === "published").map(post => [post.id, post])),
    [publishedPosts],
  );
  /** The blog as visitors have it. What counts is the website, not a draft of the settings nobody has applied. */
  const live = site?.published ? (site.published.config.blog ?? defaultBlog) : blog;
  const base = (siteUrl || (typeof window === "undefined" ? "" : window.location.origin)).replace(/\/+$/, "");
  const addressOf = (post: BlogPost) => {
    const online = published.get(post.id);
    return `${base}/${(online ? live : blog).slug || "blog"}/${(online ?? post).slug}`;
  };

  /** An address nobody else has, made from the title. */
  const slugFor = (title: string, id: string, all: BlogPost[]) => {
    const slug = normalizeSlug(title).slice(0, 80).replace(/-+$/, "");
    const taken = new Set(all.filter(post => post.id !== id).map(post => post.slug));
    if (!slug || !taken.has(slug)) return slug;
    let count = 2;
    while (taken.has(`${slug}-${count}`)) count += 1;
    return `${slug}-${count}`;
  };
  function changePost(id: string, apply: (post: BlogPost) => BlogPost) {
    change(state => {
      const all = state.posts ?? [];
      return {
        ...state,
        posts: all.map(post => {
          if (post.id !== id) return post;
          const next = { ...apply(post), updatedAt: new Date().toISOString() };
          // The address follows the title until the post has been online or somebody has chosen another one.
          if (
            next.title !== post.title &&
            next.slug === post.slug &&
            post.status !== "published" &&
            (!post.slug || post.slug === slugFor(post.title, id, all))
          )
            next.slug = slugFor(next.title, id, all);
          return next;
        }),
      };
    });
  }

  /* ---------- Posts come and go ---------- */

  /** Begun here and never written on: such a sheet does not stay behind. */
  const begun = useRef<string | null>(null);
  function begin(sections?: Section[]) {
    const id = newId();
    const post: BlogPost = {
      id,
      slug: "",
      title: "",
      excerpt: "",
      author: content.config.name,
      date: new Intl.DateTimeFormat("sv-SE", {
        timeZone: "Europe/Berlin",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date()),
      updatedAt: new Date().toISOString(),
      status: "draft",
      sections: sections ?? [{ ...postTools.section("richtext"), name: "Textabsatz" }],
      seo: { title: "", description: "" },
    };
    begun.current = id;
    change(state => ({ ...state, posts: [...(state.posts ?? []), post] }));
    go(id);
  }
  useEffect(() => {
    const id = begun.current;
    if (!id || screen === id) return;
    begun.current = null;
    const post = latest.current.posts?.find(candidate => candidate.id === id);
    if (post && isUntouched(post))
      change(state => ({ ...state, posts: state.posts?.filter(candidate => candidate.id !== id) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only leaving the paper counts
  }, [screen]);
  // An address of a post that no longer exists leads to the overview.
  useEffect(() => {
    if (screen && screen !== SETUP && !selected && begun.current !== screen) go(null);
  }, [screen, selected, go]);
  // The writer starts at its top, the overview where it was left.
  const place = useRef(0);
  useLayoutEffect(() => {
    if (screen) window.scrollTo({ top: 0, behavior: "instant" });
    else window.scrollTo({ top: place.current, behavior: "instant" });
  }, [screen]);
  const open = (id: string) => {
    place.current = window.scrollY;
    go(id);
  };

  /* ---------- To the server ---------- */

  async function run(step: BlogAction | "save", work: () => Promise<void>) {
    if (isClosed.current) return false;
    setPending(step);
    isClosed.current = true;
    setError("");
    try {
      await work();
      return true;
    } catch (reason) {
      setError(errorMessage(reason, t));
      return false;
    } finally {
      setPending(null);
    }
  }
  const save = () => run("save", onSave);
  const act = async (action: BlogAction, id?: string) =>
    onAction ? run(action, () => onAction(action, id)) : Promise.resolve(false);
  async function remove(post: BlogPost) {
    // A sheet that never reached the server has nothing to delete there.
    if (!(await act("delete", post.id))) return false;
    setDeleting(null);
    if (screen === post.id) go(null);
    undo.show(t("„{p1}“ wurde gelöscht.", { p1: post.title || t("Ohne Titel") }));
    return true;
  }
  /**
   * Takes a post off the website. Publishing sends the draft, so there is a way back only while the draft says what
   * stood on the website; otherwise it would bring changes online that nobody has released.
   */
  async function takeDown(id: string, hint: Pick<typeof undo, "show">, text: string) {
    const online = published.get(id);
    const same = () => {
      const draft = latest.current.posts?.find(post => post.id === id);
      return Boolean(online && draft && !differs(draft, online));
    };
    const back = same();
    if (!(await act("unpublish", id))) return;
    hint.show(
      text,
      back
        ? () =>
            same()
              ? void act("publish", id)
              : hint.show(t("Der Beitrag hat neue Änderungen. „Veröffentlichen“ bringt ihn mit ihnen wieder online."))
        : undefined,
    );
  }
  async function showBlog() {
    change(state => ({
      ...state,
      config: { ...state.config, blog: { ...(state.config.blog ?? defaultBlog), enabled: true } },
    }));
    // The change is on its way into the frame; the server gets it with the next step.
    await new Promise(resolve => setTimeout(resolve));
    // Beside a post its state says it.
    if ((await act("settings")) && !selected) undo.show(t("Der Blog ist jetzt auf der Website zu sehen."));
  }

  const trouble = error && (
    <div className="cms-blog-trouble" role="alert">
      <Notice tone="error">{error}</Notice>
      <Button size="small" variant="quiet" onClick={() => setError("")}>
        {t("Verstanden")}
      </Button>
    </div>
  );

  if (selected) {
    const same = posts.find(post => post.id !== selected.id && post.slug === selected.slug && Boolean(post.slug));
    return (
      <>
        <PostWriter
          key={selected.id}
          post={selected}
          online={published.get(selected.id)}
          content={shown}
          media={media}
          onUpload={onUpload}
          onChange={next => changePost(next.id, () => next)}
          onPicture={(sectionId: string | null, image: ImageValue) =>
            changePost(selected.id, post =>
              sectionId === null
                ? { ...post, cover: image }
                : {
                    ...post,
                    sections: post.sections.map(section =>
                      section.id === sectionId
                        ? {
                            ...section,
                            content: { ...section.content, images: [...(section.content.images ?? []), image] },
                          }
                        : section,
                    ),
                  },
            )
          }
          siteUrl={siteUrl}
          address={addressOf(selected)}
          visible={live.enabled}
          dirty={dirty || ahead !== null}
          pending={pending}
          slugTaken={same && (same.title || t("Ohne Titel"))}
          onSave={save}
          onPublish={onAction && (() => act("publish", selected.id))}
          onUnpublish={
            onAction && (hint => takeDown(selected.id, hint, t("Der Beitrag steht nicht mehr auf der Website.")))
          }
          onDelete={onAction && (() => remove(selected))}
          onShowBlog={onAction && !live.enabled ? () => void showBlog() : undefined}
          onBack={() => go(null)}
        />
        {trouble}
      </>
    );
  }

  if (screen === SETUP) {
    const before = site?.published?.config.blog ?? defaultBlog;
    return (
      <>
        <BlogSetup
          content={shown}
          blog={blog}
          busy={pending === "settings"}
          changed={!equal(blog, before)}
          onChange={(next: BlogConfig) => change(state => ({ ...state, config: { ...state.config, blog: next } }))}
          onApply={() => act("settings")}
          onTemplates={onOpenTemplates}
          onBack={() => go(null)}
        />
        {trouble}
      </>
    );
  }

  return (
    <>
      <PostOverview
        posts={posts}
        published={published}
        config={shown.config}
        visible={live.enabled}
        addressOf={addressOf}
        onOpen={open}
        onNew={begin}
        onSettings={onAction && (() => open(SETUP))}
        onTemplates={onOpenTemplates}
        onShowBlog={onAction && (() => void showBlog())}
        onUnpublish={
          onAction &&
          (post =>
            void takeDown(
              post.id,
              undo,
              t("„{p1}“ steht nicht mehr auf der Website.", { p1: post.title || t("Ohne Titel") }),
            ))
        }
        onDelete={onAction && setDeleting}
      />
      {trouble}
      {deleting && (
        <Modal
          title={t("Beitrag löschen?")}
          busy={pending === "delete"}
          onClose={() => setDeleting(null)}
          footer={
            <>
              <Button data-dialog-close="">{t("Behalten")}</Button>
              <Button variant="danger" busy={pending === "delete"} onClick={() => void remove(deleting)}>
                {t("Endgültig löschen")}
              </Button>
            </>
          }
        >
          <p>
            {published.has(deleting.id)
              ? t("„{p1}“ verschwindet von der Website und aus dem CMS. Das lässt sich nicht zurücknehmen.", {
                  p1: deleting.title || t("Ohne Titel"),
                })
              : t("„{p1}“ wird gelöscht. Das lässt sich nicht zurücknehmen.", {
                  p1: deleting.title || t("Ohne Titel"),
                })}
          </p>
        </Modal>
      )}
      <UndoHint entry={undo.entry} onClose={undo.close} />
    </>
  );
}
