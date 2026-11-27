import {
  Billboard,
  BillboardMode,
  engine,
  Entity,
  InputAction,
  Material,
  MaterialTransparencyMode,
  MeshCollider,
  MeshRenderer,
  pointerEventsSystem,
  TextAlignMode,
  TextShape,
  Transform,
  VisibilityComponent
} from '@dcl/sdk/ecs'
import { Color3, Color4, Quaternion, Vector3 } from '@dcl/sdk/math'

/**
 * COREBREAKER: The Final Boss
 * A 5-minute final-boss encounter for GAME OVER 2026 (Decentraland x Regenesis Labs).
 *
 * Mechanics:
 *  - The Obsidian Warden cycles between SHIELDED (immune) and EXPOSED (core burns orange).
 *  - Click the glowing CORE while EXPOSED to deal damage.
 *  - The boss periodically telegraphs a ground slam (red ring): run out of the ring or lose a heart.
 *  - Below 30% HP the boss ENRAGES: faster phase cycle, faster + wider slams.
 *  - Defeat the boss before you lose all 3 hearts.
 */

// ---------------------------------------------------------------------------
// Tuning
// ---------------------------------------------------------------------------

export const BOSS_MAX_HP = 100
export const CLICK_DAMAGE = 5
export const CLICK_COOLDOWN = 0.35
export const PLAYER_MAX_HEARTS = 3

const SHIELDED_TIME = 6
const EXPOSED_TIME = 6
const SHIELDED_TIME_ENRAGED = 4
const EXPOSED_TIME_ENRAGED = 5

const SLAM_INTERVAL = 8
const SLAM_INTERVAL_ENRAGED = 6
const SLAM_TELEGRAPH_TIME = 1.5
const SLAM_RADIUS = 9
const SLAM_RADIUS_ENRAGED = 10

const ENRAGE_HP_FRACTION = 0.3

export const BOSS_POS = Vector3.create(32, 0, 40)

// ---------------------------------------------------------------------------
// Game state (read by the UI every frame)
// ---------------------------------------------------------------------------

export type BossPhase = 'shielded' | 'exposed' | 'won' | 'lost'

export const gameState = {
  phase: 'shielded' as BossPhase,
  bossHp: BOSS_MAX_HP,
  playerHearts: PLAYER_MAX_HEARTS,
  enraged: false,
  started: false, // slams begin after the first successful hit
  time: 0,
  phaseTimer: SHIELDED_TIME,
  slamTimer: SLAM_INTERVAL,
  slamState: 'idle' as 'idle' | 'telegraph',
  slamT: 0,
  clickCooldown: 0,
  hitFlashT: 0,
  deathT: 0,
  message: '',
  messageUntil: 0
}

function showMessage(text: string, seconds = 1.6) {
  gameState.message = text
  gameState.messageUntil = gameState.time + seconds
}

// ---------------------------------------------------------------------------
// Entity references
// ---------------------------------------------------------------------------

export const refs: {
  boss: Entity
  core: Entity
  armLeft: Entity
  armRight: Entity
  eyeLeft: Entity
  eyeRight: Entity
  hpBarFill: Entity
  slamRing: Entity
  confetti: Entity[]
} = {
  boss: engine.addEntity(),
  core: engine.addEntity(),
  armLeft: engine.addEntity(),
  armRight: engine.addEntity(),
  eyeLeft: engine.addEntity(),
  eyeRight: engine.addEntity(),
  hpBarFill: engine.addEntity(),
  slamRing: engine.addEntity(),
  confetti: []
}

const confettiVel: Array<{ x: number; y: number; z: number }> = []
const confettiSpin: number[] = []

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function box(
  parent: Entity | undefined,
  position: Vector3,
  scale: Vector3,
  color: Color4,
  opts: { metallic?: number; roughness?: number; emissive?: Color3; emissiveIntensity?: number; collider?: boolean } = {}
): Entity {
  const e = engine.addEntity()
  Transform.create(e, { position, scale, parent })
  MeshRenderer.setBox(e)
  if (opts.collider) MeshCollider.setBox(e)
  Material.setPbrMaterial(e, {
    albedoColor: color,
    metallic: opts.metallic ?? 0.2,
    roughness: opts.roughness ?? 0.7,
    emissiveColor: opts.emissive ?? Color3.Black(),
    emissiveIntensity: opts.emissiveIntensity ?? 0
  })
  return e
}

