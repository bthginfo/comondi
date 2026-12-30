"use client";

import { useRef, type ReactNode } from "react";
import { Braces, ImagePlus, RotateCcw } from "lucide-react";
import type { DocumentDesign } from "@/lib/business/design";
import type { BusinessSettings } from "@/lib/business/settings";
import { defaultEmailTemplates } from "@/lib/email-templates";
import { useAdminLanguage } from "../admin-language";
import { Button, Field, Input, Textarea, Toggle } from "../admin-ui";
import { MoreMenu, Segments } from "../area/area";
import { ColorField } from "../color-field";
import { bodyKey, insertable, sheetNames, subjectKey, written, type LetterKind, type SheetKind } from "./sheets";
import styles from "./papers.module.css";

export type GroupId = "text" | "look" | "details" | "sender" | "end" | "invoices";
export type Change = (change: (settings: BusinessSettings) => BusinessSettings) => void;

/** One subject of the fields. The groups that belong to the sheet stand open, the others wait behind their name. */
function Group({
  title,
  hint,
  open,
  onOpen,
  children,
}: {
  title: string;
  hint?: string;
  open: boolean;
  onOpen: (open: boolean) => void;
  children: ReactNode;
}) {
  return (
    <details className={styles.group} open={open}>
      <summary
        onClick={event => {
          event.preventDefault();
          onOpen(!open);
        }}
      >
        <h2>{title}</h2>
      </summary>
      <div className={styles.fields}>
        {hint && <p>{hint}</p>}
        {children}
      </div>
    </details>
  );
}

/** A size that is easier to see than to say: a slider with its value. */
function Size({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className={styles.size}>
      <span>
        {label} <output>{value}</output>
      </span>
      <input type="range" min={min} max={max} value={value} onChange={event => onChange(Number(event.target.value))} />
    </label>
  );
}

