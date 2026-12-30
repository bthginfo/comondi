"use client";

/**
 * A picture of a real page of the website, in its own colours, typefaces and photos.
 *
 *   <SiteMiniature content={content} pageId={page.id} device="desktop" aspect="16 / 10" label="Startseite" />
 *
 * - The page is rendered once, out of sight, and stays as plain markup (site-miniature-tree.ts): nothing in it runs,
 *   plays, loads by itself or can be reached with the keyboard. Unchanged pages are reused in every view.
 * - It starts when it comes near the screen; at most four pages are rendered at a time.
 * - The box has its final size from the first moment (`aspect`), in the background colour of the page.
 * - With an `aspect` the picture shows the top of the page and holds only the first sections; `aspect="fill"` takes
 *   the height of its container. `whole` keeps the whole page, `sections` shows single sections (the ids "header" and
 *   "footer" add those of the website), `aspect="auto"` is as high as the page.
 * - `pan` moves slowly down the page. Switch it on after a short pause under the pointer or with the focus.
 * - `sectionLinks` puts one real link above each section. The page itself stays inert.
 * - `dressed` is for pictures that try colours, typefaces and corners on: the page is built once and wears the look of
 *   `content.config` from the same frame on.
 */
import {
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
  type MouseEvent,
} from "react";
import { SiteInteractionContext } from "@/components/site/editable";
import { originalImage } from "@/lib/responsive-image";
import { paletteFor } from "@/lib/theme";
import type { DesignVariant, PageContent, Section, SiteConfig, WebsiteContent } from "@/lib/types";
import { preparePreviewViewport, previewScreens, previewView } from "./preview-viewport";
import {
  breakTree,
  claimTree,
  cutKey,
  cutTree,
  finishedTree,
  imageWidthFor,
  isBrokenTree,
  lookPage,
  onTree,
  parkedPicture,
  parkPicture,
  plainConfig,
  storeTree,
  treeKey,
  wearLook,
  type MiniatureLook,
  type TreeRequest,
} from "./site-miniature-tree";
import styles from "./site-miniature.module.css";

export type MiniatureSectionLink = { href: string; label: string; onOpen?: (event: MouseEvent<HTMLElement>) => void };

export type SiteMiniatureProps = {
  content: WebsiteContent;
  pageId?: string;
  /** A page that is not part of the content (yet): proposals for a new page, templates of the section library. */
  page?: PageContent;
  device?: "desktop" | "tablet" | "mobile";
  /** Width of the shown screen in pixels, if it is not the usual one: a narrower window makes small pictures legible. */
  screenWidth?: number;
  /** Fixed width in pixels; without it the picture fills its container. */
  width?: number;
  /** CSS aspect ratio ("16 / 10"), "fill" for the height of the container, "auto" for the full height of the page. */
  aspect?: string;
  sections?: readonly string[];
  whole?: boolean;
  pan?: boolean;
  /** For the picture a view is about: does not wait for a quiet moment. */
  eager?: boolean;
  /** Follows changed colours, typefaces and corners at once instead of drawing the page again. */
  dressed?: boolean;
  className?: string;
  style?: CSSProperties;
  /** What the picture shows, for screen readers. Without it the picture is decoration beside its own caption. */
  label?: string;
  sectionLinks?: (section: Section) => MiniatureSectionLink | undefined;
  onShown?: () => void;
};

type SourceProps = { request: TreeRequest; onReady: (tree: HTMLElement) => void; onError: () => void };
type LookProps = { config: SiteConfig; page: PageContent; onLook: (look: MiniatureLook) => void };
let Source: ComponentType<SourceProps> | undefined;
let LookSource: ComponentType<LookProps> | undefined;
let sourceRequest: Promise<void> | undefined;
/** The renderer of the website, fetched with the first picture. A failed download is tried again by the next one. */
function loadSource() {
  sourceRequest ??= import("./site-miniature-source").then(
    module => {
      Source = module.default;
      LookSource = module.MiniatureLookSource;
    },
    error => {
      sourceRequest = undefined;
      throw error;
    },
  );
  return sourceRequest;
}