function sphere(
  parent: Entity | undefined,
  position: Vector3,
  diameter: number,
  color: Color4,
  opts: { emissive?: Color3; emissiveIntensity?: number; collider?: boolean; metallic?: number; roughness?: number } = {}
): Entity {
  const e = engine.addEntity()
  Transform.create(e, { position, scale: Vector3.create(diameter, diameter, diameter), parent })
  MeshRenderer.setSphere(e)
  if (opts.collider) MeshCollider.setSphere(e)
  Material.setPbrMaterial(e, {
    albedoColor: color,
    metallic: opts.metallic ?? 0.3,
    roughness: opts.roughness ?? 0.5,
    emissiveColor: opts.emissive ?? Color3.Black(),
    emissiveIntensity: opts.emissiveIntensity ?? 0
  })
  return e
}

// ---------------------------------------------------------------------------
// Scene construction
// ---------------------------------------------------------------------------

export function buildScene() {
  buildArena()
  buildBoss()
  buildSign()
  buildConfetti()
}

function buildArena() {
  // Ground slab (64x64 m scene)
  box(undefined, Vector3.create(32, -0.15, 32), Vector3.create(64, 0.3, 64), Color4.fromHexString('#1c1f26ff'), {
    roughness: 0.95
  })

  // Arena disc under the boss
  const disc = engine.addEntity()
  Transform.create(disc, { position: Vector3.create(BOSS_POS.x, 0.03, BOSS_POS.z), scale: Vector3.create(26, 0.06, 26) })
  MeshRenderer.setCylinder(disc)
  Material.setPbrMaterial(disc, {
    albedoColor: Color4.fromHexString('#2a2f3aff'),
    metallic: 0.4,
    roughness: 0.6,
    emissiveColor: Color3.fromHexString('#123a5c'),
    emissiveIntensity: 0.6
  })

  // Corner pillars with glowing tips
  const pillarOffsets: Array<[number, number]> = [
    [-13, -13],
    [13, -13],
    [-13, 13],
    [13, 13]
  ]
  for (const [dx, dz] of pillarOffsets) {
    box(
      undefined,
      Vector3.create(BOSS_POS.x + dx, 3, BOSS_POS.z + dz),
      Vector3.create(1.6, 6, 1.6),
      Color4.fromHexString('#232833ff'),
      { metallic: 0.6, roughness: 0.45, collider: true }
    )
    sphere(undefined, Vector3.create(BOSS_POS.x + dx, 6.5, BOSS_POS.z + dz), 0.9, Color4.fromHexString('#ffb347ff'), {
      emissive: Color3.fromHexString('#ff8c1a'),
      emissiveIntensity: 2.2
    })
  }

  // Slam telegraph ring (hidden until a slam is telegraphed)
  Transform.create(refs.slamRing, {
    position: Vector3.create(BOSS_POS.x, 0.09, BOSS_POS.z),
    scale: Vector3.create(SLAM_RADIUS * 2, 0.05, SLAM_RADIUS * 2)
  })
  MeshRenderer.setCylinder(refs.slamRing)
  Material.setPbrMaterial(refs.slamRing, {
    albedoColor: Color4.create(1, 0.15, 0.1, 0.45),
    emissiveColor: Color3.fromHexString('#ff2211'),
    emissiveIntensity: 1.8,
    transparencyMode: MaterialTransparencyMode.MTM_ALPHA_BLEND
  })
  VisibilityComponent.create(refs.slamRing, { visible: false })
}

