import { useEffect, useState } from 'react';
import { MODES, STAMPS, TEAMS, formatScore, shirtText } from '../../shared/game.ts';
import type { PublicPlayer, RankRow, View } from '../../shared/game.ts';
import type { Toast } from './link.ts';
import { Face, Icon } from './pixel/Pix.tsx';

export { Face, Icon };
export const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(' ');
export const playerOf = (v: View, id: string): PublicPlayer | undefined => v.players.find((p) => p.id === id);
export const nameOf = (v: View, id: string) => playerOf(v, id)?.name ?? 'Alguém';
/** Ritmo do suspense: uma plaquinha por vez, e no fim o resultado. TV e celular esperam o mesmo tempo. */
export function suspense(v: View): { step: number; total: number } {
  const n = v.stage?.ballots.length ?? 0;
  if (v.mode === 'livre' || !v.stage?.result?.votes) return { step: 0, total: 0 };
  const step = Math.min(350, 2400 / Math.max(1, n));
  return { step, total: step * (n + 1) };
}
let seen = { id: '', at: 0 };
/** No celular: já pode mostrar nota e placar? Só depois do suspense da TV. */
export function useRevealed(v: View): boolean {
  const id = v.phase === 'result' ? v.stage!.id : '';
  if (id && seen.id !== id) seen = { id, at: Date.now() };
  const left = id ? seen.at + suspense(v).total - Date.now() : 0;
  const [, refresh] = useState(0);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => refresh((n) => n + 1), left + 10);
    return () => clearTimeout(t);
  }, [id]);
  return left <= 0;
}
/** O que vai na plaquinha para cada duelista: a inicial, ou mais, se as iniciais forem iguais. */
export function duelSigns(v: View, ids: string[]): Record<string, string> {
  const names = ids.map((id) => shirtText(nameOf(v, id), playerOf(v, id)?.look ?? { shirt: '' }));
  const n = [1, 2].find((n) => names[0]?.slice(0, n) !== names[1]?.slice(0, n));
  return Object.fromEntries(ids.map((id, i) => [id, n && names[i] ? names[i].slice(0, n) : String(i + 1)]));
}
export const listNames = (v: View, ids: string[], glue = ' e ') => ids.map((id) => nameOf(v, id)).join(glue);
export const modeName = (v: View) => MODES[v.mode].name;

export const stampList = (stamps: Record<string, number>) =>
  Object.entries(stamps).sort((a, b) => b[1] - a[1]).map(([key, n]) => ({ key, n, ...STAMPS[key] }));

export function Stamps({ stamps }: { stamps: Record<string, number> }) {
  const list = stampList(stamps);
  if (!list.length) return null;
  return <ul className="stamps">{list.map((s) => <li key={s.key}><Icon id={s.emoji} />{s.label}{s.n > 1 && ` ×${s.n}`}</li>)}</ul>;
}

export function rankValue(v: View, r: RankRow, short = false) {
  if (v.mode === 'livre') return short ? String(r.value) : `${r.value} ${r.value === 1 ? 'reação' : 'reações'}`;
  if (v.mode === 'duelo') return short ? `${r.value} V` : `${r.value} ${r.value === 1 ? 'vitória' : 'vitórias'}`;
  return formatScore(r.value);
}

export function Ranking({ view, max = 99 }: { view: View; max?: number }) {
  if (!view.ranking.length) return <p className="muted">O placar aparece depois da primeira música.</p>;
  return (
    <ol className="ranking">
      {view.ranking.slice(0, max).map((r) => (
        <li key={r.id} className={cx(r.id === view.me?.id && 'is-me')}>
          <span className="place">{r.place}º</span>
          <Face player={playerOf(view, r.id)} />
          <span className="grow">
            <b>{nameOf(view, r.id)}</b>
            <small>{r.songs} {r.songs === 1 ? 'música' : 'músicas'}</small>
          </span>
          <b className="rank-value">{rankValue(view, r)}</b>
        </li>
      ))}
    </ol>
  );
}

export function TeamScore({ view }: { view: View }) {
  if (view.mode !== 'times') return null;
  const [a, b] = view.teams.map((t) => t.value ?? -1);
  return (
    <div className="teams">
      {TEAMS.map((team, i) => (
        <div key={team.name} className={cx('team', i === 0 ? a > b && 'leading' : b > a && 'leading')}>
          <Icon id={team.emoji} />
          <b>{team.name}</b>
          <span className="team-value">{view.teams[i]?.value == null ? '–' : formatScore(view.teams[i].value!)}</span>
        </div>
      ))}
    </div>
  );
}

export function Toasts({ list }: { list: Toast[] }) {
  return (
    <div className="toasts" role="status">
      {list.map((t) => <p key={t.id} className={cx(t.bad && 'bad')}>{t.text}</p>)}
    </div>
  );
}
