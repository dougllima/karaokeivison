// Motor dos bonecos: cada peça é desenhada grande numa máscara, reduzida sem suavizar
// e ganha sozinha luz, sombra e contorno. É a mesma conta de arte/motor.py, que faz os fundos.
export type RGB = readonly [number, number, number];
export type Pt = readonly [number, number];
const SS = 8;
const MAX_W = 80, MAX_H = 100;
const mask = new Uint8Array(MAX_W * SS * MAX_H * SS);
const ROW = MAX_W * SS;

const hexCache = new Map<string, RGB>();
export function rgb(hex: string): RGB {
  let c = hexCache.get(hex);
  if (!c) {
    const h = hex.length === 7 ? hex : '#' + [...hex.slice(1)].map((x) => x + x).join('');
    c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as unknown as RGB;
    hexCache.set(hex, c);
  }
  return c;
}
const mix = (a: RGB, b: RGB, t: number, k: number) =>
  a.map((v, i) => Math.max(0, Math.min(255, v * k * (1 - t) + b[i] * t))) as unknown as RGB;

/** Sombra, cor, luz e contorno. */
export type Ramp = readonly [RGB, RGB, RGB, RGB];
const rampCache = new Map<string, Ramp>();
export function ramp(hex: string): Ramp {
  let r = rampCache.get(hex);
  if (!r) {
    const b = rgb(hex);
    r = [mix(b, [46, 22, 74], 0.22, 0.62), b, mix(b, [255, 232, 176], 0.3, 1.18), mix(b, [26, 12, 36], 0.45, 0.3)];
    rampCache.set(hex, r);
  }
  return r;
}
export const isLight = (hex: string) => {
  const [r, g, b] = rgb(hex);
  return r * 0.3 + g * 0.59 + b * 0.11 > 170;
};

/** Curva que passa por todos os pontos (Catmull-Rom). */
export function smooth(p: readonly Pt[], n = 12): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(i - 1, 0)], b = p[i], c = p[i + 1], d = p[Math.min(i + 2, p.length - 1)];
    for (let j = 0; j < n; j++) {
      const t = j / n;
      const at = (k: 0 | 1) =>
        0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
      out.push([at(0), at(1)]);
    }
  }
  out.push(p[p.length - 1]);
  return out;
}

/** Desenha na máscara ampliada e anota a área tocada, para não varrer o boneco inteiro a cada peça. */
export class Pen {
  x0 = Infinity; y0 = Infinity; x1 = -1; y1 = -1;
  private w: number;
  private h: number;
  constructor(w: number, h: number) {
    this.w = w * SS;
    this.h = h * SS;
  }
  private span(y: number, from: number, to: number) {
    const a = Math.max(0, Math.round(from)), b = Math.min(this.w, Math.round(to));
    if (y < 0 || y >= this.h || b <= a) return;
    mask.fill(1, y * ROW + a, y * ROW + b);
    if (a < this.x0) this.x0 = a;
    if (b > this.x1) this.x1 = b;
    if (y < this.y0) this.y0 = y;
    if (y > this.y1) this.y1 = y;
  }
  ell(x: number, y: number, rx: number, ry = rx) {
    const cx = x * SS, cy = y * SS, a = rx * SS, b = ry * SS;
    for (let j = Math.floor(cy - b); j <= cy + b; j++) {
      const k = 1 - ((j + 0.5 - cy) / b) ** 2;
      if (k > 0) this.span(j, cx - a * Math.sqrt(k), cx + a * Math.sqrt(k));
    }
    return this;
  }
  rect(x: number, y: number, w: number, h: number) {
    for (let j = Math.round(y * SS); j < Math.round((y + h) * SS); j++) this.span(j, x * SS, (x + w) * SS);
    return this;
  }
  poly(...p: Pt[]) {
    const ys = p.map((q) => q[1] * SS);
    for (let j = Math.floor(Math.min(...ys)); j <= Math.max(...ys); j++) {
      const xs: number[] = [];
      for (let i = 0; i < p.length; i++) {
        const [ax, ay] = p[i], [bx, by] = p[(i + 1) % p.length];
        const y = (j + 0.5) / SS;
        if (ay <= y !== by <= y) xs.push((ax + ((y - ay) / (by - ay)) * (bx - ax)) * SS);
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) this.span(j, xs[i], xs[i + 1]);
    }
    return this;
  }
  limb(p: readonly Pt[], w0: number, w1 = w0) {
    const q = smooth(p);
    q.forEach(([x, y], i) => this.ell(x, y, (w0 + ((w1 - w0) * i) / q.length) / 2));
    return this;
  }
}

