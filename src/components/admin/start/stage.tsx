"use client";

/**
 * The home page on the start view: the whole page of the draft, large, and the same page on a phone before it.
 *
 * - Every section is a door into the editor. Under the pointer the rest of the page steps back, the pointer says what
 *   opens, and the phone glides to the same section.
 * - While the window scrolls down the page, the phone moves along, section by section.
 * - Sections that are not online yet carry a mark.
 */
import { ChevronDown } from "lucide-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  ViewTransition,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { sectionLabel } from "@/lib/content-changes";
import type { PageContent, Section, WebsiteContent } from "@/lib/types";
import { viewAddress } from "@/lib/workspace-views";
import { useAdminLanguage } from "../admin-language";
import { pageTransitionName, prefersReducedMotion } from "../cms-motion";
import { previewScreens } from "../preview-viewport";
import { SiteMiniature } from "../site-miniature";
import styles from "./stage.module.css";

type Place = { id: string; top: number; height: number };
/** The page inside a miniature, in its own pixels. */
const documentOf = (root: HTMLElement | null) => root?.querySelector<HTMLElement>("[data-cms-view]") ?? null;
function placesIn(page: HTMLElement): Place[] {
  const box = page.getBoundingClientRect();
  const scale = box.width / page.offsetWidth || 1;
  return [...page.querySelectorAll<HTMLElement>("[data-section-id]")].map(element => {
    const rect = element.getBoundingClientRect();
    return { id: element.dataset.sectionId!, top: (rect.top - box.top) / scale, height: rect.height / scale };
  });
}
/** Follows the height of a page while its photos arrive. */
function usePlaces(root: { current: HTMLElement | null }, shown: boolean) {
  const [size, setSize] = useState<{ height: number; places: Place[] }>({ height: 0, places: [] });
  useEffect(() => {
    const page = documentOf(root.current);
    if (!shown || !page) return;
    const measure = () => setSize({ height: page.offsetHeight, places: placesIn(page) });
    const sizes = new ResizeObserver(measure);
    sizes.observe(page);
    return () => sizes.disconnect();
  }, [root, shown]);
  return size;
}

const plainClick = (event: MouseEvent) =>
  !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) && event.button === 0;

