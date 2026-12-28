import { useState } from 'react';
import { MAX_STAMPS, MODES, NOTE_MAX, REACTIONS, STAMPS, TEAMS, cleanTitle, formatScore } from '../../../shared/game.ts';
import type { StageView, View, Vote } from '../../../shared/game.ts';
import { useCountdown } from '../link.ts';
import type { Link } from '../link.ts';
import { Face, Poster, Price, Ranking, Stamps, TeamScore, cx, listNames, nameOf, playerOf } from '../ui.tsx';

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

function Lobby({ view, goSearch }: { view: View; goSearch: () => void }) {
  const me = playerOf(view, view.me!.id)!;
  const pot = view.mode === 'roleta';
  return (
    <div className="stack">
      <Poster tag={MODES[view.mode].name}>
        <p className="lead">{MODES[view.mode].how}</p>
        {view.mode === 'times' && <p>Você é do time <b>{TEAMS[me.team].emoji} {TEAMS[me.team].name}</b>.</p>}
        <button className="btn red big" onClick={goSearch}>{pot ? 'Jogar música no pote' : 'Escolher música'}</button>
      </Poster>
      <p className="muted center">
        {!view.started ? 'A festa começa quando derem o play na TV ou no celular de um ajudante.' : view.queueSize ? 'Já já alguém é chamado.' : 'O palco está livre.'}
      </p>
    </div>
  );
}

function Calling({ link, view, stage, mine }: Props) {
  const vote = view.me!.challengeVote;
  const duel = view.mode === 'duelo' && stage.singers.length > 1;
  return (
    <>
      <Poster tag={mine ? 'É a sua vez!' : 'Vai ao palco'}>
        <p className="big-name">{mine ? (duel ? `Você × ${listNames(view, stage.singers.filter((s) => s !== view.me!.id))}` : 'Corre pro palco') : listNames(view, stage.singers, duel ? ' × ' : ' e ')}</p>
        <p className="lead">{cleanTitle(stage.video.title)}</p>
        {mine && <>
          <button className="btn red big" onClick={() => link.send({ t: 'ready' })}>Tô pronto, solta o som</button>
          <button className="btn ghost ink" onClick={() => link.send({ t: 'pass' })}>{view.mode === 'roleta' ? 'Arregar' : 'Passar a vez'}</button>
        </>}
      </Poster>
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

function Singing({ link, view, stage, mine }: Props) {
  const [note, setNote] = useState('');
  const duel = view.mode === 'duelo' && stage.singers.length > 1;
  return (
    <>
      <div className="now">
        <Face player={playerOf(view, stage.singers[0])} />
        <span className="grow"><b>{listNames(view, stage.singers, duel ? ' × ' : ' e ')}</b><small>{cleanTitle(stage.video.title)}</small></span>
      </div>
      {duel && <p className="strip">Vez de {nameOf(view, stage.singers[stage.turn])}</p>}
      {stage.challenge && <p className="strip">Desafio: {stage.challenge}</p>}
      {mine ? (
        <Poster tag="Você está no palco">
          <p className="big-name">Arrasa!</p>
          <p>A música acaba sozinha. Se ficou só o instrumental, encerre por aqui.</p>
          <button className="btn red big" onClick={() => link.send({ t: 'finish' })}>Terminei de cantar</button>
        </Poster>
      ) : (
        <>
          <div className="reactions" role="group" aria-label="Mandar reação para a TV">
            {REACTIONS.map((r) => <button key={r} onClick={() => link.send({ t: 'react', emoji: r })}>{r}</button>)}
          </div>
          {view.settings.notes && (
            <form className="searchbar" onSubmit={(e) => { e.preventDefault(); link.send({ t: 'note', text: note }); setNote(''); }}>
              <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={NOTE_MAX} placeholder="Recado na TV" aria-label="Recado na TV" />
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
      <Poster tag={`Votação: ${left}s`}>
        <p className="big-name">Agora é com eles</p>
        <p className="lead">{stage.voted.length} de {stage.voters} já votaram.</p>
      </Poster>
    );
  }
  const duel = view.mode === 'duelo';
  const stamps = vote.stamps ?? [];
  const toggle = (k: string) => setVote({ ...vote, stamps: stamps.includes(k) ? stamps.filter((x) => x !== k) : [...stamps, k].slice(-MAX_STAMPS) });
  const ready = duel ? !!vote.pick : vote.score !== undefined;
  const same = !!sent && JSON.stringify([sent.score, sent.pick, sent.challenge, sent.stamps ?? []]) === JSON.stringify([vote.score, vote.pick, vote.challenge, stamps]);
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); link.send({ t: 'vote', vote }); }}>
      <h2 className="spread">{duel ? 'Quem mandou melhor?' : `Quanto vale ${listNames(view, stage.singers)}?`} <span className="clock">{left}s</span></h2>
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
            <button type="button" key={n} className={cx(vote.score === n && 'on')} aria-pressed={vote.score === n} onClick={() => setVote({ ...vote, score: n })}>{n}</button>
          ))}
        </div>
      )}
      {stage.challenge && !duel && (
        <fieldset className="partners">
          <legend>Cumpriu o desafio? <small>{stage.challenge}</small></legend>
          {[true, false].map((yes) => (
            <label key={String(yes)} className="chip"><input type="radio" name="challenge" checked={vote.challenge === yes} onChange={() => setVote({ ...vote, challenge: yes })} /><span>{yes ? 'Cumpriu' : 'Fugiu'}</span></label>
          ))}
        </fieldset>
      )}
      {!duel && (
        <fieldset className="partners">
          <legend>Até {MAX_STAMPS} selos, se merecer</legend>
          {Object.entries(STAMPS).map(([k, s]) => (
            <label key={k} className="chip"><input type="checkbox" checked={stamps.includes(k)} onChange={() => toggle(k)} /><span>{s.emoji} {s.label}</span></label>
          ))}
        </fieldset>
      )}
      <button className="btn primary big" disabled={!ready || same}>{same ? 'Voto enviado' : sent ? 'Mudar o voto' : 'Votar'}</button>
    </form>
  );
}

