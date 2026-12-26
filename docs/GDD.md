# Only Rage — GDD

Jogo 2D de turno/ATB, estilo Darkest Dungeon + Fear & Hunger. Sangue, brutalidade, descida infinita.

## Loop

`MENU` (inclui `SKILL TREE` — botão desativado, rótulo `EM BREVE`) → `EXPLORE` → `COMBAT` / `EVENT` / `LOOT` → desce rumo a `-1.000.000.000m`.

- Chefe a cada múltiplo interno de 10.
- `serafim_invertido` em `-300.000m`.

## Escala abissal

- 100 níveis internos. UI sempre em metros, `tabular-nums`.
- `FIRST_STRATUM_DEPTHS = [0, 1500, 4000, 8500, 13000, 22000, 38000, 65000, 110000, 190000, 300000]`
- Níveis `11..99`: `Math.round((300000 * Math.pow(1000000000 / 300000, (floor - 10) / 90)) / 1000) * 1000`
- Nível `100`: `1000000000`

## Penitente inicial

`guerreiro_bastardo`, arma `espada_enferrujada`.

| Atributo | Valor |
|---|---|
| hp / maxHp | 90 |
| vigor / maxVigor | 100 |
| light | 100 |
| estresse | 0..200 |
| forca | 6 |
| agilidade | 7 |
| sorte | 6 |

## Membros do jogador

`eye`, `rightArm`, `leftArm`, `legs`. Cada um tem `status` e `integrity` (`0..100%`), exibida na silhueta SVG no canto.

## Habilidades do jogador

| # | Id | Tecla | Eficaz | Fraco | severBonus |
|---|---|---|---|---|---|
| 1 | `corte_vertical` | Q | `rightArm`, `leftArm`, `torso` (1.35x) | `head`, `legs` (0.65x) | 0.10 |
| 2 | `corte_horizontal` | W | `head`, `legs` (1.40x) | `torso` (0.60x), `rightArm`/`leftArm` (0.75x) | 0.12 |
| 3 | `estocar` | E | `torso` (1.55x, `pierceShield: 0.50`) | `head` (0.75x), `rightArm`/`leftArm`/`legs` (0.65x) | 0.0 |
| 4 | `corte_crescente` | R | `rightArm`/`leftArm` (1.65x) | `head`/`legs` (0.70x), `torso` (0.85x) | 0.22 |
| 5 | `bloqueio` | Espaço | — | — | — |

- Corte crescente: baixo para cima.
- Bloqueio: postura `guarding`, reduz 45% do dano, corta perda de integridade pela metade.
- Com bloqueio ativo, ataque inimigo rola Parry QTE:
  `clamp(12, 92, 18 + sorte*4 + agilidade*3 - estresse*0.30 - penBracoEsq + graftBlockBonus)`
- Anti-softlock: ambos os braços `severed` desabilitam `bloqueio` e liberam `cabecada_desesperada`.

## Inimigos

- 4 habilidades cada, uma por membro atacável, com `advantageousVs` e `disadvantageousVs`.
- HP por membro é OCULTO.
- Ao decepar membro: `hitstopTimer = 0.055`, `slowMoTimer = 0.52`, `redPaletteTimer = 0.68`.

## Dificuldade

- `'puro'` — padrão, brutal.
- `'folego'` — opcional. Inimigo desacelera `0.5x` apenas com `player.atb >= 100`; abranda QTE.
