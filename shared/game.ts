// Regras e tipos compartilhados entre servidor, TV e celulares.

export type Mode = 'livre' | 'calouros' | 'duelo' | 'times' | 'roleta';
export type Phase = 'lobby' | 'calling' | 'singing' | 'voting' | 'result' | 'podium';

export const MODES: Record<Mode, { name: string; short: string; how: string }> = {
  livre: {
    name: 'Só zoeira',
    short: 'Sem nota, só aplauso',
    how: 'Ninguém dá nota. A galera manda reações e no fim aparece quem levantou mais o público.',
  },
  calouros: {
    name: 'Show de calouros',
    short: 'Nota de 1 a 10',
    how: 'Cada música termina com a plateia dando nota pelo celular. Ganha quem tiver a melhor média.',
  },
  duelo: {
    name: 'Duelo',
    short: 'Dois cantam, um vence',
    how: 'Duas pessoas dividem a mesma música, revezando os trechos. A plateia escolhe quem mandou melhor.',
  },
  times: {
    name: 'Times',
    short: 'Picanha contra Pão de Alho',
    how: 'A galera é dividida em dois times que se alternam no palco. A nota de cada time pesa igual.',
  },
  roleta: {
    name: 'Roleta',
    short: 'Sorteia a música e a vítima',
    how: 'Todo mundo joga músicas no pote em segredo. A roleta sorteia a música e quem vai cantar.',
  },
};

export const TEAMS = [
  { name: 'Picanha', emoji: '🥩' },
  { name: 'Pão de Alho', emoji: '🧄' },
] as const;

export const STAMPS: Record<string, { emoji: string; label: string; award: string }> = {
  afinado: { emoji: '🎯', label: 'Afinação', award: 'Garganta de ouro' },
  fogo: { emoji: '🔥', label: 'Incendiou', award: 'Incendiou o churrasco' },
  palco: { emoji: '🕺', label: 'Presença de palco', award: 'Dono do palco' },
  choro: { emoji: '😭', label: 'Me emocionou', award: 'Fez marmanjo chorar' },
  letra: { emoji: '📜', label: 'Inventou a letra', award: 'Compositor de improviso' },
  vergonha: { emoji: '🤡', label: 'Vergonha alheia', award: 'Vergonha alheia do dia' },
};
export const MAX_STAMPS = 2;

export const REACTIONS = ['👏', '🔥', '😂', '❤️', '🤘', '😭', '🍺', '🐐'];

/** O boneco de cada convidado. Cada parte guarda a posição na lista; o desenho fica em web/src/pixel/gente.ts. */
export const LOOK = {
  skin: ['#f0b48c', '#d9925f', '#b06a40', '#80482c', '#5c3324'],
  hair: ['Curto', 'Raspado', 'Careca', 'Longo', 'Cacheado', 'Black', 'Coque', 'Rabo de cavalo', 'Tranças', 'Boné', 'Chapéu'],
  hairColor: ['#2a1c1c', '#4a2a1c', '#7a4a26', '#b3482a', '#d9a441', '#8e8580', '#d9d2cc', '#c2478f', '#2f7fb0'],
  face: ['Nada', 'Barba', 'Bigode', 'Óculos', 'Óculos escuros', 'Batom e brinco'],
  top: ['#c43d2c', '#e2703a', '#d99a22', '#4f8a48', '#2f9384', '#3d7fa8', '#5673b8', '#7d3f7a', '#d9527a', '#f0e2c0', '#3a3a4c'],
  print: ['Lisa', 'Listrada', 'Florida'],
  bottom: ['Bermuda', 'Chinelo', 'Calça', 'Saia'],
  bottomColor: ['#3f5a8a', '#355a7c', '#6a4b34', '#2f4a44', '#e9dfc8', '#e8b23c', '#c4513a', '#3a3a4c'],
  build: ['Normal', 'Forte', 'Alto', 'Baixo'],
} as const;
export type LookPart = keyof typeof LOOK;
/** "shirt" é o que vai escrito nas costas; vazio usa o nome. */
export type Look = Record<LookPart, number> & { shirt: string };
export const LOOK_PARTS = Object.keys(LOOK) as LookPart[];
export const SHIRT_MAX = 5;

