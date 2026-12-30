"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type TextareaHTMLAttributes } from "react";
import {
  ArrowDown,
  ArrowUp,
  Heading,
  ImagePlus,
  Minus,
  MousePointerClick,
  Plus,
  Replace,
  Text,
  Trash2,
} from "lucide-react";
import { newsletterLink, type Block, type Brand, type CampaignDraft } from "@/lib/newsletter/model";
import { buttonText } from "@/lib/newsletter/render";
import { useAdminLanguage } from "../admin-language";
import { Menu, MenuItem } from "../admin-kit";
import { MoreMenu, type MenuEntry } from "../area/area";
import { LinkPicker } from "../link-picker";
import { MOST_BLOCKS, blockNames, newBlock, type BlockKind, type Spot } from "./issues";
import styles from "./newsletter.module.css";

const blockIcons = { text: Text, image: ImagePlus, button: MousePointerClick, rule: Minus };
const kinds = Object.keys(blockNames) as BlockKind[];

/** A text that is written where it stands: as high as its words, without a box. */
export function Lines({
  value,
  onChange,
  single,
  onNext,
  className = "",
  ...props
}: Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "onChange" | "value"> & {
  value: string;
  onChange: (value: string) => void;
  /** One line of text that may wrap; Enter goes on to the next place. */
  single?: boolean;
  onNext?: () => void;
}) {
  return (
    <span className={`${styles.lines} ${className}`} data-value={value || props.placeholder}>
      <textarea
        rows={1}
        {...props}
        value={value}
        onChange={event => onChange(single ? event.target.value.replace(/\s*\n\s*/g, " ") : event.target.value)}
        onKeyDown={event => {
          if (!single || event.key !== "Enter" || event.nativeEvent.isComposing) return;
          event.preventDefault();
          onNext?.();
        }}
      />
    </span>
  );
}

export interface PaperFocus {
  spot: Spot;
  /** Counts up, so the same place can be asked for again. */
  id: number;
}

/**
 * The issue as a letter: everything is written where it will stand, in the colours and the typeface of the mail. What
 * belongs to the workspace and not to the letter wears the colours of the workspace.
 */
