import { placeholderImage } from "../motif/images.mjs";
import type { SectionContent } from "../types";

export function createScrollStoryContent(): SectionContent {
  return {
    heading: "Deine Geschichte in Bildern.",
    items: [
      {
        id: crypto.randomUUID(),
        title: "Dein erster Moment.",
        text: "Erzähle, was Menschen hier entdecken können.",
        image: placeholderImage("landscape", "Eigenes Story-Bild ergänzen"),
      },
      {
        id: crypto.randomUUID(),
        title: "Dein nächster Schritt.",
        text: "Zeige einen weiteren Blick auf deine Arbeit.",
        image: placeholderImage("sand", "Eigenes Story-Bild ergänzen"),
      },
      {
        id: crypto.randomUUID(),
        title: "Deine Einladung.",
        text: "Mach den nächsten sinnvollen Schritt leicht.",
        image: placeholderImage("thread", "Eigenes Story-Bild ergänzen"),
      },
    ],
  };
}
