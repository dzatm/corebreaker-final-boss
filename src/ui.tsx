import { Color4 } from '@dcl/sdk/math'
import ReactEcs, { Button, Label, ReactEcsRenderer, UiEntity } from '@dcl/sdk/react-ecs'
import { BOSS_MAX_HP, gameState, PLAYER_MAX_HEARTS, resetGame } from './game'

export function setupUi() {
  ReactEcsRenderer.setUiRenderer(uiComponent)
}

const HP_BAR_WIDTH = 420

const uiComponent = () => {
  const hpFrac = Math.max(gameState.bossHp, 0) / BOSS_MAX_HP
  const showMessage = gameState.time < gameState.messageUntil && gameState.message.length > 0
  const ended = gameState.phase === 'won' || gameState.phase === 'lost'

  return (
    <UiEntity uiTransform={{ width: '100%', height: '100%', positionType: 'absolute' }}>
      {/* Boss HP bar */}
      <UiEntity
        uiTransform={{
          width: HP_BAR_WIDTH,
          height: 64,
          positionType: 'absolute',
          position: { top: 24, left: '50%' },
          margin: { left: -HP_BAR_WIDTH / 2 },
          flexDirection: 'column',
          alignItems: 'center'
        }}
      >
        <Label
          value={gameState.enraged ? 'THE OBSIDIAN WARDEN — ENRAGED' : 'THE OBSIDIAN WARDEN'}
          fontSize={20}
          color={Color4.White()}
          uiTransform={{ width: '100%', height: 26 }}
          textAlign="middle-center"
        />
        <UiEntity
          uiTransform={{ width: HP_BAR_WIDTH, height: 18 }}
          uiBackground={{ color: Color4.fromHexString('#101014cc') }}
        >
          <UiEntity
            uiTransform={{ width: HP_BAR_WIDTH * hpFrac, height: '100%' }}
            uiBackground={{ color: Color4.fromHexString(gameState.enraged ? '#ff5a1eff' : '#e33b2eff') }}
          />
        </UiEntity>
        <Label
          value={
            gameState.phase === 'exposed'
              ? 'CORE EXPOSED — STRIKE NOW!'
              : gameState.phase === 'shielded'
                ? 'SHIELDED — wait for the orange core'
                : ''
          }
          fontSize={15}
          color={Color4.fromHexString(gameState.phase === 'exposed' ? '#ffb347ff' : '#7ab5e8ff')}
          uiTransform={{ width: '100%', height: 20 }}
          textAlign="middle-center"
        />
      </UiEntity>

      {/* Player hearts */}
      <UiEntity
        uiTransform={{
          width: 170,
          height: 40,
          positionType: 'absolute',
          position: { top: 24, left: 24 },
          flexDirection: 'column'
        }}
      >
        <Label value="YOUR HEARTS" fontSize={13} color={Color4.White()} uiTransform={{ width: '100%', height: 16 }} />
        <UiEntity uiTransform={{ width: '100%', height: 20, flexDirection: 'row' }}>
          {Array.from({ length: PLAYER_MAX_HEARTS }, (_, i) => (
            <UiEntity
              key={i}
              uiTransform={{ width: 22, height: 20, margin: { right: 6 } }}
              uiBackground={{
                color: Color4.fromHexString(i < gameState.playerHearts ? '#ff4d6dff' : '#3a3f4acc')
              }}
            />
          ))}
        </UiEntity>
      </UiEntity>

      {/* Transient center message */}
      {showMessage && (
        <Label
          value={gameState.message}
          fontSize={30}
          color={Color4.fromHexString('#ffd9a0ff')}
          uiTransform={{
            width: 700,
            height: 44,
            positionType: 'absolute',
            position: { top: 170, left: '50%' },
            margin: { left: -350 }
          }}
          textAlign="middle-center"
        />
      )}

      {/* Objective hint */}
      {!ended && (
        <Label
          value="Click the CORE when it burns ORANGE. Run out of the RED RING before the slam!"
          fontSize={15}
          color={Color4.fromHexString('#ffffffcc')}
          uiTransform={{
            width: 800,
            height: 24,
            positionType: 'absolute',
            position: { bottom: 28, left: '50%' },
            margin: { left: -400 }
          }}
          textAlign="middle-center"
        />
      )}

      {/* End panel */}
      {ended && (
        <UiEntity
          uiTransform={{
            width: 440,
            height: 190,
            positionType: 'absolute',
            position: { top: '38%', left: '50%' },
            margin: { left: -220 },
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
          uiBackground={{ color: Color4.fromHexString('#0d0f14e6') }}
        >
          <Label
            value={gameState.phase === 'won' ? 'VICTORY!' : 'DEFEATED'}
            fontSize={34}
            color={Color4.fromHexString(gameState.phase === 'won' ? '#ffd24aff' : '#ff5a5aff')}
            uiTransform={{ width: '100%', height: 44 }}
            textAlign="middle-center"
          />
          <Label
            value={
              gameState.phase === 'won'
                ? 'The Obsidian Warden has fallen. Well fought, Corebreaker!'
                : 'The Warden endures... for now.'
            }
            fontSize={16}
            color={Color4.White()}
            uiTransform={{ width: '100%', height: 40 }}
            textAlign="middle-center"
          />
          <Button
            value={gameState.phase === 'won' ? 'Play Again' : 'Try Again'}
            variant="primary"
            fontSize={18}
            uiTransform={{ width: 180, height: 44, margin: { top: 8 } }}
            onMouseDown={() => resetGame()}
          />
        </UiEntity>
      )}
    </UiEntity>
  )
}
