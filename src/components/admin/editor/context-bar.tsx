"use client";

import { useContext, type ReactNode } from "react";
import {
  AlignCenter,
  AlignLeft,
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Crop,
  Ellipsis,
  Eye,
  EyeOff,
  FileCog,
  Image as ImageIcon,
  ImagePlus,
  LayoutList,
  Link2,
  MessageSquareText,
  MoveVertical,
  Palette,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Undo2,
} from "lucide-react";
import type { CmsAppearance } from "@/lib/cms-typefaces";
import { isComondiSection } from "@/lib/comondi-sections";
import type { DesignVariant, ImageValue, PageContent, Section, SiteConfig } from "@/lib/types";
import { Menu, MenuItem, MenuLine, Ring } from "../admin-kit";
import { useAdminLanguage } from "../admin-language";
import { nextCanvasPercent, updateCanvasAppearance } from "../canvas-format-model";
import { Toggle } from "../admin-ui";
import { itemLimit } from "../section-capabilities";
import { useLinkName } from "../link-picker";
import {
  entryName,
  hasOwnEntries,
  parentTarget,
  sectionOf,
  targetName,
  type CanvasTarget,
  type FieldTarget,
} from "./canvas-model";
import { ColourRow, WorldChoice } from "./colours";
import { sectionWorlds, websiteColours } from "./colour-tools";
import { PictureText } from "./image-tools";
import { REWRITE_WISHES, type RewriteWish, type useRewrite } from "./rewrite";
import { Flyout, PhoneContext, Stepper, Tool, Toolbar, ToolLine } from "./tools";
import barStyles from "./context-bar.module.css";

/**
 * One bar for whatever is selected, always at the same place: above the page on a computer, at the lower edge of a
 * phone. It names the thing once and offers what people do with it all day; everything else is one step away under
 * "Alle Einstellungen". Its content changes without movement.
 */
export type EditorCommands = {
  select: (target: CanvasTarget | undefined) => void;
  changeSection: (next: Section) => void;
  moveSection: (id: string, index: number) => void;
  duplicateSection: (id: string) => void;
  removeSection: (id: string) => void;
  chooseSectionPlace: (id: string) => void;
  insertSection: (index: number) => void;
  addItem: (sectionId: string, after?: string) => void;
  moveItem: (sectionId: string, itemId: string, step: -1 | 1) => void;
  duplicateItem: (sectionId: string, itemId: string) => void;
  removeItem: (sectionId: string, itemId: string) => void;
  /** The fields of the selected thing, beside the page. */
  openSettings: () => void;
  openPageSettings: () => void;
  openDesign?: () => void;
  openOutline: () => void;
  replaceImage: () => void;
  cropImage: () => void;
  changeImage: (next: ImageValue) => void;
  chooseIcon: () => void;
  chooseLink: () => void;
  /** Where header, footer and parts filled from the settings are changed; `place` names a field there. */
  openSource?: (area: "navigation" | "contact", place?: string) => void;
  undo: () => void;
  done: () => void;
};

type BarProps = {
  target?: CanvasTarget;
  section?: Section;
  page: PageContent;
  site: SiteConfig;
  variant: DesignVariant;
  commands: EditorCommands;
  /** The picture that is selected, as the page has it. */
  image?: ImageValue;
  cropping: boolean;
  croppable: boolean;
  /** The address behind the selected label. */
  linkValue: string;
  /** Sections of a template that stand for the content of each page. */
  locked: boolean;
  /** Its texts come from somewhere else (a post, a product). */
  readOnly: boolean;
  canUndo: boolean;
  /** The outline stands beside the page and has its own button for a new section. */
  outline: boolean;
  rewrite?: ReturnType<typeof useRewrite>;
  onRewrite: (wish: RewriteWish) => void;
  onAcceptRewrite: () => void;
  /** The plain colour below the selected text, if there is one. */
  ground: () => string | undefined;
  onLeave: () => void;
};

const SPECIAL_ITEMS = new Set(["creator-social", "motion-story", "scroll-3d"]);

