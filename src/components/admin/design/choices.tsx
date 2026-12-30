"use client";

import { createContext, useContext, useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import type { SiteConfig } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";

/** The settings with something new in them, and what had to be adjusted so everything can be read. */
export type Wish = { config: SiteConfig; note?: string };
/** `name` is German, or a word that is the same in every language; it is translated where it is shown. */
export type Choice = Wish & { key: string; name: string; chosen: boolean };

/** Shows something on the page for a moment (`null` ends it), or keeps it. */
export const TryContext = createContext<{ show: (wish: Wish | null) => void; keep: (wish: Wish) => void }>({
  show() {},
  keep() {},
});

const steps: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/**
 * One of several looks. Under the pointer each one is on the page at once, and a click keeps it. With the arrow keys
 * the page goes along as well; what is there when the key is let go is kept, so a walk through nine designs is one
 * step back and not nine.
 */
export function Choices({
  label,
  choices,
  className,
  style,
  children,
}: {
  label: string;
  choices: readonly Choice[];
  className?: string;
  style?: CSSProperties;
  children: (choice: Choice) => ReactNode;
}) {
  const { t } = useAdminLanguage();
  const { show, keep } = useContext(TryContext);
  const group = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const showing = useRef(false);
  const reached = useRef<Choice | null>(null);
  const end = useRef(() => {});
  end.current = () => {
    window.clearTimeout(timer.current);
    reached.current = null;
    if (showing.current) show(null);
    showing.current = false;
  };
  useEffect(() => () => end.current(), []);
  const take = (choice: Choice) => {
    window.clearTimeout(timer.current);
    reached.current = null;
    showing.current = false;
    if (choice.chosen) show(null);
    else keep(choice);
  };
  const none = !choices.some(choice => choice.chosen);
  return (
    <div
      ref={group}
      className={className}
      style={style}
      role="radiogroup"
      aria-label={label}
      onPointerLeave={() => end.current()}
      onKeyDown={event => {
        const step = steps[event.key];
        const at = choices.findIndex(choice => choice.key === (event.target as HTMLElement).dataset.choice);
        if (at < 0 || (step === undefined && event.key !== "Home" && event.key !== "End")) return;
        event.preventDefault();
        const next =
          step === undefined
            ? event.key === "Home"
              ? 0
              : choices.length - 1
            : (at + step + choices.length) % choices.length;
        const element = group.current?.querySelectorAll<HTMLElement>("[data-choice]")[next];
        element?.focus({ preventScroll: true });
        element?.scrollIntoView({ block: "nearest", inline: "nearest" });
        reached.current = choices[next];
        showing.current = true;
        show(choices[next]);
      }}
      onKeyUp={() => reached.current && take(reached.current)}
      onBlur={event => {
        if (reached.current && !event.currentTarget.contains(event.relatedTarget)) end.current();
      }}
    >
      {choices.map((choice, index) => (
        <button
          key={choice.key}
          type="button"
          role="radio"
          aria-checked={choice.chosen}
          aria-label={t(choice.name)}
          data-choice={choice.key}
          tabIndex={choice.chosen || (none && !index) ? 0 : -1}
          onPointerEnter={event => {
            if (event.pointerType !== "mouse") return;
            window.clearTimeout(timer.current);
            timer.current = window.setTimeout(
              () => {
                showing.current = true;
                show(choice);
              },
              showing.current ? 40 : 110,
            );
          }}
          onClick={() => take(choice)}
        >
          {children(choice)}
        </button>
      ))}
    </div>
  );
}
