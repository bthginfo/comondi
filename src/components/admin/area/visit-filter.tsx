"use client";

import { useId, useState, type FormEvent } from "react";
import type { AnalyticsFilters } from "@/lib/analytics/model";
import type { AnalyticsReport } from "@/lib/analytics/report";
import { hasBilingualHomepage, publishedPagePath } from "@/lib/site-languages";
import type { WebsiteContent } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { Button, Field, Input, Modal, Notice, Select, Toggle } from "../admin-ui";
import { dayAt, daysBetween } from "./visit-words";
import styles from "./visit-forms.module.css";

/** Every public page and post with its address, for choices in the statistics. */
export function publicPlaces(content: WebsiteContent | undefined) {
  if (!content) return [];
  const bilingual = hasBilingualHomepage(content.pages);
  const blog = "/" + (content.config.blog?.slug ?? "blog");
  return [
    ...content.pages.map(page => ({ path: publishedPagePath(page.slug, bilingual), title: page.title })),
    ...(content.posts ?? [])
      .filter(post => post.status === "published")
      .map(post => ({ path: `${blog}/${post.slug}`, title: post.title })),
  ];
}

/** An own period and everything the numbers can be narrowed to at once. */
export function VisitFilter({
  filters,
  report,
  content,
  names,
  onApply,
  onClose,
}: {
  filters: AnalyticsFilters;
  report: AnalyticsReport;
  content?: WebsiteContent;
  names: { source: (value: string) => string; country: (value: string) => string };
  onApply: (filters: AnalyticsFilters) => void;
  onClose: () => void;
}) {
  const { t } = useAdminLanguage();
  const [draft, setDraft] = useState(filters);
  const [error, setError] = useState("");
  const form = useId();
  const set = (change: Partial<AnalyticsFilters>) => setDraft(before => ({ ...before, ...change }));
  const places = publicPlaces(content);
  if (draft.path && !places.some(place => place.path === draft.path))
    places.push({ path: draft.path, title: draft.path });
  const known = (rows: { name: string }[], value: string) => [
    ...new Set([...(value ? [value] : []), ...rows.map(row => row.name)]),
  ];
  function apply(event: FormEvent) {
    event.preventDefault();
    if (!draft.from || !draft.to || draft.from > draft.to || daysBetween(draft.from, draft.to) > 366)
      return setError(t("Wählen Sie einen Zeitraum von höchstens 366 Tagen."));
    onApply(draft);
  }
  return (
    <Modal
      title={t("Zeitraum und Filter")}
      onClose={onClose}
      footer={
        <>
          <Button
            type="button"
            variant="quiet"
            onClick={() => set({ device: "", path: "", source: "", campaign: "", country: "" })}
          >
            {t("Filter leeren")}
          </Button>
          <Button type="submit" form={form} variant="primary">
            {t("Zahlen zeigen")}
          </Button>
        </>
      }
    >
      <form id={form} className={styles.form} onSubmit={apply} noValidate>
        {error && <Notice tone="error">{error}</Notice>}
        <div className={styles.pair}>
          <Field label={t("Von")}>
            <Input
              type="date"
              value={draft.from}
              max={dayAt(0)}
              onChange={event => set({ from: event.target.value })}
            />
          </Field>
          <Field label={t("Bis")}>
            <Input type="date" value={draft.to} max={dayAt(0)} onChange={event => set({ to: event.target.value })} />
          </Field>
        </div>
        <Field label={t("Seite")}>
          <Select value={draft.path} onChange={event => set({ path: event.target.value })}>
            <option value="">{t("Alle Seiten")}</option>
            {places.map(place => (
              <option key={place.path} value={place.path}>
                {place.title}
              </option>
            ))}
          </Select>
        </Field>
        <div className={styles.pair}>
          <Field label={t("Herkunft")}>
            <Select value={draft.source} onChange={event => set({ source: event.target.value })}>
              <option value="">{t("Jede Herkunft")}</option>
              {known(report.sources, draft.source).map(value => (
                <option key={value} value={value}>
                  {names.source(value) === value ? value : `${names.source(value)} (${value})`}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("Gerät")}>
            <Select value={draft.device} onChange={event => set({ device: event.target.value })}>
              <option value="">{t("Alle Geräte")}</option>
              <option value="mobile">{t("Handy")}</option>
              <option value="desktop">{t("Computer")}</option>
              <option value="tablet">{t("Tablet")}</option>
            </Select>
          </Field>
          <Field label={t("Land")}>
            <Select value={draft.country} onChange={event => set({ country: event.target.value })}>
              <option value="">{t("Alle Länder")}</option>
              {known(report.countries, draft.country).map(value => (
                <option key={value} value={value}>
                  {names.country(value)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("Kampagne")}>
            <Select value={draft.campaign} onChange={event => set({ campaign: event.target.value })}>
              <option value="">{t("Alle Besuche")}</option>
              {known(report.campaigns, draft.campaign).map(value => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Toggle
          checked={draft.compare}
          onChange={compare => set({ compare })}
          label={t("Mit der Zeit davor vergleichen")}
        />
      </form>
    </Modal>
  );
}
