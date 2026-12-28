import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Party, UserError, emptyParty } from '../server/party.ts';
import type { Actor } from '../server/party.ts';
import { LOOK, LOOK_PARTS, randomLook, shirtText } from '../shared/game.ts';
import type { Look, Mode, Vote } from '../shared/game.ts';

const TV: Actor = { kind: 'tv' };
const as = (id: string): Actor => ({ kind: 'player', id });
let n = 0;
const video = (title = 'Música') => ({ id: `video${String(++n).padStart(6, '0')}`, title, author: 'Canal', sec: 200 });

function setup(names: string[], mode: Mode = 'calouros', challenges = false) {
  let seed = 7;
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const party = new Party({ rng, timings: { vote: 40, voteMin: 15, result: 10, applause: 5, away: 1000 } });
  party.data.settings.challenges = challenges;
  party.data.mode = mode;
  const id: Record<string, string> = {};
  for (const name of names) {
    id[name] = party.join(name).id;
    party.setOnline(id[name], true);
  }
  return { party, id };
}
const stage = (p: Party) => p.data.stage!;
const vote = (p: Party, who: string, v: Vote) => p.handle(as(who), { t: 'vote', vote: v });
/** Canta a música da vez e volta ao próximo chamado, com todos dando a nota indicada. */
function perform(p: Party, score: (voter: string) => number) {
  const singers = stage(p).singers;
  p.handle(TV, { t: 'ready' });
  p.handle(TV, { t: 'tv:ended', id: stage(p).id });
  for (const q of p.data.players) if (!singers.includes(q.id)) vote(p, q.id, { score: score(q.id) });
  p.tick(p.now + 10);
  return singers;
}

test('só começa a chamar depois que a TV inicia a festa', () => {
  const { party, id } = setup(['Ana', 'Bia']);
  party.add(id.Ana, video(), null);
  assert.equal(party.data.phase, 'lobby');
  party.handle(TV, { t: 'start' });
  assert.equal(party.data.phase, 'calling');
  assert.deepEqual(stage(party).singers, [id.Ana]);
});

test('rodízio: quem lota a fila não canta duas vezes seguidas', () => {
  const { party, id } = setup(['Ana', 'Bia', 'Caio']);
  for (let i = 0; i < 3; i++) party.add(id.Ana, video(), null);
  party.add(id.Bia, video(), null);
  party.add(id.Caio, video(), null);
  const names = party.orderedQueue().map((e) => party.nameOf(e.by));
  assert.deepEqual(names, ['Ana', 'Bia', 'Caio', 'Ana', 'Ana']);
  party.handle(TV, { t: 'settings', patch: { fairQueue: false } });
  assert.deepEqual(party.orderedQueue().map((e) => party.nameOf(e.by)), ['Ana', 'Ana', 'Ana', 'Bia', 'Caio']);
});

test('quem chega atrasado entra no rodízio sem monopolizar', () => {
  const { party, id } = setup(['Ana', 'Bia']);
  for (const w of ['Ana', 'Bia', 'Ana', 'Bia']) party.add(id[w], video(), null);
  party.handle(TV, { t: 'start' });
  perform(party, () => 5);
  const caio = party.join('Caio').id;
  for (let i = 0; i < 3; i++) party.add(caio, video(), null);
  const names = party.orderedQueue().map((e) => party.nameOf(e.by));
  assert.equal(names[0], 'Caio');
  assert.notEqual(names[1], 'Caio');
});

test('furar fila (ajudante) vence o rodízio; jogador comum não pode', () => {
  const { party, id } = setup(['Ana', 'Bia', 'Caio']);
  for (const w of ['Ana', 'Bia', 'Caio']) party.add(id[w], video(), null);
  const last = party.data.queue[2].id;
  assert.throws(() => party.handle(as(id.Bia), { t: 'bump', entryId: last }), UserError);
  party.handle(as(id.Ana), { t: 'bump', entryId: last });
  assert.equal(party.orderedQueue()[0].id, last);
});

