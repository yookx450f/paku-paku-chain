/**
 * T1 で使う数値をすべてここに集約する。
 * 単位は「箱の幅 = 100」を基準にしたゲーム内単位。
 *
 * 2026-12-31: 海版（シー）モード用の定数を追加した。
 * 陸版の値は一切変えていない。海版は SEA_SPECIES / SEA_SCORE / SEA_BACKGROUND を読む。
 */

/** 箱（ゲーム内単位） */
export const BOX_WIDTH = 100
export const BOX_HEIGHT = 160

/** 動物の種類（仕様書 1.1 の表どおり） */
export interface SpeciesDef {
  /** 段階（1〜5） */
  tier: number
  /** 名前 */
  name: string
  /** 半径（箱の幅=100） */
  radius: number
  /** 出現率（0〜1） */
  rate: number
  /** 色（T1 は色付きの丸で表示する） */
  color: string
}

export const SPECIES: SpeciesDef[] = [
  { tier: 1, name: 'ハエ', radius: 4.4, rate: 0.4, color: '#8d99ae' },
  { tier: 2, name: 'カマキリ', radius: 6.6, rate: 0.25, color: '#7cb518' },
  { tier: 3, name: 'トカゲ', radius: 8.5, rate: 0.2, color: '#3d9970' },
  { tier: 4, name: 'ヘビ', radius: 11, rate: 0.1, color: '#9b5de5' },
  { tier: 5, name: 'タカ', radius: 14.5, rate: 0.05, color: '#b5651d' },
]

/**
 * 海版（シー）のモード定義（2026-12-31 追加）。
 * 陸版の遊び・得点・連鎖・出現率・難易度・物理・終了判定・ランキング・バッジは一切変えない。
 * 海版はここから値を読む。遊んで調整できるように、出現率・大きさ・得点はすべて表で持つ。
 */

/** 海版の1種ごとの定義 */
export interface SeaSpeciesDef {
  /** 名前 */
  name: string
  /** 段階（1〜8。下のほど小さい） */
  tier: number
  /** 半径（箱の幅=100） */
  radius: number
  /** 出現率（%）。Lv1 の初期値。表から読めるように percent で持つ */
  ratePercent: number
  /** 絵の表示倍率（横長の魚など、種類ごとに調整する） */
  artScale: number
  /** 色（絵が読み込めない場合の代替表示用） */
  color: string
}

/**
 * 海版の食物連鎖（下のほど小さい）。
 * オキアミ → イワシ → アオリイカ → マアジ → スズキ → クロマグロ → ホホジロザメ → シャチ
 * 出現率の初期案（Lv1）：30 / 24 / 18 / 12 / 8 / 4 / 2.5 / 1.5（%）
 * 大きさの初期案（半径）：3.5 / 5 / 6.5 / 8 / 9.5 / 11 / 13 / 15
 */
export const SEA_SPECIES: SeaSpeciesDef[] = [
  { name: 'オキアミ', tier: 1, radius: 3.5, ratePercent: 30, artScale: 1.2, color: '#f4a6b0' },
  { name: 'イワシ', tier: 2, radius: 5, ratePercent: 24, artScale: 1.0, color: '#9fb8c8' },
  { name: 'アオリイカ', tier: 3, radius: 6.5, ratePercent: 18, artScale: 0.9, color: '#d8c7e8' },
  { name: 'マアジ', tier: 4, radius: 8, ratePercent: 12, artScale: 0.95, color: '#7f9fb5' },
  { name: 'スズキ', tier: 5, radius: 9.5, ratePercent: 8, artScale: 0.9, color: '#8a9a7b' },
  { name: 'クロマグロ', tier: 6, radius: 11, ratePercent: 4, artScale: 0.9, color: '#3d5a80' },
  { name: 'ホホジロザメ', tier: 7, radius: 13, ratePercent: 2.5, artScale: 0.85, color: '#6c7a89' },
  { name: 'シャチ', tier: 8, radius: 15, ratePercent: 1.5, artScale: 0.9, color: '#2b2d33' },
]

/**
 * 海版の点数（2026-12-31 追加）。
 * 獲物の基本点：オキアミ10 / イワシ20 / アオリイカ35 / マアジ55 / スズキ80 / クロマグロ120 / ホホジロザメ170
 * （育ち段階を掛ける。シャチは食べられる側がいないので基本点なし）
 * 育つボーナス：イワシ100 / アオリイカ150 / マアジ220 / スズキ320 / クロマグロ450 / ホホジロザメ650 / シャチ900
 * 金色は2倍（陸版と同じ仕組み）。連鎖ボーナスは陸版と同じ（CHAIN.BONUS_SCORE）。
 */