export interface PartOpts { outline?: boolean; dark?: number; light?: boolean }

export class Spr {
  readonly px: Uint8ClampedArray<ArrayBuffer>;
  readonly w: number;
  readonly h: number;
  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.px = new Uint8ClampedArray(w * h * 4);
  }
  private set(i: number, c: RGB) {
    this.px[i * 4] = c[0];
    this.px[i * 4 + 1] = c[1];
    this.px[i * 4 + 2] = c[2];
    this.px[i * 4 + 3] = 255;
  }
  /** Uma peça com luz em cima à esquerda, sombra embaixo à direita e contorno. Devolve a máscara. */
  part(draw: (p: Pen) => unknown, color: string | Ramp, { outline = true, dark = 2, light = true }: PartOpts = {}) {
    const { w, h } = this;
    const pen = new Pen(w, h);
    draw(pen);
    const m = new Uint8Array(w * h);
    if (pen.x1 < 0) return m;
    const x0 = Math.floor(pen.x0 / SS), x1 = Math.min(w - 1, Math.floor((pen.x1 - 1) / SS));
    const y0 = Math.floor(pen.y0 / SS), y1 = Math.min(h - 1, Math.floor(pen.y1 / SS));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        let n = 0;
        for (let j = 0; j < SS; j++) for (let i = 0, k = (y * SS + j) * ROW + x * SS; i < SS; i++) n += mask[k + i];
        if (n > 30) m[y * w + x] = 1;
      }
    }
    for (let j = pen.y0; j <= pen.y1; j++) mask.fill(0, j * ROW + pen.x0, j * ROW + pen.x1);

    const r = typeof color === 'string' ? ramp(color) : color;
    const at = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && m[y * w + x] === 1;
    for (let y = Math.max(0, y0 - 1); y <= Math.min(h - 1, y1 + 1); y++) {
      for (let x = Math.max(0, x0 - 1); x <= Math.min(w - 1, x1 + 1); x++) {
        const i = y * w + x;
        if (!m[i]) {
          if (outline && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) this.set(i, r[3]);
        } else if (dark && !at(x + dark, y + 1)) this.set(i, r[0]);
        else if (light && !at(x - 1, y - 1)) this.set(i, r[2]);
        else this.set(i, r[1]);
      }
    }
    return m;
  }
  dot(x: number, y: number, color: string | RGB, w = 1, h = 1) {
    const c = typeof color === 'string' ? rgb(color) : color;
    const X = Math.round(x), Y = Math.round(y);
    for (let j = Math.max(0, Y); j < Math.min(this.h, Y + h); j++) for (let i = Math.max(0, X); i < Math.min(this.w, X + w); i++) this.set(j * this.w + i, c);
  }
  /** Pinta só os pontos de uma peça já desenhada. */
  paint(m: Uint8Array, color: RGB, where: (x: number, y: number) => boolean) {
    for (let i = 0; i < m.length; i++) if (m[i] && where(i % this.w, Math.floor(i / this.w))) this.set(i, color);
  }
  canvas() {
    const c = document.createElement('canvas');
    c.width = this.w;
    c.height = this.h;
    c.getContext('2d')!.putImageData(new ImageData(this.px, this.w, this.h), 0, 0);
    return c;
  }
}

// ---------- letras ----------

