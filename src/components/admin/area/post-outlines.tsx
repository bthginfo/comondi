"use client";

import { pictureBlock, type WritingTools } from "@/lib/post-writing";
import { createSection } from "@/lib/section-library";
import type { Section } from "@/lib/types";
import type { AdminTranslator } from "@/lib/admin-i18n/locale";
import { useAdminLanguage } from "../admin-language";
import { newId } from "../admin-ui";
import styles from "./post-outlines.module.css";

export const postTools: WritingTools = {
  id: newId,
  section: type => ({ ...createSection(type), content: { heading: "" } }),
};

type Outline = { id: string; title: string; parts: (string | null)[] };
/** Three ways to begin. Only headings, no invented words; `null` is the place for a picture. */
const outlinesFor = (t: AdminTranslator): Outline[] => [
  {
    id: "question",
    title: t("Eine häufige Frage beantworten"),
    parts: [t("Die kurze Antwort"), t("Worauf es ankommt"), t("So gehen Sie vor")],
  },
  {
    id: "project",
    title: t("Ein Projekt zeigen"),
    parts: [t("Die Aufgabe"), t("Unser Weg"), null, t("Das Ergebnis")],
  },
  {
    id: "news",
    title: t("Eine Neuigkeit mitteilen"),
    parts: [t("Was ist neu?"), t("Was bedeutet das für Sie?"), t("Ab wann gilt es?")],
  },
];

function outlineSections(outline: Outline): Section[] {
  return outline.parts.map(heading =>
    heading === null
      ? pictureBlock([], postTools)
      : {
          ...postTools.section("richtext"),
          id: newId(),
          content: { heading, text: "" },
        },
  );
}

/** The outlines as small sheets of paper: what stands on them is what the post starts with. */
export function PostOutlines({ onPick }: { onPick: (sections: Section[]) => void }) {
  const { t } = useAdminLanguage();
  return (
    <ul className={styles.outlines}>
      {outlinesFor(t).map(outline => (
        <li key={outline.id}>
          <button type="button" onClick={() => onPick(outlineSections(outline))}>
            <span className={styles.sheet} aria-hidden="true">
              {outline.parts.map((part, index) =>
                part === null ? (
                  <i key={index} data-picture="" />
                ) : (
                  <span key={index}>
                    <b>{part}</b>
                    <i />
                    <i />
                  </span>
                ),
              )}
            </span>
            <span className={styles.name}>{outline.title}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
