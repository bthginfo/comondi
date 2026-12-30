"use client";

import { DraftAddressInput } from "./draft-address-input";
import { CollectionManager } from "./collection-manager";
import { moveCollectionItem } from "@/lib/collection-editing";
import { RestaurantMenuFields } from "./restaurant-menu-fields";
import { HospitalityLibraryContext } from "./section-library-dialog";
import { AppearanceFields } from "./appearance-fields";
import { useAdminLanguage } from "./admin-language";
import { SocialSectionHelp, SocialItemFields } from "./social-source-help";
import { ShopSectionFields, ShopProductField } from "./shop-section-fields";

import { useContext, useEffect, useRef, useState } from "react";
import { TEMPLATE_CONTENT_ID, type RouteTemplateKey } from "@/lib/route-template-keys";
import type {
  CommerceProduct,
  ContentItem,
  MediaAsset,
  Scroll3dChapterDesign,
  Section,
  SectionContent,
  SectionDesign,
  SectionType,
  SiteConfig,
} from "@/lib/types";
import {
  ArrowDown,
  ArrowUp,
  Button,
  Copy,
  EyeOff,
  Field,
  IconButton,
  Input,
  Pencil,
  Plus,
  Select,
  Textarea,
  Toggle,
  Trash2,
  clone,
  newId,
} from "./admin-ui";
import { ImageEditor, MediaPicker, type MediaActions } from "./media-manager";
import { IconPickerField, LibraryIcon } from "./icon-picker";
import { StringListEditor } from "./string-list-editor";
import { sectionCapabilities } from "./section-capabilities";
import { focusSectionText } from "./editor/focus-text";
import { engagementPhotoValue } from "@/lib/creator/engagement";
import { motionStoryModelUrl } from "@/lib/motion-story";
import { JOURNEY_MODES, journeyMode } from "@/lib/creator/journey";

import { ColorField } from "./color-field";
export { ColorField } from "./color-field";
import { CREATOR_HERO_PRESETS, CREATOR_PLATFORMS } from "@/lib/creator/types";
import { CREATOR_REMIX_MODULES } from "@/lib/types";
import { remixModuleLabels } from "@/lib/creator/remix";
import { SectionColorEditor } from "./theme-editor";
import { CreatorToolFields } from "./creator-tool-fields";
import { SectionCopyFields, SectionOrigin } from "./section-copy-fields";
import { comondiSectionGuides, isComondiSection } from "@/lib/comondi-sections";
import { ComondiItemFields, ComondiTexts, PlanetChoice } from "./comondi-section-fields";
import { SiteInteractionContext } from "@/components/site/editable";
import { isolatedMediaUrl } from "@/lib/isolated-media";
import { useSiteContent } from "./area/site-context";
import { sectionWorlds } from "./editor/colour-tools";
import { WorldChoice } from "./editor/colours";
import { Block, ButtonFields, Line, Looks, More } from "./editor/fields";
import styles from "./editor/inspector.module.css";

type InspectorProps = {
  settingsRequest?: { tab: "content" | "design"; itemId?: string };
  usedAnchors?: string[];
  /** Why the anchor stays as it is, for people who may not change the menu that leads here. */
  anchorLock?: string;
  templateSlot?: RouteTemplateKey;
  products?: CommerceProduct[];
  clubEnabled?: boolean;
  /** The settings of the website, for its own colours; without them the frame's draft is asked. */
  site?: SiteConfig;
  section: Section;
  onChange: (section: Section) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  media: MediaAsset[];
  onUpload: MediaActions["onUpload"];
  selectedItemId?: string;
  onFocusText?: (itemId?: string) => void;
  /** Why the website leaves this section out (sectionHiddenReason in src/lib/blog.ts): the inspector says so first. */
  hiddenReason?: string;
  onOpenPosts?: () => void;
};

function ChapterMotionFields({ item, onChange }: { item: ContentItem; onChange: (item: ContentItem) => void }) {
  const { t } = useAdminLanguage();
  const chapter = item.scroll3d;
  function change<K extends keyof NonNullable<ContentItem["scroll3d"]>>(
    key: K,
    value: NonNullable<ContentItem["scroll3d"]>[K],
  ) {
    onChange({ ...item, scroll3d: { ...chapter, [key]: value } });
  }
  return (
    <details className="cms-details">
      <summary>{t("Kapitelgestaltung")}</summary>
      <Field label={t("Startpunkt im Modell (%)")} hint={t("Leer lassen, um die Kapitel automatisch zu verteilen.")}>
        <Input
          type="number"
          min={1}
          max={99}
          step={1}
          value={chapter?.start ?? ""}
          onChange={event => {
            const value = event.target.valueAsNumber;
            if (Number.isInteger(value) && value >= 1 && value <= 99) change("start", value);
            else if (event.target.value === "") change("start", undefined);
          }}
        />
      </Field>
      <Field label={t("Komposition")}>
        <Select
          value={chapter?.layout ?? ""}
          onChange={event => change("layout", (event.target.value || undefined) as Scroll3dChapterDesign["layout"])}
        >
          <option value="">{t("Wie im Einstieg")}</option>
          <option value="art-left">{t("3D links")}</option>
          <option value="art-right">{t("3D rechts")}</option>
          <option value="focus">{t("3D im Zentrum")}</option>
        </Select>
      </Field>
      <ColorField
        label={t("Kapitelhintergrund")}
        value={chapter?.background}
        optional
        onChange={value => change("background", value)}
      />
      <ColorField
        label={t("Kapiteltextfarbe")}
        value={chapter?.textColor}
        optional
        onChange={value => change("textColor", value)}
      />
    </details>
  );
}

const PARTNER_TAGS = ["affiliate", "partner-code", "affiliate-example"];
const SOCIAL_VIEWS = [
  ["home", "Übersicht"],
  ["videos", "Videoinhalte"],
  ["live", "Live und Sendeplan"],
  ["about", "Über den Creator"],
] as const;
const MEDIA_KIT_VIEWS = [
  ["media-kit", "Media-Kit"],
  ["about", "Creator-Profil"],
  ["statement", "Statement"],
  ["drop-story", "Produktgeschichte"],
  ["program", "Programm"],
  ["community", "Community"],
  ["chapters", "Kapitel"],
  ["partnership", "Kooperation"],
] as const;
const CREATOR_WITH_FIELDS = new Set<SectionType>([
  "creator-shop",
  "creator-social",
  "creator-media-kit",
  "creator-hero",
]);
/** In these sections the caption names the view (CreatorFields), so there is no text field for it. */
const CAPTION_IS_VIEW = new Set<SectionType>(["creator-shop", "creator-social", "creator-media-kit"]);
/** Where nobody knows the colours of the website. */
const PLAIN_WORLDS: ReturnType<typeof sectionWorlds> = [
  { value: "light", label: "Hell", ground: "#ffffff", ink: "#16181d" },
  { value: "soft", label: "Sanft", ground: "#eff1f3", ink: "#16181d" },
  { value: "accent", label: "Akzent", ground: "#c9d2dd", ink: "#16181d" },
  { value: "dark", label: "Dunkel", ground: "#16181d", ink: "#ffffff" },
];

