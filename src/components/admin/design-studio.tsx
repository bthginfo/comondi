"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, Monitor, Redo2, Smartphone, Undo2 } from "lucide-react";
import { designChanges } from "@/lib/design-changes";
import type { CmsState, MediaAsset, SiteConfig, WebsiteContent } from "@/lib/types";
import { useAdminLanguage } from "./admin-language";
import { useMedia } from "./admin-kit";
import { prefersReducedMotion } from "./cms-motion";
import { TryContext, type Wish } from "./design/choices";
import { ColourTopic } from "./design/colour-topic";
import { hasOwnColours } from "./design/comondi";
import { ComondiColours } from "./design/comondi-colours";
import { coloursIn, coloursOf, designs, homeOf, isGlass, wishBrand, withTheme } from "./design/design-model";
import { LogoTopic } from "./design/logo-topic";
import { ShapeTopic } from "./design/shape-topic";
import { DesignStage, type StageDevice, type Topic } from "./design/stage";
import { DesignStrip } from "./design/strip";
import { TypeTopic } from "./design/type-topic";
import { MediaPicker, type MediaActions } from "./media-manager";
import { useCloseRequest, useSheetGesture } from "./sheet-gesture";
import { useHold } from "./use-hold";
import { PublishControl, type PublishStatus } from "./workspace-frame";
import frame from "./editor/editor.module.css";
import styles from "./design/design.module.css";
import topics from "./design/topics.module.css";

export type DesignStudioProps = {
  content: WebsiteContent;
  media: MediaAsset[];
  onUpload: MediaActions["onUpload"];
  onChange: (content: WebsiteContent) => void;
  dirty: boolean;
  busy: string | null;
  pending: boolean;
  onSave: () => Promise<void>;
  onPublish?: () => Promise<void>;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  /** Draft and published version, for "Bisher online zeigen". */
  cmsState?: CmsState;
  /** Where the website stands; without it the view works it out from `dirty`, `busy` and `pending`. */
  publishStatus?: PublishStatus;
  /** Back to where the person came from. */
  onBack?: () => void;
  onOpenMenu?: (trigger: HTMLButtonElement) => void;
  menuOpen?: boolean;
};

const names: Record<Topic, string> = {
  style: "Design",
  colors: "Farbe",
  fonts: "Schrift",
  form: "Form",
  logo: "Logo",
};
const phoneOnly: readonly StageDevice[] = ["mobile"];
const desktopOnly: readonly StageDevice[] = ["desktop"];
const both: readonly StageDevice[] = ["desktop", "mobile"];

/**
 * Colours, typefaces and shapes of the whole website. The page itself is the preview: it follows the pointer, the
 * colour wheel and the arrow keys at once, and only what somebody clicks or lets go of is kept.
 */
