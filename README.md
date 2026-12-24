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

## Cooperativo (2 a 4 jogadores)
Um aparelho, o anfitriao, manda no mundo (`Game.run`); cada aparelho so move o proprio boneco.
- `src/net/session.ts`: sala, codigo, queda, volta e troca de anfitriao (mandato = `epoch`).
- `src/net/transport.ts`: fora do Claude o Supabase so apresenta os jogadores e o jogo corre direto entre eles (WebRTC); quem tiver a rede bloqueada segue pelo Supabase. Dentro do Claude usa a capacidade `room`. `?net=local` testa em abas, `?p2p=0` forca o reserva. `Board` e o mural do "Jogar agora".
- `PROTO` em `src/net/config.ts`: aumente quando mudar os pacotes, para versoes diferentes nao se misturarem.
- `src/net/names.ts`: filtro de nomes. Frases prontas em `says` (`strings.ts`), cada um le no seu idioma.
- `src/platform/crazy.ts`: SDK da CrazyGames (nome da conta, convite, sala, silenciar, desligar frases). So carrega no site deles.
- Sala aberta: partida nova sozinha 12 s depois do fim.
- `src/net/link.ts`: pacotes. Comandos tem numero, sao reenviados ate confirmar e executados uma vez so (item nao duplica).
- `src/gameplay/Crew.ts`: membro (vida, mochila) e boneco dos outros.
- `src/vehicles/Boat.ts`: 4 lugares (`crew`) e `captain`; o aparelho do capitao conduz, o anfitriao cuida da vida do barco.
- Morte: perde mochila e cocos, mantem a lanca, volta ao acampamento em 7 s. Todos caidos ao mesmo tempo = fim.
- Queda: lugar no barco liberado em 6 s, mochila guardada por 2 min e depois vai para o bau.
- Nunca coloque a chave `service_role` do Supabase no jogo.

## Evolucao (Etapa A da expansao)
- `src/data/progress.ts`: curva de XP, nivel e quanto cada acao rende. Nivel, XP e conchas ficam salvos no aparelho (`save.ts`).
- A XP e decidida pelo anfitriao (`Game.xp`) e chega a cada jogador por recado; o cliente manda o proprio nivel no pacote `up`.
- `src/data/recipes.ts`: cada receita tem aba, emoji, nivel minimo e bancada exigida. Ferramentas: machado e picareta de madeira, pedra e ferro.
- Bancada no acampamento (`Game.bench`), com 3 niveis compartilhados por todos. Ferramentas so se fazem perto dela.
- `NEED` em `src/survival/Nodes.ts`: ferramenta certa quebra mais rapido e rende mais; ferro pede picareta, obsidiana pede picareta de pedra.
- Modelos novos em `blender/build_assets.py`: axe0-2, pick0-2, bench0-2.
- Plano completo: documento "Island Chaos 3.0, plano de expansao".

## Dia e noite (Etapa B)
- `src/world/DayNight.ts`: 4 min de dia e 2 de noite, calculados do relogio da partida (igual em todos, sem rede).
- A noite chegam siris da sombra (`Crabs.shade`) e morcegos (`src/enemies/Bats.ts`); somem ao amanhecer. O anfitriao decide quantos.
- Fogueira acesa = circulo seguro de 6 m (`Fires.lit`): monstro nao entra e aparece o escudo.
- `src/data/missions.ts`: 3 missoes do dia, iguais para todos na mesma data, pagam conchas e XP. Ficam no menu e na pausa.

## Animais (Etapa C)
- `src/pets/Pets.ts`: papagaio (nivel 5, 3 frutas), tartaruga (nivel 5, 2 peixes crus), onca (nivel 10, 5 assados + coleira da forja).
- Domado: segue o dono e fica salvo no aparelho (`save.pets`), volta em toda partida. O anfitriao simula todos.
- Papagaio mostra os baus no mapa; tartaruga fica sempre na agua e serve de montaria no mar (o jogador nada segurando nela, 2,8x mais rapido, e solta ao pisar em terra); onca briga com siris e morcegos e pode ser montada (1,75x).
- Onca sem vida vira filhote e cresce no proximo amanhecer.

## Pendente
Piratas (`src/enemies/Pirates.ts` e so o encaixe), anuncios e progresso na conta da CrazyGames, testes com o SDK real.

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

## Bonecos