export function LetterPaper({
  draft,
  brand,
  focus,
  onChange,
  onChoosePicture,
  onRemoved,
}: {
  draft: CampaignDraft;
  brand: Brand;
  focus: PaperFocus | null;
  onChange: (draft: CampaignDraft) => void;
  onChoosePicture: (block: string) => void;
  /** A block was taken out of its place; it can be put back there. */
  onRemoved: (block: Block, index: number) => void;
}) {
  const { t } = useAdminLanguage();
  const paper = useRef<HTMLDivElement>(null);
  const { blocks, design } = draft;
  // Headings that are still empty but were asked for: they stay as long as the letter is open.
  const [titled, setTitled] = useState<ReadonlySet<string>>(new Set());
  const [added, setAdded] = useState<string>();
  const change = (next: Block[]) => onChange({ ...draft, blocks: next });
  const write = (id: string, part: Partial<Block>) =>
    change(blocks.map(block => (block.id === id ? ({ ...block, ...part } as Block) : block)));

  const reach = useCallback((spot: Spot) => {
    const block = paper.current?.querySelector<HTMLElement>(`[data-block="${CSS.escape(spot)}"]`);
    if (!block) return;
    (block.querySelector<HTMLElement>("textarea, [data-first]") ?? block).focus({ preventScroll: true });
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    block.scrollIntoView({ block: "center", behavior: calm ? "instant" : "smooth" });
  }, []);
  useEffect(() => {
    if (focus) reach(focus.spot);
  }, [focus, reach]);
  useEffect(() => {
    if (!added) return;
    reach(added);
    setAdded(undefined);
  }, [added, reach]);

  function add(kind: BlockKind, index: number) {
    if (blocks.length >= MOST_BLOCKS) return;
    const block = newBlock(kind, t("Mehr erfahren"));
    if (kind === "text") setTitled(current => new Set(current).add(block.id));
    change([...blocks.slice(0, index), block, ...blocks.slice(index)]);
    if (kind === "image") onChoosePicture(block.id);
    else setAdded(block.id);
  }
  function move(index: number, by: number) {
    const next = [...blocks];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    change(next);
  }
  function remove(index: number) {
    change(blocks.filter((_, position) => position !== index));
    onRemoved(blocks[index], index);
  }
  /** From the heading of a text on to its words. */
  const toBody = (id: string) =>
    paper.current?.querySelector<HTMLElement>(`[data-block="${CSS.escape(id)}"] textarea[data-body]`)?.focus();

  const colours = {
    "--paper": design.paper,
    "--ink": design.ink,
    "--accent": design.accent,
    "--on-accent": buttonText(design.accent),
    "--around": design.background,
    "--face": design.font === "editorial" ? "Georgia, serif" : "Arial, Helvetica, sans-serif",
    "--round": design.radius === "soft" ? "20px" : "0px",
    "--button-round": design.radius === "soft" ? "8px" : "0px",
  } as CSSProperties;
  const legal = [brand.legalName, brand.address, brand.email].filter(Boolean).join("\n");
  const firstEmpty = blocks[0]?.type === "text" && !blocks[0].heading && !blocks[0].body ? blocks[0].id : undefined;

  return (
    <div className={styles.stage} style={colours}>
      <div className={styles.paper} ref={paper}>
        <p className={styles.brand}>{brand.name}</p>
        <div className={styles.content}>
          {blocks.map((block, index) => {
            const heading =
              block.type === "text" && (Boolean(block.heading) || titled.has(block.id) || block.id === firstEmpty);
            const entries: (MenuEntry | false)[] = [
              block.type === "text" &&
                !heading && {
                  label: t("Überschrift ergänzen"),
                  icon: Heading,
                  onSelect: () => {
                    setTitled(current => new Set(current).add(block.id));
                    setAdded(block.id);
                  },
                },
              block.type === "image" &&
                Boolean(block.src) && {
                  label: t("Bild austauschen"),
                  icon: Replace,
                  onSelect: () => onChoosePicture(block.id),
                },
              index > 0 && { label: t("Nach oben"), icon: ArrowUp, onSelect: () => move(index, -1) },
              index < blocks.length - 1 && {
                label: t("Nach unten"),
                icon: ArrowDown,
                onSelect: () => move(index, 1),
              },
              { label: t("Entfernen"), icon: Trash2, onSelect: () => remove(index) },
            ];
            return (
              <section
                key={block.id}
                className={styles.block}
                data-block={block.id}
                data-kind={block.type}
                aria-label={t(blockNames[block.type])}
                tabIndex={-1}
              >
                {index > 0 && blocks.length < MOST_BLOCKS && (
                  <div className={styles.insert}>
                    <Menu
                      label={t("Hier etwas einfügen")}
                      className={styles.insertButton}
                      trigger={<Plus size={15} strokeWidth={2.2} aria-hidden="true" />}
                    >
                      {kinds.map(kind => (
                        <MenuItem key={kind} icon={blockIcons[kind]} onSelect={() => add(kind, index)}>
                          {t(blockNames[kind])}
                        </MenuItem>
                      ))}
                    </Menu>
                  </div>
                )}
                {block.type === "text" && (
                  <>
                    {heading && (
                      <Lines
                        single
                        className={styles.heading}
                        value={block.heading}
                        maxLength={160}
                        aria-label={t("Überschrift")}
                        placeholder={t("Überschrift")}
                        onChange={value => write(block.id, { heading: value })}
                        onNext={() => toBody(block.id)}
                      />
                    )}
                    <Lines
                      className={styles.words}
                      data-body=""
                      value={block.body}
                      maxLength={4200}
                      aria-label={t("Text")}
                      placeholder={t("Was gibt es Neues?")}
                      onChange={value => write(block.id, { body: value })}
                    />
                  </>
                )}
                {block.type === "image" && (
                  <Picture
                    block={block}
                    onAlt={alt => write(block.id, { alt })}
                    onChoose={() => onChoosePicture(block.id)}
                  />
                )}
                {block.type === "button" && (
                  <LinkedButton block={block} origin={brand.origin} onChange={part => write(block.id, part)} />
                )}
                {block.type === "rule" && <hr className={styles.rule} />}
                <div className={styles.blockMenu}>
                  <MoreMenu label={t("{0}: mehr", { 0: t(blockNames[block.type]) })} items={entries} />
                </div>
              </section>
            );
          })}
        </div>
        {blocks.length < MOST_BLOCKS && (
          <div className={styles.add} role="group" aria-label={t("Etwas anfügen")}>
            {kinds.map(kind => {
              const Icon = blockIcons[kind];
              return (
                <button key={kind} type="button" onClick={() => add(kind, blocks.length)}>
                  <Icon size={17} strokeWidth={1.7} aria-hidden="true" />
                  {t(blockNames[kind])}
                </button>
              );
            })}
          </div>
        )}
        <footer className={styles.legal}>
          <p>{legal || t("Hier stehen Firmenname, Anschrift und E-Mail-Adresse aus Ihren Einstellungen.")}</p>
          <p>
            <u>{t("Newsletter abmelden")}</u>
          </p>
        </footer>
      </div>
    </div>
  );
}

