"use client";

// The talks a presentation can begin with: the first ones as stacks on the shelf of the overview, all of them as a choice
// in the dialog "Neue Präsentation". What they say is in src/lib/presentations/start-decks.ts, how they look comes from the
// website and, in the dialog, from the look somebody picks there.

import { useMemo, useRef } from "react";
import type { BrandPalette } from "@/lib/presentation-studio/compose.mjs";
import { parseDeck } from "@/lib/presentation-studio/deck-format.mjs";
import type { DeckLook } from "@/lib/presentations/looks";
import type { DeckAddress } from "@/lib/presentations/start-deck-address";
import { startDeckOf, type StartDeckId } from "@/lib/presentations/start-decks";
import { FormatShelf, useWidth } from "../studio/start";
import { usePresentationText } from "./i18n";
import { lookOf, type SlideLook } from "./slide-look";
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
  { id: "kickoff", label: "Projektstart", note: "Ziel, Weg und erste Aufgaben", tall: 132, slides: [0, 1, 4] },
  {
    id: "status",
    label: "Stand der Dinge",
    note: "Fortschritt zeigen, entscheiden lassen",
    tall: 132,
    slides: [0, 4, 2],
  },
  { id: "strategy", label: "Strategie", note: "Richtung und erster Schritt", tall: 132, slides: [0, 5, 4] },
  { id: "training", label: "Schulung zu KI", note: "Abstimmen, Quiz und Übungszeit", tall: 132, slides: [0, 3, 1] },
  { id: "retro", label: "Rückblick im Team", note: "Zettel, Ursachen, nächster Versuch", tall: 132, slides: [0, 4, 1] },
  { id: "casestudy", label: "Fallbeispiel", note: "Eine Geschichte aus der Arbeit", tall: 132, slides: [0, 4, 1] },
  { id: "keynote", label: "Kurzer Vortrag", note: "Eine Frage, ein Gedanke, ein Satz", tall: 132, slides: [0, 4, 3] },
  { id: "team", label: "Neu im Team", note: "Menschen, Orte, erste Wochen", tall: 132, slides: [0, 3, 4] },
];
/** So many stacks stand on the shelf; the others are one click further, in the dialog. */
const ON_SHELF = 4;

/** What the server says about looks: palettes, the look nobody has to choose, and the website's own start deck. */
export interface StartLooks {
  all: Required<BrandPalette>[];
  look: DeckLook;
  own: { title: string; script: string } | null;
  /** How the German talks speak to their audience. */
  address: DeckAddress;
  /** The motif of the title slide in the design "Leinwand", if this website has it. */
  cover: string | null;
}
export type DeckId = StartDeckId | "own";

function useDecks(lang: "de" | "en", site: string, own?: StartLooks["own"], address?: DeckAddress) {
  const { t } = usePresentationText();
  return useMemo(() => {
    const decks = SHELF.map(({ label, note, ...entry }) => ({
      ...entry,
      id: entry.id as DeckId,
      label: t(label),
      note: t(note),
      all: parseDeck(startDeckOf(entry.id, lang, site, "", address).script).slides,
    }));
    if (!own) return decks;
    const all = parseDeck(own.script).slides;
    return [
      {
        ...decks[0],
        id: "own" as DeckId,
        label: own.title,
        note: t("Die Startfolge Ihrer Website"),
        all,
        slides: [0, 1, all.length - 1],
      },
      { ...decks[0], tall: 132 },
      ...decks.slice(1),
    ];
  }, [lang, site, own, address, t]);
}

