import { useEffect, useRef, useState } from 'react';
import type { Link } from '../link.ts';
import { useLink, useToasts } from '../link.ts';
import { Transport } from '../admin.tsx';
import { Toasts, cx, nameOf } from '../ui.tsx';
import { Player } from './Player.tsx';
import { Calling, Lobby, PodiumScene, ResultScene, SideColumn, VotingScene } from './scenes.tsx';
import { SettingsPanel } from './SettingsPanel.tsx';
import { sfx, unlockAudio } from './sfx.ts';
import type { View } from '../../../shared/game.ts';

export function Tv({ link }: { link: Link }) {
  const { view, status } = useLink(link);
  const toasts = useToasts(link);
  if (status === 'replaced') return <Notice title="A TV foi aberta em outra janela" text="Só uma toca por vez, para a música não sair em dobro." action="Usar esta aqui" />;
  if (status === 'not-host') return <Notice title="Esta tela é só para a TV" text="Abra no PC da festa ou use o endereço com ?k= que aparece na janela preta." />;
  if (!view) return <Notice title="Karaokeivison" text="Procurando o servidor da festa…" />;
  return (
    <>
      <Show link={link} view={view} />
      {status !== 'open' && <p className="tv-offline">O servidor parou. Confira a janela preta no PC.</p>}
      <Toasts list={toasts} />
    </>
  );
}

function Notice({ title, text, action }: { title: string; text: string; action?: string }) {
  return (
    <main className="notice">
      <h1>{title}</h1>
      <p>{text}</p>
      {action && <button className="btn primary big" onClick={() => location.reload()}>{action}</button>}
    </main>
  );
}

function Show({ link, view }: { link: Link; view: View }) {
  const [unlocked, setUnlocked] = useState(false);
  const [settings, setSettings] = useState(false);
  const { phase, stage } = view;
  const singing = phase === 'singing' && !!stage;

  // O navegador só libera som depois de um clique na página.
  useEffect(() => {
    const open = () => {
      unlockAudio();
      setUnlocked(true);
    };
    window.addEventListener('pointerdown', open);
    window.addEventListener('keydown', open);
    return () => {
      window.removeEventListener('pointerdown', open);
      window.removeEventListener('keydown', open);
    };
  }, []);

  useEffect(() => {
    if (!unlocked || !('wakeLock' in navigator)) return;
    const keep = () => document.visibilityState === 'visible' && navigator.wakeLock.request('screen').catch(() => {});
    void keep();
    document.addEventListener('visibilitychange', keep);
    return () => document.removeEventListener('visibilitychange', keep);
  }, [unlocked]);

  useEffect(() => {
    if (phase === 'calling') sfx.call();
    if (phase === 'voting') sfx.vote();
    if (phase === 'podium') sfx.good();
  }, [phase, stage?.id]);

  return (
    <div className="tv">
      <div className={cx('live', !singing && 'off')} inert={!singing}>
        <Player stage={stage} active={singing && unlocked} volume={view.volume} send={link.send} />
        {singing && <SideColumn view={view} stage={stage} />}
      </div>
      {!singing && (
        <div className="scene" key={`${phase}-${stage?.id}`}>
          {phase === 'lobby' && <Lobby link={link} view={view} openSettings={() => setSettings(true)} />}
          {phase === 'calling' && stage && <Calling view={view} stage={stage} />}
          {phase === 'voting' && stage && <VotingScene link={link} view={view} stage={stage} />}
          {phase === 'result' && stage && <ResultScene view={view} stage={stage} />}
          {phase === 'podium' && <PodiumScene view={view} />}
        </div>
      )}
      <Crowd link={link} view={view} />
      <ControlBar link={link} view={view} open={settings} toggle={() => setSettings(!settings)} />
      {settings && <SettingsPanel link={link} view={view} close={() => setSettings(false)} />}
      {view.started && !unlocked && (
        <button className="unlock"><b>Clique para continuar a festa</b><span>O navegador só libera o som depois de um clique.</span></button>
      )}
    </div>
  );
}

/** Barra que aparece quando alguém mexe o mouse. */
function ControlBar({ link, view, open, toggle }: { link: Link; view: View; open: boolean; toggle: () => void }) {
  const [awake, setAwake] = useState(false);
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let t = 0;
    const wake = () => {
      setAwake(true);
      clearTimeout(t);
      t = window.setTimeout(() => setAwake(false), 3500);
    };
    window.addEventListener('mousemove', wake);
    window.addEventListener('keydown', wake);
    return () => {
      clearTimeout(t);
      window.removeEventListener('mousemove', wake);
      window.removeEventListener('keydown', wake);
    };
  }, []);
  const full = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
  return (
    <div ref={bar} className={cx('controlbar', (awake || open) && 'awake')}>
      {view.started && <Transport view={view} send={link.send} />}
      <button className="btn" onClick={toggle}>Ajustes</button>
      <button className="btn" onClick={full}>Tela cheia</button>
    </div>
  );
}

interface Bit { id: number; text: string; x: number }

/** Reações e recados sobem pela coluna direita, sem cobrir o vídeo (regra do player do YouTube). */
function Crowd({ link, view }: { link: Link; view: View }) {
  const [bits, setBits] = useState<Bit[]>([]);
  const [notes, setNotes] = useState<{ id: number; text: string; by: string }[]>([]);
  const names = useRef(view);
  names.current = view;
  useEffect(() => link.onFx((fx) => {
    const id = Math.random();
    if (fx.t === 'react') {
      setBits((b) => [...b.slice(-40), { id, text: fx.emoji, x: Math.random() * 80 }]);
      setTimeout(() => setBits((b) => b.filter((x) => x.id !== id)), 3200);
    }
    if (fx.t === 'note') {
      setNotes((n) => [...n.slice(-2), { id, text: fx.text, by: nameOf(names.current, fx.by) }]);
      setTimeout(() => setNotes((n) => n.filter((x) => x.id !== id)), 9000);
    }
  }), [link]);
  return (
    <div className="crowd-fx" aria-hidden="true">
      {bits.map((b) => <span key={b.id} className="bit" style={{ left: `${b.x}%` }}>{b.text}</span>)}
      <div className="notes">{notes.map((n) => <p key={n.id}><b>{n.by}:</b> {n.text}</p>)}</div>
    </div>
  );
}
