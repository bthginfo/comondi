"use client";

// The four decks a presentation can begin with: as stacks on the shelf of the overview and as a choice in the dialog
// "Neue Präsentation". What they say is in src/lib/presentations/start-decks.ts, how they look comes from the website.

import { useEffect, useMemo, useRef, useState } from "react";
import { motifImage } from "@/lib/motif/images.mjs";
import { parseDeck } from "@/lib/presentation-studio/deck-format.mjs";
import { startDeckOf, type StartDeckId } from "@/lib/presentations/start-decks";
import { FormatShelf, useWidth } from "../studio/start";
import { usePresentationText } from "./i18n";
import type { SlideLook } from "./slide-look";
import { SlideSketch } from "./slide-sketch";
import styles from "./presentations.module.css";

/** What people present, with the slides that lie in front and behind. */
const SHELF: { id: StartDeckId; label: string; note: string; tall: number; slides: [number, number, number] }[] = [
  {
    id: "project",
    label: "Vorhaben vorstellen",
    note: "Neues erklären, Zustimmung holen",
    tall: 160,
    slides: [0, 3, 4],
  },
  {
    id: "company",
    label: "Unternehmen vorstellen",
    note: "Wer Sie sind und wie Sie arbeiten",
    tall: 132,
    slides: [1, 2, 3],
  },
  { id: "offer", label: "Angebot", note: "Zwei Wege zeigen, einen empfehlen", tall: 132, slides: [3, 5, 1] },
  { id: "workshop", label: "Workshop", note: "Ablauf, Fragen und Ergebnis", tall: 132, slides: [1, 3, 2] },
];

function useDecks(lang: "de" | "en", site: string) {
  return useMemo(
    () => SHELF.map(entry => ({ ...entry, all: parseDeck(startDeckOf(entry.id, lang, site).script).slides })),
    [lang, site],
  );
}

/** The motif of the title slide; a website without the picture set of the starter shows its brand colour instead. */
function useCoverPicture() {
  const [picture, setPicture] = useState<string | undefined>(() => motifImage("hero-wide").src);
  useEffect(() => {
    if (!picture) return;
    const image = new Image();
    image.onerror = () => setPicture(undefined);
    image.src = picture;
  }, [picture]);
  return picture;
}

/** Decks as stacks of slides in the colours and the type of the website, and a way to everything else. */
export function DeckShelf({
  look,
  lang,
  starting,
  onStart,
  onMore,
}: {
  look: SlideLook;
  lang: "de" | "en";
  starting: StartDeckId | null;
  onStart: (id: StartDeckId) => void;
  onMore: () => void;
}) {
  const { t } = usePresentationText();
  const picture = useCoverPicture();
  const decks = useDecks(lang, look.site);
  return (
    <FormatShelf
      label={t("Womit möchten Sie beginnen?")}
      formats={decks.map(({ id, label, note, tall, slides, all }) => ({
        id,
        label: t(label),
        note: t(note),
        tall,
        ratio: 16 / 9,
        busy: starting === id,
        data: { "data-shelf": id },
        onOpen: () => onStart(id),
        sheets: size =>
          slides.map(index => (
            <SlideSketch
              key={index}
              slide={all[index]}
              look={look}
              width={size.width}
              picture={index ? undefined : picture}
            />
          )),
      }))}
      more={{
        label: t("Anders beginnen"),
        note: t("leer oder aus PowerPoint"),
        data: { "data-shelf": "more" },
        onOpen: onMore,
      }}
    />
  );
}

/** The same four decks as pictures to choose from. */
export function DeckChoice({
  look,
  lang,
  value,
  onChange,
}: {
  look: SlideLook;
  lang: "de" | "en";
  value: StartDeckId;
  onChange: (value: StartDeckId) => void;
}) {
  const { t } = usePresentationText();
  const picture = useCoverPicture();
  const decks = useDecks(lang, look.site);
  const list = useRef<HTMLDivElement>(null);
  const width = Math.floor((useWidth(list) - 16) / 2);
  return (
    <div
      ref={list}
      className={styles.decks}
      role="radiogroup"
      aria-label={t("Fertige Folien")}
      onKeyDown={event => {
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
        if (!step) return;
        event.preventDefault();
        const next = (decks.findIndex(deck => deck.id === value) + step + decks.length) % decks.length;
        onChange(decks[next].id);
        event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
      }}
    >
      {decks.map(({ id, label, note, slides, all }) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={value === id}
          aria-label={`${t(label)}, ${t(note)}`}
          tabIndex={value === id ? 0 : -1}
          data-deck={id}
          onClick={() => onChange(id)}
        >
          <span className={styles.deckSlide} aria-hidden="true">
            {width > 0 && (
              <SlideSketch slide={all[slides[0]]} look={look} width={width} picture={slides[0] ? undefined : picture} />
            )}
          </span>
          <strong>{t(label)}</strong>
          <span>{t(note)}</span>
        </button>
      ))}
    </div>
  );
}
