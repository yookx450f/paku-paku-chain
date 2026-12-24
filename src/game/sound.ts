/**
 * Web Audio API を使った効果音の合成。
 * 音声ファイルは使わず、その場で音を合成する。
 */

import { FLY_BUZZ, HAWK_CRY, SNAKE_HISS, LIZARD_RUSTLE, MANTIS_FLAP, CHAIN, MILESTONE } from './constants'

/** AudioContext のシングルトン（初回操作後に生成） */
let audioContext: AudioContext | null = null

/** 音が有効かどうか（localStorage に保存） */
let soundEnabled = true

/** 最後の音の再生時刻（ms） */
let lastSoundTime = 0

/** 最小の音の間隔（ms）。短すぎると重ねない */
const MIN_SOUND_INTERVAL_MS = 100

/** 音量（0.0〜1.0） */
const MASTER_VOLUME = 0.3

/** localStorage のキー */
const STORAGE_KEY = 'paku-paku-chain-sound-enabled'

/**
 * AudioContext を取得する（初回呼び出し時に生成）。
 * ブラウザの自動再生制限のため、ユーザー操作後に呼ぶこと。
 */
function getAudioContext(): AudioContext {
  if (!audioContext) {
    audioContext = new AudioContext()
  }
  return audioContext
}

/**
 * 音が有効かどうかを返す。
 */
export function isSoundEnabled(): boolean {
  return soundEnabled
}

/**
 * 音の有効／無効を設定する（localStorage に保存）。
 */
export function setSoundEnabled(enabled: boolean): void {
  soundEnabled = enabled
  try {
    localStorage.setItem(STORAGE_KEY, String(enabled))
  } catch {
    // localStorage が使えない環境では保存しない
  }
}

/**
 * 保存された設定を読み込む。
 */
export function loadSoundSetting(): void {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored !== null) {
      soundEnabled = stored === 'true'
    }
  } catch {
    // localStorage が使えない環境ではデフォルト値を使用
  }
}

/**
 * 音が鳴れるかチェックする。
 * - 音が有効であること
 * - 前回の音から MIN_SOUND_INTERVAL_MS 以上経っていること
 */
function canPlaySound(): boolean {
  if (!soundEnabled) return false
  const now = performance.now()
  if (now - lastSoundTime < MIN_SOUND_INTERVAL_MS) return false
  lastSoundTime = now
  return true
}

/**
 * ゲインノードを作成して AudioContext に接続する。
 */
function createGain(): GainNode {
  const ctx = getAudioContext()
  const gain = ctx.createGain()
  gain.gain.value = MASTER_VOLUME
  gain.connect(ctx.destination)
  return gain
}

/**
 * 基本的なビープ音を鳴らす。
 * @param frequency 周波数（Hz）
 * @param duration 長さ（秒）
 * @param type 波形タイプ
 */
function playBeep(
  frequency: number,
  duration: number,
  type: OscillatorType = 'sine',
): void {
  if (!canPlaySound()) return
  const ctx = getAudioContext()
  const gain = createGain()
  const osc = ctx.createOscillator()
  osc.type = type
  osc.frequency.value = frequency
  osc.connect(gain)
  osc.start()
  osc.stop(ctx.currentTime + duration)
}

/**
 * 落とす：短く低い「ぽん」
 */
export function playDrop(): void {
  playBeep(220, 0.1, 'sine')
}

/**
 * 食べる：短い「ぱくっ」（音程は食べる側の大きさで少し変える）
 * @param predatorTier 食べる側の段階（1〜5）
 */
export function playEat(predatorTier: number): void {
  // 食べる側の段階に応じて音程を変える（大きいほど低い音）
  const frequency = 440 - (predatorTier - 1) * 40
  playBeep(frequency, 0.08, 'square')
}

/**
 * 育つ：少し上がる音
 */
export function playGrow(): void {
  if (!canPlaySound()) return
  const ctx = getAudioContext()
  const gain = createGain()
  const osc = ctx.createOscillator()
  osc.type = 'sine'
  // 周波数を下から上へスライドさせる
  osc.frequency.setValueAtTime(330, ctx.currentTime)
  osc.frequency.linearRampToValueAtTime(440, ctx.currentTime + 0.15)
  gain.gain.setValueAtTime(MASTER_VOLUME, ctx.currentTime)
  gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.15)
  osc.connect(gain)
  osc.start()
  osc.stop(ctx.currentTime + 0.15)
}