export function ContextBar(props: BarProps) {
  const { t } = useAdminLanguage();
  const phone = useContext(PhoneContext);
  const { target, section, commands, cropping, rewrite, onLeave } = props;
  const parent = parentTarget(target, section);
  const name = target ? targetName(target, section, t) : undefined;
  const above =
    parent && section
      ? parent.kind === "item"
        ? entryName(
            section.content.items?.find(item => item.id === parent.itemId),
            t,
          )
        : targetName(parent, section, t)
      : undefined;
  let tools: ReactNode;
  if (rewrite?.suggestion) tools = <RewriteTools {...props} />;
  else if (cropping) tools = <CropTools {...props} />;
  else if (!target) tools = <PageTools {...props} />;
  else if (target.kind === "text") tools = <TextTools {...props} target={target} />;
  else if (target.kind === "image") tools = <ImageTools {...props} />;
  else if (target.kind === "icon")
    tools = (
      <>
        <Tool text strong={phone} label={t("Ändern")} onSelect={commands.chooseIcon} />
        <SettingsTool {...props} />
      </>
    );
  else if (target.kind === "item") tools = <ItemTools {...props} itemId={target.itemId} />;
  else if (target.kind === "section") tools = <SectionTools {...props} />;
  else tools = <SourceTools {...props} />;
  return (
    <Toolbar
      label={name ? t("Werkzeuge: {p1}", { p1: name }) : t("Werkzeuge der Seite")}
      className={`${barStyles.bar} ${phone ? barStyles.phone : barStyles.wide}`}
      onLeave={onLeave}
    >
      {!phone && name && !rewrite?.suggestion && (
        <span className={barStyles.name}>
          {above && parent && (
            <button type="button" title={t("Eine Ebene höher")} onClick={() => commands.select(parent)}>
              {above}
            </button>
          )}
          <strong>{cropping ? t("Ausschnitt") : name}</strong>
        </span>
      )}
      {!phone && name && !rewrite?.suggestion && <ToolLine />}
      {tools}
    </Toolbar>
  );
}

const SettingsTool = ({ commands }: BarProps) => {
  const { t } = useAdminLanguage();
  return (
    <Tool
      fold
      icon={SlidersHorizontal}
      label={t("Alle Einstellungen")}
      help="inspector-open"
      onSelect={commands.openSettings}
    />
  );
};
const DoneTool = ({ commands }: BarProps) => {
  const { t } = useAdminLanguage();
  return (
    <>
      <span className={barStyles.space} />
      <Tool text strong label={t("Fertig")} onSelect={commands.done} />
    </>
  );
};
/** A phone has no key for it. */
const UndoTool = ({ commands, canUndo }: BarProps) => {
  const { t } = useAdminLanguage();
  return <Tool icon={Undo2} label={t("Rückgängig")} disabled={!canUndo} onSelect={commands.undo} />;
};
function More({ children }: { children: ReactNode }) {
  const { t } = useAdminLanguage();
  return (
    <Menu
      label={t("Mehr")}
      className={barStyles.more}
      side="top"
      align="end"
      trigger={
        <>
          <Ellipsis size={20} aria-hidden="true" />
          <span className="cms-visually-hidden">{t("Mehr")}</span>
        </>
      }
    >
      {children}
    </Menu>
  );
}

/* ---------- Nothing selected: the page as a whole ---------- */

