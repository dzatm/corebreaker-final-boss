# COREBREAKER: The Final Boss

A 5-minute final-boss encounter for **GAME OVER 2026: The Final Boss Fight** (Decentraland × Regenesis Labs), built with the Decentraland SDK7.

Skip the intro. Straight to the final boss: **the Obsidian Warden** — a horned obsidian golem whose chest core is its only weak point.

## How to play

- **Objective:** Destroy the Warden's core before you lose all 3 hearts.
- **Strike:** The boss cycles between **SHIELDED** (core dim blue, immune) and **EXPOSED** (core burns orange). Click the glowing **CORE** in its chest while it is EXPOSED to deal damage. Clicking while shielded does nothing — wait for the orange burn.
- **Dodge:** The Warden periodically telegraphs a ground slam: a red ring appears and its arms rise. Run out of the ring before impact or lose 1 heart.
- **Enrage:** Below 30% HP the Warden enrages — faster phase cycle, faster and wider slams, red-hot core.
- **Win/Lose:** Reduce the boss HP to 0 for victory (confetti included). Lose all 3 hearts and the Warden endures. Both endings offer an instant replay button.

The full encounter — onboarding sign, fight, and conclusion — completes well within 5 minutes. Single-player; desktop-first (judging platform), mobile-friendly controls (tap = click).

## Tech

- Decentraland SDK7 (ECS), TypeScript, ReactEcs UI
- 100% code-built scene (no external 3D assets): boss, arena, HP bars, slam telegraph, confetti
- `src/game.ts` — game state, boss construction, phase/slam systems
- `src/ui.tsx` — boss HP bar, hearts, phase banner, messages, win/lose panels
- `src/index.ts` — entry point

## Run locally

Requires Node.js 20+.

```bash
npm install
npm run build   # type-check + bundle to bin/index.js
npm run start   # preview in the Decentraland desktop client
```

## Deploy to a Decentraland World

1. Make sure your wallet owns the World (via a Decentraland NAME) or has deployment permission on an RGL-assigned World.
2. Set the World in `scene.json` if prompted by the deploy flow (World deployments target the World linked to your NAME).
3. Run:

```bash
npm run deploy
```

A browser window opens to sign the deployment with your wallet. After deploying, verify the scene is public and playable in-world.

> Game Jam note: do not deploy any changes after the submission deadline (Nov 30, 2026, 23:59 UTC) — post-deadline deployments mean automatic disqualification.

## License

MIT — see [LICENSE](LICENSE). All code in this repository is original and was created for GAME OVER 2026 during the official building period (Nov 24–30, 2026). No third-party assets are used.