/**
 * 金色になる：少し長めの華やかな音
 */
export function playGolden(): void {
  if (!canPlaySound()) return
  const ctx = getAudioContext()
  const gain = createGain()
  // 3つのオシレーターをアルペジオ風に鳴らす
  const frequencies = [523.25, 659.25, 783.99] // C5, E5, G5
  frequencies.forEach((freq, i) => {
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = freq
    osc.connect(gain)
    osc.start(ctx.currentTime + i * 0.1)
    osc.stop(ctx.currentTime + i * 0.1 + 0.3)
  })
  gain.gain.setValueAtTime(MASTER_VOLUME, ctx.currentTime)
  gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.5)
}

/**
 * 段階アップ（Lv2など）：短い合図の音
 */
export function playLevelUp(): void {
  playBeep(660, 0.12, 'triangle')
}

/** ゲームオーバー音のノード（鳴っている音を止めるため保持する） */
let gameOverNodes: { osc: OscillatorNode; gain: GainNode } | null = null

/**
 * 鳴っているゲームオーバー音を止める。
 * リスタート時などに呼ぶ。
 */
export function stopGameOverSound(): void {
  if (gameOverNodes) {
    try {
      gameOverNodes.osc.stop()
    } catch {
      // すでに止まっている場合は無視
    }
    gameOverNodes = null
  }
}

/**
 * 終了：下がる音（2秒でフェードアウト）
 */
export function playGameOver(): void {
  if (!canPlaySound()) return
  const ctx = getAudioContext()
  const gain = createGain()
  const osc = ctx.createOscillator()
  osc.type = 'sine'
  // 周波数を上から下へスライドさせる
  osc.frequency.setValueAtTime(440, ctx.currentTime)
  osc.frequency.linearRampToValueAtTime(220, ctx.currentTime + 0.3)
  gain.gain.setValueAtTime(MASTER_VOLUME, ctx.currentTime)
  // 2秒かけてフェードアウト
  gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 2.0)
  osc.connect(gain)
  osc.start()
  osc.stop(ctx.currentTime + 2.0)
  // 鳴っている音を止めるためノードを保持
  gameOverNodes = { osc, gain }
  
  // 2秒後にゲインノードを切断して確実に止める
  setTimeout(() => {
    if (gameOverNodes) {
      try {
        gameOverNodes.gain.disconnect()
      } catch {
        // すでに切断されている場合は無視
      }
      gameOverNodes = null
    }
  }, 2000)
}

/**
 * 鳴っている羽音のノード（重ねない・途中で止めるため保持する）。
 */
let flyBuzzNodes: { osc: OscillatorNode; lfo: OscillatorNode; gain: GainNode } | null = null

/** 羽音を止めるタイマー（最長時間の保険） */
let flyBuzzMaxTimer: ReturnType<typeof setTimeout> | null = null

/**
 * 羽音を止める（フェードアウトしてからノードを片付ける）。
 * 床への着地、他の動物への接触、食べられて消えた、ゲーム停止、
 * 音オフのときなど、鳴らし終わるすべての経路から呼ぶ。
 */
export function stopFlyBuzz(): void {
  if (!flyBuzzNodes) return
  const { osc, lfo, gain } = flyBuzzNodes
  flyBuzzNodes = null
  if (flyBuzzMaxTimer !== null) {
    clearTimeout(flyBuzzMaxTimer)
    flyBuzzMaxTimer = null
  }
  try {
    const ctx = getAudioContext()
    const now = ctx.currentTime
    const fadeSec = FLY_BUZZ.FADE_OUT_MS / 1000
    gain.gain.cancelScheduledValues(now)
    gain.gain.setValueAtTime(gain.gain.value, now)
    gain.gain.linearRampToValueAtTime(0, now + fadeSec)
    osc.stop(now + fadeSec)
    lfo.stop(now + fadeSec)
    // フェードアウト後にノードを切断して片付ける
    setTimeout(() => {
      try {
        gain.disconnect()
      } catch {
        // すでに切断されている場合は無視
      }
    }, FLY_BUZZ.FADE_OUT_MS + 50)
  } catch {
    // AudioContext が閉じている場合などは無視
  }
}