let observer: IntersectionObserver | undefined;
const arrivals = new WeakMap<Element, () => void>();
/** One observer for all pictures; each is told once that it comes near the screen. */
function whenNear(element: Element, run: () => void) {
  observer ??= new IntersectionObserver(
    entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer?.unobserve(entry.target);
        arrivals.get(entry.target)?.();
      }
    },
    { rootMargin: "320px 320px" },
  );
  arrivals.set(element, run);
  observer.observe(element);
  return () => {
    observer?.unobserve(element);
    arrivals.delete(element);
  };
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
/** The photos at the top of the picture, so it comes complete; a slow connection does not hold it back. */
async function firstImages(picture: HTMLElement) {
  const images = topImages(picture).filter(image => !image.complete);
  if (!images.length) return;
  await Promise.race([
    Promise.all(images.map(image => image.decode().catch(() => {}))),
    new Promise(resolve => window.setTimeout(resolve, 380)),
  ]);
}
const topImages = (picture: HTMLElement) => [...picture.querySelectorAll("img")].slice(0, 3);
/** Without resized pictures (switched off for this website) the original file takes their place. */
function showOriginal(event: Event) {
  const image = event.target;
  const original = image instanceof HTMLImageElement && originalImage(image.src);
  if (original) (image as HTMLImageElement).src = original;
}

type Area = { section: Section; link: MiniatureSectionLink; top: number; height: number };