test('comandos de controle são negados a quem não é ajudante', () => {
  const { party, id } = setup(['Ana', 'Bia']);
  for (const msg of [{ t: 'start' }, { t: 'skip' }, { t: 'podium' }, { t: 'reset' }, { t: 'shuffle' }, { t: 'volume', value: 1 },
    { t: 'mode', mode: 'livre' }, { t: 'kick', id: id.Ana }, { t: 'cohost', id: id.Bia, on: true }, { t: 'pause', on: true },
    { t: 'settings', patch: { notes: false } }, { t: 'team', id: id.Ana }] as const) {
    assert.throws(() => party.handle(as(id.Bia), msg), UserError, msg.t);
  }
});

test('calouros: média, bônus do desafio e quem cantou não vota', () => {
  const { party, id } = setup(['Ana', 'Bia', 'Caio'], 'calouros', true);
  party.add(id.Ana, video(), null);
  party.handle(TV, { t: 'start' });
  assert.equal(new Set(stage(party).options).size, 3);
  assert.throws(() => party.handle(as(id.Ana), { t: 'challenge', index: 0 }), UserError);
  party.handle(as(id.Bia), { t: 'challenge', index: 2 });
  assert.throws(() => party.handle(as(id.Bia), { t: 'ready' }), UserError);
  party.handle(as(id.Ana), { t: 'ready' });
  assert.equal(party.view(TV).stage!.challenge, party.view(TV).stage!.options[2].text);
  party.handle(as(id.Ana), { t: 'finish' });
  assert.throws(() => vote(party, id.Ana, { score: 10 }), UserError);
  for (const bad of [0, 11, 7.5, NaN]) assert.throws(() => vote(party, id.Bia, { score: bad }), UserError);
  vote(party, id.Bia, { score: 8, challenge: true, stamps: ['fogo', 'fogo', 'inexistente', 'palco', 'choro'] });
  assert.equal(party.data.phase, 'voting');
  vote(party, id.Caio, { score: 9, challenge: true });
  assert.equal(party.data.phase, 'result');
  const r = stage(party).result!;
  assert.equal(r.score, 9);
  assert.equal(r.challengeDone, true);
  assert.deepEqual(r.stamps, { fogo: 1, palco: 1 });
});

test('dá para votar em qualquer um dos três desafios, inclusive o primeiro da lista', () => {
  const { party, id } = setup(['Ana', 'Bia'], 'calouros', true);
  party.add(id.Ana, video(), null);
  party.handle(TV, { t: 'start' });
  stage(party).options = [5, 0, 9];
  for (const index of [0, 1, 2]) {
    party.handle(as(id.Bia), { t: 'challenge', index });
    assert.deepEqual(party.view(TV).stage!.options.map((o) => o.votes), [0, 1, 2].map((i) => Number(i === index)));
  }
  party.handle(as(id.Bia), { t: 'challenge', index: 3 });
  assert.equal(party.view(as(id.Bia)).me!.challengeVote, 2);
});

test('voto fica escondido até o resultado e anônimo quando secreto', () => {
  const { party, id } = setup(['Ana', 'Bia', 'Caio']);
  party.add(id.Ana, video(), null);
  party.handle(TV, { t: 'start' });
  party.handle(TV, { t: 'ready' });
  party.handle(TV, { t: 'finish' });
  vote(party, id.Bia, { score: 3 });
  const seen = party.view(as(id.Caio));
  assert.deepEqual(seen.stage!.ballots, []);
  assert.equal(seen.me!.vote, null);
  assert.deepEqual(seen.stage!.voted, [id.Bia]);
  vote(party, id.Caio, { score: 10 });
  assert.ok(party.view(TV).stage!.ballots.every((b) => b.by));
  party.handle(TV, { t: 'settings', patch: { secretVotes: true } });
  assert.ok(party.view(TV).stage!.ballots.every((b) => !('by' in b)));
});

test('nenhuma tela recebe o token de outra pessoa', () => {
  const { party, id } = setup(['Ana', 'Bia']);
  const seen = JSON.stringify([party.view(TV), party.view(as(id.Bia))]);
  for (const p of party.data.players) assert.ok(!seen.includes(p.token));
});

