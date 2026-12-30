"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, ChevronUp } from "lucide-react";
import type { ComondiDesign } from "@/lib/types";
import { COMONDI_DESIGNS, comondiDesigns, isComondiDesign, isStageDesign } from "@/lib/comondi-designs";
import { preloadDesign } from "./designs";
import css from "./design-switch.module.css";

const storageKey = "comondi-design-review";
const readDesign = (value: unknown): ComondiDesign | undefined => (isComondiDesign(value) ? value : undefined);
export const designReview = process.env.NEXT_PUBLIC_DESIGN_REVIEW !== "false";

/** The section the visitor is looking at and how far its top is from the top of the screen. */
function currentPlace() {
  if (window.scrollY < 80) return undefined;
  const sections = [...document.querySelectorAll<HTMLElement>("[data-section-id]")];
  const section = sections.findLast(entry => entry.getBoundingClientRect().top < innerHeight * 0.4);
  return section?.dataset.sectionId;
}
/** After a switch the page shows the same section again; the designs have different heights. */
function returnTo(section: string | undefined) {
  if (!section) return window.scrollTo({ top: 0, behavior: "instant" });
  let tries = 0;
  const find = () => {
    const element = document.querySelector<HTMLElement>(`[data-section-id="${CSS.escape(section)}"]`);
    if (element) window.scrollTo({ top: element.getBoundingClientRect().top + scrollY - 70, behavior: "instant" });
    else if (tries++ < 90) requestAnimationFrame(find);
  };
  requestAnimationFrame(() => requestAnimationFrame(find));
}

/**
 * The CMS decides the default design. While the site is in review, visitors can compare
 * all designs; the choice follows them across pages and can be shared with ?entwurf=atlas.
 */
export function useComondiDesign(
  configured: ComondiDesign | undefined,
  editable = false,
): [ComondiDesign, (next: ComondiDesign) => void] {
  const fallback = configured ?? "kosmos";
  const [design, setDesign] = useState<ComondiDesign>(fallback);
  useEffect(() => {
    if (editable || !designReview) {
      setDesign(fallback);
      return;
    }
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(storageKey);
    } catch {
      /* The URL still works without storage. */
    }
    const fromUrl = readDesign(new URLSearchParams(window.location.search).get("entwurf"));
    setDesign(fromUrl ?? readDesign(stored) ?? fallback);
    if (fromUrl)
      try {
        localStorage.setItem(storageKey, fromUrl);
      } catch {
        /* Optional. */
      }
  }, [editable, fallback]);
  const change = async (next: ComondiDesign) => {
    try {
      localStorage.setItem(storageKey, next);
    } catch {
      /* Optional. */
    }
    const url = new URL(window.location.href);
    url.searchParams.set("entwurf", next);
    window.history.replaceState(window.history.state, "", url);
    // Offline or a new version on the server: the switch still changes the design, it then loads with the page.
    if (isStageDesign(next)) await preloadDesign[next]().catch(() => undefined);
    const place = currentPlace();
    setDesign(next);
    returnTo(place);
  };
  return [design, next => void change(next)];
}

const Colors = ({ design }: { design: ComondiDesign }) => (
  <span className={css.colors} aria-hidden="true">
    {comondiDesigns[design].colors.map(color => (
      <i key={color} style={{ background: color }} />
    ))}
  </span>
);

export function DesignSwitch({ design, onChange }: { design: ComondiDesign; onChange: (next: ComondiDesign) => void }) {
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  // On a phone the bar shrinks to one round button while somebody reads, so it covers no button of the page.
  const [small, setSmall] = useState(false);
  useEffect(() => {
    const phone = window.matchMedia("(max-width: 760px)");
    const update = () => setSmall(phone.matches && window.scrollY > 160);
    update();
    window.addEventListener("scroll", update, { passive: true });
    phone.addEventListener("change", update);
    return () => {
      window.removeEventListener("scroll", update);
      phone.removeEventListener("change", update);
    };
  }, []);
  const step = (offset: number) => {
    const at = COMONDI_DESIGNS.indexOf(design);
    onChange(COMONDI_DESIGNS[(at + offset + COMONDI_DESIGNS.length) % COMONDI_DESIGNS.length]);
  };
  return (
    <div
      ref={root}
      className={css.switch}
      data-small={small && !open ? "" : undefined}
      role="group"
      aria-label="Website-Entwurf wählen"
      lang="de"
    >
      {open && (
        <div id={id} className={css.list}>
          <p>Entwürfe vergleichen</p>
          {COMONDI_DESIGNS.map(option => (
            <button
              key={option}
              type="button"
              aria-pressed={design === option}
              onClick={() => {
                setOpen(false);
                button.current?.focus();
                if (option !== design) onChange(option);
              }}
            >
              <Colors design={option} />
              <span>
                <strong>{comondiDesigns[option].name}</strong>
                <small>{comondiDesigns[option].note}</small>
              </span>
              {design === option && <Check size={18} aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
      <div className={css.bar}>
        <button type="button" aria-label="Vorheriger Entwurf" onClick={() => step(-1)}>
          <ChevronLeft size={19} aria-hidden="true" />
        </button>
        <button
          ref={button}
          type="button"
          className={css.current}
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          aria-label={`Entwurf: ${comondiDesigns[design].name}. Alle Entwürfe zeigen`}
          onClick={() => setOpen(!open)}
        >
          <Colors design={design} />
          <span>{comondiDesigns[design].name}</span>
          <ChevronUp size={15} aria-hidden="true" style={open ? { rotate: "180deg" } : undefined} />
        </button>
        <button type="button" aria-label="Nächster Entwurf" onClick={() => step(1)}>
          <ChevronRight size={19} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