export function SiteMiniature({
  content,
  pageId,
  page: givenPage,
  device = "desktop",
  screenWidth,
  width,
  aspect,
  sections,
  whole = false,
  pan = false,
  eager = false,
  dressed = false,
  className,
  style,
  label,
  sectionLinks,
  onShown,
}: SiteMiniatureProps) {
  const box = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const shown = useRef<{ key: string; picture: HTMLElement } | undefined>(undefined);
  const page = givenPage ?? content.pages.find(candidate => candidate.id === pageId);
  const variant: DesignVariant = content.config.designVariant ?? 1;
  const { localMediaOnly } = useContext(SiteInteractionContext);
  const viewWidth = screenWidth ?? previewScreens[device].width;
  const cropped = aspect !== undefined && aspect !== "auto";
  const [near, setNear] = useState(eager);
  const [state, setState] = useState<"waiting" | "shown" | "kept">("waiting");
  const [failed, setFailed] = useState(false);
  const [building, setBuilding] = useState<TreeRequest | null>(null);
  const [pixels, setPixels] = useState(width ?? 0);
  // The first sections fill the picture; a page of very short ones is shown whole (measured below).
  const [complete, setComplete] = useState(whole || !cropped);
  const [height, setHeight] = useState<number>();
  const [areas, setAreas] = useState<Area[]>([]);

  const built = useMemo(
    () => (dressed ? { ...content, config: plainConfig(content.config, variant) } : content),
    [content, dressed, variant],
  );
  const request = useMemo<TreeRequest | null>(
    () => (page ? { content: built, page, variant, isolated: localMediaOnly, plain: dressed } : null),
    [built, page, variant, localMediaOnly, dressed],
  );
  const latestRequest = useRef(request);
  latestRequest.current = request;
  // Reads the content only once the picture is needed.
  const key = near && request ? treeKey(request) : null;
  const sectionKey = sections?.join(",");
  const cut = useMemo(
    () => ({
      sections: sectionKey ? sectionKey.split(",") : undefined,
      first: complete || whole ? undefined : 3,
      imageWidth: imageWidthFor(pixels * Math.min(2, typeof window === "undefined" ? 1 : window.devicePixelRatio)),
    }),
    [sectionKey, complete, whole, pixels],
  );
  const pictureKey = key && pixels ? cutKey(key, cut) : null;
  const shownCallback = useRef(onShown);
  shownCallback.current = onShown;

  // A look fits one design. Until that of the wanted design is there, the picture stays as it is.
  const design = dressed
    ? [variant, content.config.theme.aesthetic, content.config.comondiMotion?.design].join(":")
    : "";
  const look = useRef<MiniatureLook | null>(null);
  const [lookFor, setLookFor] = useState("");
  const [ready, setReady] = useState(LookSource !== undefined);
  useEffect(() => {
    if (!dressed || ready || !near) return;
    let current = true;
    loadSource().then(
      () => current && setReady(true),
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [dressed, ready, near]);

  useEffect(() => {
    if (near || !box.current) return;
    return whenNear(box.current, () => setNear(true));
  }, [near]);

  // The page has the width of its screen and is scaled to the box.
  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    const measure = () => {
      const next = element.clientWidth;
      if (!next) return;
      element.style.setProperty("--miniature-scale", String(next / viewWidth));
      setPixels(next);
    };
    measure();
    const sizes = new ResizeObserver(measure);
    sizes.observe(element);
    return () => sizes.disconnect();
  }, [viewWidth]);

  // Shows the finished copy, or asks for it. A changed page keeps its old picture until the new one is there.
  useLayoutEffect(() => {
    const target = host.current;
    if (!pictureKey || !key || !target || lookFor !== design) return;
    let current = true;
    const hang = (picture: HTMLElement, parked: boolean) => {
      if (shown.current) parkPicture(shown.current.key, shown.current.picture);
      const first = !shown.current;
      shown.current = { key: pictureKey, picture };
      if (look.current) wearLook(picture, look.current);
      target.replaceChildren(picture);
      setFailed(false);
      if (cropped && cut.first !== undefined && !cut.sections) {
        const needed = (box.current?.clientHeight ?? 0) / (pixels / viewWidth);
        if (target.offsetHeight < needed - 1) setComplete(true);
      }
      if (parked || !first) setState("kept");
      else
        void firstImages(picture).then(() => {
          if (shown.current?.picture === picture) setState("shown");
        });
      shownCallback.current?.();
    };
    let coming = false;
    const show = () => {
      if (coming || shown.current?.key === pictureKey) return true;
      const parked = parkedPicture(pictureKey);
      const tree = parked ?? finishedTree(key);
      if (!tree) return false;
      preparePreviewViewport();
      const picture = parked ?? cutTree(tree, cut);
      if (parked || !shown.current) {
        hang(picture, Boolean(parked));
        return true;
      }
      // The old picture stays until the photos of the new one are there: nothing flashes white in between.
      coming = true;
      for (const image of topImages(picture)) {
        image.loading = "eager";
        image.decoding = "sync";
      }
      void firstImages(picture).then(() => {
        if (current) hang(picture, false);
        else parkPicture(pictureKey, picture);
      });
      return true;
    };
    if (show())
      return () => {
        current = false;
      };
    let release: (() => void) | null = null;
    let offline = false;
    const ask = () => {
      if (!current) return;
      if (show() || isBrokenTree(key) || offline) {
        if (!shown.current) setFailed(true);
        release?.();
        release = null;
        return;
      }
      release ??= claimTree(
        key,
        () => {
          loadSource().then(
            () => current && setBuilding(latestRequest.current),
            () => {
              offline = true;
              ask();
            },
          );
        },
        eager,
      );
    };
    const stop = onTree(key, ask);
    // While someone drags a colour, every step is a new page: only the step they stop at is drawn.
    const timer = shown.current ? window.setTimeout(ask, 160) : undefined;
    if (timer === undefined) ask();
    return () => {
      current = false;
      stop();
      window.clearTimeout(timer);
      release?.();
      setBuilding(null);
    };
  }, [pictureKey, key, lookFor, design, cut, cropped, eager, pixels, viewWidth]);
  useEffect(
    () => () => {
      if (shown.current) parkPicture(shown.current.key, shown.current.picture);
      shown.current = undefined;
    },
    [],
  );
  useEffect(() => {
    const target = host.current;
    target?.addEventListener("error", showOriginal, true);
    return () => target?.removeEventListener("error", showOriginal, true);
  }, []);

  // As high as the page.
  useEffect(() => {
    const target = host.current;
    if (aspect !== "auto" || !target) return;
    const measure = () => setHeight(target.offsetHeight);
    const sizes = new ResizeObserver(measure);
    sizes.observe(target);
    return () => sizes.disconnect();
  }, [aspect]);

  // Slowly down the page and back again.
  useEffect(() => {
    if (!pan || reducedMotion()) return;
    setComplete(true);
    let animation: Animation | undefined;
    const frame = requestAnimationFrame(() => {
      const target = host.current,
        frameHeight = box.current?.clientHeight ?? 0;
      if (!target || !frameHeight) return;
      const distance = target.getBoundingClientRect().height - frameHeight;
      if (distance < 24) return;
      animation = target.animate([{ translate: "0 0" }, { translate: `0 ${-distance}px` }], {
        duration: Math.max(1600, distance * 9),
        easing: "cubic-bezier(.45, .05, .55, .95)",
        fill: "forwards",
      });
    });
    const target = host.current;
    return () => {
      cancelAnimationFrame(frame);
      if (!animation || !target) return;
      const from = getComputedStyle(target).translate;
      animation.cancel();
      target.animate([{ translate: from === "none" ? "0 0" : from }, { translate: "0 0" }], {
        duration: 420,
        easing: "cubic-bezier(.32, .72, 0, 1)",
      });
    };
  }, [pan]);

  // Where the sections are, for the links above them. Read once per picture.
  const linkFor = useRef(sectionLinks);
  linkFor.current = sectionLinks;
  const linked = Boolean(sectionLinks);
  useEffect(() => {
    const target = host.current;
    if (!linked || !target || state === "waiting" || !page) return setAreas([]);
    const scale = target.getBoundingClientRect().width / viewWidth || 1;
    const top = target.getBoundingClientRect().top;
    const limit = (box.current?.clientHeight ?? 0) / scale;
    const next: Area[] = [];
    for (const element of target.querySelectorAll<HTMLElement>("[data-section-id]")) {
      const section = page.sections.find(candidate => candidate.id === element.dataset.sectionId);
      const link = section && linkFor.current?.(section);
      if (!section || !link) continue;
      const rect = element.getBoundingClientRect();
      const start = Math.max(0, (rect.top - top) / scale);
      const end = Math.min(limit || Infinity, (rect.bottom - top) / scale);
      // A sliver at the lower edge is no target anybody can hit.
      if ((end - start) * scale >= 24) next.push({ section, link, top: start, height: end - start });
    }
    setAreas(next);
  }, [linked, state, page, pictureKey, viewWidth]);

  const view = previewView(device, viewWidth);
  const palette = paletteFor(content.config, variant);
  const Page = Source;
  const Look = LookSource;
  return (
    <div
      ref={box}
      className={[styles.box, className].filter(Boolean).join(" ")}
      data-state={state}
      data-miniature={device}
      role={label ? (linked ? "group" : "img") : undefined}
      aria-label={label}
      aria-hidden={label || linked ? undefined : true}
      style={
        {
          width,
          aspectRatio: cropped && aspect !== "fill" ? aspect : undefined,
          height:
            aspect === "fill"
              ? "100%"
              : aspect === "auto"
                ? height
                  ? `calc(${height}px * var(--miniature-scale))`
                  : "auto"
                : undefined,
          minHeight: aspect === "auto" && !height ? 120 : undefined,
          "--miniature-page": palette.background,
          "--miniature-ink": palette.text,
          ...style,
        } as CSSProperties
      }
    >
      <div
        ref={host}
        className={styles.document}
        inert
        aria-hidden="true"
        data-cms-view={view["data-cms-view"]}
        style={view.style as CSSProperties}
      />
      {failed && page && !shown.current && (
        <span className={styles.name} aria-hidden="true" style={{ color: palette.text }}>
          {page.title}
        </span>
      )}
      {areas.length > 0 && (
        <div className={styles.sections}>
          {areas.map(({ section, link, top, height }) => (
            <a
              key={section.id}
              className={styles.section}
              href={link.href}
              data-miniature-section={section.id}
              aria-label={link.label}
              onClick={link.onOpen}
              style={{ "--section-top": top, "--section-height": height } as CSSProperties}
            >
              <span aria-hidden="true">{link.label}</span>
            </a>
          ))}
        </div>
      )}
      {dressed && near && Look && page && (
        <Look
          config={content.config}
          page={lookPage(page)}
          onLook={next => {
            look.current = next;
            if (shown.current) wearLook(shown.current.picture, next);
            setLookFor(design);
          }}
        />
      )}
      {building && Page && key && (
        <Page
          key={key}
          request={building}
          onReady={tree => {
            storeTree(treeKey(building), tree);
            setBuilding(null);
          }}
          onError={() => {
            breakTree(treeKey(building));
            setBuilding(null);
          }}
        />
      )}
    </div>
  );
}