test('votação espera os celulares bloqueados antes de encerrar cedo', () => {
  const { party, id } = setup(['Ana', 'Bia', 'Caio', 'Duda']);
  party.add(id.Ana, video(), null);
  party.handle(TV, { t: 'start' });
  party.handle(TV, { t: 'ready' });
  party.setOnline(id.Caio, false);
  party.setOnline(id.Duda, false);
  party.handle(TV, { t: 'finish' });
  vote(party, id.Bia, { score: 2 });
  party.tick(5);
  assert.equal(party.data.phase, 'voting', 'um voto só não pode encerrar na hora');
  party.setOnline(id.Caio, true);
  vote(party, id.Caio, { score: 10 });
  party.tick(16);
  assert.equal(party.data.phase, 'result', 'passado o mínimo, basta quem está conectado');
  assert.equal(stage(party).result!.score, 6);
});

test('ninguém votou: fica sem nota, não zero, e a festa segue', () => {
  const { party, id } = setup(['Ana', 'Bia']);
  party.add(id.Ana, video(), null);
  party.handle(TV, { t: 'start' });
  party.handle(TV, { t: 'ready' });
  party.handle(TV, { t: 'finish' });
  party.tick(40);
  assert.equal(stage(party).result!.score, null);
  assert.deepEqual(party.ranking(), []);
  party.tick(50);
  assert.equal(party.data.phase, 'lobby');
});

test('ranking é por média, não por quantidade', () => {
  const { party, id } = setup(['Ana', 'Bia', 'Caio']);
  for (const w of ['Ana', 'Bia', 'Ana']) party.add(id[w], video(), null);
  party.handle(TV, { t: 'start' });
  for (let i = 0; i < 3; i++) {
    const isBia = stage(party).singers[0] === id.Bia;
    perform(party, () => (isBia ? 9 : 6));
  }
  assert.deepEqual(party.ranking().map((r) => [party.nameOf(r.id), r.value, r.songs, r.place]), [['Bia', 9, 1, 1], ['Ana', 6, 2, 2]]);
});

test('duelo: sorteia rival, cantores não votam, conta vitória e empate', () => {
  const { party, id } = setup(['Ana', 'Bia', 'Caio', 'Duda'], 'duelo');
  party.add(id.Ana, video(), id.Bia);
  party.add(id.Caio, video(), null);
  party.handle(TV, { t: 'start' });
  assert.deepEqual(stage(party).singers, [id.Ana, id.Bia]);
  party.handle(TV, { t: 'ready' });
  party.handle(TV, { t: 'finish' });
  assert.throws(() => vote(party, id.Bia, { pick: id.Bia }), UserError);
  assert.throws(() => vote(party, id.Caio, { pick: id.Duda }), UserError);
  vote(party, id.Caio, { pick: id.Bia });
  vote(party, id.Duda, { pick: id.Bia });
  assert.equal(stage(party).result!.duel!.winner, id.Bia);
  party.tick(party.now + 10);
  const [main, rival] = stage(party).singers;
  assert.equal(main, id.Caio);
  assert.ok(rival && rival !== id.Caio);
  party.handle(as(rival), { t: 'pass' });
  assert.ok(stage(party).singers[1] && stage(party).singers[1] !== rival, 'rival que arrega é trocado');
  party.handle(TV, { t: 'ready' });
  party.handle(TV, { t: 'finish' });
  const [a, b] = stage(party).singers;
  const [x, y] = party.data.players.map((p) => p.id).filter((p) => p !== a && p !== b);
  vote(party, x, { pick: a });
  vote(party, y, { pick: b });
  assert.equal(stage(party).result!.duel!.winner, null);
  assert.equal(party.ranking()[0].id, id.Bia);
});

test('duelo sem adversário vira apresentação solo, sem votação', () => {
  const { party, id } = setup(['Ana'], 'duelo');
  party.add(id.Ana, video(), null);
  party.handle(TV, { t: 'start' });
  party.handle(TV, { t: 'ready' });
  party.handle(TV, { t: 'finish' });
  assert.equal(party.data.phase, 'result');
  assert.equal(stage(party).result!.duel, null);
});