/** The fields beside a sheet. What applies to every sheet is the same group everywhere. */
export function PaperFields({
  sheet,
  settings,
  change,
  colours,
  logoBusy,
  onLogo,
  isOpen,
  onOpen,
}: {
  sheet: SheetKind;
  settings: BusinessSettings;
  change: Change;
  /** The colours of the website, for one click. */
  colours: readonly string[];
  logoBusy: boolean;
  onLogo: (file: File | undefined) => void;
  isOpen: (group: GroupId) => boolean;
  onOpen: (group: GroupId, open: boolean) => void;
}) {
  const { t, language } = useAdminLanguage();
  const { design, profile } = settings;
  const setDesign = <K extends keyof DocumentDesign>(key: K, value: DocumentDesign[K]) =>
    change(now => ({ ...now, design: { ...now.design, [key]: value } }));
  const setProfile = <K extends keyof BusinessSettings["profile"]>(key: K, value: BusinessSettings["profile"][K]) =>
    change(now => ({ ...now, profile: { ...now.profile, [key]: value } }));
  const group = (id: GroupId) => ({ open: isOpen(id), onOpen: (open: boolean) => onOpen(id, open) });
  return (
    <>
      {sheet !== "document" && (
        <Group title={t(sheetNames[sheet].name)} {...group("text")}>
          <LetterText key={sheet} kind={sheet} settings={settings} change={change} />
        </Group>
      )}
      <Group title={t("Aussehen")} hint={t("Gilt für Belege und E-Mails.")} {...group("look")}>
        <div className={styles.logo} data-place="logo">
          {design.logoDataUrl && (
            <span style={{ background: design.paper }}>
              <img src={design.logoDataUrl} alt={t("Aktuelles Logo")} />
            </span>
          )}
          <label className="cms-button cms-button--default" aria-busy={logoBusy || undefined}>
            <ImagePlus size={16} aria-hidden="true" />
            {t(design.logoDataUrl ? "Logo ersetzen" : "Logo hochladen")}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={logoBusy}
              onChange={event => {
                onLogo(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </label>
          {design.logoDataUrl && (
            <Button variant="quiet" onClick={() => setDesign("logoDataUrl", "")}>
              {t("Entfernen")}
            </Button>
          )}
          <p>{t("PNG, JPEG oder WebP bis 2 MB. Sie können es auch auf das Blatt ziehen.")}</p>
        </div>
        <div data-place="brand">
          <Field
            label={t("Markenname")}
            hint={t(
              design.logoDataUrl
                ? "Steht im Betreff und im Postfach. Auf dem Blatt steht Ihr Logo."
                : "Steht oben auf dem Blatt, im Betreff und im Postfach.",
            )}
          >
            <Input
              maxLength={100}
              value={design.brandName}
              onChange={event => setDesign("brandName", event.target.value)}
            />
          </Field>
        </div>
        <div data-place="accent">
          <ColorField
            label={t("Akzentfarbe")}
            value={design.accent}
            onChange={value => value && setDesign("accent", value)}
          />
          {colours.length > 0 && (
            <div className={styles.swatches} role="group" aria-label={t("Farben der Website")}>
              {colours.map(colour => (
                <button
                  key={colour}
                  type="button"
                  aria-pressed={colour === design.accent.toLowerCase()}
                  aria-label={t("Farbe {colour} der Website", { colour })}
                  title={colour}
                  style={{ background: colour }}
                  onClick={() => setDesign("accent", colour)}
                />
              ))}
              <span>{t("Farben der Website")}</span>
            </div>
          )}
        </div>
        {sheet === "document" && (
          <div className={styles.choice}>
            <span>{t("Aufbau")}</span>
            <Segments
              label={t("Aufbau")}
              value={design.layout}
              options={[
                { value: "editorial", label: t("Großzügig") },
                { value: "classic", label: t("Klassisch") },
                { value: "compact", label: t("Kompakt") },
              ]}
              onChange={value => setDesign("layout", value)}
            />
          </div>
        )}
      </Group>
      <Group title={t("Absender")} hint={t("Steht oben und unten auf jedem Beleg.")} {...group("sender")}>
        <div className={styles.fields} data-place="sender">
          <Field label={t("Vollständiger Anbietername")}>
            <Input maxLength={200} value={profile.name} onChange={event => setProfile("name", event.target.value)} />
          </Field>
          <Field label={t("Vollständige Anschrift")}>
            <Textarea
              rows={3}
              maxLength={600}
              value={profile.address}
              onChange={event => setProfile("address", event.target.value)}
            />
          </Field>
          <Field label={t("E-Mail-Adresse")}>
            <Input type="email" value={profile.email} onChange={event => setProfile("email", event.target.value)} />
          </Field>
          <Field label={t("Telefon")}>
            <Input
              type="tel"
              maxLength={100}
              value={profile.phone}
              onChange={event => setProfile("phone", event.target.value)}
            />
          </Field>
          <Field label={t("USt-IdNr. oder Steuernummer")}>
            <Input maxLength={100} value={profile.taxId} onChange={event => setProfile("taxId", event.target.value)} />
          </Field>
        </div>
        <div data-place="iban">
          <Field label="IBAN" hint={t("Nur nötig, wenn jemand überweisen soll.")}>
            <Input maxLength={50} value={profile.iban} onChange={event => setProfile("iban", event.target.value)} />
          </Field>
        </div>
        <div className={styles.choice}>
          <span>{t("Umsatzsteuer")}</span>
          <Segments
            label={t("Umsatzsteuer")}
            value={profile.taxMode}
            options={[
              { value: "vat", label: t("Wird berechnet") },
              { value: "small_business", label: t("Kleinunternehmen") },
            ]}
            onChange={value => setProfile("taxMode", value)}
          />
        </div>
      </Group>
      {sheet === "document" && (
        <Group title={t("Schluss")} {...group("end")}>
          <div data-place="closing">
            <Field label={t("Abschlusstext")} hint={t("Steht unter dem Betrag.")}>
              <Textarea
                rows={2}
                maxLength={500}
                value={design.paymentNote}
                onChange={event => setDesign("paymentNote", event.target.value)}
              />
            </Field>
          </div>
          <FooterField design={design} onChange={value => setDesign("footer", value)} />
        </Group>
      )}
      <Group title={t("Papier und Maße")} {...group("details")}>
        <div className={styles.pair}>
          <ColorField label={t("Textfarbe")} value={design.ink} onChange={value => value && setDesign("ink", value)} />
          <ColorField
            label={t("Papierfarbe")}
            value={design.paper}
            onChange={value => value && setDesign("paper", value)}
          />
        </div>
        <Size
          label={t("Breite des Logos")}
          value={design.logoWidth}
          min={60}
          max={200}
          onChange={value => setDesign("logoWidth", value)}
        />
        <div className={styles.choice}>
          <span>{t("Logoposition")}</span>
          <Segments
            label={t("Logoposition")}
            value={design.logoAlign}
            options={[
              { value: "left", label: language === "en" ? "Left" : "Links" },
              { value: "right", label: t("Rechts") },
            ]}
            onChange={value => setDesign("logoAlign", value)}
          />
        </div>
        {sheet === "document" ? (
          <div className={styles.choice}>
            <span>{t("Schrift der PDFs")}</span>
            <Segments
              label={t("Schrift der PDFs")}
              value={design.font}
              options={[
                { value: "outfit", label: "Outfit" },
                { value: "manrope", label: "Manrope" },
              ]}
              onChange={value => setDesign("font", value)}
            />
          </div>
        ) : (
          <>
            <ColorField
              label={t("E-Mail-Hintergrund")}
              value={design.emailBackground}
              onChange={value => value && setDesign("emailBackground", value)}
            />
            <Size
              label={t("Rundung des Knopfs")}
              value={design.buttonRadius}
              min={0}
              max={20}
              onChange={value => setDesign("buttonRadius", value)}
            />
            <FooterField design={design} onChange={value => setDesign("footer", value)} />
          </>
        )}
      </Group>
      {sheet === "document" && (
        <Group title={t("Rechnungen")} {...group("invoices")}>
          <Toggle
            label={t("Für neue bezahlte Shop-Bestellungen Rechnungen erstellen")}
            checked={settings.invoiceEnabled}
            onChange={invoiceEnabled => change(now => ({ ...now, invoiceEnabled }))}
            hint={t(
              "Benötigt vollständigen Anbieter, Rechnungsadresse und ausdrücklich gewählte Steuerregeln. Ältere Bestellbelege bleiben erhalten.",
            )}
          />
        </Group>
      )}
    </>
  );
}

function FooterField({ design, onChange }: { design: DocumentDesign; onChange: (value: string) => void }) {
  const { t } = useAdminLanguage();
  return (
    <div data-place="footer">
      <Field label={t("Zusätzliche Fußzeile")} hint={t("Darunter stehen immer die Angaben aus „Absender“.")}>
        <Textarea rows={2} maxLength={500} value={design.footer} onChange={event => onChange(event.target.value)} />
      </Field>
    </div>
  );
}

/** Subject and text of one automatic message. Values like the order number are put in by name. */
function LetterText({ kind, settings, change }: { kind: LetterKind; settings: BusinessSettings; change: Change }) {
  const { t } = useAdminLanguage();
  const text = useRef<HTMLDivElement>(null);
  const subject = subjectKey(kind);
  const body = bodyKey(kind);
  const write = (key: typeof subject, value: string) =>
    change(now => ({ ...now, templates: { ...now.templates, [key]: value } }));
  const changed = [subject, body].some(key => written(settings, key) !== defaultEmailTemplates[key]);
  function insert(name: string) {
    const area = text.current?.querySelector("textarea");
    const now = written(settings, body);
    const start = area?.selectionStart ?? now.length;
    const end = area?.selectionEnd ?? start;
    const part = `{${name}}`;
    write(body, now.slice(0, start) + part + now.slice(end));
    requestAnimationFrame(() => {
      area?.focus();
      area?.setSelectionRange(start + part.length, start + part.length);
    });
  }
  return (
    <>
      <div data-place="subject">
        <Field label={t("Betreff")}>
          <Input
            maxLength={200}
            value={written(settings, subject)}
            onChange={event => write(subject, event.target.value)}
          />
        </Field>
      </div>
      <div data-place="message" ref={text}>
        <Field
          label={t("Nachricht")}
          hint={t("Was in geschweiften Klammern steht, wird beim Versand eingesetzt, zum Beispiel die Bestellnummer.")}
        >
          <Textarea
            className={styles.message}
            rows={10}
            maxLength={10000}
            value={written(settings, body)}
            onChange={event => write(body, event.target.value)}
          />
        </Field>
      </div>
      <div className={styles.tools}>
        <MoreMenu
          label={t("Angabe einfügen")}
          text={t("Angabe einfügen")}
          icon={Braces}
          align="start"
          items={insertable[kind].map(([name, label]) => ({ label: t(label), onSelect: () => insert(name) }))}
        />
        {changed && (
          <Button
            variant="quiet"
            onClick={() =>
              change(now => ({
                ...now,
                templates: {
                  ...now.templates,
                  [subject]: defaultEmailTemplates[subject],
                  [body]: defaultEmailTemplates[body],
                },
              }))
            }
          >
            <RotateCcw size={16} aria-hidden="true" />
            {t("Standardtext")}
          </Button>
        )}
      </div>
    </>
  );
}