8 visuais (Clássico, Mar, Selva, Coral, Uva, Sol, Noite, Lima): o menu tem ◀ ▶ para escolher, e a escolha fica salva. Cada visual repinta colete, short, cabelo e pele sobre a mesma textura (`src/player/Looks.ts`). No cooperativo ninguém fica igual: se dois escolhem o mesmo, quem chegou depois na sala usa o próximo livre.

Montaria: na onça o boneco senta com as pernas para os lados e as mãos à frente, sem o balanço do idle; na tartaruga ele nada atrás dela segurando o casco (`RIDE` e `SEAT` em `PlayerView.ts`).

## Pesca

Vara de pescar (nível 2, bancada 1: 3 madeiras e 2 folhas) e molinete (nível 6, bancada 2: 2 ferros, 2 madeiras e 2 folhas). De frente para a água, "🎣 Pescar" arremessa; quando morde, toque ⚔️ para fisgar e segure ⚔️ para puxar. Na luta o peixe dispara e puxa: se a linha passa do limite por um tempo ela arrebenta, se a linha acaba ele escapa, e puxar para o lado contrário dele cansa o peixe. Peixes por profundidade: sardinha (raso), robalo (médio), garoupa (fundo), atum (alto-mar ou barco, molinete), peixe dourado (noite, molinete, +15 conchas). O baú afundado (bolhas no mar entre a ilha e a Ilha Negra) só sai com molinete e dá ferro, obsidiana e pederneira. Dá para pescar do barco parado. A luta roda no aparelho de quem pesca; o anfitrião confere a captura (vara, intervalo, baú ainda no fundo). Missão do dia: pescar 3 peixes.

Papagaio: voa ao lado do dono, à altura da cabeça, sem cobrir o rosto.

## Construção 2.0 — entrega 2A

Modo construção com peças numa grade de 2 m (andar de 2,4 m). Ele abre pelo botão 🧱 ou pela tecla N. Barra com as categorias Estruturas, Defesa e Decoração; cada peça mostra o custo, o material que falta e o nível em que libera. O fantasma fica verde quando a peça cabe e vermelho quando não, e o aviso diz o motivo: água, chão torto, já ocupado, sem apoio ou perto de algo. Controles: ↻ gira 90° (R), ⬆⬇ muda o andar (E/Q), ✅ ou o botão de golpe coloca, 🗑️ remove (X), ↶ desfaz e ↷ refaz (Ctrl+Z/Ctrl+Y), ✖ sai (Esc).

Encaixe: o piso vai no centro da célula e na altura do piso vizinho ou do topo das paredes; a parede vai na borda, em cima do piso ou de outra parede; o telhado vai no topo das paredes; a escada ocupa 2 células e sobe um andar. Peças: piso de bambu e de madeira, parede de palha e de madeira, janela, porta que abre, escada, telhado de palha e de madeira, cerca, tocha (espanta monstros da noite) e cama. As de madeira pedem nível 4 e bancada 1. O material sai da mochila e, perto do acampamento, do baú. Desfazer em até 60 s devolve tudo; remover depois devolve metade. Telhado construído protege de pedra e raio como a tenda.

Rede: os comandos `bp`, `br` e `bd` são conferidos pelo anfitrião, que refaz a mesma conta de encaixe (`src/building/Placement.ts`); a lista de peças vai no pacote de estado. Desenho com uma malha instanciada por modelo (`src/building/Pieces.ts`), limite de 600 peças.

Ilha Própria (modo novo no menu e na sala): mundo que fica salvo no aparelho do dono da ilha (`island-chaos:isle1`: semente, peças, baú e hora), sem fim de jogo (quem cai volta no acampamento), desastres mais espaçados. Aventura e Sobrevivência também têm as peças, mas sem salvar.

## Um modo só, guia, cama, remo e motor

