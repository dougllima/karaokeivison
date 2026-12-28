// Peças da TV: a tela do videokê, o letreiro, o texto que se ajusta ao espaço e o QR.
import QRCode from 'qrcode';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { cx } from '../ui.tsx';

/** Medidas em pontos da arte: a TV tem 480 × 270. */
export const px = (n: number) => `calc(var(--n) * ${n})`;
export const box = (x: number, y: number, w: number, h: number): CSSProperties => ({ left: px(x), top: px(y), width: px(w), height: px(h) });

/** Diminui a letra até caber na caixa. Nome de 16 letras e título comprido são o caso normal. */
export function Fit({ children, w, h, max, min = 6, className }: { children: string; w: number; h: number; max: number; min?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    let gone = false;
    const fit = () => {
      if (gone) return;
      const text = el.firstElementChild as HTMLElement;
      for (let size = max; size >= min; size -= size > 24 ? 2 : 1) {
        el.style.fontSize = px(size);
        if (text.scrollWidth <= el.clientWidth + 1 && text.offsetHeight <= el.clientHeight + 1) break;
      }
    };
    fit();
    void document.fonts.ready.then(fit);
    return () => { gone = true; };
  }, [children, w, h, max, min]);
  return <div ref={ref} className={cx('fit', className)} style={{ width: px(w), height: px(h) }}><span>{children}</span></div>;
}

export function Vhs({ at, className, children }: { at: CSSProperties; className?: string; children: ReactNode }) {
  return <div className={cx('vhs', className)} style={at}>{children}</div>;
}

export interface LedLine { text: string; hot?: boolean }
/** Letreiro do aparelho: alterna as frases, e as compridas correm. */
export function Led({ x, y, w, lines }: { x: number; y: number; w: number; lines: (LedLine | null | false | undefined)[] }) {
  const list = lines.filter((l): l is LedLine => !!l && !!l.text);
  const [turn, setTurn] = useState(0);
  const line = list[turn % Math.max(1, list.length)];
  const room = Math.floor(w / 4);
  const extra = Math.max(0, (line?.text.length ?? 0) - room);
  useEffect(() => {
    if (list.length < 2) return;
    const t = setTimeout(() => setTurn((n) => n + 1), 4000 + extra * 130);
    return () => clearTimeout(t);
  }, [turn, list.length, line?.text]);
  return (
    <p className="led" style={box(x, y, w, 10)}>
      {line && (
        <span key={line.text} className={cx(line.hot && 'hot', extra > 0 && 'run')} style={{ '--run': px(-extra * 4), animationDuration: `${3.6 + extra * 0.13}s` } as CSSProperties}>{line.text}</span>
      )}
    </p>
  );
}

export function Qr({ text, label }: { text: string; label: string }) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    void QRCode.toString(text, { type: 'svg', margin: 2, errorCorrectionLevel: 'M', color: { dark: '#1a1020', light: '#ffffff' } }).then(setSvg);
  }, [text]);
  return <div className="qr" role="img" aria-label={label} dangerouslySetInnerHTML={{ __html: svg }} />;
}