function PageTools(props: BarProps) {
  const { t } = useAdminLanguage();
  const phone = useContext(PhoneContext);
  const { commands, page, outline } = props;
  if (phone)
    return (
      <>
        <Tool text icon={LayoutList} label={t("Aufbau")} help="editor-outline-toggle" onSelect={commands.openOutline} />
        <Tool text icon={Plus} label={t("Einfügen")} onSelect={() => commands.insertSection(page.sections.length)} />
        {commands.openDesign && <Tool text icon={Palette} label={t("Design")} onSelect={commands.openDesign} />}
        <span className={barStyles.space} />
        <UndoTool {...props} />
        <More>
          <MenuItem icon={FileCog} onSelect={commands.openPageSettings}>
            {t("Seite einrichten")}
          </MenuItem>
        </More>
      </>
    );
  return (
    <>
      {!outline && (
        <Tool
          text
          icon={Plus}
          label={t("Abschnitt")}
          help="add-section"
          onSelect={() => commands.insertSection(page.sections.length)}
        />
      )}
      {commands.openDesign && <Tool text icon={Palette} label={t("Design")} onSelect={commands.openDesign} />}
      <Tool text icon={FileCog} label={t("Seite einrichten")} onSelect={commands.openPageSettings} />
    </>
  );
}

/* ---------- Text ---------- */

function TextTools(props: BarProps & { target: FieldTarget }) {
  const { t } = useAdminLanguage();
  const phone = useContext(PhoneContext);
  const { target, section, site, variant, commands, locked, readOnly, rewrite, onRewrite, linkValue, ground } = props;
  const linkName = useLinkName(linkValue);
  if (!section) return null;
  const itemId = target.itemId;
  const item = section.content.items?.find(entry => entry.id === itemId);
  const styled = !locked && !readOnly && !(item && SPECIAL_ITEMS.has(section.type));
  const heading = target.role === "heading";
  const label = target.role === "label";
  const look = item ? (item.appearance ?? {}) : section.design;
  const change = <Key extends keyof CmsAppearance>(key: Key, value: CmsAppearance[Key]) => {
    const next = updateCanvasAppearance(section, itemId, key, value);
    if (next !== section) commands.changeSection(next);
  };
  const scaleKey = heading ? "headingScale" : "bodyScale";
  const inherited = item ? (section.design[scaleKey] ?? 1) : 1;
  const own = look[scaleKey];
  const percent = Math.round((own ?? inherited) * 100);
  const scale = (step: -1 | 1) => {
    const next = nextCanvasPercent(percent, step, 75, 140, inherited * 100) / 100;
    change(scaleKey, next === 1 ? undefined : next);
  };
  const size = styled && !label && (
    <Stepper
      label={t("Schriftgröße")}
      value={`${percent} %`}
      less={t("Kleiner")}
      more={t("Größer")}
      onLess={percent > 75 ? () => scale(-1) : undefined}
      onMore={percent < 140 ? () => scale(1) : undefined}
      onReset={own === undefined ? undefined : () => change(scaleKey, undefined)}
    />
  );
  const centred = section.design.align === "center";
  const align = () =>
    commands.changeSection({ ...section, design: { ...section.design, align: centred ? "left" : "center" } });
  const colours = websiteColours(site, variant);
  const inherit = (
    key: "headingColor" | "textColor" | "buttonBackground" | "buttonTextColor" | "secondaryLinkColor",
  ) => (item ? section.design[key] : undefined);
  const primary = target.link?.field === "primaryHref";
  const colourFields = () => {
    const below = ground();
    if (label && primary)
      return (
        <>
          <ColourRow
            label={t("Fläche des Knopfs")}
            value={look.buttonBackground}
            fallback={inherit("buttonBackground")}
            choices={colours}
            onChange={value => change("buttonBackground", value)}
          />
          <ColourRow
            label={t("Schrift des Knopfs")}
            value={look.buttonTextColor}
            fallback={inherit("buttonTextColor")}
            ground={look.buttonBackground}
            choices={colours}
            onChange={value => change("buttonTextColor", value)}
          />
        </>
      );
    const key = label ? "secondaryLinkColor" : heading ? "headingColor" : "textColor";
    return (
      <ColourRow
        label={heading ? t("Farbe der Überschriften") : label ? t("Farbe des Links") : t("Farbe der Texte")}
        value={look[key]}
        fallback={inherit(key)}
        ground={below}
        large={heading}
        choices={colours}
        onChange={value => change(key, value)}
      />
    );
  };
  const wishes = rewrite && !readOnly ? REWRITE_WISHES : [];
  if (phone)
    return (
      <>
        {wishes[0] && <Tool text label={t(wishes[0].label)} onSelect={() => onRewrite(wishes[0].value)} />}
        {label && !locked && <Tool text label={t("Ziel")} onSelect={commands.chooseLink} />}
        {size && (
          <Flyout text label={t("Größe")}>
            <div className={barStyles.bigStep}>{size}</div>
          </Flyout>
        )}
        {styled && (
          <Flyout text label={t("Farbe")}>
            {colourFields}
          </Flyout>
        )}
        <UndoTool {...props} />
        <More>
          {wishes.slice(1).map(wish => (
            <MenuItem key={wish.value} onSelect={() => onRewrite(wish.value)}>
              {t(wish.label)}
            </MenuItem>
          ))}
          {!item && styled && !label && (
            <MenuItem icon={centred ? AlignLeft : AlignCenter} onSelect={align}>
              {centred ? t("Linksbündig") : t("Zentriert")}
            </MenuItem>
          )}
          <MenuItem icon={LayoutList} onSelect={() => commands.select({ kind: "section", sectionId: section.id })}>
            {t("Abschnitt auswählen")}
          </MenuItem>
          <MenuItem icon={SlidersHorizontal} onSelect={commands.openSettings}>
            {t("Alle Einstellungen")}
          </MenuItem>
        </More>
        <DoneTool {...props} />
      </>
    );
  return (
    <>
      {wishes.length > 0 && (
        <>
          <span className={barStyles.wishes}>
            {wishes.map(wish => (
              <Tool key={wish.value} text label={t(wish.label)} onSelect={() => onRewrite(wish.value)} />
            ))}
          </span>
          <span className={barStyles.wishMenu}>
            <Menu label={t("Umschreiben")} className={barStyles.textMenu} trigger={<span>{t("Umschreiben")}</span>}>
              {wishes.map(wish => (
                <MenuItem key={wish.value} onSelect={() => onRewrite(wish.value)}>
                  {t(wish.label)}
                </MenuItem>
              ))}
            </Menu>
          </span>
          <ToolLine />
        </>
      )}
      {label && !locked && (
        <button
          type="button"
          className={barStyles.link}
          title={t("Wohin der Link führt")}
          onClick={commands.chooseLink}
        >
          <Link2 size={16} strokeWidth={1.8} aria-hidden="true" />
          <span>{linkName ?? t("Ziel wählen")}</span>
        </button>
      )}
      {size}
      {!item && styled && !label && (
        <Tool
          icon={centred ? AlignCenter : AlignLeft}
          label={centred ? t("Zentriert. Linksbündig setzen") : t("Linksbündig. Zentrieren")}
          onSelect={align}
        />
      )}
      {styled && (
        <Flyout label={t("Farbe")} icon={Palette}>
          {colourFields}
        </Flyout>
      )}
      <ToolLine />
      <SettingsTool {...props} />
    </>
  );
}

