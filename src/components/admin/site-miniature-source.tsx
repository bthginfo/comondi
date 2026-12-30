"use client";

// Renders one page of the website out of sight for a picture of it (site-miniature.tsx) and hands over the result.
// A file of its own: start, page list and media ask for it once a picture is actually needed, so their first screen
// does not wait for the website's renderer.
import {
  Component,
  memo,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { SiteView } from "@/components/site/site-view";
// The parts of sections that the public page loads one by one; here they are present at once.
import "@/components/site/editing";
import { hydrateBlogSections } from "@/lib/blog";
import { faceRowPeople } from "@/lib/people-and-topics";
import type { PageContent, SiteConfig } from "@/lib/types";
import { preparePreviewViewport, previewView } from "./preview-viewport";
import { freezePage, readLook, withSmallImages, type MiniatureLook, type TreeRequest } from "./site-miniature-tree";

let workshop: HTMLElement | undefined;
/** A place without layout: nothing in it is measured, painted, played or announced, only its markup is of interest. */
function workshopElement() {
  if (!workshop?.isConnected) {
    workshop = document.createElement("div");
    workshop.hidden = true;
    workshop.inert = true;
    workshop.dataset.cmsWorkshop = "";
    document.body.append(workshop);
  }
  return workshop;
}

/** The page as visitors see it: only visible sections, and match lists with their own entries instead of a request. */
function visiblePage({ content, page }: TreeRequest): PageContent {
  const hydrated = hydrateBlogSections(page, content, true);
  return withSmallImages({
    ...hydrated,
    sections: hydrated.sections
      .filter(section => section.visible)
      .map(section =>
        section.content.clubFixtures
          ? { ...section, content: { ...section.content, clubFixtures: undefined } }
          : section,
      ),
  });
}

export default function MiniatureSource({
  request,
  onReady,
  onError,
}: {
  request: TreeRequest;
  onReady: (tree: HTMLElement) => void;
  onError: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const { content, variant } = request;
  const page = useMemo(() => visiblePage(request), [request]);
  const people = useMemo(() => withSmallImages(faceRowPeople(page, content.pages)), [page, content.pages]);
  return (
    <Guard onError={onError}>
      {/* Designs and some sections come with their own file; the page appears here once everything is there. */}
      <Suspense fallback={null}>
        {createPortal(
          <div ref={root} data-cms-view={view["data-cms-view"]} style={view.style}>
            <SiteView page={page} site={content.config} variant={variant} people={people} media={noMedia} editable />
          </div>,
          workshopElement(),
        )}
        <Finished
          onFinished={() => {
            const site = root.current?.firstElementChild;
            if (site instanceof HTMLElement) {
              preparePreviewViewport();
              onReady(freezePage(site));
            } else onError();
          }}
        />
      </Suspense>
    </Guard>
  );
}
const noMedia: never[] = [];
// No part of a page depends on the screen it is drawn for: that is left to the stylesheets.
const view = previewView("desktop");
const nothing = () => {};

type LookProps = { config: SiteConfig; onLook: (look: MiniatureLook) => void };
/**
 * Asks the website itself what a set of colours, typefaces and corners looks like, without drawing a page. Many
 * pictures stand beside a colour wheel: those whose settings stay the same have nothing to do while it turns.
 */
export const MiniatureLookSource = memo(
  function MiniatureLookSource({ config, onLook }: LookProps) {
    const root = useRef<HTMLDivElement>(null);
    const latest = useRef(onLook);
    latest.current = onLook;
    const bare = useMemo(
      () => ({ ...config, navigation: [], modules: { creator: config.modules?.creator } }),
      [config],
    );
    const { designVariant: variant = 1, theme, comondiMotion } = config;
    return (
      <Guard onError={nothing}>
        {/* The website changes to another design one drawing later; a new one shows it from the start. */}
        <Suspense key={[variant, theme.aesthetic, comondiMotion?.design].join(":")} fallback={null}>
          {createPortal(
            <div ref={root}>
              <SiteView page={emptyPage} site={bare} variant={variant} media={noMedia} editable />
            </div>,
            workshopElement(),
          )}
          <Drawn
            root={root}
            config={bare}
            onDrawn={() => {
              const site = root.current?.firstElementChild;
              if (site instanceof HTMLElement) latest.current(readLook(site));
            }}
          />
        </Suspense>
      </Guard>
    );
  },
  (before, after) => before.config === after.config,
);
const emptyPage: PageContent = {
  id: "look",
  slug: "",
  title: "",
  locale: "de",
  seo: { title: "", description: "" },
  sections: [],
};
/** Tells after each drawing, before the browser paints, and again when a part arrives that has a file of its own. */
function Drawn({
  root,
  config,
  onDrawn,
}: {
  root: RefObject<HTMLElement | null>;
  config: SiteConfig;
  onDrawn: () => void;
}) {
  const drawn = useRef(onDrawn);
  drawn.current = onDrawn;
  useLayoutEffect(() => drawn.current(), [config]);
  useEffect(() => {
    if (!root.current) return;
    const parts = new MutationObserver(() => drawn.current());
    parts.observe(root.current, { childList: true, subtree: true });
    return () => parts.disconnect();
  }, [root]);
  return null;
}

/** Runs after the effects of the page, which put finishing touches on some sections (opening hours, counters). */
function Finished({ onFinished }: { onFinished: () => void }) {
  const finish = useRef(onFinished);
  finish.current = onFinished;
  useEffect(() => {
    const timer = window.setTimeout(() => finish.current(), 24);
    return () => window.clearTimeout(timer);
  }, []);
  return null;
}

/** A section that cannot be rendered costs its picture, never the view around it. */
class Guard extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
