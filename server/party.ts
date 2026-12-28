// A festa: máquina de estados pura. Não conhece rede, relógio nem disco;
// quem usa passa o tempo em `tick(now)` e as mensagens em `handle(...)`.
import { randomBytes } from 'node:crypto';
import {
  CHALLENGE_BONUS, CHALLENGES, LOOK, LOOK_PARTS, MAX_STAMPS, MODES, NAME_MAX, REACTIONS, STAMPS, cleanShirt, formatScore,
} from '../shared/game.ts';
import type {
  Award, ClientMsg, Entry, Look, Mode, Phase, RankRow, Result, Settings, StageView, Video, View, Vote, Wifi,
} from '../shared/game.ts';

/** Erro que pode ser mostrado para quem tocou no botão. */
export class UserError extends Error {}

export interface Timings {
  vote: number;
  /** Tempo mínimo de votação: os celulares costumam estar bloqueados quando a música acaba. */
  voteMin: number;
  result: number;
  applause: number;
  /** Quem sumiu há mais tempo que isso não é sorteado nem esperado na votação. */
  away: number;
}
export const TIMINGS: Timings = {
  vote: 40_000, voteMin: 15_000, result: 16_000, applause: 9_000, away: 15 * 60_000,
};

interface Player {
  id: string;
  token: string;
  name: string;
  look: Look;
  cohost: boolean;
  onlyWatch: boolean;
  team: 0 | 1;
  lastSeen: number;
  gone: boolean;
  reactions: number;
  refusals: number;
}

interface Stage {
  id: string;
  entry: Entry;
  singers: string[];
  refused: string[];
  options: number[];
  challengeVotes: Record<string, number>;
  challenge: string | null;
  votes: Record<string, Vote>;
  votingSince: number;
  paused: boolean;
  position: number;
  turn: 0 | 1;
  applause: number;
  result: Result | null;
}

interface Performance {
  singers: string[];
  result: Result;
  votes: Record<string, Vote>;
}

export interface PartyData {
  version: 1;
  savedAt: number;
  players: Player[];
  queue: Entry[];
  history: Performance[];
  /** Ordem em que cada um cantou pela última vez; base do rodízio. */
  last: Record<string, number>;
  seq: number;
  mode: Mode;
  settings: Settings;
  started: boolean;
  phase: Phase;
  stage: Stage | null;
  deadline: number | null;
  volume: number;
  /** Vídeos que o YouTube recusou tocar fora do site. */
  blocked: string[];
  ip: string | null;
  wifi: Wifi | null;
}

export type Actor = { kind: 'tv' } | { kind: 'player'; id: string };

export function emptyParty(): PartyData {
  return {
    version: 1, savedAt: 0, players: [], queue: [], history: [], last: {}, seq: 0,
    mode: 'calouros',
    settings: { challenges: true, secretVotes: false, fairQueue: true, notes: true, maxPerPerson: 3 },
    started: false, phase: 'lobby', stage: null, deadline: null, volume: 80, blocked: [], ip: null, wifi: null,
  };
}

const uid = (bytes = 5) => randomBytes(bytes).toString('hex');
const avg = (list: number[]) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
const cleanText = (value: unknown, max: number) =>
  Array.from(String(value ?? '').replace(/[\p{Cc}\p{Cf}]/gu, (c) => (c === '\u200d' ? c : ' ')).replace(/\s+/g, ' ').trim())
    .slice(0, max).join('').trim();

