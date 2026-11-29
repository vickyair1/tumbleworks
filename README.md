[![best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/vickyair1/tumbleworks/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/vickyair1/tumbleworks/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

# TUMBLEWORKS — Build It, Break It

A complete, original physics sandbox game that runs offline in desktop Chrome from its own files. An entry for [make.fun's "Make the best physics sandbox game" bounty](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).

Build with beams, ropes, wheels and balls, then break it all: a verlet physics engine with breakable joints, explosions, and three scored challenges. Structures hold or collapse for real — trusses carry weight, carts roll across beams you placed, and one bad joint brings the whole thing down.

## What is in the game

- **Real verlet physics**: particles and joints, breakable beams that snap under load, ropes, wheels with motors, balls and slabs that tumble and collide.
- **8 build tools** (keys 1–8): beam, rope, wheel, ball, slab, bomb, eraser, and more — with grid snap for precise placement.
- **3 challenges with scoring**: Bridge (get the cart across), Tower, and Demolition — each scored with stars for a result you can improve.
- **Explosions**: bombs that blast structures apart, with force that reads in the debris.
- **Synthesised sound, no audio files**: impacts, snaps and booms made live with WebAudio. **M** quiets it entirely.
- **Keyboard and mouse**: drag to place parts, keys 1–8 to pick a tool, mouse to grab and throw things around.
- **Deterministic demo scenes**: open with `?demo=` to replay a fixed scene.

## Play it

Serve `game/` with any static server and open `index.html` — no install, no network.

## Files

- `main.ts` — the handover program; `vendor/makefun-game.ts` is the kit's file, unchanged.
- `game/` — the playable game as static files: `index.html`, `style.css`, `physics.js` (verlet particles, joints, breakable beams, explosions), `world.js` (bodies, challenges, scoring), `renderer.js`, `tools.js` (8 tools, grid snap, keys 1–8), `audio.js` (WebAudio synth), `main.js` (loop, input, deterministic demo scenes).
- `screenshots/` — four real renders of the game's own code: a structure mid-collapse, a build in progress with the toolbar, an explosion, and a challenge completed.
