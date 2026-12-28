// Os convidados. De costas na plateia (com o nome na camisa) e de frente no palco.
import { LOOK } from '../../../shared/game.ts';
import type { Look } from '../../../shared/game.ts';
import { Spr, isLight, ramp, smooth, write } from './motor.ts';
import type { Pen, Pt } from './motor.ts';

export type BackPose = 'baixo' | 'festa' | 'placa' | 'filma' | 'copo' | 'espeto' | 'palma';
export type FrontPose = 'canta' | 'espera' | 'vence' | 'perde';
export const BACK = { w: 56, h: 84 };
export const FRONT = { w: 76, h: 96 };

const SKIN = LOOK.skin, HAIR_COLOR = LOOK.hairColor;
type Hair = 'curto' | 'raspado' | 'careca' | 'longo' | 'cacho' | 'black' | 'coque' | 'rabo' | 'trancas' | 'bone' | 'chapeu';
const HAIR: Hair[] = ['curto', 'raspado', 'careca', 'longo', 'cacho', 'black', 'coque', 'rabo', 'trancas', 'bone', 'chapeu'];
const BUILD = [{ wide: 0, tall: 0 }, { wide: 3, tall: 0 }, { wide: 0, tall: 4 }, { wide: 1, tall: -3 }];
const CHINELO = 1, CALCA = 2, SAIA = 3;
const INK = '#1f1016';
const SIDES = [-1, 1] as const;

const inkOn = (shirt: string) => (isLight(shirt) ? '#8a2b1c' : '#fff6e0');
const accent = (shirt: string) => (isLight(shirt) ? '#d8452f' : '#f2dfae');
const spiral = (n: number, f: (x: number, y: number, i: number) => void, step: number, from = 0) => {
  for (let i = 0; i < n; i++) f((step * Math.sqrt(i) + from) * Math.cos(i * 2.399), (step * Math.sqrt(i) + from) * Math.sin(i * 2.399), i);
};

function parts(look: Look) {
  return {
    skin: SKIN[look.skin], hair: HAIR[look.hair], hairColor: HAIR_COLOR[look.hairColor], top: LOOK.top[look.top],
    low: LOOK.bottomColor[look.bottomColor], kind: look.bottom, ...BUILD[look.build],
  };
}

export interface BackOpts { pose: BackPose; t: number; name: string; sign?: string }

