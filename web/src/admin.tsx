// Comandos da festa, usados na TV e no celular dos ajudantes.
import { useState } from 'react';
import { MODES, TEAMS } from '../../shared/game.ts';
import type { ClientMsg, Mode, Settings, View } from '../../shared/game.ts';
import { Face, cx } from './ui.tsx';

type Send = (msg: ClientMsg) => void;

export function Confirm({ label, ask, onYes, className }: { label: string; ask: string; onYes: () => void; className?: string }) {
  const [open, setOpen] = useState(false);
  if (!open) return <button className={cx('btn', className)} onClick={() => setOpen(true)}>{label}</button>;
  return (
    <div className="confirm" role="group" aria-label={ask}>
      <p>{ask}</p>
      <button className="btn danger" onClick={() => { setOpen(false); onYes(); }}>{label}</button>
      <button className="btn ghost" onClick={() => setOpen(false)}>Cancelar</button>
    </div>
  );
}

export function Transport({ view, send }: { view: View; send: Send }) {
  const { phase, stage } = view;
  return (
    <div className="transport">
      {!view.started && <button className="btn primary" onClick={() => send({ t: 'start' })}>Começar a festa</button>}
      {phase === 'calling' && <>
        <button className="btn primary" onClick={() => send({ t: 'ready' })}>Soltar a música</button>
        <button className="btn" onClick={() => send({ t: 'skip' })}>{view.mode === 'roleta' ? 'Girar de novo' : 'Chamar o próximo'}</button>
      </>}
      {phase === 'singing' && stage && <>
        <button className="btn primary" onClick={() => send({ t: 'pause', on: !stage.paused })}>{stage.paused ? 'Continuar' : 'Pausar'}</button>
        <button className="btn" onClick={() => send({ t: 'finish' })}>{view.mode === 'livre' ? 'Encerrar música' : 'Ir para a votação'}</button>
        <button className="btn" onClick={() => send({ t: 'skip' })}>Pular sem nota</button>
      </>}
      {phase === 'voting' && <button className="btn primary" onClick={() => send({ t: 'skip' })}>Fechar votação</button>}
      {phase === 'result' && <button className="btn primary" onClick={() => send({ t: 'skip' })}>Próxima música</button>}
      {phase === 'podium' && <button className="btn primary" onClick={() => send({ t: 'rematch' })}>Revanche</button>}
      <label className="volume">
        <span>Volume</span>
        <input type="range" min="0" max="100" step="5" value={view.volume} onChange={(e) => send({ t: 'volume', value: Number(e.target.value) })} />
      </label>
    </div>
  );
}

export function ModePicker({ view, send }: { view: View; send: Send }) {
  const [wanted, setWanted] = useState<Mode | null>(null);
  const choose = (mode: Mode) => {
    if (mode === view.mode) return;
    if (view.songsPlayed) setWanted(mode);
    else send({ t: 'mode', mode });
  };
  return (
    <div className="modes">
      {(Object.keys(MODES) as Mode[]).map((m) => (
        <button key={m} className={cx('mode', m === view.mode && 'on')} aria-pressed={m === view.mode} onClick={() => choose(m)}>
          <b>{MODES[m].name}</b>
          <small>{MODES[m].short}</small>
        </button>
      ))}
      {wanted && (
        <div className="confirm" role="group">
          <p>Mudar para {MODES[wanted].name} zera o placar. A fila continua.</p>
          <button className="btn danger" onClick={() => { send({ t: 'mode', mode: wanted }); setWanted(null); }}>Mudar de modo</button>
          <button className="btn ghost" onClick={() => setWanted(null)}>Cancelar</button>
        </div>
      )}
    </div>
  );
}

const TOGGLES: [keyof Settings, string, string][] = [
  ['challenges', 'Desafios', 'A plateia escolhe um mico para quem vai cantar. Cumpriu, ganha meio ponto.'],
  ['secretVotes', 'Voto secreto', 'As notas aparecem sem o nome de quem deu.'],
  ['fairQueue', 'Rodízio', 'Quem está há mais tempo sem cantar vem primeiro.'],
  ['notes', 'Recados na TV', 'A galera manda mensagens curtas para a tela.'],
];

export function SettingsForm({ view, send }: { view: View; send: Send }) {
  const s = view.settings;
  return (
    <div className="settings">
      {TOGGLES.map(([key, label, help]) => (
        <label key={key} className="toggle">
          <input type="checkbox" role="switch" checked={s[key] as boolean} onChange={(e) => send({ t: 'settings', patch: { [key]: e.target.checked } })} />
          <span><b>{label}</b><small>{help}</small></span>
        </label>
      ))}
      <div className="stepper">
        <span><b>Músicas por pessoa na fila</b></span>
        <button className="btn" aria-label="Menos" disabled={s.maxPerPerson <= 1} onClick={() => send({ t: 'settings', patch: { maxPerPerson: s.maxPerPerson - 1 } })}>−</button>
        <output>{s.maxPerPerson}</output>
        <button className="btn" aria-label="Mais" disabled={s.maxPerPerson >= 10} onClick={() => send({ t: 'settings', patch: { maxPerPerson: s.maxPerPerson + 1 } })}>+</button>
      </div>
    </div>
  );
}

export function PeopleAdmin({ view, send }: { view: View; send: Send }) {
  const [open, setOpen] = useState<string | null>(null);
  if (!view.players.length) return <p className="muted">Ninguém entrou ainda.</p>;
  return (
    <ul className="people">
      {view.players.map((p) => (
        <li key={p.id} className={cx(!p.online && 'offline')}>
          <button className="person" aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? null : p.id)}>
            <Face player={p} />
            <span className="grow"><b>{p.name}</b>
              <small>{[view.mode === 'times' && TEAMS[p.team].name, p.cohost && 'ajudante', p.onlyWatch && 'só plateia', !p.online && 'celular bloqueado'].filter(Boolean).join(', ')}</small>
            </span>
            <span className="more" aria-hidden="true">{open === p.id ? 'Fechar' : 'Opções'}</span>
          </button>
          {open === p.id && (
            <div className="person-actions">
              <button className="btn" onClick={() => send({ t: 'cohost', id: p.id, on: !p.cohost })}>{p.cohost ? 'Tirar de ajudante' : 'Tornar ajudante'}</button>
              {view.mode === 'times' && <button className="btn" onClick={() => send({ t: 'team', id: p.id })}>Trocar de time</button>}
              <Confirm label="Expulsar" ask={`Expulsar ${p.name}? As músicas da pessoa saem da fila.`} onYes={() => send({ t: 'kick', id: p.id })} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
