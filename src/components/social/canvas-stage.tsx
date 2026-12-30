"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { socialSafeArea } from "@/lib/social/safe-area";
import { clone, selectionBounds, snapDelta } from "@/lib/social/editing";
import { familyOf } from "@/lib/social/fonts";
import { formatOf, type SocialElement, type SocialProject } from "@/lib/social/model";
import { prepareProject, textMetrics, type RenderResources } from "@/lib/social/render";
import { createStudioFramePainter } from "@/lib/social/frame-painter";
import { useAdminLanguage } from "@/components/admin/admin-language";
import styles from "./stage.module.css";

type Point = { x: number; y: number };
type Mode = "drag" | "rotate" | "nw" | "ne" | "sw" | "se" | "w" | "e";
type Gesture = {
  pointerId: number;
  mode: Mode;
  start: Point;
  elements: SocialElement[];
  bounds: NonNullable<ReturnType<typeof selectionBounds>>;
  center: Point;
  angle: number;
  /** A tap on the text that was already selected starts typing in it. */
  again: string | null;
  moved: boolean;
};
type Props = {
  project: SocialProject;
  index: number;
  selectedIds: string[];
  playing: boolean;
  timeMs: number;
  safeGuides: boolean;
  snapping: boolean;
  disabled?: boolean;
  /** Pixels on the screen per pixel of the design. */
  scale: number;
  /** Touch: larger places to grab. */
  coarse?: boolean;
  /** The text being typed. */
  editingId?: string | null;
  onSelect: (ids: string[]) => void;
  onStart: () => void;
  onTransform: (elements: SocialElement[]) => void;
  onCommit: () => void;
  onEdit?: (id: string) => void;
  onText?: (text: string) => void;
  onStopEdit?: () => void;
};