test('times: cada time pesa metade e os times se alternam', () => {
  const { party, id } = setup(['Ana', 'Bia', 'Caio', 'Duda', 'Edu']);
  party.handle(TV, { t: 'mode', mode: 'times' });
  const teams = Object.fromEntries(party.data.players.map((p, i) => [p.id, (p.team = i < 4 ? 0 : 1)]));
  party.add(id.Ana, video(), null);
  party.add(id.Bia, video(), null);
  party.add(id.Edu, video(), null);
  assert.throws(() => party.add(id.Caio, video(), id.Edu), /mesmo time/);
  assert.deepEqual(party.orderedQueue().map((e) => party.nameOf(e.by)), ['Ana', 'Edu', 'Bia']);
  party.handle(TV, { t: 'start' });
  perform(party, (voter) => (teams[voter] === 0 ? 10 : 2));
  assert.equal(party.data.history[0].result.score, 6);
  assert.deepEqual(party.view(TV).teams, [{ value: 6, songs: 1 }, { value: null, songs: 0 }]);
});

test('roleta: pote secreto, vítima não é quem sugeriu, e arregar sorteia outro', () => {
  const { party, id } = setup(['Ana', 'Bia', 'Caio'], 'roleta');
  party.add(id.Ana, video('Segredo'), null);
  const bia = party.view(as(id.Bia));
  assert.equal(bia.queueSize, 1);
  assert.ok(!JSON.stringify([bia, party.view(TV)]).includes('Segredo'));
  assert.equal(party.view(as(id.Ana)).queue.length, 1);
  party.handle(TV, { t: 'start' });
  const [first] = stage(party).singers;
  assert.notEqual(first, id.Ana);
  party.handle(as(first), { t: 'pass' });
  const [second] = stage(party).singers;
  assert.notEqual(second, first);
  party.handle(as(second), { t: 'pass' });
  const [third] = stage(party).singers;
  assert.equal(new Set([first, second, third]).size, 3);
  party.handle(as(third), { t: 'pass' });
  assert.equal(party.data.phase, 'lobby', 'todos arregaram');
});

test('só plateia nunca é sorteado', () => {
  const { party, id } = setup(['Ana', 'Bia', 'Caio'], 'roleta');
  party.handle(as(id.Bia), { t: 'profile', name: 'Bia', look: party.data.players[1].look, onlyWatch: true });
  party.handle(TV, { t: 'start' });
  for (let i = 0; i < 20; i++) {
    party.add(id.Ana, video(), null);
    assert.deepEqual(stage(party).singers, [id.Caio]);
    party.handle(TV, { t: 'skip' });
  }
});

test('passar a vez joga para o fim; sozinho na fila, tira a música', () => {
  const { party, id } = setup(['Ana', 'Bia']);
  party.add(id.Ana, video(), null);
  party.add(id.Bia, video(), null);
  party.handle(TV, { t: 'start' });
  party.handle(as(id.Ana), { t: 'pass' });
  assert.deepEqual(stage(party).singers, [id.Bia]);
  assert.equal(party.data.queue[0].by, id.Ana);
  perform(party, () => 5);
  assert.deepEqual(stage(party).singers, [id.Ana]);
  party.handle(as(id.Ana), { t: 'pass' });
  assert.equal(party.data.phase, 'lobby');
  assert.equal(party.data.queue.length, 0);
});

test('vídeo bloqueado: pula, avisa, bloqueia e devolve a prioridade', () => {
  const { party, id } = setup(['Ana', 'Bia', 'Caio']);
  const bad = video('Proibida');
  party.add(id.Ana, bad, null);
  party.add(id.Bia, video(), null);
  party.add(id.Caio, video(), null);
  const toasts: string[] = [];
  party.onToast = (to) => toasts.push(to);
  party.handle(TV, { t: 'start' });
  party.handle(TV, { t: 'ready' });
  party.handle(TV, { t: 'tv:error', id: 'velho', code: 150 });
  assert.equal(party.data.phase, 'singing', 'erro de outra música é ignorado');
  party.handle(TV, { t: 'tv:error', id: stage(party).id, code: 150 });
  assert.deepEqual(toasts, [id.Ana, 'tv']);
  assert.deepEqual(stage(party).singers, [id.Bia]);
  assert.throws(() => party.add(id.Ana, bad, null), UserError);
  party.add(id.Ana, video(), null);
  assert.equal(party.orderedQueue()[0].by, id.Ana);
  assert.equal(party.data.history.length, 0);
});

test('expulsar quem está no palco não trava a festa', () => {
  const { party, id } = setup(['Ana', 'Bia', 'Caio']);
  party.add(id.Bia, video(), null);
  party.add(id.Bia, video(), null);
  party.add(id.Caio, video(), id.Bia);
  party.handle(TV, { t: 'start' });
  party.handle(TV, { t: 'ready' });
  party.handle(TV, { t: 'kick', id: id.Bia });
  assert.deepEqual(stage(party).singers, [id.Caio]);
  assert.equal(party.data.queue.length, 0);
});

