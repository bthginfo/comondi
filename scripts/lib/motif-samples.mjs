/** Writes the small pictures of the materials for the CMS dialog "Motiv gestalten" (src/lib/motif/samples.mjs). */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { motifKinds, motifPalette, renderMotif } from '../../src/lib/motif/index.mjs';
import { sampleColours, sampleMotive, sampleSize, sampleSource, toGrey } from '../../src/lib/motif/samples.mjs';

// Seven very different websites. The planes are the best common answer to all of them.
const lessons = [
  [{ primary: '#142b27', accent: '#d6f07d', background: '#f6f4ed' }, 'light'],
  [{ primary: '#142b27', accent: '#d6f07d', background: '#f6f4ed' }, 'primary'],
  [{ primary: '#0b3d91', accent: '#ffd400', background: '#ffffff' }, 'primary'],
  [{ primary: '#7a1420', accent: '#ff5a3c', background: '#fff7f2' }, 'light'],
  [{ primary: '#7a1420', accent: '#ff5a3c', background: '#fff7f2' }, 'primary'],
  [{ primary: '#3a0f3d', accent: '#ff8fb1', background: '#fdf1f4' }, 'accent'],
  [{ primary: '#0c3b45', accent: '#ff7a59', background: '#e8f0ef' }, 'accent'],
].map(([theme, tone]) => motifPalette(theme, tone));

const planes = [0, 1, 2, 3];

/** Inverse of a small symmetric matrix. @param {number[][]} matrix */
function invert(matrix) {
  const size = matrix.length;
  const rows = matrix.map((row, at) => [...row, ...row.map((_, column) => (at === column ? 1 : 0))]);
  for (let at = 0; at < size; at++) {
    const pivot = rows[at][at];
    rows[at] = rows[at].map(value => value / pivot);
    for (let other = 0; other < size; other++) {
      if (other === at) continue;
      const factor = rows[other][at];
      rows[other] = rows[other].map((value, column) => value - factor * rows[at][column]);
    }
  }
  return rows.map(row => row.slice(size));
}

/** Weights that turn the channels of all lessons into the shares of the four planes (least squares). */
function weights() {
  const rows = lessons.flatMap(palette => {
    const colours = sampleColours(palette);
    return [0, 1, 2].map(channel => planes.map(plane => colours[plane][channel]));
  });
  const steady = 0.02;
  const inverse = invert(
    planes.map(a => planes.map(b => rows.reduce((sum, row) => sum + row[a] * row[b], 0) + (a === b ? steady : 0))),
  );
  return inverse.map(line => rows.map(row => line.reduce((sum, value, plane) => sum + value * row[plane], 0)));
}

/** @param {{ directory: string }} options the `public` folder @returns {Promise<{ src: string, size: number }[]>} */
export async function writeSamples({ directory }) {
  const { default: sharp } = await import('sharp');
  const { width, height } = sampleSize;
  const count = width * height;
  const solve = weights();
  const written = [];
  for (const kind of motifKinds) {
    const pictures = [];
    for (const colors of lessons) {
      const { data, ...size } = renderMotif({ ...sampleMotive(kind), colors, width: width * 2, height: height * 2 });
      pictures.push(
        await sharp(data, { raw: { ...size, channels: 4 } })
          .removeAlpha()
          .resize(width, height)
          .raw()
          .toBuffer(),
      );
    }
    const grey = Buffer.alloc(count * planes.length);
    for (let point = 0; point < count; point++) {
      const seen = pictures.flatMap(picture => [0, 1, 2].map(channel => picture[point * 3 + channel] / 255));
      for (const plane of planes) {
        const share = solve[plane].reduce((sum, weight, at) => sum + weight * seen[at], 0);
        grey[plane * count + point] = toGrey(share, plane);
      }
    }
    const image = sharp(grey, { raw: { width, height: height * planes.length, channels: 1 } });
    let file;
    for (const quality of [60, 50, 40, 30, 22]) {
      file = await image.clone().webp({ quality, effort: 6 }).toBuffer();
      if (file.length <= 4000) break;
    }
    const src = sampleSource(kind);
    await mkdir(path.dirname(path.join(directory, src)), { recursive: true });
    await writeFile(path.join(directory, src), file);
    written.push({ src, size: file.length });
  }
  return written;
}
