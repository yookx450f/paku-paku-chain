<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Matter from 'matter-js'
import {
  BOX_WIDTH,
  BOX_HEIGHT,
  DROP_COOLDOWN_SEC,
  PHYSICS,
  GOLDEN,
  FLY_BUZZ,
  ECOSYSTEM,
  CHAIN,
  MILESTONE,
  type SpeciesDef,
  type SeaSpeciesDef,
} from '../game/constants'
import { pickNextSpecies, pickFacing, pickNextSpeciesForMode, type GameMode } from '../logic/spawn'
import {
  clampVelocities,
  createAnimal,
  createWorld,
  removeEscapedBodies,
  applyGrowth,
  type AnimalBody,
} from '../game/physics'
import { render, type EatingIndicator, type StarEffect } from '../game/render'
import {
  createAnimalState,
  updateDigestion,
  findNearestPrey,
  processEating,
  calculateRadius,
  angleToPrey,
  isFacingPrey,
  updateMouthFacing,
  isInGracePeriod,
} from '../logic/ecosystem'
import { createScoreState, recordEat, recordGrow, recordGolden, createMilestoneState, checkMilestone, formatMilestone, type ScoreState, type MilestoneState } from '../logic/score'
import { createGameOverState, updateGameOver, type GameOverState } from '../logic/gameOver'
import { getDifficultyLevel, DIFFICULTY_LEVELS, type DifficultyLevel } from '../logic/difficulty'
import {
  playDrop,
  playEat,
  playGrow,
  playGolden,
  playLevelUp,
  playGameOver,
  stopGameOverSound,
  startFlyBuzz,
  stopFlyBuzz,
  playHawkCry,
  playSnakeHiss,
  playLizardRustle,
  playMantisFlap,
  playChain,
  playMilestone,
  stopAnimalSounds,
  isSoundEnabled,
  setSoundEnabled,
  loadSoundSetting,
  disposeAudio,
} from '../game/sound'
import { loadAllImages, getAnimalImage, getSeaAnimalImage, isSeaSpecies } from '../game/images'
import Ranking from './Ranking.vue'
import RankingSubmit from './RankingSubmit.vue'
import type { ChainDisplay } from '../game/render'
import { generateSeaweedLayout, type SeaweedPlacement } from '../game/seaweed'
import { checkVersion, markVersionSeen } from '../version-check'
import { getVersion } from '../version'

const canvasRef = ref<HTMLCanvasElement | null>(null)

let engine: Matter.Engine | null = null
let animals: AnimalBody[] = []
/**
 * モード（2026-12-31 追加）。'land': 陸版（従来どおり）、'sea': 海版（シー）。
 * 切り替えたらゲームは最初からになる（switchMode → restart）。
 */
const gameMode = ref<GameMode>('land')

function pickNext(mode: GameMode) {
  if (mode === 'sea') {
    return pickNextSpeciesForMode('sea', [], DIFFICULTY_LEVELS[0], Math.random)
  }
  return pickNextSpecies([], DIFFICULTY_LEVELS[0], Math.random)
}

const nextSpecies = ref<SpeciesDef | SeaSpeciesDef>(pickNext('land').species)
/** 次の動物の向き（2026-12-12 追加）。右向きと左向きをランダムに決める */
const nextFacing = ref(pickFacing(Math.random))
/**
 * 海草の配置（2027-01-01 追加）。
 * ゲーム開始時（restart・モード切替）にランダムで決める。プレイ中は変わらない。
 * 陸版では使わない（null のまま）。
 */
let seaweedLayout: SeaweedPlacement[] | null = null

function regenerateSeaweedLayout() {
  seaweedLayout = gameMode.value === 'sea' ? generateSeaweedLayout(Math.random) : null
}

/**
 * モード切り替え（2026-12-31 追加）。
 * 陸版 ⇔ 海版を切り替えたら、ゲームは最初からになる（restart）。
 * 陸版の遊び・点数・ランキング・バッジは一切変えない。
 */
function switchMode() {
  gameMode.value = gameMode.value === 'land' ? 'sea' : 'land'
  // タイトルを切り替える（document.title は index.html の値をベースに上書きする）
  document.title = gameTitle.value
  restart()
}

/** タイトル（2026-12-31 追加）。海版は「ぱくぱくチェーン・シー」 */
const gameTitle = computed(() =>
  gameMode.value === 'sea' ? 'ぱくぱくチェーン・シー' : 'ぱくぱくチェーン',
)

/** ゲームタイトルを document.title に反映する（2026-12-31 追加） */
watch(gameTitle, (title) => {
  document.title = title
})

/** Next表示用の画像src（getAnimalImageの戻り値から.imageを取り出す） */
const nextImageSrc = computed(() => {
  // 絵の読み込み完了を待つ
  if (!imagesLoaded.value) return null
  const elapsedMs = performance.now() - gameStartTime
  // 海版は海版の絵（normal）を表示（2026-12-31 追加）
  const result = isSeaSpecies(nextSpecies.value.name)
    ? getSeaAnimalImage(nextSpecies.value.name, false, false)
    : getAnimalImage(nextSpecies.value.name, false, false, elapsedMs)
  return result.image?.src ?? null
})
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
let gameStartTime = 0
let frameCount = 0
const currentDifficulty = ref<DifficultyLevel>(DIFFICULTY_LEVELS[0])
const showLevelUp = ref(false)
const levelUpMessage = ref('')
const soundEnabled = ref(isSoundEnabled())
const imagesLoaded = ref(false)
/** 新版通知の表示状態（2026-12-24 追加） */
const showNewVersionNotice = ref(false)
/** 次のゲーム開始時に読み直すか（2026-12-24 追加）。プレイ中に新版を検知したとき true */
let pendingReload = false
/** 現在の版番号（2026-12-24 追加） */
const version = ref(getVersion())

/** 点数とコンボの状態 */
const scoreState = ref<ScoreState>(createScoreState())
/** 終了判定の状態 */
const gameOverState = ref<GameOverState>(createGameOverState())
/** 終了したか */
const isGameOver = ref(false)
/** 点滅させるか */
const isBlinking = ref(false)
/** 金色の動物の数 */
const goldenCount = ref(0)
/** ランキング表示の状態 */
const showRanking = ref(false)
const showRankingSubmit = ref(false)
/** ランキング登録済みか */
const rankingSubmitted = ref(false)
/** ランキング登録失敗か */
const rankingFailed = ref(false)
/** ランキング登録結果画面を表示するか */
const showRankingResult = ref(false)
/** 自己ベストを更新できなかったか */
const rankingNotUpdated = ref(false)
/** 自己ベストの点数 */
const personalBest = ref<number | undefined>(undefined)
/** 「おしまい」画面が出てからの時刻（ms）。連打による誤操作を防ぐため、表示直後はボタンを押せないようにする */
let gameOverShownAt = 0
/** 「おしまい」画面のボタンが押せるか（表示から1秒間は押せない） */
const gameOverButtonsReady = ref(false)

