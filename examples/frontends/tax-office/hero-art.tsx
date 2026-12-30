"use client";

import { useState } from "react";
import { Check, ClipboardList } from "lucide-react";
import type { ProjectHeroArtProps } from "@/components/site/project-hero-art-props";
import { derivedFrom } from "@/components/site/derived";
import { topicCategories } from "@/lib/people-and-topics";

/**
 * LINDENKONTOR: a checklist card on the entrance photo. Visitors choose their situation and see what to bring to the
 * first meeting. The lists are the "details" of the first topic per category in the topic search on the same page, so
 * the CMS keeps one source; without such topics the card stays away.
 */
export function ProjectHeroArt({ section, pageSections, language, editable }: ProjectHeroArtProps) {
  const [chosen, setChosen] = useState("");
  if (section.id !== "lk-auftakt") return null;
  const source = pageSections.find(entry => entry.visible && entry.type === "topic-search");
  const topics = (source?.content.items ?? []).filter(item => item.meta?.trim() && item.details?.length);
  const categories = topicCategories(topics);
  if (!categories.length) return null;
  const english = language === "en";
  const category = editable || !categories.includes(chosen) ? categories[0] : chosen;
  const topic = topics.find(item => item.meta?.trim() === category)!;
  const documents = topic.details!.slice(0, 4);
  return (
    <div
      className="lk-checklist"
      {...derivedFrom(editable, "Die Liste kommt aus den weiteren Angaben der Themen in der Themen-Suche.", {
        section: source!.id,
      })}
    >
      <p className="lk-checklist-title">
        <ClipboardList size={17} aria-hidden="true" />
        {english ? "What to bring" : "Was Sie mitbringen"}
      </p>
      <div className="lk-checklist-options" role="group" aria-label={english ? "Your situation" : "Ihre Situation"}>
        {categories.map(value => (
          <button
            key={value}
            type="button"
            aria-pressed={value === category}
            disabled={editable}
            onClick={() => setChosen(value)}
          >
            {value}
          </button>
        ))}
      </div>
      <p className="lk-checklist-topic">{topic.title}</p>
      <ul key={category}>
        {documents.map(entry => (
          <li key={entry}>
            <Check size={15} aria-hidden="true" />
            {entry}
          </li>
        ))}
      </ul>
      <span className="ws-visual-sr-only" role="status" aria-atomic="true">
        {category}: {documents.join(", ")}
      </span>
    </div>
  );
}