export function DesignStudio({
  content,
  media,
  onUpload,
  onChange,
  dirty,
  busy,
  pending,
  onSave,
  onPublish,
  undo,
  redo,
  canUndo,
  canRedo,
  cmsState,
  publishStatus,
  onBack,
  onOpenMenu,
  menuOpen,
}: DesignStudioProps) {
  const { t } = useAdminLanguage();
  const phone = useMedia("(max-width: 760px)");
  const wide = useMedia("(min-width: 1240px)");
  const low = useMedia("(max-height: 520px)");
  const { config, pages } = content;
  const creator = config.modules?.creator?.enabled === true;
  const home = homeOf(pages);
  const [pageId, setPageId] = useState(home?.id);
  const page = pages.find(entry => entry.id === pageId) ?? home;
  const [device, setDevice] = useState<StageDevice>("desktop");
  const [topic, setTopic] = useState<Topic>(() => (creator ? "colors" : phone ? "style" : "colors"));
  const [picker, setPicker] = useState<"logo" | "colour" | null>(null);

  /* ---------- What the page shows: the settings, something under the pointer, or what is online ---------- */
  const [tried, setTried] = useState<Wish | null>(null);
  const [kept, setKept] = useState<Wish | null>(null);
  const [backwards, setBackwards] = useState(false);
  const opened = useRef(config);
  const online = cmsState?.publishedAt ? cmsState.published.config : opened.current;
  // By what is seen: a database hands the published version back with its keys in another order.
  const changed = useMemo(() => designChanges(online, config).length > 0, [online, config]);
  const hold = useHold(backwards, setBackwards);
  const latest = useRef({ content, onChange });
  latest.current = { content, onChange };
  const tries = useMemo(
    () => ({
      show: (wish: Wish | null) => setTried(wish),
      keep(wish: Wish) {
        setTried(null);
        setKept(wish);
        setBackwards(false);
        latest.current.onChange({ ...latest.current.content, config: wish.config });
      },
    }),
    [],
  );
  const current = tried?.config ?? config;
  const past = backwards && changed;
  const seen = useMemo(
    () => ({
      ...content,
      config: past
        ? {
            ...config,
            designVariant: online.designVariant,
            theme: online.theme,
            comondiMotion: online.comondiMotion,
          }
        : current,
    }),
    [content, config, current, past, online],
  );
  const calm = useDeferredValue(seen);
  const note = tried ? tried.note : kept?.config === config ? kept.note : undefined;

  // Liquid Glass brings colours of its own; the way back from it leads to those the website had before.
  const plain = useRef<SiteConfig["theme"] | undefined>(undefined);
  if (!isGlass(config)) plain.current = config.theme;
  const looks = useMemo(() => designs(config, plain.current), [config]);

  /* ---------- Colours and a photo from the page ---------- */
  const [pictures, setPictures] = useState<{ colours: string[]; photo?: string }>({ colours: [] });
  const [chosenPicture, setChosenPicture] = useState<string[] | null>(null);
  const readFor = useRef<string | undefined>(undefined);
  const awaited = useRef(new WeakSet<HTMLImageElement>());
  const reader = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(reader.current), []);
  const readPictures = useCallback(
    (images: HTMLImageElement[]) => {
      if (readFor.current === pageId) return;
      // The first photos say enough about a page; the ones further down load when somebody scrolls there.
      const first = images.slice(0, 12);
      const read = () => {
        const ready = first.filter(image => image.complete && image.naturalWidth > 0);
        if (!ready.length) return;
        if (ready.length === first.length) readFor.current = pageId;
        const photo = ready.find(image => image.naturalWidth > 240 && !image.closest("header"))?.currentSrc;
        setPictures({ colours: coloursIn(ready), photo });
      };
      const soon = () => {
        window.clearTimeout(reader.current);
        // The page is complete before its photos are looked at.
        reader.current = window.setTimeout(read, 700);
      };
      for (const image of first) {
        if (image.complete || awaited.current.has(image)) continue;
        awaited.current.add(image);
        image.addEventListener("load", soon, { once: true });
      }
      soon();
    },
    [pageId],
  );

  /* ---------- The way to a choice ---------- */
  const scroller = useRef<HTMLDivElement>(null);
  const [folded, setFolded] = useState(false);
  const sheet = useSheetGesture(() => setFolded(true));
  const { setDetent } = sheet;
  useCloseRequest(phone && !folded && sheet.detent === "large", () => setDetent("medium"));
  const stripInside = phone || low;
  const order: readonly Topic[] = creator
    ? ["colors", "fonts", "form", "logo"]
    : stripInside
      ? ["style", "colors", "fonts", "form", "logo"]
      : ["colors", "fonts", "form", "logo"];
  const here: Topic = order.includes(topic) ? topic : order[0];
  const travelling = useRef(0);
  const goTo = useCallback(
    (next: Topic) => {
      setTopic(next);
      setFolded(false);
      const box = scroller.current;
      if (phone) return void box?.scrollTo({ top: 0 });
      const target = box?.querySelector<HTMLElement>(`[data-topic="${next}"]`);
      if (!box || !target) return;
      travelling.current = performance.now() + 700;
      box.scrollTo({ top: target.offsetTop, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    },
    [phone],
  );
  const follow = () => {
    const box = scroller.current;
    if (phone || !box || performance.now() < travelling.current) return;
    const parts = [...box.querySelectorAll<HTMLElement>("[data-topic]")];
    const last = box.scrollTop + box.clientHeight >= box.scrollHeight - 4;
    const now = last ? parts.at(-1) : parts.findLast(part => part.offsetTop <= box.scrollTop + 90);
    if (now) setTopic(now.dataset.topic as Topic);
  };

  if (!page || !home) return null;
  const status: PublishStatus =
    publishStatus ??
    (busy === "publish"
      ? { kind: "publishing" }
      : busy === "save"
        ? { kind: "saving", count: 1 }
        : dirty || pending
          ? { kind: "waiting", count: 1, unsaved: dirty ? 1 : 0 }
          : { kind: "online" });
  const devices = phone ? phoneOnly : wide ? both : device === "desktop" ? desktopOnly : phoneOnly;
  const strip = !creator && <DesignStrip content={content} homeId={home.id} choices={looks} phone={phone} />;
  const parts: Record<Topic, React.ReactNode> = {
    style: strip,
    colors: hasOwnColours(config) ? (
      <ComondiColours config={config} />
    ) : (
      <ColourTopic
        config={config}
        shown={seen.config}
        note={past ? undefined : note}
        content={content}
        homeId={home.id}
        phone={phone}
        found={chosenPicture ?? pictures.colours}
        fromPicture={chosenPicture !== null}
        onPicture={() => setPicker("colour")}
      />
    ),
    fonts: <TypeTopic config={config} page={page} />,
    form: <ShapeTopic config={config} page={page} creator={creator} photo={pictures.photo} />,
    logo: (
      <LogoTopic
        config={config}
        content={calm}
        homeId={home.id}
        creator={creator}
        onPick={() => setPicker("logo")}
        onType={next => onChange({ ...content, config: next })}
      />
    ),
  };
  return (
    <TryContext.Provider value={tries}>
      <div className={`${styles.design} ${frame.frame}`} data-phone={phone || undefined} data-tour="design">
        <h1 className="cms-visually-hidden">{t("Design")}</h1>
        <header className={frame.head}>
          <div className={frame.lead}>
            {(onBack ?? onOpenMenu) && (
              <button
                type="button"
                className={frame.icon}
                aria-label={onBack ? t("Zurück") : t("Menü öffnen")}
                title={onBack ? t("Zurück") : t("Menü öffnen")}
                {...(onBack
                  ? undefined
                  : {
                      "aria-haspopup": "dialog" as const,
                      "aria-controls": "cms-admin-navigation",
                      "aria-expanded": menuOpen,
                    })}
                onClick={event => (onBack ? onBack() : onOpenMenu?.(event.currentTarget))}
              >
                <ChevronLeft size={21} strokeWidth={1.9} aria-hidden="true" />
              </button>
            )}
            <span className={styles.name} aria-hidden="true">
              {t("Design")}
            </span>
          </div>
          <div className={styles.tools}>
            <label className={styles.which}>
              <span aria-hidden="true">{page.title}</span>
              <ChevronDown size={15} aria-hidden="true" />
              <select
                aria-label={t("Gezeigte Seite")}
                value={page.id}
                onChange={event => setPageId(event.target.value)}
              >
                {pages.map(entry => (
                  <option key={entry.id} value={entry.id}>
                    {entry.title}
                  </option>
                ))}
              </select>
            </label>
            {!phone && !wide && (
              <>
                <i aria-hidden="true" />
                {(["desktop", "mobile"] as const).map(option => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={device === option}
                    aria-label={option === "desktop" ? t("Computer") : t("Handy")}
                    title={option === "desktop" ? t("Computer") : t("Handy")}
                    onClick={() => setDevice(option)}
                  >
                    {option === "desktop" ? <Monitor size={17} /> : <Smartphone size={17} />}
                  </button>
                ))}
              </>
            )}
            {changed && !phone && (
              <>
                <i aria-hidden="true" />
                <button type="button" className={styles.hold} {...hold}>
                  {cmsState?.publishedAt ? t("Bisher online zeigen") : t("Vorher zeigen")}
                </button>
              </>
            )}
          </div>
          <div className={frame.actions}>
            <div className={frame.steps}>
              <button
                type="button"
                aria-label={t("Rückgängig")}
                title={t("Rückgängig (⌘/Strg + Z)")}
                disabled={!canUndo}
                onClick={undo}
              >
                <Undo2 size={18} strokeWidth={1.7} aria-hidden="true" />
              </button>
              {!phone && (
                <button
                  type="button"
                  aria-label={t("Wiederholen")}
                  title={t("Wiederholen (⌘/Strg + Umschalt + Z)")}
                  disabled={!canRedo}
                  onClick={redo}
                >
                  <Redo2 size={18} strokeWidth={1.7} aria-hidden="true" />
                </button>
              )}
            </div>
            <PublishControl
              status={status}
              onSave={() => void onSave()}
              onPublish={onPublish ? () => void onPublish() : undefined}
            />
          </div>
        </header>
        <div className={styles.work}>
          <DesignStage content={seen} pageId={page.id} devices={devices} onPick={goTo} onPictures={readPictures}>
            {!stripInside && strip}
          </DesignStage>
          <div
            className={styles.panel}
            role="group"
            aria-label={t("Farben, Schriften und Formen")}
            data-sheet={phone ? "" : undefined}
            data-detent={phone ? sheet.detent : undefined}
            data-folded={(phone && folded) || undefined}
          >
            {phone && changed && (
              <button type="button" className={styles.before} {...hold}>
                {t("Vorher")}
              </button>
            )}
            {phone && (
              <div className={styles.grab} {...sheet.handlers}>
                <button
                  type="button"
                  className="cms-sheet-grabber"
                  aria-label={!folded && sheet.detent === "large" ? t("Bereich verkleinern") : t("Bereich vergrößern")}
                  onClick={() => {
                    if (folded) setFolded(false);
                    else setDetent(sheet.detent === "large" ? "medium" : "large");
                  }}
                >
                  <span aria-hidden="true" />
                </button>
              </div>
            )}
            <nav className={styles.tabs} aria-label={t("Bereiche im Design")} {...(phone ? sheet.handlers : undefined)}>
              {order.map(id => (
                <button
                  key={id}
                  type="button"
                  id={"cms-design-tab-" + id}
                  aria-current={here === id ? "true" : undefined}
                  onClick={() => goTo(id)}
                >
                  {t(names[id])}
                </button>
              ))}
            </nav>
            <div ref={scroller} className={styles.topics} onScroll={follow} inert={phone && folded}>
              {(phone ? [here] : order).map(id => (
                <section key={id} className={topics.topic} data-topic={id} aria-labelledby={"cms-design-" + id}>
                  <h2 id={"cms-design-" + id}>{t(names[id])}</h2>
                  {parts[id]}
                </section>
              ))}
            </div>
          </div>
        </div>
        {picker && (
          <MediaPicker
            media={media}
            onUpload={onUpload}
            motifs={false}
            current={picker === "logo" ? config.theme.logo?.url : undefined}
            onClose={() => setPicker(null)}
            onSelect={asset => {
              setPicker(null);
              if (picker === "logo") {
                const { logo } = config.theme;
                tries.keep({
                  config: withTheme(config, {
                    logo: { ...logo, url: asset.url, alt: logo?.alt || asset.alt || config.name },
                  }),
                });
                return;
              }
              coloursOf(asset.url).then(
                colours => {
                  setChosenPicture(colours);
                  const { config: now } = latest.current.content;
                  if (colours[0]) tries.keep(wishBrand(now, colours[0]));
                },
                () => setChosenPicture([]),
              );
            }}
          />
        )}
      </div>
    </TryContext.Provider>
  );
}
