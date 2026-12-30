import type { SectionType } from "@/lib/types";

/**
 * Sections that say the same in different designs. Designs 6–8 draw each family once, so a website keeps all of its
 * sections when it changes from one of the designs 1–5.
 */
const families: Partial<Record<SectionType, SectionType>> = {
  "showcase-hero": "hero",
  "editorial-hero": "hero",
  "cinematic-hero": "hero",
  "noir-hero": "hero",
  "navy-hero": "hero",
  "service-explorer": "services",
  "focus-finder": "services",
  "case-deck": "services",
  "navy-service-tabs": "services",
  "portrait-mosaic": "team",
  "portrait-rail": "team",
  "people-index": "team",
  "navy-people": "team",
  "editorial-statement": "statement",
  "kinetic-statement": "statement",
  "noir-manifesto": "statement",
  "contact-poster": "cta",
  "contact-dock": "cta",
  "noir-contact": "cta",
  "navy-contact": "contact",
  "navy-process": "steps",
  "stacked-panels": "steps",
  "navy-bento": "cards",
  "editorial-gallery": "gallery",
  "image-curtain": "gallery",
};
export const familyOf = (type: SectionType): SectionType => families[type] ?? type;
