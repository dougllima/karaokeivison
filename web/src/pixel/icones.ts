// Ícones 16 × 16 no lugar dos emojis. A chave é o emoji que o protocolo usa.
import { Spr, ramp } from './motor.ts';
import type { Pt } from './motor.ts';

type Draw = (s: Spr) => void;
const drop = (s: Spr, x: number, y: number) => s.part((p) => p.ell(x, y, 1.4, 1.8), '#5cc0f0', { dark: 1 });
const face = (s: Spr, color = '#ffcf4a') => s.part((p) => p.ell(8, 8, 6.4), color);
const star = (cx: number, cy: number, r: number): Pt[] =>
  Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5 - Math.PI / 2, k = i % 2 ? r * 0.45 : r;
    return [cx + Math.cos(a) * k, cy + Math.sin(a) * k];
  });

export const ICONS: Record<string, Draw> = {
  '👏': (s) => {
    for (const [k, c] of [[-1, '#d9925f'], [1, '#f0b48c']] as const) {
      s.part((p) => {
        p.ell(8 + k * 2.4, 10.5, 2.8, 3.2);
        for (const i of [0, 1, 2]) p.limb([[8 + k * (1.4 + i * 1.3), 9.5], [8 + k * (0.6 + i * 1.5), 4.4 + i * 0.9]], 1.9);
      }, c, { dark: 1 });
    }
    for (const [x, y] of [[2, 3], [13, 3], [8, 1]]) s.dot(x, y, '#ffd467', 1, 2);
  },
  '🔥': (s) => {
    s.part((p) => p.poly([8, 1], [11, 5], [12.4, 4.4], [13.4, 10], [11, 14.4], [5, 14.4], [2.6, 10], [4, 6], [5.4, 7.4]), '#f2582a');
    s.part((p) => p.poly([8.4, 6.6], [10.6, 10.6], [9.6, 14], [6.4, 14], [5.4, 11]), '#ffc93c', { outline: false, dark: 1 });
  },
  '😂': (s) => {
    face(s);
    for (const x of [4, 9]) { s.dot(x, 6, '#3a1c14', 3, 1); s.dot(x + 1, 5, '#3a1c14'); }
    s.dot(4, 9, '#6b1a22', 8, 2); s.dot(5, 11, '#6b1a22', 6, 1); s.dot(5, 9, '#fff', 6, 1);
    drop(s, 2, 9.5); drop(s, 14, 9.5);
  },
  '❤️': (s) => {
    s.part((p) => p.ell(5, 6, 3.4).ell(11, 6, 3.4).poly([1.9, 7.4], [14.1, 7.4], [8, 14.4]), '#e2314a');
    s.dot(4, 4, '#ffd6dc', 2, 1);
  },
  '🤘': (s) => {
    s.part((p) => p.limb([[4.4, 9], [4, 2.4]], 2.4).limb([[11.6, 9], [12, 2.4]], 2.4).rect(3.4, 7, 9.2, 6).ell(8, 13, 4, 2), '#f0b48c');
    s.dot(6, 7, ramp('#f0b48c')[0], 1, 3); s.dot(9, 7, ramp('#f0b48c')[0], 1, 3);
    s.part((p) => p.limb([[4, 11.5], [9, 10.6]], 2.2), '#f0b48c', { dark: 1 });
  },
  '😭': (s) => {
    face(s);
    for (const x of [4, 9]) { s.dot(x, 6, '#3a1c14', 3, 1); s.dot(x, 7, '#5cc0f0', 2, 6); s.dot(x, 7, '#c4ecff', 1, 6); }
    s.dot(6, 11, '#6b1a22', 4, 2);
  },
  '🍺': (s) => {
    s.part((p) => p.ell(11.6, 9.4, 3.2, 3.4), '#d8e6ee', { dark: 1 });
    s.part((p) => p.rect(2.6, 5, 8.6, 9.6), '#f0a92c');
    s.dot(5, 7, '#ffd467', 1, 6); s.dot(8, 7, '#c67f18', 1, 6);
    s.part((p) => p.ell(4, 4.4, 2.2).ell(7, 3.4, 2.4).ell(10, 4.4, 2.2), '#fff6e0', { dark: 1 });
  },
  '🐐': (s) => {
    s.part((p) => p.limb([[5.4, 4.4], [2.6, 3.4], [1.8, 1.2]], 2, 1).limb([[10.6, 4.4], [13.4, 3.4], [14.2, 1.2]], 2, 1), '#8e8580', { dark: 1 });
    s.part((p) => p.ell(2.6, 7, 2.2, 1.3).ell(13.4, 7, 2.2, 1.3), '#d8c8a4', { dark: 1 });
    s.part((p) => p.ell(8, 6.4, 4, 3.6).ell(8, 10, 2.8, 3), '#f3ead6');
    s.dot(5, 6, '#2a1c1c', 1, 2); s.dot(10, 6, '#2a1c1c', 1, 2); s.dot(7, 10, '#c98a7a', 2, 1);
    s.part((p) => p.poly([6.6, 12.6], [9.4, 12.6], [8, 15.4]), '#c9bda6', { dark: 0 });
  },
  '🎯': (s) => ['#d8452f', '#fff6e0', '#d8452f'].forEach((c, i) => s.part((p) => p.ell(8, 8, 6.6 - i * 2.3), c, { outline: i === 0, dark: 1 })),
  '🕺': (s) => {
    s.part((p) => p.limb([[8, 9], [5.4, 11.6], [6, 14.6]], 2.4).limb([[8.4, 9], [11, 11.4], [13.4, 13.4]], 2.4), '#fff6e0', { dark: 1 });
    s.part((p) => p.limb([[7.6, 6], [4, 7.6], [2.6, 10]], 2).limb([[8.6, 6], [12, 4.6], [13.4, 1.6]], 2).poly([5.6, 5], [10.4, 5], [9.6, 10], [6.4, 10]), '#7d3f7a', { dark: 1 });
    s.part((p) => p.ell(8, 2.8, 2.1), '#d9925f', { dark: 1 });
  },
  '📜': (s) => {
    s.part((p) => p.rect(3.6, 2, 9, 12), '#f3e4bc');
    for (const y of [5, 7, 9]) s.dot(5, y, '#8a5a3a', y === 9 ? 4 : 6, 1);
    s.part((p) => p.ell(3.8, 13.2, 2, 1.6), '#d8bf88', { dark: 1 }); s.part((p) => p.ell(12.4, 2.8, 2, 1.6), '#d8bf88', { dark: 1 });
  },
  '🤡': (s) => {
    s.part((p) => p.ell(2.8, 7, 2.6, 3.2).ell(13.2, 7, 2.6, 3.2), '#e2703a');
    s.part((p) => p.ell(8, 8.4, 5, 6), '#fff6e0');
    for (const x of [5, 10]) { s.dot(x, 5, '#3d7fa8', 1, 3); s.dot(x, 6, '#1f1016'); }
    s.part((p) => p.ell(8, 9, 1.8), '#d8452f', { dark: 1 }); s.dot(5, 12, '#d8452f', 6, 1); s.dot(4, 11, '#d8452f'); s.dot(11, 11, '#d8452f');
  },
  '🥩': (s) => {
    s.part((p) => p.poly([2, 9], [4, 4], [9, 2.4], [14, 6], [13.4, 11], [8, 13.6], [3.4, 12.4]), '#fff0d8');
    s.part((p) => p.poly([4, 9], [5.4, 5.4], [9, 4.6], [12, 7], [11.4, 10], [7.6, 11.6], [4.8, 11]), '#b8372a', { outline: false });
    s.part((p) => p.ell(8.4, 8, 1.5), '#fff6e0', { outline: false, dark: 1 });
  },
  '🧄': (s) => {
    s.part((p) => p.limb([[3.4, 12.4], [12.6, 4.2]], 6.4), '#d9a35a');
    for (const [x, y] of [[4, 9], [7, 7], [10, 4]]) { s.dot(x, y, '#fff0c0', 2, 2); s.dot(x + 1, y + 2, '#5fa04a', 1, 2); }
  },
  '🔪': (s) => {
    s.part((p) => p.poly([2, 2], [6, 2.4], [11, 9], [8.6, 11]), '#d3dae2'); s.part((p) => p.limb([[10.4, 10.6], [13.2, 13.6]], 3), '#8a5a3a', { dark: 1 });
  },
  '🧈': (s) => { s.part((p) => p.poly([2, 7], [6, 4.4], [14, 4.4], [14, 10], [10, 12.6], [2, 12.6]), '#ffd95e'); s.dot(2, 7, '#fff0a8', 8, 1); s.dot(10, 7, '#c99a2c', 1, 5); },
  '📣': (s) => {
    s.part((p) => p.limb([[5.4, 9.6], [6.4, 14]], 2.4), '#a83325', { dark: 1 });
    s.part((p) => p.poly([2, 6.4], [12, 2], [12, 13], [2, 9.8]), '#d8452f'); s.part((p) => p.ell(12, 7.5, 1.8, 5.6), '#fff6e0', { dark: 1 });
  },
  '🐔': (s) => {
    s.part((p) => p.ell(6, 2.8, 1.5).ell(8.4, 2.2, 1.6).ell(10.4, 3.4, 1.4), '#d8452f', { dark: 1 });
    s.part((p) => p.ell(8, 7, 3.6, 3.8).ell(7.4, 12, 5.4, 3.6), '#fff6e0'); s.part((p) => p.poly([11, 6.4], [14.6, 7.6], [11, 9]), '#f2a52c', { dark: 1 });
    s.dot(9, 6, '#1f1016', 1, 2); s.part((p) => p.ell(10.6, 10.6, 1.2, 1.6), '#d8452f', { dark: 0 });
  },
  palco: (s) => { s.part((p) => p.limb([[8.6, 8.6], [2.8, 14]], 3.4, 2.4), '#5a5a6a'); s.part((p) => p.ell(10.6, 5.6, 4.2), '#c3c9d6'); s.dot(8, 4, '#fff', 2, 1); s.dot(9, 7, '#7a8496', 4, 1); s.dot(8, 5, '#7a8496', 4, 1); },
  musicas: (s) => { s.part((p) => p.ell(6.6, 6.6, 5), '#c3c9d6'); s.part((p) => p.ell(6.6, 6.6, 3.2), '#26507a', { outline: false }); s.part((p) => p.limb([[10.6, 10.6], [14, 14]], 3), '#e2703a', { dark: 1 }); },
  fila: (s) => { for (const [i, c] of ['#ffb648', '#e2703a', '#5fa04a'].entries()) { s.part((p) => p.rect(1.4, 2 + i * 4.6, 2.6, 2.6), c, { dark: 1 }); s.part((p) => p.rect(5.8, 2 + i * 4.6, 8.6, 2.6), '#e6e3da', { dark: 1 }); } },
  galera: (s) => { s.part((p) => p.ell(3.6, 5, 2.4).ell(12.4, 5, 2.4), '#c98a1c'); s.part((p) => p.poly([3.6, 2], [12.4, 2], [11.4, 8], [8, 10.4], [4.6, 8]).rect(7, 9, 2, 4).rect(4.8, 12, 6.4, 2.4), '#f2b52c'); s.dot(6, 3, '#fff0b8', 1, 4); },
  comando: (s) => { s.part((p) => p.rect(4, 1.4, 8, 13.2), '#5a5a6a'); s.dot(6, 3, '#ff5a3c', 2, 1); for (const y of [6, 8, 10]) for (const x of [6, 9]) s.dot(x, y, '#ffb648', 1, 1); s.dot(6, 12, '#a9bd9c', 4, 1); },
  '⭐': (s) => { s.part((p) => p.poly(...star(8, 8.4, 7)), '#ffcf4a'); },
};

export function drawIcon(id: string): Spr {
  const s = new Spr(16, 16);
  (ICONS[id] ?? ICONS['⭐'])(s);
  return s;
}