/**
 * 羽音を鳴らし始める（落とした動物がハエのときだけ呼ぶ）。
 * - 音がオフのときは鳴らさない
 * - 前の羽音が残っていたら止めて、新しい羽音に置き換える（重ねない）
 * - 最長 FLY_BUZZ.MAX_MS で自動的に止める（保険）
 */
export function startFlyBuzz(): void {
  if (!soundEnabled) return
  // 前の羽音を止めてから新しい羽音に置き換える
  stopFlyBuzz()
  const ctx = getAudioContext()
  const gain = ctx.createGain()
  const osc = ctx.createOscillator()
  // 低めの「ブーン」。のこぎり波寄りで羽音の buzz にする
  osc.type = 'sawtooth'
  osc.frequency.value = FLY_BUZZ.FREQUENCY_HZ
  // 音程をゆっくり揺らして、機械的な一音にしない
  const lfo = ctx.createOscillator()
  const lfoGain = ctx.createGain()
  lfo.type = 'sine'
  lfo.frequency.value = FLY_BUZZ.WOBBLE_RATE_HZ
  lfoGain.gain.value = FLY_BUZZ.FREQUENCY_WOBBLE_HZ
  lfo.connect(lfoGain)
  lfoGain.connect(osc.frequency)
  // 音量を少し揺らしてうるさくならないようにする
  gain.gain.value = FLY_BUZZ.VOLUME
  const volLfo = ctx.createOscillator()
  const volLfoGain = ctx.createGain()
  volLfo.type = 'sine'
  volLfo.frequency.value = FLY_BUZZ.WOBBLE_RATE_HZ * 1.7
  volLfoGain.gain.value = FLY_BUZZ.VOLUME_WOBBLE
  volLfo.connect(volLfoGain)
  volLfoGain.connect(gain.gain)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start()
  lfo.start()
  volLfo.start()
  flyBuzzNodes = { osc, lfo, gain }
  // 最長時間の保険（止まる条件を取りこぼしても鳴り続けない）
  flyBuzzMaxTimer = setTimeout(() => {
    stopFlyBuzz()
  }, FLY_BUZZ.MAX_MS)
}

/**
 * 羽音が鳴っているか（テスト・確認用）。
 */
export function isFlyBuzzPlaying(): boolean {
  return flyBuzzNodes !== null
}

/**
 * ============================================================
 * 動物ごとの音（2026-12-19 追加）
 * ハエの羽音が好評だったため、タカ・ヘビ・トカゲ・カマキリにも音を付けた。
 * 音量は小さめ。同じ音が短時間に重ならないよう、種類ごとに間隔を管理する。
 * ============================================================
 */

/** 鳴っている動物の音のノード（種類ごとに1つまで。重ねない） */
interface AnimalSoundNodes {
  sources: (OscillatorNode | AudioBufferSourceNode)[]
  gains: GainNode[]
  /** 鳴らし始めた時刻（ms） */
  startedAt: number
}

/** 種類ごとの鳴っている音 */
const animalSounds = new Map<string, AnimalSoundNodes>()

/** 種類ごとの最後に鳴らした時刻（ms）。間隔の管理 */
const lastAnimalSoundTime = new Map<string, number>()

/** 匹ごとの最後に鳴らした時刻（ms）。ヘビは1匹ごとに間隔を空ける */
const lastSoundTimeByAnimal = new Map<number, number>()

/** 鳴らし終わりの片付けタイマー */
const animalSoundTimers = new Map<string, ReturnType<typeof setTimeout>>()

/**
 * 白雑音のバッファを作る（ノイズ系の音に使う）。
 */
function createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec))
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1
  }
  return buffer
}

/**
 * 帯域通過フィルタ付きのノイズを鳴らす（「シャー」「カサカサ」「バサッ」に使う）。
 */
function createNoiseSource(
  ctx: AudioContext,
  durationSec: number,
  frequencyHz: number,
): AudioBufferSourceNode {
  const src = ctx.createBufferSource()
  src.buffer = createNoiseBuffer(ctx, durationSec)
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = frequencyHz
  filter.Q.value = 1.2
  src.connect(filter)
  return src
}

/**
 * 音が鳴れるか（種類ごとの間隔管理つき）。
 * - 音がオフのときは鳴らさない
 * - 同じ種類の音が MIN_INTERVAL_MS 以内なら鳴らさない
 * - animalId を渡した場合は、その匹でも MIN_INTERVAL_MS 以内なら鳴らさない
 */
