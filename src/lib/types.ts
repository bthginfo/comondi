import type { ProductGroup, TaxRule, ShippingZone } from "./commerce/pricing";
import type { RouteTemplateKey } from "./route-template-keys";
import type { RouteTemplate } from "./route-templates";
import type { MenuPlacement, RestaurantMenu } from "./restaurant-menu/model";
import type { ReservationLayout, ReservationsModule } from "./reservations/model";
import type { CmsAppearance } from "./cms-typefaces";
export const SECTION_TYPES = [
  "comondi-hero",
  "comondi-proof",
  "comondi-intro",
  "comondi-worlds",
  "comondi-process",
  "comondi-culture",
  "comondi-cta",
  "comondi-inner",
  "comondi-team",
  "comondi-contact",
  "comondi-faq",
  "comondi-articles",
  "comondi-legal",
  "comondi-map",
  "comondi-pairs",
  "comondi-formats",
  "comondi-planet-hero",
  "comondi-questions",
  "comondi-service-work",
  "comondi-related",
  "comondi-next",
  "comondi-route",
  "comondi-terms",
  "comondi-portraits",
  "comondi-values",
  "comondi-constellation",
  "comondi-places",
  "comondi-magazine",
  "comondi-article",
  "comondi-after",
  "restaurant-menu",
  "reservation",
  "newsletter-signup",
  "newsletter-showcase",
  "assistant-showcase",
  "hero",
  "showcase-hero",
  "scroll-story",
  "scene-sequence",
  "workflow-demo",
  "project-stage",
  "project-index",
  "affiliate-links",
  "editorial-index",
  "statement",
  "services",
  "team",
  "split",
  "contact",
  "faq",
  "steps",
  "stats",
  "gallery",
  "richtext",
  "cta",
  "cards",
  "list",
  "downloads",
  "quote",
  "logos",
  "video",
  "map",
  "divider",
  "timeline",
  "accordion",
  "notice",
  "announcement",
  "comparison",
  "columns",
  "opening-hours",
  "editorial-hero",
  "portrait-mosaic",
  "service-explorer",
  "editorial-statement",
  "contact-poster",
  "editorial-gallery",
  "cinematic-hero",
  "motion-story",
  "scroll-3d",
  "focus-finder",
  "portrait-rail",
  "stacked-panels",
  "kinetic-statement",
  "contact-dock",
  "blog-cards",
  "blog-editorial",
  "blog-list",
  "noir-hero",
  "case-deck",
  "people-index",
  "image-curtain",
  "noir-manifesto",
  "noir-contact",
  "navy-hero",
  "navy-bento",
  "navy-service-tabs",
  "navy-people",
  "navy-process",
  "navy-contact",
  "creator-hero",
  "creator-social",
  "creator-shop",
  "creator-tools",
  "creator-hero-stack",
  "creator-media-kit",
  "creator-links",
  "creator-demo",
  "creator-remix",
  "creator-engagement",
  "creator-journey",
  "creator-lens",
  "creator-orbit",
  "creator-scroll-story",
] as const;
export const CREATOR_REMIX_MODULES = ["content", "community", "shop", "kit"] as const;
export type CreatorRemixModule = (typeof CREATOR_REMIX_MODULES)[number];
export const CREATOR_TOOLS = ["planner", "campaign", "merch", "publishing"] as const;
export type CreatorTool = (typeof CREATOR_TOOLS)[number];
export type DesignVariant = 1 | 2 | 3 | 4 | 5;
export type SectionType = (typeof SECTION_TYPES)[number];
export type ImagePosition =
  "0% 0%" | "50% 0%" | "100% 0%" | "0% 50%" | "50% 50%" | "100% 50%" | "0% 100%" | "50% 100%" | "100% 100%";
/** `original`: the public page delivers this picture from its own file only, without narrower versions (src/lib/responsive-image.ts). */
export interface ImageValue {
  srcSet?: string;
  sizes?: string;
  width?: number;
  height?: number;
  original?: boolean;
  src: string;
  alt: string;
  position: ImagePosition;
  caption?: string;
}
export type CreatorHeroPreset =
  "gaming" | "beauty" | "fitness" | "food" | "travel" | "fashion" | "music" | "tech" | "lifestyle" | "art";
