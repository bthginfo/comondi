// Kleiner GIF-Encoder (animiert, Endlosschleife) ohne Zusatzpaket: gemeinsame 256-Farben-Palette per Median-Cut,
// schnelle Farbzuordnung über eine 15-Bit-Tabelle, LZW-Kompression nach GIF89a.

type RGB = [number, number, number];

/** Palette (höchstens 256 Farben) aus Bildpunkten mehrerer Bilder. */
export function buildPalette(samples: Uint8ClampedArray[], size = 256): RGB[] {
  const pixels: RGB[] = [];
  for (const data of samples) {
    const step = Math.max(1, Math.floor(data.length / 4 / 40000)) * 4;
    for (let index = 0; index < data.length; index += step)
      pixels.push([data[index], data[index + 1], data[index + 2]]);
  }
  if (!pixels.length) return [[0, 0, 0]];
  let boxes: RGB[][] = [pixels];
  while (boxes.length < size) {
    // Die Box mit der größten Spannweite teilen
    let best = -1;
    let bestRange = -1;
    let bestChannel = 0;
    boxes.forEach((box, index) => {
      if (box.length < 2) return;
      for (let channel = 0; channel < 3; channel++) {
        let min = 255;
        let max = 0;
        for (const pixel of box) {
          if (pixel[channel] < min) min = pixel[channel];
          if (pixel[channel] > max) max = pixel[channel];
        }
        if (max - min > bestRange) {
          bestRange = max - min;
          best = index;
          bestChannel = channel;
        }
      }
    });
    if (best < 0 || bestRange <= 0) break;
    const box = boxes[best].sort((a, b) => a[bestChannel] - b[bestChannel]);
    const middle = box.length >> 1;
    boxes = [...boxes.slice(0, best), box.slice(0, middle), box.slice(middle), ...boxes.slice(best + 1)];
  }
  return boxes.map(box => {
    const sum = [0, 0, 0];
    for (const pixel of box) for (let channel = 0; channel < 3; channel++) sum[channel] += pixel[channel];
    return sum.map(value => Math.round(value / box.length)) as RGB;
  });
}

function mapper(palette: RGB[]) {
  const table = new Int16Array(32768).fill(-1);
  return (r: number, g: number, b: number) => {
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    let found = table[key];
    if (found >= 0) return found;
    let best = 0;
    let distance = Infinity;
    for (let index = 0; index < palette.length; index++) {
      const [pr, pg, pb] = palette[index];
      const d = (pr - r) * (pr - r) * 2 + (pg - g) * (pg - g) * 4 + (pb - b) * (pb - b) * 3;
      if (d < distance) {
        distance = d;
        best = index;
      }
    }
    found = best;
    table[key] = found;
    return found;
  };
}

class ByteWriter {
  private chunks: Uint8Array[] = [];
  private buffer = new Uint8Array(65536);
  private length = 0;
  byte(value: number) {
    if (this.length === this.buffer.length) this.flush();
    this.buffer[this.length++] = value & 0xff;
  }
  word(value: number) {
    this.byte(value & 0xff);
    this.byte((value >> 8) & 0xff);
  }
  bytes(values: ArrayLike<number>) {
    for (let index = 0; index < values.length; index++) this.byte(values[index]);
  }
  private flush() {
    this.chunks.push(this.buffer.slice(0, this.length));
    this.length = 0;
  }
  blob() {
    this.flush();
    return new Blob(this.chunks as BlobPart[], { type: "image/gif" });
  }
}

function lzw(indices: Uint8Array, out: ByteWriter, minCodeSize = 8) {
  out.byte(minCodeSize);
  const clear = 1 << minCodeSize;
  const end = clear + 1;
  let codeSize = minCodeSize + 1;
  let next = end + 1;
  let dictionary = new Map<number, number>();
  const block: number[] = [];
  let bits = 0;
  let bitCount = 0;
  const emit = (code: number) => {
    bits |= code << bitCount;
    bitCount += codeSize;
    while (bitCount >= 8) {
      block.push(bits & 0xff);
      bits >>>= 8;
      bitCount -= 8;
      if (block.length === 255) {
        out.byte(255);
        out.bytes(block);
        block.length = 0;
      }
    }
  };
  emit(clear);
  let prefix = indices[0];
  for (let index = 1; index < indices.length; index++) {
    const value = indices[index];
    const key = (prefix << 8) | value;
    const found = dictionary.get(key);
    if (found !== undefined) {
      prefix = found;
      continue;
    }
    emit(prefix);
    if (next < 4096) {
      dictionary.set(key, next++);
      if (next > 1 << codeSize && codeSize < 12) codeSize++;
    } else {
      emit(clear);
      dictionary = new Map();
      codeSize = minCodeSize + 1;
      next = end + 1;
    }
    prefix = value;
  }
  emit(prefix);
  emit(end);
  if (bitCount > 0) block.push(bits & 0xff);
  if (block.length) {
    out.byte(block.length);
    out.bytes(block);
  }
  out.byte(0);
}

export function createGifEncoder(width: number, height: number, palette: RGB[], delayMs: number) {
  const out = new ByteWriter();
  const colors = palette.slice(0, 256);
  while (colors.length < 256) colors.push([0, 0, 0]);
  const map = mapper(palette.slice(0, 256));
  out.bytes([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]); // GIF89a
  out.word(width);
  out.word(height);
  out.byte(0xf7); // globale Palette, 256 Farben
  out.byte(0);
  out.byte(0);
  for (const [r, g, b] of colors) out.bytes([r, g, b]);
  // Endlosschleife
  out.bytes([0x21, 0xff, 0x0b]);
  out.bytes([..."NETSCAPE2.0"].map(character => character.charCodeAt(0)));
  out.bytes([0x03, 0x01, 0x00, 0x00, 0x00]);
  const indices = new Uint8Array(width * height);
  return {
    add(data: Uint8ClampedArray) {
      for (let pixel = 0, index = 0; pixel < indices.length; pixel++, index += 4)
        indices[pixel] = map(data[index], data[index + 1], data[index + 2]);
      out.bytes([0x21, 0xf9, 0x04, 0x00]);
      out.word(Math.max(2, Math.round(delayMs / 10)));
      out.bytes([0x00, 0x00]);
      out.byte(0x2c);
      out.word(0);
      out.word(0);
      out.word(width);
      out.word(height);
      out.byte(0);
      lzw(indices, out);
    },
    finish(): Blob {
      out.byte(0x3b);
      return out.blob();
    },
  };
}