/** While a suggestion stands on the page there is only one question. */
function RewriteTools({ rewrite, onRewrite, onAcceptRewrite }: BarProps) {
  const { t } = useAdminLanguage();
  const suggestion = rewrite!.suggestion!;
  const wish = REWRITE_WISHES.find(entry => entry.value === suggestion.wish)!;
  if (suggestion.error)
    return (
      <>
        <span className={barStyles.message} role="status">
          {suggestion.error}
        </span>
        <Tool text strong label={t("In Ordnung")} onSelect={() => rewrite!.end()} />
      </>
    );
  if (!suggestion.text)
    return (
      <>
        <span className={barStyles.message} role="status">
          <Ring size={16} />
          {t("{p1} …", { p1: t(wish.label) })}
        </span>
        <Tool text label={t("Abbrechen")} onSelect={() => rewrite!.end()} />
      </>
    );
  return (
    <>
      <span className={barStyles.message} role="status">
        {t("Vorschlag")}
      </span>
      <Tool text strong icon={Check} label={t("Übernehmen")} onSelect={onAcceptRewrite} />
      <Tool text icon={RotateCcw} label={t("Noch einmal")} onSelect={() => onRewrite(suggestion.wish)} />
      <Tool text label={t("Verwerfen")} onSelect={() => rewrite!.end()} />
    </>
  );
}