export const SEA_SCORE = {
  /** 獲物の基本点（段階1〜7の順。インデックス0がオキアミ） */
  EAT_SCORE: [10, 20, 35, 55, 80, 120, 170],
  /** 育つボーナス（食べる側。オキアミは食べる側にならないので0） */
  GROW_BONUS: [0, 100, 150, 220, 320, 450, 650, 900],
} as const

/**
 * 海版の背景（水色から深い青へのグラデーション＋泡）。
 * 陸版の背景（BACKGROUND）は変えない。
 */
export const SEA_BACKGROUND = {
  /** 海面（上） */
  WATER_TOP: '#bde9f5',
  /** 水色から中間 */
  WATER_MID: '#4aa8c9',
  /** 深い青（下） */
  WATER_BOTTOM: '#0b3a5e',
  /** 泡の色 */
  BUBBLE_COLOR: 'rgba(255,255,255,0.35)',
  /** 泡の数 */
  BUBBLE_COUNT: 18,
  /** 海底の砂地（地面の帯）の色。陸版の土（BACKGROUND.SOIL_COLOR）は変えない。 */
  SAND_COLOR: '#d9c49a',
  /**
   * 海版の箱の床の線（地面の境目）の色（2027-01-01 追加）。
   * 陸版の床の線（render.ts の '#4a2c17'、土と同じ茶色）を海版で流用すると、
   * 砂色の帯の下に茶色い細い帯が残って見えるため、砂色より少し濃い砂色にする。
   */
  FLOOR_LINE_COLOR: '#a8905f',
  /** 海底の砂地（地面の帯）の高さの割合（陸版の土の帯と同じ比率） */
  SAND_HEIGHT_RATIO: 0.05,
  /**
   * 海草の絵の配置（2027-01-01 変更）。
   * コードで描く海草は廃止し、画伯の絵（わかめ・こんぶ・ひじき、public/animals-sea/）を配置する。
   * 本数は 7〜9 本、高さは箱の高さの 15〜35%、左右反転を混ぜる。
   * 配置はゲーム開始時（リスタート・モード切替時）にランダムで決め、プレイ中は動かない。
   */
  SEAWEED_COUNT: { min: 7, max: 9 },
  /** 海草の高さの範囲（箱の高さ=160 に対する割合） */
  SEAWEED_HEIGHT_RATIO: { min: 0.15, max: 0.35 },
  /** 海草絵の透明度（生き物の絵が見にくくならないよう少し透かす） */
  SEAWEED_ALPHA: 0.8,
} as const

/** 海版で使う難易度の経過時間（秒）。海版の出現率は sea の Lv1 固定。 */
export const SEA_DIFFICULTY_TIMESTAMPS = {
  /** Lv2 の開始時間（秒） */
  LEVEL_2_START: 120,
  /** Lv3 の開始時間（秒） */
  LEVEL_3_START: 300,
  /** Lv4 の開始時間（秒） */
  LEVEL_4_START: 480,
} as const

/** 落とした直後の待ち時間（秒） */
export const DROP_COOLDOWN_SEC = 0.5

/** 落とした直後、食べられない猶予時間（秒） */
export const EAT_GRACE_SEC = 0.5

/** T2 で使う数値（食べる・育つ・巣立ち） */
export const ECOSYSTEM = {
  /** 育つ倍率（半径） */
  GROWTH_MULTIPLIER: 1.18,
  /** 最大育ち段階 */
  MAX_GROWTH_STAGE: 3,
  /** 消化時間（秒）：育ち段階ごとの配列（1段階目〜3段階目） */
  DIGESTION_TIME_SEC: [1.2, 1.8, 2.4],
  /** 衝突判定の余裕（ゲーム内単位）。この値だけ中心間距離を減らして判定する */
  COLLISION_TOLERANCE: 0.5,
} as const

/**
 * 食べる判定：口の向き。
 * 正面は向かって右（0 ラジアン）。口が相手の方向を向いたら食べる。
 */
