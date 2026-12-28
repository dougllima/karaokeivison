import { useEffect, useState } from 'react';
import { CHALLENGE_BONUS, MODES, TEAMS, cleanTitle, formatScore, shirtText, thumb } from '../../../shared/game.ts';
import type { StageView, View } from '../../../shared/game.ts';
import { ModePicker } from '../admin.tsx';
import { useCountdown } from '../link.ts';
import type { Link } from '../link.ts';
import { Quintal, still } from '../pixel/Quintal.tsx';
import type { Guest, Star } from '../pixel/Quintal.tsx';
import type { FrontPose } from '../pixel/gente.ts';
import { Icon, Ranking, TeamScore, cx, listNames, modeName, nameOf, playerOf, rankValue, stampList } from '../ui.tsx';
import { Fit, Led, Qr, Vhs, box } from './parts.tsx';
import type { LedLine } from './parts.tsx';
import { sfx } from './sfx.ts';

export const joinUrl = (v: View) => `http://${v.tv?.ip}:${v.tv?.port}`;
const address = (v: View) => joinUrl(v).replace('http://', '');

interface Scene { link: Link; view: View; note: LedLine | null }
interface StageScene extends Scene { stage: StageView }

const guests = (view: View, onStage: string[] = [], sign?: (id: string) => string | undefined): Guest[] =>
  view.players.filter((p) => !onStage.includes(p.id)).map((player) => ({ player, sign: sign?.(player.id) }));

/** Onde fica quem canta: sozinho no meio do palco, ou dois lado a lado com `lead` na frente. */
function onStage(view: View, ids: string[], scene: 'palco' | 'nota', pose: (id: string) => FrontPose, lead?: string): Star[] {
  const [y, one, two] = scene === 'palco' ? [116, [338], [316, 353]] : [86, [97], [78, 114]];
  const spots = ids.length > 1 ? two : one;
  return ids.slice(0, 2)
    .flatMap((id, i) => {
      const player = playerOf(view, id);
      return player ? [{ player, pose: pose(id), x: spots[i], y, dim: !!lead && lead !== id }] : [];
    })
    .sort((a, b) => Number(b.dim) - Number(a.dim));
}

const nextLine = (view: View): LedLine => {
  if (view.mode === 'roleta') return { text: view.queueSize === 1 ? '1 música no pote' : `${view.queueSize} músicas no pote` };
  const e = view.queue[0];
  if (!e) return { text: 'Fila vazia: peçam música pelo celular' };
  return { text: `A seguir: ${e.partner ? listNames(view, [e.by, e.partner], view.mode === 'duelo' ? ' × ' : ' e ') : nameOf(view, e.by)}, ${cleanTitle(e.video.title)}` };
};

// ---------- fora da tela do aparelho: placa, lousa e cartaz ----------

function WoodSign({ title, text }: { title: string; text?: string }) {
  return (
    <div className="sign" style={box(346, 20, 126, 46)}>
      <Fit w={118} h={text ? 23 : 40} max={30} min={8}>{title}</Fit>
      {text && <Fit w={118} h={20} max={15} min={8} className="sub">{text}</Fit>}
    </div>
  );
}

function SmallBoard({ title, text }: { title?: string; text: string }) {
  return (
    <div className="chalk" style={box(352, 79, 114, 32)}>
      {title && <b>{title}</b>}
      <Fit w={114} h={title ? 22 : 32} max={15} min={8} className="left">{text}</Fit>
    </div>
  );
}

function JoinPaper({ view }: { view: View }) {
  return (
    <div className="paper" style={box(416, 122, 58, 71)}>
      <Qr text={joinUrl(view)} label="QR code para entrar na festa" />
      <p>Entre na festa<small>{address(view)}</small></p>
    </div>
  );
}

function Scoreboard({ view }: { view: View }) {
  const rows = view.mode === 'times'
    ? TEAMS.map((t, i) => ({ key: t.name, name: t.name, value: view.teams[i]?.value == null ? '–' : formatScore(view.teams[i].value!) }))
    : view.ranking.slice(0, 3).map((r) => ({ key: r.id, name: `${r.place} ${nameOf(view, r.id)}`, value: rankValue(view, r, true) }));
  return (
    <div className="chalk score" style={box(15, 87, 78, 60)}>
      <b>Placar</b>
      {rows.length ? rows.map((r) => <p key={r.key}><Fit w={56} h={14} max={15} min={7} className="left">{r.name}</Fit><span>{r.value}</span></p>)
        : <Fit w={78} h={40} max={10} className="left">Ninguém cantou ainda.</Fit>}
    </div>
  );
}