function ResultCard({ view, stage, mine }: Props) {
  const r = stage.result!;
  const who = mine ? 'Você' : listNames(view, stage.singers);
  return (
    <>
      <Poster tag="Resultado">
        {r.duel ? (
          <p className="big-name">{r.duel.winner === null ? 'Empate técnico!' : r.duel.winner === view.me!.id ? 'Você venceu!' : `${nameOf(view, r.duel.winner)} venceu!`}</p>
        ) : r.score !== null ? <><p className="lead">{who}</p><Price value={r.score} /></>
          : <><p className="big-name">{view.mode === 'livre' ? `${r.applause} reações` : 'Sem nota'}</p><p className="lead">{view.mode === 'livre' ? `para ${who.toLowerCase() === 'você' ? 'você' : who}` : 'Ninguém votou a tempo.'}</p></>}
        {r.challengeDone !== null && <p>{r.challengeDone ? 'Desafio cumprido: +0,5' : 'O desafio não convenceu.'}</p>}
        <Stamps stamps={r.stamps} />
      </Poster>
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
      <Poster tag="Fim da partida">
        <p className="big-name">{me ? (me.place === 1 ? 'Campeão da churrasqueira!' : `Você ficou em ${me.place}º`) : 'Obrigado, plateia!'}</p>
        {me && view.mode !== 'livre' && view.mode !== 'duelo' && <p className="lead">Média {formatScore(me.value)}</p>}
        {mine.map((a) => <p key={a.title}><b>{a.emoji} {a.title}</b> ({a.detail})</p>)}
      </Poster>
      <TeamScore view={view} />
      <Ranking view={view} />
    </div>
  );
}