/** O que cabe nas costas da camisa: letras e números, em maiúsculas. */
export const cleanShirt = (raw: unknown) =>
  Array.from(String(raw ?? '').normalize('NFC').toUpperCase().replace(/[^0-9A-ZÀ-ÖÙ-Ý ]/g, '')).slice(0, SHIRT_MAX).join('').trim();

const TITLES = /^(tio|tia|dona|seu|dr|dra|vo|vó|vô)\.?\s+(?=\S)/i;
/** Nome na camisa: o escolhido ou o começo do nome, sem "Dona", "Tio"... */
export function shirtText(name: string, look: Pick<Look, 'shirt'>) {
  return look.shirt || cleanShirt(name.trim().replace(TITLES, '').split(/\s+/)[0]) || cleanShirt(name);
}

export function randomLook(rng: () => number = Math.random): Look {
  const look = { shirt: '' } as Look;
  for (const part of LOOK_PARTS) look[part] = Math.floor(rng() * LOOK[part].length) % LOOK[part].length;
  return look;
}

export const CHALLENGES = [
  'Cantar como se fosse ópera',
  'Cantar sem usar as mãos',
  'Cantar dançando o tempo todo',
  'Cantar com voz de bebê',
  'Cantar olhando nos olhos de alguém',
  'Cantar de costas para a TV no refrão',
  'Cantar como locutor de rodeio',
  'Cantar com cara de choro',
  'Cantar fazendo agachamento no refrão',
  'Cantar sussurrando as estrofes',
  'Cantar com sotaque de outro estado',
  'Cantar segurando um pegador de churrasco',
  'Cantar como narrador de futebol',
  'Cantar abraçado em alguém',
  'Cantar girando no refrão',
  'Cantar com voz de robô',
  'Cantar num pé só',
  'Cantar como apresentador de telejornal',
  'Fazer a plateia inteira bater palma',
  'Dedicar a música para alguém, com discurso',
];
export const CHALLENGE_BONUS = 0.5;

export const DUEL_TURN_SEC = 20;
export const NAME_MAX = 16;
export const NOTE_MAX = 60;

export interface Video {
  id: string;
  title: string;
  author: string;
  /** Duração em segundos; 0 quando desconhecida (link colado). */
  sec: number;
}

export interface Settings {
  challenges: boolean;
  secretVotes: boolean;
  fairQueue: boolean;
  notes: boolean;
  maxPerPerson: number;
}

export interface Entry {
  id: string;
  video: Video;
  by: string;
  /** Dupla ou adversário. Nulo: canta só, ou adversário sorteado no duelo. */
  partner: string | null;
  at: number;
  pinned: boolean;
}

export interface Vote {
  score?: number;
  stamps?: string[];
  challenge?: boolean;
  pick?: string;
}

export interface Result {
  /** Média já com o bônus do desafio. Nulo: ninguém votou ou o modo não tem nota. */
  score: number | null;
  votes: number;
  stamps: Record<string, number>;
  challengeDone: boolean | null;
  duel: { counts: Record<string, number>; winner: string | null } | null;
  applause: number;
}

export interface PublicPlayer {
  id: string;
  name: string;
  look: Look;
  cohost: boolean;
  onlyWatch: boolean;
  team: 0 | 1;
  online: boolean;
}

export interface StageView {
  id: string;
  video: Video;
  by: string;
  singers: string[];
  options: { text: string; votes: number }[];
  challenge: string | null;
  voted: string[];
  voters: number;
  paused: boolean;
  position: number;
  turn: 0 | 1;
  result: Result | null;
  /** Só na fase de resultado. "by" some quando o voto é secreto. */
  ballots: { score?: number; pick?: string; by?: string }[];
}