function buildBoss() {
  const obsidian = Color4.fromHexString('#15181fff')
  const obsidianLight = Color4.fromHexString('#232936ff')

  // Boss root (animated: idle bob, death sink)
  Transform.create(refs.boss, { position: Vector3.create(BOSS_POS.x, 0, BOSS_POS.z) })

  // Torso — clickable for a hint (no damage)
  const torso = box(refs.boss, Vector3.create(0, 3.6, 0), Vector3.create(4.2, 5, 2.6), obsidian, {
    metallic: 0.85,
    roughness: 0.35,
    collider: true
  })
  pointerEventsSystem.onPointerDown(
    { entity: torso, opts: { button: InputAction.IA_POINTER, hoverText: 'Hit the glowing CORE!', maxDistance: 40 } },
    () => {
      if (gameState.phase === 'won' || gameState.phase === 'lost') return
      showMessage('Strike the glowing CORE in its chest!')
    }
  )

  // Shoulders
  box(refs.boss, Vector3.create(-3, 5.6, 0), Vector3.create(2.2, 1.6, 2.2), obsidianLight, {
    metallic: 0.8,
    roughness: 0.4
  })
  box(refs.boss, Vector3.create(3, 5.6, 0), Vector3.create(2.2, 1.6, 2.2), obsidianLight, {
    metallic: 0.8,
    roughness: 0.4
  })

  // Arms (raise during slam telegraph)
  const armGeo = (arm: Entity, x: number) => {
    Transform.create(arm, { position: Vector3.create(x, 3.2, 0), scale: Vector3.create(1.2, 4.4, 1.2), parent: refs.boss })
    MeshRenderer.setCylinder(arm)
    Material.setPbrMaterial(arm, { albedoColor: obsidian, metallic: 0.85, roughness: 0.35 })
  }
  armGeo(refs.armLeft, -3.4)
  armGeo(refs.armRight, 3.4)

  // Head + horns + eyes
  box(refs.boss, Vector3.create(0, 7, 0), Vector3.create(2, 2, 2), obsidian, { metallic: 0.85, roughness: 0.35 })
  for (const sx of [-1, 1]) {
    const horn = engine.addEntity()
    Transform.create(horn, {
      position: Vector3.create(sx * 1.1, 8.4, 0),
      scale: Vector3.create(0.7, 1.8, 0.7),
      rotation: Quaternion.fromEulerDegrees(0, 0, sx * -25),
      parent: refs.boss
    })
    MeshRenderer.setCylinder(horn, 0.5, 0)
    Material.setPbrMaterial(horn, { albedoColor: obsidianLight, metallic: 0.7, roughness: 0.4 })
  }
  const eyeOpts = { emissive: Color3.fromHexString('#ff3322'), emissiveIntensity: 2.5 }
  refs.eyeLeft = sphere(refs.boss, Vector3.create(-0.45, 7.1, -1.02), 0.34, Color4.fromHexString('#ff5544ff'), eyeOpts)
  refs.eyeRight = sphere(refs.boss, Vector3.create(0.45, 7.1, -1.02), 0.34, Color4.fromHexString('#ff5544ff'), eyeOpts)

  // Core socket + the CORE (the weak point — click target)
  const socket = engine.addEntity()
  Transform.create(socket, {
    position: Vector3.create(0, 3.9, -1.32),
    scale: Vector3.create(2.4, 0.5, 2.4),
    rotation: Quaternion.fromEulerDegrees(90, 0, 0),
    parent: refs.boss
  })
  MeshRenderer.setCylinder(socket)
  Material.setPbrMaterial(socket, { albedoColor: obsidianLight, metallic: 0.9, roughness: 0.3 })

  Transform.create(refs.core, {
    position: Vector3.create(0, 3.9, -1.55),
    scale: Vector3.create(1.7, 1.7, 1.7),
    parent: refs.boss
  })
  MeshRenderer.setSphere(refs.core)
  MeshCollider.setSphere(refs.core)
  Material.setPbrMaterial(refs.core, {
    albedoColor: Color4.fromHexString('#3a6ea5ff'),
    emissiveColor: Color3.fromHexString('#2a6cff'),
    emissiveIntensity: 0.7,
    metallic: 0.2,
    roughness: 0.3
  })
  pointerEventsSystem.onPointerDown(
    { entity: refs.core, opts: { button: InputAction.IA_POINTER, hoverText: 'STRIKE THE CORE!', maxDistance: 40 } },
    () => hitCore()
  )

  // 3D HP bar above the boss (billboarded)
  const hpBar = engine.addEntity()
  Transform.create(hpBar, { position: Vector3.create(0, 9.6, 0), parent: refs.boss })
  Billboard.create(hpBar, { billboardMode: BillboardMode.BM_Y })
  box(hpBar, Vector3.create(0, 0, 0), Vector3.create(6.4, 0.55, 0.1), Color4.fromHexString('#101014ff'))
  Transform.create(refs.hpBarFill, { position: Vector3.create(0, 0, -0.08), scale: Vector3.create(6, 0.38, 0.1), parent: hpBar })
  MeshRenderer.setBox(refs.hpBarFill)
  Material.setPbrMaterial(refs.hpBarFill, {
    albedoColor: Color4.fromHexString('#e33b2eff'),
    emissiveColor: Color3.fromHexString('#c81e12'),
    emissiveIntensity: 0.9
  })
}

