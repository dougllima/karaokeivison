import { useEffect, useState, useSyncExternalStore } from 'react';
import type { ClientMsg, ServerMsg, View } from '../../shared/game.ts';

export type Status = 'connecting' | 'open' | 'stranger' | 'kicked' | 'replaced' | 'not-host';
type Fx = Extract<ServerMsg, { t: 'react' | 'note' | 'toast' }>;

const TOKEN = 'karaokeivison-token';

/** Conexão com o servidor. Celular bloqueia a tela o tempo todo, então cair e voltar é o caso normal. */
export class Link {
  view: View | null = null;
  status: Status = 'connecting';
  /** Diferença entre o relógio do servidor e o deste aparelho. */
  clock = 0;
  private role: 'tv' | 'player';
  private ws: WebSocket | null = null;
  private retry = 0;
  private timer = 0;
  private lastHeard = 0;
  private snapshot = { view: this.view, status: this.status };
  private subs = new Set<() => void>();
  private fxSubs = new Set<(fx: Fx) => void>();

  constructor(role: 'tv' | 'player') {
    this.role = role;
    this.connect();
    const wake = () => document.visibilityState === 'visible' && this.check();
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    window.addEventListener('pageshow', wake);
    setInterval(() => document.visibilityState === 'visible' && this.check(), 8000);
  }

  subscribe = (fn: () => void) => {
    this.subs.add(fn);
    return () => void this.subs.delete(fn);
  };
  getSnapshot = () => this.snapshot;
  onFx(fn: (fx: Fx) => void) {
    this.fxSubs.add(fn);
    return () => void this.fxSubs.delete(fn);
  }

  send = (msg: ClientMsg) => {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
    else this.emitFx({ t: 'toast', text: 'Sem conexão. Tentando voltar para a festa…', bad: true });
  };

  private emitFx(fx: Fx) {
    for (const fn of this.fxSubs) fn(fx);
  }
  private emit() {
    this.snapshot = { view: this.view, status: this.status };
    for (const fn of this.subs) fn();
  }
  private get finished() {
    return this.status === 'replaced' || this.status === 'not-host' || this.status === 'kicked';
  }

  /** Depois de desbloquear, o iOS pode manter um socket morto que ainda se diz aberto. */
  private check() {
    if (this.finished) return;
    if (this.ws?.readyState !== WebSocket.OPEN) {
      if (this.ws?.readyState !== WebSocket.CONNECTING) this.connect();
      return;
    }
    const ws = this.ws;
    const asked = Date.now();
    ws.send('{"t":"ping"}');
    setTimeout(() => {
      if (this.ws === ws && this.lastHeard < asked) this.connect();
    }, 2500);
  }

  private connect() {
    clearTimeout(this.timer);
    if (this.ws) {
      this.ws.onclose = this.ws.onmessage = null;
      this.ws.close();
    }
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    this.ws = ws;
    ws.onopen = () => {
      this.retry = 0;
      const hello: ClientMsg = this.role === 'tv'
        ? { t: 'hello', role: 'tv', key: new URLSearchParams(location.search).get('k') }
        : { t: 'hello', role: 'player', token: localStorage.getItem(TOKEN) };
      ws.send(JSON.stringify(hello));
    };
    ws.onmessage = (e) => {
      this.lastHeard = Date.now();
      this.receive(JSON.parse(e.data) as ServerMsg);
    };
    ws.onclose = () => {
      if (this.finished) return;
      this.status = 'connecting';
      this.emit();
      this.timer = window.setTimeout(() => this.connect(), Math.min(4000, 400 * 2 ** this.retry++));
    };
  }

  private receive(msg: ServerMsg) {
    switch (msg.t) {
      case 'state':
        this.view = msg.state;
        this.clock = msg.state.now - Date.now();
        this.status = 'open';
        return this.emit();
      case 'stranger':
        this.status = 'stranger';
        return this.emit();
      case 'token':
        return localStorage.setItem(TOKEN, msg.token);
      case 'bye':
        this.status = msg.reason;
        if (msg.reason === 'kicked') localStorage.removeItem(TOKEN);
        return this.emit();
      case 'toast':
      case 'react':
      case 'note':
        return this.emitFx(msg);
    }
  }
}

export const useLink = (link: Link) => useSyncExternalStore(link.subscribe, link.getSnapshot);

/** Segundos que faltam, no relógio do servidor. */
export function useCountdown(link: Link, deadline: number | null) {
  const left = () => (deadline === null ? 0 : Math.max(0, Math.ceil((deadline - Date.now() - link.clock) / 1000)));
  const [sec, setSec] = useState(left);
  useEffect(() => {
    setSec(left());
    if (deadline === null) return;
    const t = setInterval(() => setSec(left()), 200);
    return () => clearInterval(t);
  }, [deadline]);
  return sec;
}

export interface Toast { id: number; text: string; bad: boolean }
export function useToasts(link: Link) {
  const [list, setList] = useState<Toast[]>([]);
  useEffect(() => link.onFx((fx) => {
    if (fx.t !== 'toast') return;
    const id = Math.random();
    setList((l) => [...l.filter((t) => t.text !== fx.text).slice(-2), { id, text: fx.text, bad: fx.bad }]);
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), fx.bad ? 6000 : 3000);
  }), [link]);
  return list;
}