export interface RankRow {
  id: string;
  songs: number;
  /** Média, número de vitórias ou aplausos, conforme o modo. */
  value: number;
  place: number;
}

export interface Award {
  emoji: string;
  title: string;
  id: string;
  detail: string;
}

export interface View {
  now: number;
  phase: Phase;
  mode: Mode;
  settings: Settings;
  started: boolean;
  tvOnline: boolean;
  volume: number;
  deadline: number | null;
  players: PublicPlayer[];
  /** Na roleta, só as músicas de quem está olhando. */
  queue: Entry[];
  queueSize: number;
  stage: StageView | null;
  ranking: RankRow[];
  teams: { value: number | null; songs: number }[];
  awards: Award[];
  songsPlayed: number;
  me: { id: string; vote: Vote | null; challengeVote: number | null } | null;
  tv: { ip: string; ips: { name: string; ip: string }[]; port: number; wifi: Wifi | null } | null;
}

export interface Wifi {
  ssid: string;
  pass: string;
}

export type ClientMsg =
  | { t: 'hello'; role: 'player'; token: string | null }
  | { t: 'hello'; role: 'tv'; key: string | null }
  | { t: 'ping' }
  | { t: 'join'; name: string; look: Look }
  | { t: 'profile'; name: string; look: Look; onlyWatch: boolean }
  | { t: 'add'; videoId: string; partner: string | null }
  | { t: 'remove'; entryId: string }
  | { t: 'react'; emoji: string }
  | { t: 'note'; text: string }
  | { t: 'challenge'; index: number }
  | { t: 'vote'; vote: Vote }
  | { t: 'ready' }
  | { t: 'pass' }
  | { t: 'finish' }
  // Só TV e ajudantes
  | { t: 'start' }
  | { t: 'skip' }
  | { t: 'pause'; on: boolean }
  | { t: 'volume'; value: number }
  | { t: 'bump'; entryId: string }
  | { t: 'mode'; mode: Mode }
  | { t: 'settings'; patch: Partial<Settings> }
  | { t: 'cohost'; id: string; on: boolean }
  | { t: 'kick'; id: string }
  | { t: 'team'; id: string }
  | { t: 'shuffle' }
  | { t: 'podium' }
  | { t: 'rematch' }
  | { t: 'reset' }
  // Só TV
  | { t: 'tv:ended'; id: string }
  | { t: 'tv:error'; id: string; code: number }
  | { t: 'tv:pos'; id: string; sec: number; turn: 0 | 1 }
  | { t: 'tv:ip'; ip: string }
  | { t: 'tv:wifi'; wifi: Wifi | null };

export type ServerMsg =
  | { t: 'state'; state: View }
  | { t: 'stranger' }
  | { t: 'token'; token: string }
  | { t: 'toast'; text: string; bad: boolean }
  | { t: 'react'; emoji: string; by: string }
  | { t: 'note'; text: string; by: string }
  | { t: 'pong' }
  | { t: 'bye'; reason: 'kicked' | 'replaced' | 'not-host' };

export const thumb = (id: string) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;

export const formatScore = (score: number) => score.toFixed(1).replace('.', ',');

export function formatSec(sec: number) {
  return sec ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : '';
}

/** Tira do título o que só interessa na hora da busca: "(Karaokê Version)", "| KaraFun"... */
export function cleanTitle(title: string) {
  let out = title.replace(/[[(][^\])]*(karaok|playback|instrumental|letra|lyric)[^\])]*[\])]/gi, ' ');
  for (let prev = ''; prev !== out; ) {
    prev = out;
    out = out.replace(/\s*(?:[|:•]|\s[-–])\s*[^|:•–-]*(karaok|karafun|playback)[^|:•–-]*$/i, '');
  }
  return out.replace(/\s+/g, ' ').trim() || title;
}
