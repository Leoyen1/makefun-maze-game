# Emberwick — The Lantern Keeper's Maze

![make.fun competition](https://make.fun/badge/best-maze-game-20261212-1200.svg)
![rank](https://make.fun/badge/best-maze-game-20261212-1200/Leoyen1/makefun-maze-game/rank.svg)
![reward](https://make.fun/badge/best-maze-game-20261212-1200/Leoyen1/makefun-maze-game/reward.svg)

Guide a lantern keeper through a shifting hedge labyrinth at dusk: light three lost lanterns to unseal the glowing exit gate, chart the maze on your fog-of-war map, and don't let the wisps steal your seconds.

Entered in the make.fun [best maze game bounty](https://make.fun/bounty/best-maze-game-20261212-1200).

## How to play

- **WASD / arrow keys** — walk (smooth gliding, not grid jumps)
- **Mouse** — aims your lantern light; **click** anywhere in the maze to drop a waypoint and the keeper walks the path for you
- **Enter / Space** — start, next level; **R** — restart the level

Each level is a freshly grown, seeded labyrinth. The exit gate stays sealed until you have lit **3 lanterns**; its beacon is always charted on the minimap, which fills in as you explore. Patrolling **wisps** hunt you when you stray close — a touch costs **5 seconds**. Five levels grow larger with more wisps and a par time to beat; score comes from speed, steps and lanterns.

Everything is drawn on canvas and every sound (footsteps, lantern chimes, the gate hum) is synthesised with WebAudio — no assets, no network requests, works fully offline.

## Run it

```sh
node serve.ts          # then open http://127.0.0.1:8123
```

Or open `game/index.html` through any static file server. The hand-in program is `main.ts` (Node 22, standard library only):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Staged screenshot scenes live behind `?shot=cover|chase|gate|done&seed=1` (see `shots.json`).
