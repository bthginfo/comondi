"use client";

import { Check, ChevronRight } from "lucide-react";
import { useId, type Ref } from "react";
import { useAdminLanguage } from "../admin-language";
import type { LaunchPoint, StartTarget } from "./state";
import styles from "./start.module.css";

/** Everything between the draft and the launch, open points first in their order, each with the way to its place. */
export function BeforeLaunch({
  ref,
  points,
  onOpen,
}: {
  ref?: Ref<HTMLElement>;
  points: readonly LaunchPoint[];
  onOpen: (target: StartTarget) => void;
}) {
  const { t } = useAdminLanguage();
  const heading = useId();
  const done = points.filter(point => point.state === "done").length;
  return (
    <section ref={ref} className={styles.launch} aria-labelledby={heading} tabIndex={-1}>
      <header className={styles.launchHead}>
        <h2 id={heading} className="cms-title">
          {t("Vor dem Start")}
        </h2>
        <p>{t("{p1} von {p2} Punkten sind fertig.", { p1: done, p2: points.length })}</p>
        <span
          className={styles.progress}
          style={{ "--done": done / points.length } as React.CSSProperties}
          aria-hidden="true"
        />
      </header>
      <ul className={styles.points}>
        {points.map(point => {
          const content = (
            <>
              <i aria-hidden="true">{point.state !== "open" && <Check size={13} strokeWidth={3} />}</i>
              <span>
                <strong>{t((point.state === "open" && point.openLabel) || point.label)}</strong>
                <small>
                  {point.state === "done"
                    ? t("Fertig")
                    : point.state === "ready"
                      ? t("Fertig, sobald Sie veröffentlichen")
                      : t(point.why.message, point.why.values)}
                </small>
              </span>
            </>
          );
          return (
            <li key={point.id} data-state={point.state}>
              {point.target && point.state === "open" ? (
                <button type="button" onClick={() => onOpen(point.target!)}>
                  {content}
                  <ChevronRight size={17} strokeWidth={1.9} aria-hidden="true" />
                </button>
              ) : (
                <div>{content}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
