# Karaokeivison

Karaokê de churrasco: a TV toca vídeos do YouTube e a galera usa o celular para escolher música, dar nota, reagir e escolher o mico de quem canta. Funciona na rede local, sem conta, sem app e sem chave de API.

## Começar

Precisa de Node 22.18 ou mais novo, internet no PC e os celulares no mesmo Wi-Fi.

```powershell
npm install
npm start
```

No Windows, dá para usar o duplo clique em `festa.cmd`. A tela da TV abre no navegador e mostra o QR code. Se o Windows perguntar sobre o Node.js, permita em redes privadas.

## Modos

| Modo | Como funciona |
| --- | --- |
| Só zoeira | Sem nota; conta as reações da plateia |
| Show de calouros | Nota de 1 a 10, ganha a melhor média |
| Duelo | Dois revezam a mesma música e a plateia escolhe |
| Times | Dois times se alternam; o voto de cada time pesa metade |
| Roleta | Músicas em segredo no pote; sorteia a música e quem canta |

Cada pessoa monta um boneco, que aparece na plateia da TV com o nome nas costas e levanta a plaquinha com a nota que deu. Quem preferir voto secreto liga em Ajustes.

Quem entra primeiro vira ajudante e controla a festa pelo celular (aba Comando).

## Desenvolvimento

`npm run dev`, `npm test`, `npm run typecheck`. A porta padrão é 3333 (variável `PORT`).

Os cenários em pixel art são gerados por `arte/quintal.py` (Python com Pillow e NumPy); só é preciso rodar para mudar o desenho.

A busca usa `youtubei.js`, que não é oficial e pode quebrar: tente `npm update youtubei.js`. Colar o link do vídeo continua funcionando.
