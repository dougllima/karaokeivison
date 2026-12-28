import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { emptyParty } from './party.ts';
import type { PartyData } from './party.ts';

const STALE_MS = 12 * 3600_000;

/** Retoma a festa se o servidor caiu. Festa de outro dia é arquivada, mantendo só os ajustes. */
export function loadParty(file: string, now: number): PartyData {
  if (!existsSync(file)) return emptyParty();
  try {
    const data = JSON.parse(readFileSync(file, 'utf8')) as PartyData;
    if (data.version !== 1 || !Array.isArray(data.players)) throw new Error('formato desconhecido');
    if (now - data.savedAt < STALE_MS) return data;
    archive(file, data.savedAt);
    const { settings, volume, blocked, ip, wifi, mode } = data;
    return { ...emptyParty(), settings, volume, blocked, ip, wifi, mode };
  } catch (err) {
    console.error('[dados] arquivo ilegível, começando do zero:', err instanceof Error ? err.message : err);
    archive(file, now);
    return emptyParty();
  }
}

function archive(file: string, when: number) {
  const stamp = new Date(when).toISOString().slice(0, 16).replace(/[:T]/g, '-');
  renameSync(file, file.replace(/\.json$/, `-${stamp}.json`));
}

export function saveParty(file: string, data: PartyData, now: number) {
  mkdirSync(dirname(file), { recursive: true });
  data.savedAt = now;
  writeFileSync(`${file}.tmp`, JSON.stringify(data));
  renameSync(`${file}.tmp`, file);
}