/** Aceita só peças que existem. O que faltar sai do id, para cada um continuar com uma cara própria. */
export function cleanLook(raw: Partial<Look> | null | undefined, id: string): Look {
  let seed = [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
  const look = { shirt: cleanShirt(raw?.shirt) } as Look;
  for (const part of LOOK_PARTS) {
    seed = (seed * 16807 + 11) % 2147483647;
    const value = raw?.[part];
    const known = typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < LOOK[part].length;
    look[part] = known ? value : seed % LOOK[part].length;
  }
  return look;
}

export class Party {
  data: PartyData;
  now = 0;
  tvOnline = false;
  private online = new Set<string>();
  private timings: Timings;
  private rng: () => number;
  /** Avisos para mostrar a um jogador (ou à TV) fora do fluxo de resposta. */
  onToast: (to: string | 'tv', text: string, bad: boolean) => void = () => {};

  constructor(opts: { data?: PartyData; timings?: Partial<Timings>; rng?: () => number } = {}) {
    this.data = opts.data ?? emptyParty();
    // Festa salva antes de existirem os bonecos.
    for (const p of this.data.players) p.look = cleanLook(p.look, p.id);
    this.timings = { ...TIMINGS, ...opts.timings };
    this.rng = opts.rng ?? Math.random;
  }

  // ---------- pessoas ----------

  private player(id: string) {
    const p = this.data.players.find((x) => x.id === id && !x.gone);
    if (!p) throw new UserError('Você não está mais nesta festa.');
    return p;
  }
  private get people() {
    return this.data.players.filter((p) => !p.gone);
  }
  private around(p: Player) {
    return this.online.has(p.id) || this.now - p.lastSeen < this.timings.away;
  }
  nameOf(id: string) {
    return this.data.players.find((p) => p.id === id)?.name ?? '?';
  }
  findByToken(token: string | null) {
    return token ? this.people.find((p) => p.token === token) : undefined;
  }
  isAdmin(actor: Actor) {
    return actor.kind === 'tv' || this.player(actor.id).cohost;
  }

  join(name: string, look?: Partial<Look>): { id: string; token: string } {
    if (this.people.length >= 60) throw new UserError('A festa está lotada.');
    const id = uid();
    const player: Player = {
      id, token: uid(16), name: this.freeName(name), look: cleanLook(look, id),
      // Quem chega primeiro costuma ser o dono da casa, longe do PC.
      cohost: this.people.length === 0,
      onlyWatch: false, team: this.smallestTeam(), lastSeen: this.now, gone: false, reactions: 0, refusals: 0,
    };
    this.data.players.push(player);
    this.maybeCall();
    return { id: player.id, token: player.token };
  }

  private freeName(raw: string, ownId?: string) {
    const name = cleanText(raw, NAME_MAX);
    if (!name) throw new UserError('Escreva seu nome ou apelido.');
    if (this.people.some((p) => p.id !== ownId && p.name.toLowerCase() === name.toLowerCase()))
      throw new UserError(`Já tem "${name}" na festa. Use um apelido.`);
    return name;
  }
  private smallestTeam(): 0 | 1 {
    const ones = this.people.filter((p) => p.team === 1).length;
    return ones < this.people.length - ones ? 1 : 0;
  }

  setOnline(id: string, on: boolean) {
    if (on) this.online.add(id);
    else this.online.delete(id);
    const p = this.data.players.find((x) => x.id === id);
    if (p) p.lastSeen = this.now;
    if (on) this.maybeCall();
  }

  private kick(id: string) {
    const p = this.player(id);
    p.gone = true;
    this.online.delete(id);
    this.data.queue = this.data.queue.filter((e) => e.by !== id);
    for (const e of this.data.queue) if (e.partner === id) e.partner = null;
    const s = this.data.stage;
    if (!s) return;
    delete s.votes[id];
    delete s.challengeVotes[id];
    if (s.singers.includes(id) && (this.data.phase === 'calling' || this.data.phase === 'singing')) this.advance();
  }

  // ---------- fila ----------

  /** Checa antes de consultar o YouTube, para responder rápido. */
  assertCanAdd(id: string) {
    this.player(id);
    const mine = this.data.queue.filter((e) => e.by === id).length;
    if (mine >= this.data.settings.maxPerPerson)
      throw new UserError(`Limite de ${this.data.settings.maxPerPerson} músicas por pessoa na fila.`);
  }

  add(id: string, video: Video, partner: string | null) {
    this.assertCanAdd(id);
    if (this.data.blocked.includes(video.id)) throw new UserError('O YouTube não deixa tocar esse vídeo aqui. Tente outra versão.');
    if (this.data.queue.some((e) => e.video.id === video.id)) {
      throw new UserError(this.data.mode === 'roleta' ? 'Alguém já jogou essa no pote.' : 'Essa versão já está na fila.');
    }
    if (partner) {
      const other = this.player(partner);
      if (other.id === id) throw new UserError('Escolha outra pessoa.');
      if (other.onlyWatch) throw new UserError(`${other.name} está só na plateia.`);
      if (this.data.mode === 'times' && other.team !== this.player(id).team)
        throw new UserError('No modo times, a dupla precisa ser do mesmo time.');
    }
    this.data.queue.push({
      id: uid(), video, by: id, partner: this.data.mode === 'roleta' ? null : partner, at: ++this.data.seq, pinned: false,
    });
    this.maybeCall();
  }

  private singersOf(e: Entry) {
    return e.partner ? [e.by, e.partner] : [e.by];
  }

  /** Rodízio: sempre vem quem está há mais tempo sem cantar (e, em times, o time que esperou mais). */
  orderedQueue(): Entry[] {
    const { queue, mode, settings } = this.data;
    const rest = [...queue].sort((a, b) => a.at - b.at);
    const out: Entry[] = [];
    if (mode === 'roleta') return rest;
    const last = new Map(Object.entries(this.data.last));
    let seq = this.data.seq;
    // Quem já foi chamado ao palco conta como se tivesse acabado de cantar.
    if (this.data.phase === 'calling') for (const id of this.data.stage?.singers ?? []) last.set(id, ++seq);
    const team = (id: string) => this.data.players.find((p) => p.id === id)?.team ?? 0;
    const waited = (e: Entry) => Math.max(...this.singersOf(e).map((id) => last.get(id) ?? 0));
    const teamWaited = (e: Entry) =>
      mode === 'times' ? Math.max(0, ...[...last].filter(([id]) => team(id) === team(e.by)).map(([, v]) => v)) : 0;
    while (rest.length) {
      let best = 0;
      for (let i = 1; i < rest.length; i++) {
        const a = rest[i], b = rest[best];
        const diff = a.pinned !== b.pinned ? (a.pinned ? -1 : 1)
          : a.pinned || !settings.fairQueue ? a.at - b.at
          : teamWaited(a) - teamWaited(b) || waited(a) - waited(b) || a.at - b.at;
        if (diff < 0) best = i;
      }
      const [e] = rest.splice(best, 1);
      seq++;
      for (const id of this.singersOf(e)) last.set(id, seq);
      out.push(e);
    }
    return out;
  }

  private draw(exclude: string[]): string | null {
    const pool = this.people
      .filter((p) => !p.onlyWatch && this.around(p) && !exclude.includes(p.id))
      .sort((a, b) => (this.data.last[a.id] ?? 0) - (this.data.last[b.id] ?? 0));
    if (!pool.length) return null;
    // Sorteia entre a metade que está há mais tempo sem cantar.
    return this.pick(pool.slice(0, Math.ceil(pool.length / 2))).id;
  }
  private pick<T>(list: T[]): T {
    return list[Math.min(list.length - 1, Math.floor(this.rng() * list.length))];
  }

  // ---------- fluxo do palco ----------

  private maybeCall() {
    if (this.data.phase === 'lobby' && this.data.started) this.advance();
  }

  private advance() {
    const d = this.data;
    d.stage = null;
    d.deadline = null;
    d.phase = 'lobby';
    if (!d.started || !d.queue.length) return;

    let entry: Entry;
    let singers: string[];
    if (d.mode === 'roleta') {
      entry = this.pick(d.queue);
      const singer = this.draw([entry.by]) ?? this.draw([]);
      if (!singer) return;
      singers = [singer];
    } else {
      entry = this.orderedQueue()[0];
      singers = this.singersOf(entry);
      if (d.mode === 'duelo' && singers.length === 1) {
        const rival = this.draw(singers);
        if (rival) singers.push(rival);
      }
    }
    d.queue = d.queue.filter((e) => e.id !== entry.id);

    const options: number[] = [];
    if (d.settings.challenges && d.mode !== 'duelo') {
      while (options.length < 3) {
        const i = Math.floor(this.rng() * CHALLENGES.length) % CHALLENGES.length;
        if (options.includes(i)) options.push((Math.max(...options) + 1) % CHALLENGES.length);
        else options.push(i);
      }
    }
    d.stage = {
      id: uid(), entry, singers, refused: [], options, challengeVotes: {}, challenge: null, votes: {}, votingSince: 0,
      paused: false, position: 0, turn: 0, applause: 0, result: null,
    };
    d.phase = 'calling';
  }

  private stageIn(...phases: Phase[]): Stage {
    if (!this.data.stage || !phases.includes(this.data.phase)) throw new UserError('Esse momento já passou.');
    return this.data.stage;
  }

  private ready() {
    const s = this.stageIn('calling');
    if (s.options.length) {
      const counts = s.options.map((_, i) => Object.values(s.challengeVotes).filter((v) => v === i).length);
      const top = Math.max(...counts);
      s.challenge = CHALLENGES[this.pick(s.options.filter((_, i) => counts[i] === top))];
    }
    for (const id of s.singers) this.data.last[id] = ++this.data.seq;
    this.data.phase = 'singing';
  }

  /** Desistir da vez: na roleta e no duelo sorteia outra vítima; nos outros modos vai para o fim da fila. */
  private pass(id: string) {
    const d = this.data;
    const s = this.stageIn('calling');
    if (!s.singers.includes(id)) throw new UserError('Não é a sua vez.');
    this.player(id).refusals++;
    s.refused.push(id);
    if (d.mode === 'roleta') {
      const other = this.draw(s.refused);
      if (other) s.singers = [other];
      else this.advance();
      return;
    }
    if (id !== s.entry.by) {
      s.singers = s.singers.filter((x) => x !== id);
      const other = d.mode === 'duelo' ? this.draw([...s.refused, ...s.singers]) : null;
      if (other) s.singers.push(other);
      return;
    }
    this.postpone(s);
  }

  private postpone(s: Stage) {
    const others = this.data.queue.some((e) => e.by !== s.entry.by);
    if (others) {
      this.data.last[s.entry.by] = ++this.data.seq;
      this.data.queue.push({ ...s.entry, pinned: false, at: ++this.data.seq });
      this.onToast(s.entry.by, 'Sua música foi para o fim da fila.', false);
    }
    this.advance();
  }

  private endSong() {
    const s = this.stageIn('singing');
    s.paused = false;
    const noContest = this.data.mode === 'duelo' && s.singers.length < 2;
    if (this.data.mode === 'livre' || noContest) return this.finish();
    this.data.phase = 'voting';
    s.votingSince = this.now;
    this.data.deadline = this.now + this.timings.vote;
  }

  private voters(s: Stage) {
    return this.people.filter((p) => !s.singers.includes(p.id) && this.around(p));
  }

  private checkVotes() {
    const s = this.data.stage;
    if (!s || this.data.phase !== 'voting') return;
    const voters = this.voters(s);
    const online = voters.filter((p) => this.online.has(p.id));
    const voted = (p: Player) => !!s.votes[p.id];
    const everyone = voters.length > 0 && voters.every(voted);
    const everyoneOnline = online.length > 0 && online.every(voted) && this.now - s.votingSince >= this.timings.voteMin;
    if (everyone || everyoneOnline || (this.data.deadline !== null && this.now >= this.data.deadline)) this.finish();
  }

  private finish() {
    const d = this.data;
    const s = d.stage!;
    const votes = Object.entries(s.votes);
    const result: Result = { score: null, votes: votes.length, stamps: {}, challengeDone: null, duel: null, applause: s.applause };

    for (const [, v] of votes) for (const st of v.stamps ?? []) result.stamps[st] = (result.stamps[st] ?? 0) + 1;
    if (d.mode === 'duelo') {
      if (votes.length) {
        const counts = Object.fromEntries(s.singers.map((id) => [id, votes.filter(([, v]) => v.pick === id).length]));
        const [a, b] = s.singers;
        result.duel = { counts, winner: counts[a] === counts[b] ? null : counts[a] > counts[b] ? a : b };
      }
    } else if (d.mode !== 'livre') {
      const scored = votes.filter(([, v]) => v.score !== undefined);
      const all = scored.map(([, v]) => v.score!);
      if (d.mode === 'times') {
        // Cada time vale metade, senão ganha quem trouxe mais gente.
        const byTeam = [0, 1].map((t) => avg(scored.filter(([id]) => this.data.players.find((p) => p.id === id)?.team === t).map(([, v]) => v.score!)));
        result.score = avg(byTeam.filter((x) => x !== null));
      } else result.score = avg(all);
      if (s.challenge && result.score !== null) {
        const answers = votes.map(([, v]) => v.challenge).filter((x) => x !== undefined);
        if (answers.length) {
          result.challengeDone = answers.filter(Boolean).length > answers.length / 2;
          if (result.challengeDone) result.score += CHALLENGE_BONUS;
        }
      }
    }
    s.result = result;
    d.history.push({ singers: s.singers, result, votes: s.votes });
    d.phase = 'result';
    d.deadline = this.now + (d.mode === 'livre' ? this.timings.applause : this.timings.result);
  }

  private newMatch() {
    const d = this.data;
    d.history = [];
    d.last = {};
    for (const p of d.players) {
      p.reactions = 0;
      p.refusals = 0;
    }
  }

  tick(now: number): boolean {
    this.now = now;
    const before = this.data.phase;
    const stageId = this.data.stage?.id;
    this.checkVotes();
    if (this.data.phase === 'result' && this.data.deadline !== null && now >= this.data.deadline) this.advance();
    return before !== this.data.phase || stageId !== this.data.stage?.id;
  }

  // ---------- mensagens ----------

  /** Reação ao vivo. Devolve falso quando não deve aparecer. */
  react(id: string, emoji: string) {
    if (!REACTIONS.includes(emoji)) return false;
    this.player(id).reactions++;
    if (this.data.stage && this.data.phase === 'singing') this.data.stage.applause++;
    return true;
  }

  note(id: string, text: string, max: number) {
    this.player(id);
    if (!this.data.settings.notes) throw new UserError('Os recados estão desligados.');
    const clean = cleanText(text, max);
    if (!clean) throw new UserError('Escreva o recado.');
    return clean;
  }

  handle(actor: Actor, msg: ClientMsg) {
    const d = this.data;
    const me = actor.kind === 'player' ? this.player(actor.id) : null;
    const admin = () => {
      if (!this.isAdmin(actor)) throw new UserError('Só a TV e os ajudantes podem fazer isso.');
    };
    const singerOrAdmin = (s: Stage) => {
      if (!(me && s.singers.includes(me.id))) admin();
    };
    const tvStage = (id: string) => (actor.kind === 'tv' && d.stage?.id === id && d.phase === 'singing' ? d.stage : null);

    switch (msg.t) {
      case 'profile': {
        if (!me) return;
        me.name = this.freeName(msg.name, me.id);
        me.look = cleanLook({ ...me.look, ...msg.look }, me.id);
        me.onlyWatch = !!msg.onlyWatch;
        return;
      }
      case 'remove': {
        const e = d.queue.find((x) => x.id === msg.entryId);
        if (!e) return;
        if (e.by !== me?.id) admin();
        d.queue = d.queue.filter((x) => x !== e);
        return;
      }
      case 'challenge': {
        const s = this.stageIn('calling');
        if (!me) return;
        if (s.singers.includes(me.id)) throw new UserError('Quem canta não escolhe o próprio desafio.');
        if (s.options[msg.index] === undefined) return;
        s.challengeVotes[me.id] = msg.index;
        return;
      }
      case 'ready': {
        singerOrAdmin(this.stageIn('calling'));
        return this.ready();
      }
      case 'pass': {
        if (me) this.pass(me.id);
        return;
      }
      case 'finish': {
        singerOrAdmin(this.stageIn('singing'));
        return this.endSong();
      }
      case 'vote': {
        const s = this.stageIn('voting');
        if (!me) return;
        if (s.singers.includes(me.id)) throw new UserError('Quem cantou não vota.');
        s.votes[me.id] = this.cleanVote(s, msg.vote);
        return this.checkVotes();
      }

      case 'start':
        admin();
        d.started = true;
        if (d.phase === 'podium') {
          this.newMatch();
          d.phase = 'lobby';
        }
        return this.maybeCall();
      case 'skip': {
        admin();
        const s = this.stageIn('calling', 'singing', 'voting', 'result');
        if (d.phase === 'calling' && d.mode !== 'roleta') return this.postpone(s);
        if (d.phase === 'voting') return this.finish();
        return this.advance();
      }
      case 'pause':
        admin();
        this.stageIn('singing').paused = !!msg.on;
        return;
      case 'volume':
        admin();
        if (Number.isFinite(msg.value)) d.volume = Math.max(0, Math.min(100, Math.round(msg.value)));
        return;
      case 'bump': {
        admin();
        const e = d.queue.find((x) => x.id === msg.entryId);
        if (e) {
          e.pinned = true;
          e.at = Math.min(...d.queue.map((x) => x.at)) - 1;
        }
        return;
      }
      case 'mode':
        admin();
        if (!Object.hasOwn(MODES, msg.mode) || msg.mode === d.mode) return;
        if (d.phase !== 'lobby' && d.phase !== 'podium') {
          if (d.phase !== 'calling') throw new UserError('Espere a música terminar para trocar de modo.');
          d.queue.push({ ...d.stage!.entry, pinned: true });
          d.stage = null;
          d.phase = 'lobby';
        }
        d.mode = msg.mode;
        this.newMatch();
        if (d.phase === 'podium') d.phase = 'lobby';
        if (d.mode === 'times') this.shuffle();
        return this.maybeCall();
      case 'settings': {
        admin();
        const p = msg.patch ?? {};
        for (const k of ['challenges', 'secretVotes', 'fairQueue', 'notes'] as const) if (typeof p[k] === 'boolean') d.settings[k] = p[k];
        if (Number.isInteger(p.maxPerPerson)) d.settings.maxPerPerson = Math.max(1, Math.min(10, p.maxPerPerson!));
        return;
      }
      case 'cohost':
        admin();
        this.player(msg.id).cohost = !!msg.on;
        return;
      case 'kick':
        admin();
        return this.kick(msg.id);
      case 'team': {
        admin();
        const p = this.player(msg.id);
        p.team = p.team ? 0 : 1;
        return;
      }
      case 'shuffle':
        admin();
        return this.shuffle();
      case 'podium':
        admin();
        if (d.phase === 'singing' || d.phase === 'voting') throw new UserError('Espere a música terminar.');
        if (!d.history.length) throw new UserError('Ninguém cantou ainda.');
        if (d.phase === 'calling') d.queue.push({ ...d.stage!.entry, pinned: true });
        d.stage = null;
        d.deadline = null;
        d.phase = 'podium';
        return;
      case 'rematch':
        admin();
        if (d.phase !== 'podium') return;
        this.newMatch();
        d.phase = 'lobby';
        return this.maybeCall();
      case 'reset': {
        admin();
        const { volume, blocked, ip, wifi, settings, mode } = d;
        this.data = { ...emptyParty(), volume, blocked, ip, wifi, settings, mode };
        this.online.clear();
        return;
      }

      case 'tv:ended':
        if (tvStage(msg.id)) this.endSong();
        return;
      case 'tv:pos': {
        const s = tvStage(msg.id);
        if (!s) return;
        s.position = Math.max(0, Math.floor(Number(msg.sec) || 0));
        s.turn = msg.turn === 1 ? 1 : 0;
        return;
      }
      case 'tv:error': {
        const s = tvStage(msg.id);
        if (!s) return;
        // 2 = id inválido, 100 = removido, 101/150 = dono proibiu. Os demais podem ser passageiros.
        if ([2, 100, 101, 150].includes(msg.code)) d.blocked.push(s.entry.video.id);
        // Não conta como vez cantada: quem perdeu a música volta como prioridade.
        for (const id of s.singers) delete d.last[id];
        d.last[s.entry.by] = -1;
        this.onToast(s.entry.by, `O YouTube não deixou tocar "${s.entry.video.title}". Escolha outra versão, você tem prioridade.`, true);
        this.onToast('tv', `Esse vídeo não toca fora do YouTube. ${this.nameOf(s.entry.by)}, escolha outra versão!`, true);
        return this.advance();
      }
      case 'tv:ip':
        if (actor.kind === 'tv') d.ip = msg.ip;
        return;
      case 'tv:wifi':
        if (actor.kind !== 'tv') return;
        d.wifi = msg.wifi?.ssid ? { ssid: String(msg.wifi.ssid).slice(0, 64), pass: String(msg.wifi.pass ?? '').slice(0, 64) } : null;
        return;
    }
  }

  private shuffle() {
    const list = [...this.people];
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    list.forEach((p, i) => (p.team = (i % 2) as 0 | 1));
    for (const e of this.data.queue) if (e.partner && this.player(e.partner).team !== this.player(e.by).team) e.partner = null;
  }

  private cleanVote(s: Stage, raw: Vote): Vote {
    const v: Vote = {};
    if (this.data.mode === 'duelo') {
      if (!raw?.pick || !s.singers.includes(raw.pick)) throw new UserError('Escolha quem venceu.');
      v.pick = raw.pick;
    } else {
      if (!Number.isInteger(raw?.score) || raw.score! < 1 || raw.score! > 10) throw new UserError('Dê uma nota de 1 a 10.');
      v.score = raw.score;
      if (s.challenge && typeof raw.challenge === 'boolean') v.challenge = raw.challenge;
    }
    if (Array.isArray(raw.stamps)) v.stamps = [...new Set(raw.stamps)].filter((x) => Object.hasOwn(STAMPS, x)).slice(0, MAX_STAMPS);
    return v;
  }

  // ---------- placar ----------

  ranking(): RankRow[] {
    const { history, mode } = this.data;
    const rows: Omit<RankRow, 'place'>[] = [];
    for (const p of this.people) {
      const mine = history.filter((h) => h.singers.includes(p.id));
      if (!mine.length) continue;
      let value: number;
      if (mode === 'livre') value = mine.reduce((n, h) => n + h.result.applause, 0);
      else if (mode === 'duelo') value = mine.filter((h) => h.result.duel?.winner === p.id).length;
      else {
        const mean = avg(mine.map((h) => h.result.score).filter((x) => x !== null));
        if (mean === null) continue;
        value = mean;
      }
      rows.push({ id: p.id, songs: mine.length, value });
    }
    // No empate, no duelo vale quem perdeu menos; nos outros, quem encarou o palco mais vezes.
    rows.sort((a, b) => b.value - a.value || (mode === 'duelo' ? a.songs - b.songs : b.songs - a.songs));
    let place = 0;
    return rows.map((r, i) => {
      const prev = rows[i - 1];
      if (!prev || prev.value !== r.value || prev.songs !== r.songs) place = i + 1;
      return { ...r, place };
    });
  }

  private teamScores() {
    return [0, 1].map((t) => {
      const mine = this.data.history.filter((h) => this.data.players.find((p) => p.id === h.singers[0])?.team === t && h.result.score !== null);
      return { value: avg(mine.map((h) => h.result.score!)), songs: mine.length };
    });
  }

  awards(): Award[] {
    const { history } = this.data;
    const out: Award[] = [];
    const best = (score: (p: Player) => number) => {
      const top = this.people.map((p) => ({ p, n: score(p) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n)[0];
      return top ?? null;
    };
    for (const [key, st] of Object.entries(STAMPS)) {
      const top = best((p) => history.filter((h) => h.singers.includes(p.id)).reduce((n, h) => n + (h.result.stamps[key] ?? 0), 0));
      if (top) out.push({ emoji: st.emoji, title: st.award, id: top.p.id, detail: `${top.n} ${top.n === 1 ? 'selo' : 'selos'}` });
    }
    const judges = this.people
      .map((p) => ({ p, given: history.map((h) => h.votes[p.id]?.score).filter((x) => x !== undefined) }))
      .filter((x) => x.given.length >= 3)
      .map((x) => ({ p: x.p, mean: avg(x.given)! }))
      .sort((a, b) => a.mean - b.mean);
    if (judges.length >= 2 && judges[0].mean < judges.at(-1)!.mean) {
      const hard = judges[0], soft = judges.at(-1)!;
      out.push({ emoji: '🔪', title: 'Jurado carrasco', id: hard.p.id, detail: `média ${formatScore(hard.mean)}` });
      out.push({ emoji: '🧈', title: 'Jurado manteiga', id: soft.p.id, detail: `média ${formatScore(soft.mean)}` });
    }
    const fan = best((p) => p.reactions);
    if (fan) out.push({ emoji: '📣', title: 'Torcida organizada', id: fan.p.id, detail: `${fan.n} reações` });
    const chicken = best((p) => p.refusals);
    if (chicken) out.push({ emoji: '🐔', title: 'Arregou bonito', id: chicken.p.id, detail: `${chicken.n}x` });
    return out;
  }

  // ---------- visão enviada para cada tela ----------

  view(actor: Actor, tv: View['tv'] = null): View {
    const d = this.data;
    const meId = actor.kind === 'player' ? actor.id : null;
    const ordered = this.orderedQueue();
    const s = d.stage;
    const inTeams = d.mode === 'times';
    return {
      now: this.now, phase: d.phase, mode: d.mode, settings: d.settings, started: d.started, tvOnline: this.tvOnline,
      volume: d.volume, deadline: d.deadline,
      players: this.people.map((p) => ({
        id: p.id, name: p.name, look: p.look, cohost: p.cohost, onlyWatch: p.onlyWatch, team: p.team, online: this.online.has(p.id),
      })),
      queue: d.mode === 'roleta' ? ordered.filter((e) => e.by === meId) : ordered,
      queueSize: ordered.length,
      stage: s && this.stageView(s),
      ranking: this.ranking(),
      teams: inTeams ? this.teamScores() : [],
      awards: d.phase === 'podium' ? this.awards() : [],
      songsPlayed: d.history.length,
      me: meId ? { id: meId, vote: s?.votes[meId] ?? null, challengeVote: s?.challengeVotes[meId] ?? null } : null,
      tv: actor.kind === 'tv' ? tv : null,
    };
  }

  private stageView(s: Stage): StageView {
    const { phase, settings } = this.data;
    const ballots = phase !== 'result' ? [] : Object.entries(s.votes).map(([by, v]) => ({
      score: v.score, pick: v.pick, ...(settings.secretVotes ? {} : { by }),
    }));
    // Ordem de chegada entregaria quem votou o quê.
    if (settings.secretVotes) ballots.sort((a, b) => (a.score ?? 0) - (b.score ?? 0) || (a.pick ?? '').localeCompare(b.pick ?? ''));
    return {
      id: s.id, video: s.entry.video, by: s.entry.by, singers: s.singers,
      options: s.options.map((c, i) => ({ text: CHALLENGES[c], votes: Object.values(s.challengeVotes).filter((v) => v === i).length })),
      challenge: s.challenge, voted: Object.keys(s.votes), voters: this.voters(s).length, paused: s.paused, position: s.position,
      turn: s.turn, result: phase === 'result' ? s.result : null, ballots,
    };
  }
}