/** De costas. `t` é o quadro, de 0 a 3; `sign` é o que está escrito na placa. */
export function drawBack(look: Look, { pose, t, name, sign }: BackOpts): Spr {
  const s = new Spr(BACK.w, BACK.h);
  const { skin, hair, hairColor, top, low, kind, wide, tall } = parts(look);
  const cx = 28, W = 10.5 + wide;
  const lively = pose === 'festa' || pose === 'placa' || pose === 'filma';
  const bob = (lively ? [0, -1, -2, -1] : [0, 0, -1, -1])[t % 4];
  const sw = [0, 1.2, 0, -1.2][t % 4];
  const q = (y: number) => (y < 74 ? y - tall : y);
  const Y = (y: number) => q(y) + bob;

  for (const k of SIDES) {
    const x = cx + k * W * 0.46;
    if (kind === CALCA) s.part((p) => p.limb([[x, q(66)], [x + k * 0.4, 79]], 8, 7.5), low);
    else s.part((p) => p.limb([[x, q(68)], [x + k * 0.3, 79]], 5.4, 4.8), skin);
    if (kind === CHINELO || kind === SAIA) {
      s.part((p) => p.ell(x + k * 0.6, 80.2, 3.6, 2), skin);
      s.dot(x - 3 + k, 81, '#2f7fb0', 7, 1);
    } else {
      s.part((p) => p.ell(x + k * 0.8, 80, 4.3, 2.6), '#ece4d4');
      s.dot(x - 3 + k, 82, '#a03a2c', 7, 1);
    }
  }
  if (kind === SAIA) {
    s.part((p) => p.poly([cx - W * 0.8, Y(58)], [cx + W * 0.8, Y(58)], [cx + W * 1.12, q(73)], [cx - W * 1.12, q(73)]), low);
    for (const i of [-1, 0, 1]) s.dot(cx + i * 5, q(66), ramp(low)[0], 1, 7);
  } else if (kind === CALCA) s.part((p) => p.rect(cx - W * 0.86, Y(58), W * 1.72, 8), low);
  else for (const k of SIDES) s.part((p) => p.poly([cx, Y(58)], [cx + k * W * 0.92, Y(58)], [cx + k * W, q(71.5)], [cx + k * 1.2, q(71.5)]), low);

  // braços atrás do tronco
  const ax = W - 0.5;
  const arm = (pts: Pt[]) => {
    s.part((p) => p.limb(pts, 5.6, 4.4), skin);
    const curve = smooth(pts);
    s.part((p) => curve.slice(0, Math.max(2, Math.floor(curve.length * 0.42))).forEach(([x, y]) => p.ell(x, y, 3.7)), top);
  };
  let hand: Pt = [0, 0];
  const up = (k: number, high = 30, out = 6) => {
    hand = [cx + k * (ax + out - 1) + sw, Y(high)];
    arm([[cx + k * ax, Y(44)], [cx + k * (ax + out), Y(39)], hand]);
    s.part((p) => p.ell(hand[0], hand[1] - 1, 2.9), skin);
  };
  const down = (k: number) => {
    hand = [cx + k * (ax + 3.2), Y(61)];
    arm([[cx + k * ax, Y(44)], [cx + k * (ax + 3.6), Y(53)], hand]);
    s.part((p) => p.ell(hand[0], hand[1], 2.7), skin);
  };
  if (pose === 'baixo') SIDES.forEach(down);
  else if (pose === 'festa') { up(-1); up(1, 28, 7); }
  else if (pose === 'placa' || pose === 'filma') { down(-1); up(1, 31, 5); }
  else if (pose === 'palma') for (const k of SIDES) arm([[cx + k * ax, Y(44)], [cx + k * (ax + 5 + sw * k * 0.5), Y(50)], [cx + k * (ax - 1), Y(47)]]);
  else {
    down(-1);
    hand = [cx + ax + 6, Y(45)];
    arm([[cx + ax, Y(44)], [cx + ax + 5, Y(54)], hand]);
    s.part((p) => p.ell(hand[0], hand[1], 2.8), skin);
  }

  const torso = s.part((p) => {
    p.poly([cx - W + 1.5, Y(41.5)], [cx + W - 1.5, Y(41.5)], [cx + W, Y(45)], [cx + W * 0.9, Y(62)], [cx - W * 0.9, Y(62)], [cx - W, Y(45)]);
    p.ell(cx - W + 3, Y(44), 3).ell(cx + W - 3, Y(44), 3);
  }, top, { dark: 3 });
  const longHair = hair === 'longo' || hair === 'trancas' || hair === 'cacho';
  const nameY = Math.floor(Y(longHair ? 51 : 47));
  if (look.print === 1) s.paint(torso, ramp(accent(top))[1], (_, y) => y > nameY + 6 && (y - nameY) % 4 < 2);
  if (look.print === 2 && !longHair) for (const [x, y] of [[-7, 57], [0, 59], [7, 57]]) flower(s, torso, cx + x, Math.floor(Y(y)), accent(top));
  s.part((p) => p.rect(cx - 2.7, Y(37), 5.4, 5.4), skin, { light: false });
  s.dot(cx - 4, Y(41.5), ramp(top)[0], 8, 1);
  write(s, name, cx, nameY, inkOn(top), 1, 2 * W);

  // cabeça
  const hy = 30, H = ramp(hairColor);
  const shine = (list: [number, number, number][]) => list.forEach(([x, y, w]) => s.dot(cx + x, Y(hy + y), H[2], w, 1));
  for (const k of SIDES) s.part((p) => p.ell(cx + k * 7, Y(hy + 1.5), 1.7, 2.3), skin);
  s.part((p) => p.ell(cx, Y(hy), 7, 7.6), skin);
  if (hair === 'curto') {
    s.part((p) => p.ell(cx, Y(hy - 1.5), 7.6, 7.4).rect(cx - 6, Y(hy), 12, 5), hairColor);
    shine([[-4, -6, 4], [-5, -5, 2]]);
  } else if (hair === 'raspado') {
    s.part((p) => p.ell(cx, Y(hy - 1.8), 7.1, 6.4), hairColor, { outline: false });
    s.dot(cx - 5, Y(hy + 4), H[1], 11, 1);
  } else if (hair === 'careca') {
    s.part((p) => p.ell(cx - 6, Y(hy + 1), 2, 3.4).ell(cx + 6, Y(hy + 1), 2, 3.4).rect(cx - 6, Y(hy + 1.5), 12, 3), hairColor);
    s.dot(cx - 3, Y(hy - 5), '#fff2dc', 3, 1);
    s.dot(cx - 4, Y(hy - 4), '#fff2dc');
  } else if (hair === 'longo') {
    s.part((p) => p.ell(cx, Y(hy - 1), 8.6, 8.4).poly([cx - 8.6, Y(hy)], [cx + 8.6, Y(hy)], [cx + 8 + sw * 0.5, Y(hy + 12)], [cx + sw * 0.5, Y(hy + 14)], [cx - 8 + sw * 0.5, Y(hy + 12)]), hairColor, { dark: 3 });
    for (const i of [0, 1]) {
      s.dot(cx - 5 + i * 3, Y(hy - 3 + i * 2), H[2], 1, 9);
      s.dot(cx + i * 3, Y(hy + 3), H[0], 1, 9);
    }
  } else if (hair === 'cacho') {
    s.part((p) => {
      for (let i = 0; i < 9; i++) p.ell(cx + Math.cos(i * 0.698) * 7.5, Y(hy + Math.sin(i * 0.698) * 7 - 1), 4.4);
      for (const [x, y] of [[-7, 8], [7, 8], [-3, 10], [3, 10]]) p.ell(cx + x, Y(hy + y), 4.4);
      p.ell(cx, Y(hy), 7.5);
    }, hairColor);
    for (const [x, y] of [[-7, -6], [-2, -9], [3, -6], [-5, 0], [1, -1], [6, -2], [-7, 6], [-1, 6], [4, 5]]) s.dot(cx + x, Y(hy + y), H[2], 2, 1);
    for (const [x, y] of [[-4, -3], [4, 2], [-2, 3], [7, 3], [-5, 9], [2, 9]]) s.dot(cx + x, Y(hy + y), H[0], 2, 1);
  } else if (hair === 'black') {
    s.part((p) => p.ell(cx, Y(hy - 3), 12.4, 11.6).ell(cx - 8, Y(hy + 2), 5).ell(cx + 8, Y(hy + 2), 5), hairColor, { dark: 3 });
    spiral(26, (x, y, i) => s.dot(cx + x * 1.05, Y(hy - 3) + y, y < 1 ? H[2] : H[0], i % 3 ? 2 : 1, 1), 1.9);
  } else if (hair === 'coque') {
    s.part((p) => p.ell(cx, Y(hy - 10), 4.2, 3.8), hairColor);
    s.part((p) => p.ell(cx, Y(hy - 1.2), 7.6, 7.6).rect(cx - 5, Y(hy + 1), 10, 4), hairColor);
    s.dot(cx - 3, Y(hy - 7), '#e2574a', 6, 1);
    shine([[-3, -12, 2], [-4, -5, 3]]);
  } else if (hair === 'rabo') {
    s.part((p) => p.ell(cx, Y(hy - 1.2), 7.7, 7.6).rect(cx - 5, Y(hy + 1), 10, 4), hairColor);
    s.part((p) => p.limb([[cx, Y(hy - 3)], [cx + 2 + sw, Y(hy + 6)], [cx + sw * 1.6, Y(hy + 16)]], 5.4, 2.4), hairColor);
    s.dot(cx - 2, Y(hy - 3), '#f2c14a', 5, 2);
    shine([[-4, -6, 3]]);
  } else if (hair === 'trancas') {
    s.part((p) => p.ell(cx, Y(hy - 1.2), 7.8, 7.6).rect(cx - 6, Y(hy + 1), 12, 4), hairColor);
    for (const [x, c] of BRAIDS) {
      s.part((p) => p.limb([[cx + x, Y(hy + 3)], [cx + x * 1.12 + sw * 0.5, Y(hy + 13)]], 2.6, 2), hairColor);
      s.dot(cx + x * 1.1 - 1 + sw * 0.5, Y(hy + 12), c, 2, 2);
    }
  } else if (hair === 'bone') {
    s.part((p) => p.rect(cx - 6, Y(hy), 12, 5), hairColor);
    s.part((p) => p.ell(cx, Y(hy - 2), 8, 7).rect(cx - 8, Y(hy - 3), 16, 4), CAP);
    s.part((p) => p.ell(cx, Y(hy + 2.4), 6.8, 2), CAP, { dark: 1 });
    s.dot(cx, Y(hy - 9), '#fff2dc');
  } else {
    s.part((p) => p.rect(cx - 6, Y(hy), 12, 5), hairColor);
    s.part((p) => p.ell(cx, Y(hy - 1.5), 14, 3.6), STRAW);
    s.part((p) => p.ell(cx, Y(hy - 7), 7.4, 4.6).rect(cx - 7.4, Y(hy - 7), 14.8, 5), STRAW);
    s.dot(cx - 7, Y(hy - 4), '#a83a2c', 15, 2);
    for (let i = 0; i < 4; i++) s.dot(cx - 6 + i * 4, Y(hy - 9 + (i % 2) * 2), '#b98638', 2, 1);
    for (let i = 0; i < 5; i++) s.dot(cx - 11 + i * 5, Y(hy - 1), '#b98638', 2, 1);
  }

  // o que está na mão
  const [hx, hyy] = [Math.floor(hand[0]), Math.floor(hand[1])];
  if (pose === 'placa' && sign) {
    s.part((p) => p.rect(hx - 1, hyy - 9, 2.4, 14), '#a8743f');
    s.part((p) => p.ell(hand[0], hand[1] - 1, 2.9), skin);
    const w = sign.length > 1 ? 22 : 18, x = hx - w / 2 + 1;
    s.part((p) => p.rect(x, hyy - 26, w, 18), '#fbefd2', { dark: 1 });
    write(s, sign, x + w / 2, hyy - 22, '#c4301f', 2);
  } else if (pose === 'copo') {
    const x = hx - 2, y = hyy - 9;
    s.dot(x - 1, y - 1, '#40301c', 7, 10);
    s.dot(x, y, '#fff6e0', 5, 3);
    s.dot(x, y + 3, '#f0a92c', 5, 5);
    s.dot(x, y + 3, '#ffd467', 1, 5);
    s.part((p) => p.ell(hand[0], hand[1], 2.8), skin);
  } else if (pose === 'espeto') {
    s.dot(hx, hyy - 16, '#c9ced6', 1, 20);
    ['#8a3324', '#d9a35a', '#8a3324'].forEach((c, i) => s.part((p) => p.ell(hx + 0.5, hyy - 14 + i * 4, 2.8, 2), c));
  } else if (pose === 'filma') {
    s.part((p) => p.rect(hx - 4, hyy - 8, 9, 6), '#2b2b38');
    s.dot(hx - 3, hyy - 7, '#7fd4e6', 7, 4);
    s.dot(hx - 1, hyy - 5, '#e85a3c', 2, 2);
  }
  return s;
}