// ---------- espera ----------

const wifiCode = (ssid: string, pass: string) => {
  const esc = (s: string) => s.replace(/([\\;,:"])/g, '\\$1');
  return `WIFI:T:${pass ? 'WPA' : 'nopass'};S:${esc(ssid)};${pass ? `P:${esc(pass)};` : ''};`;
};

function Invite({ view }: { view: View }) {
  const wifi = view.tv?.wifi;
  return (
    <div className={cx('invite', wifi && 'two')}>
      {wifi && <figure><Qr text={wifiCode(wifi.ssid, wifi.pass)} label="QR code do Wi-Fi" /><figcaption><b>1. Wi-Fi</b>{wifi.ssid}</figcaption></figure>}
      <figure><Qr text={joinUrl(view)} label="QR code para entrar na festa" /><figcaption><b>{wifi ? '2. Festa' : 'Aponte a câmera'}</b>{address(view)}</figcaption></figure>
      {!wifi && <p>O celular precisa estar no mesmo Wi-Fi do PC.</p>}
    </div>
  );
}

export function Lobby({ link, view, note, openSettings }: Scene & { openSettings: () => void }) {
  const waiting = !view.started;
  const newest = view.players.at(-1);
  const count = view.players.length;
  return (
    <>
      <Quintal scene="palco" link={link} crowd={guests(view, newest ? [newest.id] : [])} stars={newest ? onStage(view, [newest.id], 'palco', () => 'vence') : []} />
      <Vhs at={box(12, 16, 320, 180)} className="lobby">
        <h1 className="tape">{waiting ? 'Karaokeivison' : 'Palco livre!'}</h1>
        <Invite view={view} />
        <div className="menu">
          {waiting ? (
            <>
              <h2>O que vai ser hoje?</h2>
              <ModePicker view={view} send={link.send} />
              <p className="how">{MODES[view.mode].how}</p>
              <div className="lobby-go">
                <button className="btn primary big" onClick={() => link.send({ t: 'start' })}>Começar a festa</button>
                <button className="btn big" onClick={openSettings}>Ajustes</button>
              </div>
            </>
          ) : (
            <>
              <h2>{modeName(view)}</h2>
              <p className="how">{MODES[view.mode].how}</p>
              <TeamScore view={view} />
              {view.songsPlayed > 0 && <Ranking view={view} max={view.mode === 'times' ? 3 : 4} />}
            </>
          )}
        </div>
      </Vhs>
      <Led x={16} y={199} w={250} lines={[note, view.queueSize ? nextLine(view) : { text: 'Peçam música pelo celular' }]} />
      <WoodSign title={newest?.name ?? 'Quem vem?'} text={newest ? 'chegou na festa!' : 'O palco está esperando'} />
      <SmallBoard title={count ? 'Na festa' : undefined} text={count ? `${count} ${count === 1 ? 'pessoa' : 'pessoas'}` : 'Leia o QR para entrar'} />
      <JoinPaper view={view} />
    </>
  );
}

// ---------- chamada ----------

/** Na roleta, os nomes giram antes de parar na vítima. */
function useRoulette(view: View, stage: StageView) {
  const target = stage.singers[0];
  const spin = view.mode === 'roleta' && !still();
  const [shown, setShown] = useState<string | null>(spin ? null : target);
  const [rolling, setRolling] = useState(target);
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
  return { id: shown ?? rolling, landed: shown !== null };
}

export function Calling({ link, view, stage, note }: StageScene) {
  const { id, landed } = useRoulette(view, stage);
  const pot = view.mode === 'roleta';
  const duel = view.mode === 'duelo' && stage.singers.length > 1;
  const ids = pot ? [id] : stage.singers;
  const who = listNames(view, ids, duel ? ' × ' : ' e ');
  const title = cleanTitle(stage.video.title);
  const top = Math.max(...stage.options.map((o) => o.votes));
  return (
    <>
      <Quintal scene="palco" link={link} lively crowd={guests(view, ids)} stars={onStage(view, ids, 'palco', () => 'espera')} />
      <Vhs at={box(12, 16, 320, 180)} className="calling">
        <h2 className="tape">{pot ? (landed ? 'A roleta escolheu' : 'Girando…') : duel ? 'Duelo na churrasqueira' : 'Agora no palco'}</h2>
        <Fit w={300} h={stage.options.length || duel ? 46 : 70} max={58} min={16} className="tape gold">{who}</Fit>
        <div className={cx('call-song', !landed && 'hide')}>
          <img src={thumb(stage.video.id)} alt="" />
          <p><b>{title}</b>{pot && landed && stage.by !== id ? `Culpa de ${nameOf(view, stage.by)}` : stage.video.author}</p>
        </div>
        {stage.options.length > 0 && landed && (
          <ol className="options">
            {stage.options.map((o) => (
              <li key={o.text} className={cx(top > 0 && o.votes === top && 'on')}><span className="grow">{o.text}</span><b>{o.votes}</b></li>
            ))}
          </ol>
        )}
        {duel && <p className="how">Cada um canta 20 segundos e a lousa avisa a troca. No fim, a plateia decide.</p>}
      </Vhs>
      <Led x={16} y={199} w={250} lines={[note, stage.options.length > 0 && landed && { text: 'Votem no desafio pelo celular!', hot: true }, nextLine(view)]} />
      <WoodSign title={who} text={landed ? title : '...'} />
      <SmallBoard title={landed ? (duel ? 'Um dos dois' : 'Pra começar') : undefined} text={landed ? 'Toque em “Tô pronto”' : 'Quem será?'} />
      <JoinPaper view={view} />
    </>
  );
}

// ---------- cantando ----------

/** O vídeo fica por conta do Player, no buraco da tela. Aqui, só o que está em volta. */
export function Singing({ link, view, stage, note, hint }: StageScene & { hint: string | null }) {
  const duel = view.mode === 'duelo' && stage.singers.length > 1;
  const turn = duel ? stage.singers[stage.turn] : undefined;
  const board = duel ? { title: 'Valendo!', text: `Vez de ${nameOf(view, turn!)}` }
    : stage.challenge ? { title: 'Desafio', text: stage.challenge.replace(/^Cantar /, '').replace(/^./, (c) => c.toUpperCase()) }
    : view.mode === 'times' ? { title: 'Time', text: TEAMS[playerOf(view, stage.singers[0])?.team ?? 0].name }
    : { title: modeName(view), text: MODES[view.mode].short };
  return (
    <>
      <Quintal scene="palco" link={link} lively={!stage.paused} crowd={guests(view, stage.singers)}
        stars={onStage(view, stage.singers, 'palco', (id) => (stage.paused || (turn && turn !== id) ? 'espera' : 'canta'), turn)} />
      <Led x={16} y={199} w={250} lines={hint ? [{ text: hint, hot: true }] : note ? [note] : [stage.paused && { text: 'Pausado' }, nextLine(view)]} />
      <WoodSign title={listNames(view, stage.singers, duel ? ' × ' : ' e ')} text={cleanTitle(stage.video.title)} />
      <SmallBoard key={turn} {...board} />
      <JoinPaper view={view} />
    </>
  );
}

// ---------- votação ----------

const SCREEN = box(174, 30, 176, 99);

export function VotingScene({ link, view, stage, note }: StageScene) {
  const left = useCountdown(link, view.deadline);
  useEffect(() => {
    if (left > 0 && left <= 5) sfx.tick();
  }, [left]);
  const duel = view.mode === 'duelo';
  return (
    <>
      <Quintal scene="nota" link={link} crowd={guests(view, stage.singers, (id) => (stage.voted.includes(id) ? '?' : undefined))} stars={onStage(view, stage.singers, 'nota', () => 'espera')} />
      <Vhs at={SCREEN} className="center-screen">
        <h2 className="tape">{duel ? 'Quem mandou melhor?' : 'Quanto vale'}</h2>
        <Fit w={168} h={24} max={24} min={9} className="tape">{listNames(view, stage.singers, duel ? ' × ' : ' e ')}</Fit>
        <p className={cx('tape huge', left <= 5 && 'hurry')}>{left}</p>
      </Vhs>
      <Led x={178} y={132} w={108} lines={[note, { text: 'Peguem os celulares!', hot: true }, { text: `${stage.voted.length} de ${stage.voters} votaram` }]} />
      <Scoreboard view={view} />
    </>
  );
}

// ---------- resultado ----------

const VERDICTS: [min: number, title: string, lines: string[]][] = [
  [9, 'Parabéns', ['Você nasceu pra cantar em churrasco!', 'Larga o emprego e grava um disco!', 'Até o vizinho bateu palma!']],
  [7, 'Muito bem', ['A carne até ficou mais macia!', 'Já dá pra cobrar couvert!', 'Mais um gole e virava dez!']],
  [5, 'Valeu', ['Passou raspando, mas passou!', 'Com mais eco ninguém percebe!', 'O importante é a coragem!']],
  [0, 'Coragem', ['O caramelo saiu de perto!', 'No chuveiro deve ficar bom!', 'A picanha passou do ponto!']],
];
const FREE = ['Isso sim é presença de palco!', 'O churrasco parou pra ver!', 'Bis! Bis! Bis!'];
const pickLine = (list: string[], id: string) => list[parseInt(id.slice(0, 4), 16) % list.length] ?? list[0];

/** Letra que identifica cada duelista na plaquinha. */
function duelSigns(view: View, ids: string[]) {
  const names = ids.map((id) => shirtText(nameOf(view, id), playerOf(view, id)?.look ?? { shirt: '' }));
  const n = names[0]?.[0] === names[1]?.[0] ? 2 : 1;
  return Object.fromEntries(ids.map((id, i) => [id, names[i].slice(0, n)]));
}

export function ResultScene({ link, view, stage, note }: StageScene) {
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
  const winner = r.duel?.winner ?? null;
  const letters = duelSigns(view, stage.singers);
  // Voto secreto: quem votou levanta a placa com "?" e as notas saem só no letreiro.
  const secret = stage.ballots.some((b) => !b.by);
  const signOf = (id: string) => {
    if (secret) return stage.voted.includes(id) ? '?' : undefined;
    const i = stage.ballots.findIndex((b) => b.by === id);
    const b = stage.ballots[i];
    return b && i < shown ? (b.pick ? letters[b.pick] : String(b.score)) : undefined;
  };
  const pose = (id: string): FrontPose => {
    if (!done) return 'espera';
    if (r.duel) return winner === null ? 'espera' : winner === id ? 'vence' : 'perde';
    return r.score !== null && r.score < 5 ? 'perde' : 'vence';
  };
  const [, title, lines] = VERDICTS.find(([min]) => (r.score ?? 0) >= min)!;
  const stamps = stampList(r.stamps);
  const secretScores = stage.ballots.filter((b) => b.score !== undefined).slice(0, shown).map((b) => b.score).join(' ');
  const led: (LedLine | false | null)[] = done
    ? [
      r.challengeDone !== null && { text: r.challengeDone ? `Cumpriu o desafio: +${String(CHALLENGE_BONUS).replace('.', ',')}` : 'O desafio não convenceu', hot: true },
      stamps.length > 0 && { text: stamps.map((s) => s.label + (s.n > 1 ? ` ×${s.n}` : '')).join(', ') },
      secret && !!secretScores && { text: `Notas: ${secretScores}` },
      { text: cleanTitle(stage.video.title) },
    ]
    : [secret && secretScores ? { text: `Notas: ${secretScores}` } : { text: r.duel ? 'E quem venceu foi...' : 'E a nota é...', hot: true }];

  return (
    <>
      <Quintal scene="nota" link={link} lively={done} crowd={guests(view, stage.singers, signOf)} stars={onStage(view, stage.singers, 'nota', pose, done ? winner ?? undefined : undefined)} />
      <Vhs at={SCREEN} className="center-screen">
        {r.duel ? (
          <>
            <Fit w={168} h={20} max={16} min={8} className="tape">{!done ? 'E quem venceu foi…' : winner ? `${nameOf(view, winner)} venceu!` : 'Empate técnico!'}</Fit>
            <p className="tape huge duel">{stage.singers.map((id) => <span key={id} className={cx(done && winner && winner !== id && 'lost')}>{done ? r.duel!.counts[id] : '?'}<small>{nameOf(view, id)}</small></span>)}</p>
          </>
        ) : (
          <>
            <Fit w={168} h={20} max={15} min={8} className="tape">{view.mode === 'livre' ? `Arrasou, ${who}!` : r.score === null ? who : done ? `${title}, ${who}!` : who}</Fit>
            {view.mode === 'livre' ? <p className="tape huge gold drop">{r.applause}</p>
              : r.score === null ? <Fit w={168} h={50} max={34} className="tape gold">Sem nota</Fit>
              : <p key={String(done)} className={cx('tape huge gold', done ? 'drop' : 'wait')}>{done ? formatScore(r.score) : '?'}</p>}
            <Fit w={168} h={14} max={8} min={6} className="tape">
              {view.mode === 'livre' ? (r.applause ? 'reações da galera' : pickLine(FREE, stage.id)) : r.score === null ? 'Ninguém votou a tempo.' : done ? pickLine(lines, stage.id) : 'Rufem os tambores…'}
            </Fit>
          </>
        )}
      </Vhs>
      <Led x={178} y={132} w={108} lines={note ? [note] : led} />
      <Scoreboard view={view} />
    </>
  );
}

// ---------- pódio ----------

const STEPS = [{ x: 206, y: 150, w: 72 }, { x: 146, y: 166, w: 62 }, { x: 276, y: 176, w: 62 }];

export function PodiumScene({ link, view }: Scene) {
  const top = view.ranking.slice(0, 3);
  const [a, b] = view.teams.map((t) => t.value ?? -1);
  const both = view.teams.every((t) => t.value !== null) ? ` ${view.teams.map((t) => formatScore(t.value!)).join(' × ')}` : '';
  const title = view.mode === 'times' ? (a === b ? 'Deu empate!' : `Time ${TEAMS[a > b ? 0 : 1].name} venceu!${both}`) : top[0] ? `${nameOf(view, top[0].id)} venceu a festa!` : 'Fim de festa!';
  const stars = top.flatMap((r, i) => {
    const player = playerOf(view, r.id);
    const s = STEPS[i];
    return player ? [{ player, pose: (i ? 'espera' : 'vence') as FrontPose, x: s.x + Math.round(s.w / 2) - 38, y: s.y - 93 }] : [];
  });
  const awards = (list: View['awards']) => list.map((w) => (
    <li key={w.title}><Icon id={w.emoji} /><p><b>{w.title}</b>{nameOf(view, w.id)}, {w.detail}</p></li>
  ));
  return (
    <>
      <Quintal scene="podio" link={link} lively crowd={guests(view, top.map((r) => r.id))} stars={stars} />
      <h1 className="banner" style={box(120, 27, 240, 26)}><Fit w={236} h={26} max={25} min={10}>{title}</Fit></h1>
      {top.map((r, i) => (
        <div key={r.id} className="step" style={box(STEPS[i].x, STEPS[i].y + 7, STEPS[i].w, 44)}>
          <b>{r.place}º</b>
          <Fit w={STEPS[i].w - 4} h={11} max={10} min={6}>{nameOf(view, r.id)}</Fit>
          <span>{view.mode === 'livre' || view.mode === 'duelo' ? rankValue(view, r) : `média ${formatScore(r.value)}`}</span>
        </div>
      ))}
      <div className="chalk awards" style={box(10, 62, 96, 104)}><b>{view.awards.length ? 'Prêmios' : 'Sem prêmios hoje'}</b><ul>{awards(view.awards.slice(0, 5))}</ul></div>
      <div className="chalk awards" style={box(374, 62, 96, 104)}>
        {view.awards.length > 5 ? <><b>Mais prêmios</b><ul>{awards(view.awards.slice(5, 10))}</ul></> : (
          <><b>Placar</b><ol>{view.ranking.slice(0, 8).map((r) => <li key={r.id}><Fit w={72} h={10} max={10} min={6} className="left">{`${r.place} ${nameOf(view, r.id)}`}</Fit><span>{rankValue(view, r, true)}</span></li>)}</ol></>
        )}
      </div>
    </>
  );
}