/** 食べる側ごとの口向き（Body → 口向き状態） */
const mouthFacings = new Map<Matter.Body, { angle: number }>()

/** 羽音を鳴らしている落としたハエ（Body → 鳴らし始めた時刻ms）。2026-12-16 追加 */
const buzzingFlies = new Map<Matter.Body, number>()

/**
 * ヘビが口を向け始めたことを記録する（Body → 鳴らし始めた時刻ms）。
 * 同じヘビが何度も鳴らないよう、間隔は sound 側でも管理する。2026-12-19 追加
 */
const hissingSnakes = new Map<Matter.Body, number>()

/** トカゲが着地したことを記録する（Body → 最後に鳴らした時刻ms）。2026-12-19 追加 */
const rustlingLizards = new Map<Matter.Body, number>()

/** 落下中のトカゲ（Body → 落下開始時刻ms）。初回着地判定に使う。2026-12-19 追加 */
const fallingLizards = new Map<Matter.Body, number>()

/** 初回着地で鳴らしたトカゲ（Body → 鳴らした時刻ms）。2026-12-19 追加 */
const landedLizards = new Set<Matter.Body>()

/** 星エフェクト（巣立ち・食べられた表現）。物理の対象から外したあと表示し続ける。 */
const starEffects: StarEffect[] = []

/** 星エフェクトの時間（ms） */
const FLEDGE_STAR_DURATION_MS = 1500
const EATEN_STAR_DURATION_MS = 500

/** 連鎖表示（2026-12-19 追加）。2連鎖以上で「○連鎖！」とボーナス点を大きく表示 */
const chainDisplay = ref<ChainDisplay | null>(null)

/** 節目表示の状態（2026-12-24 追加）。10,000点ごとの節目を初めて超えた瞬間に表示 */
const milestoneState = ref<MilestoneState>(createMilestoneState())
/** 節目表示の札（2026-12-24 追加）。表示する節目の点数と開始時刻。nullなら非表示 */
const milestoneDisplay = ref<{ milestone: number; startTime: number } | null>(null)

/**
 * 節目表示の札のスタイルを計算する（2026-12-24 追加、2026-12-24 に派手に調整）。
 * 盤面上部の中央寄り（ヘッダーの下、盤面の上から約12〜18%）に出す。
 * 連鎖表示や金色ボーナス表示と重ならない位置にする。
 * 重なる場合は、節目表示を少し上、連鎖・金色表示を少し下へずらす。
 */
const milestoneTagStyle = computed(() => {
  if (!milestoneDisplay.value) return {}
  const elapsed = performance.now() - milestoneDisplay.value.startTime
  const progress = Math.min(1, elapsed / MILESTONE.DISPLAY_DURATION_MS)
  // 最後の約0.45秒で薄くなって消える
  const fadeStart = (MILESTONE.DISPLAY_DURATION_MS - MILESTONE.FADE_OUT_MS) / MILESTONE.DISPLAY_DURATION_MS
  const alpha = progress < fadeStart ? 1 : 1 - (progress - fadeStart) / (1 - fadeStart)
  // 0.18秒で少し小さい状態からぽんと大きくなる
  const animProgress = Math.min(1, elapsed / MILESTONE.ANIMATION_MS)
  const scale = 0.7 + 0.3 * animProgress
  // 連鎖表示や金色ボーナス表示と重ならないよう、位置をずらす
  // 連鎖表示は盤面の上部にあるため、節目表示はもう少し上にする
  const topOffset = chainDisplay.value ? 50 : 30
  return {
    top: `${topOffset}px`,
    opacity: alpha,
    transform: `translateX(-50%) scale(${scale})`,
  }
})

/** 開発時のみ出力するログ（本番では何もしない） */
const isDev = import.meta.env.DEV
function devLog(...args: unknown[]) {
  if (isDev) console.log(...args)
}

/**
 * ヘビの「シャー」とトカゲの「カサカサ」の鳴動条件を評価する（2026-12-19 追加）。
 * - ヘビ：消えた／口を向けなくなったとき、記録を消す（次回また鳴らせる）
 * - トカゲ：床や他の動物に当たって着地したとき「カサカサ」。
 *   積み上がったトカゲが触れ続けるだけで鳴らないよう、
 *   1匹ごとに LIZARD_RUSTLE.MIN_INTERVAL_MS 以上空ける（sound 側でも間隔管理）。
 *
 * @param now 現在の時刻（performance.now() ベース）
 */
function updateAnimalSounds(now: number) {
  // ヘビ：盤面から消えた／もう獲物 targeting していない記録を片付ける
  for (const body of Array.from(hissingSnakes.keys())) {
    const stillAlive = animals.some((a) => a.body === body)
    if (!stillAlive) hissingSnakes.delete(body)
  }
  // トカゲ：落下中のトカゲが最初に床や他の動物へ着地したときだけ1回鳴らす
  for (const a of animals) {
    if (a.state.species.name !== 'トカゲ') continue
    const body = a.body
    
    // 落下中かどうかを判定（床や他の動物に触れていない）
    const touchedFloor = body.position.y >= BOX_HEIGHT - body.circleRadius! - 0.5
    const touchedOther = animals.some(
      (other) =>
        other.body !== body &&
        Math.hypot(
          other.body.position.x - body.position.x,
          other.body.position.y - body.position.y,
        ) <= other.radius + body.circleRadius! + ECOSYSTEM.COLLISION_TOLERANCE,
    )
    const isFalling = !touchedFloor && !touchedOther
    
    // 落下状態を記録
    if (isFalling) {
      if (!fallingLizards.has(body)) {
        fallingLizards.set(body, now)
      }
    } else {
      // 着地した。落下中だったかつ、まだ鳴らしていなければ鳴らす
      if (fallingLizards.has(body) && !landedLizards.has(body)) {
        landedLizards.add(body)
        playLizardRustle(body.id)
      }
      // 着地したら落下記録を消す
      fallingLizards.delete(body)
    }
  }
  
  // 盤面から消えたトカゲの記録を片付ける
  for (const body of Array.from(fallingLizards.keys())) {
    const stillAlive = animals.some((a) => a.body === body)
    if (!stillAlive) {
      fallingLizards.delete(body)
      landedLizards.delete(body)
    }
  }
}

/**
 * キャンバスを画面全体に広げ、箱（幅100×高さ160）が
 * スクロールなしで収まるように配置する。
 */