export const EAT_FACING = {
  /** 正面の向き（ラジアン）。向かって右 = 0 */
  FRONT_ANGLE: 0,
  /** 回る速さ（ラジアン/秒）。300度/秒 */
  TURN_SPEED: (300 * Math.PI) / 180,
  /** 向き合ったと判定する角度の差（ラジアン）。15度以内 */
  FACE_TOLERANCE: (15 * Math.PI) / 180,
} as const

/**
 * 落とす動物の向き（2026-12-12 追加）。
 * 右向きと左向きをランダムに決める。左向きは絵を左右反転して表示する。
 */
export const ANIMAL_FACING = {
  /** 左向きの確率（0〜1）。0.5 なら半々 */
  LEFT_FACING_PROBABILITY: 0.5,
} as const

/** 上限の線：箱の高さに対する割合。下から測る（0.75 = 下から75%、上から25%）。 */
export const LIMIT_LINE_FROM_BOTTOM_RATIO = 0.75

/** 背景（空と土） */
export const BACKGROUND = {
  /** 空のグラデーション：上（白）→ 下（青空）。下から高さの70%までは青空、そこから上へ向けて白に近づく */
  SKY_TOP: '#ffffff',
  SKY_MID: '#87ceeb',
  SKY_BOTTOM: '#87ceeb',
  /** 青空を維持する高さの割合（下から測る。0.7 = 下から70%） */
  SKY_BLUE_RATIO: 0.7,
  /** 土の帯：箱の高さに対する割合（0.05 = 高さの5%） */
  SOIL_HEIGHT_RATIO: 0.05,
  /** 土の帯の色 */
  SOIL_COLOR: '#8b6f47',
  /** 地面より下のグラデーション：濃い茶色から黒に近い茶色へ */
  GROUND_GRADIENT_TOP: '#4a2c17',
  GROUND_GRADIENT_BOTTOM: '#24150d',
} as const

/** 金色の動物で使う数値 */
export const GOLDEN = {
  /** 金色になったときのボーナス点（巣立ちボーナスと同じ） */
  BONUS_SCORE: 1600,
  /** 金色の動物の色 */
  COLOR: '#ffd700',
  /** 金色の動物の半径倍率（最大段階より一段大きい） */
  RADIUS_MULTIPLIER: 1.18,
  /** 金色の動物が食われたときの点数倍率（通常より高くする） */
  EATEN_SCORE_MULTIPLIER: 2,
} as const

/** T3 で使う数値（出現・救済・ストック・点数・コンボ） */
export const T3 = {
  /** 救済ルール：この匹数以上の種類が盤面にいたら救済の対象 */
  RESCUE_THRESHOLD: 6,
  /** 食べた点数：獲物の種類ごとの基本点（ハエ／カマキリ／トカゲ／ヘビ） */
  EAT_SCORE: [10, 30, 60, 100],
  /** 育ったときのボーナス：食べる側の種類ごとの点数（ハエ〜タカ） */
  GROW_BONUS: [50, 100, 200, 400, 800],
  /** コンボ：前回食べてからこの秒数以内に次を食べるとコンボ数が増える */
  COMBO_WINDOW_SEC: 3,
  /** コンボ倍率の上限（2コンボで2倍、それ以上は2倍で頭打ち） */
  COMBO_MAX_MULTIPLIER: 2,
} as const

/** 終了判定（2026-12-26 追加）：危険時間ベースの判定 */
export const GAME_OVER = {
  /** ゲームオーバーになる危険時間（秒） */
  DANGER_TIME_SEC: 2,
  /** 落とした動物自身を判定しない時間（秒） */
  DROP_GRACE_SEC: 0.5,
  /** 線の下へ戻ったときの回復速度（倍率） */
  RECOVERY_SPEED_MULTIPLIER: 2,
  /** 1回の更新で扱う最大の時間差（秒） */
  MAX_DELTA_TIME_SEC: 0.1,
} as const

/**
 * 連鎖（2026-12-19 追加、2026-12-19 に条件緩和）。
 * 自然な連鎖（前の食べた動物そのものが、次に1つ上の動物に食べられること）だけを数える。
 * 連鎖候補は複数持てる。候補は8秒で期限切れ。関係のない食べることでは候補を消さない。
 */