/** What is special about the entries of a section. A plain list needs no words. */
function entriesNote({ type, design }: Section, hero: boolean): string | undefined {
  if (type === "comondi-hero")
    return "Einträge mit einem Linkziel erscheinen als kleine Links unter den Knöpfen. Der Eintrag ohne Ziel ist der Hinweis am Planeten.";
  if (hero) return "Je nach Aufbau erscheinen ein oder zwei Porträts. Die Reihenfolge entscheidet, welche.";
  switch (type) {
    case "motion-story":
      return design.motionEffect === "assembly"
        ? "Die ersten zwei Einträge mit Bild bewegen sich mit dem Hauptmotiv. Weitere Einträge erscheinen darunter."
        : design.motionEffect === "glaze"
          ? "Kurze Texte beschreiben die Verwandlung des Hauptmotivs. Zusätzliche Bilder stehen unter der Animation."
          : "Die ersten zwei Einträge mit Bild gehören zur Animation. Die Reihenfolge bestimmt den Ablauf.";
    case "scroll-3d":
      return "Legen Sie die Reihenfolge, den Startpunkt und die Gestaltung der 3D-Kapitel fest.";
    case "showcase-hero":
      return "Jeder Eintrag erscheint als kurzer Beleg unter den Knöpfen: Titel und Symbol, zum Beispiel „Feste Ansprechperson“.";
    case "project-index":
      return "Das erste Projekt mit Bild wird hervorgehoben, wenn alle Projekte angezeigt werden.";
    case "creator-journey":
      return "Jeder Eintrag ist ein Content-Weg. Titel benennt die Auswahl, Beschreibung erklärt Ihre Leistung, Zusatzzeile ist die Website-Überschrift und die Linkbeschriftung die lokale Beispielaktion. Die weiteren Angaben sowie alle sichtbaren Vorschautexte bleiben direkt bearbeitbar. Der Link des Eintrags führt zur echten Kontaktanfrage.";
    case "creator-remix":
      return "Die vier Bausteine bestimmen die Live-Vorschau. Weitere Einträge mit einer Beispielauswahl bilden die Start-Mixe. Vorschautexte und Bedienung bearbeiten Sie in den weiteren Angaben als Schlüssel|Text.";
    default:
      return undefined;
  }
}

