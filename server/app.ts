import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';
import sirv from 'sirv';
import { WebSocket, WebSocketServer } from 'ws';
import { NOTE_MAX } from '../shared/game.ts';
import type { ClientMsg, ServerMsg, Video } from '../shared/game.ts';
import { defaultIp, isLoopback, listIps } from './net.ts';
import { Party, UserError } from './party.ts';
import type { Actor, Timings } from './party.ts';
import { loadParty, saveParty } from './store.ts';
import type { YouTube } from './youtube.ts';

export interface AppOptions {
  port: number;
  root: string;
  youtube: YouTube;
  dataFile?: string;
  timings?: Partial<Timings>;
  dev?: boolean;
}

interface Conn {
  ws: WebSocket;
  actor: Actor | null;
  local: boolean;
  alive: boolean;
  lastReact: number[];
  lastNote: number;
}

export async function createApp(opts: AppOptions) {
  const { root, youtube, dataFile } = opts;
  const party = new Party({ data: dataFile ? loadParty(dataFile, Date.now()) : undefined, timings: opts.timings });
  party.now = Date.now();
  /** Para abrir a TV em outro aparelho que não o PC do servidor. */
  const tvKey = randomBytes(4).toString('hex');
  const autoIp = await defaultIp();
  const conns = new Set<Conn>();
  let port = opts.port;

  // ---------- páginas e busca ----------

  const json = (res: ServerResponse, status: number, body: unknown) => {
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(JSON.stringify(body));
  };
  const pages = await createPages(root, !!opts.dev);

  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://x');
    if (url.pathname === '/api/ping') return json(res, 200, { app: 'karaokeivison' });
    if (url.pathname === '/api/search') {
      const q = (url.searchParams.get('q') ?? '').trim().slice(0, 200);
      if (!q) return json(res, 200, { videos: [] });
      try {
        const videos = await youtube.search(q, url.searchParams.get('karaoke') !== '0');
        return json(res, 200, { videos: videos.filter((v) => !party.data.blocked.includes(v.id)) });
      } catch (err) {
        return json(res, 502, { error: errorText(err) });
      }
    }
    pages.handle(req, res);
  });

  // ---------- tempo real ----------

  const wss = new WebSocketServer({ noServer: true, maxPayload: 8 * 1024 });
  server.on('upgrade', (req, socket, head) => {
    // O HMR do Vite usa o mesmo servidor.
    if (new URL(req.url ?? '/', 'http://x').pathname !== '/ws') {
      if (!opts.dev) socket.destroy();
      return;
    }
    // Sem isso, qualquer site aberto no PC poderia comandar a festa.
    const origin = req.headers.origin;
    if (origin && URL.parse(origin)?.host !== req.headers.host) return void socket.destroy();
    wss.handleUpgrade(req, socket, head, (ws) => onConnect(ws, req));
  });

  const send = (c: Conn, msg: ServerMsg) => {
    if (c.ws.readyState === WebSocket.OPEN) c.ws.send(JSON.stringify(msg));
  };
  const isTv = (c: Conn) => c.actor?.kind === 'tv';
  const connsOf = (id: string) => [...conns].filter((c) => c.actor?.kind === 'player' && c.actor.id === id);
  const toTv = (msg: ServerMsg) => [...conns].filter(isTv).forEach((c) => send(c, msg));

  party.onToast = (to, text, bad) => {
    const msg: ServerMsg = { t: 'toast', text, bad };
    if (to === 'tv') toTv(msg);
    else connsOf(to).forEach((c) => send(c, msg));
  };

  const tvInfo = () => {
    const ips = listIps();
    const chosen = party.data.ip && ips.some((i) => i.ip === party.data.ip) ? party.data.ip : null;
    return { ip: chosen ?? autoIp ?? ips[0]?.ip ?? 'localhost', ips, port, wifi: party.data.wifi };
  };

  let dirty = false;
  const changed = () => {
    if (dirty) return;
    dirty = true;
    setTimeout(broadcast, 25);
  };
  function broadcast() {
    dirty = false;
    party.now = Date.now();
    for (const c of conns) {
      if (!c.actor) continue;
      if (c.actor.kind === 'player' && !party.data.players.some((p) => p.id === (c.actor as { id: string }).id && !p.gone)) {
        send(c, { t: 'bye', reason: 'kicked' });
        c.actor = null;
        c.ws.close();
        continue;
      }
      send(c, { t: 'state', state: party.view(c.actor, isTv(c) ? tvInfo() : null) });
    }
    if (dataFile) {
      try {
        saveParty(dataFile, party.data, Date.now());
      } catch (err) {
        console.error('[dados] não consegui salvar:', errorText(err));
      }
    }
  }

  function onConnect(ws: WebSocket, req: IncomingMessage) {
    const c: Conn = { ws, actor: null, local: isLoopback(req.socket.remoteAddress), alive: true, lastReact: [], lastNote: 0 };
    conns.add(c);
    ws.on('pong', () => (c.alive = true));
    ws.on('error', () => ws.terminate());
    ws.on('close', () => {
      conns.delete(c);
      if (isTv(c)) party.tvOnline = [...conns].some(isTv);
      else if (c.actor?.kind === 'player' && !connsOf(c.actor.id).length) party.setOnline(c.actor.id, false);
      if (c.actor) changed();
    });
    ws.on('message', async (raw) => {
      c.alive = true;
      party.now = Date.now();
      try {
        const msg = parse(String(raw));
        if (msg) await onMessage(c, msg);
      } catch (err) {
        if (!(err instanceof UserError)) console.error('[mensagem]', err);
        send(c, { t: 'toast', text: errorText(err), bad: true });
      }
    });
  }

  const attach = (c: Conn, id: string) => {
    c.actor = { kind: 'player', id };
    party.setOnline(id, true);
    changed();
  };

  async function onMessage(c: Conn, msg: ClientMsg) {
    if (msg.t === 'ping') return send(c, { t: 'pong' });
    if (msg.t === 'hello') {
      if (c.actor) return;
      if (msg.role === 'tv') {
        if (!c.local && msg.key !== tvKey) return send(c, { t: 'bye', reason: 'not-host' });
        // Duas TVs tocariam a música em dobro: a mais nova assume.
        for (const other of [...conns].filter(isTv)) {
          send(other, { t: 'bye', reason: 'replaced' });
          other.actor = null;
          other.ws.close();
        }
        c.actor = { kind: 'tv' };
        party.tvOnline = true;
        return changed();
      }
      const known = party.findByToken(msg.token);
      return known ? attach(c, known.id) : send(c, { t: 'stranger' });
    }
    if (msg.t === 'join') {
      if (c.actor) return;
      const { id, token } = party.join(msg.name, msg.emoji);
      send(c, { t: 'token', token });
      return attach(c, id);
    }
    const actor = c.actor;
    if (!actor) return send(c, { t: 'stranger' });

    if (msg.t === 'add') {
      if (actor.kind !== 'player') return;
      party.assertCanAdd(actor.id);
      const video: Video = await youtube.resolve(String(msg.videoId));
      party.now = Date.now();
      party.add(actor.id, video, msg.partner ?? null);
      send(c, { t: 'toast', text: party.data.mode === 'roleta' ? 'Foi para o pote. Bico calado!' : 'Entrou na fila.', bad: false });
      return changed();
    }
    if (msg.t === 'react') {
      if (actor.kind !== 'player') return;
      const now = Date.now();
      c.lastReact = c.lastReact.filter((t) => now - t < 1000);
      if (c.lastReact.length >= 6) return;
      c.lastReact.push(now);
      if (party.react(actor.id, msg.emoji)) toTv({ t: 'react', emoji: msg.emoji, by: actor.id });
      return;
    }
    if (msg.t === 'note') {
      if (actor.kind !== 'player') return;
      if (Date.now() - c.lastNote < 8000) throw new UserError('Calma, um recado de cada vez.');
      const text = party.note(actor.id, msg.text, NOTE_MAX);
      c.lastNote = Date.now();
      toTv({ t: 'note', text, by: actor.id });
      return send(c, { t: 'toast', text: 'Recado na TV!', bad: false });
    }

    if (msg.t === 'tv:pos') {
      const turn = party.data.stage?.turn;
      party.handle(actor, msg);
      // A posição muda o tempo todo; os celulares só precisam saber da troca de vez.
      if (party.data.stage?.turn !== turn) changed();
      return;
    }
    if (msg.t === 'tv:ip' && !listIps().some((i) => i.ip === msg.ip)) return;
    party.handle(actor, msg);
    changed();
  }

  const ticker = setInterval(() => {
    if (party.tick(Date.now())) changed();
  }, 250);
  const heartbeat = setInterval(() => {
    for (const c of conns) {
      if (!c.alive) c.ws.terminate();
      else {
        c.alive = false;
        c.ws.ping();
      }
    }
  }, 10_000);

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, () => resolve());
  });
  const address = server.address();
  if (address && typeof address === 'object') port = address.port;

  return {
    port,
    tvKey,
    party,
    joinUrl: () => `http://${tvInfo().ip}:${port}`,
    async close() {
      clearInterval(ticker);
      clearInterval(heartbeat);
      if (dataFile) saveParty(dataFile, party.data, Date.now());
      for (const c of conns) c.ws.terminate();
      await pages.close();
      await new Promise((r) => server.close(r));
    },
  };
}