export const CHAIN = {
  /** 連鎖の受付時間（秒）。前の食べることからこの秒数以内に食べないと連鎖にならない */
  WINDOW_SEC: 8,
  /** 連鎖ボーナス：連鎖数ごとのボーナス点（2連鎖:500, 3連鎖:1500, 4連鎖:3000） */
  BONUS_SCORE: [0, 0, 500, 1500, 3000],
  /** 連鎖表示の存活時間（ms）。0.8秒程度で消える */
  DISPLAY_DURATION_MS: 800,
  /** 連鎖音の音量（0.0〜1.0）。食べる音より小さめ */
  SOUND_VOLUME: 0.08,
  /** 連鎖音の長さ（秒）。短い音 */
  SOUND_DURATION_SEC: 0.15,
  /** 連鎖音の基本周波数（Hz）。連鎖数が増えるほど少し高くなる */
  SOUND_BASE_HZ: 600,
  /** 連鎖ごとの周波数上昇（Hz）。連鎖数 n の音は BASE_HZ + (n-2) * STEP_HZ */
  SOUND_STEP_HZ: 80,
} as const

/** 物理パラメータ（Matter.js） */
export const PHYSICS = {
  /** 重力 y（Matter.js の scale 付き。1 が標準）。2026-12-15: 1.2 → 1.38（動物らしくずっしりした手触りにするため） */
  gravityY: 1.38,
  /** 摩擦（動・静）。高めにして滑って暴れるのを防ぐ */
  friction: 0.6,
  frictionStatic: 0.8,
  /** 反発（跳ね返り）。低めて吹き飛びを防ぐ。2026-12-15: 0.05 → 0.025（動物らしくずっしりした手触りにするため） */
  restitution: 0.025,
  /** 空気の抵抗。速度を穏やかにする */
  frictionAir: 0.02,
  /** 密度。大きいほど重く、積み上がりが安定する */
  density: 0.002,
  /** 速度の上限（ゲーム内単位/秒）。これを超えないよう毎フレームクランプする */
  maxSpeed: 22,
  /** 角速度の上限（ラジアン/秒） */
  maxAngularSpeed: 0.35,
  /** 壁・床の厚さ（箱の外側に置く） */
  wallThickness: 20,
  /** 物理ステップの時間（ミリ秒）。固定して安定させる */
  timeStepMs: 1000 / 60,
} as const

/** 動物の絵の表示倍率（物理判定の丸より大きく表示する） */
export const ART_DISPLAY_SCALE = 1.05

/** タカの物理判定半径の倍率（2026-12-17 追加）。縦に並んだタカ同士の隙間を減らすため。2026-12-17: 0.9 → 0.85（90%でも縦の隙間が少し気になったため） */
export const HAWK_PHYSICS_RADIUS_RATIO = 0.85

/** ハエの羽ばたき切り替え間隔（ミリ秒）。2026-12-15 追加、2026-12-16 に 200→300、300→500、500→300 へ変更 */
export const FLY_FLAP_INTERVAL_MS = 300

/** ハエの羽ばたきの上下動の割合（絵の表示サイズに対する割合）。2026-12-15 追加。2026-12-16: 0.025 → 0.05（スマートフォンで動きが見えにくかったため） */
export const FLY_FLAP_OFFSET_RATIO = 0.05

/** タカの鳴き声（2026-12-19 追加）。落としたときに「ピーー」と鳴らす */
export const HAWK_CRY = {
  /** 鳴き始めの音程（Hz）。高い音から少し下がる */
  START_HZ: 1200,
  /** 鳴き終わりの音程（Hz） */
  END_HZ: 800,
  /** 音量（0.0〜1.0）。食べる音より小さめ */
  VOLUME: 0.1,
  /** 長さ（秒）。0.4〜0.6秒程度 */
  DURATION_SEC: 0.5,
  /** 揺れの速さ（Hz）。鳥らしく短く揺らす */
  WOBBLE_RATE_HZ: 22,
  /** 揺れの幅（Hz） */
  WOBBLE_HZ: 40,
  /** 同じ音が短時間に重ならない間隔（ms） */
  MIN_INTERVAL_MS: 600,
} as const

/** ヘビの「シャー」（2026-12-19 追加）。トカゲへ口を向け始めたとき、落とした瞬間に鳴らす */
export const SNAKE_HISS = {
  /** 中心の音程（Hz）。高い音域のノイズ */
  FREQUENCY_HZ: 4200,
  /** 音量（0.0〜1.0）。小さめ */
  VOLUME: 0.07,
  /** 長さ（秒）。0.25〜0.4秒程度 */
  DURATION_SEC: 0.3,
  /** 同じヘビではこの間隔（ms）以上空ける */
  MIN_INTERVAL_MS: 2000,
  /** 落としたときの音量倍率（通常より少し小さく） */
  DROP_VOLUME_SCALE: 0.7,
} as const

