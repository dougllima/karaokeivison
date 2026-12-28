// Bonecos prontos, guardados pela receita: cada um leva alguns milissegundos para desenhar.
import type { Look } from '../../../shared/game.ts';
import { drawBack, drawFront } from './gente.ts';
import type { BackOpts, FrontPose } from './gente.ts';
import { drawIcon } from './icones.ts';
import type { Spr } from './motor.ts';

const LIMIT = 900;
const done = new Map<string, HTMLCanvasElement>();

/** Quantos bonecos novos ainda cabem neste quadro. Sem limite fora do laço da TV. */
let budget = Infinity;
export function withBudget(n: number, draw: () => void) {
  budget = n;
  try {
    draw();
  } finally {
    budget = Infinity;
  }
}

function keep(key: string, make: () => Spr): HTMLCanvasElement | null {
  let c = done.get(key);
  if (c) done.delete(key);
  else if (budget <= 0) return null;
  else {
    budget--;
    c = make().canvas();
  }
  done.set(key, c);
  if (done.size > LIMIT) done.delete(done.keys().next().value!);
  return c;
}
const code = (l: Look) => [l.skin, l.hair, l.hairColor, l.face, l.top, l.print, l.bottom, l.bottomColor, l.build].join('.');

export const back = (look: Look, o: BackOpts) => keep(`b/${code(look)}/${o.pose}/${o.t % 4}/${o.name}/${o.sign ?? ''}`, () => drawBack(look, o));
export const front = (look: Look, pose: FrontPose, t = 0) => keep(`f/${code(look)}/${pose}/${t % 4}`, () => drawFront(look, { pose, t }));
export const icon = (id: string) => keep(`i/${id}`, () => drawIcon(id));
