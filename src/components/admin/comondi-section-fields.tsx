"use client";

import {
  COMONDI_PLANETS,
  comondiPlanetLabels,
  type ComondiPlanet,
  type ComondiSectionGuide,
} from "@/lib/comondi-sections";
import type { ContentItem, MediaAsset, Section, SectionContent } from "@/lib/types";
import { useAdminLanguage } from "./admin-language";
import { Field, Input, Select, Textarea } from "./admin-ui";
import { AppearanceFields } from "./appearance-fields";
import { ImageEditor, type MediaActions } from "./media-manager";
import { StringListEditor } from "./string-list-editor";
import { Block, ButtonFields, Line, More } from "./editor/fields";

/**
 * "Alle Einstellungen" of co:mondi's subpage sections: exactly the fields such a section shows, under the names a
 * visitor would give them (comondiSectionGuides). Everything else comes from the inspector of the starter.
 */
type Change = <K extends keyof SectionContent>(key: K, value: SectionContent[K]) => void;

export function ComondiTexts({
  guide,
  section,
  content,
}: {
  guide: ComondiSectionGuide;
  section: Section;
  content: Change;
}) {
  const { t } = useAdminLanguage();
  const names = guide.section;
  const c = section.content;
  return (
    <>
      <Block title={t("Texte")}>
        <p className="cms-hint" data-comondi-guide="">
          {t(guide.hint)}
        </p>
        <Field label={t(names.heading ?? "Überschrift")}>
          <Line value={c.heading} onText={heading => content("heading", heading)} />
        </Field>
        {names.subheading !== null && (
          <Field label={t(names.subheading ?? "Zusatzzeile")}>
            <Line value={c.subheading || ""} onText={line => content("subheading", line)} />
          </Field>
        )}
        {names.text !== null && (
          <Field label={t(names.text ?? "Text")}>
            <Textarea rows={4} value={c.text || ""} onChange={event => content("text", event.target.value)} />
          </Field>
        )}
        {names.quote && (
          <Field label={t(names.quote)} hint={guide.quoteLines ? t("Eine Angabe je Zeile.") : undefined}>
            <Textarea
              rows={guide.quoteLines ? 7 : 4}
              value={c.quote || ""}
              onChange={event => content("quote", event.target.value)}
            />
          </Field>
        )}
        {names.attribution && (
          <Field label={t(names.attribution)}>
            <Line value={c.attribution || ""} onText={text => content("attribution", text)} />
          </Field>
        )}
        {names.caption && (
          <Field label={t(names.caption)}>
            <Line value={c.caption || ""} onText={text => content("caption", text)} />
          </Field>
        )}
      </Block>
      {(names.primary !== null || names.secondary !== null) && (
        <Block title={t("Knöpfe")}>
          {names.primary !== null && (
            <ButtonFields
              title={t(names.primary ?? "Erster Knopf")}
              add={t("Knopf hinzufügen")}
              text={c.primaryLabel || ""}
              textLabel={t("Text auf dem Knopf")}
              onText={value => content("primaryLabel", value)}
              href={c.primaryHref}
              target={t("Ziel des ersten Knopfs")}
              onHref={href => content("primaryHref", href)}
            />
          )}
          {names.secondary !== null && (
            <ButtonFields
              title={t(names.secondary ?? "Zweiter Knopf")}
              add={t("Zweiten Knopf hinzufügen")}
              text={c.secondaryLabel || ""}
              textLabel={t("Text auf dem Knopf")}
              onText={value => content("secondaryLabel", value)}
              href={c.secondaryHref}
              target={t("Ziel des zweiten Knopfs")}
              onHref={href => content("secondaryHref", href)}
            />
          )}
        </Block>
      )}
    </>
  );
}

export function ComondiItemFields({
  names,
  item,
  index,
  media,
  onUpload,
  onChange,
}: {
  names: NonNullable<ComondiSectionGuide["item"]>;
  item: ContentItem;
  index: number;
  media: MediaAsset[];
  onUpload: MediaActions["onUpload"];
  onChange: (item: ContentItem) => void;
}) {
  const { t } = useAdminLanguage();
  const change = (next: Partial<ContentItem>) => onChange({ ...item, ...next });
  const target = t("Linkziel für Eintrag {p1}", { p1: String(index + 1) });
  return (
    <>
      <Field label={t(names.title ?? "Überschrift")}>
        <Line data-collection-title="" value={item.title} onText={title => change({ title })} />
      </Field>
      {names.meta && (
        <Field label={t(names.meta)}>
          <Line value={item.meta || ""} onText={meta => change({ meta })} />
        </Field>
      )}
      {names.label && names.href === null && (
        <Field label={t(names.label)}>
          <Line value={item.label || ""} onText={label => change({ label })} />
        </Field>
      )}
      {names.text !== null && (
        <Field label={t(names.text ?? "Beschreibung")}>
          <Textarea value={item.text} rows={3} onChange={event => change({ text: event.target.value })} />
        </Field>
      )}
      {names.image && (
        <ImageEditor
          value={item.image}
          onChange={image => change({ image })}
          media={media}
          onUpload={onUpload}
          label={t(names.image)}
        />
      )}
      {names.details && (
        <StringListEditor
          label={t(names.details)}
          itemLabel={t("Listenpunkt")}
          values={item.details || []}
          onChange={details => change({ details })}
          placeholder={t("Ein einzelner Listenpunkt")}
        />
      )}
      {names.tags && (
        <StringListEditor
          label={t(names.tags)}
          itemLabel={t("Begriff")}
          values={item.tags || []}
          onChange={tags => change({ tags })}
          placeholder={t("Ein einzelner Begriff")}
        />
      )}
      {names.href && (
        <ButtonFields
          title={t(names.href)}
          text={item.label || ""}
          textLabel={t(names.label || "Text des Links")}
          onText={names.label ? label => change({ label }) : undefined}
          allowEmpty
          href={item.href}
          target={target}
          onHref={href => change({ href })}
        />
      )}
      {names.email && (
        <Field label={t(names.email)}>
          <Input type="email" value={item.email || ""} onChange={event => change({ email: event.target.value })} />
        </Field>
      )}
      {names.phone && (
        <Field label={t(names.phone)}>
          <Input type="tel" value={item.phone || ""} onChange={event => change({ phone: event.target.value })} />
        </Field>
      )}
      <More label={t("Mehr zu diesem Eintrag")} detail={t("Eigene Farben und Schrift")}>
        <AppearanceFields item value={item.appearance} onChange={appearance => change({ appearance })} />
      </More>
    </>
  );
}

/** Which planet an opening or a service diagram shows. The planet of the opening colours the whole page. */
export function PlanetChoice({ section, onChange }: { section: Section; onChange: (section: Section) => void }) {
  const { t } = useAdminLanguage();
  return (
    <Block title={t("Planet und Motiv")}>
      <Field
        label={t("Planet")}
        hint={t(
          "Bestimmt den Planeten des Einstiegs und das Motiv des Leistungsbilds. Der Planet des Einstiegs färbt die ganze Seite ein.",
        )}
      >
        <Select
          value={section.design.comondiPlanet ?? "jupiter"}
          onChange={event =>
            onChange({
              ...section,
              design: { ...section.design, comondiPlanet: event.target.value as ComondiPlanet },
            })
          }
        >
          {COMONDI_PLANETS.map(planet => (
            <option key={planet} value={planet}>
              {t(comondiPlanetLabels[planet])}
            </option>
          ))}
        </Select>
      </Field>
    </Block>
  );
}
