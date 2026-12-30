"use client";

import {
  Copy,
  Ellipsis,
  Hand,
  MoveUpRight,
  Palette,
  PencilLine,
  Plus,
  RotateCw,
  Send,
  Spline,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import type { CSSProperties, ReactNode } from "react";
import { aimRoute, changePiece, copyPiece, placePiece } from "@/lib/coach/draw";
import { coachTones, isAreaKind, isArrowKind, isPlayerKind, shirtFor, splitCoachLabel } from "@/lib/coach/figures";
import { coachKit } from "@/lib/coach/kit";
import { COACH_TONES, movesBetweenPhases, type CoachKind, type CoachPiece, type CoachPlay } from "@/lib/coach/model";
import { coachSport, coachSports, type CoachSport } from "@/lib/coach/sports";
import board from "./board.module.css";
import type { BoardUpdate, CoachPen, CoachTool } from "./coach-canvas";
import { CoachMenu, IconButton, PieceArt, coachText, sportPieceLabel, useCoachBrand } from "./coach-ui";
import type { CoachLocale } from "./coach-ui";

export const toneLabels = {
  sky: { de: "Blau", en: "Blue" },
  coral: { de: "Rot", en: "Red" },
  mint: { de: "Grün", en: "Green" },
  amber: { de: "Orange", en: "Orange" },
  violet: { de: "Violett", en: "Violet" },
  white: { de: "Weiß", en: "White" },
} as const;

/** Letters of the tools, shown in the help and as tooltips. */
export const toolKeys: Partial<Record<CoachTool, string>> = {
  select: "V",
  draw: "L",
  attack: "A",
  defence: "G",
  ball: "B",
  zone: "Z",
  label: "T",
};

const first = ["attack", "defence", "ball", "zone"] as const;
/** What stands behind “Mehr”, sorted by what it is for. */
function furtherTools(sport: CoachSport) {
  const { objects, standards } = coachSports[sport];
  return {
    lines: ["run", "pass", "kick", "line", "label", "ring"] as CoachKind[],
    objects: objects.filter(kind => !["zone", "ring", "label"].includes(kind)) as CoachKind[],
    standards: [...standards] as CoachKind[],
  };
}

export function CoachDock({
  sport,
  tool,
  setTool,
  locale,
  disabled,
  compact,
  className,
}: {
  sport: CoachSport;
  tool: CoachTool;
  setTool: (tool: CoachTool) => void;
  locale: CoachLocale;
  disabled?: boolean;
  /** Without captions, for a phone held sideways. */
  compact?: boolean;
  className?: string;
}) {
  const t = (de: string, en: string) => coachText(locale, de, en);
  const further = furtherTools(sport);
  const other = tool !== "select" && tool !== "draw" && !(first as readonly CoachTool[]).includes(tool) ? tool : null;
  const captions: Record<(typeof first)[number], string> = {
    attack: t("Spieler", "Player"),
    defence: t("Gegner", "Rival"),
    ball: sport === "ice-hockey" ? "Puck" : "Ball",
    zone: "Zone",
  };
  const button = (value: CoachTool, caption: string, art: ReactNode) => (
    <button
      key={value}
      type="button"
      className={board.tool}
      aria-pressed={tool === value}
      aria-keyshortcuts={toolKeys[value]}
      title={caption + (toolKeys[value] ? " (" + toolKeys[value] + ")" : "")}
      disabled={disabled}
      onClick={() => setTool(tool === value && value !== "select" ? "select" : value)}
    >
      {art}
      <span>{caption}</span>
    </button>
  );
  const group = (title: string, kinds: CoachKind[]) =>
    kinds.length > 0 && (
      <section className={board.shelf} aria-label={title}>
        <h3>{title}</h3>
        <div>
          {kinds.map(kind => (
            <MoreTool key={kind} kind={kind} sport={sport} locale={locale} active={tool === kind} choose={setTool} />
          ))}
        </div>
      </section>
    );
  return (
    <div
      className={[board.dock, className].filter(Boolean).join(" ")}
      role="toolbar"
      aria-label={t("Werkzeuge", "Tools")}
      data-compact={compact || undefined}
    >
      {button("select", t("Hand", "Hand"), <Hand size={22} strokeWidth={1.7} aria-hidden="true" />)}
      {button("draw", t("Stift", "Pen"), <PencilLine size={22} strokeWidth={1.7} aria-hidden="true" />)}
      <i className={board.dockLine} aria-hidden="true" />
      {first.map(kind => button(kind, captions[kind], <PieceArt kind={kind} sport={sport} size={30} />))}
      <CoachMenu
        className={board.more}
        label={t("Weitere Werkzeuge", "More tools")}
        title={t("Aufs Feld setzen", "Put on the field")}
        up
        align="end"
        wide
        trigger={
          <span className={board.tool} data-active={other ? "" : undefined} aria-hidden="true">
            {other ? <PieceArt kind={other} sport={sport} size={30} /> : <Plus size={22} strokeWidth={1.8} />}
            <span>{t("Mehr", "More")}</span>
          </span>
        }
      >
        {group(t("Linien und Zeichen", "Lines and marks"), further.lines)}
        {group(t("Material", "Equipment"), further.objects)}
        {group(t("Standards", "Set pieces"), further.standards)}
      </CoachMenu>
    </div>
  );
}
function MoreTool({
  kind,
  sport,
  locale,
  active,
  choose,
}: {
  kind: CoachKind;
  sport: CoachSport;
  locale: CoachLocale;
  active: boolean;
  choose: (tool: CoachTool) => void;
}) {
  return (
    <button type="button" data-close="" className={board.shelfTool} aria-pressed={active} onClick={() => choose(kind)}>
      <PieceArt kind={kind} sport={sport} size={30} />
      <span>{sportPieceLabel(kind, locale, sport)}</span>
    </button>
  );
}

/* ---------- Properties of the selected element ---------------------------------------------------------------------- */

export const joinLabel = (number: string, name: string) => [number.trim(), name.trimStart()].filter(Boolean).join(" ");
/** Typing should not lose its place while "10 L" is split into number and name again. */
export function playerParts(piece: CoachPiece) {
  const match = piece.label.match(/^(\d{0,3})(?:\s(.*))?$/u);
  if (match) return { number: match[1], name: match[2] ?? "" };
  const { number, name } = splitCoachLabel(piece.label);
  return name === piece.label ? { number: "", name } : { number, name };
}

export function CoachTones({
  piece,
  locale,
  change,
}: {
  piece: CoachPiece;
  locale: CoachLocale;
  change: (piece: CoachPiece) => void;
}) {
  const choose = (tone?: (typeof COACH_TONES)[number]) => {
    const next = { ...piece, tone };
    if (!tone) delete next.tone;
    change(next);
  };
  return (
    <div className={board.tones} role="radiogroup" aria-label={coachText(locale, "Farbe", "Colour")}>
      <button type="button" role="radio" aria-checked={!piece.tone} onClick={() => choose()}>
        <i data-plain="" aria-hidden="true" />
        <span>{coachText(locale, "Standard", "Default")}</span>
      </button>
      {COACH_TONES.map(tone => (
        <button
          key={tone}
          type="button"
          role="radio"
          aria-checked={piece.tone === tone}
          aria-label={toneLabels[tone][locale]}
          title={toneLabels[tone][locale]}
          onClick={() => choose(tone)}
        >
          <i style={{ background: coachTones[tone].body }} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}

/**
 * The most used properties right at the element; everything else is one step further in the details. On a phone the
 * same bar takes the place of the tools.
 */
export function SelectionBar({
  play,
  phase,
  piece,
  locale,
  update,
  remove,
  setPen,
  pen,
  openDetails,
  write,
  phone,
}: {
  play: CoachPlay;
  phase: number;
  piece: CoachPiece;
  locale: CoachLocale;
  update: BoardUpdate;
  remove: () => void;
  setPen: (pen: CoachPen | null) => void;
  pen: CoachPen | null;
  openDetails?: () => void;
  /** Counts up when the text of the element should be typed next. */
  write?: number;
  phone?: boolean;
}) {
  const t = (de: string, en: string) => coachText(locale, de, en);
  const sport = coachSport(play);
  const text = useRef<HTMLInputElement>(null);
  const change = (next: CoachPiece, group?: string) => update(current => changePiece(current, phase, next), { group });
  useEffect(() => {
    if (!write) return;
    text.current?.focus({ preventScroll: true });
    text.current?.select();
  }, [write]);

  const player = isPlayerKind(piece.kind);
  const brand = useCoachBrand();
  const ink = useMemo(
    () =>
      player
        ? shirtFor(piece, {
            sport,
            look: "field",
            kit: coachKit(brand, "#3c8746"),
            locale,
            dark: false,
            names: false,
            key: "",
          }).ink
        : undefined,
    [brand, locale, piece, player, sport],
  );
  const route = piece.kind === "pass" || piece.kind === "kick";
  const { number, name } = player ? playerParts(piece) : { number: "", name: "" };
  const go = (kind: CoachPen["kind"], label: string, icon: typeof Spline) => {
    const Icon = icon;
    const active = pen?.id === piece.id && pen.kind === kind;
    return (
      <button
        key={kind}
        type="button"
        className={board.barButton}
        aria-pressed={active}
        title={t("Zeichnen: Ziel antippen", "Draw: tap the target")}
        onClick={() => setPen(active ? null : { id: piece.id, kind })}
      >
        <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
        <span>{label}</span>
      </button>
    );
  };
  const field = (label: string, value: string, set: (value: string) => void, limit = 48) => (
    <input
      ref={text}
      className={board.barField}
      aria-label={label}
      placeholder={label}
      maxLength={limit}
      value={value}
      onChange={event => set(event.target.value)}
      onKeyDown={event => {
        if (event.key !== "Enter" && event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        event.currentTarget.blur();
      }}
    />
  );
  return (
    <div
      className={board.bar}
      data-phone={phone || undefined}
      role="toolbar"
      aria-label={sportPieceLabel(piece.kind, locale, sport) + (piece.label ? " " + piece.label : "")}
    >
      {player && (
        <>
          <span className={board.barShirt} style={{ "--shirt": ink } as CSSProperties}>
            <PieceArt kind={piece.kind} sport={sport} size={44} piece={{ ...piece, label: "" }} />
            <input
              ref={text}
              aria-label={t("Rückennummer", "Shirt number")}
              inputMode="numeric"
              maxLength={3}
              value={number}
              onFocus={event => event.currentTarget.select()}
              onChange={event =>
                change(
                  { ...piece, label: joinLabel(event.target.value.replace(/[^\d]/gu, ""), name) },
                  "label:" + piece.id,
                )
              }
              onKeyDown={event => {
                if (event.key !== "Enter" && event.key !== "Escape") return;
                event.preventDefault();
                event.stopPropagation();
                event.currentTarget.blur();
              }}
            />
          </span>
          <input
            className={board.barField}
            data-name=""
            aria-label={t("Name", "Name")}
            placeholder={t("Name", "Name")}
            maxLength={40}
            value={name}
            onChange={event => change({ ...piece, label: joinLabel(number, event.target.value) }, "label:" + piece.id)}
            onKeyDown={event => {
              if (event.key !== "Enter" && event.key !== "Escape") return;
              event.preventDefault();
              event.stopPropagation();
              event.currentTarget.blur();
            }}
          />
        </>
      )}
      {(piece.kind === "label" || isAreaKind(piece.kind)) &&
        field(piece.kind === "label" ? t("Text", "Text") : t("Beschriftung", "Caption"), piece.label, value =>
          change({ ...piece, label: value }, "label:" + piece.id),
        )}
      {route && (
        <span className={board.barPair} role="radiogroup" aria-label={t("Art des Balls", "Kind of ball")}>
          {(["pass", "kick"] as const).map(kind => (
            <button
              key={kind}
              type="button"
              role="radio"
              aria-checked={piece.kind === kind}
              className={board.barButton}
              onClick={() =>
                update(
                  current =>
                    aimRoute(
                      current,
                      phase,
                      piece,
                      { kind, end: { x: piece.x2 ?? piece.x, y: piece.y2 ?? piece.y }, curve: piece.curve ?? 0 },
                      { route: piece.id, phase: crypto.randomUUID() },
                      count => "Phase " + count,
                    ),
                  { select: piece.id, preview: true },
                )
              }
            >
              {kind === "pass" ? (
                <MoveUpRight size={18} strokeWidth={1.8} aria-hidden="true" />
              ) : (
                <Send size={17} strokeWidth={1.8} aria-hidden="true" />
              )}
              {sportPieceLabel(kind, locale, sport)}
            </button>
          ))}
        </span>
      )}
      {player && go("run", sportPieceLabel("run", locale, sport).split(" ")[0], Spline)}
      {piece.kind === "ball" && (
        <>
          {go("pass", sportPieceLabel("pass", locale, sport), MoveUpRight)}
          {go("kick", sportPieceLabel("kick", locale, sport).split(" / ")[0], Send)}
        </>
      )}
      {!player && piece.kind !== "ball" && movesBetweenPhases(piece.kind) && (
        <IconButton
          icon={RotateCw}
          label={t("Um 45 Grad drehen", "Turn by 45 degrees")}
          onClick={() => {
            const angle = (((piece.angle ?? 0) + 45 + 180) % 360) - 180;
            change({ ...piece, angle });
          }}
        />
      )}
      {!(phone && (piece.kind === "ball" || player)) && (
        <CoachMenu icon={Palette} label={t("Farbe", "Colour")} title={t("Farbe", "Colour")} up={phone} align="center">
          <CoachTones piece={piece} locale={locale} change={next => change(next)} />
        </CoachMenu>
      )}
      {!isArrowKind(piece.kind) && !phone && (
        <IconButton
          icon={Copy}
          label={t("Duplizieren", "Duplicate")}
          onClick={() => {
            const copy = copyPiece(play, phase, piece, crypto.randomUUID());
            update(current => placePiece(current, phase, copy), { select: copy.id });
          }}
        />
      )}
      <IconButton icon={Trash2} label={t("Entfernen", "Remove")} onClick={remove} />
      {openDetails && (
        <IconButton icon={Ellipsis} label={t("Alle Eigenschaften", "All properties")} onClick={openDetails} />
      )}
    </div>
  );
}
