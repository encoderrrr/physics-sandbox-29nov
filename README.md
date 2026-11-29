# 🏗️ Tumbleworks — Physics Sandbox

[![Competition](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/encoderrrr/physics-sandbox-29nov/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/encoderrrr/physics-sandbox-29nov/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

Entry for the [make.fun "Make the best physics sandbox game" bounty](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).

## The game

**Tumbleworks** is a 2D physics sandbox: build structures from wooden beams, crates, bouncy balls and steel weights on a construction yard, then smash them — swing the wrecking ball, drop weights, call in the wind.

- **Build** — drag beams between joints (they snap to nearby parts), drop crates, balls and weights, bolt anchor pins. Beams snap under strain, so a tower that is too tall or too lopsided fails at its weakest joint first.
- **Break** — a wrecking ball on a crane chain, drop weights, and wind gusts that grow during a test.
- **Goal beyond free play** — the **Tower Challenge**: build above the green target line, press TEST IT!, and keep the tower standing for 12 seconds of wrecking ball and wind. Score = height + standing parts + survival time.
- **Feel** — a compact custom position-based-dynamics engine (particles + distance constraints, substepped), impact dust and wood-chip effects, synthesized WebAudio sounds (thuds, snaps, creaks, win fanfare). No libraries, no images, no network: every pixel is drawn in code.

## Controls

| Input | Action |
|---|---|
| Mouse, tool 1–6 | Beam (drag), Crate, Ball, Weight, Wrecker, Eraser |
| Space | Run / pause the physics |
| T | Tower Challenge |
| C | Clear the yard |
| A | Drop an anchor pin |
| Drag a part | Grab and fling it |

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Static files only — `game/index.html` opens in desktop Chrome with no build step and no network requests. Screenshot scenes (`?shot=build|collapse|motion|tower`) pre-build a scene with the same builders the player uses.

## Layout

- `game/index.html`, `game/style.css` — page and yard UI
- `game/src/physics.js` — the particle/constraint engine
- `game/src/parts.js` — beam, crate, ball, weight, wrecking ball, anchor
- `game/src/levels.js` — Tower Challenge, scoring, demo scenes
- `game/src/render.js` — canvas drawing (wood, steel, sky, effects)
- `game/src/audio.js` — synthesized WebAudio sounds
- `game/src/input.js` — mouse + keyboard
- `game/src/main.js` — game loop, challenge state, toolbar wiring
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes `dossier.json`)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see [LICENSE](LICENSE).