const CAP = '#d8452f', STRAW = '#e0b565';
const BRAIDS: [number, string][] = [[-6, '#f2c14a'], [-2, '#e2574a'], [2, '#56b3a0'], [6, '#f2c14a']];

function flower(s: Spr, on: Uint8Array, x: number, y: number, color: string) {
  if (!on[y * s.w + x]) return;
  for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (on[(y + j) * s.w + x + i]) s.dot(x + i, y + j, color);
  s.dot(x, y, '#ffd467');
}

/** De frente, no palco: cantando, esperando a vez, comemorando ou conformado. */
export function drawFront(look: Look, { pose, t }: { pose: FrontPose; t: number }): Spr {
  const s = new Spr(FRONT.w, FRONT.h);
  const { skin, hair, hairColor, top, low, kind, wide, tall } = parts(look);
  const cx = 38, S = ramp(skin), H = ramp(hairColor);
  const bob = (pose === 'canta' ? [0, -1, -1, 0] : pose === 'vence' ? [0, -2, -3, -1] : pose === 'espera' ? [0, 0, -1, -1] : [0, 0, 0, 0])[t % 4];
  const sw = pose === 'perde' ? 0 : [0, 1, 2, 1][t % 4];
  const Y = (y: number) => y - tall + bob;
  const W = 10.5 + wide;

  // pernas
  const legs: [number, Pt[]][] = [[1, [[cx + 5, Y(62)], [cx + 8, 76], [cx + 11, 89]]], [-1, [[cx - 5, Y(62)], [cx - 7, 76], [cx - 10, 89]]]];
  for (const [k, path] of legs) {
    if (kind === CALCA) s.part((p) => p.limb(path, 9 + wide * 0.4, 10), low);
    else s.part((p) => p.limb(path, 7, 5.8), skin);
    const fx = cx + k * 13;
    if (kind === CHINELO || kind === SAIA) {
      s.part((p) => p.ell(fx - k * 2, 91.5, 5, 2.6), skin);
      s.dot(fx - k * 2 - 4, 94, '#2f7fb0', 9, 1);
      s.dot(fx - k * 2 - 1, 90, '#2f7fb0', 3, 1);
    } else {
      s.part((p) => p.ell(fx, 91.5, 6, 3), '#f2e9d8');
      s.dot(fx - 5, 94, '#c0392b', 11, 1);
    }
  }
  if (kind === SAIA) {
    s.part((p) => p.poly([cx - W + 1, Y(59)], [cx + W - 1, Y(59)], [cx + W + 6 + sw * 0.5, 77], [cx - W - 6 + sw * 0.5, 77]), low, { dark: 3 });
    for (const i of [-1, 0, 1]) s.dot(cx + i * 6, 68, ramp(low)[0], 1, 8);
  } else if (kind !== CALCA) {
    for (const k of SIDES) s.part((p) => p.poly([cx, Y(59)], [cx + k * (W - 1), Y(59)], [cx + k * (W + 3), 77], [cx + k * 3, 77]), low);
  }

  backHair(s, hair, hairColor, cx, Y, sw);

  // braço livre
  const sx = W - 1;
  const sleeve = (a: Pt, b: Pt) => s.part((p) => p.limb([a, b], 7.6, 7), top);
  const openArm = (k: number) => {
    const h: Pt = [cx + k * (30 + wide + sw * 0.5), Y(27 - sw)];
    s.part((p) => p.limb([[cx + k * sx, Y(45)], [cx + k * (sx + 13), Y(42)], [h[0], h[1] + 2]], 6.4, 4.8), skin);
    sleeve([cx + k * sx, Y(45)], [cx + k * (sx + 5), Y(44.5)]);
    s.part((p) => {
      p.ell(h[0], h[1], 3.1);
      for (const [dx, dy] of [[4, -4], [1, -6], [-2.4, -5.5], [-5, -2]]) p.limb([h, [h[0] + k * dx, h[1] + dy]], 2);
    }, skin, { dark: 1 });
  };
  const lowArm = (k: number) => {
    const h: Pt = [cx + k * (sx + 5), Y(64)];
    s.part((p) => p.limb([[cx + k * sx, Y(45)], [cx + k * (sx + 5.5), Y(54)], h], 6.2, 4.8), skin);
    sleeve([cx + k * sx, Y(45)], [cx + k * (sx + 4), Y(50)]);
    s.part((p) => p.ell(h[0], h[1] + 1, 3), skin);
  };
  if (pose === 'vence') SIDES.forEach(openArm);
  else if (pose === 'canta') openArm(-1);
  else SIDES.forEach(lowArm);

  // tronco
  const torso = s.part((p) => {
    p.poly([cx - W + 0.5, Y(42)], [cx + W - 0.5, Y(42)], [cx + W + 0.5, Y(47)], [cx + W - 1.5, Y(62)], [cx - W + 1.5, Y(62)], [cx - W - 0.5, Y(47)]);
    p.ell(cx - W + 2, Y(45), 4).ell(cx + W - 2, Y(45), 4);
  }, top, { dark: 3 });
  if (look.print === 1) s.paint(torso, ramp(accent(top))[1], (_, y) => y > Y(46) && (y - Math.floor(Y(46))) % 5 < 2);
  if (look.print === 2) for (const [x, y] of [[-8, 48], [5, 47], [-3, 54], [7, 55], [-9, 57], [1, 60]]) flower(s, torso, cx + x, Math.floor(Y(y)), accent(top));
  s.part((p) => p.rect(cx - 3.5, Y(35), 7, 8), [S[0], S[0], S[0], S[3]], { light: false });
  s.part((p) => p.poly([cx - 4.5, Y(41)], [cx + 4.5, Y(41)], [cx, Y(47)]), skin, { outline: false, light: false });

  // rosto
  if (hair !== 'black' && hair !== 'cacho' && hair !== 'longo') for (const k of SIDES) s.part((p) => p.ell(cx + k * 9.6, Y(26), 1.9, 2.6), skin);
  s.part((p) => p.ell(cx, Y(25), 9.4, 10.2).ell(cx, Y(31), 7, 6), skin);
  if (look.face === 1) {
    s.part((p) => p.poly([cx - 9, Y(26)], [cx - 6, Y(29)], [cx + 6, Y(29)], [cx + 9, Y(26)], [cx + 7.5, Y(35)], [cx, Y(39.5)], [cx - 7.5, Y(35)]), hairColor, { outline: false });
  }
  frontHair(s, hair, hairColor, cx, Y);
  for (const x of [cx - 7, cx + 3]) {
    s.dot(x, Y(19), hair === 'careca' || hair === 'raspado' ? H[1] : INK, 5, 1);
    if (pose === 'canta') {
      s.dot(x, Y(23), INK, 5, 1);
      s.dot(x < cx ? x - 1 : x + 5, Y(22), INK);
      s.dot(x + 1, Y(24), INK, 3, 1);
    } else if (pose === 'vence') {
      s.dot(x + 1, Y(22), INK, 3, 1);
      s.dot(x, Y(23), INK);
      s.dot(x + 4, Y(23), INK);
    } else {
      s.dot(x + 1, Y(22), INK, 3, 4);
      s.dot(x + 1, Y(22), '#ffffff');
    }
  }
  s.dot(cx - 1, Y(26), S[0], 3, 1);
  s.dot(cx, Y(25), S[2]);
  s.dot(cx - 8, Y(27), blush(skin), 3, 2);
  s.dot(cx + 6, Y(27), blush(skin), 3, 2);
  const mouth = Math.floor(Y(31));
  if (pose === 'canta') {
    s.part((p) => p.ell(cx - 0.5, Y(32), t % 4 === 3 ? 3 : 4, [3.6, 3.2, 3.6, 2.4][t % 4]), '#5e1622', { light: false, dark: 0 });
    s.dot(cx - 3, Y(29) + (t % 4 === 3 ? 1 : 0), '#fff6e0', 5, 1);
    s.dot(cx - 2, Y(34), '#e0596a', 4, 1);
  } else if (pose === 'vence') {
    s.part((p) => p.poly([cx - 5, mouth - 0.5], [cx + 5, mouth - 0.5], [cx + 3, mouth + 4], [cx - 3, mouth + 4]), '#5e1622', { light: false, dark: 0 });
    s.dot(cx - 4, mouth, '#fff6e0', 8, 1);
  } else {
    const lip = look.face === 5 ? '#c4314a' : '#7a2a2c';
    s.dot(cx - 3, mouth + 1, lip, 6, 1);
    const corner = pose === 'perde' ? mouth + 2 : mouth;
    s.dot(cx - 4, corner, lip);
    s.dot(cx + 3, corner, lip);
  }
  if (look.face === 2) s.part((p) => p.limb([[cx - 5, Y(30)], [cx, Y(28.2)], [cx + 5, Y(30)]], 2.4), hairColor, { outline: false });
  if (look.face === 3 || look.face === 4) {
    const dark = look.face === 4;
    for (const x of [cx - 8, cx + 2]) {
      s.dot(x, Y(20), INK, 7, 1);
      s.dot(x, Y(26), INK, 7, 1);
      s.dot(x - 1, Y(21), INK, 1, 5);
      s.dot(x + 7, Y(21), INK, 1, 5);
      if (dark) {
        s.dot(x, Y(21), '#2b2b38', 7, 5);
        s.dot(x + 1, Y(21), '#7fa8c8', 2, 1);
      } else s.dot(x, Y(21), '#eaf6fb', 2, 1);
    }
    s.dot(cx, Y(22), INK, 1, 1);
  }
  if (look.face === 5) {
    for (const x of [cx - 11, cx + 10]) {
      s.dot(x, Y(30), '#ffd467', 2, 3);
      s.dot(x, Y(30), '#fff6e0');
    }
  }

  if (pose === 'canta') {
    s.part((p) => p.limb([[cx + sx, Y(45)], [cx + sx + 10, Y(50)], [cx + 12, Y(39)]], 6.4, 5), skin);
    sleeve([cx + sx, Y(45)], [cx + sx + 4, Y(47.5)]);
    s.part((p) => p.limb([[cx + 12, Y(40)], [cx + 6, Y(34.5)]], 3.4), '#3a3a48');
    s.part((p) => p.ell(cx + 4.6, Y(33), 3.3), '#c3c9d6');
    s.dot(cx + 3, Y(31), '#ffffff', 2, 1);
    s.dot(cx + 4, Y(34), '#7a8496', 3, 1);
    s.part((p) => p.ell(cx + 12, Y(39.5), 3.3), skin);
    s.dot(cx + 10, Y(39), S[3], 3, 1);
    s.dot(cx + 10, Y(41), S[0], 3, 1);
  }
  return s;
}

