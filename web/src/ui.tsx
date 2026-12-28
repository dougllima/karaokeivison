import type { ReactNode } from 'react';
import { MODES, STAMPS, TEAMS, formatScore, splitScore } from '../../shared/game.ts';
import type { PublicPlayer, RankRow, View } from '../../shared/game.ts';
import type { Toast } from './link.ts';

export const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(' ');
export const playerOf = (v: View, id: string): PublicPlayer | undefined => v.players.find((p) => p.id === id);
export const nameOf = (v: View, id: string) => playerOf(v, id)?.name ?? 'Alguém';
export const listNames = (v: View, ids: string[], glue = ' e ') => ids.map((id) => nameOf(v, id)).join(glue);

export function Face({ player, className }: { player?: PublicPlayer; className?: string }) {
  return <span className={cx('face', className)} aria-hidden="true">{player?.emoji ?? '🎤'}</span>;
}

/** Nota no formato de preço de cartaz: inteiro enorme, decimal no alto. */
export function Price({ value, className }: { value: number; className?: string }) {
  const [int, dec] = splitScore(value);
  return (
    <span className={cx('price', className)} aria-label={formatScore(value)}>
      <span aria-hidden="true">{int}</span>
      <sup aria-hidden="true">,{dec}</sup>
    </span>
  );
}

export function Poster({ tag, className, children }: { tag: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={cx('poster', className)}>
      <header className="poster-tag">{tag}</header>
      <div className="poster-body">{children}</div>
    </section>
  );
}

export function Stamps({ stamps }: { stamps: Record<string, number> }) {
  const list = Object.entries(stamps).sort((a, b) => b[1] - a[1]);
  if (!list.length) return null;
  return (
    <ul className="stamps">
      {list.map(([key, n]) => (
        <li key={key}><span aria-hidden="true">{STAMPS[key].emoji}</span> {STAMPS[key].label}{n > 1 && <b> ×{n}</b>}</li>
      ))}
    </ul>
  );
}

export function rankValue(v: View, r: RankRow) {
  if (v.mode === 'livre') return `${r.value} 👏`;
  if (v.mode === 'duelo') return `${r.value} ${r.value === 1 ? 'vitória' : 'vitórias'}`;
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
          <span aria-hidden="true">{team.emoji}</span>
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

export const modeName = (v: View) => MODES[v.mode].name;
