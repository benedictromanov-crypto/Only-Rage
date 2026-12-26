# Only Rage — Arquitetura

HTML/CSS/JS puro. Sem build. Nenhum arquivo acima de 250 linhas.

## Árvore

```
index.html
css/style.css
css/effects.css
css/tower.css
src/state.js
src/main.js
src/data/skills.js
src/data/enemies.js
src/data/items.js
src/data/events.js
src/systems/combat.js
src/systems/qte.js
src/systems/enemyAttack.js
src/systems/tower.js
src/view/stageView.js
src/view/enemyStage.js
src/view/traumaOverlays.js
src/view/hitboxDebug.js
src/view/attackCanvas.js
src/view/canvasBlood.js
src/view/hudView.js
src/view/qteView.js
src/view/towerView.js
src/view/background.js
src/audio/synth.js
```

## Hierarquia DOM

```
#world-viewport
  #bg-layer
  #light-overlay
  #enemy-stage
  #penitent-layer
  <canvas id="fx-canvas">
#trauma-layer        (fora do viewport)
#hud-layer           (fora do viewport)
#qte-layer           (fora do viewport)
#modal-layer         (fora do viewport)
```

## gameState (schema)

```json
{
  "floor": 0,
  "depth": 0,
  "mode": "MENU | EXPLORE | COMBAT | EVENT | LOOT",
  "modal": null,
  "difficultyMode": "puro | folego",
  "hitstopTimer": 0,
  "slowMoTimer": 0,
  "redPaletteTimer": 0,
  "timeScale": 1,
  "runTimeSec": 0,
  "audioMuted": false,
  "deathCause": null,
  "deathLocation": null,
  "player": {},
  "enemy": null,
  "combat": {},
  "qte": null,
  "tower": {
    "choices": [],
    "history": [],
    "bonusLootActive": false,
    "seenMilestones": []
  },
  "event": null,
  "log": []
}
```

Detalhes de `player`, `enemy`, `combat` e `qte` seguem `docs/GDD.md`.
