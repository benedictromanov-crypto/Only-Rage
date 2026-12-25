# Only Rage — Pesquisa de Referência e Plano de Desenvolvimento

Documento de design e planejamento de **Only Rage**, um jogo 2D em primeira pessoa, de descida por uma torre invertida, com combate por turnos sob pressão de tempo, desmembramento e dificuldade brutal. Inclui referências, sistemas propostos, escopo de MVP e um fluxo de trabalho pensado para Claude web (plano gratuito) com acesso à API do GitHub.

---

## 1. Visão em uma frase

Você desce uma torre que cresce para baixo, cada andar mais cruel que o anterior; o combate é por turnos, mas o inimigo nunca espera, e cada decisão (qual membro cortar, quando bloquear, quando arriscar um combo) custa sangue, sanidade ou um braço.

### Pilares de design

1. **Pressão, não pausa** — o tempo corre durante a escolha. Hesitar é uma decisão.
2. **O corpo é o recurso** — membros são HP, equipamento e habilidades ao mesmo tempo, para você e para o inimigo.
3. **Ler o inimigo** — todo ataque perigoso é telegrafado; a dificuldade vem de reagir, não de adivinhar.
4. **Sorte que você pode influenciar** — as janelas de QTE aparecem por chance, mas status e escolhas aumentam essa chance.
5. **Descer é fácil, voltar é impossível** — a torre pune o recuo.

---

## 2. Referências e o que tirar de cada uma