function buildSign() {
  // Instruction board near the spawn point
  box(undefined, Vector3.create(32, 1.6, 16), Vector3.create(13, 3.4, 0.3), Color4.fromHexString('#10131aff'), {
    metallic: 0.5,
    roughness: 0.5
  })
  const sign = engine.addEntity()
  Transform.create(sign, { position: Vector3.create(32, 1.7, 15.8), rotation: Quaternion.fromEulerDegrees(0, 180, 0) })
  TextShape.create(sign, {
    text: 'COREBREAKER\nTHE FINAL BOSS\n\nClick the CORE when it burns ORANGE!\nRun out of the RED RING before the slam!',
    fontSize: 1.6,
    width: 12,
    height: 3.2,
    textAlign: TextAlignMode.TAM_MIDDLE_CENTER,
    textColor: Color4.fromHexString('#ffd9a0ff')
  })
}

function buildConfetti() {
  const colors = ['#ffcf40ff', '#ff6b4aff', '#4ac3ffff', '#9dff57ff', '#ff57c8ff']
  for (let i = 0; i < 30; i++) {
    const e = engine.addEntity()
    Transform.create(e, { position: Vector3.create(BOSS_POS.x, -5, BOSS_POS.z), scale: Vector3.create(0.35, 0.35, 0.35) })
    MeshRenderer.setBox(e)
    Material.setPbrMaterial(e, {
      albedoColor: Color4.fromHexString(colors[i % colors.length]),
      emissiveColor: Color3.fromHexString(colors[i % colors.length].slice(0, 7)),
      emissiveIntensity: 1.2
    })
    VisibilityComponent.create(e, { visible: false })
    refs.confetti.push(e)
    confettiVel.push({ x: 0, y: 0, z: 0 })
    confettiSpin.push(0)
  }
}

// ---------------------------------------------------------------------------
// Gameplay
// ---------------------------------------------------------------------------

function hitCore() {
  if (gameState.phase === 'won' || gameState.phase === 'lost') return
  if (gameState.clickCooldown > 0) return
  gameState.clickCooldown = CLICK_COOLDOWN

  if (gameState.phase === 'shielded') {
    showMessage('SHIELDED! Wait for the core to burn ORANGE!')
    return
  }

  // EXPOSED: deal damage
  gameState.started = true
  gameState.bossHp = Math.max(0, gameState.bossHp - CLICK_DAMAGE)
  gameState.hitFlashT = 0.18
  showMessage(`-${CLICK_DAMAGE}`, 0.7)

  if (!gameState.enraged && gameState.bossHp <= BOSS_MAX_HP * ENRAGE_HP_FRACTION && gameState.bossHp > 0) {
    gameState.enraged = true
    showMessage('THE WARDEN ENRAGES!', 2.2)
  }

  if (gameState.bossHp <= 0) {
    gameState.phase = 'won'
    gameState.deathT = 0
    showMessage('VICTORY! The Obsidian Warden falls!', 4)
    launchConfetti()
  }
}

