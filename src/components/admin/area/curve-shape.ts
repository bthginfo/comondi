/** The geometry of the visitor curve, free of the browser. */
export interface Point {
  x: number;
  y: number;
}

/** Lines at round numbers: three or four of them, and a top at or just above the highest value. */
export function roundScale(highest: number) {
  const max = Math.max(1, highest);
  const rough = max / 3;
  const power = 10 ** Math.floor(Math.log10(Math.max(rough, 1)));
  const step = Math.max(
    1,
    [1, 2, 2.5, 5, 10].map(factor => factor * power).find(value => value >= rough && Number.isInteger(value)) ?? 1,
  );
  const top = Math.ceil(max / step) * step;
  return { top, lines: Array.from({ length: Math.round(top / step) }, (_, index) => (index + 1) * step) };
}

const round = (value: number) => Math.round(value * 10) / 10;

/**
 * A line through every point that never rises above or falls below its neighbours (monotone cubic, Fritsch–Carlson):
 * calm to look at, and no value on it was never counted.
 */
export function calmLine(points: readonly Point[]) {
  if (!points.length) return "";
  const start = `M${round(points[0].x)} ${round(points[0].y)}`;
  if (points.length < 3)
    return (
      start +
      points
        .slice(1)
        .map(point => `L${round(point.x)} ${round(point.y)}`)
        .join("")
    );
  const count = points.length;
  const dx = points.slice(1).map((point, index) => point.x - points[index].x);
  const slope = points.slice(1).map((point, index) => (point.y - points[index].y) / dx[index]);
  const tangent = points.map((_, index) => {
    if (index === 0) return slope[0];
    if (index === count - 1) return slope[count - 2];
    const before = slope[index - 1];
    const after = slope[index];
    if (before * after <= 0) return 0;
    const wide = 2 * dx[index] + dx[index - 1];
    const near = dx[index] + 2 * dx[index - 1];
    return (wide + near) / (wide / before + near / after);
  });
  return (
    start +
    points
      .slice(1)
      .map((point, index) => {
        const from = points[index];
        const third = dx[index] / 3;
        return `C${round(from.x + third)} ${round(from.y + tangent[index] * third)} ${round(point.x - third)} ${round(point.y - tangent[index + 1] * third)} ${round(point.x)} ${round(point.y)}`;
      })
      .join("")
  );
}

const steps = [1, 2, 7, 14, 28, 56, 91, 182, 366];
/**
 * Which days get a date below them: the last one and from there back in equal steps, as many as there is room for. From
 * a week on the steps are whole weeks, so that every date falls on the same day of the week.
 */
export function datedDays(count: number, width: number, room = 92) {
  if (count <= 1) return count ? [0] : [];
  const step = steps.find(size => ((count - 1) / size) * room <= width) ?? count;
  const days: number[] = [];
  for (let day = count - 1; day >= 0; day -= step) days.unshift(day);
  return days;
}
