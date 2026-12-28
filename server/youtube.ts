// Busca no YouTube sem chave de API. A biblioteca não é oficial e pode quebrar:
// colar um link continua funcionando, porque usa só o oEmbed (público).
import type { Innertube } from 'youtubei.js';
import type { Video } from '../shared/game.ts';
import { UserError } from './party.ts';

export interface YouTube {
  search(query: string, karaokeOnly: boolean): Promise<Video[]>;
  resolve(id: string): Promise<Video>;
}

const MAX_SEC = 15 * 60;
const BLOCKED_MSG = 'O YouTube não deixa tocar esse vídeo aqui. Tente outra versão.';

export function idFromLink(text: string): string | null {
  const m = text.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})(?![\w-])/);
  return m?.[1] ?? null;
}

export function createYouTube(): YouTube {
  const videos = new Map<string, Video>();
  const embeds = new Map<string, Promise<{ ok: boolean; title?: string; author?: string }>>();
  let client: Promise<Innertube> | null = null;

  const getClient = () => {
    client ??= import('youtubei.js').then((m) => m.Innertube.create({ retrieve_player: false, lang: 'pt', location: 'BR' }));
    client.catch(() => (client = null));
    return client;
  };

  /** 401/403/404 no oEmbed = incorporação proibida ou vídeo removido. */
  const checkEmbed = (id: string) => {
    let check = embeds.get(id);
    if (!check) {
      const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`;
      check = fetch(url, { signal: AbortSignal.timeout(5000) }).then(async (r) => {
        if (r.ok) {
          const j = (await r.json()) as { title?: string; author_name?: string };
          return { ok: true, title: j.title, author: j.author_name };
        }
        if ([400, 401, 403, 404].includes(r.status)) return { ok: false };
        throw new Error(`oEmbed ${r.status}`);
      });
      embeds.set(id, check);
      check.catch(() => embeds.delete(id));
    }
    return check;
  };

  return {
    async search(query, karaokeOnly) {
      const link = idFromLink(query);
      if (link) return [await this.resolve(link)];
      const q = karaokeOnly && !/karaok|playback|instrumental/i.test(query) ? `${query} karaokê` : query;
      let found: Video[];
      try {
        const res = await (await getClient()).search(q, { type: 'video' });
        found = (res.videos as unknown as RawVideo[]).flatMap((v) => {
          const sec = v.duration?.seconds ?? 0;
          if (!v.video_id || v.is_live || !sec || sec > MAX_SEC) return [];
          return [{ id: v.video_id, title: v.title?.text ?? 'Sem título', author: v.author?.name ?? '', sec }];
        });
      } catch (err) {
        console.error('[busca]', err instanceof Error ? err.message : err);
        client = null;
        throw new UserError('A busca falhou. Tente de novo ou cole o link de um vídeo do YouTube.');
      }
      // Na dúvida (oEmbed fora do ar) deixa passar: o player avisa se não tocar.
      const ok = await Promise.all(found.map((v) => checkEmbed(v.id).then((e) => e.ok, () => true)));
      const list = found.filter((_, i) => ok[i]);
      for (const v of list) videos.set(v.id, v);
      return list;
    },

    async resolve(id) {
      if (!/^[\w-]{11}$/.test(id)) throw new UserError('Link do YouTube inválido.');
      const known = videos.get(id);
      if (known) return known;
      const e = await checkEmbed(id).catch(() => {
        throw new UserError('Não consegui falar com o YouTube. O PC está com internet?');
      });
      if (!e.ok) throw new UserError(BLOCKED_MSG);
      const video = { id, title: e.title ?? 'Vídeo do YouTube', author: e.author ?? '', sec: 0 };
      videos.set(id, video);
      return video;
    },
  };
}

interface RawVideo {
  video_id?: string;
  title?: { text?: string };
  author?: { name?: string };
  duration?: { seconds?: number };
  is_live?: boolean;
}
