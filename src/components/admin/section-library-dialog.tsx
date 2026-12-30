"use client";

import { useState } from "react";
import type { Section, SectionType, WebsiteContent } from "@/lib/types";
import { useSiteContent } from "./area/site-context";
import { SectionLibrary } from "./editor/library";
import { StageDialog } from "./editor/stage-dialog";
import dialogStyles from "./editor/stage-dialog.module.css";

export {
  CreatorLibraryContext,
  CommerceLibraryContext,
  Scroll3dLibraryContext,
  HospitalityLibraryContext,
} from "./section-library-context";
export { SectionPreview } from "./section-preview";

/**
 * The section library in a window of its own, for places without a page beside it (blocks of a post). The page editor
 * shows the same library in the place of the page (editor/library.tsx).
 *
 * `onSelect` gets the section exactly as the library has shown it: with sentences that say what belongs there and with
 * photos of the website. Taking only its type creates an empty one.
 */
export function SectionLibraryDialog({
  onSelect,
  onClose,
  title,
  blog = false,
  content,
}: {
  onSelect: (type: SectionType, section: Section) => void;
  onClose: () => void;
  title?: string;
  blog?: boolean;
  /** Without it the website comes from the frame of the workspace. */
  content?: WebsiteContent;
}) {
  const site = useSiteContent();
  const website = content ?? site?.content;
  const [phone] = useState(() => typeof window !== "undefined" && window.matchMedia("(max-width: 760px)").matches);
  if (!website) return null;
  return (
    <StageDialog
      labelledBy="section-library-title"
      help="section-library"
      className={dialogStyles.library}
      onClose={onClose}
    >
      <div>
        <SectionLibrary
          content={website}
          blog={blog}
          phone={phone}
          title={title}
          onClose={onClose}
          onInsert={section => onSelect(section.type, section)}
        />
      </div>
    </StageDialog>
  );
}
