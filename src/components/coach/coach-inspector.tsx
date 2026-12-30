"use client";

import { ArrowRightToLine, Copy, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { changePiece, copyPiece, placePiece } from "@/lib/coach/draw";
import { coachFieldLayout } from "@/lib/coach/field-layout";
import { isAreaKind, isArrowKind, isPlayerKind, routeKinds } from "@/lib/coach/figures";
import {
  COACH_BALL_FLIGHTS,
  COACH_CATEGORIES,
  movesBetweenPhases,
  type CoachFrame,
  type CoachPiece,
  type CoachPitch,
  type CoachPlay,
} from "@/lib/coach/model";
import { coachSport, coachSports, sportName } from "@/lib/coach/sports";
import type { BoardUpdate } from "./coach-canvas";
import { PhasePicture, PhaseTiming, useSmallView } from "./coach-phases";
import { CoachTones, joinLabel, playerParts } from "./coach-tools";
import {
  Action,
  CoachPanel,
  PieceArt,
  Segments,
  categoryLabels,
  coachText,
  pieceName,
  pitchLabels,
  planFields,
} from "./coach-ui";
import type { CoachLocale } from "./coach-ui";
import studio from "./studio.module.css";
import views from "./views.module.css";

export type InspectorTab = "phase" | "play" | "element";

const flightLabels = {
  auto: { de: "Wie gezeichnet", en: "As drawn" },
  ground: { de: "Flach am Boden", en: "Along the ground" },
  pass: { de: "Als Pass", en: "As a pass" },
  kick: { de: "Hoher Bogen", en: "High arc" },
} as const;

/** A number one can clear and type again; it is taken over as soon as it makes sense. */
function NumberInput({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  blank,
  onChange,
  onDone,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  /** This value means that nothing is set: the field is empty then, and emptying it sets it. */
  blank?: number;
  onChange: (value: number) => void;
  onDone: () => void;
}) {
  const written = value === blank ? "" : String(value);
  const [text, setText] = useState(written);
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    if (!typing) setText(written);
  }, [typing, written]);
  return (
    <label className={studio.field}>
      {label}
      <span className={studio.unit}>
        <input
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          value={text}
          onFocus={() => setTyping(true)}
          onChange={event => {
            setText(event.target.value);
            // A number field is empty as well while something unreadable stands in it.
            const cleared = event.target.value === "" && !event.target.validity.badInput;
            const next = cleared ? (blank ?? Number.NaN) : event.target.valueAsNumber;
            if (Number.isFinite(next) && next >= min && next <= max) onChange(next);
          }}
          onBlur={() => {
            setTyping(false);
            onDone();
          }}
        />
        {unit && <span aria-hidden="true">{unit}</span>}
      </span>
    </label>
  );
}

export interface CoachInspectorProps {
  play: CoachPlay;
  index: number;
  tab: InspectorTab;
  piece: CoachPiece | undefined;
  locale: CoachLocale;
  select: (id: string | null) => void;
  update: BoardUpdate;
  updatePlay: (patch: Partial<CoachPlay>, group?: string) => void;
  updateFrame: (index: number, patch: Partial<CoachFrame>, group?: string) => void;
  finishEdit: () => void;
  remove: () => void;
  close: () => void;
}

/** Everything about one element, one phase or the whole play, beside the board. */
export function CoachInspector(props: CoachInspectorProps) {
  const { play, index, tab, piece, locale, close } = props;
  const t = (de: string, en: string) => coachText(locale, de, en);
  const shown = tab === "element" && !piece ? "phase" : tab;
  const title =
    shown === "play"
      ? t("Angaben zur Taktik", "About this play")
      : shown === "element" && piece
        ? pieceName(piece, locale, coachSport(play))
        : t("Phase ", "Phase ") + (index + 1);
  return (
    <CoachPanel
      title={title}
      label={t("Eigenschaften", "Properties")}
      close={close}
      locale={locale}
      className={views.details}
    >
      <div className={views.detailsBody} onBlur={props.finishEdit}>
        {shown === "play" ? (
          <PlayDetails {...props} />
        ) : shown === "element" && piece ? (
          <ElementDetails key={piece.id} {...props} piece={piece} />
        ) : (
          <PhaseDetails key={play.frames[index].id} {...props} />
        )}
      </div>
    </CoachPanel>
  );
}

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className={views.detailsRow}>
    <span>{label}</span>
    {children}
  </div>
);