const BIG: Record<string, string> = {
  A: '0110 1001 1111 1001 1001', B: '1110 1001 1110 1001 1110', C: '0111 1000 1000 1000 0111', D: '1110 1001 1001 1001 1110',
  E: '1111 1000 1110 1000 1111', F: '1111 1000 1110 1000 1000', G: '0111 1000 1011 1001 0111', H: '1001 1001 1111 1001 1001',
  I: '111 010 010 010 111', J: '0011 0001 0001 1001 0110', K: '1001 1010 1100 1010 1001', L: '1000 1000 1000 1000 1111',
  M: '10001 11011 10101 10001 10001', N: '1001 1101 1011 1001 1001', O: '0110 1001 1001 1001 0110', P: '1110 1001 1110 1000 1000',
  Q: '0110 1001 1001 1010 0101', R: '1110 1001 1110 1010 1001', S: '0111 1000 0110 0001 1110', T: '11111 00100 00100 00100 00100',
  U: '1001 1001 1001 1001 0110', V: '10001 10001 10001 01010 00100', W: '10001 10001 10101 11011 10001', X: '1001 1001 0110 1001 1001',
  Y: '10001 01010 00100 00100 00100', Z: '1111 0001 0110 1000 1111', ' ': '00 00 00 00 00', '?': '1110 0001 0110 0000 0100',
  0: '0110 1001 1001 1001 0110', 1: '010 110 010 010 111', 2: '1110 0001 0110 1000 1111', 3: '1110 0001 0110 0001 1110',
  4: '1001 1001 1111 0001 0001', 5: '1111 1000 1110 0001 1110', 6: '0110 1000 1110 1001 0110', 7: '1111 0001 0010 0100 0100',
  8: '0110 1001 0110 1001 0110', 9: '0110 1001 0111 0001 0110',
};
/** Letras estreitas, para quando o nome não cabe nas costas. */
const SMALL: Record<string, string> = {
  A: '010 101 111 101 101', B: '110 101 110 101 110', C: '011 100 100 100 011', D: '110 101 101 101 110', E: '111 100 110 100 111',
  F: '111 100 110 100 100', G: '011 100 101 101 011', H: '101 101 111 101 101', I: '1 1 1 1 1', J: '001 001 001 101 010',
  K: '101 101 110 101 101', L: '100 100 100 100 111', M: '101 111 111 101 101', N: '110 101 101 101 101', O: '010 101 101 101 010',
  P: '110 101 110 100 100', Q: '010 101 101 111 011', R: '110 101 110 101 101', S: '011 100 010 001 110', T: '111 010 010 010 010',
  U: '101 101 101 101 111', V: '101 101 101 101 010', W: '101 101 111 111 101', X: '101 101 010 101 101', Y: '101 101 010 010 010',
  Z: '111 001 010 100 111', ' ': '0 0 0 0 0', 0: '111 101 101 101 111', 1: '01 11 01 01 01', 2: '110 001 010 100 111', 3: '110 001 010 001 110',
  4: '101 101 111 001 001', 5: '111 100 110 001 110', 6: '011 100 111 101 111', 7: '111 001 010 010 010', 8: '111 101 111 101 111', 9: '111 101 111 001 110',
};
/** Marcas do Unicode decomposto: onde cai cada ponto do acento, a partir do meio da letra. */
const ACCENT: Record<string, Pt[]> = {
  '\u0301': [[0.5, -2]], '\u0300': [[-0.5, -2]], '\u0302': [[-0.5, -2], [0.5, -2]], '\u0303': [[-1.5, -2], [-0.5, -2], [0.5, -2], [1.5, -2]],
  '\u0308': [[-1.5, -2], [0.5, -2]], '\u0327': [[0, 5]],
};

interface Glyph { rows: string[]; marks: Pt[] }
const glyphs = (text: string, font: Record<string, string>): Glyph[] =>
  Array.from(text.normalize('NFC')).flatMap((ch) => {
    const [base, ...marks] = Array.from(ch.normalize('NFD'));
    return font[base] ? [{ rows: font[base].split(' '), marks: marks.flatMap((m) => ACCENT[m] ?? []) }] : [];
  });
const widthOf = (g: Glyph[]) => g.reduce((n, x) => n + x.rows[0].length + 1, -1);

export function textWidth(text: string) {
  return widthOf(glyphs(text, BIG));
}

/** Escreve centralizado. Com `max`, estreita as letras e, se ainda não couber, corta o fim. */
export function write(s: Spr, text: string, cx: number, y: number, color: string, k = 1, max = Infinity) {
  let list = glyphs(text, BIG);
  if (widthOf(list) * k > max) list = glyphs(text, SMALL);
  while (list.length > 1 && widthOf(list) * k > max) list.pop();
  let x = Math.floor(cx - (widthOf(list) * k) / 2 + 0.5);
  for (const { rows, marks } of list) {
    const w = rows[0].length;
    rows.forEach((row, j) => [...row].forEach((v, i) => v === '1' && s.dot(x + i * k, y + j * k, color, k, k)));
    for (const [dx, dy] of marks) s.dot(x + Math.floor(w / 2 + dx) * k, y + dy * k, color, k, k);
    x += (w + 1) * k;
  }
}