export type CreatorPlatform = "instagram" | "tiktok" | "youtube" | "twitch" | "spotify" | "discord";
export interface CommerceProduct {
  id: string;
  slug: string;
  title: string;
  description: string;
  titleEn?: string;
  descriptionEn?: string;
  sample?: boolean;
  kind: "physical" | "digital" | "service";
  groupId?: string;
  taxRuleId?: string;
  priceCents: number;
  image?: ImageValue;
  variants?: string[];
  stock?: number;
  active: boolean;
}
export interface SiteModules {
  consultations?: { enabled: boolean };
  restaurantMenu?: RestaurantMenu;
  reservations?: ReservationsModule;
  creator?: { enabled: boolean; surface: "marketing" | "profile"; demoBasePath: string };
  commerce?: {
    enabled: boolean;
    consumerSales?: boolean;
    currency: "EUR";
    shippingCents: number;
    freeShippingAboveCents?: number;
    products: CommerceProduct[];
    productGroups?: ProductGroup[];
    taxRules?: TaxRule[];
    shippingZones?: ShippingZone[];
  };
  socialStudio?: { enabled: boolean };
  presentationStudio?: { enabled: boolean };
  coachStudio?: { enabled: boolean };
  clubManagement?: { enabled: boolean; timeZone?: string };
  scroll3d?: { enabled: boolean };
  aiAssistant?: { enabled: boolean };
  socialPublishing?: { enabled: boolean };
  proposals?: { enabled: boolean };
}
export interface CreatorLensPreset {
  x: number;
  y: number;
  radius: number;
}
export interface Scroll3dChapterDesign {
  start?: number;
  layout?: "art-left" | "art-right" | "focus";
  background?: string;
  textColor?: string;
}
export interface ContentItem {
  appearance?: CmsAppearance;
  scroll3d?: Scroll3dChapterDesign;
  creatorTool?: CreatorTool;
  lens?: CreatorLensPreset;
  remixModule?: CreatorRemixModule;
  remixSelection?: CreatorRemixModule[];
  platform?: CreatorPlatform;
  mediaUrl?: string;
  poster?: ImageValue;
  format?: "photo" | "carousel" | "reel" | "video" | "live" | "audio" | "community";
  placeholder?: boolean;
  productId?: string;
  id: string;
  title: string;
  text: string;
  image?: ImageValue;
  icon?: string;
  href?: string;
  label?: string;
  meta?: string;
  email?: string;
  phone?: string;
  tags?: string[];
  details?: string[];
}
export interface ContactFormCopy {
  nameLabel?: string;
  subjectLabel?: string;
  messageLabel?: string;
  messagePlaceholder?: string;
  submitLabel?: string;
  successHeading?: string;
  successText?: string;
  helpText?: string;
}
export interface SectionContent {
  restaurantMenu?: MenuPlacement;
  reservation?: { layout: ReservationLayout };
  clubFixtures?: import("./club/fixtures").ClubFixtureSource;
  creatorPartnership?: boolean;
  blogFeed?: { limit?: number; archiveLink?: boolean };
  searchTerm?: string;
  form?: ContactFormCopy;
  newsletterGroupId?: string;
  heading: string;
  subheading?: string;
  text?: string;
  image?: ImageValue;
  images?: ImageValue[];
  items?: ContentItem[];
  primaryLabel?: string;
  primaryHref?: string;
  secondaryLabel?: string;
  secondaryHref?: string;
  quote?: string;
  attribution?: string;
  videoUrl?: string;
  motionModel?: string;
  mapAddress?: string;
  caption?: string;
}
export interface SectionDesign extends CmsAppearance {
  creatorHero?: CreatorHeroPreset;
  /** co:mondi service pages: planet of the opening and motif of the service diagram. */
  comondiPlanet?: "jupiter" | "neptune" | "saturn" | "moon";
  heroLayout?: "auto" | "panorama" | "split" | "portrait" | "compact" | "bento";
  scroll3dLength?: number;
  scroll3dPlayback?: "scroll" | "loop";
  motionText?: boolean;
  motionTrigger?: "loop" | "scroll";
  motionEffect?: "glaze" | "assembly" | "studio";
  theme: "light" | "dark" | "accent" | "soft";
  background?: string;
  textColor?: string;
  accentColor?: string;
  headingFont: "display" | "sans";
  fontScale: number;
  radius: number;
  border: number;
  spacing: "compact" | "normal" | "airy";
  width: "normal" | "wide" | "full";
  imageSide: "left" | "right";
  columns: 2 | 3 | 4;
  animation: "none" | "reveal" | "parallax";
  align: "left" | "center";
}
export interface Section {
  id: string;
  type: SectionType;
  name: string;
  visible: boolean;
  anchor?: string;
  content: SectionContent;
  design: SectionDesign;
}
/** Own texts for shared links (Open Graph, Twitter). Present = own mode; an empty field uses the search text. */
export interface ShareTexts {
  title?: string;
  description?: string;
}
export interface PageContent {
  id: string;
  slug: string;
  title: string;
  locale: string;
  translationKey?: string;
  seo: { title: string; description: string; image?: string; noindex?: boolean; share?: ShareTexts };
  sections: Section[];
}
export interface NavItem {
  label: string;
  href: string;
}
export interface FooterColumn {
  id: string;
  title: string;
  links: NavItem[];
}
export interface FooterConfig {
  brandText: string;
  ctaLabel: string;
  ctaHref: string;
  addressHeading: string;
  contactHeading: string;
  navigationHeading: string;
  copyright: string;
  showAddress: boolean;
  showContact: boolean;
  showHours: boolean;
  showCookieSettings: boolean;
  showBackToTop: boolean;
  columns: FooterColumn[];
  legalLinks: NavItem[];
}
export interface BlogConfig {
  enabled: boolean;
  title: string;
  description: string;
  slug: string;
  layout: "cards" | "editorial" | "list";
  showInNavigation: boolean;
  navLabel: string;
}
export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  author: string;
  date: string;
  updatedAt: string;
  status: "draft" | "published";
  cover?: ImageValue;
  sections: Section[];
  seo: { title: string; description: string; image?: string; noindex?: boolean; share?: ShareTexts };
}
export interface ColorPalette {
  primary: string;
  accent: string;
  background: string;
  text: string;
  surface: string;
  border: string;
}
export type SiteLanguage = "de" | "en";
export interface LocalizedSiteCopy {
  tagline: string;
  navigation: NavItem[];
  footerText: string;
  openingHours: { day: string; hours: string }[];
  footer?: FooterConfig;
  consent?: { title: string; text: string };
}
export interface ComondiMotionSettings {
  enabled: boolean;
  background: boolean;
  planetScroll: boolean;
  /** Kosmos only: the opening becomes a pinned scroll journey that flies to each service world. Missing means on. */
  heroJourney?: boolean;
  textReveal: boolean;
  interactionFeedback: boolean;
  intensity: number;
  speed: number;
  parallaxStrength: number;
  revealDuration: number;
  starDensity: "sparse" | "balanced" | "dense";
  /** Which co:mondi design the site shows by default (names and short notes: src/lib/comondi-designs.ts). */
  design?: ComondiDesign;
}
export type ComondiDesign = "kosmos" | "atlas" | "gipfel" | "miniwelten" | "kugelbahn";
export interface LiquidGlassSettings {
  enabled: boolean;
  background: "aurora" | "space" | "none";
  intensity: number;
  speed: number;
  depth: number;
  reveal: boolean;
  feedback: boolean;
  revealDuration: number;
}
/** Site-wide style choices from the CMS design area (1.47). All optional; absent means the design's own default. */
export interface SiteStyleSettings {
  headingFont?: import("./cms-typefaces").CmsTypeface;
  bodyFont?: import("./cms-typefaces").CmsTypeface;
  typeScale?: "compact" | "balanced" | "generous";
  buttonShape?: "rounded" | "pill" | "square";
  density?: "compact" | "balanced" | "airy";
  imageStyle?: "natural" | "rounded" | "framed";
  logo?: { url: string; alt: string; showName?: boolean };
  /** The brand colour the palette proposals were derived from. */
  brandColor?: string;
  paletteStyle?: "clear" | "soft" | "vivid" | "dark";
}
export interface SiteConfig {
  comondiMotion?: ComondiMotionSettings;
  defaultAdminLanguage?: SiteLanguage;
  defaultWebsiteLanguage?: SiteLanguage;
  locales?: { en?: LocalizedSiteCopy };
  modules?: SiteModules;
  name: string;
  legalName: string;
  tagline: string;
  phone: string;
  email: string;
  fax: string;
  address: string;
  city: string;
  postalCode: string;
  navigation: NavItem[];
  footerText: string;
  openingHours: { day: string; hours: string }[];
  theme: {
    primary: string;
    accent: string;
    background: string;
    radius: number;
    font: "manrope" | "dm-sans";
    aesthetic?: "standard" | "liquid-glass" | "photo-atlas";
    glass?: LiquidGlassSettings;
    presentation?: "services" | "portfolio" | "consulting" | "editorial";
    palettes?: Partial<Record<DesignVariant, ColorPalette>>;
  } & SiteStyleSettings;
  designVariant?: DesignVariant;
  consent: {
    enabled: boolean;
    title: string;
    text: string;
    english?: import("./consent/model").ConsentBannerCopy;
    scripts?: import("./consent/model").ConsentScript[];
  };
  analytics: { googleId: string; matomoUrl: string; matomoSiteId: string };
  footer?: FooterConfig;
  blog?: BlogConfig;
  /** Website-wide search and sharing defaults. `shareImage`: preview image for pages without their own. */
  seo?: { shareImage?: string };
}
export interface WebsiteContent {
  version: 1;
  config: SiteConfig;
  pages: PageContent[];
  posts?: BlogPost[];
  templates?: Partial<Record<RouteTemplateKey, RouteTemplate>>;
}
export interface Revision {
  id: string;
  createdAt: string;
  label: string;
  content?: WebsiteContent;
}
export interface CmsState {
  draft: WebsiteContent;
  published: WebsiteContent;
  updatedAt: string;
  publishedAt: string | null;
  revision: number;
  revisions: Revision[];
}
export interface MediaAsset {
  id: string;
  url: string;
  name: string;
  alt: string;
  type: string;
  size: number;
  createdAt: string;
  position: ImagePosition;
  width?: number;
  height?: number;
}
export interface Inquiry {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  createdAt: string;
  status: "new" | "in-progress" | "done" | "spam";
  note: string;
  consentAt?: string;
  kind?: "withdrawal" | "partnership";
  proposal?: import("./proposals/model").ProposalView;
  emailStatus: "pending" | "sent" | "failed" | "not-configured";
  /** Set when the overview carries a shortened message. */ messageLength?: number;
}
export interface SmtpSettings {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  password?: string;
  passwordSet?: boolean;
  from: string;
  to: string;
  enabled: boolean;
}
export interface EmailTemplates {
  orderSubject?: string;
  orderBody?: string;
  refundSubject?: string;
  refundBody?: string;
  contactSubject?: string;
  contactBody?: string;
  partialRefundSubject?: string;
  partialRefundBody?: string;
}
export interface SiteSettings {
  emailTemplates?: EmailTemplates;
  smtp: SmtpSettings;
  retentionDays: number;
  onboardingComplete: boolean;
  siteUrl: string;
  storageRegion: string;
  databaseRegion: string;
}
export interface SystemStatus {
  database: boolean;
  blob: boolean;
  smtp: boolean;
  region: string;
  mode: "production" | "development";
  initialized: boolean;
  launchIssues?: string[];
}
export interface AdminBootstrap {
  state: CmsState;
  settings: SiteSettings;
  media: MediaAsset[];
  inquiries: Inquiry[];
  account?: { role: import("./auth-session").StaffRole; name?: string; login?: string };
  system: SystemStatus;
}
