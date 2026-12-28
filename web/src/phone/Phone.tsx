import { useEffect, useRef, useState } from 'react';
import { NAME_MAX, cleanTitle, randomLook, thumb } from '../../../shared/game.ts';
import type { ClientMsg, View } from '../../../shared/game.ts';
import { Confirm, ModePicker, PeopleAdmin, SettingsForm, Transport } from '../admin.tsx';
import { useLink, useToasts } from '../link.ts';
import type { Link } from '../link.ts';
import { Face, Icon, Ranking, TeamScore, Toasts, cx, listNames, modeName, nameOf, playerOf, useRevealed } from '../ui.tsx';
import { LookEditor, LookPreview } from './LookEditor.tsx';
import { Search } from './Search.tsx';
import { StageTab } from './StageTab.tsx';

type Tab = 'palco' | 'musicas' | 'fila' | 'galera' | 'comando';
const TABS: [Tab, string][] = [['palco', 'Palco'], ['musicas', 'Cantar'], ['fila', 'Fila'], ['galera', 'Galera'], ['comando', 'Comando']];

export function Phone({ link }: { link: Link }) {
  const { view, status } = useLink(link);
  const toasts = useToasts(link);
  return (
    <>
      {status === 'kicked' ? (
        <main className="gate">
          <h1 className="brand big">Karaokeivison</h1>
          <p>Você saiu desta festa.</p>
          <button className="btn primary" onClick={() => location.reload()}>Entrar de novo</button>
        </main>
      ) : status === 'stranger' ? <Join link={link} />
        : view?.me ? <Party link={link} view={view} offline={status !== 'open'} />
        : <main className="gate"><h1 className="brand big">Karaokeivison</h1><p>Procurando a festa…</p></main>}
      <Toasts list={toasts} />
    </>
  );
}

function Join({ link }: { link: Link }) {
  const [name, setName] = useState('');
  const [look, setLook] = useState(() => randomLook());
  return (
    <main className="gate">
      <h1 className="brand big">Karaokeivison</h1>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); link.send({ t: 'join', name, look }); }}>
        <LookPreview name={name} look={look} onChange={setLook} />
        <label className="field">
          <span>Como te chamam?</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={NAME_MAX} autoComplete="nickname" placeholder="Nome ou apelido" required />
        </label>
        <details>
          <summary>Montar o boneco peça por peça</summary>
          <LookEditor name={name} look={look} onChange={setLook} />
        </details>
        <button className="btn red big send" disabled={!name.trim()}>Entrar na festa</button>
      </form>
      {location.hostname === 'localhost' && <a className="muted" href="/tv">Este é o PC ligado na TV? Abrir a tela da TV</a>}
    </main>
  );
}

function Party({ link, view, offline }: { link: Link; view: View; offline: boolean }) {
  const [tab, setTab] = useState<Tab>('palco');
  const [editing, setEditing] = useState(false);
  const me = playerOf(view, view.me!.id)!;
  const { phase, stage } = view;
  const onStage = !!stage?.singers.includes(me.id);

  // Puxa a pessoa para a tela certa quando dependem dela.
  const needed = (phase === 'calling' && onStage) || (phase === 'voting' && !onStage) ? `${stage!.id}-${phase}` : null;
  const last = useRef<string | null>(null);
  useEffect(() => {
    if (needed && needed !== last.current) {
      setTab('palco');
      setEditing(false);
      navigator.vibrate?.([120, 60, 120]);
    }
    last.current = needed;
  }, [needed]);
  // Com chaves: no Chrome recente scrollTo devolve uma Promise, e o React a chamaria como limpeza.
  useEffect(() => { window.scrollTo(0, 0); }, [tab]);

  const tabs = TABS.filter(([t]) => t !== 'comando' || me.cohost);
  const current = tab === 'comando' && !me.cohost ? 'palco' : tab;
  const revealed = useRevealed(view);
  // Na hora de votar o teclado de notas ocupa a tela; as abas voltam depois do voto.
  const mustVote = phase === 'voting' && !onStage && !view.me!.vote && current === 'palco' && !editing;
  return (
    <div className="phone">
      <header className="top">
        <span className="brand">Karaokeivison</span>
        <button className="me" onClick={() => setEditing(!editing)} aria-expanded={editing} aria-label={`Seu boneco: ${me.name}`}>
          <Face player={me} /><span>{me.name}</span>
        </button>
        <i className={cx('ir', !offline && view.tvOnline && 'on')} aria-hidden="true" />
      </header>
      {offline ? <p className="strip bad">Sem conexão. Voltando para a festa…</p>
        : !view.tvOnline && <p className="strip bad">A TV caiu. Confira o PC.</p>}

      <main>
        {editing && <Profile link={link} view={view} close={() => setEditing(false)} />}
        {!editing && current === 'palco' && <StageTab link={link} view={view} goSearch={() => setTab('musicas')} />}
        {/* Fica montada para não perder a busca quando a votação puxa a pessoa para o palco. */}
        <div hidden={editing || current !== 'musicas'}><Search link={link} view={view} done={() => setTab('fila')} /></div>
        {!editing && current === 'fila' && <Queue view={view} send={link.send} goSearch={() => setTab('musicas')} admin={me.cohost} />}
        {!editing && current === 'galera' && (
          <>
            <h2>{modeName(view)}</h2>
            {revealed ? <><TeamScore view={view} /><Ranking view={view} /></> : <p>Somando as placas...</p>}
            <h2>Quem está na festa</h2>
            <ul className="crowd">
              {view.players.map((p) => <li key={p.id} className={cx(!p.online && 'offline')}><Face player={p} /> {p.name}</li>)}
            </ul>
          </>
        )}
        {!editing && current === 'comando' && <Command view={view} send={link.send} />}
      </main>

      {!mustVote && <nav className="tabs" aria-label="Seções">
        {tabs.map(([t, label]) => (
          <button key={t} aria-current={t === current && !editing ? 'page' : undefined} onClick={() => { setTab(t); setEditing(false); }}>
            <Icon id={t} />{label}
          </button>
        ))}
      </nav>}
    </div>
  );
}

