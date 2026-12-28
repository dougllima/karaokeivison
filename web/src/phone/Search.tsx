import { useRef, useState } from 'react';
import { formatSec, thumb } from '../../../shared/game.ts';
import type { Video, View } from '../../../shared/game.ts';
import type { Link } from '../link.ts';
import { Face, cx } from '../ui.tsx';

const IDEAS = ['Evidências', 'Raça Negra', 'Mamonas Assassinas', 'Ivete Sangalo', 'Legião Urbana', 'Marília Mendonça', 'Queen', 'ABBA', 'Sandy e Junior', 'Tim Maia'];

export function Search({ link, view, done }: { link: Link; view: View; done: () => void }) {
  const [text, setText] = useState('');
  const [karaoke, setKaraoke] = useState(true);
  const [state, setState] = useState<{ busy?: boolean; error?: string; videos?: Video[] }>({});
  const [chosen, setChosen] = useState<Video | null>(null);
  const turn = useRef(0);
  const input = useRef<HTMLInputElement>(null);

  const search = async (q: string, only = karaoke) => {
    if (!q.trim()) return;
    const mine = ++turn.current;
    setChosen(null);
    setState({ busy: true });
    input.current?.blur();
    let next: typeof state;
    try {
      const r = await fetch(`/api/search?karaoke=${only ? 1 : 0}&q=${encodeURIComponent(q)}`);
      const body = await r.json();
      next = r.ok ? { videos: body.videos } : { error: body.error };
    } catch {
      next = { error: 'Sem conexão com a festa. Tente de novo.' };
    }
    if (mine === turn.current) setState(next);
  };

  return (
    <div className="stack">
      <form className="searchbar" role="search" onSubmit={(e) => { e.preventDefault(); void search(text); }}>
        <input ref={input} type="search" enterKeyHint="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Música, artista ou link do YouTube" aria-label="Buscar música" />
        <button className="btn primary">Buscar</button>
      </form>
      <label className="toggle slim">
        <input type="checkbox" role="switch" checked={karaoke} onChange={(e) => { setKaraoke(e.target.checked); void search(text, e.target.checked); }} />
        <span>Só versões de karaokê</span>
      </label>

      {!state.busy && !state.videos && !state.error && (
        <div className="ideas" aria-label="Sugestões">
          {IDEAS.map((i) => <button key={i} className="chip" onClick={() => { setText(i); void search(i); }}>{i}</button>)}
        </div>
      )}
      {state.busy && <p className="muted" role="status">Procurando no YouTube…</p>}
      {state.error && <p className="strip bad" role="alert">{state.error}</p>}
      {state.videos?.length === 0 && <p className="muted">Nada que toque fora do YouTube. Tente outro nome ou desligue o filtro de karaokê.</p>}
      <ul className="results">
        {state.videos?.map((v) => {
          const queued = view.queue.some((e) => e.video.id === v.id);
          return (
            <li key={v.id}>
              <button className={cx('result', chosen?.id === v.id && 'on')} disabled={queued} aria-expanded={chosen?.id === v.id} onClick={() => setChosen(chosen?.id === v.id ? null : v)}>
                <span className="thumb"><img src={thumb(v.id)} alt="" loading="lazy" />{v.sec > 0 && <i>{formatSec(v.sec)}</i>}</span>
                <span className="grow"><b>{v.title}</b><small>{queued ? 'Já está na fila' : v.author}</small></span>
              </button>
              {chosen?.id === v.id && <AddForm link={link} view={view} video={v} done={() => { setChosen(null); done(); }} />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function AddForm({ link, view, video, done }: { link: Link; view: View; video: Video; done: () => void }) {
  const [partner, setPartner] = useState<string | null>(null);
  const me = view.players.find((p) => p.id === view.me!.id)!;
  const duel = view.mode === 'duelo';
  const others = view.players.filter((p) => p.id !== me.id && !p.onlyWatch && (view.mode !== 'times' || p.team === me.team));
  const add = () => {
    link.send({ t: 'add', videoId: video.id, partner });
    done();
  };
  if (view.mode === 'roleta') {
    return <div className="addform"><p>A roleta decide quem canta. Não conte para ninguém.</p><button className="btn primary big" onClick={add}>Jogar no pote</button></div>;
  }
  return (
    <div className="addform">
      {others.length > 0 && (
        <fieldset className="partners">
          <legend>{duel ? 'Contra quem?' : 'Quem canta?'}</legend>
          <label className="chip"><input type="radio" name="partner" checked={!partner} onChange={() => setPartner(null)} /><span>{duel ? '🎲 Sorteio' : 'Só eu'}</span></label>
          {others.map((p) => (
            <label key={p.id} className="chip"><input type="radio" name="partner" checked={partner === p.id} onChange={() => setPartner(p.id)} /><span><Face player={p} /> {duel ? '' : 'Eu e '}{p.name}</span></label>
          ))}
        </fieldset>
      )}
      <button className="btn primary big" onClick={add}>{duel ? 'Lançar o duelo' : 'Pôr na fila'}</button>
    </div>
  );
}