function resize() {
  const canvas = canvasRef.value
  if (!canvas) return
  const dpr = window.devicePixelRatio || 1
  // 100dvh を使う（モバイルブラウザのアドレスバーで 100vh が実際の表示領域より
  // 大きくなる問題への対策。dvh は動的な表示領域の高さ）。
  const cssWidth = window.innerWidth
  const cssHeight = window.visualViewport
    ? window.visualViewport.height
    : window.innerHeight
  canvas.style.width = `${cssWidth}px`
  canvas.style.height = `${cssHeight}px`
  canvas.width = Math.round(cssWidth * dpr)
  canvas.height = Math.round(cssHeight * dpr)
  // HUD の高さを測る
  const hud = document.querySelector('.hud')
  if (hud) hudHeight = hud.getBoundingClientRect().height
  // ゲーム単位 → px の倍率。箱が画面に収まる最大倍率を使い、左右中央・HUD の直下に置く。
  // 倍率の上限を設ける（PC で盤面が際限なく大きくならないようにする）。
  const availHeight = cssHeight - hudHeight
  const maxScale = 6 // 1ゲーム単位 = 最大6px（箱の幅が最大600px）
  scale = Math.min(cssWidth / BOX_WIDTH, availHeight / BOX_HEIGHT, maxScale) * dpr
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
  if (isGameOver.value) return
  
  // 向きを決めて動物の状態を作成（2026-12-12 追加）
  // 海版は SeaSpeciesDef（rate の代わりに ratePercent）なので、陆版の型に合わせて渡す
  const speciesAsLand = { tier: nextSpecies.value.tier, name: nextSpecies.value.name, radius: nextSpecies.value.radius, rate: 0, color: nextSpecies.value.color }
  const state = createAnimalState(speciesAsLand, now, nextFacing.value)
  const a = createAnimal(guideX, calculateRadius(speciesAsLand, 1), nextSpecies.value.color, nextSpecies.value.name, state)
  animals.push(a)
  Matter.Composite.add(engine!.world, a.body)
  cooldownUntil = now + DROP_COOLDOWN_SEC * 1000
  
  // 効果音：落とした動物がハエなら羽音を鳴らし始める（2026-12-16 追加）
  if (nextSpecies.value.name === 'ハエ') {
    buzzingFlies.set(a.body, now)
    startFlyBuzz()
  }
  // 効果音：落とした動物がタカなら「ピーー」と鳴く（2026-12-19 追加）
  if (nextSpecies.value.name === 'タカ') {
    playHawkCry()
  }
  // 効果音：落とした動物がヘビなら小さく「シャー」（2026-12-19 追加）
  if (nextSpecies.value.name === 'ヘビ') {
    playSnakeHiss(a.body.id, true)
  }
  // 効果音：落とした動物がトカゲなら小さく「カサカサ」と落下記録を開始（2026-12-19 追加）
  if (nextSpecies.value.name === 'トカゲ') {
    playLizardRustle(a.body.id, true)
    fallingLizards.set(a.body, now)
  }
  // 効果音：落とした動物がカマキリなら小さく「バサッ」（2026-12-19 追加）
  if (nextSpecies.value.name === 'カマキリ') {
    playMantisFlap(true)
  }
  
  // 次の動物を決める（救済ルールを適用。金色の動物は「食べる側」に数えない）
  // 2026-12-31: モード対応。海版は8種類の表で抽選・救済する。
  const entries = animals.map((a) => ({ tier: a.state.species.tier, isGolden: a.state.isGolden }))
  const result = gameMode.value === 'sea'
    ? pickNextSpeciesForMode('sea', entries, currentDifficulty.value, Math.random)
    : pickNextSpecies(entries, currentDifficulty.value, Math.random)
  nextSpecies.value = result.species
  // 次の動物の向きもランダムに決める（2026-12-12 追加）
  nextFacing.value = pickFacing(Math.random)
  
  // 効果音：落とす
  playDrop()
}

function restart() {
  // ゲームオーバー音、羽音、動物の音を止める
  stopGameOverSound()
  stopFlyBuzz()
  stopAnimalSounds()
  buzzingFlies.clear()
  hissingSnakes.clear()
  rustlingLizards.clear()
  fallingLizards.clear()
  landedLizards.clear()
  // 連鎖候補をリセット（2026-12-19 追加）
  scoreState.value = createScoreState()
  
  if (engine) {
    Matter.Composite.clear(engine.world, false)
    Matter.Engine.clear(engine)
  }
  animals = []
  guideX = null
  cooldownUntil = 0
  mouthFacings.clear()
  starEffects.length = 0
  scoreState.value = createScoreState()
  gameOverState.value = createGameOverState()
  isGameOver.value = false
  isBlinking.value = false
  goldenCount.value = 0
  gameStartTime = performance.now()
  currentDifficulty.value = DIFFICULTY_LEVELS[0]
  showLevelUp.value = false
  levelUpMessage.value = ''
  nextSpecies.value = pickNext(gameMode.value).species
  // 向きもリセット（2026-12-12 追加）
  nextFacing.value = pickFacing(Math.random)
  // 海草の配置を作り直す（2027-01-01 追加）。海版のときだけ。プレイ中は変わらない。
  regenerateSeaweedLayout()
  engine = createWorld().engine
  frameCount = 0
  // ランキングの状態もリセット
  showRanking.value = false
  showRankingSubmit.value = false
  rankingSubmitted.value = false
  rankingFailed.value = false
  showRankingResult.value = false
  rankingNotUpdated.value = false
  personalBest.value = undefined
  // 「おしまい」画面の状態もリセット
  gameOverShownAt = 0
  gameOverButtonsReady.value = false
  // 連鎖表示もリセット（2026-12-19 追加）
  chainDisplay.value = null
  // 節目表示の状態もリセット（2026-12-24 追加）
  milestoneState.value = createMilestoneState()
  milestoneDisplay.value = null
  // AudioContext を解放（鳴っている音を止める）
  disposeAudio()
  // 新版の読み直し（2026-12-24 追加）：プレイ中に新版を検知していたら、
  // 次のゲーム開始時に新版へ読み直す。盤面はすでにリセット済みなので安全。
  if (pendingReload) {
    pendingReload = false
    markVersionSeen()
    window.location.reload()
  }
}

function toggleSound() {
  soundEnabled.value = !soundEnabled.value
  setSoundEnabled(soundEnabled.value)
  // 音をオフにしたとき、鳴っている羽音と動物の音を止める（2026-12-19 追加）
  if (!soundEnabled.value) {
    stopFlyBuzz()
    stopAnimalSounds()
    buzzingFlies.clear()
    hissingSnakes.clear()
    rustlingLizards.clear()
    fallingLizards.clear()
    landedLizards.clear()
  }
}

