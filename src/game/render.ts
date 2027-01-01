import type Matter from 'matter-js'
import { BOX_WIDTH, BOX_HEIGHT, LIMIT_LINE_FROM_BOTTOM_RATIO, BACKGROUND, SEA_BACKGROUND, GOLDEN, ART_DISPLAY_SCALE, FLY_FLAP_INTERVAL_MS, FLY_FLAP_OFFSET_RATIO, CHAIN } from './constants'
import type { AnimalBody } from './physics'
import { getAnimalImage, hasImage, getSeaAnimalImage, seaArtScale, isSeaSpecies } from './images'
import { calculateDisplayRotation } from '../logic/ecosystem'
import type { GameMode } from '../logic/spawn'

/**
 * 星エフェクト（巣立ち・食べられた表現）。
 * 動物が物理の対象から外されたあと、星になってふらふら
 * 上に浮き上がってから消える演出の状態。
 */
export interface StarEffect {
  /** 星の初期位置（ゲーム内単位） */
  x: number
  y: number
  /** 星の半径（当初の動物の半径） */
  radius: number
  /** 星の色（当初の動物の色） */
  color: string
  /** 浮き上がりの速さ（ゲーム内単位/秒） */
  riseSpeed: number
  /** 横に揺れる速さ（ゲーム内単位/秒） */
  swaySpeed: number
  /** 揺れ方用の位相（0〜2π） */
  phase: number
  /** 開始時刻（ms、performance.now() ベース） */
  startTime: number
  /** 存活時間（ms）。この時間たつと消える */
  durationMs: number
  /** 表示する点数ラベル（例：「+1600」。なければ null） */
  scoreLabel: string | null
}

/**
 * 食べようとしている獲物の表示情報。
 * 口の向きで食べる判定している間、「今、誰を狙っているか」を示す。
 */
export interface EatingIndicator {
  /** 食べようとしている獲物 */
  prey: AnimalBody
  /** 食べる側 */
  predator: AnimalBody
}

/**
 * Canvas に箱・図形・ガイド線・上限線を描く。
 * 座標はゲーム内単位（箱の幅=100）。scale は px / ゲーム単位。
 * offsetX / offsetY は箱の原点の px 位置（HUD 分などのオフセット）。
 */
