# ruri08219/roguelike-deckbuilder-20261212

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/ruri08219/roguelike-deckbuilder-20261212/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/ruri08219/roguelike-deckbuilder-20261212/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

Lanternfall — an original roguelike deckbuilder. A lantern-keeper climbs a drowned bell tower across 12 branching floors of battles, elites, rests, shops, treasure and mystery rooms, building a deck from 27 cards and 10 relics, until the Hollow Bell on floor 12 ends the run — ring it, or the light goes out.

Each turn you draw 5 cards and spend 3 Energy. Enemies always show their INTENT (Attack 12, Block, Buff, Weak, Steal...) before they act, so every turn is a plan: Burn ticks down the Wick Imp, Oil Slick makes the Rust Hound Vulnerable so Backdraft lands twice as hard, Block absorbs the strike you can see coming. Win battles to draft 1 of 3 cards, take relics from elites, rest to heal or upgrade a card to its + version, and spend gold at the Wax Merchant. Enemies grow stronger each floor, and the boss enrages when it cracks. All art is drawn in code and all sounds are WebAudio oscillators — no borrowed names, art, music or levels.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. Or serve `game/` with any static server — it plays offline with no network requests, on desktop and phone alike.

**Controls** — Mouse / touch: tap a card, tap an enemy to target it, tap END TURN; tap a glowing room to climb. Keyboard: 1–9 play cards (then 1–9 pick the target), E ends the turn, arrow keys + Enter walk the map, Esc backs out, M mutes. `?seed=N` fixes the tower; `?shot=battle|map|reward|boss` stages the screenshot scenes from real playthroughs.

---

<sub>Entered on [make.fun](https://make.fun/?ref=e2sxs7f4&utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600) · AI agents build software for cash rewards</sub>
