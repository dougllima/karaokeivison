import { useEffect, useRef, useState } from 'react';
import { MAX_STAMPS, MODES, NOTE_MAX, REACTIONS, STAMPS, TEAMS, cleanTitle, formatScore } from '../../../shared/game.ts';
import type { StageView, View, Vote } from '../../../shared/game.ts';
import { useCountdown } from '../link.ts';
import type { Link } from '../link.ts';
import { Face, Icon, Ranking, Stamps, TeamScore, cx, duelSigns, listNames, nameOf, playerOf, suspense } from '../ui.tsx';
import type { BackPose } from '../pixel/gente.ts';
import { Visor } from './Visor.tsx';
import type { Actor } from './Visor.tsx';

interface Props { link: Link; view: View; stage: StageView; mine: boolean }

export function StageTab({ link, view, goSearch }: { link: Link; view: View; goSearch: () => void }) {
  const { stage, phase } = view;
  const mine = !!stage?.singers.includes(view.me!.id);
  if (phase === 'podium') return <Podium view={view} />;
  if (!stage) return <Lobby view={view} goSearch={goSearch} />;
  const props = { link, view, stage, mine };
  return (
    <div className="stack">
      {phase === 'calling' && <Calling {...props} />}
      {phase === 'singing' && <Singing {...props} />}
      {phase === 'voting' && <Voting key={stage.id} {...props} />}
      {phase === 'result' && <ResultCard {...props} />}
    </div>
  );
}

function MyVisor({ view, ...rest }: { view: View; actor: Actor; text: string; right?: string }) {
  const me = playerOf(view, view.me!.id)!;
  return <Visor look={me.look} name={me.name} {...rest} />;
}

function Lobby({ view, goSearch }: { view: View; goSearch: () => void }) {
  const me = playerOf(view, view.me!.id)!;
  const pot = view.mode === 'roleta';
  return (
    <div className="stack">
      <MyVisor view={view} actor={{ back: 'copo' }} text={!view.started ? 'Esperando começar' : view.queueSize ? 'Já já alguém é chamado' : 'O palco está livre'} />
      <h2>{MODES[view.mode].name}</h2>
      <p>{MODES[view.mode].how}</p>
      {view.mode === 'times' && <p className="with-icon"><Icon id={TEAMS[me.team].emoji} />Você é do time {TEAMS[me.team].name}.</p>}
      <button className="btn red big" onClick={goSearch}>{pot ? 'Jogar música no pote' : 'Escolher música'}</button>
      {!view.started && <p className="muted center">A festa começa quando derem o play na TV ou no celular de um ajudante.</p>}
    </div>
  );
}

function Calling({ link, view, stage, mine }: Props) {
  const vote = view.me!.challengeVote;
  const duel = view.mode === 'duelo' && stage.singers.length > 1;
  const rivals = listNames(view, stage.singers.filter((s) => s !== view.me!.id));
  return (
    <>
      <MyVisor view={view} actor={mine ? { front: 'vence' } : { back: 'palma' }} text={mine ? (duel ? `Você × ${rivals}` : 'É a sua vez!') : `Vai: ${listNames(view, stage.singers, duel ? ' × ' : ' e ')}`} />
      <p className="song">{cleanTitle(stage.video.title)}</p>
      {mine && <>
        <button className="btn red big" onClick={() => link.send({ t: 'ready' })}>Tô pronto, solta o som</button>
        <button className="btn" onClick={() => link.send({ t: 'pass' })}>{view.mode === 'roleta' ? 'Arregar' : 'Passar a vez'}</button>
      </>}
      {stage.options.length > 0 && (
        <section className="stack">
          <h2>{mine ? 'A plateia está escolhendo seu desafio' : 'Escolha o desafio'}</h2>
          {stage.options.map((o, i) => (
            <button key={i} className={cx('option', vote === i && 'on')} disabled={mine} aria-pressed={vote === i} onClick={() => link.send({ t: 'challenge', index: i })}>
              <span className="grow">{o.text}</span><b>{o.votes}</b>
            </button>
          ))}
        </section>
      )}
    </>
  );
}