function canPlayAnimalSound(
  kind: string,
  minIntervalMs: number,
  animalId?: number,
): boolean {
  if (!soundEnabled) return false
  const now = performance.now()
  const last = lastAnimalSoundTime.get(kind)
  if (last !== undefined && now - last < minIntervalMs) return false
  if (animalId !== undefined) {
    const lastByAnimal = lastSoundTimeByAnimal.get(animalId)
    if (lastByAnimal !== undefined && now - lastByAnimal < minIntervalMs) return false
  }
  lastAnimalSoundTime.set(kind, now)
  if (animalId !== undefined) lastSoundTimeByAnimal.set(animalId, now)
  return true
}

/**
 * 鳴っている動物の音を止めて、ノードを片付ける。
 */
function cleanupAnimalSound(kind: string): void {
  const nodes = animalSounds.get(kind)
  if (!nodes) return
  animalSounds.delete(kind)
  const timer = animalSoundTimers.get(kind)
  if (timer !== undefined) {
    clearTimeout(timer)
    animalSoundTimers.delete(kind)
  }
  const ctx = audioContext
  if (!ctx) return
  const now = ctx.currentTime
  const fadeSec = 0.05
  for (const gain of nodes.gains) {
    try {
      gain.gain.cancelScheduledValues(now)
      gain.gain.setValueAtTime(gain.gain.value, now)
      gain.gain.linearRampToValueAtTime(0, now + fadeSec)
    } catch {
      // すでに止まっている場合は無視
    }
  }
  for (const src of nodes.sources) {
    try {
      src.stop(now + fadeSec)
    } catch {
      // すでに止まっている場合は無視
    }
  }
  // フェードアウト後に切断して片付ける
  setTimeout(() => {
    for (const gain of nodes.gains) {
      try {
        gain.disconnect()
      } catch {
        // すでに切断されている場合は無視
      }
    }
  }, (fadeSec + 0.05) * 1000)
}

/**
 * 鳴っている動物の音をすべて止める（リスタート・ゲームオーバー・音オフ・
 * ランキング表示のときなど、ゲームが止まる経路から呼ぶ）。
 */
export function stopAnimalSounds(): void {
  for (const kind of Array.from(animalSounds.keys())) {
    cleanupAnimalSound(kind)
  }
  lastSoundTimeByAnimal.clear()
}

/**
 * タカの鳴き声「ピーー」（落としたとき）。
 * 高い音から少し下がり、短く揺らして鳥らしくする。
 */
export function playHawkCry(): void {
  if (!canPlayAnimalSound('hawk', HAWK_CRY.MIN_INTERVAL_MS)) return
  const ctx = getAudioContext()
  const gain = ctx.createGain()
  const osc = ctx.createOscillator()
  osc.type = 'triangle'
  const dur = HAWK_CRY.DURATION_SEC
  // 高い音から少し下がる
  osc.frequency.setValueAtTime(HAWK_CRY.START_HZ, ctx.currentTime)
  osc.frequency.linearRampToValueAtTime(HAWK_CRY.END_HZ, ctx.currentTime + dur)
  // 短く揺らして鳥らしくする
  const lfo = ctx.createOscillator()
  const lfoGain = ctx.createGain()
  lfo.type = 'sine'
  lfo.frequency.value = HAWK_CRY.WOBBLE_RATE_HZ
  lfoGain.gain.value = HAWK_CRY.WOBBLE_HZ
  lfo.connect(lfoGain)
  lfoGain.connect(osc.frequency)
  // 音量は小さめ。終盤でフェードアウト
  gain.gain.setValueAtTime(HAWK_CRY.VOLUME, ctx.currentTime)
  gain.gain.setValueAtTime(HAWK_CRY.VOLUME, ctx.currentTime + dur * 0.6)
  gain.gain.linearRampToValueAtTime(0, ctx.currentTime + dur)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start()
  lfo.start()
  osc.stop(ctx.currentTime + dur)
  lfo.stop(ctx.currentTime + dur)
  animalSounds.set('hawk', { sources: [osc, lfo], gains: [gain], startedAt: performance.now() })
  // 保険：鳴り続けないよう自動的に片付ける
  animalSoundTimers.set(
    'hawk',
    setTimeout(() => cleanupAnimalSound('hawk'), (dur + 0.2) * 1000),
  )
}

