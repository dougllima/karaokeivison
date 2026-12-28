# Karaokeivison

- `server/party.ts`: regras e fases da festa, sem rede nem relógio. Toda regra nova entra aqui, com teste em `test/party.test.ts`.
- `server/app.ts`: HTTP e WebSocket. `shared/game.ts`: tipos, protocolo e textos dos modos.
- `web/src/tv` é a TV (`/tv`); `web/src/phone` é o celular (`/`); `web/src/admin.tsx` serve aos dois.
- Comandos: `npm run dev`, `npm test`, `npm run typecheck`, `npm run build`.

## Armadilhas
- O celular abre por `http://IP`, que não é contexto seguro: sem `crypto.randomUUID`, wake lock, clipboard ou microfone. Teste pelo IP, não por localhost.
- O Node roda o TypeScript direto: imports com `.ts`, sem enum nem parameter properties.
- O CSS da TV e o do celular são carregados juntos: escope as classes para não colidir.
- Não cubra o vídeo com elementos (regra do player do YouTube).
- `data/` guarda a festa e a senha do Wi-Fi; nunca versionar.
- Interface e commits em português.