function showRankingList() {
  showRanking.value = true
}

function hideRankingList() {
  showRanking.value = false
}

function showRankingSubmitDialog() {
  showRankingSubmit.value = true
}

function hideRankingSubmitDialog() {
  showRankingSubmit.value = false
}

function onRankingSubmitted() {
  rankingSubmitted.value = true
  showRankingResult.value = true
}

function onRankingNotUpdated(best: number | undefined) {
  rankingNotUpdated.value = true
  personalBest.value = best
  showRankingResult.value = true
}

function onRankingFailed() {
  rankingFailed.value = true
  showRankingResult.value = true
}

function closeRankingResult() {
  showRankingResult.value = false
}

function showRankingFromResult() {
  showRankingResult.value = false
  showRanking.value = true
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

/**
 * 画面に戻ってきたときの新版検知（2026-12-24 追加）。
 * プレイ中でなければ新版へ自動で読み直す。
 * プレイ中なら盤面を消さず、小さな通知を出し、次のゲーム開始時に読み直す。
 */
function onVisibilityChange() {
  if (document.visibilityState !== 'visible') return
  const result = checkVersion()
  if (result === 'updated') {
    if (isPlaying()) {
      // プレイ中：盤面を消さずに通知する。次のゲーム開始時に読み直す。
      showNewVersionNotice.value = true
      pendingReload = true
    } else {
      // プレイ中でない：新版へ自動で読み直す（同じ版では markVersionSeen により再度読み直さない）
      markVersionSeen()
      window.location.reload()
    }
  }
}

/** プレイ中かどうか（落とした動物があり、ゲームオーバーでない、ランキングを開いていない） */
function isPlaying(): boolean {
  return animals.length > 0 && !isGameOver.value && !showRanking.value && !showRankingSubmit.value
}

function loop(time: number) {
  rafId = requestAnimationFrame(loop)
  if (!engine) return

  // ランキング一覧を開いている間、ゲームや難易度の時間は進めない
  if (showRanking.value || showRankingSubmit.value) {
    // ゲームが止まったので羽音と動物の音を止める（2026-12-19 追加）
    if (buzzingFlies.size > 0) {
      buzzingFlies.clear()
      stopFlyBuzz()
    }
    if (hissingSnakes.size > 0 || rustlingLizards.size > 0 || fallingLizards.size > 0) {
      hissingSnakes.clear()
      rustlingLizards.clear()
      fallingLizards.clear()
      landedLizards.clear()
      stopAnimalSounds()
    }
    lastTime = time
    return
  }

  if (lastTime === 0) lastTime = time
  let dt = time - lastTime
  lastTime = time
  if (dt > 100) dt = 100 // タブ復帰時などに急激に進まないようにする

  const now = performance.now()
  frameCount++
  
  // 難易度段階の更新
  const elapsedSeconds = (now - gameStartTime) / 1000
  const newDifficulty = getDifficultyLevel(elapsedSeconds)
  if (newDifficulty.level !== currentDifficulty.value.level) {
    currentDifficulty.value = newDifficulty
    showLevelUp.value = true
    levelUpMessage.value = `Lv${newDifficulty.level}！`
    // 効果音：段階アップ
    playLevelUp()
    setTimeout(() => {
      showLevelUp.value = false
    }, 1000)
  }

  // 固定ステップで物理を進める（安定性のため）
  accumulator += dt
  while (accumulator >= PHYSICS.timeStepMs) {
    Matter.Engine.update(engine, PHYSICS.timeStepMs)
    clampVelocities(engine)
    const removed = removeEscapedBodies(engine)
    escapedBodiesCount += removed
    accumulator -= PHYSICS.timeStepMs
  }

  // 羽音の更新（2026-12-16 追加）：
  // 鳴らしている羽が床に着いた／他の動物に当たった／消えた／最長時間を超えたら止める
  if (buzzingFlies.size > 0) {
    for (const [body, startedAt] of buzzingFlies) {
      const stillAlive = animals.some((a) => a.body === body)
      const touchedFloor = body.position.y >= BOX_HEIGHT - body.circleRadius! - 0.5
      const touchedOther = animals.some(
        (a) =>
          a.body !== body &&
          Math.hypot(a.body.position.x - body.position.x, a.body.position.y - body.position.y) <=
            a.radius + body.circleRadius! + ECOSYSTEM.COLLISION_TOLERANCE,
      )
      const exceededMax = now - startedAt >= FLY_BUZZ.MAX_MS
      if (!stillAlive || touchedFloor || touchedOther || exceededMax) {
        buzzingFlies.delete(body)
        // 鳴っている羽が1匹もいなくなったら止める（重ねない）
        if (buzzingFlies.size === 0) {
          stopFlyBuzz()
        }
      }
    }
  }

  // ヘビの「シャー」とトカゲの「カサカサ」の鳴動条件を評価する（2026-12-19 追加）
  updateAnimalSounds(now)

  // 消化状態を更新
  for (const a of animals) {
    a.state = updateDigestion(a.state, now)
  }

  // 食べる判定：口が相手の方向を向いたら食べる
  const indicators: EatingIndicator[] = []
  const toRemove: AnimalBody[] = []
  // このフレームで「消える予定」の動物（食べられる側・巣立ちする側）。
  // 食べる側としての判定から除外し、同一フレームでの入れ違いを防ぐ。
  const doomed = new Set<Matter.Body>()
  const dtSec = dt / 1000

  for (const predator of animals) {
    // 消化中は食べない（既存ルールを維持）。消化中は正面を向く。
    if (predator.state.isDigesting) {
      predator.state.mouthAngle = updateMouthFacing(
        { angle: predator.state.mouthAngle },
        null,
        true,
        dtSec,
        predator.state.facing.isLeft,
      ).angle
      continue
    }

    // 今触れている最も近い獲物を探す（複数いたら最も近い1匹）
    // 消える予定の動物は獲物にしない（食べられる側で二重消しになるため）
    // 猶予中の動物は獲物にしない
    const prey = findNearestPrey(
      predator,
      animals.filter((a) => !doomed.has(a.body) && !isInGracePeriod(a.state, now)),
    )

    // 口向きを更新（獲物の方向へ回る。いなければ正面へ戻る）
    const preyAngle = prey
      ? angleToPrey(predator.body.position, prey.body.position)
      : null
    predator.state.mouthAngle = updateMouthFacing(
      { angle: predator.state.mouthAngle },
      preyAngle,
      false,
      dtSec,
      predator.state.facing.isLeft,
    ).angle

    if (!prey) continue

    // 狙っている表示のため、狙っている獲物を記録する
    indicators.push({ prey, predator })

    // ヘビがトカゲへ口を向け始めたなら「シャー」と鳴らす（2026-12-19 追加）
    if (predator.state.species.name === 'ヘビ' && !hissingSnakes.has(predator.body)) {
      hissingSnakes.set(predator.body, now)
      playSnakeHiss(predator.body.id)
    }

    // 口が相手の方向を向いたか
    if (!isFacingPrey(predator.state.mouthAngle, preyAngle!)) continue

    // 食べる処理
    const oldGrowthStage = predator.state.growthStage
    const result = processEating(predator.state, prey.state.growthStage, now)

    if (result.turnedGolden) {
      // 金色：どの動物も最大段階で食べると金色になり、盤面に残る
      // 獲物は通常どおり消す（星エフェクトを表示）
      toRemove.push(prey)
      doomed.add(prey.body)
      starEffects.push({
        x: prey.body.position.x,
        y: prey.body.position.y,
        radius: prey.radius,
        color: prey.color,
        riseSpeed: 14,
        swaySpeed: 4,
        phase: Math.random() * Math.PI * 2,
        startTime: now,
        durationMs: EATEN_STAR_DURATION_MS,
        scoreLabel: null,
      })
      
      predator.state = result.newState
      predator.color = GOLDEN.COLOR
      // 金色の動物は最大段階より一段大きい半径になる
      const goldenRadius = calculateRadius(predator.state.species, predator.state.growthStage, true)
      applyGrowth(predator, goldenRadius)
      goldenCount.value += 1
      
      // 連鎖判定（recordEat を呼ぶ）。金色の獲物でも通常と同じ流れで点数・連鎖を計算する
      // 2026-12-31: mode を渡す（海版は海版の点数表を読む）。
      const prevScore = scoreState.value.score
      const eatResult = recordEat(scoreState.value, prey.state.species.tier, prey.state.growthStage, now, predator.state.id, prey.state.id, predator.state.droppedAt, prey.state.isGolden, gameMode.value)
      scoreState.value = eatResult.state
      
      // 連鎖表示と音（2026-12-19 追加）：2連鎖以上で「○連鎖！」とボーナス点を表示、連鎖音が鳴る
      if (eatResult.bonus > 0) {
        chainDisplay.value = {
          chain: scoreState.value.chain,
          bonus: eatResult.bonus,
          x: prey.body.position.x,
          y: prey.body.position.y,
          startTime: now,
        }
        playChain(scoreState.value.chain)
      }
      
      // ボーナス点数（巣立ちボーナスと同じ）
      const goldenResult = recordGolden(scoreState.value, predator.state.species.tier, gameMode.value)
      scoreState.value = goldenResult.state
      // 「金色！」の表示（星エフェクトの scoreLabel を流用）
      starEffects.push({
        x: predator.body.position.x,
        y: predator.body.position.y,
        radius: predator.radius,
        color: GOLDEN.COLOR,
        riseSpeed: 18,
        swaySpeed: 3,
        phase: Math.random() * Math.PI * 2,
        startTime: now,
        durationMs: FLEDGE_STAR_DURATION_MS,
        scoreLabel: `金色！ +${goldenResult.bonus}`,
      })
      // 効果音：金色になる
      playGolden()
      // 節目表示の判定（2026-12-24 追加）：10,000点ごとの節目を初めて超えたか
      // 2026-12-31: バッジは陸版だけ。海版は節目判定を進めない。
      if (gameMode.value === 'land') {
        const milestoneResult = checkMilestone(milestoneState.value, prevScore, scoreState.value.score)
        milestoneState.value = milestoneResult.state
        if (milestoneResult.milestone !== null) {
          milestoneDisplay.value = { milestone: milestoneResult.milestone, startTime: now }
          playMilestone()
        }
      }
      devLog(
        `[金色] ${predator.name} が最大段階で食べ物を食べて金色になりました（ボーナス${goldenResult.bonus}点）`,
      )
    } else {
      // 食べた：獲物が星になって消える（0.5秒の短い演出）
      toRemove.push(prey)
      doomed.add(prey.body)
      starEffects.push({
        x: prey.body.position.x,
        y: prey.body.position.y,
        radius: prey.radius,
        color: prey.color,
        riseSpeed: 14,
        swaySpeed: 4,
        phase: Math.random() * Math.PI * 2,
        startTime: now,
        durationMs: EATEN_STAR_DURATION_MS,
        scoreLabel: null,
      })
      predator.state = result.newState
      // 効果音：食べる
      playEat(predator.state.species.tier)
      // 効果音：カマキリがハエを食べたら「バサッ」と羽の音（2026-12-19 追加）
      if (predator.state.species.name === 'カマキリ' && prey.state.species.name === 'ハエ') {
        playMantisFlap()
      }
      // 育ち段階が変わったら、物理ボディと描画の半径を更新
      if (predator.state.growthStage !== oldGrowthStage) {
        const newRadius = calculateRadius(predator.state.species, predator.state.growthStage)
        applyGrowth(predator, newRadius)
        // 育ちボーナス（2026-12-31: mode を渡す。海版は海版の育つボーナス表を読む）
        const growResult = recordGrow(scoreState.value, predator.state.species.tier, gameMode.value)
        scoreState.value = growResult.state
        // 効果音：育つ
        playGrow()
        devLog(
          `[育った] ${predator.name} が段階${oldGrowthStage} → ${predator.state.growthStage} に育ちました（半径 ${predator.radius.toFixed(2)}、ボーナス${growResult.bonus}点）`,
        )
      }
      // 食べた点数（連鎖含む）。金色の動物が食われた場合は2倍（recordEat 内で計算し合計へ加える）
      const prevScore = scoreState.value.score
      const eatResult = recordEat(scoreState.value, prey.state.species.tier, prey.state.growthStage, now, predator.state.id, prey.state.id, predator.state.droppedAt, prey.state.isGolden, gameMode.value)
      scoreState.value = eatResult.state
      // 連鎖表示と音（2026-12-19 追加）：2連鎖以上で「○連鎖！」とボーナス点を表示、連鎖音が鳴る
      if (eatResult.bonus > 0) {
        chainDisplay.value = {
          chain: scoreState.value.chain,
          bonus: eatResult.bonus,
          x: prey.body.position.x,
          y: prey.body.position.y,
          startTime: now,
        }
        playChain(scoreState.value.chain)
      }
      // 節目表示の判定（2026-12-24 追加）：10,000点ごとの節目を初めて超えたか
      // 2026-12-31: バッジは陸版だけ。海版は節目判定を進めない。
      if (gameMode.value === 'land') {
        const milestoneResult = checkMilestone(milestoneState.value, prevScore, scoreState.value.score)
        milestoneState.value = milestoneResult.state
        if (milestoneResult.milestone !== null) {
          milestoneDisplay.value = { milestone: milestoneResult.milestone, startTime: now }
          playMilestone()
        }
      }
      // 開発用コンソール記録（2026-12-19 追加）：連鎖候補と連鎖成立を記録
      if (isDev) {
        const candidates = scoreState.value.chainCandidates
        const matched = candidates.find((c) => c.preyId === prey.state.id)
        if (matched) {
          console.log(`[連鎖候補] ${predator.state.species.name}(${predator.state.id}) が ${prey.state.species.name}(${prey.state.id}) を食べた → 連鎖${scoreState.value.chain}`)
        } else {
          console.log(`[連鎖候補なし] ${predator.state.species.name}(${predator.state.id}) が ${prey.state.species.name}(${prey.state.id}) を食べた → 連鎖${scoreState.value.chain}`)
        }
      }
      devLog(
        `[食べた] ${predator.name} が ${prey.name} を食べました（段階${predator.state.growthStage}、消化 ${((result.newState.digestionEndTime - now) / 1000).toFixed(1)}秒、${eatResult.points}点、連鎖${scoreState.value.chain}）`,
      )
    }
  }

  // 消す対象を反映（食べる側・獲物どちらの場合もある）
  for (const victim of toRemove) {
    const index = animals.findIndex((a) => a.body === victim.body)
    if (index !== -1) {
      Matter.Composite.remove(engine.world, victim.body)
      animals.splice(index, 1)
    }
  }

  // 終了判定を更新（各動物の droppedAt を渡す）
  const gameOverResult = updateGameOver(
    gameOverState.value,
    animals.map((a) => ({ y: a.body.position.y, droppedAt: a.state.droppedAt })),
    now,
  )
  gameOverState.value = gameOverResult.state
  isBlinking.value = gameOverResult.blinking
  if (gameOverResult.state.gameOver) {
    if (!isGameOver.value) {
      // 「おしまい」画面を初めて出した瞬間を記録する
      gameOverShownAt = now
      gameOverButtonsReady.value = false
    }
    isGameOver.value = true
    // ゲームが止まったので羽音と動物の音を止める（2026-12-16 追加）
    if (buzzingFlies.size > 0) {
      buzzingFlies.clear()
      stopFlyBuzz()
    }
    if (fallingLizards.size > 0 || landedLizards.size > 0) {
      fallingLizards.clear()
      landedLizards.clear()
      stopAnimalSounds()
    }
    // 効果音：終了
    playGameOver()
    // 表示から1秒間はボタンを押せないようにする（連打による誤操作防止）
    if (!gameOverButtonsReady.value && now - gameOverShownAt >= 1000) {
      gameOverButtonsReady.value = true
    }
  }

  // 星エフェクトの更新（期限切れを除去）
  for (let i = starEffects.length - 1; i >= 0; i--) {
    if (now - starEffects[i].startTime >= starEffects[i].durationMs) {
      starEffects.splice(i, 1)
    }
  }

  // 連鎖表示の更新（2026-12-19 追加）：0.8秒たったら消す
  if (chainDisplay.value && now - chainDisplay.value.startTime >= CHAIN.DISPLAY_DURATION_MS) {
    chainDisplay.value = null
  }

  // 節目表示の更新（2026-12-24 追加）：約1.6秒たったら消す
  if (milestoneDisplay.value && now - milestoneDisplay.value.startTime >= MILESTONE.DISPLAY_DURATION_MS) {
    milestoneDisplay.value = null
  }

  // 連鎖候補の期限切れチェック（2026-12-19 追加）
  if (isDev && scoreState.value.chainCandidates.length > 0) {
    const expired = scoreState.value.chainCandidates.filter(
      (c) => now - c.createdAt > CHAIN.WINDOW_SEC * 1000,
    )
    if (expired.length > 0) {
      console.log(`[連鎖候補期限切れ] ${expired.length}件が期限切れになりました`)
    }
  }

  const canvas = canvasRef.value
  const ctx = canvas?.getContext('2d')
  if (ctx && canvas) {
    const elapsedMs = now - gameStartTime
    render(
      ctx,
      animals,
      guideX,
      calculateRadius({ tier: nextSpecies.value.tier, name: nextSpecies.value.name, radius: nextSpecies.value.radius, rate: 0, color: nextSpecies.value.color }, 1),
      nextSpecies.value.color,
      nextSpecies.value.name,
      scale,
      offsetX,
      offsetY,
      indicators,
      isBlinking.value,
      starEffects,
      now,
      elapsedMs,
      nextFacing.value,
      chainDisplay.value,
      gameMode.value,
      seaweedLayout,
    )
  }
}

onMounted(async () => {
  // 音の設定を読み込む
  loadSoundSetting()
  soundEnabled.value = isSoundEnabled()
  
  // 新版検知（2026-12-24 追加）：ゲーム開始前に新版があるか確認する。
  // プレイ中でない（まだ絵も読み込んでいない）ので、新版なら一度だけ読み直す。
  // 同じ版では markVersionSeen により再度読み直さない（無限リロード防止）。
  // 確認に失敗してもゲームはそのまま遊べる。
  const versionResult = checkVersion()
  if (versionResult === 'updated') {
    markVersionSeen()
    window.location.reload()
    return
  }
  if (versionResult === 'first-visit') {
    markVersionSeen()
  }
  
  // 絵を読み込む（ゲーム開始前）
  await loadAllImages()
  imagesLoaded.value = true
  
  engine = createWorld().engine
  gameStartTime = performance.now()
  resize()
  window.addEventListener('resize', resize)
  window.addEventListener('visibilitychange', onVisibilityChange)
  rafId = requestAnimationFrame(loop)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(rafId)
  window.removeEventListener('resize', resize)
  window.removeEventListener('visibilitychange', onVisibilityChange)
  if (engine) {
    Matter.Composite.clear(engine.world, false)
    Matter.Engine.clear(engine)
  }
  // AudioContext を解放
  disposeAudio()
})
</script>

<template>
  <div class="game">
    <div class="hud">
      <div class="hud-row hud-row-1">
        <div class="next">
          <span class="next-label">Next</span>
          <img
            v-if="nextImageSrc"
            :src="nextImageSrc"
            class="next-image"
            :class="{ 'flip-horizontal': nextFacing.isLeft }"
            :alt="nextSpecies.name"
          />
          <span v-else class="next-dot" :style="{ background: nextSpecies.color }"></span>
          <span class="next-name">{{ nextSpecies.name }}</span>
        </div>
        <div class="score" :class="{ 'score-milestone': milestoneDisplay }">
          <span class="score-label">点数</span>
          <span class="score-value">{{ scoreState.score }}</span>
        </div>
        <div class="golden">
          <span class="golden-label">金色</span>
          <span class="golden-value">{{ goldenCount }}匹</span>
        </div>
        <div class="combo">
          <span class="combo-label">連鎖</span>
          <span class="combo-value">{{ scoreState.chain }}</span>
        </div>
      </div>
      <div class="hud-row hud-row-2">
        <div class="difficulty">
          <span class="difficulty-label">Lv</span>
          <span class="difficulty-value">{{ currentDifficulty.level }}</span>
        </div>
        <button
          class="mode-toggle"
          type="button"
          :class="{ 'mode-toggle-sea': gameMode === 'sea' }"
          @click="switchMode"
        >
          {{ gameMode === 'land' ? '🌊 海へ' : '🏞️ 陸へ' }}
        </button>
        <button class="restart" type="button" @click="restart">リスタート</button>
        <button class="ranking-btn" type="button" @click="showRankingList">ランキング</button>
        <button class="sound-toggle" type="button" @click="toggleSound">
          {{ soundEnabled ? '🔊' : '🔇' }}
        </button>
      </div>
    </div>
    <canvas
      ref="canvasRef"
      class="board"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
    ></canvas>
    <!-- 節目表示の札（2026-12-24 追加、2026-12-24 に派手に調整）：10,000点ごとの節目を初めて超えたときだけ出す -->
    <div
      v-if="milestoneDisplay"
      class="milestone-tag"
      :style="milestoneTagStyle"
    >
      <span class="milestone-star">★</span>
      <span class="milestone-text">{{ formatMilestone(milestoneDisplay.milestone) }}点突破</span>
      <span class="milestone-star">★</span>
    </div>
    <div v-if="showLevelUp" class="level-up">
      {{ levelUpMessage }}
    </div>
    <div v-if="isGameOver && !showRankingResult" class="game-over">
      <div class="game-over-text">おしまい</div>
      <div class="game-over-score">点数: {{ scoreState.score }}</div>
      <!-- 2026-12-31: 海版はランキング登録しない（陸版ランキングには載せない） -->
      <button
        v-if="!rankingSubmitted"
        class="game-over-ranking"
        type="button"
        :disabled="!gameOverButtonsReady"
        @click="showRankingSubmitDialog"
      >
        ランキングに登録
      </button>
      <button
        class="game-over-restart"
        type="button"
        :disabled="!gameOverButtonsReady"
        @click="restart"
      >
        {{ rankingSubmitted ? 'もう一度あそぶ' : '登録せずにもう一度あそぶ' }}
      </button>
    </div>
    <div v-if="showRankingResult" class="ranking-result">
      <div v-if="rankingSubmitted" class="ranking-result-success">
        <div class="ranking-result-text">🎉 自己ベスト更新！</div>
        <div class="ranking-result-score">点数: {{ scoreState.score }}</div>
        <button class="ranking-result-btn" type="button" @click="showRankingFromResult">
          ランキングを見る
        </button>
        <button class="ranking-result-btn" type="button" @click="restart">
          もう一度あそぶ
        </button>
      </div>
      <div v-else-if="rankingNotUpdated" class="ranking-result-not-updated">
        <div class="ranking-result-text">自己ベストは{{ personalBest }}点です。</div>
        <div class="ranking-result-score">今回は更新できませんでした</div>
        <button class="ranking-result-btn" type="button" @click="showRankingFromResult">
          ランキングを見る
        </button>
        <button class="ranking-result-btn" type="button" @click="restart">
          もう一度あそぶ
        </button>
      </div>
      <div v-else-if="rankingFailed" class="ranking-result-failed">
        <div class="ranking-result-text">😢 ランキングの登録に失敗しました</div>
        <button class="ranking-result-btn" type="button" @click="showRankingSubmitDialog">
          もう一度登録する
        </button>
        <button class="ranking-result-btn" type="button" @click="closeRankingResult">
          登録せずに進む
        </button>
      </div>
    </div>
    <Ranking v-if="showRanking" :mode="gameMode" @close="hideRankingList" />
    <RankingSubmit
      v-if="showRankingSubmit"
      :score="scoreState.score"
      :goldenCount="goldenCount"
      :level="currentDifficulty.level"
      :mode="gameMode"
      @close="hideRankingSubmitDialog"
      @submitted="onRankingSubmitted"
      @not-updated="onRankingNotUpdated"
      @failed="onRankingFailed"
    />
    <!-- 新版通知（2026-12-24 追加）：プレイ中に新版を検知したとき表示 -->
    <div v-if="showNewVersionNotice" class="new-version-notice">
      新しい版があります。次のゲームで反映されます
    </div>
    <!-- 版番号表示（2026-12-24 追加）：画面の端に小さく表示 -->
    <div class="version-display">v{{ version }}</div>
  </div>
</template>

<style scoped>
.game {
  position: relative;
  width: 100%;
  height: 100%;
  /* 地面より下（箱の下側）は土のグラデーションと同じ黒に近い茶色にする。
     Canvas の下側に残る素地の隙間から青い背景（#1e2430）が透けて
     白い帯のように見えるのを防ぐ */
  background: #24150d;
}

/* 左向きの動物は絵を左右反転して表示（2026-12-12 追加） */
.flip-horizontal {
  transform: scaleX(-1);
}

.hud {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 1;
  display: flex;
  flex-direction: column;
  padding: 8px 12px;
  gap: 6px;
  background: rgba(255, 255, 255, 0.9);
}

.hud-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.hud-row-1 {
  flex-wrap: nowrap;
}

.hud-row-2 {
  justify-content: space-between;
}

/* スマートフォン縦画面用の調整 */
@media (max-width: 768px) {
  .hud {
    padding: 6px 8px;
    gap: 4px;
    font-size: 12px;
  }
  
  .hud-row {
    gap: 6px;
  }
  
  .next,
  .score,
  .golden,
  .combo,
  .difficulty {
    font-size: 12px;
    gap: 4px;
    flex-shrink: 0;
  }
  
  .next-image {
    width: 20px;
    height: 20px;
  }
  
  .restart {
    padding: 6px 12px;
    font-size: 12px;
    white-space: nowrap;
  }
  
  .ranking-btn {
    padding: 6px 12px;
    font-size: 12px;
    white-space: nowrap;
  }
  
  .sound-toggle {
    padding: 6px 10px;
    font-size: 14px;
  }
}

.next {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #1e2430;
  font-size: 14px;
}

.next-name {
  display: inline-block;
  min-width: 4em;
  text-align: left;
}

.next-image {
  width: 24px;
  height: 24px;
  object-fit: contain;
}

.next-dot {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  display: inline-block;
}

.score {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #1e2430;
  font-size: 14px;
  transition: transform 0.18s ease-out, color 0.18s ease-out;
}

.score.score-milestone {
  transform: scale(1.15);
  color: #ffd700;
}

.score-value {
  font-weight: bold;
}

.golden {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #9a6b00;
  font-size: 14px;
}

.golden-value {
  font-weight: bold;
}

.combo {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #1e2430;
  font-size: 14px;
}

.combo-value {
  font-weight: bold;
}

.difficulty {
  display: flex;
  align-items: center;
  gap: 4px;
  color: #1e2430;
  font-size: 14px;
}

.difficulty-value {
  font-weight: bold;
}

.restart {
  background: #3d4a63;
  color: #e0e6ef;
  border: none;
  border-radius: 8px;
  padding: 8px 16px;
  font-size: 14px;
  cursor: pointer;
  white-space: nowrap;
}

.ranking-btn {
  background: #3d4a63;
  color: #e0e6ef;
  border: none;
  border-radius: 8px;
  padding: 8px 16px;
  font-size: 14px;
  cursor: pointer;
  white-space: nowrap;
}

/* モード切り替えボタン（2026-12-31 追加）。海版のときは海らしい青色にする */
.mode-toggle {
  background: #3d4a63;
  color: #e0e6ef;
  border: none;
  border-radius: 8px;
  padding: 8px 16px;
  font-size: 14px;
  cursor: pointer;
  white-space: nowrap;
}

.mode-toggle-sea {
  background: #0b3a5e;
}

@media (max-width: 768px) {
  .mode-toggle {
    padding: 6px 10px;
    font-size: 12px;
    white-space: nowrap;
  }
}

.sound-toggle {
  background: #3d4a63;
  color: #e0e6ef;
  border: none;
  border-radius: 8px;
  padding: 8px 12px;
  font-size: 16px;
  cursor: pointer;
}

.level-up {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 3;
  background: rgba(255, 215, 0, 0.9);
  color: #1e2430;
  padding: 16px 32px;
  border-radius: 12px;
  font-size: 24px;
  font-weight: bold;
  text-align: center;
  animation: levelUpFade 1s ease-out;
}

/* 節目表示の札（2026-12-24 追加、2026-12-24 に派手に調整）：10,000点ごとの節目を初めて超えたときだけ出す */
.milestone-tag {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  z-index: 2;
  background: rgba(30, 36, 48, 0.85);
  color: #ffd700;
  padding: 10px 20px;
  border-radius: 12px;
  border: 2px solid #ffd700;
  font-size: 20px;
  font-weight: bold;
  text-align: center;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
  pointer-events: none;
  white-space: nowrap;
  max-width: 70%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.milestone-star {
  font-size: 18px;
}

.milestone-text {
  font-size: 20px;
}

/* スマートフォン縦画面での調整 */
@media (max-width: 768px) {
  .milestone-tag {
    font-size: 18px;
    padding: 8px 16px;
  }
  
  .milestone-text {
    font-size: 18px;
  }
  
  .milestone-star {
    font-size: 16px;
  }
}

@keyframes levelUpFade {
  0% {
    opacity: 0;
    transform: translate(-50%, -50%) scale(0.8);
  }
  20% {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1.1);
  }
  80% {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1);
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -50%) scale(0.9);
  }
}

