<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import Matter from 'matter-js'
import {
  BOX_WIDTH,
  BOX_HEIGHT,
  DROP_COOLDOWN_SEC,
  EAT_CONTACT_SECONDS,
  PHYSICS,
  type SpeciesDef,
} from '../game/constants'
import { pickSpecies } from '../logic/species'
import {
  clampVelocities,
  createAnimal,
  createWorld,
  removeEscapedBodies,
  applyGrowth,
  type AnimalBody,
} from '../game/physics'
import { render, type EatingIndicator } from '../game/render'
import {
  createAnimalState,
  updateDigestion,
  findNearestPrey,
  processEating,
  calculateRadius,
  createContactTracker,
  updateContact,
  isContactLongEnough,
  type ContactTracker,
} from '../logic/ecosystem'

const canvasRef = ref<HTMLCanvasElement | null>(null)

let engine: Matter.Engine | null = null
let animals: AnimalBody[] = []
const nextSpecies = ref<SpeciesDef>(pickSpecies())
let guideX: number | null = null
let cooldownUntil = 0
let rafId = 0
let lastTime = 0
let accumulator = 0
let scale = 1
let offsetX = 0
let offsetY = 0
let hudHeight = 53
let escapedBodiesCount = 0

/** 食べる側ごとの接触計測（Body → 計測状態） */
const contactTrackers = new Map<Matter.Body, ContactTracker>()

/** 開発時のみ出力するログ（本番では何もしない） */
const isDev = import.meta.env.DEV
function devLog(...args: unknown[]) {
  if (isDev) console.log(...args)
}

/**
 * キャンバスを画面全体に広げ、箱（幅100×高さ160）が
 * スクロールなしで収まるように配置する。
 */
function resize() {
  const canvas = canvasRef.value
  if (!canvas) return
  const dpr = window.devicePixelRatio || 1
  const cssWidth = window.innerWidth
  const cssHeight = window.innerHeight
  canvas.style.width = `${cssWidth}px`
  canvas.style.height = `${cssHeight}px`
  canvas.width = Math.round(cssWidth * dpr)
  canvas.height = Math.round(cssHeight * dpr)
  // HUD の高さを測る
  const hud = document.querySelector('.hud')
  if (hud) hudHeight = hud.getBoundingClientRect().height
  // ゲーム単位 → px の倍率。箱が画面に収まる最大倍率を使い、左右中央・HUD の直下に置く。
  const availHeight = cssHeight - hudHeight
  scale = Math.min(cssWidth / BOX_WIDTH, availHeight / BOX_HEIGHT) * dpr
  offsetX = (cssWidth * dpr - BOX_WIDTH * scale) / 2
  offsetY = hudHeight * dpr
}

/** 落下位置（ゲーム単位 x）を画面 x から求める。箱の内壁内にクランプ。 */
function toGameX(clientX: number): number {
  const canvas = canvasRef.value
  if (!canvas) return BOX_WIDTH / 2
  const rect = canvas.getBoundingClientRect()
  const dpr = window.devicePixelRatio || 1
  const x = ((clientX - rect.left) * dpr - offsetX) / scale
  return Math.min(Math.max(x, nextSpecies.value.radius), BOX_WIDTH - nextSpecies.value.radius)
}

function drop() {
  const now = performance.now()
  if (now < cooldownUntil) return
  if (guideX === null) return
  const state = createAnimalState(nextSpecies.value)
  const a = createAnimal(guideX, nextSpecies.value.radius, nextSpecies.value.color, nextSpecies.value.name, state)
  animals.push(a)
  Matter.Composite.add(engine!.world, a.body)
  cooldownUntil = now + DROP_COOLDOWN_SEC * 1000
  nextSpecies.value = pickSpecies()
}

function restart() {
  if (engine) {
    Matter.Composite.clear(engine.world, false)
    Matter.Engine.clear(engine)
  }
  animals = []
  guideX = null
  cooldownUntil = 0
  contactTrackers.clear()
  nextSpecies.value = pickSpecies()
  engine = createWorld().engine
}

function onPointerDown(e: PointerEvent) {
  guideX = toGameX(e.clientX)
}

function onPointerMove(e: PointerEvent) {
  guideX = toGameX(e.clientX)
}

function onPointerUp(e: PointerEvent) {
  guideX = toGameX(e.clientX)
  drop()
}

