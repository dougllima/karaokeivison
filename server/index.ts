import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { createApp } from './app.ts';
import { createYouTube } from './youtube.ts';

const root = join(import.meta.dirname, '..');
const has = (flag: string) => process.argv.includes(flag);
const port = Number(process.env.PORT) || 3333;

function openBrowser(url: string) {
  const [cmd, args] =
    process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  spawn(cmd as string, args as string[], { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}

try {
  const app = await createApp({ port, root, youtube: createYouTube(), dataFile: join(root, 'data', 'festa.json'), dev: has('--dev') });
  const tv = `http://localhost:${app.port}/tv`;
  console.log(`
  KARAOKEIVISON no ar

  TV (neste PC) .......... ${tv}
  Celulares .............. ${app.joinUrl()}
  TV em outro aparelho ... ${app.joinUrl()}/tv?k=${app.tvKey}

  Deixe esta janela aberta. Ctrl+C encerra.
`);
  if (has('--open')) openBrowser(tv);
  for (const sig of ['SIGINT', 'SIGTERM'] as const) process.once(sig, () => void app.close().then(() => process.exit(0)));
} catch (err) {
  if ((err as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw err;
  const ours = await fetch(`http://localhost:${port}/api/ping`)
    .then((r) => r.json())
    .then((j) => (j as { app?: string }).app === 'karaokeivison', () => false);
  if (ours) {
    console.log('A festa já está rodando em outra janela. Abrindo a TV.');
    openBrowser(`http://localhost:${port}/tv`);
  } else {
    console.error(`A porta ${port} está ocupada por outro programa. Defina a variável de ambiente PORT com outra porta.`);
    process.exitCode = 1;
  }
}