function ElementDetails({
  play,
  index,
  piece,
  locale,
  update,
  finishEdit,
  remove,
}: CoachInspectorProps & { piece: CoachPiece }) {
  const t = (de: string, en: string) => coachText(locale, de, en);
  const sport = coachSport(play);
  const change = (next: CoachPiece, group?: string) => update(current => changePiece(current, index, next), { group });
  const player = isPlayerKind(piece.kind);
  const { number, name } = playerParts(piece);
  const following = play.frames[index + 1];
  const stays = Boolean(following && !following.items.some(item => item.id === piece.id));
  const turns = movesBetweenPhases(piece.kind) && !player && piece.kind !== "ball";
  const metres = play.pitch === "whiteboard" ? null : coachFieldLayout(sport, play.pitch).matrix;
  const unit = sport === "american-football" ? "yd" : "m";
  const side = (key: "width" | "height", label: string) => {
    const scale = metres ? Math.hypot(metres[key === "width" ? 0 : 1], metres[key === "width" ? 2 : 3]) : 1;
    const value = piece[key] ?? (key === "width" ? 150 : 90);
    return (
      <NumberInput
        label={label}
        value={Math.round((value / scale) * 10) / 10}
        min={Math.ceil((24 / scale) * 10) / 10}
        max={Math.floor(((key === "width" ? 1000 - piece.x : 620 - piece.y) / scale) * 10) / 10}
        step={metres ? 0.5 : 1}
        unit={metres ? unit : undefined}
        onChange={next => change({ ...piece, [key]: Math.round(next * scale * 100) / 100 }, key + ":" + piece.id)}
        onDone={finishEdit}
      />
    );
  };
  return (
    <>
      {player ? (
        <div className={views.detailsPair}>
          <label className={studio.field}>
            {t("Nummer", "Number")}
            <input
              inputMode="numeric"
              maxLength={3}
              value={number}
              onChange={event =>
                change(
                  { ...piece, label: joinLabel(event.target.value.replace(/[^\d]/gu, ""), name) },
                  "label:" + piece.id,
                )
              }
            />
          </label>
          <label className={studio.field}>
            {t("Name", "Name")}
            <input
              maxLength={40}
              value={name}
              onChange={event =>
                change({ ...piece, label: joinLabel(number, event.target.value) }, "label:" + piece.id)
              }
            />
          </label>
        </div>
      ) : (
        piece.kind !== "ball" && (
          <label className={studio.field}>
            {piece.kind === "label" ? t("Text", "Text") : t("Beschriftung", "Caption")}
            <input
              maxLength={48}
              value={piece.label}
              onChange={event => change({ ...piece, label: event.target.value }, "label:" + piece.id)}
            />
          </label>
        )
      )}
      <Row label={t("Farbe", "Colour")}>
        <CoachTones piece={piece} locale={locale} change={change} />
      </Row>
      {routeKinds.has(piece.kind) && (
        <Row label={t("Bogen", "Bend")}>
          <span className={views.bend}>
            <input
              type="range"
              min={-250}
              max={250}
              step={5}
              aria-label={t("Bogen", "Bend")}
              value={piece.curve ?? 0}
              onChange={event =>
                change({ ...piece, curve: Number(event.target.value) || undefined }, "curve:" + piece.id)
              }
            />
            <Action disabled={!piece.curve} onClick={() => change({ ...piece, curve: undefined })}>
              {t("Gerade", "Straight")}
            </Action>
          </span>
        </Row>
      )}
      {isAreaKind(piece.kind) && (
        <div className={views.detailsPair}>
          {side("width", t("Breite", "Width"))}
          {side("height", t("Tiefe", "Depth"))}
        </div>
      )}
      {turns && (
        <NumberInput
          label={t("Drehung", "Rotation")}
          value={piece.angle ?? 0}
          min={-180}
          max={180}
          step={5}
          unit="°"
          onChange={angle => change({ ...piece, angle }, "angle:" + piece.id)}
          onDone={finishEdit}
        />
      )}
      <div className={views.detailsActions}>
        {stays && !isArrowKind(piece.kind) && (
          <Action
            icon={ArrowRightToLine}
            disabled={(following?.items.length ?? 0) >= 100}
            onClick={() =>
              update(current => ({
                ...current,
                frames: current.frames.map((frame, at) =>
                  at === index + 1 ? { ...frame, items: [...frame.items, piece] } : frame,
                ),
              }))
            }
          >
            {t("Auch in die nächste Phase setzen", "Also put into the next phase")}
          </Action>
        )}
        <Action
          icon={Copy}
          disabled={play.frames[index].items.length >= 100}
          onClick={() => {
            const copy = copyPiece(play, index, piece, crypto.randomUUID());
            update(current => placePiece(current, index, copy), { select: copy.id });
          }}
        >
          {t("Duplizieren", "Duplicate")}
        </Action>
        <Action icon={Trash2} variant="danger" onClick={remove}>
          {t("Entfernen", "Remove")}
        </Action>
      </div>
    </>
  );
}