function ItemFields({
  item,
  index,
  onChange,
  media,
  onUpload,
  supportsImage,
  supportsIcon,
  supportsTool,
  toolTemplates,
  socialExample = false,
  shopExample = false,
  motionStory = false,
  scroll3d = false,
  projectIndex = false,
  topicSearch = false,
  affiliateLinks = false,
  products = [],
}: {
  projectIndex?: boolean;
  topicSearch?: boolean;
  affiliateLinks?: boolean;
  motionStory?: boolean;
  scroll3d?: boolean;
  socialExample?: boolean;
  shopExample?: boolean;
  products?: CommerceProduct[];
  item: ContentItem;
  index: number;
  onChange: (item: ContentItem) => void;
  media: MediaAsset[];
  onUpload: MediaActions["onUpload"];
  supportsImage: boolean;
  supportsIcon: boolean;
  supportsTool?: boolean;
  toolTemplates?: ContentItem[];
}) {
  const { t: adminText } = useAdminLanguage();
  const words = (
    <StringListEditor
      label={adminText(topicSearch ? "Suchbegriffe und Synonyme" : "Schwerpunkte & Schlagwörter")}
      itemLabel={adminText("Begriff")}
      values={item.tags || []}
      onChange={tags => onChange({ ...item, tags })}
      placeholder={adminText(topicSearch ? "Ein Wort, das Besucher suchen" : "Ein einzelner Begriff")}
    />
  );
  return (
    <>
      <Field label={adminText("Überschrift")}>
        <Line data-collection-title="" value={item.title} onText={title => onChange({ ...item, title })} />
      </Field>
      <Field label={adminText("Beschreibung")}>
        <Textarea value={item.text} rows={3} onChange={event => onChange({ ...item, text: event.target.value })} />
      </Field>
      {scroll3d && <ChapterMotionFields item={item} onChange={onChange} />}
      {supportsTool && !item.tags?.includes("ui") && (
        <CreatorToolFields item={item} templates={toolTemplates} onChange={onChange} />
      )}
      {!socialExample && (supportsIcon || item.icon) && (
        <IconPickerField value={item.icon} onChange={icon => onChange({ ...item, icon: icon || "none" })} />
      )}
      {(supportsImage || item.image) && (
        <ImageEditor
          value={item.image}
          onChange={image => onChange({ ...item, image })}
          media={media}
          onUpload={onUpload}
          label={motionStory ? adminText("Szenenbild") : adminText("Bild des Eintrags")}
        />
      )}
      {!motionStory && (
        <>
          {socialExample ? (
            <SocialItemFields item={item} onChange={onChange} />
          ) : (
            (item.platform || item.placeholder !== undefined) && (
              <>
                <Field label={adminText("Plattform")}>
                  <Select
                    value={item.platform || "youtube"}
                    onChange={e => onChange({ ...item, platform: e.target.value as ContentItem["platform"] })}
                  >
                    {CREATOR_PLATFORMS.map(p => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={adminText("Eigenes Video / Audio")}>
                  <Input value={item.mediaUrl || ""} onChange={e => onChange({ ...item, mediaUrl: e.target.value })} />
                </Field>
                <Field label={adminText("Medienformat")}>
                  <Select
                    value={item.format || "photo"}
                    onChange={e => onChange({ ...item, format: e.target.value as ContentItem["format"] })}
                  >
                    {["photo", "carousel", "reel", "video", "live", "audio", "community"].map(p => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Toggle
                  label={adminText("Als Platzhalter kennzeichnen")}
                  checked={Boolean(item.placeholder)}
                  onChange={placeholder => onChange({ ...item, placeholder })}
                />
              </>
            )
          )}
          {(shopExample || item.productId !== undefined) && (
            <ShopProductField
              value={item.productId ?? ""}
              products={products}
              onChange={productId => onChange({ ...item, productId })}
            />
          )}
          {item.tags?.includes("journey") && (
            <Field label={adminText("Art dieses Content-Wegs")}>
              <Select
                value={journeyMode(item)}
                onChange={event =>
                  onChange({
                    ...item,
                    tags: [
                      ...(item.tags || []).filter(tag => !(JOURNEY_MODES as readonly string[]).includes(tag)),
                      event.target.value,
                    ],
                  })
                }
              >
                <option value="event">{adminText("Live und Anmeldung")}</option>
                <option value="shop">{adminText("Produkte und Shop")}</option>
                <option value="kit">{adminText("Media-Kit und Anfrage")}</option>
              </Select>
            </Field>
          )}
          {item.remixModule !== undefined && (
            <Field
              label={adminText("Baustein dieser Vorschau")}
              hint={adminText("Pro Abschnitt jeden Baustein nur einmal verwenden.")}
            >
              <Select
                value={item.remixModule}
                onChange={event => onChange({ ...item, remixModule: event.target.value as ContentItem["remixModule"] })}
              >
                {CREATOR_REMIX_MODULES.map(key => (
                  <option key={key} value={key}>
                    {adminText(remixModuleLabels[key])}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          {item.remixSelection !== undefined && (
            <div className="cms-inspector-group">
              <h3>{adminText("Bausteine dieser Beispielauswahl")}</h3>
              {CREATOR_REMIX_MODULES.map(key => (
                <Toggle
                  key={key}
                  label={adminText(remixModuleLabels[key])}
                  checked={item.remixSelection!.includes(key)}
                  onChange={checked =>
                    onChange({
                      ...item,
                      remixSelection: checked
                        ? [...item.remixSelection!, key]
                        : item.remixSelection!.filter(value => value !== key),
                    })
                  }
                />
              ))}
            </div>
          )}
          {item.lens && (
            <div className="cms-inspector-group">
              <h3>{adminText("Bildportal")}</h3>
              {(["x", "y", "radius"] as const).map(key => (
                <Field
                  key={key}
                  label={`${adminText({ x: "Waagerechte Position", y: "Senkrechte Position", radius: "Größe" }[key])} · ${item.lens![key]} %`}
                >
                  <input
                    type="range"
                    className="cms-range"
                    min={key === "radius" ? 8 : 0}
                    max="100"
                    step="1"
                    value={item.lens![key]}
                    onChange={event =>
                      onChange({ ...item, lens: { ...item.lens!, [key]: Number(event.target.value) } })
                    }
                  />
                </Field>
              ))}
            </div>
          )}
          <Field
            label={adminText(projectIndex || topicSearch ? "Kategorie" : "Zusatzzeile")}
            hint={adminText(
              projectIndex || topicSearch
                ? "Einträge mit derselben Kategorie erscheinen unter einem Filter."
                : "Zum Beispiel Berufsbezeichnung, Zeitraum oder Dateiformat.",
            )}
          >
            <Input value={item.meta || ""} onChange={event => onChange({ ...item, meta: event.target.value })} />
          </Field>
          {(!socialExample || item.platform === "discord") && (
            <ButtonFields
              title={adminText("Link")}
              text={item.label || ""}
              textLabel={adminText("Text des Links")}
              onText={label => onChange({ ...item, label })}
              allowEmpty
              href={item.href}
              target={socialExample ? undefined : adminText("Linkziel für Eintrag {p1}", { p1: String(index + 1) })}
              onHref={href => onChange({ ...item, href })}
            />
          )}
          {affiliateLinks && (
            <Field label={adminText("Partnerkennzeichnung")}>
              <Select
                value={item.tags?.find(tag => PARTNER_TAGS.includes(tag)) ?? ""}
                onChange={event =>
                  onChange({
                    ...item,
                    tags: [
                      ...(item.tags ?? []).filter(tag => !PARTNER_TAGS.includes(tag)),
                      ...(event.target.value ? [event.target.value] : []),
                    ],
                  })
                }
              >
                <option value="">{adminText("Redaktioneller Link")}</option>
                <option value="affiliate">{adminText("Werbung · Affiliate-Link")}</option>
                <option value="partner-code">{adminText("Werbung · Rabattcode")}</option>
                <option value="affiliate-example">{adminText("Muster-Partnerlink")}</option>
              </Select>
            </Field>
          )}
          {topicSearch && words}
          <More
            label={adminText("Mehr zu diesem Eintrag")}
            open={Boolean(item.email || item.phone || item.details?.length)}
          >
            {!socialExample && (
              <>
                <Field label={adminText("E-Mail-Adresse")}>
                  <Input
                    type="email"
                    value={item.email || ""}
                    onChange={event => onChange({ ...item, email: event.target.value })}
                  />
                </Field>
                <Field label={adminText("Telefonnummer")}>
                  <Input
                    type="tel"
                    value={item.phone || ""}
                    onChange={event => onChange({ ...item, phone: event.target.value })}
                  />
                </Field>
              </>
            )}
            {!topicSearch && words}
            <StringListEditor
              label={adminText("Liste mit weiteren Angaben")}
              itemLabel={adminText("Listenpunkt")}
              values={item.details || []}
              onChange={details => onChange({ ...item, details })}
              placeholder={adminText("Ein einzelner Listenpunkt")}
            />
            {!socialExample && (
              <AppearanceFields
                item
                value={item.appearance}
                onChange={appearance => onChange({ ...item, appearance })}
              />
            )}
          </More>
        </>
      )}
    </>
  );
}

const creatorHeroLabels: Record<(typeof CREATOR_HERO_PRESETS)[number], string> = {
  gaming: "Gaming",
  beauty: "Beauty",
  fitness: "Fitness",
  food: "Essen & Kochen",
  travel: "Reisen",
  fashion: "Mode",
  music: "Musik",
  tech: "Technik",
  lifestyle: "Lifestyle",
  art: "Kunst",
};

/** Fields of the ready-made creator sections: what they show at all comes before their texts. */
function CreatorFields({
  section,
  products,
  onChange,
}: {
  section: Section;
  products: CommerceProduct[];
  onChange: (section: Section) => void;
}) {
  const { t: adminText } = useAdminLanguage();
  const view = (options: readonly (readonly [value: string, label: string])[], fallback: string) => (
    <Field label={adminText("Darstellung")}>
      <Select
        value={section.content.caption || fallback}
        onChange={event => onChange({ ...section, content: { ...section.content, caption: event.target.value } })}
      >
        {options.map(([value, label]) => (
          <option key={value} value={value}>
            {adminText(label)}
          </option>
        ))}
      </Select>
    </Field>
  );
  switch (section.type) {
    case "creator-shop":
      return <ShopSectionFields section={section} products={products} onChange={onChange} />;
    case "creator-social":
      return (
        <>
          <SocialSectionHelp />
          {view(SOCIAL_VIEWS, "home")}
        </>
      );
    case "creator-media-kit":
      return (
        <>
          <Toggle
            label={adminText("Kooperationsformular anzeigen")}
            checked={section.content.creatorPartnership === true}
            onChange={enabled => onChange({ ...section, content: { ...section.content, creatorPartnership: enabled } })}
            hint={adminText("Anfragen erscheinen im Postfach unter Kooperation.")}
          />
          {view(MEDIA_KIT_VIEWS, "media-kit")}
        </>
      );
    case "creator-hero":
      return (
        <Field label={adminText("Creator-Komposition")}>
          <Select
            value={section.design.creatorHero || "gaming"}
            onChange={event =>
              onChange({
                ...section,
                design: { ...section.design, creatorHero: event.target.value as SectionDesign["creatorHero"] },
              })
            }
          >
            {CREATOR_HERO_PRESETS.map(p => (
              <option key={p} value={p}>
                {adminText(creatorHeroLabels[p])}
              </option>
            ))}
          </Select>
        </Field>
      );
    default:
      return null;
  }
}

/** What moves in a story: which film, when it starts, and a model of one's own. */
function MotionFields({ section, onChange }: { section: Section; onChange: (section: Section) => void }) {
  const { t: adminText } = useAdminLanguage();
  const motionStory = section.type === "motion-story";
  function design<K extends keyof SectionDesign>(key: K, value: SectionDesign[K]) {
    onChange({ ...section, design: { ...section.design, [key]: value } });
  }
  return (
    <Block title={adminText("Bewegung")}>
      {motionStory && (
        <Field label={adminText("Art der Animation")}>
          <Select
            value={section.design.motionEffect || ""}
            onChange={event => {
              const value = event.target.value;
              design(
                "motionEffect",
                value === "studio" || value === "glaze" || value === "assembly" ? value : undefined,
              );
            }}
          >
            {!section.design.motionEffect && <option value="">{adminText("Gespeicherter Bildablauf")}</option>}
            <option value="studio">{adminText("3D-Szene")}</option>
            <option value="glaze">{adminText("Material verwandeln")}</option>
            <option value="assembly">{adminText("Elemente zusammenführen")}</option>
          </Select>
        </Field>
      )}
      {motionStory && (
        <Field
          label={adminText("Animation startet")}
          hint={adminText("Im Editor können Sie beide Einstellungen über „Animation testen“ als Schleife ansehen.")}
        >
          <Select
            value={section.design.motionTrigger || "loop"}
            onChange={event => design("motionTrigger", event.target.value === "scroll" ? "scroll" : "loop")}
          >
            <option value="loop">{adminText("Automatisch im Sichtbereich")}</option>
            <option value="scroll">{adminText("Beim Scrollen")}</option>
          </Select>
        </Field>
      )}
      {motionStory && section.design.motionEffect !== "studio" && (
        <Toggle
          label={adminText("Texte mit den Szenen wechseln")}
          checked={section.design.motionText === true}
          onChange={enabled => design("motionText", enabled)}
          hint={adminText("Kurze Titel und ein Satz je Szene. Die Knöpfe des Einstiegs bleiben an ihrem Platz.")}
        />
      )}
      {(section.type === "scroll-3d" || section.design.motionEffect === "studio") && (
        <details className="cms-details">
          <summary>{adminText("Eigene 3D-Szene verwenden")}</summary>
          <p className="cms-hint">
            {adminText(
              "Der Abschnitt startet mit dem mitgelieferten Sideboard. Für ein eigenes Modell hinterlegt das Projektteam eine GLB-Datei mit eingebetteten Texturen und einer Animation. Wählen Sie dazu ein Standbild für die Vorschau.",
            )}
          </p>
          <Field
            label={adminText("Pfad zum 3D-Modell")}
            hint={adminText("Leer lassen für das Sideboard. Eigene Dateien liegen unter /assets/motion-story/models/.")}
          >
            <Input
              value={section.content.motionModel || ""}
              onChange={event =>
                onChange({ ...section, content: { ...section.content, motionModel: event.target.value } })
              }
              placeholder="/assets/motion-story/models/mein-modell.glb"
              maxLength={160}
              aria-invalid={Boolean(section.content.motionModel && !motionStoryModelUrl(section.content.motionModel))}
            />
          </Field>
        </details>
      )}
    </Block>
  );
}

/** Several pictures, one below the other, each with its own fields. */
function GalleryFields({
  section,
  onImages,
  media,
  onUpload,
}: {
  section: Section;
  onImages: (images: NonNullable<SectionContent["images"]>) => void;
  media: MediaAsset[];
  onUpload: MediaActions["onUpload"];
}) {
  const { t: adminText } = useAdminLanguage();
  const images = section.content.images || [];
  const swap = (from: number, to: number) => {
    const next = [...images];
    [next[from], next[to]] = [next[to], next[from]];
    onImages(next);
  };
  return (
    <Block title={adminText("Bilder")}>
      {images.map((image, index) => (
        <More
          key={`${section.id}-image-${index}`}
          label={`${adminText("Bild")} ${index + 1}`}
          detail={image.alt || undefined}
          open={index === 0 && images.length === 1}
        >
          <ImageEditor
            value={image}
            onChange={next => onImages(next ? images.with(index, next) : images.toSpliced(index, 1))}
            media={media}
            onUpload={onUpload}
          />
          <div className="cms-row">
            <IconButton
              label={adminText("Bild {p1} nach vorn verschieben", { p1: String(index + 1) })}
              disabled={index === 0}
              onClick={() => swap(index, index - 1)}
            >
              <ArrowUp size={15} />
            </IconButton>
            <IconButton
              label={adminText("Bild {p1} nach hinten verschieben", { p1: String(index + 1) })}
              disabled={index === images.length - 1}
              onClick={() => swap(index, index + 1)}
            >
              <ArrowDown size={15} />
            </IconButton>
          </div>
        </More>
      ))}
      <GalleryAdd media={media} onUpload={onUpload} onAdd={image => onImages([...images, image])} />
    </Block>
  );
}

/** Colour, arrangement and space as drawings; type, corners, own colours and motion under "Mehr". */
function LookFields({
  section,
  site,
  templateSlot,
  onChange,
}: {
  section: Section;
  site?: SiteConfig;
  templateSlot?: RouteTemplateKey;
  onChange: (section: Section) => void;
}) {
  const { t: adminText } = useAdminLanguage();
  const draft = useSiteContent();
  const config = site ?? draft?.content.config;
  const capabilities = sectionCapabilities(section.type);
  const showcase = section.type === "showcase-hero";
  const scroll3d = section.type === "scroll-3d";
  // co:mondi's sections stand on the ground of their design and have one arrangement of their own.
  const comondi = isComondiSection(section.type);
  const shopSlot = templateSlot?.startsWith("shop-");
  const { design: look } = section;
  function design<K extends keyof SectionDesign>(key: K, value: SectionDesign[K]) {
    onChange({ ...section, design: { ...section.design, [key]: value } });
  }
  return (
    <>
      {comondiSectionGuides[section.type]?.planet && <PlanetChoice section={section} onChange={onChange} />}
      {!comondi && (
        <Block title={adminText("Farbe")}>
          <WorldChoice
            value={look.theme}
            worlds={config ? sectionWorlds(config, config.designVariant ?? 1) : PLAIN_WORLDS}
            onChange={theme => design("theme", theme)}
          />
        </Block>
      )}
      <Block title={adminText("Aufbau")}>
        {capabilities.heroLayout && !comondi && (
          <Looks
            label={adminText("Text und Bild")}
            value={
              showcase && !["portrait", "panorama"].includes(look.heroLayout || "")
                ? "split"
                : look.heroLayout || "auto"
            }
            onChange={value => design("heroLayout", value)}
            options={[
              ...(showcase
                ? []
                : [{ value: "auto" as const, label: adminText("Automatisch"), sketch: "hero-auto" as const }]),
              {
                value: "panorama" as const,
                label: adminText(showcase ? "Panorama" : "Bildwand"),
                sketch: "hero-panorama" as const,
              },
              { value: "split" as const, label: adminText("Geteilt"), sketch: "hero-split" as const },
              { value: "portrait" as const, label: adminText("Porträtfokus"), sketch: "hero-portrait" as const },
              ...(showcase
                ? []
                : [
                    { value: "compact" as const, label: adminText("Kompakt"), sketch: "hero-compact" as const },
                    { value: "bento" as const, label: adminText("Bildraster"), sketch: "hero-bento" as const },
                  ]),
            ]}
          />
        )}
        {capabilities.imageSide && (
          <Looks
            label={adminText("Bild")}
            value={look.imageSide}
            onChange={value => design("imageSide", value)}
            options={[
              { value: "left", label: adminText("Bild links"), sketch: "side-left" },
              { value: "right", label: adminText("Bild rechts"), sketch: "side-right" },
            ]}
          />
        )}
        {capabilities.columns && templateSlot !== "shop-product" && (
          <Looks
            label={adminText("Nebeneinander auf großen Bildschirmen")}
            value={String(look.columns) as "2" | "3" | "4"}
            onChange={value => design("columns", Number(value) as SectionDesign["columns"])}
            options={[
              { value: "2", label: adminText("Zwei"), sketch: "columns-2" },
              { value: "3", label: adminText("Drei"), sketch: "columns-3" },
              { value: "4", label: adminText("Vier"), sketch: "columns-4" },
            ]}
          />
        )}
        <Looks
          label={adminText("Ausrichtung")}
          value={look.align}
          onChange={value => design("align", value)}
          options={[
            { value: "left", label: adminText("Linksbündig"), sketch: "align-left" },
            { value: "center", label: adminText("Zentriert"), sketch: "align-center" },
          ]}
        />
        <Looks
          label={adminText("Breite")}
          value={look.width}
          onChange={value => design("width", value)}
          options={[
            { value: "normal", label: adminText("Lesebreite"), sketch: "width-normal" },
            { value: "wide", label: adminText("Breit"), sketch: "width-wide" },
            ...(comondi
              ? []
              : [{ value: "full" as const, label: adminText("Volle Breite"), sketch: "width-full" as const }]),
          ]}
        />
      </Block>
      <Block title={adminText("Abstand")}>
        <Looks
          label={adminText("Luft über und unter dem Inhalt")}
          value={look.spacing}
          onChange={value => design("spacing", value)}
          options={[
            { value: "compact", label: adminText("Kompakt"), sketch: "space-compact" },
            { value: "normal", label: "Normal", sketch: "space-normal" },
            { value: "airy", label: adminText("Großzügig"), sketch: "space-airy" },
          ]}
        />
      </Block>
      <More detail={adminText("Eigene Farben, Schrift, Ecken, Bewegung")}>
        <SectionColorEditor design={look} onChange={next => onChange({ ...section, design: next })} />
        <AppearanceFields
          value={look}
          onChange={appearance => onChange({ ...section, design: { ...section.design, ...appearance } })}
        />
        {!comondi && (
          <Field label={adminText("Überschrift: Marken- oder Textschrift")}>
            <Select
              value={look.headingFont}
              onChange={event => design("headingFont", event.target.value as SectionDesign["headingFont"])}
            >
              <option value="display">{adminText("Markenschrift")}</option>
              <option value="sans">{adminText("Textschrift")}</option>
            </Select>
          </Field>
        )}
        <Field label={adminText("Schriftgröße · {p1} %", { p1: String(Math.round(look.fontScale * 100)) })}>
          <input
            type="range"
            className="cms-range"
            min="0.75"
            max="1.4"
            step="0.05"
            value={look.fontScale}
            onChange={event => design("fontScale", Number(event.target.value))}
          />
        </Field>
        <Field label={adminText("Eckenradius · {p1} px", { p1: String(look.radius) })}>
          <input
            type="range"
            className="cms-range"
            min="0"
            max="40"
            step="2"
            value={look.radius}
            onChange={event => design("radius", Number(event.target.value))}
          />
        </Field>
        {!shopSlot && section.type !== "announcement" && (
          <>
            {!comondi && (
              <Field label={adminText("Rahmenstärke · {p1} px", { p1: String(look.border) })}>
                <input
                  type="range"
                  className="cms-range"
                  min="0"
                  max="4"
                  step="1"
                  value={look.border}
                  onChange={event => design("border", Number(event.target.value))}
                />
              </Field>
            )}
            <Field
              label={adminText("Bewegung")}
              hint={adminText("Die Einstellung „Bewegung reduzieren“ des Geräts wird berücksichtigt.")}
            >
              <Select
                value={look.animation}
                onChange={event => design("animation", event.target.value as SectionDesign["animation"])}
              >
                <option value="none">{adminText("Keine Animation")}</option>
                <option value="reveal">{adminText("Sanft einblenden")}</option>
                {!comondi && <option value="parallax">{adminText("Dezente Bildbewegung")}</option>}
              </Select>
            </Field>
          </>
        )}
        {scroll3d && (
          <Field label={adminText("Wiedergabe")}>
            <Select
              value={look.scroll3dPlayback ?? "scroll"}
              onChange={event => design("scroll3dPlayback", event.target.value === "loop" ? "loop" : undefined)}
            >
              <option value="scroll">{adminText("Beim Scrollen")}</option>
              <option value="loop">{adminText("Automatische Schleife")}</option>
            </Select>
          </Field>
        )}
        {scroll3d && look.scroll3dPlayback !== "loop" && (
          <Field
            label={adminText("Scrollstrecke pro Kapitel")}
            hint={adminText("In Bildschirmhöhen. Die Kamerafahrt folgt dem Scrollen in beide Richtungen.")}
          >
            <input
              type="range"
              className="cms-range"
              min=".5"
              max="1.8"
              step=".1"
              value={look.scroll3dLength ?? 0.9}
              onChange={event => design("scroll3dLength", Number(event.target.value))}
            />
            <output>{look.scroll3dLength ?? 0.9}×</output>
          </Field>
        )}
      </More>
    </>
  );
}

export function SectionInspector({
  settingsRequest,
  usedAnchors = [],
  anchorLock,
  templateSlot,
  products = [],
  clubEnabled,
  site,
  section,
  onChange,
  onDuplicate,
  onDelete,
  media,
  onUpload,
  selectedItemId,
  onFocusText,
  hiddenReason,
  onOpenPosts,
}: InspectorProps) {
  const { t: adminText, language } = useAdminLanguage();
  const { localMediaOnly } = useContext(SiteInteractionContext);
  const [tab, setTab] = useState<"content" | "design">("content");
  const capabilities = sectionCapabilities(section.type);
  const items = section.content.items || [];
  const inspectorTabs = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!settingsRequest) return;
    setTab(settingsRequest.tab);
    const frame = requestAnimationFrame(() => {
      const tabs = inspectorTabs.current;
      const chosen = settingsRequest.itemId
        ? tabs?.parentElement?.querySelector<HTMLElement>(
            `[data-collection-entry="${CSS.escape(settingsRequest.itemId)}"] [data-collection-title]`,
          )
        : undefined;
      const focus = chosen || tabs?.querySelector<HTMLButtonElement>(`button[aria-pressed="true"]`);
      focus?.focus({ preventScroll: true });
      focus?.scrollIntoView({ block: "nearest", inline: "nearest" });
    });
    return () => cancelAnimationFrame(frame);
  }, [settingsRequest]);
  const liveFixtures = clubEnabled && section.type === "timeline" && section.content.clubFixtures;
  const fixtureText = (de: string, en: string) => (language === "de" ? de : en);
  const blogBody = templateSlot === "blog-post" && section.id === TEMPLATE_CONTENT_ID;
  const shopSlot = templateSlot?.startsWith("shop-");
  const announcement = section.type === "announcement";
  const motionStory = section.type === "motion-story";
  const scroll3d = section.type === "scroll-3d";
  const showcase = section.type === "showcase-hero";
  const hero = capabilities.base === "hero" && !isComondiSection(section.type);
  const guide = comondiSectionGuides[section.type];
  const map = capabilities.base === "map";
  const hospitality = useContext(HospitalityLibraryContext);
  function content<K extends keyof SectionContent>(key: K, value: SectionContent[K]) {
    onChange({ ...section, content: { ...section.content, [key]: value } });
  }
  function focus(itemId?: string) {
    if (onFocusText) onFocusText(itemId);
    else focusSectionText(document, section.id, itemId);
  }
  /** An entry shows its photo, otherwise its symbol, otherwise its number. */
  function pictureOf(item: ContentItem) {
    const src = localMediaOnly ? isolatedMediaUrl(item.image?.src) : item.image?.src;
    if (src) return <img src={src} alt="" loading="lazy" decoding="async" />;
    return item.icon && item.icon !== "none" ? <LibraryIcon name={item.icon} size={19} /> : undefined;
  }
  const note = entriesNote(section, hero);
  // A second button is offered beside a first one.
  const { primaryLabel, primaryHref, secondaryLabel, secondaryHref, blogFeed } = section.content;
  const hasButton =
    Boolean(primaryLabel || secondaryLabel || blogFeed?.archiveLink) ||
    [primaryHref, secondaryHref].some(href => href && href !== "#");
  const visibility = (
    <Toggle
      label={adminText("Abschnitt sichtbar")}
      checked={section.visible}
      onChange={visible => onChange({ ...section, visible })}
      hint={adminText("Ausgeblendete Abschnitte bleiben als Entwurf erhalten.")}
    />
  );
  return (
    <>
      <div ref={inspectorTabs} className={styles.tabs}>
        <div className="cms-segmented" role="group" aria-label={adminText("Abschnitt bearbeiten")}>
          <button type="button" aria-pressed={tab === "content"} onClick={() => setTab("content")}>
            {adminText("Inhalt")}
          </button>
          <button type="button" aria-pressed={tab === "design"} disabled={blogBody} onClick={() => setTab("design")}>
            {adminText("Gestaltung")}
          </button>
        </div>
      </div>
      <div className={styles.body}>
        {tab === "design" ? (
          <LookFields section={section} site={site} templateSlot={templateSlot} onChange={onChange} />
        ) : templateSlot || announcement ? (
          <Block>
            {templateSlot === "blog-index" && (
              <>
                <p className="cms-hint">{adminText("Alle veröffentlichten Beiträge erscheinen hier automatisch.")}</p>
                <Field label={adminText("Darstellung")}>
                  <Select
                    value={section.type}
                    onChange={event => onChange({ ...section, type: event.target.value as Section["type"] })}
                  >
                    <option value="blog-cards">{adminText("Bildkarten")}</option>
                    <option value="blog-editorial">{adminText("Leitbeitrag und Liste")}</option>
                    <option value="blog-list">{adminText("Kompakte Liste")}</option>
                  </Select>
                </Field>
                <Field label={adminText("Überschrift")}>
                  <Line value={section.content.heading} onText={heading => content("heading", heading)} />
                </Field>
                <Field label={adminText("Einleitung")}>
                  <Textarea
                    rows={4}
                    value={section.content.text || ""}
                    onChange={event => content("text", event.target.value)}
                  />
                </Field>
              </>
            )}
            {templateSlot === "blog-post" &&
              (blogBody ? (
                <p className="cms-hint">
                  {adminText(
                    "Hier erscheinen die Abschnitte des jeweiligen Beitrags. Verschieben Sie diesen Block im Aufbau oder ergänzen Sie eigene Abschnitte davor und danach.",
                  )}
                </p>
              ) : (
                <>
                  <p className="cms-hint">
                    {adminText(
                      "Titel, Bild, Datum und Einleitung stammen aus dem jeweiligen Beitrag. Unter „Gestaltung“ legen Sie das gemeinsame Layout fest.",
                    )}
                  </p>
                  <Field
                    label={adminText("Link zur Beitragsübersicht")}
                    hint={adminText("Leer lassen, um den Link auszublenden.")}
                  >
                    <Input
                      value={section.content.primaryLabel ?? "Alle Beiträge"}
                      onChange={event => content("primaryLabel", event.target.value)}
                    />
                  </Field>
                </>
              ))}
            {shopSlot && (
              <>
                <p className="cms-hint">
                  {adminText(
                    "Der Shop setzt Titel, Bilder, Preise und Verfügbarkeit automatisch ein. Pflegen Sie die Daten im Bereich „Shop“.",
                  )}
                </p>
                <Field
                  label={adminText("Zusätzlicher Text")}
                  hint={adminText("Erscheint auf allen Seiten dieser Vorlage.")}
                >
                  <Textarea
                    rows={4}
                    value={section.content.text || ""}
                    onChange={event => content("text", event.target.value)}
                  />
                </Field>
              </>
            )}
            {announcement && (
              <>
                <Field label={adminText("Überschrift")}>
                  <Line value={section.content.heading} onText={heading => content("heading", heading)} />
                </Field>
                <Field label={adminText("Zeitraum oder Zusatzzeile")} hint={adminText("Zum Beispiel 12.–26. August")}>
                  <Input
                    value={section.content.subheading || ""}
                    onChange={event => content("subheading", event.target.value)}
                  />
                </Field>
                <Field label={adminText("Ankündigungstext")}>
                  <Textarea
                    rows={4}
                    value={section.content.text || ""}
                    onChange={event => content("text", event.target.value)}
                  />
                </Field>
                <ButtonFields
                  title={adminText("Knopf")}
                  add={adminText("Knopf hinzufügen")}
                  text={section.content.primaryLabel || ""}
                  textLabel={adminText("Text auf dem Knopf")}
                  onText={value => content("primaryLabel", value)}
                  allowEmpty
                  href={section.content.primaryHref}
                  target={adminText("Ziel der Ankündigung")}
                  onHref={href => content("primaryHref", href)}
                />
                {visibility}
              </>
            )}
          </Block>
        ) : (
          <>
            {!section.visible && (
              <div className="cms-inspector-canvas-hint cms-inspector-canvas-hint--hidden" role="note">
                <EyeOff size={18} strokeWidth={1.7} aria-hidden="true" />
                <p>
                  {adminText(
                    "Dieser Abschnitt ist ausgeblendet: Die Website zeigt ihn nicht, die Vorschau zeigt ihn blass. Inhalte und Felder bleiben erhalten.",
                  )}
                </p>
                <Button onClick={() => onChange({ ...section, visible: true })}>
                  {adminText("Abschnitt einblenden")}
                </Button>
              </div>
            )}
            {section.visible && hiddenReason && (
              <div className="cms-inspector-canvas-hint cms-inspector-canvas-hint--hidden" role="note">
                <EyeOff size={18} strokeWidth={1.7} aria-hidden="true" />
                <p>
                  <strong>{adminText("Nicht auf der Website: {reason}.", { reason: adminText(hiddenReason) })}</strong>{" "}
                  {adminText(
                    "Die Liste erscheint, sobald Beiträge eingeschaltet und veröffentlicht sind. Bis dahin zeigt die Vorschau sie zum Bearbeiten.",
                  )}
                </p>
                {onOpenPosts && <Button onClick={onOpenPosts}>{adminText("Beiträge öffnen")}</Button>}
              </div>
            )}
            {capabilities.derivedPeople && (
              <Block>
                <SectionOrigin />
              </Block>
            )}
            {CREATOR_WITH_FIELDS.has(section.type) && (
              <Block>
                <CreatorFields section={section} products={products} onChange={onChange} />
              </Block>
            )}
            {map && (
              <Block title={adminText("Karte")}>
                <Field
                  label={adminText("Adresse auf der Karte")}
                  hint={adminText(
                    "Leer lassen für die Unternehmensanschrift aus den allgemeinen Einstellungen. Eine andere Anschrift hier vollständig eingeben.",
                  )}
                >
                  <Input
                    value={section.content.mapAddress || ""}
                    placeholder={adminText("Unternehmensanschrift verwenden")}
                    onChange={event =>
                      onChange({
                        ...section,
                        content: { ...section.content, mapAddress: event.target.value, videoUrl: "" },
                      })
                    }
                  />
                </Field>
                <p className="cms-hint">{adminText("Die Karte von Google lädt erst, wenn der Besucher zustimmt.")}</p>
              </Block>
            )}
            {!map && !motionStory && (capabilities.base === "video" || section.content.videoUrl !== undefined) && (
              <Block>
                <Field
                  label={adminText("Video-Adresse")}
                  hint={adminText("Vollständige HTTPS-Adresse. Externe Medien werden erst nach Zustimmung geladen.")}
                >
                  <Input
                    type="url"
                    value={section.content.videoUrl || ""}
                    onChange={event => content("videoUrl", event.target.value)}
                  />
                </Field>
              </Block>
            )}
            {(capabilities.image || section.content.image || showcase) && (
              <Block>
                {(capabilities.image || section.content.image) && (
                  <ImageEditor
                    label={
                      scroll3d
                        ? "Standbild der 3D-Szene"
                        : motionStory
                          ? section.design.motionEffect === "studio"
                            ? "Standbild der 3D-Szene"
                            : section.design.motionEffect
                              ? "Freigestelltes Hauptmotiv"
                              : "Startmotiv"
                          : undefined
                    }
                    value={section.content.image}
                    onChange={image => content("image", image)}
                    media={media}
                    onUpload={onUpload}
                  />
                )}
                {showcase && (
                  <>
                    <Field
                      label={adminText("Zeile unter dem Bild")}
                      hint={adminText("Optionaler Text unter dem großen Bild.")}
                    >
                      <Input
                        value={section.content.caption || ""}
                        onChange={event => content("caption", event.target.value)}
                      />
                    </Field>
                    <Toggle
                      label={adminText("Erreichbarkeit im Bild zeigen")}
                      checked={section.content.liveStatus === true}
                      onChange={enabled => content("liveStatus", enabled)}
                      hint={adminText(
                        "Zeigt die Öffnungszeiten aus den Einstellungen. Mit Uhrzeiten erscheint im Browser, ob gerade geöffnet ist.",
                      )}
                    />
                  </>
                )}
              </Block>
            )}
            {section.type === "creator-engagement" ? (
              <Block title={adminText("Gerätebilder")}>
                <p className="cms-hint">
                  {adminText(
                    "Das erste Motiv ist die Laptopansicht, das zweite die iPhoneansicht. Verwenden Sie Bilder mit derselben Geräteposition, damit die Live-Inhalte im Bildschirm bleiben.",
                  )}
                </p>
                {(["Laptop · Desktop", "iPhone · Mobil"] as const).map((label, index) => (
                  <ImageEditor
                    key={label}
                    label={label}
                    value={section.content.images?.[index]}
                    media={media}
                    onUpload={onUpload}
                    onChange={image => {
                      const images = [...(section.content.images || [])];
                      images[index] = image
                        ? engagementPhotoValue(section.content.images?.[index], image)
                        : { src: "", alt: "", position: "50% 50%" };
                      content("images", images);
                    }}
                  />
                ))}
              </Block>
            ) : (
              capabilities.gallery && (
                <GalleryFields
                  section={section}
                  onImages={images => content("images", images)}
                  media={media}
                  onUpload={onUpload}
                />
              )
            )}
            {(motionStory || scroll3d) && <MotionFields section={section} onChange={onChange} />}
            {guide && <ComondiTexts guide={guide} section={section} content={content} />}
            {!guide && (
              <Block title={adminText("Texte")}>
                <Field label={adminText("Überschrift")}>
                  <Line value={section.content.heading} onText={heading => content("heading", heading)} />
                </Field>
                <Field label={adminText("Zusatzzeile")}>
                  <Line value={section.content.subheading || ""} onText={line => content("subheading", line)} />
                </Field>
                <Field label={adminText("Text")}>
                  <Textarea
                    rows={4}
                    value={section.content.text || ""}
                    onChange={event => content("text", event.target.value)}
                  />
                </Field>
                {(capabilities.quote || section.content.quote !== undefined) && (
                  <>
                    <Field label={adminText("Zitat")}>
                      <Textarea
                        value={section.content.quote || ""}
                        onChange={event => content("quote", event.target.value)}
                      />
                    </Field>
                    <Field label={adminText("Quelle oder Name")}>
                      <Input
                        value={section.content.attribution || ""}
                        onChange={event => content("attribution", event.target.value)}
                      />
                    </Field>
                  </>
                )}
              </Block>
            )}
            {capabilities.newsletter ? (
              <Block title={adminText("Anmeldung")}>
                <Field label={adminText("Text auf dem Knopf")}>
                  <Input
                    value={section.content.primaryLabel || ""}
                    onChange={event => content("primaryLabel", event.target.value)}
                  />
                </Field>
              </Block>
            ) : (
              !capabilities.showcase &&
              !guide && (
                <Block title={adminText("Knöpfe")}>
                  <ButtonFields
                    title={adminText("Erster Knopf")}
                    add={adminText("Knopf hinzufügen")}
                    text={section.content.primaryLabel || ""}
                    textLabel={adminText("Text auf dem Knopf")}
                    onText={value => content("primaryLabel", value)}
                    href={section.content.primaryHref}
                    target={section.content.blogFeed?.archiveLink ? undefined : adminText("Ziel des ersten Knopfs")}
                    onHref={href => content("primaryHref", href)}
                  >
                    {section.content.blogFeed?.archiveLink && (
                      <p className="cms-hint">{adminText("Führt immer zu allen Beiträgen.")}</p>
                    )}
                  </ButtonFields>
                  {hasButton && (
                    <ButtonFields
                      title={adminText("Zweiter Knopf")}
                      add={adminText("Zweiten Knopf hinzufügen")}
                      text={section.content.secondaryLabel || ""}
                      textLabel={adminText("Text auf dem Knopf")}
                      onText={value => content("secondaryLabel", value)}
                      href={section.content.secondaryHref}
                      target={adminText("Ziel des zweiten Knopfs")}
                      onHref={href => content("secondaryHref", href)}
                    />
                  )}
                </Block>
              )
            )}
            {capabilities.restaurantMenu && (
              <Block title={adminText("Speisekarte")}>
                <RestaurantMenuFields
                  value={section.content.restaurantMenu}
                  menu={hospitality?.restaurantMenu}
                  onChange={value => content("restaurantMenu", value)}
                />
              </Block>
            )}
            {capabilities.reservation && (
              <Block title={adminText("Reservierung")}>
                <Field label={adminText("Darstellung der Reservierung")}>
                  <Select
                    value={section.content.reservation?.layout ?? "card"}
                    onChange={event =>
                      content("reservation", {
                        layout: event.target.value as NonNullable<SectionContent["reservation"]>["layout"],
                      })
                    }
                  >
                    <option value="inline">{adminText("Kompakt")}</option>
                    <option value="card">{adminText("Formularkarte")}</option>
                    <option value="split">{adminText("Mit Bild")}</option>
                  </Select>
                </Field>
                <a className="cms-text-link" href="/admin?view=reservations">
                  {adminText("Reservierungsbereich öffnen")}
                </a>
              </Block>
            )}
            {clubEnabled && section.type === "timeline" && (
              <Block title={fixtureText("Spielplan", "Club fixtures")}>
                <Field label={fixtureText("Woher die Spiele kommen", "Where the fixtures come from")}>
                  <Select
                    value={liveFixtures ? liveFixtures.mode : "manual"}
                    onChange={event => {
                      const mode = event.target.value as NonNullable<SectionContent["clubFixtures"]>["mode"] | "manual";
                      content(
                        "clubFixtures",
                        mode === "manual" ? undefined : { mode, limit: mode === "next-home" ? 1 : 6 },
                      );
                    }}
                  >
                    <option value="manual">{fixtureText("Manuelle Einträge", "Manual entries")}</option>
                    <option value="next-home">{fixtureText("Nächstes Heimspiel", "Next home game")}</option>
                    <option value="upcoming">{fixtureText("Kommende Spiele", "Upcoming fixtures")}</option>
                    <option value="results">{fixtureText("Aktuelle Ergebnisse", "Latest results")}</option>
                  </Select>
                </Field>
                {liveFixtures && (
                  <p className="cms-hint">
                    {fixtureText(
                      "Verwendet öffentlich markierte Spiele aus der Vereinsverwaltung.",
                      "Uses fixtures marked public in Club management.",
                    )}
                  </p>
                )}
                {liveFixtures && liveFixtures.mode !== "next-home" && (
                  <Field label={fixtureText("Höchstens so viele Spiele", "At most this many fixtures")}>
                    <Input
                      type="number"
                      min={1}
                      max={12}
                      value={liveFixtures.limit}
                      onChange={event => {
                        const limit = Number(event.target.value);
                        if (Number.isInteger(limit) && limit >= 1 && limit <= 12)
                          content("clubFixtures", { ...liveFixtures, limit });
                      }}
                    />
                  </Field>
                )}
              </Block>
            )}
            {capabilities.feed && (
              <Block title={adminText("Beiträge")}>
                <Field
                  label={adminText("Anzahl der Beiträge")}
                  hint={adminText("Die neuesten veröffentlichten Beiträge erscheinen zuerst.")}
                >
                  <Select
                    value={section.content.blogFeed?.limit ?? ""}
                    onChange={event =>
                      content("blogFeed", {
                        ...section.content.blogFeed,
                        limit: event.target.value ? Number(event.target.value) : undefined,
                      })
                    }
                  >
                    <option value="">{adminText("Alle")}</option>
                    {Array.from({ length: 30 }, (_, index) => index + 1).map(count => (
                      <option key={count} value={count}>
                        {count}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Toggle
                  label={adminText("Link zu allen Beiträgen anzeigen")}
                  hint={adminText("Verwendet automatisch die aktuelle Blog-Adresse.")}
                  checked={Boolean(section.content.blogFeed?.archiveLink)}
                  onChange={archiveLink => content("blogFeed", { ...section.content.blogFeed, archiveLink })}
                />
                {onOpenPosts && !hiddenReason && <Button onClick={onOpenPosts}>{adminText("Beiträge öffnen")}</Button>}
              </Block>
            )}
            {!capabilities.feed && !liveFixtures && (capabilities.items || (items.length > 0 && !hero)) && (
              <Block>
                <CollectionManager
                  key={section.id}
                  focusRequest={settingsRequest?.itemId ? settingsRequest : undefined}
                  title={
                    section.type === "faq" || section.type === "accordion"
                      ? adminText("Fragen & Antworten")
                      : section.type === "cards"
                        ? adminText("Karten")
                        : hero
                          ? adminText("Porträts im Einstieg")
                          : adminText("Einträge")
                  }
                  note={note && adminText(note)}
                  entries={items.map(item => ({
                    id: item.id,
                    title: item.title,
                    search: item.text,
                    picture: pictureOf(item),
                  }))}
                  selected={selectedItemId}
                  quickAdd={!motionStory && !scroll3d && !hero && !section.type.startsWith("creator-")}
                  max={guide?.maxItems ?? (hero ? 2 : 150)}
                  onAdd={titles => {
                    const created = (titles?.length ? titles : [""]).map(title => {
                      const item: ContentItem = {
                        id: newId(),
                        title: "",
                        text: "",
                        ...(section.type === "creator-shop"
                          ? { productId: products[0]?.id ?? "", title: products[0]?.title ?? "Produktverweis" }
                          : {}),
                        ...(section.type === "creator-social"
                          ? { platform: "youtube" as const, placeholder: true, format: "video" as const }
                          : {}),
                        ...(section.type === "creator-remix" ? { remixSelection: [] } : {}),
                        ...(section.type === "creator-journey" ? { tags: ["journey", "event"] } : {}),
                        ...(section.type === "creator-lens" ? { lens: { x: 50, y: 50, radius: 25 } } : {}),
                        ...(capabilities.icons ? { icon: "ArrowUpRight" } : {}),
                      };
                      return title ? { ...item, title } : item;
                    });
                    content("items", [...items, ...created]);
                    return created[0]?.id;
                  }}
                  onMove={(id, target) => {
                    const next = moveCollectionItem(
                      items,
                      items.findIndex(item => item.id === id),
                      items.findIndex(item => item.id === target),
                    );
                    if (next !== items) content("items", [...next]);
                  }}
                  onDuplicate={id => {
                    const index = items.findIndex(item => item.id === id);
                    if (index < 0) return;
                    const copy = { ...clone(items[index]), id: newId() };
                    content("items", items.toSpliced(index + 1, 0, copy));
                    return copy.id;
                  }}
                  onRemove={id =>
                    content(
                      "items",
                      items.filter(item => item.id !== id),
                    )
                  }
                >
                  {(_id, index) => {
                    const item = items[index];
                    const change = (next: ContentItem) =>
                      content(
                        "items",
                        items.map(candidate => (candidate.id === item.id ? next : candidate)),
                      );
                    if (guide?.item)
                      return (
                        <ComondiItemFields
                          key={item.id}
                          names={guide.item}
                          item={item}
                          index={index}
                          media={media}
                          onUpload={onUpload}
                          onChange={change}
                        />
                      );
                    return (
                      <ItemFields
                        key={item.id}
                        motionStory={motionStory || scroll3d}
                        scroll3d={scroll3d}
                        projectIndex={section.type === "project-index"}
                        topicSearch={capabilities.topicSearch}
                        affiliateLinks={section.type === "affiliate-links"}
                        socialExample={section.type === "creator-social"}
                        shopExample={section.type === "creator-shop"}
                        products={products}
                        item={item}
                        index={index}
                        supportsImage={capabilities.itemImages}
                        supportsIcon={capabilities.icons}
                        supportsTool={section.type === "creator-tools"}
                        toolTemplates={items}
                        media={media}
                        onUpload={onUpload}
                        onChange={change}
                      />
                    );
                  }}
                </CollectionManager>
              </Block>
            )}
            <More detail={adminText("Sichtbarkeit, Name, Link hierher")}>
              {visibility}
              <SectionCopyFields section={section} base={capabilities.base} content={content} />
              {!guide && !showcase && !CAPTION_IS_VIEW.has(section.type) && (
                <Field label={adminText("Zeile unter dem Bild oder Video")}>
                  <Input
                    value={section.content.caption || ""}
                    onChange={event => content("caption", event.target.value)}
                  />
                </Field>
              )}
              {capabilities.newsletter && (
                <Field
                  label={adminText("Nur für eine Gruppe anmelden")}
                  hint={adminText(
                    "Die Kennung steht im Newsletter-Bereich bei der Gruppe. Leer lassen für die allgemeine Anmeldung.",
                  )}
                >
                  <Input
                    value={section.content.newsletterGroupId || ""}
                    onChange={event => content("newsletterGroupId", event.target.value.trim())}
                  />
                </Field>
              )}
              {map && (
                <Field
                  label={adminText("Eigener Kartenlink")}
                  hint={adminText(
                    "Optional: Google Maps → Teilen → Karten einbetten. Nur die HTTPS-Adresse verwenden. Ein Link hier ersetzt die automatische Adresssuche. Auch OpenStreetMap-Einbettungslinks sind möglich.",
                  )}
                >
                  <Input
                    type="url"
                    value={section.content.videoUrl || ""}
                    onChange={event => content("videoUrl", event.target.value)}
                  />
                </Field>
              )}
              <Field label={adminText("Name im Aufbau")} hint={adminText("Diesen Namen sehen nur Sie.")}>
                <Input value={section.name} onChange={event => onChange({ ...section, name: event.target.value })} />
              </Field>
              <Field
                label={adminText("Name für Links hierher")}
                hint={
                  anchorLock ||
                  adminText(
                    "Ein Wort ohne #, zum Beispiel beratung. Der Link /seite#beratung führt dann genau hierher.",
                  )
                }
              >
                <DraftAddressInput
                  key={section.id}
                  disabled={Boolean(anchorLock)}
                  value={section.anchor || ""}
                  maxLength={100}
                  normalize={value => value.replace(/[^a-zA-Z0-9_-]/g, "")}
                  validate={value =>
                    usedAnchors.includes(value || section.id)
                      ? adminText("So heißt auf dieser Seite schon ein anderer Abschnitt.")
                      : undefined
                  }
                  onCommit={anchor => onChange({ ...section, anchor })}
                />
              </Field>
            </More>
            <button type="button" className={styles.write} onClick={() => focus(selectedItemId)}>
              <Pencil size={16} strokeWidth={1.7} aria-hidden="true" />
              {adminText("Texte direkt auf der Seite schreiben")}
            </button>
          </>
        )}
        {!templateSlot && (
          <div className={styles.foot}>
            <Button onClick={onDuplicate}>
              <Copy size={15} aria-hidden="true" />
              {adminText("Verdoppeln")}
            </Button>
            <Button variant="danger" onClick={onDelete}>
              <Trash2 size={15} aria-hidden="true" />
              {adminText("Löschen")}
            </Button>
          </div>
        )}
      </div>
    </>
  );
}

function GalleryAdd({
  media,
  onUpload,
  onAdd,
}: {
  media: MediaAsset[];
  onUpload: MediaActions["onUpload"];
  onAdd: (value: NonNullable<SectionContent["image"]>) => void;
}) {
  const { t: adminText } = useAdminLanguage();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus size={16} />
        {adminText("Bild hinzufügen")}
      </Button>
      {open && (
        <MediaPicker
          media={media}
          onUpload={onUpload}
          onClose={() => setOpen(false)}
          onSelect={asset => {
            onAdd({ src: asset.url, alt: asset.alt, position: asset.position || "50% 50%" });
            setOpen(false);
          }}
        />
      )}
    </>
  );
}
