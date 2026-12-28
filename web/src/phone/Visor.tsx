// O visor do controle remoto: seu boneco no quintal e uma linha de texto.
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { shirtText } from '../../../shared/game.ts';
import type { Look } from '../../../shared/game.ts';
import foneUrl from '../arte/fone.webp';
import { back, front } from '../pixel/cache.ts';
import type { BackPose, FrontPose } from '../pixel/gente.ts';

const W = 110, H = 56;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const yard = Object.assign(new Image(), { src: foneUrl });

/** De costas (na plateia), de frente (no palco) ou os dois lados, para montar o boneco. */
export interface Actor { back?: BackPose; front?: FrontPose; sign?: string }

export function Visor({ look, name, actor, text, right, children }: { look: Look; name: string; actor: Actor; text: string; right?: ReactNode; children?: ReactNode }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const latest = useRef({ look, name, actor });
  latest.current = { look, name, actor };
  const paint = useRef(() => {});
  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!;
    let t = 0;
    const draw = () => {
      const { look, name, actor } = latest.current;
      ctx.fillStyle = '#13204a';
      ctx.fillRect(0, 0, W, H);
      if (yard.complete && yard.naturalWidth) ctx.drawImage(yard, 0, (t % 4) * H, W, H, 0, 0, W, H);
      const both = actor.back && actor.front;
      if (actor.back) ctx.drawImage(back(look, { pose: actor.back, sign: actor.sign, name: shirtText(name, look), t })!, both ? 0 : 26, actor.sign ? 2 : -4);
      if (actor.front) ctx.drawImage(front(look, actor.front, t)!, both ? 38 : 17, 0);
    };
    paint.current = draw;
    if (!yard.complete) yard.addEventListener('load', draw, { once: true });
    if (still()) return;
    const timer = setInterval(() => { t++; draw(); }, 170);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => paint.current());
  return (
    <div className="visor">
      <canvas ref={ref} width={W} height={H} className="pix" aria-hidden="true" />
      <p className="visor-text" role="status"><span className="grow">{text}</span>{right !== undefined && <span>{right}</span>}</p>
      {children}
    </div>
  );
}
