import { useEffect, useRef, useState } from 'react';
import type { Link } from '../link.ts';
import { useLink, useToasts } from '../link.ts';
import { Transport } from '../admin.tsx';
import { Toasts, cx, nameOf } from '../ui.tsx';
import { Player } from './Player.tsx';
import { box } from './parts.tsx';
import type { LedLine } from './parts.tsx';
import { Calling, Lobby, PodiumScene, ResultScene, Singing, VotingScene } from './scenes.tsx';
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
  const [hint, setHint] = useState<string | null>(null);
  const note = useNote(link, view);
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

  const common = { link, view, note };
  return (
    <div className="tv">
      <div className="yard">
        <div className="scene" key={`${phase}-${stage?.id}`}>
          {phase === 'lobby' && <Lobby {...common} openSettings={() => setSettings(true)} />}
          {phase === 'calling' && stage && <Calling {...common} stage={stage} />}
          {singing && <Singing {...common} stage={stage} hint={hint} />}
          {phase === 'voting' && stage && <VotingScene {...common} stage={stage} />}
          {phase === 'result' && stage && <ResultScene {...common} stage={stage} />}
          {phase === 'podium' && <PodiumScene {...common} />}
        </div>
        <div className={cx('screen', !singing && 'off')} style={box(12, 16, 320, 180)} inert={!singing}>
          <Player stage={stage} active={singing && unlocked} volume={view.volume} send={link.send} onHint={setHint} />
        </div>
      </div>
      <ControlBar link={link} view={view} open={settings} toggle={() => setSettings(!settings)} />
      {settings && <SettingsPanel link={link} view={view} close={() => setSettings(false)} />}
      {view.started && !unlocked && (
        <button className="unlock vhs"><b className="tape">Clique para continuar a festa</b><span>O navegador só libera o som depois de um clique.</span></button>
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

/** O recado mais novo fica um tempo no letreiro. */
function useNote(link: Link, view: View): LedLine | null {
  const [note, setNote] = useState<LedLine | null>(null);
  const names = useRef(view);
  names.current = view;
  useEffect(() => {
    let t = 0;
    const off = link.onFx((fx) => {
      if (fx.t !== 'note') return;
      setNote({ text: `${nameOf(names.current, fx.by)}: "${fx.text}"`, hot: true });
      clearTimeout(t);
      t = window.setTimeout(() => setNote(null), 10_000 + fx.text.length * 60);
    });
    return () => {
      clearTimeout(t);
      off();
    };
  }, [link]);
  return note;
}