| Jogo / obra | O que estudar | O que roubar para o seu jogo |
|---|---|---|
| [Fear & Hunger](https://en.wikipedia.org/wiki/Fear_&_Hunger) | Combate por turnos com mira em partes do corpo e perda permanente de membros | Cada parte do inimigo tem HP próprio e ataques atrelados a ela; cortar o braço da espada remove aquele ataque ([wiki do Fear & Hunger](https://fearandhunger.fandom.com/wiki/Combat_System_and_Strategies)) |
| Fear & Hunger (detalhe) | Pernas destruídas derrubam o inimigo e anulam a evasão da cabeça no turno seguinte ([LP Beach](https://lpbeach.co.uk/viewtopic.php?t=1544)) | Combos de desmembramento: perna → queda → cabeça exposta |
| Fear & Hunger (jogador) | Perder um braço impede escudo e armas de duas mãos; perder os quatro membros é morte ([wiki.gg](https://fearandhunger.wiki.gg/wiki/Dismemberment)) | Membros do jogador como "slots" de equipamento e ação |
| [Darkest Dungeon](https://www.gamedeveloper.com/design/game-design-deep-dive-i-darkest-dungeon-s-i-affliction-system) | Stress chega a 100 e dispara um teste: aflição (ruim) ou virtude (bom) | Barra de Sanidade com momento dramático de "teste de resolução" |
| Darkest Dungeon (Death's Door) | Com 0 HP o herói não morre: entra em Porta da Morte e cada golpe tem chance de ser fatal ([wiki oficial](https://darkestdungeon.wiki.gg/wiki/Getting_Started)) | Estado "Por um fio" — tensão máxima sem morte instantânea |
| Darkest Dungeon II | A resistência ao golpe fatal cai 10% a cada golpe sobrevivido ([wiki oficial](https://darkestdungeon.wiki.gg/wiki/Death's_Door_(Darkest_Dungeon_II))) | Porta da Morte que piora a cada golpe, para não virar "loteria infinita" |
| Darkest Dungeon (Luz) | Luz baixa aumenta stress e dano inimigo, mas também loot e críticos ([wiki oficial](https://darkestdungeon.wiki.gg/wiki/Getting_Started)) | Tocha/lamparina como trade-off risco × recompensa |
| [Active Time Battle (Final Fantasy)](https://en.wikipedia.org/wiki/Active_Time_Battle) | Cada combatente tem relógio próprio; no modo Active, o inimigo ataca enquanto você navega no menu | Base do seu "turno que não para" |
| ATB (lição de design) | O primeiro protótipo do ATB era só "quem é mais rápido age" e virava apertar botão sem pensar; foi refeito com tempos de espera e ações lentas para golpes fortes ([Edgepedia](https://www.edgepedia.org/active-time-battle)) | Ações fortes devem ter tempo de preparo (e poder ser interrompidas) |
| [Clair Obscur: Expedition 33](https://blog.playstation.com/2024/07/29/clair-obscur-expedition-33-devs-discuss-classic-turn-based-rpg-inspiration-and-real-time-mechanics/) | "Reactive turn-based": no turno inimigo você esquiva, pula ou apara em tempo real | Fase de defesa reativa com bloqueio e contra-ataque |
| Clair Obscur (risco × recompensa) | Esquiva tem janela maior e anula dano; aparar é mais difícil mas gera contra-ataque ([Xbox Wire](https://news.xbox.com/en-us/2024/08/28/clair-obscur-expedition-33-combat-breakdown-preview/)) | Dois tipos de defesa: "Recuar" (fácil) e "Aparar" (difícil, recompensa alta) |
| Clair Obscur (lição de playtest) | Combos de 6 golpes geravam "cascata de falhas"; os devs facilitaram o último golpe e reduziram o "ruído" de stats e ações ([MobileSyrup](https://mobilesyrup.com/2025/11/27/clair-obscur-expedition-33-devs-combat-hard-juicy)) | Poucas ações por turno; combos curtos no começo |
| [The Legend of Dragoon](https://legendofdragoon.org/wiki/Additions) | Additions: combos por apertos cronometrados, com contra-ataque inimigo no meio exigindo outro botão | Seu QTE de combo, com "virada" do inimigo no meio |
| Legend of Dragoon (alerta) | Crítica da IGN: combos longos e obrigatórios cansaram depois de ~20h ([wiki Fandom](https://legendofdragoon.fandom.com/wiki/Additions)) | Combos devem ser opcionais e raros (por isso a ideia de "só se a sorte der" é boa) |
| [Fallout V.A.T.S.](https://fallout.fandom.com/wiki/VATS) | Mostra % de acerto por parte do corpo e a barra de condição de cada membro | UI de mira: % de acerto + HP do membro + efeito ao destruir |
| [Made in Abyss](https://madeinabyss.fandom.com/wiki/The_Abyss) | Descer é livre; subir causa a "Maldição", cada vez pior por camada, até ser fatal | Tema da torre invertida: recuar custa corpo e mente |
| Punch-Out!! (Nintendo) | Combate em primeira pessoa baseado em ler "tells" do inimigo | Referência visual e de leitura para a câmera em 1ª pessoa |
| Etrian Odyssey / Legend of Grimrock | Dungeon crawlers em primeira pessoa por grade | Navegação entre salas do andar |

---

## 3. O sistema de combate

### 3.1 Estrutura do turno: "Relógio Vivo"

Uma variação de ATB, simplificada para uma luta 1 contra 1 (ou 1 contra 2–3 no máximo).

```
[Relógio do Jogador] ████████░░  -> quando enche, abre a JANELA DE DECISÃO
[Relógio do Inimigo] ██████░░░░  -> quando enche, o inimigo TELEGRAFA e ataca
```

- Os dois relógios enchem ao mesmo tempo, com velocidade baseada em Agilidade.
- **Janela de decisão**: quando seu relógio enche, você tem X segundos (ex.: 3–5 s) para escolher ação e alvo. O relógio do inimigo continua correndo.
- Se o tempo acabar, o personagem faz **"Hesitar"** (perde o turno e ganha um pouco de Medo).
- Para não virar caos: ao abrir a janela, o mundo entra em **câmera lenta (ex.: 25% de velocidade)**, não em pausa. Isso dá tempo de pensar sem quebrar a regra de "o inimigo não para".
- **Ações fortes têm preparo** (ex.: golpe pesado demora 1,5 s para sair). Se o inimigo te acertar durante o preparo, a ação é cancelada — lição direta do ATB.

### 3.2 Telegrafia (o inimigo avisa antes)

Todo ataque do inimigo tem 3 fases:

1. **Aviso** (0,6–1,2 s): o membro que vai atacar pisca (Fear & Hunger faz isso), som característico.
2. **Golpe**: o momento em que a janela de defesa acontece.
3. **Recuperação**: janela curta em que o inimigo fica exposto.

Ler o aviso é a habilidade central do jogador. O aviso também diz **qual membro seu está em risco** (ícone de braço/perna no HUD).

### 3.3 Mira por membro

Cada criatura é uma lista de partes:

| Parte | HP | Evasão | Efeito ao destruir |
|---|---|---|---|
| Cabeça | Baixo | Muito alta | Morte instantânea (na maioria) |
| Tronco | Alto | Baixa | Morte |
| Braço da arma | Médio | Média | Remove o ataque principal |
| Braço livre | Baixo | Média | Remove agarrar / bloquear |
| Pernas | Baixo | Baixa | Derruba: zera evasão da cabeça no próximo turno |
| Partes especiais | Varia | Varia | Ex.: ferrão, olhos, boca, órgão exposto |

Regras extras que dão profundidade:

- **Inimigo em pânico**: tirar os dois braços pode deixar o inimigo mais perigoso (ataques desesperados). O guia de Fear & Hunger aponta exatamente isso com os Guards que, sem braços, passam a dar investidas todo turno ([Steam](https://steamcommunity.com/sharedfiles/filedetails/?id=3586432145)).
- **Membros moribundos**: um membro com HP baixo, mas não destruído, ataca mais fraco e mais lento.
- **Troféus**: membros cortados podem virar item (comida, reagente, arma improvisada).

### 3.4 Membros do jogador

Você só tem braços e pernas como alvos "recuperáveis"; cabeça e tronco são o HP principal.

| Perda | Efeito |
|---|---|
| Braço esquerdo | Sem escudo, sem armas de duas mãos, sem QTE de bloqueio com escudo |
| Braço direito | Ataca com a mão fraca (−dano, −precisão) |
| Uma perna | Relógio enche 25% mais devagar; esquiva fica mais difícil |
| Duas pernas | Rasteja; não pode fugir; só ataques baixos |
| Tudo | Morte (com a cena de "parar de respirar", como em Fear & Hunger) |

Formas raras de recuperar: próteses grotescas (ganham uma habilidade, perdem outra), enxerto de membro de inimigo (com efeito colateral) e altares muito raros.

### 3.5 QTE de defesa (bloqueio)

Durante o **Golpe** do inimigo, se as condições forem atendidas, aparece uma janela:

- **Recuar** (fácil): janela larga (ex.: 350 ms), reduz o dano à metade, não protege o membro.
- **Aparar** (difícil): janela curta (ex.: 120 ms), anula o dano e abre **contra-ataque gratuito** no membro que atacou.
- **Sacrificar** (ação deliberada): você escolhe tomar o golpe em outro membro (ex.: "protejo a cabeça com o braço").

**Quando a janela aparece** (sua ideia de "se a sorte der e os status forem o bastante"):

```
chance_QTE = base_do_ataque
           + (Reflexo_jogador − Rapidez_ataque) × 3%
           + bônus_Sorte (rolagem 1d20 ≥ limiar)
           − Medo × 1%
           − penalidade_de_membros_perdidos
```

- Se a chance falhar, não aparece janela nenhuma: você só toma o golpe. Isso é brutal, mas coerente.
- Mostre sempre um pequeno indicador antes do golpe (ex.: olho aberto = vai ter janela; olho fechado = não vai), para que a falta de janela seja informação, e não frustração.
- **Tamanho da janela** também depende de status: `janela_ms = base + Reflexo × 8 − Medo × 4`.

### 3.6 QTE de combo (ataque)

Ao acertar um golpe, pode surgir uma **Corrente** (inspirada nas Additions):

- Aparece só se: rolagem de Sorte passar **e** o inimigo estiver desequilibrado (perna destruída, após um Aparar, ou atordoado).
- Sequência de 2 a 4 apertos no ritmo (o círculo que fecha sobre o alvo, como em Legend of Dragoon).
- Cada acerto aumenta dano **no membro alvo**; o último acerto pode **transbordar** para o membro vizinho.
- **Virada do inimigo**: em inimigos fortes, no meio da corrente o alvo fica vermelho e você precisa apertar o botão de defesa em vez do de ataque. Errar encerra o combo e você toma dano.
- Os combos começam com 2 apertos e crescem com o progresso, para evitar a "cascata de falhas" que os devs de Clair Obscur viram nos playtests.

### 3.7 Porta da Morte ("Por um Fio")

- Ao chegar a 0 HP, você entra em **Por um Fio**: cada golpe tem chance de ser fatal.
- Resistência inicial de 60%, caindo 10% a cada golpe sobrevivido (modelo de Darkest Dungeon II).
- Nesse estado as janelas de Aparar ficam **maiores** (adrenalina): uma mecânica de virada que gera histórias.

### 3.8 Sanidade / Medo

- Sobe com: ver um membro seu ser cortado, luz baixa, hesitar, inimigos "impossíveis", subir de andar.
- Ao chegar a 100: **Teste de Resolução** com tela dramática.
  - Falha → **Aflição**: Pânico (janela de decisão menor), Paranoia (às vezes ataca o membro errado), Desespero (pode hesitar sozinho).
  - Sucesso → **Lucidez**: janelas de QTE maiores e chance de combo maior até o fim do andar.

### 3.9 Luz (lamparina)

| Luz | Efeito |
|---|---|
| Alta | Telegrafia mais longa, menos Medo |
| Média | Normal |
| Baixa | Telegrafia mais curta, mais Medo, mais loot e mais críticos |
| Zero | Inimigos especiais aparecem; algumas partes do corpo ficam invisíveis na mira |

Isso cria a escolha: economizar óleo e lutar no escuro para ganhar mais, ou gastar e lutar com segurança.

---

## 4. A torre invertida

### 4.1 Estrutura

- Cada **andar** é um pequeno labirinto em grade, navegado em primeira pessoa (5–9 salas).
- Tipos de sala: combate, evento, descanso (raro), loja macabra, armadilha, chefe.
- A cada 3–5 andares, uma **Camada** com tema, inimigos e regras próprias.

### 4.2 Camadas sugeridas

| Camada | Tema | Regra especial |
|---|---|---|
| 1. O Átrio Afundado | Ruínas de uma catedral de cabeça para baixo | Tutorial cruel: inimigos humanos, desmembramento básico |
| 2. Os Pendentes | Corpos pendurados do "teto" (que é o chão de cima) | Inimigos atacam de cima: as pernas viram partes mais expostas |
| 3. A Carne Arquitetônica | Paredes vivas | O próprio cenário tem membros que podem ser cortados |
| 4. O Poço Silencioso | Escuridão quase total | Luz se esgota 2× mais rápido; telegrafia só por som |
| 5. A Raiz | Fundo da torre / a coisa que a sustenta | Chefes compostos de muitas partes, estilo Ghoul de Fear & Hunger |

### 4.3 A "Maldição da Subida" (ideia de Made in Abyss)

- Descer é livre. **Voltar um andar** aplica uma penalidade que piora por camada: na 1, só Medo; na 2, perde Luz; na 3, alucinações (inimigos falsos na mira); na 4, sangramento; na 5, é impossível voltar.
- Isso transforma cada escada para baixo numa decisão pesada e reforça o tema sem precisar de texto.

### 4.4 Progressão entre runs

Escolha uma das duas (não as duas no MVP):

- **Roguelite**: morreu, recomeça do topo, mas desbloqueia itens/classes permanentes.
- **Herdeiro**: o próximo personagem encontra o cadáver do anterior no andar onde morreu e pode saquear (ou comer) o que sobrou.

---

## 5. Ideias para incrementar além do básico

1. **Inimigos que aprendem**: se você sempre corta o braço direito primeiro, inimigos da mesma espécie começam a proteger esse braço.
2. **Membro como arma**: o braço cortado do inimigo pode ser usado como arma por alguns turnos.
3. **Ferimentos persistentes**: cortes que não foram tratados viram infecção no andar seguinte (Fear & Hunger usa infecção como motivo para amputar).
4. **Fuga como estratégia**: fugir mantém o dano que você causou no inimigo (o "kiting" de Fear & Hunger); volte depois para terminar.
5. **Moedas de destino**: alguns ataques inimigos são cara ou coroa letal, mas uma ação de "Guarda" no turno certo garante o resultado (outra ideia direta de Fear & Hunger).
6. **Pactos**: entidades da torre oferecem poder em troca de um membro (você escolhe qual perder).
7. **Silêncio da UI**: quanto maior o Medo, menos informação o HUD mostra (somem os números de HP das partes, depois as porcentagens).
8. **Sons como telegrafia**: na Camada 4, os avisos são só sonoros. Ótimo para tensão e barato de produzir.
9. **Chefes de múltiplas fases por desmembramento**: cada parte destruída muda o padrão de ataque, não só a vida.
10. **Diário do corpo**: tela que mostra seu corpo atual com cicatrizes, próteses e enxertos. Isso fortalece o apego ao personagem.

---

## 6. Escopo e roadmap

Comece pequeno. O risco número um de projetos solo com IA é tentar fazer tudo de uma vez.

### Fase 0 — Esqueleto (1–2 sessões)
- Repositório no GitHub, página no GitHub Pages funcionando com um "Olá, torre".
- Estrutura de pastas e arquivo `DESIGN.md` com este documento resumido.

### Fase 1 — Protótipo de combate (o coração)
- 1 jogador, 1 inimigo (um "Carcereiro" humanoide com 6 partes).
- Relógio Vivo, janela de decisão, Hesitar.
- Mira por membro com % de acerto e HP por parte.
- Telegrafia com membro piscando.
- **Critério de pronto**: a luta é tensa e divertida com quadrados coloridos, sem arte nenhuma.

### Fase 2 — Reação
- QTE de Recuar e Aparar com fórmula de chance.
- Contra-ataque após Aparar.
- Perda de membros do jogador com efeitos.

### Fase 3 — Brutalidade
- Por um Fio, Sanidade e Teste de Resolução.
- QTE de combo (Corrente) com virada do inimigo.
- 3 inimigos diferentes.

### Fase 4 — Torre
- Navegação em primeira pessoa por grade, 3 andares, sala de descanso.
- Luz, Maldição da Subida.
- Primeiro chefe.

### Fase 5 — Conteúdo e polimento
- Arte, som, mais camadas, progressão entre runs.

---

## 7. Arquitetura técnica para o Claude web gratuito

### 7.1 Limitações a considerar

- O Claude web não roda `npm`, não testa o jogo e não vê o resultado; ele **escreve arquivos e faz commits** pelo GitHub.
- O plano gratuito tem limite de mensagens e de contexto: sessões longas "esquecem" o começo.
- **Modelo: Sonnet 5.6.** Intensidade recomendada por tipo de tarefa:

| Intensidade | Quando usar | Exemplos |
|---|---|---|
| **Média (padrão)** | A maior parte do trabalho | Implementar um arquivo de até ~250 linhas, ligar uma mecânica nova, ajustar a UI |
| **Alta** | Só quando a tarefa exige pensar em várias partes ao mesmo tempo | Máquina de estados do combate, timing do Relógio Vivo com câmera lenta, QTE sincronizado com animação, bug que você não consegue reproduzir |
| **Baixa** | Tarefas mecânicas | Atualizar `STATE.md`, revisar JSON gerado pelo Gemini, renomear algo, commit de arquivos prontos |

Na intensidade alta o modelo pensa mais antes de responder, o que tende a gastar mais do limite do plano gratuito. Por isso ela não deve ser o padrão. Mesmo com o Sonnet, continue pedindo uma coisa por vez e citando o arquivo exato.

- **As 15 ferramentas de escrita do GitHub pedem confirmação a cada uso**. Cada arquivo salvo separadamente é um clique a mais; prefira commits que enviem vários arquivos de uma vez (ver 7.7).
- Conclusão: o projeto precisa ser **sem etapa de build**, com **arquivos pequenos** e **dados separados do código**.

### 7.2 Stack recomendada

- **HTML + CSS + JavaScript puro com ES Modules**, sem bundler.
- **Canvas 2D** para a cena em primeira pessoa (inimigo, efeitos de sangue, tremor de câmera) e **DOM/CSS** para menus e HUD (é mais fácil para a IA acertar).
- **GitHub Pages servindo direto da branch `main`** (Settings → Pages → Deploy from branch). Sem GitHub Actions, sem Node. Projetos com Vite/TypeScript, como o [Stormsworn](https://github.com/cadendane-droid/stormsworn/blob/main/docs/DESIGN.md), exigem um workflow de build no Actions, o que é mais uma coisa para quebrar.
- Alternativa: **Phaser via CDN**, se você quiser tweens, partículas e cenas prontas. Se usar, fixe a versão no link do CDN: o design doc do Stormsworn alerta que a tag `latest` no npm já aponta para o Phaser 4.x.

### 7.3 Estrutura de pastas

```
/index.html
/css/style.css
/js/main.js              -> inicializa e troca de cenas
/js/core/clock.js        -> Relógio Vivo (tempo, câmera lenta)
/js/core/rng.js          -> RNG com semente (para reproduzir bugs)
/js/combat/combat.js     -> máquina de estados do combate
/js/combat/targeting.js  -> mira por membro, % de acerto
/js/combat/qte.js        -> janelas de Recuar/Aparar/Corrente
/js/combat/ai.js         -> escolha de ataque do inimigo
/js/entities/body.js     -> modelo de corpo (partes, HP, efeitos)
/js/ui/hud.js
/js/ui/render.js         -> desenho no canvas
/data/enemies/*.json     -> inimigos como dados
/data/attacks.json
/data/floors.json
/docs/DESIGN.md
/docs/STATE.md           -> "onde paramos" (crucial com IA)
```

Regra: **nenhum arquivo acima de ~250 linhas**. Assim o Claude consegue ler e reescrever um arquivo inteiro por mensagem.

### 7.4 Máquina de estados do combate

```
IDLE -> (relógios correndo)
  -> PLAYER_DECIDE   (câmera lenta, timer de decisão)
       -> PLAYER_WINDUP (preparo; pode ser interrompido)
       -> PLAYER_STRIKE -> [COMBO_QTE?] -> RESOLVE
  -> ENEMY_TELEGRAPH (membro pisca, indicador de janela)
       -> ENEMY_STRIKE -> [DEFENSE_QTE?] -> RESOLVE
  -> RESOLVE (dano, membros, sanidade, morte?) -> IDLE
```

### 7.5 Exemplo de inimigo como dados

```json
{
  "id": "carcereiro",
  "nome": "Carcereiro",
  "agilidade": 9,
  "partes": [
    { "id": "cabeca",   "hp": 12, "evasao": 0.75, "aoDestruir": "morte" },
    { "id": "tronco",   "hp": 60, "evasao": 0.10, "aoDestruir": "morte" },
    { "id": "bracoD",   "hp": 25, "evasao": 0.25, "aoDestruir": "remove:cutelada" },
    { "id": "bracoE",   "hp": 18, "evasao": 0.25, "aoDestruir": "remove:agarrar" },
    { "id": "pernaD",   "hp": 15, "evasao": 0.15, "aoDestruir": "derrubar" },
    { "id": "pernaE",   "hp": 15, "evasao": 0.15, "aoDestruir": "derrubar" }
  ],
  "ataques": [
    { "id": "cutelada", "parte": "bracoD", "dano": 18, "aviso_ms": 900,
      "rapidez": 6, "alvoMembro": "braco", "chanceCorte": 0.25, "baseQTE": 0.55 },
    { "id": "agarrar",  "parte": "bracoE", "dano": 6,  "aviso_ms": 700,
      "rapidez": 4, "efeito": "preso", "baseQTE": 0.70 },
    { "id": "investida","condicao": "semBracos", "dano": 14, "aviso_ms": 500,
      "rapidez": 8, "baseQTE": 0.35 }
  ]
}
```

Com isso, criar inimigos novos é só escrever JSON, sem mexer no código. É barato em mensagens do Claude.

### 7.6 Fluxo de trabalho por sessão

1. Abra uma conversa nova para cada tarefa (economiza contexto).
2. Primeira mensagem: o prompt "Abrir cada sessão" da seção 7.9 (`github_get_me` + `github_get_file_contents` em `docs/STATE.md`).
3. Peça **uma** tarefa pequena e concreta.
4. Peça para o Claude fazer commit com mensagem clara.
5. Teste no GitHub Pages (pelo celular ou PC).
6. Ao final, peça: "Atualize `docs/STATE.md` com o que foi feito, bugs conhecidos e próximo passo".
7. Use branches para experimentos arriscados (`feat/qte`) e só junte na `main` quando funcionar.

Dica: antes de commitar uma mecânica nova, peça ao Claude para montar uma **versão isolada em um único HTML** (por exemplo, só o QTE de Aparar) e teste dentro da própria conversa, se a visualização de artefatos estiver disponível no seu plano. Ajuste a sensação e só depois integre ao repositório.

### 7.7 Mapa exato das ferramentas (via AnythingMCP)

O AnythingMCP é a ponte: é por ele que o Claude chama GitHub, Gemini e Nominatim.

#### GitHub — leitura (28 ferramentas, sem confirmação)

| Ferramenta | Uso no projeto |
|---|---|
| `github_get_me` | Primeiro teste de cada sessão: confirma qual conta o token usa |
| `github_get_file_contents` | **A mais importante.** Ler `docs/STATE.md`, `docs/DESIGN.md` e o arquivo que vai ser editado antes de mexer |
| `github_search_code` | Achar onde uma função ou evento é usado (ex.: `playerReady`) antes de renomear algo |
| `github_search_repositories` | Encontrar o repositório pelo nome |
| `github_list_commits` | Ver o que mudou na última sessão; ajuda a achar o commit que quebrou algo |
| `github_list_issues` / `github_search_issues` | Usar Issues como lista de tarefas e bugs (uma issue por mecânica) |
| `github_list_pull_requests` / `github_pull_request_read` | Revisar experimentos feitos em branch antes de juntar |
| `github_list_releases` | Marcar versões jogáveis (v0.1 = protótipo de combate) |

#### GitHub — escrita (15 ferramentas, cada uso pede confirmação)

As capturas não mostram os nomes das 15 de escrita. Peça ao Claude: "liste as 15 ferramentas de escrita do GitHub com o nome exato". No servidor MCP oficial do GitHub, as de escrita costumam incluir criar repositório, criar branch, criar ou atualizar um arquivo, enviar vários arquivos num commit só (`push_files`), criar issue e criar ou fazer merge de pull request. Se existir a de vários arquivos, use sempre ela: uma confirmação por tarefa em vez de uma por arquivo.

Uma etapa que provavelmente precisa ser manual: **ativar o GitHub Pages** (Settings → Pages → Deploy from branch → `main` / root). Faça isso uma vez pelo navegador.

#### Gemini — 10 ferramentas (só leitura, ou seja, não mexem no repositório)

| Ferramenta | Uso no projeto |
|---|---|
| `gemini_generate_text` (padrão `gemini-3.1-flash-lite`, barato) | **Trabalho braçal**: gerar em lote o JSON de inimigos, nomes, descrições, falas e textos de lore. O Claude só revisa e faz o commit. Economiza suas mensagens e o contexto do Claude |
| `gemini_generate_content` (multi-turno + Google Search) | Segunda opinião sobre design e balanceamento, e pesquisa com busca na web ("como Clair Obscur define a janela de aparar?") |
| `gemini_analyze_file_url` | **Os "olhos" do projeto.** O Claude não vê o jogo rodando, mas o Gemini consegue analisar uma imagem por link público. Tire um print do jogo, suba em `/docs/prints/` no repositório e peça para o Gemini analisar o link `raw.githubusercontent.com/...`: "o HUD está legível? o membro que pisca está claro?" |
| `gemini_count_tokens` (grátis) | Medir o tamanho de um arquivo antes de pedir ao Claude para reescrevê-lo. Se um arquivo passar de uns 3–4 mil tokens, divida |
| `gemini_embed_text` / `gemini_batch_embed_texts` | Não são necessárias agora. Só servem se o projeto ficar enorme e você quiser busca por significado nos documentos |
| `gemini_list_models` / `gemini_get_model` | Ver se há modelo mais forte disponível para uma revisão de código mais difícil |
| `gemini_list_files` / `gemini_get_file` | Consultar arquivos já enviados ao Gemini; uso ocasional |

Observação: segundo a resposta do próprio Claude nas capturas, geração de imagem não está nesse conjunto. Para arte, use outra ferramenta e suba os PNGs no repositório.

#### Nominatim — 4 ferramentas (busca de endereços e coordenadas do OpenStreetMap)

`nominatim_search`, `nominatim_reverse`, `nominatim_lookup` e `nominatim_status` não têm uso real numa torre fictícia. Pode deixar desligado para não ocupar contexto do Claude com ferramentas que não serão usadas.

### 7.8 Divisão de papéis entre as IAs

| Tarefa | Quem faz |
|---|---|
| Ler o estado do projeto e escrever/commitar código | Claude (GitHub leitura + escrita) |
| Gerar conteúdo em volume (inimigos, textos, tabelas de loot) | Gemini `generate_text` |
| Revisar se uma fórmula ou regra está justa; pesquisar referência | Gemini `generate_content` com busca |
| Ver se o jogo está visualmente certo | Gemini `analyze_file_url` em print hospedado no repositório |
| Medir o tamanho de arquivos | Gemini `count_tokens` |
| Testar e sentir o jogo | Você, no GitHub Pages |

Atenção: o link `raw.githubusercontent.com` só é público se o **repositório for público**. O GitHub Pages gratuito também exige repositório público. Se quiser manter o código privado, suba os prints em outro lugar público só para a análise.

### 7.9 Prompts prontos

**Abrir cada sessão (cole sempre no início)**
> Use `github_get_me` para confirmar a conta. Depois use `github_get_file_contents` para ler `docs/STATE.md` do repositório `benedictromanov-crypto/Only-Rage`. Me resuma em 5 linhas onde paramos e qual é o próximo passo. Não escreva nada ainda.

**Gerar conteúdo com o Gemini e commitar com o Claude**
> Chame `gemini_generate_text` pedindo 3 inimigos da Camada 1 no formato JSON exato abaixo, com nomes e descrições em português. Revise se os números estão dentro destes limites: HP da cabeça 8–15, evasão da cabeça 0,6–0,8, dano 5–20. Corrija o que estiver fora e salve cada um em `data/enemies/` num único commit. [colar o JSON do Carcereiro como modelo]

**Revisão visual**
> Use `gemini_analyze_file_url` no link `https://raw.githubusercontent.com/benedictromanov-crypto/Only-Rage/main/docs/prints/combate-01.png` e pergunte: o HUD está legível? Dá para saber qual membro do inimigo vai atacar? Algo está sobreposto? Depois me traga a lista de correções em ordem de prioridade.

**Segunda opinião de balanceamento**
> Use `gemini_generate_content` para avaliar esta fórmula de chance de QTE para um jogador com Reflexo 5 e Medo 60 contra um ataque de rapidez 8. Ela fica injusta? Sugira ajustes. [colar fórmula da seção 3.5]

**Iniciar o projeto**
> Crie no repositório `benedictromanov-crypto/Only-Rage` a estrutura de pastas abaixo, com HTML/CSS/JS puro em ES Modules, sem build, pronto para GitHub Pages servindo da branch main. Crie `docs/DESIGN.md` com os pilares e `docs/STATE.md` vazio. [colar estrutura da seção 7.3]

**Protótipo do relógio**
> Leia `docs/STATE.md`. Implemente `js/core/clock.js`: dois relógios (jogador e inimigo) que enchem por Agilidade; quando o do jogador enche, emite evento `playerReady` e o tempo global passa para 25% até o jogador escolher ou acabar a janela de 4 s (então emite `hesitate`). Sem dependências. Máximo 150 linhas. Faça commit e atualize STATE.md.

**QTE de aparar**
> Implemente `js/combat/qte.js` com uma função `openDefenseWindow({chance, janelaRecuarMs, janelaAparMs})` que retorna uma Promise resolvendo `"aparar" | "recuar" | "falhou" | "sem_janela"`. Use a tecla Espaço para aparar e Shift para recuar, e toque na tela no celular. Desenhe um anel que fecha sobre o membro alvo. Use o RNG com semente de `rng.js`.

**Balanceamento**
> Aqui estão os dados do Carcereiro e do jogador. Simule mentalmente 5 lutas com um jogador médio (acerta 60% dos aparar) e me diga quantos turnos dura a luta e com que frequência o jogador perde um braço. Sugira ajustes nos números, sem mudar o código.

---

## 8. Riscos e como evitar

| Risco | Prevenção |
|---|---|
| Combate frustrante em vez de difícil | Toda falha deve ser legível: o jogador precisa saber por que perdeu o braço |
| QTE cansativo (o problema de Legend of Dragoon) | QTE raro, curto e opcional; nunca obrigatório para causar dano básico |
| Muita informação na tela | Poucas ações por turno (Atacar, Defender, Item, Fugir); stats escondidos atrás de um botão |
| Escopo explodindo | Só passe de fase quando a anterior estiver divertida com quadrados coloridos |
| IA quebrando arquivos antigos | Arquivos pequenos, STATE.md atualizado, branches para experimentos |
| Bugs impossíveis de reproduzir | RNG com semente e um botão de debug para mostrar a semente atual |
| Conteúdo gráfico | Defina classificação etária desde o início e, se quiser, um filtro de "gore reduzido" |

---

## 9. Próximo passo sugerido

Faça a **Fase 1 com quadrados coloridos**: um jogador, o Carcereiro, o Relógio Vivo e a mira por membro. Se nesse estado a luta já der frio na barriga, o resto do jogo tem base sólida para crescer.