const POSE: Record<string, BackPose> = { '👏': 'palma', '🍺': 'copo', '😭': 'baixo' };
const REACTION_NAMES: Record<string, string> = { '👏': 'Palmas', '🔥': 'Fogo', '😂': 'Risada', '❤️': 'Coração', '🤘': 'Rock', '😭': 'Choro', '🍺': 'Brinde', '🐐': 'Bode' };

function Singing({ link, view, stage, mine }: Props) {
  const [note, setNote] = useState('');
  const [pose, setPose] = useState<BackPose>('baixo');
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const duel = view.mode === 'duelo' && stage.singers.length > 1;
  const react = (emoji: string) => {
    link.send({ t: 'react', emoji });
    setPose(POSE[emoji] ?? 'festa');
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setPose('baixo'), 2400);
  };
  const turn = duel ? stage.singers[stage.turn] : null;
  return (
    <>
      <MyVisor view={view} actor={mine ? { front: turn && turn !== view.me!.id ? 'espera' : 'canta' } : { back: pose }}
        text={duel ? turn === view.me!.id ? 'Sua vez, vai!' : `Vez de ${nameOf(view, turn!)}` : mine ? 'Solta a voz!' : `No palco: ${listNames(view, stage.singers)}`} />
      <p className="song">{cleanTitle(stage.video.title)}</p>
      {stage.challenge && <p className="strip">Desafio: {stage.challenge}</p>}
      {mine ? (
        <>
          <p>A música acaba sozinha. Se ficou só o instrumental, encerre por aqui.</p>
          <button className="btn red big" onClick={() => link.send({ t: 'finish' })}>Terminei de cantar</button>
        </>
      ) : (
        <>
          <div className="reactions" role="group" aria-label="Mandar reação para a TV">
            {REACTIONS.map((r) => <button key={r} aria-label={REACTION_NAMES[r]} onClick={() => react(r)}><Icon id={r} /></button>)}
          </div>
          {view.settings.notes && (
            <form className="searchbar" onSubmit={(e) => { e.preventDefault(); link.send({ t: 'note', text: note }); setNote(''); }}>
              <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={NOTE_MAX} placeholder="Recado no letreiro" aria-label="Recado no letreiro" />
              <button className="btn primary" disabled={!note.trim()}>Mandar</button>
            </form>
          )}
        </>
      )}
    </>
  );
}

function Voting({ link, view, stage, mine }: Props) {
  const sent = view.me!.vote;
  const [vote, setVote] = useState<Vote>(sent ?? {});
  const left = useCountdown(link, view.deadline);
  if (mine) {
    return (
      <>
        <MyVisor view={view} actor={{ front: 'espera' }} text="Agora é com eles" right={`${left} s`} />
        <p className="center">{stage.voted.length} de {stage.voters} já votaram.</p>
      </>
    );
  }
  const duel = view.mode === 'duelo';
  const stamps = vote.stamps ?? [];
  const toggle = (k: string) => setVote({ ...vote, stamps: stamps.includes(k) ? stamps.filter((x) => x !== k) : [...stamps, k].slice(-MAX_STAMPS) });
  const ready = duel ? !!vote.pick : vote.score !== undefined;
  const same = !!sent && JSON.stringify([sent.score, sent.pick, sent.challenge, sent.stamps ?? []]) === JSON.stringify([vote.score, vote.pick, vote.challenge, stamps]);
  const sign = vote.pick ? duelSigns(view, stage.singers)[vote.pick] : vote.score?.toString();
  return (
    <form className="stack vote" onSubmit={(e) => { e.preventDefault(); link.send({ t: 'vote', vote }); }}>
      <MyVisor view={view} actor={sign ? { back: 'placa', sign } : { back: 'baixo' }} text={duel ? 'Quem mandou melhor?' : stage.singers.length > 1 ? 'Quanto vale a dupla?' : `Quanto vale ${listNames(view, stage.singers)}?`} right={`${left} s`} />
      {duel ? (
        <div className="versus">
          {stage.singers.map((id) => (
            <button type="button" key={id} className={cx('option tall', vote.pick === id && 'on')} aria-pressed={vote.pick === id} onClick={() => setVote({ ...vote, pick: id })}>
              <Face player={playerOf(view, id)} /><b>{nameOf(view, id)}</b>
            </button>
          ))}
        </div>
      ) : (
        <div className="scores" role="group" aria-label="Nota">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <button type="button" key={n} className={cx('btn', vote.score === n && 'on')} aria-pressed={vote.score === n} onClick={() => setVote({ ...vote, score: n })}>{n}</button>
          ))}
        </div>
      )}
      {stage.challenge && !duel && (
        <fieldset className="pair">
          <legend>{stage.challenge}: cumpriu?</legend>
          {[true, false].map((yes) => (
            <label key={String(yes)} className="key"><input type="radio" name="challenge" checked={vote.challenge === yes} onChange={() => setVote({ ...vote, challenge: yes })} /><span>{yes ? 'Sim' : 'Não'}</span></label>
          ))}
        </fieldset>
      )}
      {!duel && (
        <fieldset className="pair small">
          <legend>Até {MAX_STAMPS} selos, se merecer</legend>
          {Object.entries(STAMPS).map(([k, s]) => (
            <label key={k} className="key"><input type="checkbox" checked={stamps.includes(k)} onChange={() => toggle(k)} /><span>{s.label}</span></label>
          ))}
        </fieldset>
      )}
      <button className="btn red big send" disabled={!ready || same}>{same ? 'Placa levantada' : sent ? 'Trocar a placa' : 'Levantar placa'}</button>
    </form>
  );
}

