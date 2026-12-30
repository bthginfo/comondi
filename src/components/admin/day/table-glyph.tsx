"use client";

import styles from "./table-glyph.module.css";

/**
 * A table from above. The chairs around it are its seats, the dark ones are taken, the number says how many guests
 * come. The same sign stands in the evening, in a request and beside the table in the settings.
 */
export function TableGlyph({ seats, party, waiting }: { seats: number; party?: number; waiting?: boolean }) {
  const all = Math.min(12, Math.max(1, Number.isFinite(seats) ? seats : 1));
  const above = Math.ceil(all / 2),
    below = Math.floor(all / 2);
  const width = Math.max(30, above * 14 + 6);
  const chairs = (count: number, y: number, from: number) =>
    Array.from({ length: count }, (_, index) => (
      <rect
        key={y + "-" + index}
        x={(width / (count + 1)) * (index + 1) - 5}
        y={y}
        width={10}
        height={4}
        rx={2}
        data-taken={party !== undefined && from + index * 2 < party ? "" : undefined}
      />
    ));
  return (
    <svg
      className={styles.glyph}
      data-waiting={waiting || undefined}
      viewBox={`0 0 ${width} 44`}
      width={width}
      height={44}
      aria-hidden="true"
    >
      {chairs(above, 1, 0)}
      {chairs(below, 39, 1)}
      <rect className={styles.top} x={1} y={8} width={width - 2} height={28} rx={8} />
      <text x={width / 2} y={28} textAnchor="middle">
        {party ?? (Number.isFinite(seats) ? seats : "")}
      </text>
    </svg>
  );
}