const blush = (skin: string) => (skin === '#5c3324' ? '#7d4130' : skin === '#80482c' ? '#a35836' : skin === '#b06a40' ? '#cf6c4c' : '#e58a6a');

/** O que aparece atrás do rosto e dos ombros. */
function backHair(s: Spr, hair: Hair, color: string, cx: number, Y: (y: number) => number, sw: number) {
  const H = ramp(color);
  if (hair === 'black') {
    s.part((p) => p.ell(cx - 1, Y(20), 18.5, 17).ell(cx - 15, Y(28), 8).ell(cx + 13, Y(28), 8), color, { dark: 3 });
    spiral(44, (x, y) => s.dot(cx - 1 + x * 1.02, Y(20) + y * 0.94, y < -2 ? H[2] : H[0], 2, 1), 2.35, 4);
  } else if (hair === 'cacho') {
    s.part((p) => {
      for (let i = 0; i < 11; i++) p.ell(cx + Math.cos(i * 0.571) * 11.5, Y(22 + Math.sin(i * 0.571) * 11), 5.4);
      for (const [x, y] of [[-12, 36], [12, 36], [-10, 43], [10, 43]]) p.ell(cx + x, Y(y), 5);
    }, color, { dark: 3 });
    for (const [x, y] of [[-15, 18], [-12, 30], [13, 17], [13, 31], [-13, 40], [11, 41]]) s.dot(cx + x, Y(y), H[2], 3, 1);
  } else if (hair === 'longo') {
    s.part((p) => p.ell(cx, Y(22), 12.6, 12).poly([cx - 12.6, Y(22)], [cx + 12.6, Y(22)], [cx + 13 + sw * 0.6, Y(50)], [cx - 13 + sw * 0.6, Y(50)]), color, { dark: 3 });
    for (const x of [-11, 10]) s.dot(cx + x, Y(30), H[2], 1, 14);
  } else if (hair === 'rabo') {
    s.part((p) => p.limb([[cx + 6, Y(15)], [cx + 15 + sw * 0.5, Y(24)], [cx + 14 + sw, Y(40)]], 7.5, 3), color);
    s.dot(cx + 9, Y(16), '#f2c14a', 3, 3);
  } else if (hair === 'coque') {
    s.part((p) => p.ell(cx, Y(9.5), 6, 5), color);
    s.dot(cx - 3, Y(6), H[2], 3, 1);
  }
}