export function CanvasStage({
  project,
  index,
  selectedIds,
  playing,
  timeMs,
  safeGuides,
  snapping,
  disabled,
  scale,
  coarse = false,
  editingId = null,
  onSelect,
  onStart,
  onTransform,
  onCommit,
  onEdit,
  onText,
  onStopEdit,
}: Props) {
  const { t } = useAdminLanguage();
  const canvas = useRef<HTMLCanvasElement>(null),
    frame = useRef<HTMLDivElement>(null),
    gesture = useRef<Gesture | null>(null),
    resources = useRef<RenderResources | null>(null);
  const [resourceVersion, setResourceVersion] = useState(0),
    [error, setError] = useState("");
  const [guides, setGuides] = useState<{ axis: "x" | "y"; value: number }[]>([]);
  const format = formatOf(project),
    slide = project.slides[index] || project.slides[0];
  const selected = slide.elements.filter(element => selectedIds.includes(element.id) && !element.hidden);
  const bounds = selectionBounds(selected),
    safeArea = socialSafeArea(format);
  const editing = slide.elements.find(element => element.id === editingId && element.type === "text");
  const resourceKey = JSON.stringify([
    project.brand,
    project.slides.map(item =>
      item.elements
        .filter(element => element.type === "image" || element.type === "text")
        .map(element => [element.src, element.fontId, element.fontWeight]),
    ),
  ]);
  useEffect(() => {
    let active = true;
    setError("");
    void prepareProject(project)
      .then(value => {
        if (active) {
          resources.current = value;
          setResourceVersion(version => version + 1);
        }
      })
      .catch(reason => {
        if (active)
          setError(reason instanceof Error ? reason.message : "Bild oder Schrift konnte nicht geladen werden.");
      });
    return () => {
      active = false;
    };
    // Only reload bitmap/font resources when their identity changes, never on pointer movement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resourceKey]);
  const painter = useRef<ReturnType<typeof createStudioFramePainter> | null>(null);
  useEffect(() => {
    const instance = createStudioFramePainter();
    painter.current = instance;
    return () => {
      painter.current = null;
      instance.dispose();
    };
  }, []);
  // While somebody types, the field on top shows the words; the picture below leaves them out.
  const painted = useMemo(
    () =>
      editing
        ? {
            ...project,
            slides: project.slides.map(item =>
              item.id === slide.id
                ? {
                    ...item,
                    elements: item.elements.map(element =>
                      element.id === editing.id ? { ...element, hidden: true } : element,
                    ),
                  }
                : item,
            ),
          }
        : project,
    [project, editing, slide.id],
  );
  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context || !resources.current) return;
    const loaded = resources.current;
    painter.current?.paint({
      ctx: context,
      project: painted,
      index,
      timeMs,
      playing,
      resources: loaded,
      ready: () => resources.current === loaded,
      error: reason => setError(reason instanceof Error ? reason.message : "Video-Vorschau nicht verfügbar"),
    });
  }, [painted, index, playing, timeMs, resourceVersion]);
  function point(event: { clientX: number; clientY: number }): Point {
    const rect = frame.current!.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) * format.width) / rect.width,
      y: ((event.clientY - rect.top) * format.height) / rect.height,
    };
  }
  function hit(element: SocialElement, p: Point) {
    const cx = element.x + element.width / 2,
      cy = element.y + element.height / 2,
      angle = (-element.rotation * Math.PI) / 180;
    const x = Math.cos(angle) * (p.x - cx) - Math.sin(angle) * (p.y - cy) + cx,
      y = Math.sin(angle) * (p.x - cx) + Math.cos(angle) * (p.y - cy) + cy;
    // Thin lines can still be caught.
    const reach = Math.max(0, 14 / scale - Math.min(element.width, element.height) / 2);
    return (
      x >= element.x - reach &&
      x <= element.x + element.width + reach &&
      y >= element.y - reach &&
      y <= element.y + element.height + reach
    );
  }
  function begin(event: ReactPointerEvent, mode: Mode = "drag") {
    if (!event.isPrimary) {
      // A second finger enlarges the page: what the first one had started to move goes back to its place.
      const current = gesture.current;
      gesture.current = null;
      setGuides([]);
      if (current?.moved) {
        onTransform(current.elements);
        onCommit();
      }
      return;
    }
    if (playing || disabled || event.button !== 0) return;
    if (editing) {
      if ((event.target as HTMLElement).closest("textarea")) return;
      onStopEdit?.();
    }
    event.preventDefault();
    event.stopPropagation();
    const p = point(event);
    let items = selected.filter(element => !element.locked);
    let again: string | null = null;
    if (mode === "drag") {
      const target = [...slide.elements]
        .reverse()
        .find(element => !element.hidden && !element.locked && hit(element, p));
      if (!target) {
        onSelect([]);
        return;
      }
      const toggle = event.shiftKey || event.ctrlKey || event.metaKey;
      if (!toggle && target.type === "text" && selectedIds.length === 1 && selectedIds[0] === target.id)
        again = target.id;
      let ids = toggle
        ? selectedIds.includes(target.id)
          ? selectedIds.filter(id => id !== target.id)
          : [...selectedIds, target.id]
        : selectedIds.includes(target.id)
          ? selectedIds
          : [target.id];
      if (target.groupId && !toggle)
        ids = slide.elements.filter(element => element.groupId === target.groupId).map(element => element.id);
      onSelect(ids);
      items = slide.elements.filter(element => ids.includes(element.id) && !element.locked && !element.hidden);
    }
    const box = selectionBounds(items);
    if (!box) return;
    const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    gesture.current = {
      pointerId: event.pointerId,
      mode,
      start: p,
      elements: clone(items),
      bounds: box,
      center,
      angle: Math.atan2(p.y - center.y, p.x - center.x),
      again,
      moved: false,
    };
    frame.current?.setPointerCapture(event.pointerId);
  }
  function move(event: ReactPointerEvent) {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const p = point(event),
      dx = p.x - current.start.x,
      dy = p.y - current.start.y;
    if (!current.moved) {
      // A trembling finger is still a tap; only a real movement becomes a step that can be undone.
      if (Math.hypot(dx, dy) * scale < (coarse ? 6 : 3)) return;
      current.moved = true;
      onStart();
    }
    let next = clone(current.elements);
    if (current.mode === "drag") {
      let x = event.shiftKey && Math.abs(dy) > Math.abs(dx) ? 0 : dx,
        y = event.shiftKey && Math.abs(dx) >= Math.abs(dy) ? 0 : dy;
      if (snapping && !event.altKey) {
        const snap = snapDelta(
          current.elements,
          slide.elements.filter(element => !selectedIds.includes(element.id) && !element.hidden),
          format.width,
          format.height,
          x,
          y,
          (8 * format.width) / (frame.current?.clientWidth || format.width),
        );
        x = snap.dx;
        y = snap.dy;
        setGuides(snap.guides);
      } else setGuides([]);
      next = next.map(element => ({
        ...element,
        x: Math.max(-10000, Math.min(10000, element.x + x)),
        y: Math.max(-10000, Math.min(10000, element.y + y)),
      }));
    } else if (current.mode === "rotate") {
      let angle = ((Math.atan2(p.y - current.center.y, p.x - current.center.x) - current.angle) * 180) / Math.PI;
      if (event.shiftKey) angle = Math.round(angle / 15) * 15;
      const radians = (angle * Math.PI) / 180;
      next = next.map(element => {
        const cx = element.x + element.width / 2 - current.center.x,
          cy = element.y + element.height / 2 - current.center.y;
        return {
          ...element,
          rotation: (element.rotation + angle) % 360,
          x: current.center.x + cx * Math.cos(radians) - cy * Math.sin(radians) - element.width / 2,
          y: current.center.y + cx * Math.sin(radians) + cy * Math.cos(radians) - element.height / 2,
        };
      });
    } else if (current.mode === "e" || current.mode === "w") {
      // The sides of a text change where its lines break, not the size of its letters.
      const width = Math.min(10000, Math.max(40, current.bounds.width + (current.mode === "w" ? -dx : dx)));
      next = next.map(element => ({
        ...element,
        x: current.mode === "w" ? element.x + element.width - width : element.x,
        width,
      }));
    } else {
      const box = current.bounds,
        west = current.mode.includes("w"),
        north = current.mode.includes("n");
      let width = Math.max(20, box.width + (west ? -dx : dx)),
        height = Math.max(20, box.height + (north ? -dy : dy));
      // Words and pictures keep their proportions on their own, shapes with the Shift key.
      if (event.shiftKey !== current.elements.some(element => element.type !== "shape")) {
        const factor = Math.max(width / box.width, height / box.height);
        width = box.width * factor;
        height = box.height * factor;
      }
      width = Math.min(10000, width);
      height = Math.min(10000, height);
      const x = west ? box.x + box.width - width : box.x,
        y = north ? box.y + box.height - height : box.y,
        sx = width / box.width,
        sy = height / box.height;
      next = next.map(element => ({
        ...element,
        x: x + (element.x - box.x) * sx,
        y: y + (element.y - box.y) * sy,
        width: Math.min(10000, Math.max(1, element.width * sx)),
        height: Math.min(10000, Math.max(1, element.height * sy)),
        ...(element.fontSize ? { fontSize: Math.max(6, Math.min(600, element.fontSize * Math.min(sx, sy))) } : {}),
        ...(element.type === "text" && element.letterSpacing
          ? { letterSpacing: Math.max(-30, Math.min(100, element.letterSpacing * Math.min(sx, sy))) }
          : {}),
      }));
    }
    onTransform(next);
  }
  function end(event: ReactPointerEvent) {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    gesture.current = null;
    setGuides([]);
    if (frame.current?.hasPointerCapture(event.pointerId)) frame.current.releasePointerCapture(event.pointerId);
    if (current.moved) onCommit();
    else if (current.again && event.type === "pointerup") onEdit?.(current.again);
  }
  /** Double click: straight into the text below the pointer. */
  function open(event: { clientX: number; clientY: number }) {
    if (playing || disabled || editing) return;
    const p = point(event);
    const target = [...slide.elements].reverse().find(element => !element.hidden && !element.locked && hit(element, p));
    if (target?.type === "text") onEdit?.(target.id);
  }
  // Handles keep their size on the screen, whatever the size of the design.
  const size = (coarse ? 14 : 11) / scale,
    reach = (coarse ? 44 : 26) / scale,
    line = 1.5 / scale;
  const texts = selected.length === 1 && selected[0].type === "text";
  const middle = bounds && { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
  const turnY = bounds ? bounds.y + bounds.height + (coarse ? 34 : 26) / scale : 0;
  return (
    <div
      ref={frame}
      className={styles.stage}
      data-playing={playing || undefined}
      style={{ aspectRatio: `${format.width}/${format.height}` }}
      role="group"
      aria-label={t(
        "Design-Zeichenfläche. Objekte können auch über Ebenen und numerische Eigenschaften bearbeitet werden.",
      )}
      onPointerDown={begin}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onDoubleClick={open}
    >
      <canvas ref={canvas} width={format.width} height={format.height} aria-hidden="true" />
      {!playing && (
        <svg className={styles.selection} viewBox={`0 0 ${format.width} ${format.height}`} aria-hidden="true">
          {safeGuides && (
            <rect
              className={styles.safe}
              x={safeArea.x}
              y={safeArea.y}
              width={safeArea.width}
              height={safeArea.height}
              strokeWidth={line}
              strokeDasharray={`${5 / scale} ${4 / scale}`}
            >
              <title>
                {safeArea.vertical ? t("Hier liegen Text und Knöpfe von Instagram") : t("Sicherheitsabstand")}
              </title>
            </rect>
          )}
          {guides.map((guide, i) => (
            <line
              key={i}
              className={styles.snap}
              strokeWidth={line}
              x1={guide.axis === "x" ? guide.value : 0}
              y1={guide.axis === "y" ? guide.value : 0}
              x2={guide.axis === "x" ? guide.value : format.width}
              y2={guide.axis === "y" ? guide.value : format.height}
            />
          ))}
          {!editing &&
            selected.length > 1 &&
            selected.map(element => (
              <rect
                key={element.id}
                className={styles.outline}
                strokeWidth={line}
                x={element.x}
                y={element.y}
                width={element.width}
                height={element.height}
                transform={`rotate(${element.rotation} ${element.x + element.width / 2} ${element.y + element.height / 2})`}
              />
            ))}
          {bounds && middle && !editing && (
            <g
              transform={selected.length === 1 ? `rotate(${selected[0].rotation} ${middle.x} ${middle.y})` : undefined}
            >
              <rect
                className={styles.edge}
                strokeWidth={line * 3}
                x={bounds.x}
                y={bounds.y}
                width={bounds.width}
                height={bounds.height}
              />
              <rect
                className={styles.bounds}
                strokeWidth={line * 1.3}
                x={bounds.x}
                y={bounds.y}
                width={bounds.width}
                height={bounds.height}
              />
              {selected.some(element => !element.locked) && (
                <>
                  {texts &&
                    (["w", "e"] as const).map(mode => {
                      const x = bounds.x + (mode === "e" ? bounds.width : 0);
                      return (
                        <g key={mode} className={styles.sides} onPointerDown={event => begin(event, mode)}>
                          <rect
                            className={styles.reach}
                            x={x - reach / 2}
                            y={middle.y - reach / 2}
                            width={reach}
                            height={reach}
                          />
                          <rect
                            className={styles.handle}
                            strokeWidth={line}
                            x={x - size * 0.32}
                            y={middle.y - size}
                            width={size * 0.64}
                            height={size * 2}
                            rx={size * 0.32}
                          />
                        </g>
                      );
                    })}
                  {(["nw", "ne", "sw", "se"] as const).map(mode => {
                    const x = bounds.x + (mode.includes("e") ? bounds.width : 0);
                    const y = bounds.y + (mode.includes("s") ? bounds.height : 0);
                    return (
                      <g key={mode} data-corner={mode} onPointerDown={event => begin(event, mode)}>
                        <circle className={styles.reach} cx={x} cy={y} r={reach / 2} />
                        <circle className={styles.handle} strokeWidth={line} cx={x} cy={y} r={size / 2} />
                      </g>
                    );
                  })}
                  <g className={styles.turn} onPointerDown={event => begin(event, "rotate")}>
                    <circle className={styles.reach} cx={middle.x} cy={turnY} r={reach / 2} />
                    <circle className={styles.handle} strokeWidth={line} cx={middle.x} cy={turnY} r={size * 0.95} />
                    <path
                      className={styles.arrow}
                      strokeWidth={line}
                      d={`M${middle.x - size * 0.4} ${turnY}a${size * 0.4} ${size * 0.4} 0 1 0 ${size * 0.16} ${-size * 0.32}`}
                    />
                  </g>
                </>
              )}
            </g>
          )}
        </svg>
      )}
      {editing && (
        <TextOnStage
          key={editing.id}
          element={editing}
          width={format.width}
          height={format.height}
          ready={resourceVersion}
          label={t("Text auf der Seite")}
          onText={value => onText?.(value)}
          onDone={() => onStopEdit?.()}
        />
      )}
      {error && (
        <p className={styles.error} role="alert">
          {t(error)}
          {" " + t("Wählen Sie das Bild oder Video erneut aus Ihrer Mediathek.")}
        </p>
      )}
    </div>
  );
}