/**
 * ヘビの「シャー」（トカゲへ口を向け始めたとき、または落とした瞬間）。
 * 高い音域のノイズを鳴らす。同じヘビでは SNAKE_HISS.MIN_INTERVAL_MS 以上空ける。
 * @param animalId ヘビの個体ID（1匹ごとに間隔を空けるため）
 * @param isDrop 落とした瞬間かどうか（true の場合は音量を少し下げる）
 */
export function playSnakeHiss(animalId: number, isDrop = false): void {
  if (!canPlayAnimalSound('snake', SNAKE_HISS.MIN_INTERVAL_MS, animalId)) return
  const ctx = getAudioContext()
  const gain = ctx.createGain()
  const src = createNoiseSource(ctx, SNAKE_HISS.DURATION_SEC, SNAKE_HISS.FREQUENCY_HZ)
  const dur = SNAKE_HISS.DURATION_SEC
  const volume = isDrop ? SNAKE_HISS.VOLUME * SNAKE_HISS.DROP_VOLUME_SCALE : SNAKE_HISS.VOLUME
  gain.gain.setValueAtTime(volume, ctx.currentTime)
  gain.gain.setValueAtTime(volume, ctx.currentTime + dur * 0.5)
  gain.gain.linearRampToValueAtTime(0, ctx.currentTime + dur)
  src.connect(gain)
  gain.connect(ctx.destination)
  src.start()
  src.stop(ctx.currentTime + dur)
  animalSounds.set('snake', { sources: [src], gains: [gain], startedAt: performance.now() })
  animalSoundTimers.set(
    'snake',
    setTimeout(() => cleanupAnimalSound('snake'), (dur + 0.2) * 1000),
  )
}

/**
 * トカゲの「カサカサ」（落とした瞬間、または床や他の動物に当たって着地したとき）。
 * 短いノイズを2〜3回続ける。積み上がったトカゲが触れ続けるだけで
 * 鳴らないよう、LIZARD_RUSTLE.MIN_INTERVAL_MS 以上空ける。
 * @param animalId トカゲの個体ID
 * @param isDrop 落とした瞬間かどうか（true の場合は音量を少し下げる）
 */
export function playLizardRustle(animalId: number, isDrop = false): void {
  if (!canPlayAnimalSound('lizard', LIZARD_RUSTLE.MIN_INTERVAL_MS, animalId)) return
  const ctx = getAudioContext()
  const master = ctx.createGain()
  const volume = isDrop ? LIZARD_RUSTLE.VOLUME * LIZARD_RUSTLE.DROP_VOLUME_SCALE : LIZARD_RUSTLE.VOLUME
  master.gain.value = volume
  master.connect(ctx.destination)
  const sources: AudioBufferSourceNode[] = []
  const gains: GainNode[] = [master]
  const burst = LIZARD_RUSTLE.BURST_SEC
  const count = LIZARD_RUSTLE.BURST_COUNT
  for (let i = 0; i < count; i++) {
    const startAt = ctx.currentTime + i * burst * 1.6
    const src = createNoiseSource(ctx, burst, LIZARD_RUSTLE.FREQUENCY_HZ)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, startAt)
    g.gain.setValueAtTime(1, startAt)
    g.gain.setValueAtTime(1, startAt + burst * 0.6)
    g.gain.linearRampToValueAtTime(0, startAt + burst)
    src.connect(g)
    g.connect(master)
    src.start(startAt)
    src.stop(startAt + burst)
    sources.push(src)
    gains.push(g)
  }
  animalSounds.set('lizard', { sources, gains, startedAt: performance.now() })
  animalSoundTimers.set(
    'lizard',
    setTimeout(
      () => cleanupAnimalSound('lizard'),
      (LIZARD_RUSTLE.DURATION_SEC + 0.3) * 1000,
    ),
  )
}

/**
 * カマキリの羽の音「バサッ」（落とした瞬間、またはハエを食べたとき）。
 * ノイズの音量を細かく揺らして、羽ばたきらしくする。
 * 食べる音と重ならないよう音量を小さめにしている。
 * @param isDrop 落とした瞬間かどうか（true の場合は音量を少し下げる）
 */