/** Franja, boné ou chapéu, por cima do rosto. */
function frontHair(s: Spr, hair: Hair, color: string, cx: number, Y: (y: number) => number) {
  const H = ramp(color);
  const cap = (draw: (p: Pen) => unknown) => s.part(draw, color, { outline: false });
  const crown = (p: Pen, puff = 0) =>
    p.poly([cx - 10, Y(25)], [cx - 10.4 - puff, Y(18)], [cx - 6, Y(13 - puff)], [cx, Y(11.6 - puff)], [cx + 6, Y(13 - puff)], [cx + 10.4 + puff, Y(18)],
      [cx + 10, Y(25)], [cx + 7.5, Y(19)], [cx + 1, Y(17.4)], [cx - 7, Y(19)]);
  const shine = () => s.dot(cx - 5, Y(14), H[2], 5, 1);
  if (hair === 'careca') {
    for (const k of SIDES) s.part((p) => p.ell(cx + k * 9.4, Y(23), 2, 4), color);
    s.dot(cx - 4, Y(16), '#fff2dc', 4, 1);
    s.dot(cx - 5, Y(17), '#fff2dc');
  } else if (hair === 'raspado') {
    s.part((p) => p.poly([cx - 9, Y(22)], [cx - 8.6, Y(17)], [cx, Y(14.6)], [cx + 8.6, Y(17)], [cx + 9, Y(22)], [cx + 7, Y(18.4)], [cx, Y(17.2)], [cx - 7, Y(18.4)]), color, { outline: false, dark: 0, light: false });
  } else if (hair === 'curto') {
    s.part((p) => crown(p, 1.5), color);
    s.dot(cx - 3, Y(18), H[1], 3, 2);
    s.dot(cx + 3, Y(18), H[1], 2, 1);
    shine();
  } else if (hair === 'longo') {
    s.part((p) => {
      crown(p, 0.8);
      p.poly([cx + 1, Y(13)], [cx - 10.5, Y(16)], [cx - 11, Y(33)], [cx - 8, Y(30)], [cx - 7, Y(21)]);
      p.poly([cx + 1, Y(13)], [cx + 10.5, Y(16)], [cx + 11, Y(33)], [cx + 8, Y(30)], [cx + 7, Y(20)]);
    }, color, { outline: false });
    shine();
  } else if (hair === 'cacho') {
    s.part((p) => [-9, -4.5, 0, 4.5, 9].forEach((x, i) => p.ell(cx + x, Y(15 + Math.abs(i - 2) * 1.6), 4.2)), color, { outline: false });
    for (const x of [-7, -1, 5]) s.dot(cx + x, Y(13), H[2], 2, 1);
  } else if (hair === 'black') {
    cap((p) => p.poly([cx - 10, Y(24)], [cx - 9, Y(14)], [cx, Y(12)], [cx + 9, Y(14)], [cx + 10, Y(24)], [cx + 7, Y(18)], [cx, Y(17.5)], [cx - 7, Y(18.5)]));
  } else if (hair === 'coque' || hair === 'rabo') {
    s.part((p) => crown(p), color);
    if (hair === 'coque') s.dot(cx - 4, Y(13), '#e2574a', 9, 1);
    else shine();
  } else if (hair === 'trancas') {
    s.part((p) => crown(p), color);
    for (const x of [-4, 0, 4]) s.dot(cx + x, Y(13), H[0], 1, 5);
    for (const k of SIDES) {
      for (const [i, c] of [[0, '#f2c14a'], [1, '#e2574a']] as const) {
        const x = cx + k * (9.5 + i * 3);
        s.part((p) => p.limb([[cx + k * 9, Y(20)], [x + k, Y(30)], [x, Y(42 - i * 3)]], 3.2, 2.4), color);
        s.dot(x - 1, Y(41 - i * 3), c, 3, 2);
      }
    }
  } else if (hair === 'bone') {
    for (const k of SIDES) s.part((p) => p.rect(cx + k * 9 - 1.2, Y(19), 2.4, 6), color, { outline: false });
    s.part((p) => p.ell(cx, Y(17), 10.4, 7).rect(cx - 10.4, Y(16), 20.8, 3), CAP);
    s.part((p) => p.ell(cx, Y(19.4), 12, 2), ramp('#a83325'));
    s.dot(cx - 3, Y(13), '#fff6e0', 6, 3);
  } else {
    for (const k of SIDES) s.part((p) => p.rect(cx + k * 9 - 1.2, Y(18), 2.4, 7), color, { outline: false });
    s.part((p) => p.ell(cx, Y(16.5), 17, 3.6), STRAW);
    s.part((p) => p.ell(cx, Y(10.5), 9, 5.4).rect(cx - 9, Y(10.5), 18, 5), STRAW);
    s.dot(cx - 9, Y(13), '#a83a2c', 18, 2);
    for (let i = 0; i < 5; i++) s.dot(cx - 7 + i * 4, Y(7 + (i % 2) * 2), '#b98638', 2, 1);
    for (let i = 0; i < 6; i++) s.dot(cx - 13 + i * 5, Y(17), '#b98638', 2, 1);
  }
}