/* ---------- Picture ---------- */

function ImageTools(props: BarProps) {
  const { t } = useAdminLanguage();
  const phone = useContext(PhoneContext);
  const { image, commands, croppable, section, variant } = props;
  if (!image?.src)
    return (
      <>
        <Tool text strong icon={ImagePlus} label={t("Bild hinzufügen")} onSelect={commands.replaceImage} />
        <SettingsTool {...props} />
      </>
    );
  const words = (
    <Flyout
      text
      label={t("Beschreibung")}
      help="image-words"
      trigger={
        <span className={barStyles.missing} data-missing={image.alt.trim() ? undefined : ""}>
          {t("Beschreibung")}
        </span>
      }
    >
      <PictureText image={image} onChange={alt => commands.changeImage({ ...image, alt })} />
      {/* Only the coloured sheets of design 8 show such a picture differently. */}
      {variant === 8 && (
        <Toggle
          label={t("Motiv ist freigestellt")}
          hint={t("Für Bilder ohne Hintergrund. Das Motiv steht dann frei auf der Farbfläche.")}
          checked={image.cutout === true}
          onChange={cutout => commands.changeImage({ ...image, cutout: cutout || undefined })}
        />
      )}
    </Flyout>
  );
  if (phone)
    return (
      <>
        <Tool text label={t("Ersetzen")} help="image-edit" onSelect={commands.replaceImage} />
        {croppable && <Tool text label={t("Ausschnitt")} help="image-crop" onSelect={commands.cropImage} />}
        {words}
        <More>
          {section && (
            <MenuItem icon={LayoutList} onSelect={() => commands.select({ kind: "section", sectionId: section.id })}>
              {t("Abschnitt auswählen")}
            </MenuItem>
          )}
          <MenuItem icon={SlidersHorizontal} onSelect={commands.openSettings}>
            {t("Alle Einstellungen")}
          </MenuItem>
        </More>
      </>
    );
  return (
    <>
      <Tool text icon={ImageIcon} label={t("Ersetzen")} help="image-edit" onSelect={commands.replaceImage} />
      <Tool
        text
        icon={Crop}
        label={t("Ausschnitt")}
        help="image-crop"
        disabled={!croppable}
        onSelect={commands.cropImage}
      />
      {words}
      <ToolLine />
      <SettingsTool {...props} />
    </>
  );
}

function CropTools({ image, commands }: BarProps) {
  const { t } = useAdminLanguage();
  const phone = useContext(PhoneContext);
  return (
    <>
      <Tool
        text
        icon={phone ? undefined : RotateCcw}
        label={t("Mitte")}
        disabled={!image || image.position === "50% 50%"}
        onSelect={() => image && commands.changeImage({ ...image, position: "50% 50%" })}
      />
      {phone && <span className={barStyles.space} />}
      <Tool text strong icon={phone ? undefined : Check} label={t("Fertig")} onSelect={commands.done} />
    </>
  );
}

/* ---------- Section and entry ---------- */

