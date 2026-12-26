# Only Rage — Status

Checklist de fases (20 no total).

- [x] Fase 1/20 — Docs base: `GDD.md`, `ARCHITECTURE.md`, `ASSETS.md`, `STATUS.md`
- [x] Fase 2/20 — Base: `index.html`, `css/style.css`, `css/effects.css`, `src/state.js`, `src/main.js`
- [x] Fase 3/20 — `src/view/stageView.js`: fundo, tocha, viewmodel do penitente, câmera, efeitos e overlays de trauma
- [x] Fase 4/20 — `src/data/skills.js`: dados das 5 habilidades do penitente + anti-softlock
- [x] Fase 5/20 — `src/data/enemies.js`: Carcereiro da Fenda (4 habilidades, HP oculto por membro) + `spawnEnemy`, `pickEnemyForFloor`, `pickBossForFloor` com escala por stratum
- [x] Fase 6/20 — Camadas do inimigo (`src/view/enemyStage.js`, reexportado por `stageView.js`), mira 1–5 e calibrador `?debug=hitbox` (`src/view/hitboxDebug.js`)
- [x] Fase 7/20 — `src/view/attackCanvas.js`: motor canvas HiDPI de golpes e partículas de sangue (`src/view/canvasBlood.js`) em `gameDt`
- [x] Fase 8/20 — Coreografia em 1ª pessoa (`src/view/stageView.js`): dash, impacto, hold em `gameDt`, recuo, ataque inimigo e `resetCameraChoreo`; `updateCameraChoreo` no loop de `src/main.js`
- [x] Fase 9/20 — `src/systems/combat.js`: motor ATB, telegrafia, guarda e habilidades (callbacks `fx`); Q/W/E/R/Espaço em `src/main.js`
- [x] Fase 10/20 — `executePlayerSkillImpact` em `src/systems/combat.js`: precisão, eficácia, escudo, decepação com paleta vermelha, stagger e fase 2 do chefe; ligação em `src/main.js`
- [x] Fase 11/20 — `src/systems/qte.js` (rolagem de aparo e QTE de volta única) e `src/systems/enemyAttack.js` (aposta de sangue `B`, resultado do aparo, dano do golpe); ligação em `src/systems/combat.js` e `src/main.js`.
- [x] Fase 12/20 — `applyEnemyHit` em `src/systems/enemyAttack.js`: vantagem, integridade e desmembramento do jogador; sangramento em `updateCombat`; ligação em `src/main.js` e `src/view/stageView.js`
- [x] Fase 13/20 — `src/view/hudView.js` e `src/view/qteView.js`: HUD de combate (trilho de habilidades, barras, topo com HP global e metragem, silhueta SVG, log), anel QTE e aposta de sangue; `css/style.css` e ligação em `src/main.js`. Itens Z/X/C só exibidos (uso ainda pendente); HELP apenas pausa
- [x] Fase 14/20 — `src/data/items.js` (consumíveis Z/X/C/B, enxerto inicial, `getItem`, `getGraftBonuses`); `useItemInCombat` e `finalizeCombatVictory` em `src/systems/combat.js`; `graftBonus` delega para `getGraftBonuses`; teclas Z/X/C e botões do HUD em `src/main.js` e `src/view/hudView.js`; enxerto equipado em `src/state.js`. `combat.js` com 291 linhas (acima do limite de 250)
- [x] Fase 15/20 — `src/systems/stress.js` (`addStress`, reexportado por `combat.js`): Resolve Check (paranoia ou fúria lúcida), infarto com sobrevivência única, `false_miss` com +10 de estresse e golpe pleno; banner em `src/view/hudView.js` e micro-tremor em `css/effects.css`. Itens e vitória movidos para `src/systems/combatItems.js` (`combat.js` abaixo de 250 linhas)
- [x] Fase 16/20 — `src/systems/tower.js` (escala abissal, portais, salas, custo da escada, marcos) e `src/view/towerView.js` + `css/tower.css` (arcos, cartões, minimapa); `getBackgroundForState` em `src/view/background.js` (reexportado por `stageView.js`); ligação em `hudView.js` e `main.js`. `ALTAR` e `ABYSS_EVENT` ainda são cartões sem efeito; fundos em `.jpg`
- [ ] Fase 17/20
- [ ] Fase 18/20
- [ ] Fase 19/20
- [ ] Fase 20/20
