import type { ReactNode } from "react";
import type { ContentItem, Section, SectionType, SiteConfig } from "@/lib/types";
import type { SiteViewProps } from "../site-view";

export interface VariantSiteProps extends SiteViewProps {
  fallback: (section: Section) => ReactNode;
}

/** Designs 6–8 */
export interface ModernSiteProps extends VariantSiteProps {
  /** The shared renderer with the markup of a related type (variants/kit/families.ts). */
  renderAs: (section: Section, as: SectionType) => ReactNode;
}

export interface VariantSectionProps {
  section: Section;
  site: SiteConfig;
  editable?: boolean;
  selected?: boolean;
  onSelect?: () => void;
  onChange?: (section: Section) => void;
  /** Genuine people from the current page, available for the visual opening. */
  portraits?: ContentItem[];
  topics?: ContentItem[];
}