function SectionTools(props: BarProps) {
  const { t } = useAdminLanguage();
  const phone = useContext(PhoneContext);
  const { section, page, site, variant, commands, locked } = props;
  if (!section) return null;
  const at = page.sections.findIndex(entry => entry.id === section.id);
  const last = page.sections.length - 1;
  const entries = !locked && hasOwnEntries(section) && (section.content.items?.length ?? 0) > 0;
  const full = (section.content.items?.length ?? 0) >= itemLimit(section.type);
  const worlds = sectionWorlds(site, variant);
  const colour = (
    <Flyout text={phone} label={t("Farbe")} icon={phone ? undefined : Palette}>
      {/* co:mondi's sections stand on the ground of their design. */}
      {!isComondiSection(section.type) && (
        <WorldChoice
          value={section.design.theme}
          worlds={worlds}
          onChange={theme => commands.changeSection({ ...section, design: { ...section.design, theme } })}
        />
      )}
      <ColourRow
        label={t("Eigener Hintergrund")}
        value={section.design.background}
        fallback={
          (isComondiSection(section.type) ? worlds[0] : worlds.find(world => world.value === section.design.theme))
            ?.ground
        }
        choices={websiteColours(site, variant)}
        onChange={background =>
          commands.changeSection(updateCanvasAppearance(section, undefined, "background", background))
        }
      />
    </Flyout>
  );
  const visibility = () => commands.changeSection({ ...section, visible: !section.visible });
  if (phone)
    return (
      <>
        <Tool
          icon={ArrowUp}
          action="up"
          label={t("Nach oben")}
          disabled={at <= 0}
          onSelect={() => commands.moveSection(section.id, at - 1)}
        />
        <Tool
          icon={ArrowDown}
          action="down"
          label={t("Nach unten")}
          disabled={at >= last}
          onSelect={() => commands.moveSection(section.id, at + 1)}
        />
        {!locked && colour}
        {!locked && (
          <Tool
            icon={Trash2}
            action="remove"
            label={t("Löschen")}
            onSelect={() => commands.removeSection(section.id)}
          />
        )}
        <More>
          {!locked && (
            <MenuItem icon={Copy} onSelect={() => commands.duplicateSection(section.id)}>
              {t("Verdoppeln")}
            </MenuItem>
          )}
          <MenuItem icon={MoveVertical} disabled={last < 1} onSelect={() => commands.chooseSectionPlace(section.id)}>
            {t("Verschieben nach …")}
          </MenuItem>
          {!locked && (
            <MenuItem icon={section.visible ? EyeOff : Eye} onSelect={visibility}>
              {section.visible ? t("Ausblenden") : t("Einblenden")}
            </MenuItem>
          )}
          {entries && (
            <MenuItem icon={Plus} disabled={full} onSelect={() => commands.addItem(section.id)}>
              {t("Eintrag hinzufügen")}
            </MenuItem>
          )}
          <MenuLine />
          <MenuItem icon={SlidersHorizontal} onSelect={commands.openSettings}>
            {t("Alle Einstellungen")}
          </MenuItem>
        </More>
        <DoneTool {...props} />
      </>
    );
  return (
    <>
      <span className={barStyles.group} data-help="section-toolbar">
        <Tool
          icon={ArrowUp}
          action="up"
          label={t("Nach oben")}
          disabled={at <= 0}
          onSelect={() => commands.moveSection(section.id, at - 1)}
        />
        <Tool
          icon={ArrowDown}
          action="down"
          label={t("Nach unten")}
          disabled={at >= last}
          onSelect={() => commands.moveSection(section.id, at + 1)}
        />
        {!locked && <Tool icon={Copy} label={t("Verdoppeln")} onSelect={() => commands.duplicateSection(section.id)} />}
        {!locked && colour}
        {!locked && (
          <Tool
            icon={section.visible ? Eye : EyeOff}
            action="visibility"
            label={section.visible ? t("Ausblenden") : t("Einblenden")}
            pressed={!section.visible}
            onSelect={visibility}
          />
        )}
        {!locked && (
          <Tool
            icon={Trash2}
            action="remove"
            label={t("Löschen")}
            onSelect={() => commands.removeSection(section.id)}
          />
        )}
      </span>
      {entries && (
        <>
          <ToolLine />
          <Tool
            fold
            icon={Plus}
            label={t("Eintrag hinzufügen")}
            disabled={full}
            onSelect={() => commands.addItem(section.id)}
          />
        </>
      )}
      <ToolLine />
      <SettingsTool {...props} />
    </>
  );
}