/** トカゲの「カサカサ」（2026-12-19 追加）。落とした瞬間と、床や他の動物に当たって着地したときに鳴らす */
export const LIZARD_RUSTLE = {
  /** 中心の音程（Hz）。かさかさした雑音 */
  FREQUENCY_HZ: 2600,
  /** 音量（0.0〜1.0）。小さめ */
  VOLUME: 0.06,
  /** 全体の長さ（秒）。0.25秒程度 */
  DURATION_SEC: 0.25,
  /** 短いノイズを鳴らす回数（2〜3回） */
  BURST_COUNT: 3,
  /** 1回のノイズの長さ（秒） */
  BURST_SEC: 0.05,
  /** 積み上がったトカゲが触れ続けるだけで鳴らない間隔（ms） */
  MIN_INTERVAL_MS: 1500,
  /** 落としたときの音量倍率（通常より少し小さく） */
  DROP_VOLUME_SCALE: 0.7,
} as const

/** カマキリの羽の音（2026-12-19 追加）。落とした瞬間と、ハエを食べたときに「バサッ」と鳴らす */
export const MANTIS_FLAP = {
  /** 中心の音程（Hz）。羽ばたきの雑音 */
  FREQUENCY_HZ: 1800,
  /** 音量（0.0〜1.0）。食べる音と重ならないよう小さめ */
  VOLUME: 0.07,
  /** 長さ（秒）。0.25〜0.4秒程度 */
  DURATION_SEC: 0.3,
  /** 音量の揺れの速さ（Hz）。羽ばたきらしく細かく揺らす */
  WOBBLE_RATE_HZ: 28,
  /** 音量の揺れ幅（0.0〜1.0） */
  VOLUME_WOBBLE: 0.03,
  /** 同じ音が短時間に重ならない間隔（ms） */
  MIN_INTERVAL_MS: 400,
  /** 落としたときの音量倍率（通常より少し小さく） */
  DROP_VOLUME_SCALE: 0.7,
} as const

/** ハエの羽音（2026-12-16 追加）。落とした動物がハエのあいだだけ鳴らす */
export const FLY_BUZZ = {
  /** 音程（Hz）。低めの「ブーン」 */
  FREQUENCY_HZ: 110,
  /** 音量（0.0〜1.0）。食べる音や落下音より小さめ */
  VOLUME: 0.12,
  /** 最長鳴動時間（ミリ秒）。止まる条件を取りこぼしても自動的に止める */
  MAX_MS: 1200,
  /** 止まるときのフェードアウト時間（ミリ秒） */
  FADE_OUT_MS: 100,
  /** 音程の揺れ（Hz）。機械的な一音にしないための揺らぎ幅 */
  FREQUENCY_WOBBLE_HZ: 6,
  /** 音量の揺れ（0.0〜1.0）。揺らぎ幅 */
  VOLUME_WOBBLE: 0.03,
  /** 揺れの速さ（Hz）。1秒あたりの揺れ回数 */
  WOBBLE_RATE_HZ: 7,
} as const

/**
 * 節目表示（2026-12-24 追加、2026-12-24 に派手に調整）。
 * 10,000点ごとの節目を初めて超えた瞬間に、盤面上部中央寄りに目立つ表示を出す。
 * 遊びを止めず、盤面中央を長く覆わない。
 */
export const MILESTONE = {
  /** 節目の間隔（点） */
  STEP: 10000,
  /** 表示時間（ms）。約2.0秒表示し、最後の約0.45秒で薄くなって消える */
  DISPLAY_DURATION_MS: 2000,
  /** フェードアウト時間（ms）。最後の約0.45秒で薄くなる */
  FADE_OUT_MS: 450,
  /** 出入りのアニメーション時間（ms）。0.18秒で通常の大きさへ戻る */
  ANIMATION_MS: 180,
  /** 音の音量（0.0〜1.0）。既存の音と重なってうるさくならない小さな音 */
  SOUND_VOLUME: 0.08,
  /** 音の長さ（秒）。短い音 */
  SOUND_DURATION_SEC: 0.15,
  /** 音の周波数（Hz）。既存の音と重ならない少し高い音 */
  SOUND_HZ: 1046,
} as const