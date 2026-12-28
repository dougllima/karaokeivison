import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { WebSocket } from 'ws';
import { createApp } from '../server/app.ts';
import type { AppOptions } from '../server/app.ts';
import { UserError } from '../server/party.ts';
import { idFromLink } from '../server/youtube.ts';
import { randomLook } from '../shared/game.ts';
import type { ClientMsg, Mode, ServerMsg, View } from '../shared/game.ts';

const dir = mkdtempSync(join(tmpdir(), 'karaoke-'));
// Um teste que falha no meio não pode deixar servidor aberto: o processo nunca terminaria.
type App = Awaited<ReturnType<typeof createApp>>;
const open = new Set<App>();
after(async () => {
  await Promise.all([...open].map((app) => app.close()));
  rmSync(dir, { recursive: true, force: true });
});

const youtube: AppOptions['youtube'] = {
  search: async (q) => {
    if (q === 'quebra') throw new UserError('A busca falhou.');
    return [{ id: 'aaaaaaaaaaa', title: q, author: 'Canal', sec: 100 }];
  },
  resolve: async (id) => ({ id, title: `Música ${id}`, author: 'Canal', sec: 100 }),
};
// A votação acaba quando todos votam; o prazo folgado só evita falha com a máquina ocupada.
const TIMINGS = { vote: 8000, voteMin: 150, result: 80, applause: 80 };
async function boot(extra: Partial<AppOptions> = {}): Promise<App> {
  const app = await createApp({ port: 0, root: dir, youtube, timings: TIMINGS, ...extra });
  const close = app.close.bind(app);
  app.close = async () => {
    open.delete(app);
    await close();
  };
  open.add(app);
  return app;
}

class Bot {
  view: View | null = null;
  token: string | null = null;
  msgs: ServerMsg[] = [];
  ws!: WebSocket;
  private port: number;
  constructor(port: number) {
    this.port = port;
  }
  async open(hello: ClientMsg, headers: Record<string, string> = {}) {
    this.view = null;
    this.ws = new WebSocket(`ws://127.0.0.1:${this.port}/ws`, { headers });
    this.ws.on('message', (raw) => {
      const m = JSON.parse(String(raw)) as ServerMsg;
      this.msgs.push(m);
      if (m.t === 'state') this.view = m.state;
      if (m.t === 'token') this.token = m.token;
    });
    await new Promise((ok, fail) => this.ws.once('open', ok).once('error', fail));
    this.send(hello);
    return this;
  }
  tv() {
    return this.open({ t: 'hello', role: 'tv', key: null });
  }
  async player(name: string) {
    await this.open({ t: 'hello', role: 'player', token: this.token });
    if (!this.token) this.send({ t: 'join', name, look: randomLook() });
    await this.until((v) => !!v.me);
    return this;
  }
  send(m: ClientMsg) {
    this.ws.send(JSON.stringify(m));
  }
  get id() {
    return this.view!.me!.id;
  }
  async until(ok: (v: View) => boolean, what = ok.toString()) {
    const limit = Date.now() + 10_000;
    while (!(this.view && ok(this.view))) {
      if (Date.now() > limit) throw new Error(`esperando ${what}; fase ${this.view?.phase}`);
      await new Promise((r) => setTimeout(r, 5));
    }
    return this.view;
  }
  async drop() {
    const closed = new Promise((r) => this.ws.once('close', r));
    this.ws.terminate();
    await closed;
  }
}

let vid = 0;
const nextVideo = () => `bot${String(++vid).padStart(8, '0')}`;