function Profile({ link, view, close }: { link: Link; view: View; close: () => void }) {
  const me = playerOf(view, view.me!.id)!;
  const [name, setName] = useState(me.name);
  const [look, setLook] = useState(me.look);
  const [onlyWatch, setOnlyWatch] = useState(me.onlyWatch);
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); link.send({ t: 'profile', name, look, onlyWatch }); close(); }}>
      <LookPreview name={name} look={look} onChange={setLook} />
      <label className="field"><span>Nome ou apelido</span>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={NAME_MAX} required />
      </label>
      <LookEditor name={name} look={look} onChange={setLook} />
      <label className="toggle">
        <input type="checkbox" role="switch" checked={onlyWatch} onChange={(e) => setOnlyWatch(e.target.checked)} />
        <span><b>Só plateia</b><small>A roleta e o duelo nunca vão te sortear.</small></span>
      </label>
      <div className="send two">
        <button type="button" className="btn big" onClick={close}>Cancelar</button>
        <button className="btn red big">Salvar</button>
      </div>
    </form>
  );
}

function Queue({ view, send, goSearch, admin }: { view: View; send: (m: ClientMsg) => void; goSearch: () => void; admin: boolean }) {
  const pot = view.mode === 'roleta';
  return (
    <div className="stack">
      <h2>{pot ? 'O pote' : 'Próximas'}</h2>
      {pot && <p>{view.queueSize === 1 ? 'Tem 1 música' : `São ${view.queueSize} músicas`} no pote. Você só vê as suas.</p>}
      {!view.queue.length && <p className="muted">{pot ? 'Você ainda não jogou nenhuma música.' : 'A fila está vazia.'}</p>}
      <ol className="queue">
        {view.queue.map((e, i) => (
          <li key={e.id}>
            {!pot && <span className="place">{i + 1}</span>}
            <img src={thumb(e.video.id)} alt="" loading="lazy" />
            <span className="grow">
              <b>{cleanTitle(e.video.title)}</b>
              <small>{e.partner ? listNames(view, [e.by, e.partner], view.mode === 'duelo' ? ' × ' : ' e ') : nameOf(view, e.by)}</small>
              <span className="row-actions">
                {admin && !pot && i > 0 && <button className="link" onClick={() => send({ t: 'bump', entryId: e.id })}>Furar fila</button>}
                {(admin || e.by === view.me!.id) && <button className="link" onClick={() => send({ t: 'remove', entryId: e.id })}>Tirar</button>}
              </span>
            </span>
          </li>
        ))}
      </ol>
      <button className="btn red big" onClick={goSearch}>{pot ? 'Jogar música no pote' : 'Escolher música'}</button>
    </div>
  );
}

function Command({ view, send }: { view: View; send: (m: ClientMsg) => void }) {
  return (
    <div className="stack">
      <h2>Agora</h2>
      <Transport view={view} send={send} />
      <h2>Modo de jogo</h2>
      <ModePicker view={view} send={send} />
      {view.mode === 'times' && <button className="btn" onClick={() => send({ t: 'shuffle' })}>Sortear os times de novo</button>}
      <h2>Regras</h2>
      <SettingsForm view={view} send={send} />
      <h2>Pessoas</h2>
      <PeopleAdmin view={view} send={send} />
      {view.songsPlayed > 0 && view.phase !== 'podium' && (
        <Confirm label="Ir para o pódio" ask="Encerrar a partida e mostrar o pódio?" onYes={() => send({ t: 'podium' })} className="big" />
      )}
    </div>
  );
}
