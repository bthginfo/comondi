import type {
  FormatId,
  SocialAsset,
  SocialElement,
  SocialProject,
  SocialProjectSummary,
  SocialSlide,
} from "@/lib/social/model";

/** The sheets on the left: what can be put on the page and what belongs to the design. */
export type LibraryId = "templates" | "text" | "shapes" | "images" | "brand" | "layers" | "caption";
/** What a control of the bar opens. */
export type TrayId =
  | "format"
  | "background"
  | "timing"
  | "font"
  | "color"
  | "accent"
  | "stroke"
  | "corners"
  | "crop"
  | "clip"
  | "motion"
  | "position"
  | "logo"
  | "pages";
export type Axis = "left" | "center-x" | "right" | "top" | "center-y" | "bottom";
export const TRAY_ELEMENT_ID = "ss-tray";
export const LIBRARY_ELEMENT_ID = "ss-library";
export const PROPERTIES_ELEMENT_ID = "ss-properties";

/** What the parts of the studio can do with the open design (social-studio.tsx holds the state). */
export interface StudioApi {
  project: SocialProject;
  slide: SocialSlide;
  slideIndex: number;
  selected: SocialElement[];
  selectedIds: string[];
  readonly: boolean;
  format: { id: FormatId; width: number; height: number };
  /** One change of the design. Changes with the same key shortly after each other are one step back. */
  update: (work: (draft: SocialProject) => void, key?: string) => void;
  patchSelected: (patch: Partial<SocialElement>, key?: string) => void;
  patchSlide: (patch: Partial<SocialSlide>) => void;
  patchElement: (id: string, patch: Partial<SocialElement>) => void;
  add: (type: SocialElement["type"], patch?: Partial<SocialElement>) => void;
  select: (ids: string[]) => void;
  edit: (id: string) => void;
  duplicateSelected: () => void;
  removeSelected: () => void;
  reorder: (direction: "front" | "back") => void;
  stepLayer: (id: string, direction: number) => void;
  align: (axis: Axis) => void;
  distribute: () => void;
  fillPage: () => void;
  changeFormat: (format: FormatId) => void;
  toggleKind: () => void;
  copyInFormat: (format: FormatId, reel: boolean) => void;
  replaceMedia: () => void;
}
export interface MediaApi {
  assets: SocialAsset[];
  uploading: boolean;
  /** Percent of a video on its way, 0 while it is checked, null without one. */
  videoProgress: number | null;
  onImage: (logo?: boolean) => void;
  onVideo: () => void;
  onUse: (asset: SocialAsset) => void;
  onLogo: (asset: SocialAsset) => void;
}
/** A saved design as a project with its first page only, for a picture of it. */
export const coverProject = (item: SocialProjectSummary, brand: SocialProject["brand"]): SocialProject => ({
  id: item.id,
  brand: item.brand || { ...brand, name: item.brandName, logoSrc: undefined },
  kind: item.kind,
  title: item.title,
  caption: "",
  tags: item.tags,
  formatId: item.formatId,
  schemaVersion: 1,
  slides: [item.cover],
});
/** One name for the picture of a design in the overview and its page in the workroom, so one grows into the other. */
export const socialTransitionName = (id: string) => "studio-social-" + id.replace(/[^\w-]/g, "-");