function ItemTools(props: BarProps & { itemId: string }) {
  const { t } = useAdminLanguage();
  const phone = useContext(PhoneContext);
  const { section, itemId, commands, locked } = props;
  if (!section) return null;
  const items = section.content.items ?? [];
  const at = items.findIndex(item => item.id === itemId);
  const free = !locked && hasOwnEntries(section);
  const full = items.length >= itemLimit(section.type);
  const step = free && (
    <>
      <Tool
        icon={ArrowUp}
        label={t("Eintrag nach vorn")}
        disabled={at <= 0}
        onSelect={() => commands.moveItem(section.id, itemId, -1)}
      />
      <Tool
        icon={ArrowDown}
        label={t("Eintrag nach hinten")}
        disabled={at >= items.length - 1}
        onSelect={() => commands.moveItem(section.id, itemId, 1)}
      />
    </>
  );
  const remove = free && (
    <Tool icon={Trash2} label={t("Eintrag löschen")} onSelect={() => commands.removeItem(section.id, itemId)} />
  );
  if (phone)
    return (
      <>
        {step}
        {free && (
          <Tool
            text
            icon={Plus}
            label={t("Eintrag")}
            disabled={full}
            onSelect={() => commands.addItem(section.id, itemId)}
          />
        )}
        {remove}
        <More>
          {free && (
            <MenuItem icon={Copy} disabled={full} onSelect={() => commands.duplicateItem(section.id, itemId)}>
              {t("Verdoppeln")}
            </MenuItem>
          )}
          <MenuItem icon={LayoutList} onSelect={() => commands.select({ kind: "section", sectionId: section.id })}>
            {t("Abschnitt auswählen")}
          </MenuItem>
          <MenuItem icon={SlidersHorizontal} onSelect={commands.openSettings}>
            {t("Alle Einstellungen")}
          </MenuItem>
        </More>
        <DoneTool {...props} />
      </>
    );
  return (
    <>
      {step}
      {free && (
        <Tool
          icon={Copy}
          label={t("Eintrag verdoppeln")}
          disabled={full}
          onSelect={() => commands.duplicateItem(section.id, itemId)}
        />
      )}
      {remove}
      {free && (
        <>
          <ToolLine />
          <Tool
            text
            icon={Plus}
            label={t("Eintrag")}
            disabled={full}
            onSelect={() => commands.addItem(section.id, itemId)}
          />
        </>
      )}
      <ToolLine />
      <SettingsTool {...props} />
    </>
  );
}

/* ---------- Header, footer and parts that are filled from elsewhere ---------- */

function SourceTools(props: BarProps) {
  const { t } = useAdminLanguage();
  const { target, commands } = props;
  const phone = useContext(PhoneContext);
  if (!target) return null;
  const open = commands.openSource;
  if (target.kind === "header")
    return open ? (
      <>
        <Tool text label={t("Menü bearbeiten")} onSelect={() => open("navigation", "navigation")} />
        <Tool text label={t("Name und Kontakt")} onSelect={() => open("contact")} />
      </>
    ) : (
      <span className={barStyles.message}>{t("Gilt für alle Seiten")}</span>
    );
  if (target.kind === "footer")
    return open ? (
      <>
        <Tool text label={phone ? t("Kontakt") : t("Kontakt und Öffnungszeiten")} onSelect={() => open("contact")} />
        <Tool text label={t("Links")} onSelect={() => open("navigation", "footer")} />
      </>
    ) : (
      <span className={barStyles.message}>{t("Gilt für alle Seiten")}</span>
    );
  if (target.kind !== "source") return null;
  return (
    <>
      <span className={barStyles.message}>
        <MessageSquareText size={16} strokeWidth={1.7} aria-hidden="true" />
        {t(target.label)}
      </span>
      {target.source && sectionOf(target) !== target.source && (
        <Tool
          text
          label={t("Dort ändern")}
          onSelect={() => commands.select({ kind: "section", sectionId: target.source! })}
        />
      )}
      {target.settings && open && (
        <Tool text label={t("In den Einstellungen ändern")} onSelect={() => open(target.settings!)} />
      )}
    </>
  );
}
