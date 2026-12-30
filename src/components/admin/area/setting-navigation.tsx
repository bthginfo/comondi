"use client";

import { useContext, useState, type ReactNode } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { footerConfig } from "@/lib/site-config";
import { localizedSite } from "@/lib/site-languages";
import type { FooterConfig, SiteConfig, SiteLanguage } from "@/lib/types";
import { isContactPage } from "@/components/site/site-language";
import { useAdminLanguage } from "../admin-language";
import { Button, Field, Input, Textarea, Toggle, newId } from "../admin-ui";
import { reachField } from "../command/reach";
import { CanvasLinkDialog } from "../link-picker";
import { SourcesContext } from "../link-sources";
import type { SettingTab } from "../setting-tabs";
import { Segments } from "./area";
import { columnField, elsewhere, legalField, menuField, type FramePart } from "./frame-places";
import { FramePreview } from "./frame-preview";
import { HoursRows } from "./hours-rows";
import { LinkList } from "./link-list";
import { linkTarget, type LinkGroup } from "./link-order";
import { SettingBlock } from "./setting-parts";
import styles from "./setting-navigation.module.css";

/** A change of the settings instead of the changed settings: what was written meanwhile stays. */
export type ConfigChange = (change: (config: SiteConfig) => SiteConfig) => void;
type Removed = (text: string, undo: () => void) => void;

const languages = [
  { value: "de", label: "Deutsch", short: "DE" },
  { value: "en", label: "English", short: "EN" },
] as const;
/** Fields of the half that is not on the screen, which the search knows. */
const doors: Record<FramePart, readonly string[]> = {
  menu: ["footer", "footer-brand", "footer-text", "footer-cta", "footer-columns", "footer-legal", "footer-copyright"],
  footer: ["navigation"],
};

/** The menu and the lower end of every page: one half at a time, with the real thing beside its fields. */
export function NavigationSettings({
  config,
  onChange,
  onRemoved,
  onOpen,
}: {
  config: SiteConfig;
  onChange: ConfigChange;
  onRemoved: Removed;
  /** Another subject of the settings, for what stands on the website's ends but is set there. */
  onOpen: (tab: SettingTab, field?: string) => void;
}) {
  const { t } = useAdminLanguage();
  const [half, setHalf] = useState<FramePart>("menu");
  const [language, setLanguage] = useState<SiteLanguage>("de");
  const [active, setActive] = useState<string | null>(null);
  const [folded, setFolded] = useState<ReadonlySet<string> | null>(null);
  const view = localizedSite(config, language);
  const columns = footerConfig(view).columns;
  // Every design shows the way to the contact page as a button at the end of the menu, wherever it stands in the list.
  const contact = view.navigation.find(item => isContactPage(item.href));
  // A long footer starts folded, so that its columns are seen at a glance.
  const closed =
    folded ??
    new Set(
      columns.reduce((sum, column) => sum + column.links.length + 1, 0) > 12
        ? columns.slice(1).map(column => column.id)
        : [],
    );

  const change = (make: (view: SiteConfig) => SiteConfig) =>
    onChange(now => {
      const next = make(localizedSite(now, language));
      if (language === "de") return next;
      const { tagline, navigation, footerText, openingHours, footer } = next;
      return {
        ...now,
        locales: {
          ...now.locales,
          en: { ...now.locales?.en, tagline, navigation, footerText, openingHours, footer },
        },
      };
    });

  function go(field: string) {
    const other = elsewhere[field];
    if (other) return onOpen(...other);
    setHalf(field === "navigation" || field.startsWith("menu-") ? "menu" : "footer");
    const column = /^column-(\d+)-/.exec(field);
    if (column) setFolded(new Set([...closed].filter(id => id !== columns[Number(column[1])]?.id)));
    reachField({ id: field === "navigation" ? menuField(0) : field === "footer" ? "footer-brand" : field, label: "" });
  }

  return (
    <div
      onFocusCapture={event => setActive(event.target.closest<HTMLElement>("[data-place]")?.dataset.place ?? null)}
      onBlurCapture={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setActive(null);
      }}
    >
      <div className={styles.tools}>
        <Segments
          label={t("Teil der Seite")}
          value={half}
          options={[
            { value: "menu", label: t("Menü") },
            { value: "footer", label: t("Seitenende") },
          ]}
          onChange={setHalf}
        />
        <Segments
          label={t("Sprache der Navigation und des Seitenendes")}
          className={styles.language}
          value={language}
          options={languages}
          onChange={next => {
            setLanguage(next);
            setFolded(null);
          }}
        />
        {doors[half].map(field => (
          <i key={field} data-setting={field} tabIndex={-1} className={styles.door} onFocus={() => go(field)} />
        ))}
      </div>
      {language === "en" && !config.locales?.en && (
        <p className={styles.note}>
          {t("Eine eigene englische Fassung gibt es noch nicht. Sie entsteht mit Ihrer ersten Änderung.")}
        </p>
      )}
      <div className={styles.half} data-part={half}>
        <div className={styles.show}>
          <FramePreview
            part={half}
            site={view}
            language={language}
            active={active}
            onPick={go}
            caption={
              half === "footer" ? t("So endet jede Seite. Wählen Sie eine Stelle, um sie zu ändern.") : undefined
            }
          />
        </div>
        {half === "menu" ? (
          <div className={styles.fields} key={`menu-${language}`}>
            <LinkList
              label={t("Menüpunkte")}
              groups={[menuGroup(view)]}
              fieldOf={(_, link = 0) => menuField(link)}
              noteOf={link => (link === contact ? t("als Knopf") : undefined)}
              addLabel={t("Menüpunkt hinzufügen")}
              max={20}
              onChange={make => change(now => ({ ...now, navigation: make([menuGroup(now)])[0].links }))}
              onRemoved={onRemoved}
            />
          </div>
        ) : (
          <div className={styles.fields} key={`footer-${language}`}>
            <FooterFields
              view={view}
              language={language}
              closed={closed}
              onFold={setFolded}
              change={change}
              onRemoved={onRemoved}
              onOpen={onOpen}
            />
          </div>
        )}
      </div>
    </div>
  );
}
const menuGroup = (site: SiteConfig): LinkGroup => ({ id: "menu", title: "", links: site.navigation });

