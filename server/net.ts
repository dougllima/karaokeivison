import { createSocket } from 'node:dgram';
import { networkInterfaces } from 'node:os';

/** IP da rota padrão. Pegar o primeiro da lista erra em PC com Hyper-V, WSL ou VPN. Não envia nenhum pacote. */
export function defaultIp(): Promise<string | null> {
  return new Promise((resolve) => {
    const s = createSocket('udp4');
    const done = (ip: string | null) => {
      s.close();
      resolve(ip);
    };
    s.once('error', () => done(null));
    s.connect(53, '8.8.8.8', () => done(s.address().address));
  });
}

export function listIps(): { name: string; ip: string }[] {
  return Object.entries(networkInterfaces()).flatMap(([name, list]) =>
    (list ?? []).filter((a) => a.family === 'IPv4' && !a.internal).map((a) => ({ name, ip: a.address })),
  );
}

export const isLoopback = (addr: string | undefined) => !!addr && /^(::1|(::ffff:)?127\.)/.test(addr);