- O menu agora tem um botão **Jogar** (a Ilha Própria, que fica salva: tesouros, polvo, noites, pesca e construção juntos) e o **Cooperativo**. Aventura e Sobrevivência continuam no código para testes, mas fora do menu.
- **Guia para crianças** (`src/progression/guide.ts`): 9 passos com desenho e frase curta (gravetos, remo, barco, fogueira, vara, peixe, construir, dormir, 4 baús). O passo feito vira ✅ e fica salvo.
- **Cama** 🛏️: à noite, "😴 Dormir" pula para o amanhecer (no cooperativo, quando todos deitam). De dia ela só vira o ponto de volta quando a pessoa cai.
- **Remo** 🛶 (3 gravetos, nível 1): sem ele o capitão não rema e o boneco briga no soco. **Motor** ⚙️ (nível 7, bancada 2: 3 ferros, 3 pedras, 2 gravetos): o barco anda sem remar e 55% mais rápido.
- **Pesca mais fácil**: a mordida espera 2,2 s, segurar o botão na espera não puxa a isca, peixe pequeno não arrebenta a linha, peixe grande novo (Marlim gigante, alto-mar, molinete), e o peixe pego aparece grande em cima da cabeça.
- Sem o contorno amarelo quando algo cobre o boneco.
- Árvores novas: palmeira alta, árvore larga e bananeira. O cais ficou livre de árvores.
- No modo construção a peça gira sozinha para o lado que o boneco olha; ↻ acrescenta 90°.

## Menino e menina

Só os personagens em estilo desenho: Menina (Aventureira) e Menino (Aventureiro), modelos próprios feitos na Meshy com esqueleto Mixamo e 9 animações. Na primeira vez o jogo pergunta "Quem vai jogar?" com dois cartões grandes, a menina de um lado e o menino do outro, e quatro bolinhas de cor da camiseta embaixo; o mesmo seletor fica no menu. Os visuais 16 a 23 em `Looks.ts` (16 e 18 a 20 menino; 17 e 21 a 23 menina); as cores trocam só a camiseta (`tintShirt`). Saves com bonecos antigos (0 a 15, escondidos) viram o novo do mesmo gênero. No cooperativo quem repete visual recebe a próxima cor livre. Fotos dos cartões em `src/assets/pk/`. `WHO=boy python3 blender/merge_any.py` junta os GLB da Meshy (em `blender/boy` e `blender/girl`, fora do git por tamanho) em `src/assets/hero_boy.glb/.jpg`.

## Guia para crianças

Na primeira partida um papagaio dá boas-vindas e ensina em 3 toques: andar (maozinha no joystick), bater (maozinha no remo) e seguir as setinhas. Depois vêm as 9 missões em ordem (`progression/guide.ts`): setinhas amarelas no chão e uma seta grande pulando sobre o alvo (`progression/Trail.ts`), a maozinha 👆 aponta o botão certo (martelo, 🧱, usar, bater), cada missão feita solta confete e "Muito bem!", e o 🔊 lê a frase em voz alta. Tocar no cartão abre a lista de todas as missões (feitas, a de agora e as próximas). No barco o boneco senta no banco; o capitão sem motor rema com o remo na mão (`BOAT` em `PlayerView.ts`).

## Piratas

`enemies/Pirates.ts`: a partir do nível 2 (ilha e sobrevivência), a cada 4 a 5,5 minutos um navio pirata (modelo da Meshy, `src/assets/ship.glb`) vem do mar, ancora perto da praia mais próxima dos jogadores e desce 2 + 1 por jogador (até 6) piratas em estilo desenho (Meshy, esqueleto Mixamo: parado, andando, correndo, golpe e caindo; `src/assets/pirate.glb/.jpg`). O último é o capitão (maior, 5 de vida); os outros têm 3. Eles cercam o jogador mais perto e batem com 1 de dano; sem ninguém perto vão ao acampamento. Vencidos todos, deixam ferro, pedra e frutas na praia e XP, e o navio vai embora; se ninguém lutar, voltam ao navio depois de 90 s. As setinhas do guia levam ao pirata mais perto. O anfitrião decide; os outros recebem navio e piratas no pacote `q`. Os bichos de estimação ficam mais longe: o papagaio voa em roda a 3 m e por cima, a onça espera a 3,6 m e só anda quando o dono se afasta.

## Botões (HUD 2)

Layout de jogo de celular: à esquerda o joystick; à direita os botões em arco, com o de bater grande (92 px) no canto, pular ao lado, arremessar e correr por cima, e o de usar (vermelho, pulsando) aparece só quando há algo para fazer. Embaixo, no meio, a barra rápida estilo Minecraft com Mochila, Criar e Construir com nome. Pausa e câmera ficam pequenas ao lado do minimapa; no modo ilha o cronômetro some. O guia vira uma pílula no alto. Construção: a barra de peças fica embaixo (no retrato, em cima) e os botões de girar, subir, descer, apagar, desfazer e sair tomam o lugar dos botões de ação, com ✅ no de bater para colocar.
