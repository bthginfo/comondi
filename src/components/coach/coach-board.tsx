"use client";

import { useCallback, useState } from "react";
import { useAdminLanguage } from "@/components/admin/admin-language";
import { frameAt, type CoachPiece, type CoachPlay } from "@/lib/coach/model";
import { coachSport } from "@/lib/coach/sports";
import { coachView } from "@/lib/coach/view";
import board from "./board.module.css";
import { CoachCanvas, type BoardUpdate, type CoachPen, type CoachTool } from "./coach-canvas";
import { useStage } from "./coach-stage";
import { CoachDock, SelectionBar } from "./coach-tools";

export type { BoardUpdate, CoachTool } from "./coach-canvas";
export { shiftPiece as translatePiece } from "@/lib/coach/draw";

/**
 * The board with its tools inside another page. With `update` a stroke changes the whole play: the arrow in this phase
 * and the place in the next one. Without it only the phase on screen changes, one element at a time.
 */
export function CoachBoard({
  play,
  phase,
  time,
  previewing,
  tool,
  setTool,
  selectedId,
  select,
  changePiece,
  deletePiece,
  togglePlayback,
  update: updatePlay,
}: {
  play: CoachPlay;
  phase: number;
  time: number;
  previewing: boolean;
  tool: CoachTool;
  setTool: (tool: CoachTool) => void;
  selectedId: string | null;
  select: (id: string | null) => void;
  changePiece: (piece: CoachPiece, add?: boolean) => void;
  deletePiece: () => void;
  togglePlayback: () => void;
  update?: (change: (play: CoachPlay) => CoachPlay) => void;
}) {
  const { language } = useAdminLanguage(play.locale);
  const stage = useStage();
  const [pen, setPen] = useState<CoachPen | null>(null);
  const [write, setWrite] = useState(0);
  const { frame } = coachView(play);
  const shown = previewing ? frameAt(play, time) : phase;
  const update = useCallback<BoardUpdate>(
    (change, step) => {
      if (updatePlay) updatePlay(change);
      else {
        const before = new Map(play.frames[phase].items.map(piece => [piece.id, piece]));
        for (const piece of change(play).frames[phase].items) {
          const old = before.get(piece.id);
          if (old !== piece) changePiece(piece, !old);
        }
      }
      if (step?.select !== undefined) select(step.select);
      if (step?.write) setWrite(count => count + 1);
    },
    [changePiece, phase, play, select, updatePlay],
  );
  const selected = previewing ? undefined : play.frames[phase].items.find(piece => piece.id === selectedId);
  const choose = (id: string | null) => {
    setPen(null);
    select(id);
  };
  return (
    <div className={board.frame}>
      <div className={board.frameField} style={{ aspectRatio: Math.max(1.3, frame.width / frame.height).toFixed(3) }}>
        <CoachCanvas
          play={play}
          phase={shown}
          moving={previewing}
          time={time}
          tool={tool}
          setTool={setTool}
          selectedId={selectedId}
          select={choose}
          update={update}
          stop={togglePlayback}
          toggle={togglePlayback}
          remove={deletePiece}
          stage={stage}
          pen={pen}
          setPen={setPen}
          locale={language}
          bar={
            selected && (
              <SelectionBar
                key={selected.id}
                play={play}
                phase={phase}
                piece={selected}
                locale={language}
                update={update}
                remove={deletePiece}
                pen={pen}
                setPen={setPen}
                write={write}
              />
            )
          }
        />
      </div>
      <CoachDock
        sport={coachSport(play)}
        tool={tool}
        setTool={next => {
          setPen(null);
          setTool(next);
          if (next !== "select") select(null);
        }}
        locale={language}
        disabled={previewing}
      />
    </div>
  );
}
