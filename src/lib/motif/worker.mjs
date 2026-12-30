/** Draws motifs beside the page: `postMessage({ id, motive })` is answered with the pixels of the picture. */
import { renderMotif } from './index.mjs';

self.addEventListener('message', ({ data: { id, motive } }) => {
  try {
    const { data, width, height } = renderMotif(motive);
    self.postMessage({ id, picture: { data, width, height } }, { transfer: [data.buffer] });
  } catch (error) {
    self.postMessage({ id, error: error instanceof Error ? error.message : String(error) });
  }
});
