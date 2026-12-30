// The mosaic of the design "Plakat" as on the slide itself (kit/engine/39-design-poster.js), small enough for a preview.

const SHAPES: ((a: string, b: string) => React.ReactNode)[] = [
  a => <circle cx="50" cy="50" r="50" fill={a} />,
  a => <path d="M0 0A100 100 0 0 1 100 100H0Z" fill={a} />,
  (a, b) => (
    <>
      <path d="M0 50A50 50 0 0 1 100 50Z" fill={a} />
      <path d="M0 100A50 50 0 0 1 100 100Z" fill={b} />
    </>
  ),
  (a, b) => (
    <>
      <circle cx="50" cy="50" r="50" fill={a} />
      <circle cx="50" cy="50" r="22" fill={b} />
    </>
  ),
  a => <path d="M50 0A50 50 0 0 1 50 100A50 50 0 0 1 0 50V0Z" fill={a} />,
  a => (
    <>{[20, 50, 80].flatMap(x => [20, 50, 80].map(y => <circle key={`${x}-${y}`} cx={x} cy={y} r="8" fill={a} />))}</>
  ),
];

function random(seed: string) {
  let h = 2166136261;
  for (const sign of seed) h = Math.imul(h ^ sign.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

/** Three columns, four rows, always the same for the same words. */
export function PosterTiles({ seed, ground, colors }: { seed: string; ground: string; colors: string[] }) {
  const next = random(seed);
  const pool = colors.filter(color => color !== ground);
  const pick = (...not: string[]) => {
    const free = pool.filter(color => !not.includes(color));
    return free[Math.floor(next() * free.length)] ?? pool[0];
  };
  const backs: string[] = [];
  return (
    <svg viewBox="0 0 300 400" aria-hidden="true">
      {Array.from({ length: 12 }, (_, index) => {
        const back = pick(backs[index - 1], backs[index - 3]);
        backs.push(back);
        const a = pick(back, ground);
        const b = pick(a, back);
        const turn = Math.floor(next() * 4) * 90;
        const shape = SHAPES[Math.floor(next() * SHAPES.length)];
        return (
          <g key={index} transform={`translate(${(index % 3) * 100} ${Math.floor(index / 3) * 100})`}>
            <rect width="100.5" height="100.5" fill={back} />
            <g transform={`rotate(${turn} 50 50)`}>{shape(a, b)}</g>
          </g>
        );
      })}
    </svg>
  );
}
