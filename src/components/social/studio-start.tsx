"use client";

// The start of the Social Studio: the formats on their shelf as real templates of the website, below them the recent
// designs and all templates. A click opens the workroom at once.

import { useMemo, useState, type ReactNode } from "react";
import { Archive, CalendarDays, Copy, Sparkles, SquarePen } from "lucide-react";
import { MenuItem, MenuLine } from "@/components/admin/admin-kit";
import { Button, Notice } from "@/components/admin/admin-ui";
import { useAdminLanguage } from "@/components/admin/admin-language";
import { AreaTools, Segments } from "@/components/admin/area/area";
import { daysAgo, localeOf, shortTime, spokenTime } from "@/components/admin/area/words";
import { needsTools } from "@/components/admin/studio/overview";
import { FormatShelf, StartPage, StartSection, WorkCard, WorkGrid } from "@/components/admin/studio/start";
import { templateIn, type TemplatePictures } from "@/lib/social/catalog";
import { formatOf, type SocialBrandProfile, type SocialProject, type SocialProjectSummary } from "@/lib/social/model";
import { CanvasPreview } from "./canvas-preview";
import { PLAIN_FORMATS } from "./studio-bar";
import { coverProject, socialTransitionName } from "./studio-api";
import styles from "./social.module.css";

export type NewDesign = "post" | "carousel" | "square" | "story" | "reel" | "landscape";
interface Place {
  id: NewDesign;
  label: string;
  note: string;
  tall: number;
  ratio: number;
  /** Templates in the stack, the front one first. */
  sheets: [string, "own" | "portrait" | "square" | "story" | "landscape"][];
}
const SHELF: Place[] = [
  {
    id: "post",
    label: "Beitrag",
    note: "1080 × 1350",
    tall: 262,
    ratio: 0.8,
    sheets: [
      ["template-post-01", "own"],
      ["template-post-07", "own"],
      ["template-post-08", "own"],
    ],
  },
  {
    id: "carousel",
    label: "Karussell",
    note: "mehrere Seiten",
    tall: 262,
    ratio: 0.8,
    sheets: [
      ["template-post-03", "own"],
      ["template-post-04", "portrait"],
      ["template-post-06", "portrait"],
    ],
  },
  {
    id: "square",
    label: "Quadrat",
    note: "1080 × 1080",
    tall: 208,
    ratio: 1,
    sheets: [
      ["template-post-06", "own"],
      ["template-post-02", "own"],
    ],
  },
  {
    id: "story",
    label: "Story",
    note: "1080 × 1920",
    tall: 312,
    ratio: 0.5625,
    sheets: [
      ["template-post-04", "story"],
      ["template-post-08", "story"],
    ],
  },
  {
    id: "reel",
    label: "Reel",
    note: "Video, bis 90 Sek.",
    tall: 312,
    ratio: 0.5625,
    sheets: [
      ["template-reel-01", "own"],
      ["template-reel-02", "own"],
    ],
  },
  {
    id: "landscape",
    label: "Querformat",
    note: "1080 × 566",
    tall: 128,
    ratio: 1.908,
    sheets: [
      ["template-post-05", "own"],
      ["template-post-01", "landscape"],
    ],
  },
];
type Filter = "all" | "post" | "reel";