export function playMantisFlap(isDrop = false): void {
  if (!canPlayAnimalSound('mantis', MANTIS_FLAP.MIN_INTERVAL_MS)) return
  const ctx = getAudioContext()
  const gain = ctx.createGain()
  const src = createNoiseSource(ctx, MANTIS_FLAP.DURATION_SEC, MANTIS_FLAP.FREQUENCY_HZ)
  const dur = MANTIS_FLAP.DURATION_SEC
  // 音量を細かく揺らして羽ばたきらしくする
  const volume = isDrop ? MANTIS_FLAP.VOLUME * MANTIS_FLAP.DROP_VOLUME_SCALE : MANTIS_FLAP.VOLUME
  gain.gain.value = volume
  const volLfo = ctx.createOscillator()
  const volLfoGain = ctx.createGain()
  volLfo.type = 'sine'
  volLfo.frequency.value = MANTIS_FLAP.WOBBLE_RATE_HZ
  volLfoGain.gain.value = MANTIS_FLAP.VOLUME_WOBBLE
  volLfo.connect(volLfoGain)
  volLfoGain.connect(gain.gain)
  gain.gain.setValueAtTime(volume, ctx.currentTime + dur * 0.6)
  gain.gain.linearRampToValueAtTime(0, ctx.currentTime + dur)
  src.connect(gain)
  gain.connect(ctx.destination)
  src.start()
  src.stop(ctx.currentTime + dur)
  animalSounds.set('mantis', { sources: [src, volLfo], gains: [gain], startedAt: performance.now() })
  animalSoundTimers.set(
    'mantis',
    setTimeout(() => cleanupAnimalSound('mantis'), (dur + 0.2) * 1000),
  )
}

/**
 * 動物の音が鳴っているか（テスト・確認用）。
 */
export function isAnimalSoundPlaying(kind: string): boolean {
  return animalSounds.has(kind)
}

/**
 * 連鎖音（2026-12-19 追加）。
 * 連鎖数が増えるほど少し高くなる短い音を1回鳴らす。
 * 動物ごとの音や食べる音は消さず、上書きもしない。
 * 音をオフにしたら鳴らない。
 * @param chain 連鎖数（2以上）
 */
export function playChain(chain: number): void {
  if (!soundEnabled) return
  if (chain < 2) return
  const ctx = getAudioContext()
  const gain = ctx.createGain()
  const osc = ctx.createOscillator()
  osc.type = 'sine'
  // 連鎖数が増えるほど少し高くなる（2連鎖で基本、以降1段ずつ上がる）
  const frequency = CHAIN.SOUND_BASE_HZ + (chain - 2) * CHAIN.SOUND_STEP_HZ
  osc.frequency.value = frequency
  const dur = CHAIN.SOUND_DURATION_SEC
  gain.gain.setValueAtTime(CHAIN.SOUND_VOLUME, ctx.currentTime)
  gain.gain.linearRampToValueAtTime(0, ctx.currentTime + dur)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start()
  osc.stop(ctx.currentTime + dur)
}

/**
 * 節目表示の音（2026-12-24 追加）。
 * 10,000点ごとの節目を初めて超えた瞬間に、小さな音を1回だけ鳴らす。
 * 既存の音と重なってうるさくならない小さな音。
 * 音をオフにしたら鳴らない。
 * 既存音と同時なら、この音を省略してよい（canPlaySound で間隔管理）。
 */
export function playMilestone(): void {
  if (!soundEnabled) return
  // 既存の音と重ならないよう、最小間隔チェックを通す
  if (!canPlaySound()) return
  const ctx = getAudioContext()
  const gain = ctx.createGain()
  const osc = ctx.createOscillator()
  osc.type = 'sine'
  osc.frequency.value = MILESTONE.SOUND_HZ
  const dur = MILESTONE.SOUND_DURATION_SEC
  gain.gain.setValueAtTime(MILESTONE.SOUND_VOLUME, ctx.currentTime)
  gain.gain.linearRampToValueAtTime(0, ctx.currentTime + dur)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start()
  osc.stop(ctx.currentTime + dur)
}

/**
 * AudioContext を解放する（コンポーネント破棄時など）。
 */
export function disposeAudio(): void {
  // 鳴っている羽音と動物の音を止める
  stopFlyBuzz()
  stopAnimalSounds()
  if (audioContext) {
    audioContext.close()
    audioContext = null
  }
}