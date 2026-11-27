import { engine } from '@dcl/sdk/ecs'
import { bossSystem, buildScene } from './game'
import { setupUi } from './ui'

/**
 * COREBREAKER: The Final Boss — entry point for GAME OVER 2026.
 * All scene content is built in code (see src/game.ts); the UI lives in src/ui.tsx.
 */
export function main() {
  buildScene()
  engine.addSystem(bossSystem)
  setupUi()
}