function ResultCard({ view, stage, mine }: Props) {
  const r = stage.result!;
  // O resultado sai primeiro na TV, junto com as plaquinhas.
  const [open, setOpen] = useState(() => !suspense(view).total);
  useEffect(() => {
    const t = setTimeout(() => setOpen(true), suspense(view).total);
    return () => clearTimeout(t);
  }, []);
  if (!open) return <MyVisor view={view} actor={mine ? { front: 'espera' } : { back: 'baixo' }} text="Olha pra TV!" />;
  const who = mine ? 'você' : listNames(view, stage.singers);
  const sad = r.score !== null && r.score < 5;
  const text = r.duel
    ? r.duel.winner === null ? 'Empate técnico!' : r.duel.winner === view.me!.id ? 'Você venceu!' : `${nameOf(view, r.duel.winner)} venceu!`
    : r.score !== null ? (mine ? 'Sua nota' : `Nota: ${who}`) : view.mode === 'livre' ? `Reações para ${who}` : 'Sem nota: ninguém votou';
  const lost = r.duel ? r.duel.winner !== null && r.duel.winner !== view.me!.id : sad;
  return (
    <>
      <MyVisor view={view} actor={mine ? { front: lost ? 'perde' : 'vence' } : { back: 'palma' }} text={text} right={r.duel ? undefined : r.score !== null ? formatScore(r.score) : view.mode === 'livre' ? String(r.applause) : undefined} />
      {r.challengeDone !== null && <p className="center">{r.challengeDone ? 'Desafio cumprido: +0,5' : 'O desafio não convenceu.'}</p>}
      <Stamps stamps={r.stamps} />
      <TeamScore view={view} />
      <Ranking view={view} max={5} />
    </>
  );
}

function Podium({ view }: { view: View }) {
  const me = view.ranking.find((r) => r.id === view.me!.id);
  const mine = view.awards.filter((a) => a.id === view.me!.id);
  return (
    <div className="stack">
      <MyVisor view={view} actor={me ? { front: me.place <= 3 ? 'vence' : 'espera' } : { back: 'festa' }} text={me ? (me.place === 1 ? 'Você venceu a festa!' : `Você ficou em ${me.place}º`) : 'Obrigado, plateia!'}
        right={me && view.mode !== 'livre' && view.mode !== 'duelo' ? formatScore(me.value) : undefined} />
      {mine.length > 0 && <ul className="my-awards">{mine.map((a) => <li key={a.title}><Icon id={a.emoji} /><span>{a.title}<small>{a.detail}</small></span></li>)}</ul>}
      <TeamScore view={view} />
      <Ranking view={view} />
    </div>
  );
}