.board {
  position: absolute;
  top: 0;
  left: 0;
  display: block;
  touch-action: none;
}

.game-over {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 2;
  background: rgba(30, 36, 48, 0.95);
  padding: 24px;
  border-radius: 12px;
  text-align: center;
  color: #e0e6ef;
  width: min(360px, 90vw);
}

.game-over-text {
  font-size: 24px;
  font-weight: bold;
  margin-bottom: 16px;
}

.game-over-score {
  font-size: 18px;
  margin-bottom: 16px;
}

.game-over-ranking {
  background: #3d4a63;
  color: #e0e6ef;
  border: none;
  border-radius: 8px;
  padding: 12px 24px;
  font-size: 16px;
  cursor: pointer;
  margin-bottom: 12px;
  display: block;
  width: 100%;
}

.game-over-ranking:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.game-over-restart {
  background: #3d4a63;
  color: #e0e6ef;
  border: none;
  border-radius: 8px;
  padding: 12px 24px;
  font-size: 16px;
  cursor: pointer;
  display: block;
  width: 100%;
}

.game-over-restart:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* スマートフォン縦画面での押しやすさ */
@media (max-width: 768px) {
  .game-over {
    padding: 20px;
    width: 90vw;
  }

  .game-over-text {
    font-size: 22px;
  }

  .game-over-ranking,
  .game-over-restart {
    padding: 14px 24px;
    font-size: 16px;
  }
}