export function Stage({
  content,
  page,
  changed,
  celebrating,
  onOpen,
  onShown,
}: {
  content: WebsiteContent;
  page: PageContent;
  /** Sections with changes that are not online yet. */
  changed: ReadonlySet<string>;
  /** The website has just gone online. */
  celebrating: boolean;
  onOpen: (sectionId?: string, device?: "mobile") => void;
  onShown: () => void;
}) {
  const { t } = useAdminLanguage();
  const large = useRef<HTMLDivElement>(null);
  const small = useRef<HTMLDivElement>(null);
  const smallPage = useRef<HTMLDivElement>(null);
  const pointer = useRef<HTMLSpanElement>(null);
  const [largeShown, setLargeShown] = useState(false);
  const [smallShown, setSmallShown] = useState(false);
  const [whole, setWhole] = useState(false);
  const [target, setTarget] = useState<{ id: string; label: string } | null>(null);
  const [resting, setResting] = useState(true);
  const desktop = usePlaces(large, largeShown);
  const phone = usePlaces(small, smallShown);

  const open = useCallback(
    (event: MouseEvent, sectionId?: string, device?: "mobile") => {
      if (!plainClick(event)) return;
      event.preventDefault();
      onOpen(sectionId, device);
    },
    [onOpen],
  );
  const link = useCallback(
    (section: Section) => ({
      href: viewAddress("editor", { page: page.id, section: section.id }),
      label: t("„{p1}“ ändern", { p1: sectionLabel(section) }),
      onOpen: (event: MouseEvent<HTMLElement>) => open(event, section.id),
    }),
    [open, page.id, t],
  );

  /** Where the phone stands: at the section under the pointer, otherwise beside the part of the page in view. */
  const place = useCallback(
    (glide: boolean) => {
      const moving = smallPage.current,
        frame = small.current,
        source = documentOf(large.current);
      if (!moving || !frame || !source || !phone.places.length) return;
      const scale = frame.clientWidth / previewScreens.mobile.width;
      const find = (id: string) => phone.places.find(entry => entry.id === id);
      let top = 0;
      const wanted = target && find(target.id);
      if (wanted) top = wanted.top;
      else {
        const box = source.getBoundingClientRect();
        const factor = box.width / source.offsetWidth || 1;
        const passed = Math.max(0, -box.top / factor);
        const at = desktop.places.findLast(entry => entry.top <= passed);
        const same = at && find(at.id);
        if (at && same) top = same.top + Math.min(1, (passed - at.top) / (at.height || 1)) * same.height;
      }
      const end = Math.max(0, phone.height * scale - frame.clientHeight);
      moving.style.transition = glide ? "translate 560ms cubic-bezier(0.32, 0.72, 0, 1)" : "none";
      moving.style.translate = `0 ${-Math.min(end, top * scale)}px`;
    },
    [desktop.places, phone, target],
  );
  const placeRef = useRef(place);
  placeRef.current = place;
  const first = useRef(true);
  useLayoutEffect(() => {
    if (prefersReducedMotion()) return;
    place(!first.current);
    if (phone.places.length) first.current = false;
  }, [place, phone.places.length]);
  // The phone goes with the window. While it scrolls nothing lights up under a pointer that only rests there.
  useEffect(() => {
    if (prefersReducedMotion()) return;
    let frame = 0;
    let pause: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      setResting(false);
      setTarget(null);
      clearTimeout(pause);
      pause = setTimeout(() => setResting(true), 160);
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        placeRef.current(false);
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
      clearTimeout(pause);
    };
  }, []);

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || !large.current) return;
    const section = (event.target as Element).closest<HTMLElement>("[data-miniature-section]");
    const id = section?.dataset.miniatureSection;
    if (id !== target?.id) setTarget(id ? { id, label: section!.getAttribute("aria-label") ?? "" } : null);
    const flag = pointer.current;
    if (!flag) return;
    const box = large.current.getBoundingClientRect();
    const x = Math.min(event.clientX - box.left + 16, box.width - flag.offsetWidth - 10);
    const y = event.clientY - box.top + 18;
    flag.style.translate = `${Math.max(10, x)}px ${y}px`;
  }

  const marks = useMemo(() => desktop.places.filter(entry => changed.has(entry.id)), [desktop.places, changed]);
  const name = pageTransitionName(page.id);
  return (
    <div className={styles.stage} data-celebrating={celebrating || undefined}>
      <div
        className={styles.window}
        data-whole={whole || undefined}
        data-resting={resting || undefined}
        style={{ "--page-height": desktop.height || 4000 } as CSSProperties}
        onPointerMove={onPointerMove}
        onPointerLeave={() => setTarget(null)}
      >
        <ViewTransition name={name} share="cms-page" default="none">
          <div ref={large} className={styles.page} role="group" aria-label={t("Startseite: Abschnitt wählen")}>
            <SiteMiniature
              content={content}
              pageId={page.id}
              device="desktop"
              aspect="fill"
              whole
              eager
              sectionLinks={link}
              onShown={() => {
                setLargeShown(true);
                onShown();
              }}
            />
            {marks.map(mark => (
              <span
                key={mark.id}
                className={styles.mark}
                style={{ "--mark-top": mark.top } as CSSProperties}
                aria-hidden="true"
              >
                {t("Noch nicht online")}
              </span>
            ))}
            <span ref={pointer} className={styles.pointer} data-on={target ? "" : undefined} aria-hidden="true">
              {target?.label}
            </span>
          </div>
        </ViewTransition>
      </div>
      {!whole && desktop.height > 0 && (
        <div className={styles.fade}>
          <button type="button" onClick={() => setWhole(true)}>
            {t("Ganze Startseite zeigen")}
            <ChevronDown size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      )}
      <div className={styles.track}>
        <a
          className={styles.phone}
          href={viewAddress("editor", { page: page.id })}
          aria-label={t("Startseite auf dem Handy ändern")}
          onClick={event => open(event, undefined, "mobile")}
        >
          <div ref={small} className={styles.screen}>
            <div
              ref={smallPage}
              className={styles.phonePage}
              style={{ "--page-height": phone.height || 4000 } as CSSProperties}
            >
              <SiteMiniature
                content={content}
                pageId={page.id}
                device="mobile"
                aspect="fill"
                whole
                eager
                onShown={() => setSmallShown(true)}
              />
            </div>
          </div>
        </a>
      </div>
    </div>
  );
}
