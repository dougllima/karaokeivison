# Karaokeivison

- `server/party.ts`: regras e fases da festa, sem rede nem relógio. Toda regra nova entra aqui, com teste em `test/party.test.ts`.
- `server/app.ts`: HTTP e WebSocket. `shared/game.ts`: tipos, protocolo e textos dos modos.
- `web/src/tv` é a TV (`/tv`); `web/src/phone` é o celular (`/`); `web/src/admin.tsx` serve aos dois.
- `web/src/pixel`: bonecos e ícones desenhados em código. `arte/`: gera os fundos de `web/src/arte` (`cd arte && python quintal.py [palco|nota|podio|fone]`).
- Comandos: `npm run dev`, `npm test`, `npm run typecheck`, `npm run build`.

## Visual
- Dentro da tela do aparelho é videokê (fita VHS, letra Archivo, letreiro VT323); fora dela, tudo é pixel art. O celular é o controle remoto do videokê.
- A cena da TV tem 480 × 270 pontos; um ponto é `var(--n)` (1rem / 6). Posicione com `box()` de `tv/parts.tsx`.
- Reações, selos, times e prêmios trafegam como emoji, mas a tela mostra `<Icon id>`: emoji novo precisa de desenho em `pixel/icones.ts`.
- O resultado sai primeiro na TV, depois do suspense (`suspense()` em `ui.tsx`); nada pode mostrar a nota antes.

## Armadilhas
- O celular abre por `http://IP`, que não é contexto seguro: sem `crypto.randomUUID`, wake lock, clipboard ou microfone. Teste pelo IP, não por localhost.
- O Node roda o TypeScript direto: imports com `.ts`, sem enum nem parameter properties.
- O CSS da TV e o do celular são carregados juntos: escope as classes para não colidir.
- Não cubra o vídeo com elementos (regra do player do YouTube).
- `data/` guarda a festa e a senha do Wi-Fi; nunca versionar.
- Interface e commits em português.
