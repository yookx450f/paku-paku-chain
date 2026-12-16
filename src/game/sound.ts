/**
 * Web Audio API を使った効果音の合成。
 * 音声ファイルは使わず、その場で音を合成する。
 */

import { FLY_BUZZ } from './constants'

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
 * AudioContext を解放する（コンポーネント破棄時など）。
 */
export function disposeAudio(): void {
  // 鳴っている羽音を止める
  stopFlyBuzz()
  if (audioContext) {
    audioContext.close()
    audioContext = null
  }
}