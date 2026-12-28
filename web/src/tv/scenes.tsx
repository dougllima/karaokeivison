import QRCode from 'qrcode';
import { useEffect, useMemo, useState } from 'react';
import { MODES, TEAMS, cleanTitle, formatScore, thumb } from '../../../shared/game.ts';
import type { StageView, View } from '../../../shared/game.ts';
import { ModePicker } from '../admin.tsx';
import { useCountdown } from '../link.ts';
import type { Link } from '../link.ts';
import { Face, Poster, Price, Ranking, Stamps, TeamScore, cx, listNames, modeName, nameOf, playerOf, rankValue } from '../ui.tsx';
import { sfx } from './sfx.ts';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const joinUrl = (v: View) => `http://${v.tv?.ip}:${v.tv?.port}`;

export function Qr({ text, label }: { text: string; label: string }) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    void QRCode.toString(text, { type: 'svg', margin: 2, errorCorrectionLevel: 'M' }).then(setSvg);
  }, [text]);
  return <div className="qr" role="img" aria-label={label} dangerouslySetInnerHTML={{ __html: svg }} />;
}

const wifiCode = (ssid: string, pass: string) => {
  const esc = (s: string) => s.replace(/([\\;,:"])/g, '\\$1');
  return `WIFI:T:${pass ? 'WPA' : 'nopass'};S:${esc(ssid)};${pass ? `P:${esc(pass)};` : ''};`;
};

function Invite({ view }: { view: View }) {
  const wifi = view.tv?.wifi;
  return (
    <div className={cx('invite', wifi && 'two')}>
      {wifi && <figure><Qr text={wifiCode(wifi.ssid, wifi.pass)} label="QR code do Wi-Fi" /><figcaption><b>1. Wi-Fi</b>{wifi.ssid}</figcaption></figure>}
      <figure><Qr text={joinUrl(view)} label="QR code para entrar na festa" /><figcaption><b>{wifi ? '2. Festa' : 'Aponte a câmera'}</b>{joinUrl(view).replace('http://', '')}</figcaption></figure>
    </div>
  );
}

function Guests({ view }: { view: View }) {
  return (
    <ul className="guests">
      {view.players.map((p) => (
        <li key={p.id} className={cx(!p.online && 'offline')}><Face player={p} />{p.name}{view.mode === 'times' && <span>{TEAMS[p.team].emoji}</span>}</li>
      ))}
    </ul>
  );
}

function NextUp({ view, max }: { view: View; max: number }) {
  if (view.mode === 'roleta') {
    return <p className="pot"><b>{view.queueSize}</b> {view.queueSize === 1 ? 'música no pote' : 'músicas no pote'}</p>;
  }
  if (!view.queue.length) return <p className="muted">Fila vazia. Peçam pelo celular.</p>;
  return (
    <ol className="nextup">
      {view.queue.slice(0, max).map((e) => (
        <li key={e.id}><Face player={playerOf(view, e.by)} />
          <span className="grow"><b>{e.partner ? listNames(view, [e.by, e.partner], view.mode === 'duelo' ? ' × ' : ' e ') : nameOf(view, e.by)}</b><small>{cleanTitle(e.video.title)}</small></span>
        </li>
      ))}
    </ol>
  );
}

export function Lobby({ link, view, openSettings }: { link: Link; view: View; openSettings: () => void }) {
  const waiting = !view.started;
  return (
    <div className="lobby">
      <Poster tag="Karaokeivison" className="lobby-poster">
        <p className="lobby-title">{waiting ? 'Entre na festa' : 'Palco livre'}</p>
        <Invite view={view} />
        <p className="lead">{view.tv?.wifi ? 'Primeiro o Wi-Fi, depois a festa.' : 'O celular precisa estar no mesmo Wi-Fi do PC.'}</p>
      </Poster>
      <div className="lobby-side">
        {waiting ? (
          <>
            <h2>O que vai ser hoje?</h2>
            <ModePicker view={view} send={link.send} />
            <p className="how">{MODES[view.mode].how}</p>
          </>
        ) : (
          <>
            <h2>{modeName(view)}</h2>
            <TeamScore view={view} />
            {view.songsPlayed ? <Ranking view={view} max={6} /> : <p className="how">{MODES[view.mode].how}</p>}
          </>
        )}
        <h2>{view.players.length ? `${view.players.length} na festa` : 'Ninguém entrou ainda'}</h2>
        <Guests view={view} />
        {view.queueSize > 0 && <><h2>{view.mode === 'roleta' ? 'O pote' : 'Fila'}</h2><NextUp view={view} max={waiting ? 2 : 3} /></>}
        {waiting && (
          <div className="lobby-go">
            <button className="btn primary big" onClick={() => link.send({ t: 'start' })}>Começar a festa</button>
            <button className="btn big" onClick={openSettings}>Ajustes</button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Na roleta, os nomes giram antes de parar na vítima. */
function useRoulette(view: View, stage: StageView) {
  const target = stage.singers[0];
  const spin = view.mode === 'roleta' && !still();
  const [shown, setShown] = useState<string | null>(spin ? null : target);
  useEffect(() => {
    if (!spin) return setShown(target);
    const names = view.players.filter((p) => !p.onlyWatch).map((p) => p.id);
    let i = Math.floor(Math.random() * names.length);
    let wait = 60;
    let t = 0;
    const step = () => {
      if (wait > 420) {
        setShown(target);
        sfx.good();
        return;
      }
      setShown(null);
      setRolling(names[i++ % names.length]);
      sfx.tick();
      wait *= 1.12;
      t = window.setTimeout(step, wait);
    };
    step();
    return () => clearTimeout(t);
  }, [stage.id, target, spin]);
  const [rolling, setRolling] = useState(target);
  return { id: shown ?? rolling, landed: shown !== null };
}

export function Calling({ view, stage }: { view: View; stage: StageView }) {
  const { id, landed } = useRoulette(view, stage);
  const duel = view.mode === 'duelo' && stage.singers.length > 1;
  const ids = view.mode === 'roleta' ? [id] : stage.singers;
  const top = Math.max(...stage.options.map((o) => o.votes));
  return (
    <div className="calling">
      <Poster tag={view.mode === 'roleta' ? (landed ? 'A roleta escolheu' : 'Girando…') : duel ? 'Duelo na churrasqueira' : 'Agora no palco'} className={cx('call-poster', !landed && 'rolling')}>
        <div className="call-faces">{ids.map((s) => <Face key={s} player={playerOf(view, s)} />)}</div>
        <p className={cx('call-name', listNames(view, ids).length > 14 && 'long')}>{listNames(view, ids, duel ? ' × ' : ' e ')}</p>
        <div className={cx('call-song', !landed && 'hide')}>
          <img src={thumb(stage.video.id)} alt="" />
          <p>{cleanTitle(stage.video.title)}<small>{view.mode === 'roleta' && landed && stage.by !== id ? `Culpa de ${nameOf(view, stage.by)}` : stage.video.author}</small></p>
        </div>
      </Poster>
      <div className="call-side">
        {stage.options.length > 0 && (
          <>
            <h2>Votem no desafio</h2>
            <ul className="options">
              {stage.options.map((o) => (
                <li key={o.text} className={cx(top > 0 && o.votes === top && 'on')}><span className="grow">{o.text}</span><b>{o.votes}</b></li>
              ))}
            </ul>
          </>
        )}
        {duel && <p className="how">Cada um canta 20 segundos. A TV avisa a troca. No fim, a plateia decide.</p>}
        <p className="cue">{listNames(view, landed ? stage.singers : [])}{landed && (duel ? ', um dos dois toca' : ', toque')} em <b>“Tô pronto”</b> no celular.</p>
      </div>
    </div>
  );
}

export function SideColumn({ view, stage }: { view: View; stage: StageView }) {
  const duel = view.mode === 'duelo' && stage.singers.length > 1;
  return (
    <>
      <aside className="side">
        {duel ? (
          <div className="turns">
            {stage.singers.map((id, i) => (
              <p key={id} className={cx(stage.turn === i && 'on')}><Face player={playerOf(view, id)} />{nameOf(view, id)}{stage.turn === i && <small>sua vez!</small>}</p>
            ))}
          </div>
        ) : (
          <div className="side-singer">
            <Face player={playerOf(view, stage.singers[0])} />
            <p>{listNames(view, stage.singers)}</p>
          </div>
        )}
        {stage.challenge && <p className="side-challenge"><b>Desafio</b>{stage.challenge}</p>}
      </aside>
      <footer className="ticker">
        <div className="grow"><b>{view.mode === 'roleta' ? 'Pote' : 'Depois'}</b><NextUp view={view} max={3} /></div>
        <div className="ticker-join"><p>Entre na festa<small>{joinUrl(view).replace('http://', '')}</small></p><Qr text={joinUrl(view)} label="QR code para entrar na festa" /></div>
      </footer>
    </>
  );
}

export function VotingScene({ link, view, stage }: { link: Link; view: View; stage: StageView }) {
  const left = useCountdown(link, view.deadline);
  useEffect(() => {
    if (left > 0 && left <= 5) sfx.tick();
  }, [left]);
  const duel = view.mode === 'duelo';
  return (
    <div className="voting">
      <Poster tag="Peguem os celulares!">
        <p className="lead">{duel ? 'Quem mandou melhor?' : 'Quanto vale?'}</p>
        <p className={cx('call-name', listNames(view, stage.singers).length > 14 && 'long')}>{listNames(view, stage.singers, duel ? ' × ' : ' e ')}</p>
      </Poster>
      <div className="vote-side">
        <p className={cx('vote-clock', left <= 5 && 'hurry')}>{left}</p>
        <ul className="voters">
          {view.players.filter((p) => !stage.singers.includes(p.id)).map((p) => (
            <li key={p.id} className={cx(stage.voted.includes(p.id) && 'done')}><Face player={p} />{p.name}</li>
          ))}
        </ul>
        <p className="how">{stage.voted.length} de {stage.voters} votaram</p>
      </div>
    </div>
  );
}

export function ResultScene({ view, stage }: { view: View; stage: StageView }) {
  const r = stage.result!;
  const quick = view.mode === 'livre' || r.votes === 0 || still();
  const step = Math.min(350, 2400 / Math.max(1, stage.ballots.length));
  const [shown, setShown] = useState(quick ? 999 : 0);
  const done = shown > stage.ballots.length;
  useEffect(() => {
    if (quick) return void (r.votes || r.applause ? sfx.good() : sfx.bad());
    sfx.drum((step * (stage.ballots.length + 2)) / 1000);
    const t = setInterval(() => setShown((n) => n + 1), step);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!quick && done) (r.score !== null && r.score < 5 ? sfx.bad : sfx.good)();
  }, [done]);

  const who = listNames(view, stage.singers);
  const winner = r.duel?.winner;
  return (
    <div className="result">
      <Poster tag={cleanTitle(stage.video.title)} className="result-poster">
        {r.duel ? (
          <>
            <p className="result-name">{done ? (winner ? 'Venceu' : 'Empate técnico') : 'E o vencedor é…'}</p>
            <div className="duel-score">
              {stage.singers.map((id) => (
                <div key={id} className={cx(done && winner === id && 'win')}><Face player={playerOf(view, id)} /><b>{nameOf(view, id)}</b><span className="price">{done ? r.duel!.counts[id] : '?'}</span></div>
              ))}
            </div>
          </>
        ) : (
          <>
            <p className="result-name">{who}</p>
            {view.mode === 'livre' ? <p className="price">{r.applause}<small>reações da galera</small></p>
              : r.score === null ? <p className="call-name">Sem nota</p>
              : done ? <Price value={r.score} className="drop" /> : <p className="price wait">?</p>}
            {done && r.challengeDone !== null && <p className="lead">{r.challengeDone ? 'Desafio cumprido: +0,5' : 'O desafio não convenceu'}</p>}
          </>
        )}
        {done && <Stamps stamps={r.stamps} />}
      </Poster>
      <div className="result-side">
        {stage.ballots.length > 0 && !r.duel && (
          <ul className="ballots">
            {stage.ballots.map((b, i) => (
              <li key={i} className={cx(i < shown && 'show')}><b>{b.score}</b>{b.by && <small>{nameOf(view, b.by)}</small>}</li>
            ))}
          </ul>
        )}
        <div className={cx('late', done && 'show')}>
          <TeamScore view={view} />
          <Ranking view={view} max={5} />
        </div>
      </div>
    </div>
  );
}

export function PodiumScene({ view }: { view: View }) {
  const top = useMemo(() => view.ranking.slice(0, 3), [view.ranking]);
  const [a, b] = view.teams.map((t) => t.value ?? -1);
  const title = view.mode === 'times' ? (a === b ? 'Deu empate!' : `Time ${TEAMS[a > b ? 0 : 1].name} venceu!`) : 'Pódio';
  return (
    <div className="podium">
      <h1>{title}</h1>
      <TeamScore view={view} />
      <ol className="steps">
        {top.map((r, i) => (
          <li key={r.id} className={`step s${i + 1}`}>
            <Face player={playerOf(view, r.id)} />
            <b>{nameOf(view, r.id)}</b>
            <div><span>{r.place}º</span><small>{view.mode === 'livre' || view.mode === 'duelo' ? rankValue(view, r) : `média ${formatScore(r.value)}`}</small></div>
          </li>
        ))}
      </ol>
      <ul className="awards">
        {view.awards.map((w) => (
          <li key={w.title}><span aria-hidden="true">{w.emoji}</span><p><b>{w.title}</b>{nameOf(view, w.id)} <small>{w.detail}</small></p></li>
        ))}
      </ul>
    </div>
  );
}