export function SocialStart({
  projects,
  brand,
  pictures,
  templates,
  opening,
  openId,
  error,
  nav,
  disabled,
  onNew,
  onImport,
  onTemplate,
  onNear,
  onOpen,
  onPlan,
  onCopy,
  onArchive,
  onAssistant,
}: {
  /** Saved designs, the latest first. */
  projects: SocialProjectSummary[];
  brand: SocialBrandProfile;
  pictures: TemplatePictures;
  templates: SocialProject[];
  /** The design on its way from the server. */
  opening: string | null;
  /** The design that lies in the workroom: its picture has moved there. */
  openId: string | null;
  error: string;
  nav: ReactNode;
  disabled: boolean;
  onNew: (id: NewDesign) => void;
  onImport: () => void;
  onTemplate: (template: SocialProject) => void;
  onNear: (id: string) => void;
  onOpen: (id: string) => void;
  onPlan?: (id: string) => void;
  onCopy: (id: string) => void;
  onArchive: (item: SocialProjectSummary) => void;
  /** Only with the assistant switched on. */
  onAssistant?: () => void;
}) {
  const { t, language } = useAdminLanguage();
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [kind, setKind] = useState<Filter>("all");
  const last = projects[0];
  const stacks = useMemo(
    () =>
      SHELF.map(place => ({
        ...place,
        projects: place.sheets.flatMap(([id, format]) => {
          const template = templates.find(item => item.id === id);
          const project = format === "own" || !template ? template : templateIn(id, format, brand, pictures);
          return project ? [project] : [];
        }),
      })),
    [templates, brand, pictures],
  );
  const covers = useMemo(() => new Map(projects.map(item => [item.id, coverProject(item, brand)])), [projects, brand]);
  const needle = query.trim().toLocaleLowerCase("de");
  const visible = projects.filter(
    item =>
      (kind === "all" || item.kind === kind) &&
      (!needle || `${item.title} ${item.tags.join(" ")}`.toLocaleLowerCase("de").includes(needle)),
  );
  const both = projects.some(item => item.kind === "post") && projects.some(item => item.kind === "reel");
  const when = (value: string) => {
    const days = daysAgo(value);
    if (days === 0) return t("heute, {time}", { time: shortTime(value, language) });
    if (days === 1) return t("gestern, {time}", { time: shortTime(value, language) });
    return new Intl.DateTimeFormat(localeOf(language), { day: "numeric", month: "long" }).format(new Date(value));
  };
  const kindOf = (item: SocialProjectSummary) => {
    const name = item.kind === "reel" ? t("Reel") : item.slides > 1 ? t("Karussell") : t(PLAIN_FORMATS[item.formatId]);
    return item.slides > 1 ? t("{format}, {count} Seiten", { format: name, count: item.slides }) : name;
  };
  return (
    <StartPage
      data-social-start=""
      title={t("Social-Studio")}
      state={
        last ? (
          <p>
            {t("Zuletzt bearbeitet:")}{" "}
            <button type="button" onPointerEnter={() => onNear(last.id)} onClick={() => onOpen(last.id)}>
              {last.title}
            </button>
            {last.updatedAt ? `, ${spokenTime(last.updatedAt, language)}.` : "."}
          </p>
        ) : (
          <p>{t("Farben, Schriften und Logo kommen aus Ihrer Website.")}</p>
        )
      }
      actions={
        <>
          {nav}
          {onAssistant && (
            <Button onClick={onAssistant}>
              <Sparkles size={17} strokeWidth={1.75} aria-hidden="true" />
              {t("Beitrag vorschlagen lassen")}
            </Button>
          )}
        </>
      }
    >
      <FormatShelf
        label={t("Format wählen")}
        formats={stacks.map(place => ({
          id: place.id,
          label: t(place.label),
          note: t(place.note),
          tall: place.tall,
          ratio: place.ratio,
          data: { "data-shelf": place.id },
          onOpen: () => !disabled && onNew(place.id),
          sheets: size =>
            place.projects.map(project => (
              <CanvasPreview key={project.id} project={project} label="" width={size.width} />
            )),
        }))}
        more={{
          label: t("Mitbringen"),
          note: t("gesicherte Datei"),
          data: { "data-shelf": "import" },
          onOpen: onImport,
        }}
      />
      {error && <Notice tone="error">{t(error)}</Notice>}
      {projects.length > 0 && (
        <StartSection
          title={t("Weiterarbeiten")}
          end={
            needsTools(projects.length, query, kind !== "all") ? (
              <AreaTools
                search={{
                  value: query,
                  onChange: setQuery,
                  label: t("Designs suchen"),
                  placeholder: t("Name oder Stichwort"),
                  open: searching,
                  onOpen: setSearching,
                }}
              >
                {(both || kind !== "all") && (
                  <Segments
                    label={t("Designs filtern")}
                    value={kind}
                    options={[
                      { value: "all", label: t("Alle") },
                      { value: "post", label: t("Beiträge") },
                      { value: "reel", label: t("Reels") },
                    ]}
                    onChange={setKind}
                  />
                )}
              </AreaTools>
            ) : undefined
          }
        >
          {visible.length ? (
            <WorkGrid
              label={t("Ihre Designs")}
              items={visible}
              itemKey={item => item.id}
              ratio={item => formatOf(item).width / formatOf(item).height}
            >
              {(item, size) => (
                <WorkCard
                  name={item.title}
                  meta={kindOf(item)}
                  hint={item.updatedAt ? when(item.updatedAt) : undefined}
                  openLabel={t("{name} öffnen", { name: item.title })}
                  size={size}
                  opening={opening === item.id}
                  transitionName={openId === item.id ? undefined : socialTransitionName(item.id)}
                  badge={
                    item.kind === "reel"
                      ? t("{seconds} Sek.", { seconds: Math.round(item.durationMs / 1000) })
                      : undefined
                  }
                  onNear={() => onNear(item.id)}
                  onOpen={() => onOpen(item.id)}
                  data={{ "data-open-social": item.id }}
                  menuLabel={t("Aktionen für {name}", { name: item.title })}
                  menu={
                    <>
                      <MenuItem icon={SquarePen} onSelect={() => onOpen(item.id)}>
                        {t("Öffnen")}
                      </MenuItem>
                      {onPlan && (
                        <MenuItem icon={CalendarDays} onSelect={() => onPlan(item.id)}>
                          {t("Termin planen")}
                        </MenuItem>
                      )}
                      <MenuItem icon={Copy} onSelect={() => onCopy(item.id)}>
                        {t("Kopie bearbeiten")}
                      </MenuItem>
                      <MenuLine />
                      <MenuItem icon={Archive} onSelect={() => onArchive(item)}>
                        {t("Archivieren …")}
                      </MenuItem>
                    </>
                  }
                >
                  <CanvasPreview project={covers.get(item.id)!} label="" width={size.width} />
                </WorkCard>
              )}
            </WorkGrid>
          ) : (
            <p className={styles.quiet}>{needle ? t("Kein Design mit diesem Namen.") : t("Hier liegt noch nichts.")}</p>
          )}
        </StartSection>
      )}
      <StartSection title={t("Vorlagen")}>
        <WorkGrid
          label={t("Vorlagen")}
          items={templates}
          itemKey={item => item.id}
          square={176}
          ratio={item => formatOf(item).width / formatOf(item).height}
        >
          {(item, size) => (
            <WorkCard
              name={t(item.title)}
              meta={
                item.kind === "reel"
                  ? t("Reel, {count} Seiten", { count: item.slides.length })
                  : t(PLAIN_FORMATS[item.formatId])
              }
              openLabel={t("Mit der Vorlage {name} beginnen", { name: t(item.title) })}
              size={size}
              onOpen={() => !disabled && onTemplate(item)}
              data={{ "data-template": item.id }}
            >
              <CanvasPreview project={item} label="" width={size.width} />
            </WorkCard>
          )}
        </WorkGrid>
      </StartSection>
    </StartPage>
  );
}