function launchConfetti() {
  for (let i = 0; i < refs.confetti.length; i++) {
    const e = refs.confetti[i]
    const t = Transform.getMutable(e)
    t.position = Vector3.create(
      BOSS_POS.x + (Math.random() - 0.5) * 6,
      6 + Math.random() * 3,
      BOSS_POS.z + (Math.random() - 0.5) * 6
    )
    confettiVel[i] = { x: (Math.random() - 0.5) * 4, y: 2 + Math.random() * 3, z: (Math.random() - 0.5) * 4 }
    confettiSpin[i] = 90 + Math.random() * 270
    const v = VisibilityComponent.getMutableOrNull(e)
    if (v) v.visible = true
  }
}

export function resetGame() {
  gameState.phase = 'shielded'
  gameState.bossHp = BOSS_MAX_HP
  gameState.playerHearts = PLAYER_MAX_HEARTS
  gameState.enraged = false
  gameState.started = false
  gameState.phaseTimer = SHIELDED_TIME
  gameState.slamTimer = SLAM_INTERVAL
  gameState.slamState = 'idle'
  gameState.slamT = 0
  gameState.clickCooldown = 0
  gameState.hitFlashT = 0
  gameState.deathT = 0
  showMessage('The Warden rises again...', 2)

  const bossT = Transform.getMutable(refs.boss)
  bossT.position = Vector3.create(BOSS_POS.x, 0, BOSS_POS.z)
  bossT.scale = Vector3.create(1, 1, 1)

  const ringV = VisibilityComponent.getMutableOrNull(refs.slamRing)
  if (ringV) ringV.visible = false

  for (const e of refs.confetti) {
    const v = VisibilityComponent.getMutableOrNull(e)
    if (v) v.visible = false
  }
}

// ---------------------------------------------------------------------------
// Main system
// ---------------------------------------------------------------------------

export function bossSystem(dt: number) {
  gameState.time += dt
  if (gameState.clickCooldown > 0) gameState.clickCooldown -= dt
  if (gameState.hitFlashT > 0) gameState.hitFlashT -= dt

  const bossT = Transform.getMutable(refs.boss)

  // Death animation
  if (gameState.phase === 'won') {
    gameState.deathT += dt
    const sink = Math.min(gameState.deathT / 2.2, 1)
    bossT.position.y = -sink * 7
    const s = 1 - sink * 0.35
    bossT.scale = Vector3.create(s, s, s)
    updateConfetti(dt)
    updateCoreVisual()
    updateHpBar()
    return
  }

  if (gameState.phase === 'lost') {
    updateCoreVisual()
    return
  }

  // Idle bob
  bossT.position.y = Math.sin(gameState.time * 1.3) * 0.12

  // Phase cycle
  gameState.phaseTimer -= dt
  if (gameState.phaseTimer <= 0) {
    if (gameState.phase === 'shielded') {
      gameState.phase = 'exposed'
      gameState.phaseTimer = gameState.enraged ? EXPOSED_TIME_ENRAGED : EXPOSED_TIME
      showMessage('CORE EXPOSED — STRIKE NOW!', 1.8)
    } else {
      gameState.phase = 'shielded'
      gameState.phaseTimer = gameState.enraged ? SHIELDED_TIME_ENRAGED : SHIELDED_TIME
    }
  }

  // Slam attack (only after the fight has started)
  if (gameState.started) {
    if (gameState.slamState === 'idle') {
      gameState.slamTimer -= dt
      if (gameState.slamTimer <= 0) {
        gameState.slamState = 'telegraph'
        gameState.slamT = 0
        const radius = gameState.enraged ? SLAM_RADIUS_ENRAGED : SLAM_RADIUS
        const ringT = Transform.getMutable(refs.slamRing)
        ringT.scale = Vector3.create(radius * 2, 0.05, radius * 2)
        const ringV = VisibilityComponent.getMutableOrNull(refs.slamRing)
        if (ringV) ringV.visible = true
        showMessage('SLAM INCOMING — RUN!', 1.4)
      }
    } else {
      // telegraph
      gameState.slamT += dt
      const k = Math.min(gameState.slamT / SLAM_TELEGRAPH_TIME, 1)
      // Raise arms
      const raise = k * 0.85
      Transform.getMutable(refs.armLeft).rotation = Quaternion.fromEulerDegrees(0, 0, raise * (180 / Math.PI))
      Transform.getMutable(refs.armRight).rotation = Quaternion.fromEulerDegrees(0, 0, -raise * (180 / Math.PI))
      if (gameState.slamT >= SLAM_TELEGRAPH_TIME) {
        // Impact!
        gameState.slamState = 'idle'
        gameState.slamTimer = gameState.enraged ? SLAM_INTERVAL_ENRAGED : SLAM_INTERVAL
        Transform.getMutable(refs.armLeft).rotation = Quaternion.Identity()
        Transform.getMutable(refs.armRight).rotation = Quaternion.Identity()
        const ringV = VisibilityComponent.getMutableOrNull(refs.slamRing)
        if (ringV) ringV.visible = false

        const playerPos = Transform.getOrNull(engine.PlayerEntity)?.position
        const radius = gameState.enraged ? SLAM_RADIUS_ENRAGED : SLAM_RADIUS
        if (playerPos && Vector3.distanceSquared(playerPos, BOSS_POS) <= radius * radius) {
          gameState.playerHearts -= 1
          if (gameState.playerHearts <= 0) {
            gameState.phase = 'lost'
            showMessage('DEFEATED... The Warden endures.', 4)
          } else {
            showMessage('SLAMMED! -1 heart', 1.8)
          }
        } else {
          showMessage('Dodged!', 1)
        }
      }
    }
  }

  updateCoreVisual()
  updateHpBar()
}