describe('partida inteira', { concurrency: true }, () => {
for (const mode of ['livre', 'calouros', 'duelo', 'times', 'roleta'] as Mode[]) {
  test(`bots jogam uma partida inteira: ${mode}`, async () => {
    const app = await boot();
    const tv = await new Bot(app.port).tv();
    const bots = await Promise.all(['Ana', 'Bia', 'Caio', 'Duda', 'Edu'].map((n) => new Bot(app.port).player(n)));
    tv.send({ t: 'mode', mode });
    await tv.until((v) => v.mode === mode);
    for (const b of bots) b.send({ t: 'add', videoId: nextVideo(), partner: null });
    await tv.until((v) => v.queueSize === 5);
    tv.send({ t: 'start' });
    let prev = '';
    for (let round = 0; round < 5; round++) {
      const v = await tv.until((x) => x.phase === 'calling' && x.stage!.id !== prev, 'próxima chamada');
      const s = v.stage!;
      prev = s.id;
      assert.equal(s.singers.length, mode === 'duelo' ? 2 : 1);
      const singer = bots.find((b) => b.id === s.singers[0])!;
      const crowd = bots.filter((b) => !s.singers.includes(b.id));
      if (s.options.length) crowd.forEach((b) => b.send({ t: 'challenge', index: 1 }));
      await singer.until((x) => x.stage?.id === s.id);
      singer.send({ t: 'ready' });
      await tv.until((x) => x.phase === 'singing');
      crowd[0].send({ t: 'react', emoji: '🔥' });
      tv.send({ t: 'tv:pos', id: s.id, sec: 25, turn: 1 });
      tv.send({ t: 'tv:ended', id: s.id });
      if (mode !== 'livre') {
        await crowd[0].until((x) => x.phase === 'voting');
        // Um celular cai no meio da votação, volta e o voto continua lá.
        crowd[1].send({ t: 'vote', vote: mode === 'duelo' ? { pick: s.singers[0] } : { score: 4 } });
        await tv.until((x) => x.stage!.voted.includes(crowd[1].id));
        const id = crowd[1].id;
        await crowd[1].drop();
        await crowd[1].player('ignorado');
        assert.equal(crowd[1].id, id);
        assert.ok(crowd[1].view!.me!.vote);
        for (const b of crowd) b.send({ t: 'vote', vote: mode === 'duelo' ? { pick: s.singers[0] } : { score: 7 + round % 3 } });
      }
      const r = (await tv.until((x) => x.phase === 'result')).stage!.result!;
      if (mode === 'livre') assert.equal(r.applause, 1);
      else if (mode === 'duelo') assert.equal(r.duel!.winner, s.singers[0]);
      else assert.equal(r.score, 7 + (round % 3));
    }
    await tv.until((v) => v.phase === 'lobby');
    tv.send({ t: 'podium' });
    const end = await tv.until((v) => v.phase === 'podium');
    assert.equal(end.players.length, 5, 'reconectar não duplica ninguém');
    assert.equal(end.songsPlayed, 5);
    assert.ok(end.ranking.length > 0 && end.awards.length > 0);
    await app.close();
  });
}
});

test('servidor cai no meio da votação e a festa continua de onde parou', async () => {
  const dataFile = join(dir, 'festa.json');
  const timings = { ...TIMINGS, vote: 1200 };
  const app = await boot({ dataFile, timings });
  const tv = await new Bot(app.port).tv();
  const ana = await new Bot(app.port).player('Ana');
  const bia = await new Bot(app.port).player('Bia');
  await new Bot(app.port).player('Caio');
  ana.send({ t: 'add', videoId: nextVideo(), partner: null });
  await tv.until((v) => v.queueSize === 1);
  tv.send({ t: 'start' });
  tv.send({ t: 'ready' });
  await tv.until((v) => v.phase === 'singing');
  tv.send({ t: 'finish' });
  await bia.until((v) => v.phase === 'voting');
  bia.send({ t: 'vote', vote: { score: 9 } });
  await tv.until((v) => v.stage!.voted.length === 1);
  await app.close();

  const again = await boot({ dataFile, timings });
  const back = new Bot(again.port);
  back.token = ana.token;
  await back.player('ignorado');
  assert.equal(back.view!.players.length, 3);
  await back.until((v) => v.songsPlayed === 1);
  assert.equal(back.view!.ranking[0].value, 9);
  await again.close();
});

test('TV: a mais nova assume, chave errada é barrada, origem estranha é recusada', async () => {
  const app = await boot();
  const one = await new Bot(app.port).tv();
  await one.until((v) => !!v.tv);
  const two = await new Bot(app.port).tv();
  await two.until((v) => v.tvOnline && !!v.tv!.ip);
  assert.ok(one.msgs.some((m) => m.t === 'bye' && m.reason === 'replaced'));
  await assert.rejects(new Bot(app.port).open({ t: 'hello', role: 'tv', key: null }, { origin: 'https://site-malvado.com' }));
  const p = await new Bot(app.port).player('Ana');
  assert.equal(p.view!.tv, null, 'senha do Wi-Fi não vai para os celulares');
  p.ws.send('isso não é json');
  p.ws.send('null');
  p.send({ t: 'vote', vote: { score: 5 } });
  await p.until(() => p.msgs.some((m) => m.t === 'toast'));
  tvKick(two, p);
  await p.until(() => p.msgs.some((m) => m.t === 'bye'));
  await app.close();
});
const tvKick = (tv: Bot, p: Bot) => tv.send({ t: 'kick', id: p.id });

test('busca devolve erro legível quando o YouTube falha', async () => {
  const app = await boot();
  const get = async (q: string) => {
    const r = await fetch(`http://127.0.0.1:${app.port}/api/search?q=${q}`);
    return [r.status, await r.json()];
  };
  assert.deepEqual(await get('quebra'), [502, { error: 'A busca falhou.' }]);
  assert.equal(((await get('oi'))[1] as { videos: unknown[] }).videos.length, 1);
  await app.close();
});

test('reconhece links do YouTube', () => {
  for (const link of ['https://youtu.be/tfhwXKd1W_o?si=x', 'https://www.youtube.com/watch?v=tfhwXKd1W_o&t=3', 'https://m.youtube.com/watch?app=desktop&v=tfhwXKd1W_o',
    'olha https://youtube.com/shorts/tfhwXKd1W_o'])
    assert.equal(idFromLink(link), 'tfhwXKd1W_o', link);
  for (const no of ['evidências', 'https://youtube.com/@canal', 'https://vimeo.com/123']) assert.equal(idFromLink(no), null);
});
