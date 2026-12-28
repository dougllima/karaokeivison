import { useState } from 'react';
import type { View } from '../../../shared/game.ts';
import { Confirm, ModePicker, PeopleAdmin, SettingsForm } from '../admin.tsx';
import type { Link } from '../link.ts';
import { joinUrl } from './scenes.tsx';

export function SettingsPanel({ link, view, close }: { link: Link; view: View; close: () => void }) {
  const { send } = link;
  const tv = view.tv!;
  const [ssid, setSsid] = useState(tv.wifi?.ssid ?? '');
  const [pass, setPass] = useState(tv.wifi?.pass ?? '');
  return (
    <aside className="panel" aria-label="Ajustes" onKeyDown={(e) => e.key === 'Escape' && close()}>
      <header className="spread"><h1>Ajustes</h1><button className="btn" autoFocus onClick={close}>Fechar</button></header>

      <h2>Modo de jogo</h2>
      <ModePicker view={view} send={send} />
      {view.mode === 'times' && <button className="btn" onClick={() => send({ t: 'shuffle' })}>Sortear os times de novo</button>}

      <h2>Regras</h2>
      <SettingsForm view={view} send={send} />

      <h2>Pessoas</h2>
      <p className="muted">Ajudantes controlam a festa pelo celular. Quem entra primeiro já vira ajudante.</p>
      <PeopleAdmin view={view} send={send} />

      <h2>Wi-Fi na tela</h2>
      <p className="muted">Mostra um QR que conecta o celular ao Wi-Fi. A senha fica só neste PC e no QR da TV.</p>
      <form className="wifi" onSubmit={(e) => { e.preventDefault(); send({ t: 'tv:wifi', wifi: ssid ? { ssid, pass } : null }); }}>
        <label className="field"><span>Nome da rede</span><input value={ssid} onChange={(e) => setSsid(e.target.value)} autoComplete="off" /></label>
        <label className="field"><span>Senha</span><input value={pass} onChange={(e) => setPass(e.target.value)} type="password" autoComplete="off" /></label>
        <button className="btn primary">Mostrar na TV</button>
        {tv.wifi && <button type="button" className="btn" onClick={() => { setSsid(''); setPass(''); send({ t: 'tv:wifi', wifi: null }); }}>Remover</button>}
      </form>

      <h2>O celular não conecta?</h2>
      <ol className="help">
        <li>O celular precisa estar no mesmo Wi-Fi do PC, não no 4G nem na rede de convidados.</li>
        <li>Se o Windows perguntar sobre o Node.js, permita em redes privadas.</li>
        <li>Se ainda falhar, troque o endereço abaixo e leia o QR de novo.</li>
      </ol>
      <label className="field"><span>Endereço no QR</span>
        <select value={tv.ip} onChange={(e) => send({ t: 'tv:ip', ip: e.target.value })}>
          {!tv.ips.some((i) => i.ip === tv.ip) && <option>{tv.ip}</option>}
          {tv.ips.map((i) => <option key={i.ip} value={i.ip}>{i.ip} ({i.name})</option>)}
        </select>
      </label>
      <p className="muted">{joinUrl(view)}</p>

      <h2>Encerrar</h2>
      {view.songsPlayed > 0 && view.phase !== 'podium' && <Confirm label="Ir para o pódio" ask="Encerrar a partida e mostrar o pódio?" onYes={() => { send({ t: 'podium' }); close(); }} />}
      <Confirm label="Festa nova" ask="Apagar pessoas, fila e placar? Todo mundo precisa entrar de novo." onYes={() => { send({ t: 'reset' }); close(); }} />
    </aside>
  );
}
