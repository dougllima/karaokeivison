// Desenhos soltos na página: rosto, ícone e o visor do celular.
import { useLayoutEffect, useRef } from 'react';
import type { Look, PublicPlayer } from '../../../shared/game.ts';
import { front, icon } from './cache.ts';

type Paint = (ctx: CanvasRenderingContext2D) => void;

function Pix({ w, h, paint, deps, className }: { w: number; h: number; paint: Paint; deps: unknown[]; className: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = ref.current!.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    paint(ctx);
  }, deps);
  return <canvas ref={ref} width={w} height={h} className={`pix ${className}`} aria-hidden="true" />;
}

const key = (l?: Look) => (l ? Object.values(l).join() : '');

/** Cabeça e ombros, do boneco de frente. */
export function Face({ player, look = player?.look, className = '' }: { player?: PublicPlayer; look?: Look; className?: string }) {
  return (
    <Pix w={40} h={40} className={`face ${className}`} deps={[key(look)]}
      paint={(ctx) => look && ctx.drawImage(front(look, 'espera')!, -18, -2)} />
  );
}

export function Icon({ id, className = '' }: { id: string; className?: string }) {
  return <Pix w={16} h={16} className={`icon ${className}`} deps={[id]} paint={(ctx) => ctx.drawImage(icon(id)!, 0, 0)} />;
}