function parse(raw: string): ClientMsg | null {
  try {
    const msg = JSON.parse(raw);
    return msg && typeof msg === 'object' ? msg : null;
  } catch {
    return null;
  }
}

function errorText(err: unknown) {
  return err instanceof UserError ? err.message : 'Deu ruim aqui. Tente de novo.';
}

interface Pages {
  handle(req: IncomingMessage, res: ServerResponse): void;
  close(): Promise<void>;
}

async function createPages(root: string, dev: boolean): Promise<Pages> {
  if (dev) {
    const { createServer: createVite } = await import('vite');
    // Porta própria para o HMR, para não disputar o upgrade com o /ws.
    const vite = await createVite({
      configFile: join(root, 'vite.config.ts'), appType: 'spa', server: { middlewareMode: true, hmr: { port: 24690 }, allowedHosts: true },
    });
    return { handle: (req, res) => vite.middlewares(req, res), close: () => vite.close() };
  }
  const dist = join(root, 'dist');
  if (!existsSync(join(dist, 'index.html'))) {
    return {
      handle: (_req, res) => {
        res.writeHead(503, { 'content-type': 'text/plain; charset=utf-8' });
        res.end('Falta gerar as telas: rode "npm run build".');
      },
      close: async () => {},
    };
  }
  const index = readFileSync(join(dist, 'index.html'));
  const files = sirv(dist, { etag: true });
  return {
    handle: (req, res) =>
      files(req, res, () => {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' });
        res.end(index);
      }),
    close: async () => {},
  };
}