function loop(time: number) {
  rafId = requestAnimationFrame(loop)
  if (!engine) return

  if (lastTime === 0) lastTime = time
  let dt = time - lastTime
  lastTime = time
  if (dt > 100) dt = 100 // タブ復帰時などに急激に進まないようにする

  const now = performance.now()

  // 固定ステップで物理を進める（安定性のため）
  accumulator += dt
  while (accumulator >= PHYSICS.timeStepMs) {
    Matter.Engine.update(engine, PHYSICS.timeStepMs)
    clampVelocities(engine)
    const removed = removeEscapedBodies(engine)
    escapedBodiesCount += removed
    accumulator -= PHYSICS.timeStepMs
  }

  // 消化状態を更新
  for (const a of animals) {
    a.state = updateDigestion(a.state, now)
  }

  // 食べる判定：0.2秒続けて触れていたら食べる
  const indicators: EatingIndicator[] = []
  const toRemove: AnimalBody[] = []
  // このフレームで「消える予定」の動物（食べられる側・巣立ちする側）。
  // 食べる側としての判定から除外し、同一フレームでの入れ違いを防ぐ。
  const doomed = new Set<Matter.Body>()

  for (const predator of animals) {
    // 消化中は食べない（既存ルールを維持）
    if (predator.state.isDigesting) {
      // 消化中は計測をリセットしておく
      contactTrackers.set(predator.body, createContactTracker())
      continue
    }

    // 今触れている最も近い獲物を探す（複数いたら最も近い1匹）
    // 消える予定の動物は獲物にしない（食べられる側で二重消しになるため）
    const prey = findNearestPrey(
      predator,
      animals.filter((a) => !doomed.has(a.body)),
    )

    // 接触計測を更新（途中で離れたらリセット）
    const tracker = contactTrackers.get(predator.body) ?? createContactTracker()
    const { tracker: nextTracker, elapsedMs } = updateContact(tracker, prey, now)
    contactTrackers.set(predator.body, nextTracker)

    if (!prey) continue

    // 食べようとしている表示のため、計測中の獲物を記録する
    indicators.push({
      prey,
      predator,
      elapsedMs,
      requiredMs: EAT_CONTACT_SECONDS * 1000,
    })

    // 0.2秒続いたか
    if (!isContactLongEnough(elapsedMs)) continue

    // 食べる処理
    const oldGrowthStage = predator.state.growthStage
    const result = processEating(predator.state, prey.state.species.tier, now)

    if (result.fledged) {
      // 巣立ち：食べる側が消える
      toRemove.push(predator)
      doomed.add(predator.body)
      devLog(
        `[巣立ち] ${predator.name} が最大段階で食べ物を食べて巣立ちました（段階${oldGrowthStage}）`,
      )
    } else {
      // 食べた：獲物が消える
      toRemove.push(prey)
      doomed.add(prey.body)
      predator.state = result.newState
      // 育ち段階が変わったら、物理ボディと描画の半径を更新
      if (predator.state.growthStage !== oldGrowthStage) {
        const newRadius = calculateRadius(predator.state.species, predator.state.growthStage)
        applyGrowth(predator, newRadius)
        devLog(
          `[育った] ${predator.name} が段階${oldGrowthStage} → ${predator.state.growthStage} に育ちました（半径 ${predator.radius.toFixed(2)}）`,
        )
      }
      devLog(
        `[食べた] ${predator.name} が ${prey.name} を食べました（段階${predator.state.growthStage}、消化 ${((result.newState.digestionEndTime - now) / 1000).toFixed(1)}秒）`,
      )
    }

    // 食べたので計測をリセット
    contactTrackers.set(predator.body, createContactTracker())
  }

  // 消す対象を反映（食べる側・獲物どちらの場合もある）
  for (const victim of toRemove) {
    const index = animals.findIndex((a) => a.body === victim.body)
    if (index !== -1) {
      Matter.Composite.remove(engine.world, victim.body)
      animals.splice(index, 1)
    }
    contactTrackers.delete(victim.body)
  }

  const canvas = canvasRef.value
  const ctx = canvas?.getContext('2d')
  if (ctx && canvas) {
    render(
      ctx,
      animals,
      guideX,
      nextSpecies.value.radius,
      nextSpecies.value.color,
      scale,
      offsetX,
      offsetY,
      indicators,
    )
  }
}

onMounted(() => {
  engine = createWorld().engine
  resize()
  window.addEventListener('resize', resize)
  rafId = requestAnimationFrame(loop)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(rafId)
  window.removeEventListener('resize', resize)
  if (engine) {
    Matter.Composite.clear(engine.world, false)
    Matter.Engine.clear(engine)
  }
})
</script>

<template>
  <div class="game">
    <div class="hud">
      <div class="next">
        <span class="next-label">Next</span>
        <span class="next-dot" :style="{ background: nextSpecies.color }"></span>
        <span class="next-name">{{ nextSpecies.name }}</span>
      </div>
      <button class="restart" type="button" @click="restart">リスタート</button>
    </div>
    <canvas
      ref="canvasRef"
      class="board"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
    ></canvas>
  </div>
</template>

<style scoped>
.game {
  position: relative;
  width: 100%;
  height: 100%;
  background: #1e2430;
}

.hud {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
}

.next {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #e0e6ef;
  font-size: 14px;
}

.next-dot {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  display: inline-block;
}

.restart {
  background: #3d4a63;
  color: #e0e6ef;
  border: none;
  border-radius: 8px;
  padding: 8px 16px;
  font-size: 14px;
  cursor: pointer;
}

.board {
  position: absolute;
  top: 0;
  left: 0;
  display: block;
  touch-action: none;
}
</style>