test('pódio dá prêmios, revanche zera o placar e mantém a fila', () => {
  const { party, id } = setup(['Ana', 'Bia', 'Caio']);
  for (const w of ['Ana', 'Bia', 'Caio']) party.add(id[w], video(), null);
  party.handle(TV, { t: 'start' });
  party.handle(as(id.Ana), { t: 'pass' });
  perform(party, () => 8);
  party.handle(TV, { t: 'podium' });
  assert.equal(party.data.phase, 'podium');
  assert.ok(party.awards().some((a) => a.title === 'Arregou bonito' && a.id === id.Ana));
  assert.equal(party.data.queue.length, 2);
  party.handle(TV, { t: 'rematch' });
  assert.equal(party.data.phase, 'calling');
  assert.deepEqual(party.ranking(), []);
});

test('troca de modo durante a música é recusada; na chamada, devolve à fila', () => {
  const { party, id } = setup(['Ana', 'Bia']);
  party.add(id.Ana, video(), null);
  party.handle(TV, { t: 'start' });
  party.handle(TV, { t: 'mode', mode: 'livre' });
  assert.equal(party.data.phase, 'calling');
  party.handle(TV, { t: 'ready' });
  assert.throws(() => party.handle(TV, { t: 'mode', mode: 'duelo' }), UserError);
  party.react(id.Bia, '🔥');
  party.handle(TV, { t: 'tv:ended', id: stage(party).id });
  assert.equal(party.data.phase, 'result', 'modo livre não vota');
  assert.equal(party.ranking()[0].value, 1);
});

test('nomes: limpa, limita e não repete', () => {
  const { party, id } = setup(['Ana']);
  assert.throws(() => party.join('  '), UserError);
  assert.throws(() => party.join('ANA'), UserError);
  const p = party.join('  Zé\n\u202e  da   Churrasqueira Quente ');
  assert.ok(party.nameOf(p.id).length <= 16 && !/[\n\u202e]/.test(party.nameOf(p.id)));
  party.handle(as(id.Ana), { t: 'profile', name: 'Ana', look: party.data.players[0].look, onlyWatch: false });
});

test('boneco: guarda o que foi escolhido e troca peça inventada por uma que existe', () => {
  const { party } = setup([]);
  const look: Look = { ...randomLook(() => 0.4), hair: 5, shirt: 'zé 10!' };
  const { id } = party.join('José', look);
  assert.deepEqual(party.view(TV).players[0].look, { ...look, shirt: 'ZÉ 10' });
  party.handle(as(id), { t: 'profile', name: 'José', look: { ...look, hair: 99, top: -1, skin: 'x' } as unknown as Look, onlyWatch: false });
  const now = party.view(TV).players[0].look;
  for (const part of LOOK_PARTS) assert.ok(Number.isInteger(now[part]) && LOOK[part][now[part]] !== undefined, part);
});

test('festa salva antes dos bonecos ganha um para cada pessoa', () => {
  const { party } = setup(['Ana', 'Bia']);
  const data = structuredClone(party.data);
  for (const p of data.players) delete (p as Partial<typeof p>).look;
  const [a, b] = new Party({ data }).view(TV).players;
  assert.ok(LOOK_PARTS.every((part) => LOOK[part][a.look[part]] !== undefined));
  assert.notDeepEqual(a.look, b.look);
});

test('nome na camisa: apelido escolhido ou começo do nome', () => {
  assert.equal(shirtText('Dona Cida', { shirt: '' }), 'CIDA');
  assert.equal(shirtText('Wellington Júnior', { shirt: '' }), 'WELLI');
  assert.equal(shirtText('Tião', { shirt: '' }), 'TIÃO');
  assert.equal(shirtText('Wellington', { shirt: 'TON' }), 'TON');
  assert.equal(shirtText('Tia', { shirt: '' }), 'TIA');
});

test('festa nova mostra quem deu cada nota, já que a plateia levanta a própria placa', () => {
  assert.equal(emptyParty().settings.secretVotes, false);
});
