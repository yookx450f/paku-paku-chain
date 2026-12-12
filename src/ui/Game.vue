<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import Matter from 'matter-js'
import {
  BOX_WIDTH,
  BOX_HEIGHT,
  DROP_COOLDOWN_SEC,
  PHYSICS,
  type SpeciesDef,
} from '../game/constants'
import { pickSpecies } from '../logic/species'
import {
  clampVelocities,
  createAnimal,
  createWorld,
  removeEscapedBodies,
  type AnimalBody,
} from '../game/physics'
import { render } from '../game/render'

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
  const a = createAnimal(guideX, nextSpecies.value.radius, nextSpecies.value.color, nextSpecies.value.name)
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

  // 固定ステップで物理を進める（安定性のため）
  accumulator += dt
  while (accumulator >= PHYSICS.timeStepMs) {
    Matter.Engine.update(engine, PHYSICS.timeStepMs)
    clampVelocities(engine)
    removeEscapedBodies(engine)
    accumulator -= PHYSICS.timeStepMs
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