function PhaseDetails({ play, index, locale, select, updateFrame }: CoachInspectorProps) {
  const t = (de: string, en: string) => coachText(locale, de, en);
  const sport = coachSport(play);
  const frame = play.frames[index];
  const last = index === play.frames.length - 1;
  const items = useMemo(
    () =>
      [...frame.items].sort(
        (a, b) =>
          Number(isArrowKind(a.kind)) - Number(isArrowKind(b.kind)) ||
          Number(isAreaKind(a.kind)) - Number(isAreaKind(b.kind)),
      ),
    [frame.items],
  );
  return (
    <>
      <label className={studio.field}>
        {t("Name", "Name")}
        <input
          lang={play.locale}
          maxLength={70}
          value={frame.title}
          onChange={event => updateFrame(index, { title: event.target.value }, "title:" + frame.id)}
        />
      </label>
      <label className={studio.field}>
        {t("Notiz für das Team", "Note for the team")}
        <textarea
          lang={play.locale}
          rows={3}
          maxLength={600}
          value={frame.notes}
          onChange={event => updateFrame(index, { notes: event.target.value }, "notes:" + frame.id)}
        />
      </label>
      {!last && (
        <>
          <PhaseTiming frame={frame} locale={locale} onChange={(patch, group) => updateFrame(index, patch, group)} />
          <label className={studio.field}>
            {t("Der Ball fliegt", "The ball flies")}
            <select
              value={frame.ballFlight ?? "auto"}
              onChange={event =>
                updateFrame(index, {
                  ballFlight:
                    event.target.value === "auto" ? undefined : (event.target.value as CoachFrame["ballFlight"]),
                })
              }
            >
              {COACH_BALL_FLIGHTS.map(value => (
                <option key={value} value={value}>
                  {flightLabels[value][locale]}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      {items.length > 0 && (
        <section className={views.pieceList} aria-labelledby="coach-pieces">
          <h3 id="coach-pieces">
            {t("Auf dem Platz", "On the field")} <span>{items.length}</span>
          </h3>
          <ul>
            {items.map(piece => (
              <li key={piece.id}>
                <button type="button" onClick={() => select(piece.id)}>
                  <PieceArt kind={piece.kind} sport={sport} size={30} piece={piece} />
                  {pieceName(piece, locale, sport)}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function PitchChoice({
  pitch,
  play,
  locale,
  choose,
}: {
  pitch: CoachPitch;
  play: CoachPlay;
  locale: CoachLocale;
  choose: (pitch: CoachPitch) => void;
}) {
  const empty = useMemo<CoachPlay>(
    () => ({
      sport: play.sport,
      pitch,
      locale: play.locale,
      title: "",
      description: "",
      category: "drill",
      frames: [{ id: "empty", title: "", notes: "", seconds: 1, items: [] }],
    }),
    [pitch, play.locale, play.sport],
  );
  const view = useSmallView(empty, 132, 84);
  return (
    <button type="button" role="radio" aria-checked={play.pitch === pitch} onClick={() => choose(pitch)}>
      <PhasePicture play={empty} frame={empty.frames[0]} view={view} />
      <span>{pitchLabels[pitch][locale]}</span>
    </button>
  );
}

function PlayDetails({ play, locale, updatePlay, finishEdit }: CoachInspectorProps) {
  const t = (de: string, en: string) => coachText(locale, de, en);
  const sport = coachSport(play);
  const plan = play.plan ?? {};
  const setPlan = (patch: Partial<NonNullable<CoachPlay["plan"]>>, group: string) => {
    const next = Object.fromEntries(
      Object.entries({ ...plan, ...patch }).filter(([, value]) => value !== undefined && value !== ""),
    );
    updatePlay({ plan: Object.keys(next).length ? next : undefined }, group);
  };
  return (
    <>
      <fieldset className={views.pitchChoices} role="radiogroup">
        <legend>{sportName(sport, locale)}</legend>
        <div>
          {coachSports[sport].pitches.map(pitch => (
            <PitchChoice
              key={pitch}
              pitch={pitch}
              play={play}
              locale={locale}
              choose={next => updatePlay({ pitch: next })}
            />
          ))}
        </div>
      </fieldset>
      <label className={studio.field}>
        {t("Steht im Regal unter", "Shelf")}
        <select
          value={play.category}
          onChange={event => updatePlay({ category: event.target.value as CoachPlay["category"] })}
        >
          {COACH_CATEGORIES.map(category => (
            <option key={category} value={category}>
              {categoryLabels[category][locale]}
            </option>
          ))}
        </select>
      </label>
      <label className={studio.field}>
        {t("Worum geht es?", "What is it about?")}
        <textarea
          lang={play.locale}
          rows={3}
          maxLength={600}
          value={play.description}
          onChange={event => updatePlay({ description: event.target.value }, "description")}
        />
      </label>
      <Row label={t("Sprache der Texte", "Language of the texts")}>
        <Segments
          label={t("Sprache der Texte", "Language of the texts")}
          value={play.locale}
          onChange={next => updatePlay({ locale: next })}
          options={[
            { value: "de" as CoachLocale, label: "Deutsch" },
            { value: "en" as CoachLocale, label: "English" },
          ]}
        />
      </Row>
      <section className={views.plan} aria-labelledby="coach-plan">
        <h3 id="coach-plan">{t("Für das Training", "For the session")}</h3>
        <p>{t("Steht im PDF und in der Ansicht für das Team.", "Shown in the PDF and to the team.")}</p>
        <NumberInput
          label={t("Dauer", "Duration")}
          value={plan.minutes ?? 0}
          min={0}
          max={240}
          blank={0}
          unit="min"
          onChange={minutes => setPlan({ minutes: Math.round(minutes) || undefined }, "plan-minutes")}
          onDone={finishEdit}
        />
        {planFields.map(field => (
          <label className={studio.field} key={field.key}>
            {field[locale]}
            <textarea
              lang={play.locale}
              rows={1}
              maxLength={field.limit}
              value={plan[field.key] ?? ""}
              onChange={event => setPlan({ [field.key]: event.target.value }, "plan-" + field.key)}
            />
          </label>
        ))}
      </section>
    </>
  );
}