.ranking-result {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 2;
  background: rgba(30, 36, 48, 0.95);
  padding: 24px;
  border-radius: 12px;
  text-align: center;
  color: #e0e6ef;
  width: min(360px, 90vw);
}

.ranking-result-text {
  font-size: 20px;
  font-weight: bold;
  margin-bottom: 16px;
}

.ranking-result-score {
  font-size: 16px;
  margin-bottom: 16px;
  color: #8d99ae;
}

.ranking-result-btn {
  background: #3d4a63;
  color: #e0e6ef;
  border: none;
  border-radius: 8px;
  padding: 12px 24px;
  font-size: 16px;
  cursor: pointer;
  display: block;
  width: 100%;
  margin-bottom: 12px;
}

.ranking-result-btn:last-child {
  margin-bottom: 0;
}

@media (max-width: 768px) {
  .ranking-result {
    padding: 20px;
    width: 90vw;
  }

  .ranking-result-text {
    font-size: 18px;
  }

  .ranking-result-btn {
    padding: 14px 24px;
    font-size: 16px;
  }
}

/* 新版通知（2026-12-24 追加）：プレイ中に新版を検知したとき、盤面を消さずに小さく表示 */
.new-version-notice {
  position: absolute;
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 10;
  background: rgba(30, 36, 48, 0.85);
  color: #e0e6ef;
  padding: 8px 16px;
  border-radius: 8px;
  font-size: 12px;
  text-align: center;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
  pointer-events: none;
  white-space: nowrap;
  max-width: 90%;
}

/* 版番号表示（2026-12-24 追加）：画面の端に小さく表示（遊びの邪魔にならない） */
.version-display {
  position: absolute;
  bottom: 4px;
  right: 6px;
  z-index: 5;
  color: rgba(255, 255, 255, 0.4);
  font-size: 9px;
  font-family: monospace;
  pointer-events: none;
  user-select: none;
}
</style>