function updateCoreVisual() {
  const coreT = Transform.getMutable(refs.core)
  const flash = gameState.hitFlashT > 0 ? 1.35 : 1
  const base = 1.7 * flash
  coreT.scale = Vector3.create(base, base, base)

  if (gameState.phase === 'exposed') {
    const pulse = 2.2 + Math.sin(gameState.time * 8) * 0.7
    Material.setPbrMaterial(refs.core, {
      albedoColor: Color4.fromHexString('#ff9a3cff'),
      emissiveColor: Color3.fromHexString(gameState.enraged ? '#ff3c1a' : '#ff7a1a'),
      emissiveIntensity: pulse,
      metallic: 0.2,
      roughness: 0.3
    })
  } else if (gameState.phase === 'won') {
    Material.setPbrMaterial(refs.core, {
      albedoColor: Color4.fromHexString('#222222ff'),
      emissiveColor: Color3.Black(),
      emissiveIntensity: 0,
      metallic: 0.2,
      roughness: 0.6
    })
  } else {
    Material.setPbrMaterial(refs.core, {
      albedoColor: Color4.fromHexString('#3a6ea5ff'),
      emissiveColor: Color3.fromHexString('#2a6cff'),
      emissiveIntensity: 0.7,
      metallic: 0.2,
      roughness: 0.3
    })
  }
}

function updateHpBar() {
  const frac = Math.max(gameState.bossHp, 0) / BOSS_MAX_HP
  const fill = Transform.getMutable(refs.hpBarFill)
  fill.scale = Vector3.create(6 * Math.max(frac, 0.001), 0.38, 0.1)
  fill.position.x = -3 * (1 - frac)
}

function updateConfetti(dt: number) {
  for (let i = 0; i < refs.confetti.length; i++) {
    const e = refs.confetti[i]
    const t = Transform.getMutable(e)
    confettiVel[i].y -= 5.5 * dt
    t.position = Vector3.add(t.position, Vector3.scale(Vector3.create(confettiVel[i].x, confettiVel[i].y, confettiVel[i].z), dt))
    t.rotation = Quaternion.multiply(t.rotation, Quaternion.fromAngleAxis(confettiSpin[i] * dt, Vector3.Up()))
    if (t.position.y < 0.2) t.position.y = 0.2
  }
}
