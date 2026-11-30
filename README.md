# Pindorama

[Jogar Pindorama no navegador](https://joaopaulosbdev.github.io/pindorama/dist/index.html)

Jogo de navegador em português para uma pessoa e três adversários computacionais. A meta é chegar a 10 pontos. A partida é salva no navegador.

## Rodar e testar

Abra `dist/index.html` no navegador, ou execute `node preview.cjs` e acesse `http://127.0.0.1:7843/`. A prévia e os testes usam apenas o Node.js, sem pacotes externos.

Execute `node --test engine.test.cjs` para verificar o motor e simular partidas inteiras. O teste cobre fundação, produção, temporais, construções, trocas, alternância de turnos e vitória.

## Estrutura para salas privadas

- `dist/engine.js` é o motor independente do navegador. Ele gera um estado serializável e aplica comandos com jogador e revisão. Um comando inválido ou com revisão defasada preserva o estado anterior.
- `dist/app.js` usa `snapshot()` e `submit(command)` de um adaptador local. `dist/board.js` desenha o mapa a partir do estado. Os bots propõem comandos e passam pela mesma validação que a pessoa.
- Para o modo online, a sala manterá o estado completo no servidor e associará cada participante autenticado a um assento. O servidor atribuirá o jogador ao comando pela sessão, sorteará mapa e dados, aplicará alterações em ordem por sala e enviará a cada participante apenas a própria mão e os totais públicos das demais. Os comandos deverão carregar uma revisão e um identificador para reenvios. O cliente deverá carregar um retrato atualizado ao entrar ou se reconectar.
- Criação por convite, autenticação, armazenamento e sincronização de salas privadas são trabalho futuro. A publicação estática executa a partida solo no navegador.