/** A picture of the letter. Its description is read out to people who do not see it, and the mail needs it. */
function Picture({
  block,
  onAlt,
  onChoose,
}: {
  block: Extract<Block, { type: "image" }>;
  onAlt: (alt: string) => void;
  onChoose: () => void;
}) {
  const { t } = useAdminLanguage();
  if (!block.src)
    return (
      <button type="button" className={styles.noPicture} data-first="" onClick={onChoose}>
        <ImagePlus size={20} strokeWidth={1.7} aria-hidden="true" />
        {t("Bild auswählen")}
      </button>
    );
  return (
    <figure className={styles.picture} data-incomplete={!block.alt.trim() || undefined}>
      <button type="button" aria-label={t("Bild austauschen")} onClick={onChoose}>
        <img src={block.src} alt={block.alt} />
      </button>
      <figcaption className={styles.tool}>
        <Lines
          single
          value={block.alt}
          maxLength={300}
          aria-label={t("Was ist zu sehen?")}
          placeholder={t("Was ist zu sehen? Ohne diese Beschreibung fehlt das Bild in der Mail.")}
          onChange={onAlt}
        />
      </figcaption>
    </figure>
  );
}

/** A button of the letter, written in the button itself, with the place it leads to beside it. */
function LinkedButton({
  block,
  origin,
  onChange,
}: {
  block: Extract<Block, { type: "button" }>;
  origin: string;
  onChange: (part: { label?: string; href?: string }) => void;
}) {
  const { t } = useAdminLanguage();
  const [refused, setRefused] = useState(false);
  return (
    <div className={styles.linked}>
      <Lines
        single
        className={styles.button}
        value={block.label}
        maxLength={70}
        aria-label={t("Beschriftung des Knopfs")}
        placeholder={t("Beschriftung")}
        onChange={label => onChange({ label })}
      />
      <div className={styles.target}>
        <LinkPicker
          value={block.href}
          allowEmpty={false}
          onChange={href => {
            const usable = Boolean(newsletterLink(href, origin));
            setRefused(!usable);
            if (usable) onChange({ href });
          }}
        />
        {refused && (
          <p role="alert">{t("Ein Knopf im Newsletter führt zu einer Seite oder zu einer Internetadresse.")}</p>
        )}
      </div>
    </div>
  );
}