function FooterFields({
  view,
  language,
  closed,
  onFold,
  change,
  onRemoved,
  onOpen,
}: {
  view: SiteConfig;
  language: SiteLanguage;
  closed: ReadonlySet<string>;
  onFold: (closed: ReadonlySet<string>) => void;
  change: ConfigChange;
  onRemoved: Removed;
  onOpen: (tab: SettingTab, field?: string) => void;
}) {
  const { t } = useAdminLanguage();
  const footer = footerConfig(view);
  const edit = (make: (footer: FooterConfig) => Partial<FooterConfig>) =>
    change(now => {
      const before = footerConfig(now);
      return { ...now, footer: { ...before, ...make(before) } };
    });
  const set = <K extends keyof FooterConfig>(key: K, value: FooterConfig[K]) =>
    edit(() => ({ [key]: value }) as Pick<FooterConfig, K>);
  const legal = (links: LinkGroup["links"]): LinkGroup => ({ id: "legal", title: "", links });
  return (
    <>
      <SettingBlock title={t("Angaben im Seitenende")}>
        <div data-place="footer-brand">
          <Field label={t("Schriftzug")}>
            <Input
              data-setting="footer-brand"
              value={footer.brandText}
              placeholder={t("Ohne Schriftzug")}
              onChange={event => set("brandText", event.target.value)}
            />
          </Field>
        </div>
        {language === "en" && (
          <div data-place="footer-tagline">
            <Field label={t("Zusatzzeile")} hint={t("Steht auch oben neben dem Namen.")}>
              <Input
                data-setting="footer-tagline"
                value={view.tagline}
                onChange={event => change(now => ({ ...now, tagline: event.target.value }))}
              />
            </Field>
          </div>
        )}
        <div data-place="footer-text">
          <Field label={t("Beschreibung")}>
            <Textarea
              data-setting="footer-text"
              rows={2}
              className={styles.grow}
              value={view.footerText}
              onChange={event => change(now => ({ ...now, footerText: event.target.value }))}
            />
          </Field>
        </div>
        <LinkField
          label={t("Kontaktknopf")}
          field="footer-cta"
          text={footer.ctaLabel}
          href={footer.ctaHref}
          placeholder={t("Ohne Knopf")}
          onText={text => set("ctaLabel", text)}
          onHref={href => set("ctaHref", href)}
        />
      </SettingBlock>
      <SettingBlock
        title={t("Was dort steht")}
        hint={
          <>
            {t("Im Feld steht die Überschrift. Die Angaben selbst ändern Sie unter")}{" "}
            <button type="button" className={styles.link} onClick={() => onOpen("contact")}>
              {t("Kontakt & Öffnungszeiten")}
            </button>
            .
          </>
        }
      >
        <ul className={styles.shownList}>
          <Shown
            field="footer-address"
            label={t("Anschrift")}
            checked={footer.showAddress}
            onChange={value => set("showAddress", value)}
            heading={footer.addressHeading}
            onHeading={text => set("addressHeading", text)}
          />
          <Shown
            field="footer-contact"
            label={t("Kontaktdaten")}
            checked={footer.showContact}
            onChange={value => set("showContact", value)}
            heading={footer.contactHeading}
            onHeading={text => set("contactHeading", text)}
          />
          <Shown
            field="footer-hours"
            label={t("Öffnungszeiten")}
            checked={footer.showHours}
            onChange={value => set("showHours", value)}
          >
            {language === "en" && footer.showHours && (
              <HoursRows
                label={t("Öffnungszeiten auf Englisch")}
                rows={view.openingHours}
                onChange={make => change(now => ({ ...now, openingHours: make(now.openingHours) }))}
                onRemoved={onRemoved}
              />
            )}
          </Shown>
          <Shown
            field="footer-cookies"
            label={t("Cookie-Einstellungen")}
            hint={
              footer.showCookieSettings && !view.consent.enabled
                ? t("Erscheint, sobald das Einwilligungsbanner an ist.")
                : undefined
            }
            checked={footer.showCookieSettings}
            onChange={value => set("showCookieSettings", value)}
          />
          <Shown
            field="footer-top"
            label={t("Pfeil zum Seitenanfang")}
            checked={footer.showBackToTop}
            onChange={value => set("showBackToTop", value)}
          />
        </ul>
      </SettingBlock>
      <SettingBlock
        title={t("Linkspalten")}
        action={
          <Button
            size="small"
            variant="quiet"
            disabled={footer.columns.length >= 8}
            onClick={() => {
              const id = newId();
              edit(before => ({ columns: [...before.columns, { id, title: "", links: [] }] }));
              reachField({ id: columnField(footer.columns.length), label: "" });
            }}
          >
            <Plus size={16} strokeWidth={1.8} aria-hidden="true" />
            {t("Spalte hinzufügen")}
          </Button>
        }
      >
        <div className={styles.over} data-place="footer-columns">
          <span className="cms-label">{t("Überschrift über allen Spalten")}</span>
          <Input
            data-setting="footer-columns"
            aria-label={t("Überschrift über allen Spalten")}
            value={footer.navigationHeading}
            placeholder={t("Ohne Überschrift")}
            onChange={event => set("navigationHeading", event.target.value)}
          />
        </div>
        {footer.columns.length > 0 && (
          <LinkList
            label={t("Linkspalten")}
            groups={footer.columns}
            headings
            closed={closed}
            onToggle={id =>
              onFold(new Set(closed.has(id) ? [...closed].filter(entry => entry !== id) : [...closed, id]))
            }
            fieldOf={columnField}
            addLabel={t("Link hinzufügen")}
            max={30}
            onChange={make => edit(before => ({ columns: make(before.columns) }))}
            onRemoved={onRemoved}
          />
        )}
      </SettingBlock>
      <SettingBlock title={t("Letzte Zeile")} hint={t("Impressum und Datenschutz gehören auf jede Seite.")}>
        <div data-setting="footer-legal">
          <LinkList
            label={t("Rechtliche Links")}
            groups={[legal(footer.legalLinks)]}
            fieldOf={(_, link = 0) => legalField(link)}
            addLabel={t("Link hinzufügen")}
            max={20}
            onChange={make => edit(before => ({ legalLinks: make([legal(before.legalLinks)])[0].links }))}
            onRemoved={onRemoved}
          />
        </div>
        <div data-place="footer-copyright">
          <Field
            label={t("Copyright")}
            hint={t("{year} wird durch das aktuelle Jahr ersetzt, {name} durch den Namen der Website.")}
          >
            <Input
              data-setting="footer-copyright"
              value={footer.copyright}
              onChange={event => set("copyright", event.target.value)}
            />
          </Field>
        </div>
      </SettingBlock>
    </>
  );
}

