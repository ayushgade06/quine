# QUINE

*The game is made of itself.*

A one-button runner where every level is built, byte by byte, from the game's own source code.
When the page loads it reads its own HTML. Each byte becomes one column of ground, drawn as that character.
Brackets are spikes, operators are pits, words and whitespace are safe, and comments (which tell a small story) are always safe.
Tap to flip gravity. Every kilobyte is a checkpoint. At the last byte you have run the entire game.

`index.html: ~29 KB | repo: ~34 KB | 1 input | 0 requests | 0 dependencies` (run `node check.mjs` for exact numbers)

## Play
- Open the live page, or download `index.html` and double-click it. It works from `file://` with Wi-Fi off.
- **Tap / click / Space / Enter** flips gravity. On the title, **hold** to restart from byte 0. On the end screen, **hold** to toggle sound.
- Optional extra (desktop): drop any file onto the page to run through *its* bytes (Bloat Mode, 5 MB max, not saved).

## How levels are made
1. `Core.classify` labels each byte html / css / js / comment (colours and music).
2. `Core.buildLevel` maps each byte to a column with a top and bottom lane: solid, spike or pit.
3. `Core.repair` runs a forward dynamic-programming pass over the lanes. A flip covers `k` columns in the air. Wherever no lane is reachable, it turns one hazard into ground (drawn dimmed). This makes **every** byte stream solvable, from every checkpoint.
4. `check.mjs` proves it: the game's own level, 200 random streams and an adversarial stream are all solvable. A bot then follows the DP's flip schedule through the real `Core.step` at 60 Hz and finishes with zero deaths. An impossible hand-made level is rejected, so the checker is not a stub.

## Tracks
Submitted to **Track 1: 100KB Club**. It also meets Track 2 (one input) and Track 3 (one offline file, no network APIs).

## Run the checks
`node check.mjs` (Node 18+, no install). It checks size, ASCII, external references, classification, solvability, determinism, the bot run and the save validator.

## Notes
No frameworks, libraries, fonts, images or build step. Source is unminified on purpose: the source *is* the level.
Built during the hackathon with help from an AI coding assistant; every line is commented and understood.
MIT licence.
