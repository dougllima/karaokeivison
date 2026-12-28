import { useEffect, useRef, useState } from 'react';
import { DUEL_TURN_SEC } from '../../../shared/game.ts';
import type { ClientMsg, StageView } from '../../../shared/game.ts';

interface YTPlayer {
  loadVideoById(o: { videoId: string; startSeconds: number }): void;
  cueVideoById(o: { videoId: string; startSeconds: number }): void;
  playVideo(): void;
  pauseVideo(): void;
  stopVideo(): void;
  setVolume(v: number): void;
  unMute(): void;
  getCurrentTime(): number;
  getIframe(): HTMLIFrameElement;
  destroy(): void;
}
interface YTApi {
  Player: new (el: HTMLElement, o: object) => YTPlayer;
}
declare global {
  interface Window { YT?: YTApi; onYouTubeIframeAPIReady?: () => void }
}

let api: Promise<YTApi> | null = null;
function loadApi() {
  api ??= new Promise<YTApi>((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!);
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => {
      api = null;
      reject(new Error('sem YouTube'));
    };
    document.head.append(s);
  });
  return api;
}

const ENDED = 0, PLAYING = 1;

interface Props { stage: StageView | null; active: boolean; volume: number; send: (m: ClientMsg) => void; onHint: (text: string | null) => void }

/** Um único player para a festa toda: recriar a cada música perde a permissão de tocar com som. */
export function Player({ stage, active, volume, send, onHint }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const current = useRef<string | null>(null);
  /** Vídeo iniciado no meio (F5 na TV); vira nulo depois de uma nova tentativa do zero. */
  const resumed = useRef<string | null>(null);
  const [ready, setReady] = useState(false);
  const [offline, setOffline] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [stuck, setStuck] = useState(false);
  const paused = !!stage?.paused;

  useEffect(() => {
    let dead = false;
    let retry = 0;
    const start = () => loadApi().then((YT) => {
      if (dead || !box.current) return;
      setOffline(false);
      const el = document.createElement('div');
      box.current.replaceChildren(el);
      player.current = new YT.Player(el, {
        width: '100%', height: '100%',
        playerVars: { rel: 0, playsinline: 1, iv_load_policy: 3, fs: 0, origin: location.origin },
        events: {
          onReady: () => !dead && setReady(true),
          onStateChange: (e: { data: number }) => {
            setPlaying(e.data === PLAYING);
            if (e.data === ENDED && current.current) send({ t: 'tv:ended', id: current.current });
          },
          onError: (e: { data: number }) => {
            if (!current.current) return;
            // O YouTube às vezes recusa começar no meio (erro 5): melhor recomeçar do que perder a música.
            if (e.data === 5 && resumed.current) {
              player.current?.loadVideoById({ videoId: resumed.current, startSeconds: 0 });
              resumed.current = null;
              return;
            }
            send({ t: 'tv:error', id: current.current, code: e.data });
          },
        },
      });
    }, () => {
      if (dead) return;
      setOffline(true);
      retry = window.setTimeout(start, 5000);
    });
    void start();
    return () => {
      dead = true;
      clearTimeout(retry);
      player.current?.destroy();
    };
  }, []);

  useEffect(() => {
    const p = player.current;
    if (!ready || !p) return;
    if (active && stage) {
      if (current.current === stage.id) return;
      current.current = stage.id;
      setPlaying(false);
      resumed.current = stage.position > 0 ? stage.video.id : null;
      const what = { videoId: stage.video.id, startSeconds: stage.position };
      p.unMute();
      p.setVolume(volume);
      if (paused) p.cueVideoById(what);
      else p.loadVideoById(what);
    } else if (current.current) {
      current.current = null;
      p.stopVideo();
    }
  }, [ready, active, stage?.id]);

  useEffect(() => {
    if (!ready || !current.current) return;
    if (paused) player.current?.pauseVideo();
    else player.current?.playVideo();
  }, [paused]);
  useEffect(() => {
    if (ready) player.current?.setVolume(volume);
  }, [ready, volume]);

  // Posição para retomar depois de um F5, e a troca de vez no duelo.
  useEffect(() => {
    if (!active || !playing || !stage) return;
    let beat = 0;
    let turn = stage.turn;
    const t = setInterval(() => {
      const sec = player.current?.getCurrentTime() ?? 0;
      const now = (Math.floor(sec / DUEL_TURN_SEC) % 2) as 0 | 1;
      if (now !== turn || ++beat % 5 === 0) send({ t: 'tv:pos', id: stage.id, sec, turn: now });
      turn = now;
    }, 1000);
    return () => clearInterval(t);
  }, [active, playing, stage?.id]);

  useEffect(() => {
    setStuck(false);
    if (!active || playing || paused) return;
    const t = setTimeout(() => setStuck(true), 9000);
    return () => clearTimeout(t);
  }, [active, playing, paused, stage?.id]);

  // O aviso vai para o letreiro: nada pode ficar por cima do vídeo.
  useEffect(() => {
    onHint(!active ? null : offline ? 'Sem acesso ao YouTube. Confira a internet do PC.' : stuck ? 'Não começou? Clique no vídeo ou pule a música.' : null);
  }, [active, offline, stuck]);

  return <div className="screen-box" ref={box} />;
}