export function render(
  ctx: CanvasRenderingContext2D,
  animals: AnimalBody[],
  guideX: number | null,
  guideRadius: number,
  guideColor: string,
  guideSpeciesName: string,
  scale: number,
  offsetX: number,
  offsetY: number,
  eatingIndicators: EatingIndicator[] = [],
  isBlinking: boolean = false,
  starEffects: StarEffect[] = [],
  now: number = 0,
  elapsedMs: number = 0,
  guideFacing: { isLeft: boolean } = { isLeft: false },
  chainDisplay: ChainDisplay | null = null,
  mode: GameMode = 'land',
) {
  const w = ctx.canvas.width
  const h = ctx.canvas.height

  // 背景（キャンバス全体）
  // 陸版：空のグラデーション（下から70%までは青空、そこから上へ向けて白に近づく）。変えない。
  // 海版：水色から深い青へのグラデーション＋泡（2026-12-31 追加）。
  if (mode === 'sea') {
    const seaGradient = ctx.createLinearGradient(0, 0, 0, h)
    seaGradient.addColorStop(0, SEA_BACKGROUND.WATER_TOP)
    seaGradient.addColorStop(0.55, SEA_BACKGROUND.WATER_MID)
    seaGradient.addColorStop(1, SEA_BACKGROUND.WATER_BOTTOM)
    ctx.fillStyle = seaGradient
    ctx.fillRect(0, 0, w, h)
  } else {
    const skyGradient = ctx.createLinearGradient(0, 0, 0, h)
    skyGradient.addColorStop(0, BACKGROUND.SKY_TOP)
    skyGradient.addColorStop(1 - BACKGROUND.SKY_BLUE_RATIO, BACKGROUND.SKY_MID)
    skyGradient.addColorStop(1, BACKGROUND.SKY_BOTTOM)
    ctx.fillStyle = skyGradient
    ctx.fillRect(0, 0, w, h)
  }

  ctx.save()
  ctx.translate(offsetX, offsetY)
  ctx.scale(scale, scale)

  // 箱の内側
  if (mode === 'sea') {
    const seaBoxGradient = ctx.createLinearGradient(0, 0, 0, BOX_HEIGHT)
    seaBoxGradient.addColorStop(0, SEA_BACKGROUND.WATER_TOP)
    seaBoxGradient.addColorStop(0.55, SEA_BACKGROUND.WATER_MID)
    seaBoxGradient.addColorStop(1, SEA_BACKGROUND.WATER_BOTTOM)
    ctx.fillStyle = seaBoxGradient
    ctx.fillRect(0, 0, BOX_WIDTH, BOX_HEIGHT)
  } else {
    const boxSkyGradient = ctx.createLinearGradient(0, 0, 0, BOX_HEIGHT)
    boxSkyGradient.addColorStop(0, BACKGROUND.SKY_TOP)
    boxSkyGradient.addColorStop(1 - BACKGROUND.SKY_BLUE_RATIO, BACKGROUND.SKY_MID)
    boxSkyGradient.addColorStop(1, BACKGROUND.SKY_BOTTOM)
    ctx.fillStyle = boxSkyGradient
    ctx.fillRect(0, 0, BOX_WIDTH, BOX_HEIGHT)
  }

  if (mode === 'sea') {
    // 海版：砂地の帯（箱の一番下、高さの5%）。陸版の土の帯と同じ比率で、土色ではなく砂色にする。
    const sandHeight = BOX_HEIGHT * SEA_BACKGROUND.SAND_HEIGHT_RATIO
    ctx.fillStyle = SEA_BACKGROUND.SAND_COLOR
    ctx.fillRect(0, BOX_HEIGHT - sandHeight, BOX_WIDTH, sandHeight)
    // 地面より下：深い青へのグラデーション（海底）
    const seaGroundGradient = ctx.createLinearGradient(0, BOX_HEIGHT, 0, h / scale)
    seaGroundGradient.addColorStop(0, '#0b3a5e')
    seaGroundGradient.addColorStop(1, '#062238')
    ctx.fillStyle = seaGroundGradient
    ctx.fillRect(-offsetX / scale, BOX_HEIGHT, offsetX / scale, (h / scale) - BOX_HEIGHT)
    ctx.fillRect(0, BOX_HEIGHT, BOX_WIDTH, (h / scale) - BOX_HEIGHT)
    const rightStart = BOX_WIDTH
    const rightWidth = (w - offsetX) / scale - rightStart
    if (rightWidth > 0) {
      ctx.fillRect(rightStart, BOX_HEIGHT, rightWidth, (h / scale) - BOX_HEIGHT)
    }
    // 海草：海底（砂地の帯の上端）から生える背景の飾り。
    // 位置と高さは定数（SEA_BACKGROUND.SEAWEED_*）で固定なので、ランダムでも毎フレームも同じ場所。
    // 生き物より先に描くので、常に生き物の後ろにあり、半透明の緑で絵が見にくくならない。
    drawSeaWeed(ctx, now)
    // 泡：時間に応じてゆっくり上へ上がる（箱の中と外側いっぱいに）
    ctx.fillStyle = SEA_BACKGROUND.BUBBLE_COLOR
    for (let i = 0; i < SEA_BACKGROUND.BUBBLE_COUNT; i++) {
      const seed = i * 137.5
      const bx = ((seed * 7.3) % BOX_WIDTH)
      const speed = 2 + (i % 5) * 0.7
      const by = BOX_HEIGHT - ((now * speed / 1000 + seed) % (BOX_HEIGHT + 20))
      const br = 0.5 + (i % 4) * 0.45
      ctx.beginPath()
      ctx.arc(bx, by, br, 0, Math.PI * 2)
      ctx.fill()
    }
  } else {
    // 土の帯（箱の一番下、高さの5%）
    const soilHeight = BOX_HEIGHT * BACKGROUND.SOIL_HEIGHT_RATIO
    ctx.fillStyle = BACKGROUND.SOIL_COLOR
    ctx.fillRect(0, BOX_HEIGHT - soilHeight, BOX_WIDTH, soilHeight)

    // 地面より下：濃い茶色から黒に近い茶色へのグラデーション
    // 箱の壁より外側（左右）も同じグラデーションで埋める
    const groundGradient = ctx.createLinearGradient(0, BOX_HEIGHT, 0, h / scale)
    groundGradient.addColorStop(0, BACKGROUND.GROUND_GRADIENT_TOP)
    groundGradient.addColorStop(1, BACKGROUND.GROUND_GRADIENT_BOTTOM)
    ctx.fillStyle = groundGradient
    // 箱の左端より左側も埋める
    ctx.fillRect(-offsetX / scale, BOX_HEIGHT, offsetX / scale, (h / scale) - BOX_HEIGHT)
    // 箱の中を埋める
    ctx.fillRect(0, BOX_HEIGHT, BOX_WIDTH, (h / scale) - BOX_HEIGHT)
    // 箱の右端より右側も埋める
    const rightStart = BOX_WIDTH
    const rightWidth = (w - offsetX) / scale - rightStart
    if (rightWidth > 0) {
      ctx.fillRect(rightStart, BOX_HEIGHT, rightWidth, (h / scale) - BOX_HEIGHT)
    }
  }

// 箱の壁と床
ctx.lineWidth = 2

// 左壁・右壁
ctx.strokeStyle = '#e0e6ef'
ctx.beginPath()
ctx.moveTo(0, 0)
ctx.lineTo(0, BOX_HEIGHT)
ctx.moveTo(BOX_WIDTH, 0)
ctx.lineTo(BOX_WIDTH, BOX_HEIGHT)
ctx.stroke()

// 床
// 陸版は土と同じ茶色。海版は砂色の帯の下に茶色の線が残らないよう、
// 濃い砂色にする（2027-01-01 修正）。
ctx.strokeStyle = mode === 'sea' ? SEA_BACKGROUND.FLOOR_LINE_COLOR : '#4a2c17'
ctx.beginPath()
ctx.moveTo(0, BOX_HEIGHT)
ctx.lineTo(BOX_WIDTH, BOX_HEIGHT)
ctx.stroke()

  // 上限の線
  // 下から75%の位置 = 上から25%の位置
  const limitY = BOX_HEIGHT * (1 - LIMIT_LINE_FROM_BOTTOM_RATIO)
  // 点滅させるか（終了が近づいたら赤く点滅）
  if (isBlinking) {
    // 点滅：透明度を時間で変化させる（簡易的に0.5秒周期）
    const blinkPhase = (Date.now() % 1000) / 1000
    const alpha = 0.3 + 0.7 * Math.abs(Math.sin(blinkPhase * Math.PI * 2))
    ctx.strokeStyle = `rgba(255, 93, 93, ${alpha})`
  } else {
    ctx.strokeStyle = '#ff5d5d'
  }
  ctx.lineWidth = 1.5
  ctx.setLineDash([4, 3])
  ctx.beginPath()
  ctx.moveTo(0, limitY)
  ctx.lineTo(BOX_WIDTH, limitY)
  ctx.stroke()
  ctx.setLineDash([])

  // 食べようとしている獲物を引くための索引（Body → 表示情報）
  const indicatorByPrey = new Map<Matter.Body, EatingIndicator>()
  for (const ind of eatingIndicators) {
    indicatorByPrey.set(ind.prey.body, ind)
  }

  // 動物（絵または色付きの丸＋Zzz表示）
  for (const a of animals) {
    const { x, y } = a.body.position
    
    // 絵を取得（食べている最中かどうかを判定）
    const isEating = eatingIndicators.some(ind => ind.predator.body === a.body)
    // ハエの羽ばたき：個体ごとに位相をずらす（Body の id を使って安定した値にする）
    const flapOffset = a.name === 'ハエ' ? (a.body.id * 37) % FLY_FLAP_INTERVAL_MS : 0
    // 海版は口を開けた絵（-mouth）に切り替える。アオリイカ・オキアミは口を開けた絵が無いので
    // 食べる時も通常の絵のまま（getSeaAnimalImage 側で処理）。金色の時は金色の絵のまま。
    const { image: img, flapIndex } = isSeaSpecies(a.name)
      ? getSeaAnimalImage(a.name, a.state.isGolden, isEating)
      : getAnimalImage(a.name, a.state.isDigesting, isEating, elapsedMs, a.state.isGolden, flapOffset)
    // 海版は種類ごとの表示倍率を調整表から読む（横長の魚が多い）
    const artScale = isSeaSpecies(a.name) ? seaArtScale(a.name) : ART_DISPLAY_SCALE
    
    if (img) {
      // 絵を表示（物理判定の丸より ART_DISPLAY_SCALE 倍大きく表示、口の向きで回転）
      const size = a.radius * 2 * artScale
      const mouthAngle = a.state.mouthAngle
      const isLeftFacing = a.state.facing.isLeft
      
      // 表示回転角を計算（左向きは mouthAngle + π で口の向きを合わせる）
      const displayRotation = calculateDisplayRotation(mouthAngle, isLeftFacing)
      
      // ハエの羽ばたきの上下動：羽が上（flapIndex=0）なら体の上方向、羽が下（flapIndex=1）なら体の下方向へずらす
      // 体の上方向は displayRotation - π/2 の方向（回転に合わせて体の上方向を向く）
      const flapOffsetY = a.name === 'ハエ'
        ? (flapIndex === 0 ? -1 : 1) * size * FLY_FLAP_OFFSET_RATIO
        : 0
      // 回転角 displayRotation の方向へ flapOffsetY 分を移動（体の上方向・下方向）
      const flapDx = Math.cos(displayRotation - Math.PI / 2) * flapOffsetY
      const flapDy = Math.sin(displayRotation - Math.PI / 2) * flapOffsetY
      
      ctx.save()
      ctx.translate(x + flapDx, y + flapDy)
      ctx.rotate(displayRotation)
      // 左向きの動物は絵を左右反転して表示（2026-12-12 追加）
      if (isLeftFacing) {
        ctx.scale(-1, 1)
      }
      const halfSize = size / 2
      ctx.drawImage(img, -halfSize, -halfSize, size, size)
      // 金色の絵がまだ無い動物は、通常の絵に金色の色味を重ねる
      // （金の鷹は golden-hawk.png がそのまま金色なので重ねない）
      // 金色の絵（golden-{species}-1.png）がある動物は、絵だけを表示して色味を重ねない
      // 2026-12-12 修正：source-atop を使うと四角い範囲まで色が付いて見えるため、
      // 絵の形の部分だけに色味が付くように clip で絵の形に限定する
      // 2026-12-31: 海版の全種は金色の絵（-golden.png）を持つので、色味の重ね対象は陸版の
      // 絵が無い種だけ（海版は isSeaSpecies を除外して重ねない）
      if (a.state.isGolden && a.name !== '金の鷹' && !isSeaSpecies(a.name) && !hasImage(a.name, true)) {
        ctx.save()
        // 絵の形にクリップを設定（円形ではなく絵の形に合わせる）
        ctx.beginPath()
        ctx.arc(0, 0, halfSize, 0, Math.PI * 2)
        ctx.clip()
        ctx.globalCompositeOperation = 'source-atop'
        ctx.fillStyle = GOLDEN.COLOR
        ctx.globalAlpha = 0.55
        ctx.fillRect(-halfSize, -halfSize, size, size)
        ctx.globalAlpha = 1
        ctx.globalCompositeOperation = 'source-over'
        ctx.restore()
      }
      ctx.restore()
    } else {
      // 絵が読み込めていない場合は色付きの丸で代替表示
      // 金色の動物は金色の丸で表示（金色の絵の代替表示は getAnimalImage 側の
      // 「通常の絵＋金色の色味」で行う。ここは絵が一切読み込めていない場合）
      ctx.beginPath()
      ctx.arc(x, y, a.radius, 0, Math.PI * 2)
      ctx.fillStyle = a.state.isGolden ? GOLDEN.COLOR : a.color
      ctx.fill()
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'
      ctx.lineWidth = 0.8
      ctx.stroke()

      // 口（丸の右端の三角。口向き mouthAngle の方向を向く）
      const mouthAngle = a.state.mouthAngle
      const mx = x + Math.cos(mouthAngle) * a.radius
      const my = y + Math.sin(mouthAngle) * a.radius
      const mouthSize = Math.max(1.2, a.radius * 0.3)
      ctx.beginPath()
      ctx.moveTo(mx, my)
      ctx.lineTo(
        mx + Math.cos(mouthAngle + 2.4) * mouthSize,
        my + Math.sin(mouthAngle + 2.4) * mouthSize,
      )
      ctx.lineTo(
        mx + Math.cos(mouthAngle - 2.4) * mouthSize,
        my + Math.sin(mouthAngle - 2.4) * mouthSize,
      )
      ctx.closePath()
      ctx.fillStyle = '#1e2430'
      ctx.fill()

      // 名前ラベル（絵が無い場合のみ表示。金色の動物は名前の文字も出さない）
      if (!a.state.isGolden) {
        ctx.fillStyle = '#ffffff'
        ctx.font = `${Math.max(3, a.radius * 0.7)}px sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(a.name, x, y)
      }
    }

    // 消化中のZzz表示（寝ている絵の有無にかかわらず表示）
    if (a.state.isDigesting) {
      const zzzY = y - a.radius - 6
      ctx.fillStyle = '#ffffff'
      ctx.font = `${Math.max(2, a.radius * 0.6)}px sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('Zzz', x, zzzY)
    }

    // 食べようとしている獲物の表示（破線＋吹き出し）
    const ind = indicatorByPrey.get(a.body)
    if (ind) {
      drawEatingIndicator(ctx, ind)
    }
  }

  // 星エフェクト（巣立ち・食べられた表現）
  for (const fx of starEffects) {
    drawStarEffect(ctx, fx, now)
  }

  // 連鎖表示（2026-12-19 追加）：2連鎖以上で「○連鎖！」とボーナス点を大きく表示
  if (chainDisplay) {
    drawChainDisplay(ctx, chainDisplay, now)
  }

  // 落下位置のガイド線（控えめ：薄い色、細い線、広めの破線間隔）
  if (guideX !== null) {
    ctx.strokeStyle = 'rgba(120,140,160,0.35)'
    ctx.lineWidth = 0.5
    ctx.setLineDash([4, 6])
    ctx.beginPath()
    ctx.moveTo(guideX, 0)
    ctx.lineTo(guideX, BOX_HEIGHT)
    ctx.stroke()
    ctx.setLineDash([])

    // 落とす予定の動物の位置（上端に半透明で表示）
    // 2026-12-31: 海版は海版の絵（getSeaAnimalImage）を表示する
    const guideImg = isSeaSpecies(guideSpeciesName)
      ? getSeaAnimalImage(guideSpeciesName, false, false).image
      : getAnimalImage(guideSpeciesName, false, false, elapsedMs).image
    if (guideImg) {
      // 絵を表示（落とす前の向きも反映、2026-12-12 追加）
      // 盤面の動物と同じ表示倍率を適用（海版は seaArtScale）
      const artScale = isSeaSpecies(guideSpeciesName) ? seaArtScale(guideSpeciesName) : ART_DISPLAY_SCALE
      const size = guideRadius * 2 * artScale
      const halfSize = size / 2
      ctx.save()
      ctx.globalAlpha = 0.6
      // 左向きの動物は絵を左右反転して表示
      if (guideFacing.isLeft) {
        ctx.translate(guideX, guideRadius + 1)
        ctx.scale(-1, 1)
        ctx.drawImage(guideImg, -halfSize, -halfSize, size, size)
      } else {
        ctx.drawImage(guideImg, guideX - halfSize, 1, size, size)
      }
      ctx.restore()
    } else {
      // 絵が読み込めていない場合は色付きの丸で代替表示
      ctx.beginPath()
      ctx.arc(guideX, guideRadius + 1, guideRadius, 0, Math.PI * 2)
      ctx.fillStyle = guideColor
      ctx.globalAlpha = 0.6
      ctx.fill()
      ctx.globalAlpha = 1
    }
  }

  ctx.restore()
}

/**
 * 海版の海草を描く（2027-01-01 追加、背景の飾り）。
 *
 * 海底（砂地の帯の上端）から生える。位置・高さ・葉の数は SEA_BACKGROUND の定数で固定で、
 * 毎回同じ場所に生える（ランダムで毎フレーム変わらない）。左右の端と数か所に分けて生やし、
 * 盤面全体は埋めない。半透明の緑なので、生き物の絵より後ろに描けば絵が見にくくならない。
 *
 * 揺れ：泡と同じくらいの控えめな速度で、根を固定軸にゆっくり傾ける。
 *
 * @param ctx キャンバス（箱の中へ translate / scale 済み）
 * @param now 現在の時刻（ms、performance.now() ベース）
 */
function drawSeaWeed(ctx: CanvasRenderingContext2D, now: number) {
  const baseY = BOX_HEIGHT // 砂地の帯の上端（海底）
  const leaves = SEA_BACKGROUND.SEAWEED_LEAVES.length

  ctx.save()
  ctx.strokeStyle = SEA_BACKGROUND.SEAWEED_COLOR
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  for (let i = 0; i < leaves; i++) {
    const x = BOX_WIDTH * SEA_BACKGROUND.SEAWEED_X_RATIOS[i]
    const height = BOX_HEIGHT * SEA_BACKGROUND.SEAWEED_HEIGHT_RATIOS[i]
    const leafCount = SEA_BACKGROUND.SEAWEED_LEAVES[i]
    // 根の太さ：大きい海草ほど太い
    ctx.lineWidth = 0.9 + height * 0.02

    for (let j = 0; j < leafCount; j++) {
      // 葉ごとの固定のずれ（位置と高さは固定のまま、揺れの位相だけずらす）
      const phase = i * 1.7 + j * 0.9
      // 泡と同じくらいの控えめな揺れ（振幅は高さの約8%）
      const sway = Math.sin(now / 2200 + phase) * height * 0.08
      // 葉は根まわりから束になって広がる（左右にずらす）
      const spread = (j - (leafCount - 1) / 2) * (height * 0.12)
      const leafX = x + spread

      ctx.beginPath()
      ctx.moveTo(leafX, baseY)
      // 真ん中を通る制御点で、根から上へゆっくり湾曲させる
      ctx.quadraticCurveTo(
        leafX + spread * 0.6 + sway * 0.5,
        baseY - height * 0.55,
        leafX + spread + sway,
        baseY - height,
      )
      ctx.stroke()
    }
  }

  ctx.restore()
}

/**
 * 「今、この獲物を狙っている」ことを示す表示を描く。
 *
 * 形：食べる側から獲物へ向かう破線＋獲物の上に「ぱくっ…」の吹き出し。
 *
 * @param ctx キャンバス
 * @param ind 表示情報
 */
function drawEatingIndicator(ctx: CanvasRenderingContext2D, ind: EatingIndicator) {
  const { prey, predator } = ind
  const px = prey.body.position.x
  const py = prey.body.position.y

  // 食べる側から獲物へ向かう破線（誰が狙っているか示す）
  const qx = predator.body.position.x
  const qy = predator.body.position.y
  ctx.strokeStyle = 'rgba(255,209,102,0.75)'
  ctx.lineWidth = 0.8
  ctx.setLineDash([1.5, 1.5])
  ctx.beginPath()
  ctx.moveTo(qx, qy)
  ctx.lineTo(px, py)
  ctx.stroke()
  ctx.setLineDash([])

  // 吹き出し（獲物の上）
  const bubbleText = 'ぱくっ…'
  const fontSize = Math.max(3, prey.radius * 0.65)
  ctx.font = `${fontSize}px sans-serif`
  const textWidth = ctx.measureText(bubbleText).width
  const padX = 1.6
  const padY = 1.1
  const bw = textWidth + padX * 2
  const bh = fontSize + padY * 2
  const bx = px - bw / 2
  const by = py - prey.radius - 4 - bh

  // 吹き出しのふくら
  ctx.fillStyle = 'rgba(255,255,255,0.92)'
  ctx.beginPath()
  const r = 1.6
  ctx.moveTo(bx + r, by)
  ctx.lineTo(bx + bw - r, by)
  ctx.quadraticCurveTo(bx + bw, by, bx + bw, by + r)
  ctx.lineTo(bx + bw, by + bh - r)
  ctx.quadraticCurveTo(bx + bw, by + bh, bx + bw - r, by + bh)
  ctx.lineTo(bx + r, by + bh)
  ctx.quadraticCurveTo(bx, by + bh, bx, by + bh - r)
  ctx.lineTo(bx, by + r)
  ctx.quadraticCurveTo(bx, by, bx + r, by)
  ctx.closePath()
  ctx.fill()

  // しっぽ（獲物の方へ下がる三角）
  ctx.beginPath()
  ctx.moveTo(px - 1.2, by + bh)
  ctx.lineTo(px + 1.2, by + bh)
  ctx.lineTo(px, by + bh + 1.8)
  ctx.closePath()
  ctx.fill()

  // 文字
  ctx.fillStyle = '#3a3f4b'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(bubbleText, px, by + bh / 2)
}

/**
 * 星エフェクトを描く。
 *
 * 動き：開始位置からふらふら揺れながら上へ浮き上がる。
 * 進行度（0→1）に応じて透明度を下げ、最後は消える。
 * 点数ラベル（例：「+1600」）があれば、星の真上に小さく表示して
 * 一緒に浮き上がらせる。
 *
 * @param ctx キャンバス
 * @param fx 星エフェクトの状態
 * @param now 現在の時刻（ms、performance.now() ベース）
 */
function drawStarEffect(ctx: CanvasRenderingContext2D, fx: StarEffect, now: number) {
  const elapsed = now - fx.startTime
  const progress = Math.min(1, elapsed / fx.durationMs)

  // 位置：浮き上がり＋横に揺れる
  const rise = fx.riseSpeed * (elapsed / 1000)
  const sway = Math.sin(elapsed / 1000 * fx.swaySpeed + fx.phase) * 2.5
  const x = fx.x + sway
  const y = fx.y - rise

  // 透明度：後半でフェードアウト
  const alpha = progress < 0.6 ? 1 : 1 - (progress - 0.6) / 0.4

  ctx.save()
  ctx.globalAlpha = alpha

  // 星の形（5つの角）
  const outerR = fx.radius * 0.9
  const innerR = outerR * 0.45
  const spikes = 5
  ctx.beginPath()
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR
    const angle = (Math.PI / spikes) * i - Math.PI / 2
    const px = x + Math.cos(angle) * r
    const py = y + Math.sin(angle) * r
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.fillStyle = fx.color
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'
  ctx.lineWidth = 0.6
  ctx.stroke()

  // 点数ラベル（星の上に小さく表示）
  if (fx.scoreLabel) {
    ctx.fillStyle = '#ffd166'
    ctx.font = `${Math.max(3, fx.radius * 0.55)}px sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(fx.scoreLabel, x, y - outerR - 3)
  }

  ctx.restore()
}

/**
 * 連鎖表示の状態（2026-12-19 追加）。
 * 2連鎖以上で「○連鎖！」とボーナス点を大きく表示する。
 */
export interface ChainDisplay {
  /** 連鎖数（2以上） */
  chain: number
  /** ボーナス点（+100 などの表示に使う） */
  bonus: number
  /** 表示位置（ゲーム内単位） */
  x: number
  y: number
  /** 開始時刻（ms、performance.now() ベース） */
  startTime: number
}

/**
 * 連鎖表示を描く（2026-12-19 追加）。
 *
 * 2連鎖以上で「○連鎖！」とボーナス点を大きく表示する。
 * 表示は CHAIN.DISPLAY_DURATION_MS（0.8秒程度）で消える。
 * 盤面の外へはみ出さないよう、位置を調整する。
 *
 * @param ctx キャンバス
 * @param display 連鎖表示の状態
 * @param now 現在の時刻（ms、performance.now() ベース）
 */
function drawChainDisplay(ctx: CanvasRenderingContext2D, display: ChainDisplay, now: number) {
  const elapsed = now - display.startTime
  if (elapsed >= CHAIN.DISPLAY_DURATION_MS) return

  // 進行度（0→1）に応じて透明度を下げ、最後は消える
  const progress = Math.min(1, elapsed / CHAIN.DISPLAY_DURATION_MS)
  const alpha = progress < 0.7 ? 1 : 1 - (progress - 0.7) / 0.3

  // 位置：食べた場所の近く。盤面の外へはみ出さないようクランプ
  const fontSize = 8
  const text = `${display.chain}連鎖！`
  const bonusText = `+${display.bonus}`

  ctx.save()
  ctx.globalAlpha = alpha
  ctx.font = `bold ${fontSize}px sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  // メインテキスト（「○連鎖！」）
  const textWidth = ctx.measureText(text).width
  const x = Math.max(textWidth / 2 + 2, Math.min(display.x, BOX_WIDTH - textWidth / 2 - 2))
  const y = Math.max(fontSize / 2 + 2, Math.min(display.y - 10, BOX_HEIGHT - fontSize / 2 - 2))
  ctx.fillStyle = '#ffd166'
  ctx.strokeStyle = 'rgba(0,0,0,0.5)'
  ctx.lineWidth = 0.8
  ctx.strokeText(text, x, y)
  ctx.fillText(text, x, y)

  // ボーナス点（「+500」など）
  ctx.font = `bold ${fontSize * 0.7}px sans-serif`
  const bonusWidth = ctx.measureText(bonusText).width
  const bonusX = Math.max(bonusWidth / 2 + 2, Math.min(display.x, BOX_WIDTH - bonusWidth / 2 - 2))
  const bonusY = y + fontSize * 0.9
  ctx.strokeText(bonusText, bonusX, bonusY)
  ctx.fillText(bonusText, bonusX, bonusY)

  ctx.restore()
}