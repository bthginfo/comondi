"use client";

import { useId, useState } from "react";
import { Focus, Scan } from "lucide-react";
import { EditableImage } from "@/components/site/editable";
import type { ProjectHeroArtProps } from "@/components/site/project-hero-art-props";
import type { ImageValue } from "@/lib/types";

type Plate = { id: string; title: string; image: ImageValue };

function OpticalViews({ plates, english, editable }: { plates: Plate[]; english: boolean; editable: boolean }) {
  const [selectedId, setSelectedId] = useState("");
  const regionId = useId();
  const selected = plates.findIndex(plate => plate.id === selectedId);
  const active = editable ? 0 : Math.max(0, selected);
  const photo = plates[active];
  const detail = active > 0;
  return (
    <>
      <div id={regionId} className="tw-optical-field" data-detail={detail || undefined}>
        {detail && (
          <div key={photo.id + photo.image.src} className="tw-optical-window">
            <EditableImage image={photo.image} className="tw-optical-sample" />
          </div>
        )}
        <span className="tw-sight-corner tw-sight-start" aria-hidden="true" />
        <span className="tw-sight-corner tw-sight-end" aria-hidden="true" />
      </div>
      <div className="tw-optics" data-editing={editable || undefined}>
        <div
          className="tw-optics-options"
          role="group"
          aria-label={english ? "Inspect the object" : "Objekt untersuchen"}
        >
          {plates.map((plate, index) => (
            <button
              key={plate.id}
              type="button"
              disabled={editable}
              aria-controls={regionId}
              aria-pressed={index === active}
              onClick={() => setSelectedId(plate.id)}
            >
              {index === 0 ? <Scan size={15} aria-hidden="true" /> : <Focus size={15} aria-hidden="true" />}
              {plate.title}
            </button>
          ))}
        </div>
        <span className="tw-plate-count" aria-hidden="true">
          {String(active + 1).padStart(2, "0")} / {String(plates.length).padStart(2, "0")}
        </span>
        <span className="ws-visual-sr-only" role="status" aria-atomic="true">
          {photo.title}. {photo.image.alt}
        </span>
      </div>
    </>
  );
}

export function ProjectHeroArt({ section, language, editable, pageSections }: ProjectHeroArtProps) {
  const cover = section.id === "tonwerk-auftakt";
  if ((!cover && section.id !== "eisenrand-werkblatt") || !section.content.image?.src) return null;
  const source = pageSections.find(entry => entry.visible && entry.id === (cover ? "werkansichten" : "werkdetails"));
  if (!source) return null;
  const english = language === "en";
  const samples: Plate[] = cover
    ? (source.content.items || []).flatMap(item =>
        item.image?.src && item.title && item.id !== "eisenrand-form"
          ? [{ id: item.id, title: item.title, image: item.image }]
          : [],
      )
    : (source.content.images || []).flatMap((image, index) =>
        image.src
          ? [
              {
                id: "image-" + index,
                title: image.caption || (english ? "Detail " : "Ausschnitt ") + (index + 1),
                image,
              },
            ]
          : [],
      );
  if (!samples.length) return null;
  const plates = [
    { id: "overview", title: english ? "Full view" : "Gesamt", image: section.content.image },
    ...samples.slice(0, 2),
  ];
  return (
    <OpticalViews key={section.id + section.content.image.src} plates={plates} english={english} editable={editable} />
  );
}