let measuring: CanvasRenderingContext2D | null = null;
const measure = () => (measuring ??= document.createElement("canvas").getContext("2d"));

/** How tall a text has to be for all of its lines to show. */
export function textHeight(element: SocialElement): number {
  const context = measure();
  return context ? Math.ceil(textMetrics(context, element).totalHeight + (element.fontSize || 64) * 0.12) : 0;
}

/** The field lies exactly on the drawn words: same typeface, size, line breaks and place. */
function TextOnStage({
  element,
  width,
  height,
  ready,
  label,
  onText,
  onDone,
}: {
  element: SocialElement;
  width: number;
  height: number;
  ready: number;
  label: string;
  onText: (value: string) => void;
  onDone: () => void;
}) {
  const field = useRef<HTMLTextAreaElement>(null);
  const [shift, setShift] = useState(0);
  const size = element.fontSize || 64;
  const lineHeight = element.lineHeight || 1.12;
  const unit = (value: number) => `calc(${value / width} * 100cqw)`;
  useLayoutEffect(() => {
    const context = measure();
    if (!context) return;
    // The canvas hangs its letters from their top edge, a line of text centres them: the difference moves the field.
    context.font = `${element.fontWeight || 500} 100px "${familyOf(element.fontId)}"`;
    context.textBaseline = "alphabetic";
    const base = context.measureText("H");
    context.textBaseline = "top";
    const hung = context.measureText("H");
    const ascent = base.fontBoundingBoxAscent,
      descent = base.fontBoundingBoxDescent;
    setShift((ascent - hung.fontBoundingBoxAscent - ((lineHeight * 100 - (ascent + descent)) / 2 + ascent)) / 100);
  }, [element.fontId, element.fontWeight, lineHeight, ready]);
  useLayoutEffect(() => {
    const node = field.current;
    if (!node) return;
    node.focus({ preventScroll: true });
    node.select();
  }, []);
  useLayoutEffect(() => {
    const node = field.current;
    if (!node) return;
    node.style.height = "0";
    node.style.height = `${node.scrollHeight}px`;
  });
  return (
    <div
      className={styles.typing}
      style={{
        left: `${(element.x / width) * 100}%`,
        top: `${(element.y / height) * 100}%`,
        width: `${(element.width / width) * 100}%`,
        height: `${(element.height / height) * 100}%`,
        rotate: `${element.rotation}deg`,
      }}
    >
      <textarea
        ref={field}
        aria-label={label}
        value={element.text || ""}
        maxLength={5000}
        spellCheck
        style={{
          fontFamily: `"${familyOf(element.fontId)}"`,
          fontSize: unit(size),
          fontWeight: element.fontWeight || 500,
          fontStyle: element.italic ? "italic" : undefined,
          textDecoration: element.underline ? "underline" : undefined,
          letterSpacing: unit(element.letterSpacing || 0),
          lineHeight,
          textAlign: element.align || "left",
          color: element.color || "#142b27",
          caretColor: element.color || "#142b27",
          transform: `translateY(${unit(shift * size)})`,
        }}
        onChange={event => onText(event.target.value)}
        onPointerDown={event => event.stopPropagation()}
        onBlur={event => {
          // Controls of the bar work on the text while it is open.
          if (!(event.relatedTarget as HTMLElement | null)?.closest("[data-workroom]")) onDone();
        }}
        onKeyDown={event => {
          event.stopPropagation();
          if (event.key === "Escape") {
            event.preventDefault();
            onDone();
          }
        }}
      />
    </div>
  );
}
