"use client";

import { Pencil, X } from "lucide-react";
import { useState, type CSSProperties } from "react";
import { editAddress, editsSection, putAwayForVisit } from "@/lib/edit-mark";
import type { EditHereProps } from "./edit-link";
import styles from "./edit-here.module.css";

/** The section somebody is looking at: the one across the middle of the window, or the nearest to it. */
function sectionInView() {
  const middle = window.innerHeight / 2;
  const away = ({ top, bottom }: DOMRect) => Math.max(0, top - middle, middle - bottom);
  return Array.from(document.querySelectorAll<HTMLElement>("[data-section-id]"), element => ({
    id: element.dataset.sectionId!,
    box: element.getBoundingClientRect(),
  }))
    .filter(({ box }) => box.height > 0)
    .sort((a, b) => away(a.box) - away(b.box))[0];
}

/** Leads to exactly what is in view, and shows it: under the pointer or with the keyboard the section gets a frame. */
export function EditHere({ page, tone: [ground, ink] }: EditHereProps) {
  const [box, setBox] = useState<DOMRect>();
  const [away, setAway] = useState(false);
  if (away) return null;
  const english = document.documentElement.lang === "en";
  const show = () => setBox(editsSection(page) ? sectionInView()?.box : undefined);
  const hide = () => setBox(undefined);
  return (
    <div className={styles.live} style={{ "--edit-ground": ground, "--edit-ink": ink } as CSSProperties}>
      {box && (
        <span
          className={styles.frame}
          aria-hidden="true"
          style={{
            top: Math.max(6, box.top + 6),
            left: Math.max(6, box.left + 6),
            right: Math.max(6, document.documentElement.clientWidth - box.right + 6),
            bottom: Math.max(6, window.innerHeight - box.bottom + 6),
          }}
        />
      )}
      <div className={styles.here}>
        <a
          href={editAddress(page)}
          onPointerEnter={event => event.pointerType === "mouse" && show()}
          onPointerLeave={hide}
          onFocus={event => event.currentTarget.matches(":focus-visible") && show()}
          onBlur={hide}
          // The address is read when the link is followed, also into a new tab.
          onPointerDown={event => (event.currentTarget.href = editAddress(page, sectionInView()?.id))}
          onClick={event => (event.currentTarget.href = editAddress(page, sectionInView()?.id))}
        >
          <Pencil size={17} strokeWidth={2} aria-hidden="true" />
          {english ? "Edit" : "Bearbeiten"}
        </a>
        <button
          type="button"
          aria-label={english ? "Hide “Edit” for this visit" : "„Bearbeiten“ für diesen Besuch ausblenden"}
          onClick={() => {
            putAwayForVisit();
            setAway(true);
          }}
        >
          <X size={16} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
