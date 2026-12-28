// O quintal na TV: fundo pronto (arte/quintal.py) com os convidados desenhados por cima.
import { useEffect, useRef } from 'react';
import { shirtText } from '../../../shared/game.ts';
import type { PublicPlayer } from '../../../shared/game.ts';
import notaUrl from '../arte/nota.webp';
import palcoUrl from '../arte/palco.webp';
import podioUrl from '../arte/podio.webp';
import type { Link } from '../link.ts';
import { back, front, icon, withBudget } from './cache.ts';
import type { BackPose, FrontPose } from './gente.ts';

const W = 480, H = 270, FRAME_MS = 170;
export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export type SceneName = 'palco' | 'nota' | 'podio';
const load = (src: string) => Object.assign(new Image(), { src });
const BACKDROP: Record<SceneName, HTMLImageElement> = { palco: load(palcoUrl), nota: load(notaUrl), podio: load(podioUrl) };

export interface Guest { player: PublicPlayer; sign?: string }
export interface Star { player: PublicPlayer; pose: FrontPose; x: number; y: number; dim?: boolean }
interface Props { scene: SceneName; crowd: Guest[]; stars: Star[]; lively?: boolean; link: Link }

const LIVELY: BackPose[] = ['festa', 'palma', 'copo', 'festa', 'palma', 'espeto', 'filma', 'festa', 'baixo'];
const CALM: BackPose[] = ['baixo', 'copo', 'baixo', 'espeto', 'palma', 'baixo', 'copo', 'filma'];
const ON_REACTION: Record<string, BackPose> = { '👏': 'palma', '🍺': 'copo', '😭': 'baixo' };
const JITTER = [0, 5, 1, 6, 2, 4, 0, 5, 2, 6, 1];
/** Altura dos pés. No palco a plateia aparece da cintura para cima, abaixo do vídeo. */
const FEET: Record<SceneName, [one: number, back: number, front: number]> = { palco: [286, 275, 290], nota: [264, 252, 267], podio: [288, 277, 291] };

const hash = (id: string) => [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Lugar de cada um: uma fila até 11 pessoas, duas acima disso. Quem está atrás vem primeiro. */
export function seats(n: number, scene: SceneName) {
  const [one, rear, frontRow] = FEET[scene];
  // Uma fila até onze pessoas; depois, os de trás aparecem nos vãos dos da frente.
  const front = n > 11 ? Math.ceil(n / 2) : n;
  const step = Math.min(n > 11 ? 62 : 43, 430 / Math.max(1, front - 1));
  const shift = n === front ? 0 : n % 2 ? 0 : step / 4;
  const left = W / 2 - 28 - ((front - 1) * step) / 2 - shift;
  return Array.from({ length: n }, (_, i) => {
    const rearRow = i < n - front;
    const at = rearRow ? i + 0.5 : i - (n - front);
    const y = (n === front ? one : rearRow ? rear : frontRow) - 82 + JITTER[i % 11] * (n === front ? 1 : 0.5);
    return { x: Math.round(left + at * step), y: Math.round(y) };
  });
}

function shadow(ctx: CanvasRenderingContext2D, cx: number, y: number, r: number) {
  ctx.fillStyle = 'rgb(8 6 20 / 0.45)';
  const ry = Math.round(r * 0.22);
  for (let j = -ry; j <= ry; j++) {
    const half = Math.round(r * Math.sqrt(1 - (j / (ry + 0.5)) ** 2));
    ctx.fillRect(cx - half, y + j, half * 2, 1);
  }
}

export function Quintal(props: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const latest = useRef(props);
  latest.current = props;
  const paint = useRef(() => {});

  useEffect(() => {
    const el = ref.current!;
    const native = Object.assign(document.createElement('canvas'), { width: W, height: H });
    const ctx = native.getContext('2d')!;
    const moving = !still();
    const reacting = new Map<string, { emoji: string; at: number }>();
    /** Último desenho de cada um, para quando o quadro novo ainda não está pronto. */
    const lastOf = new Map<string, HTMLCanvasElement>();
    let t = 0;

    const draw = () => {
      const { scene, crowd, stars, lively } = latest.current;
      const now = performance.now();
      const bg = BACKDROP[scene];
      ctx.fillStyle = '#0d1430';
      ctx.fillRect(0, 0, W, H);
      if (bg.complete && bg.naturalWidth) ctx.drawImage(bg, 0, (t % 4) * H, W, H, 0, 0, W, H);
      withBudget(moving ? 5 : Infinity, () => {
        for (const { player, pose, x, y, dim } of stars) {
          const key = `s${player.id}`;
          const sprite = front(player.look, pose, t) ?? lastOf.get(key);
          if (!sprite) continue;
          lastOf.set(key, sprite);
          shadow(ctx, x + 38, y + 92, 22);
          ctx.filter = dim ? 'brightness(0.55)' : 'none';
          ctx.drawImage(sprite, x, y);
          ctx.filter = 'none';
        }
        const place = seats(crowd.length, scene);
        crowd.forEach(({ player, sign }, i) => {
          const { x, y } = place[i];
          const h = hash(player.id);
          const react = reacting.get(player.id);
          const list = lively ? LIVELY : CALM;
          const pose = sign ? 'placa' : react ? ON_REACTION[react.emoji] ?? 'festa' : list[(h + (moving ? Math.floor((t + (h % 29)) / 29) : 0)) % list.length];
          const sprite = back(player.look, { pose, t: moving ? t + h : 0, name: shirtText(player.name, player.look), sign }) ?? lastOf.get(player.id);
          shadow(ctx, x + 28, y + 81, 14);
          if (!sprite) return;
          lastOf.set(player.id, sprite);
          ctx.drawImage(sprite, x, y);
        });
        const top = scene === 'palco' ? 209 : 0;
        for (const [id, { emoji, at }] of reacting) {
          const age = now - at;
          if (age > 2400) reacting.delete(id);
          const i = crowd.findIndex((g) => g.player.id === id);
          if (age > 1700 || i < 0) continue;
          const pic = icon(emoji);
          if (pic) ctx.drawImage(pic, place[i].x + 20, Math.max(top, place[i].y + 4 - Math.round(age / 170)));
        }
      });
      const out = el.getContext('2d')!;
      out.imageSmoothingEnabled = false;
      out.drawImage(native, 0, 0, el.width, el.height);
    };
    paint.current = draw;

    // Amplia sempre por um número inteiro; o que sobrar o navegador reduz com suavidade.
    const size = new ResizeObserver(() => {
      const k = Math.max(1, Math.min(8, Math.ceil((el.clientWidth * devicePixelRatio) / W - 0.01)));
      el.width = W * k;
      el.height = H * k;
      draw();
    });
    size.observe(el);
    const off = props.link.onFx((fx) => {
      if (fx.t === 'react') reacting.set(fx.by, { emoji: fx.emoji, at: performance.now() });
    });
    for (const img of Object.values(BACKDROP)) if (!img.complete) img.addEventListener('load', draw, { once: true });
    const timer = moving ? setInterval(() => { t++; draw(); }, FRAME_MS) : 0;
    return () => {
      size.disconnect();
      off();
      clearInterval(timer);
    };
  }, [props.link]);

  useEffect(() => paint.current());

  return <canvas ref={ref} className="yard-canvas" aria-hidden="true" />;
}