/** Something the lower end shows or not, in one line with the heading it stands under. */
function Shown({
  field,
  label,
  hint,
  checked,
  onChange,
  heading,
  onHeading,
  children,
}: {
  field: string;
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  heading?: string;
  onHeading?: (text: string) => void;
  children?: ReactNode;
}) {
  const { t } = useAdminLanguage();
  const headed = checked && onHeading;
  return (
    <li className={styles.shown} data-place={field} data-setting={headed ? undefined : field}>
      <Toggle label={label} hint={hint} checked={checked} onChange={onChange} />
      {headed && (
        <Input
          data-setting={field}
          aria-label={t("Überschrift für „{p1}“", { p1: label })}
          placeholder={t("Ohne Überschrift")}
          value={heading}
          onChange={event => onHeading(event.target.value)}
        />
      )}
      {children && <div className={styles.shownMore}>{children}</div>}
    </li>
  );
}

/** A button of the website: what it says and where it leads, side by side. */
function LinkField({
  label,
  field,
  text,
  href,
  placeholder,
  onText,
  onHref,
}: {
  label: string;
  field: string;
  text: string;
  href: string;
  placeholder: string;
  onText: (text: string) => void;
  onHref: (href: string) => void;
}) {
  const { t } = useAdminLanguage();
  const sources = useContext(SourcesContext);
  const [choosing, setChoosing] = useState(false);
  const target = linkTarget(href, sources, t);
  return (
    <div className="cms-field" role="group" aria-label={label} data-place={field}>
      <span className="cms-label">{label}</span>
      <div className={styles.linkField}>
        <Input
          data-setting={field}
          aria-label={t("Beschriftung")}
          value={text}
          placeholder={placeholder}
          onChange={event => onText(event.target.value)}
        />
        <button type="button" className={styles.linkTarget} aria-haspopup="dialog" onClick={() => setChoosing(true)}>
          <span>{target?.text ?? t("Ziel wählen")}</span>
          <ChevronDown size={16} strokeWidth={1.8} aria-hidden="true" />
        </button>
      </div>
      {choosing && (
        <CanvasLinkDialog
          value={href}
          onClose={() => setChoosing(false)}
          onSelect={next => {
            onHref(next);
            setChoosing(false);
          }}
        />
      )}
    </div>
  );
}