/** Decks as stacks of slides in the colours and the type of the website, and a way to everything else. */
export function DeckShelf({
  look,
  lang,
  own,
  address,
  picture,
  waiting,
  starting,
  onStart,
  onMore,
}: {
  look: SlideLook;
  lang: "de" | "en";
  own?: StartLooks["own"];
  address?: DeckAddress;
  picture?: string;
  /** The look is not known yet: the places stand, the slides follow. */
  waiting?: boolean;
  starting: DeckId | null;
  onStart: (id: DeckId) => void;
  onMore: () => void;
}) {
  const { t } = usePresentationText();
  const decks = useDecks(lang, look.site, own, address).slice(0, ON_SHELF);
  return (
    <FormatShelf
      label={t("Womit möchten Sie beginnen?")}
      formats={decks.map(({ id, label, note, tall, slides, all }) => ({
        id,
        label,
        note,
        tall,
        ratio: 16 / 9,
        busy: starting === id,
        data: { "data-shelf": id },
        onOpen: () => onStart(id),
        sheets: size =>
          (waiting ? [] : slides).map(index => (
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
        label: t("Mehr Vorträge"),
        note: t("oder leer, PowerPoint, KI"),
        data: { "data-shelf": "more" },
        onOpen: onMore,
      }}
    />
  );
}

/** All decks as pictures to choose from. */
export function DeckChoice({
  look,
  lang,
  own,
  address,
  picture,
  value,
  onChange,
}: {
  look: SlideLook;
  lang: "de" | "en";
  own?: StartLooks["own"];
  address?: DeckAddress;
  picture?: string;
  value: DeckId;
  onChange: (value: DeckId) => void;
}) {
  const { t } = usePresentationText();
  const decks = useDecks(lang, look.site, own, address);
  const list = useRef<HTMLDivElement>(null);
  const room = useWidth(list);
  const columns = room > 560 ? 3 : 2;
  const width = Math.floor((room - 16 * (columns - 1)) / columns);
  return (
    <div
      ref={list}
      className={styles.decks}
      data-columns={columns}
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
          aria-label={`${label}, ${note}`}
          tabIndex={value === id ? 0 : -1}
          data-deck={id}
          onClick={() => onChange(id)}
        >
          <span className={styles.deckSlide} aria-hidden="true">
            {width > 0 && (
              // "Plakat" draws every title differently; in the calmer looks another slide shows more of the talk.
              <SlideSketch
                slide={all[look.grounds ? 0 : slides[0] || (id === "project" || id === "own" ? 0 : slides[1])]}
                look={look}
                width={width}
                picture={id === "project" || id === "own" ? picture : undefined}
              />
            )}
          </span>
          <strong>{label}</strong>
          <span>{note}</span>
        </button>
      ))}
    </div>
  );
}

/** Look and colours of the new presentation: palettes of "Plakat" first, then the two calmer looks, light or dark. */
export function LookChoice({
  looks,
  site,
  value,
  onChange,
}: {
  looks: StartLooks;
  site: SlideLook;
  value: DeckLook;
  onChange: (value: DeckLook) => void;
}) {
  const { t, language } = usePresentationText();
  const night = lookOf(site, { design: "classic", mode: "dark" }, []).surface;
  const choices: { key: string; look: Pick<DeckLook, "design" | "palette">; label: string; colors: string[] }[] = [
    ...looks.all.map(palette => ({
      key: palette.id,
      look: { design: "poster" as const, palette: palette.id },
      label: language === "en" ? palette.nameEn : palette.name,
      colors: palette.grounds.slice(0, 5),
    })),
    { key: "canvas", look: { design: "canvas" }, label: t("Leinwand"), colors: ["#ffffff", site.surface, site.brand] },
    { key: "classic", look: { design: "classic" }, label: t("Klassisch"), colors: [night, site.brand] },
  ];
  const now = value.design === "poster" ? (value.palette ?? looks.all[0]?.id) : value.design;
  const at = Math.max(
    0,
    choices.findIndex(choice => choice.key === now),
  );
  // "Klassisch" is made for the dark stage, the others begin in the light.
  const pick = (index: number) =>
    onChange({
      ...choices[index].look,
      mode: choices[index].key === "classic" ? "dark" : value.design === "classic" ? "light" : value.mode,
    });
  return (
    <div className={styles.look} data-help="presentation-look">
      <span className="cms-label" id="presentation-look">
        {t("Aussehen")}
      </span>
      <div
        className={styles.looks}
        role="radiogroup"
        aria-labelledby="presentation-look"
        onKeyDown={event => {
          const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
          if (!step) return;
          event.preventDefault();
          const next = (at + step + choices.length) % choices.length;
          pick(next);
          event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
        }}
      >
        {choices.map(({ key, label, colors }, index) => (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={index === at}
            tabIndex={index === at ? 0 : -1}
            data-look={key}
            onClick={() => pick(index)}
          >
            <span aria-hidden="true">
              {colors.map((color, place) => (
                <i key={place} style={{ background: color }} />
              ))}
            </span>
            {label}
          </button>
        ))}
      </div>
      <div className="cms-segmented" role="radiogroup" aria-label={t("Hell oder dunkel")}>
        {(["light", "dark"] as const).map(mode => (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={value.mode === mode}
            data-mode={mode}
            onClick={() => onChange({ ...value, mode })}
          >
            {mode === "light" ? t("Hell") : t("Dunkel")}
          </button>
        ))}
      </div>
    </div>
  );
}
