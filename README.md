# Island Chaos

Jogo 3D de navegador: TypeScript, Three.js, Rapier 3D e Vite.

## Rodar

    npm install
    npm run dev            # desenvolvimento
    npm run check          # TypeScript
    npm run build          # producao em dist/ (hospedar por http)
    npm run build:single   # um unico HTML em dist-single/
    npm run assets         # refaz os modelos (precisa de: pip install bpy)

## Marcos

- [x] 1. Ilha, personagem, fisica, camera, controles de PC e celular, moedas e baus
- [x] 2. Personagem da Meshy com 8 animacoes, 3 visoes de camera
- [x] 3. Combate: remo, cocos, pisao, vidas; caranguejos e caranguejo gigante
- [x] 4. Barco pilotavel com canhao, tubaroes, polvo gigante
- [x] 5. EventManager (IDLE > WARNING > PREPARATION > ACTIVE > RECOVERY > COOLDOWN) e tsunami
- [x] 6. Vulcao, tempestade e alerta antecipado com contagem
- [x] 6b. Comida, gravetos, fogueira e recuperacao de vida
- [x] 7. Modo Sobrevivencia, inventario, construcao, arvores, Ilha Negra
- [ ] 7b. Modo Contra o Tempo, medalhas, recompensas
- [ ] 8. Musica, ajustes de volume e sensibilidade
- [ ] 9. CrazyGamesAdapter, LocalPlatformAdapter e teste de desempenho

## Base para multiplayer

Ainda nao ha rede, mas o codigo ja separa o que ela vai precisar (`src/net/protocol.ts`):

- `Game.exec(jogador, comando)` e o unico caminho para mudar o mundo a pedido de alguem;
- `PlayerState` guarda vida, mochila e pontos de UM jogador;
- inimigos e eventos escolhem alvo na lista `Api.players`;
- o acaso da simulacao sai da semente da partida;
- `Game.snapshot()` devolve o mundo em JSON (cerca de 3 KB).

Falta: transporte (ex.: Supabase Realtime), anfitriao que manda, interpolacao e desenho dos outros jogadores.

## Onde mexer

| Pasta | Responsabilidade |
|---|---|
| `src/data/config.ts` | velocidade, pulo, arrancada, camera, pontos |
| `src/data/layout.ts` | posicao de morros, ponte, plataformas e baus |
| `src/data/strings.ts` | textos em portugues, ingles e espanhol |
| `src/world/height.ts` | altura do terreno: usada pela malha, colisao, agua e minimapa |
| `src/player/PlayerController.ts` | movimento (sem visual) |
| `src/player/PlayerView.ts` | modelo e animacao: e aqui que entra outro personagem |
| `src/enemies/` | caranguejos, tubaroes e polvo |
| `src/vehicles/Boat.ts` | barco |
| `src/events/` | desastres; um novo so implementa `IslandEvent` |
| `src/survival/` | itens, peixes, fogueiras, coleta (`Nodes`) e construcoes (`Builds`) |
| `src/data/recipes.ts` | custo e resistencia de cada construcao |
| `src/gameplay/Director.ts` | ritmo do modo Sobrevivencia |
| `src/world/sea.ts` | nivel do mar, usado por fisica, barco e agua |
| `src/gameplay/` | regras, combate e projeteis |
| `blender/` | scripts e .blend dos modelos; `hero.blend` e o personagem da Meshy |

Abrir com `#test` no fim do endereco expoe `window.game` para testes automaticos.
