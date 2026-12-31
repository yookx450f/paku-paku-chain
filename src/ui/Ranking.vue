<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { fetchRankingList } from '../api/ranking'
import type { RankingEntry, RankingMode } from '../logic/ranking'

const props = defineProps<{
  /** 表示するモード（land / sea）。指定なしは陸版（2026-12-31 追加） */
  mode?: RankingMode
}>()

const entries = ref<RankingEntry[]>([])
const loading = ref(true)
const error = ref<string | null>(null)

/** 現在のモードの表示名（2026-12-31 追加） */
const currentMode = ref<RankingMode>(props.mode ?? 'land')
const title = computed(() => (currentMode.value === 'sea' ? 'ランキング（シー）' : 'ランキング'))

async function load() {
  loading.value = true
  error.value = null
  try {
    const response = await fetchRankingList(currentMode.value)
    entries.value = response.entries
  } catch (err) {
    error.value = 'ランキングの取得に失敗しました'
    console.error(err)
  } finally {
    loading.value = false
  }
}

onMounted(load)

// モードを切り替えたら、そのモードのランキングを読み直す（2026-12-31 追加）
watch(
  () => props.mode,
  (mode) => {
    currentMode.value = mode ?? 'land'
    load()
  },
)
</script>

<template>
  <div class="ranking">
    <div class="ranking-header">
      <h2>{{ title }}</h2>
      <button class="close-btn" type="button" @click="$emit('close')">×</button>
    </div>

    <div v-if="loading" class="loading">読み込み中...</div>
    <div v-else-if="error" class="error">{{ error }}</div>
    <div v-else-if="entries.length === 0" class="empty">まだ記録がありません</div>
    <div v-else class="table-wrap">
      <table class="ranking-table">
        <thead>
          <tr>
            <th class="col-rank">順位</th>
            <th class="col-name">名前</th>
            <th class="col-score">得点</th>
            <th class="col-golden">金色</th>
            <th class="col-level">Lv</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(entry, index) in entries" :key="index">
            <td class="col-rank">{{ index + 1 }}</td>
            <td class="col-name">{{ entry.name }}</td>
            <td class="col-score">{{ entry.score }}</td>
            <td class="col-golden">{{ entry.goldenCount }}匹</td>
            <td class="col-level">{{ entry.level }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.ranking {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 10;
  background: rgba(30, 36, 48, 0.98);
  padding: 24px;
  border-radius: 12px;
  color: #e0e6ef;
  width: min(560px, 94vw);
  max-height: 85vh;
  display: flex;
  flex-direction: column;
}

.ranking-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  flex-shrink: 0;
}

.ranking-header h2 {
  margin: 0;
  font-size: 20px;
}

.close-btn {
  background: #3d4a63;
  color: #e0e6ef;
  border: none;
  border-radius: 8px;
  padding: 8px 12px;
  font-size: 18px;
  cursor: pointer;
}

.loading,
.error,
.empty {
  text-align: center;
  padding: 20px;
}

.error {
  color: #ff6b6b;
}

/* 名前が長くても表全体が崩れないよう、横スクロールは許さず折り返しで収める */
.table-wrap {
  overflow-y: auto;
  min-height: 0;
}

.ranking-table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}

.ranking-table th,
.ranking-table td {
  padding: 8px 6px;
  text-align: left;
  border-bottom: 1px solid #3d4a63;
  /* 1文字ずつ縦に並ぶのを防ぐ */
  word-break: break-word;
  overflow-wrap: anywhere;
}

/* 列の幅を適切に配分する（順位・得点・金色・Lvは狭く、名前に余白を回す） */
.col-rank {
  width: 14%;
}

.col-name {
  width: 38%;
}

.col-score {
  width: 22%;
}

.col-golden {
  width: 16%;
}

.col-level {
  width: 10%;
}

.ranking-table th {
  font-weight: bold;
  color: #8d99ae;
  white-space: nowrap;
}

.ranking-table tbody tr:hover {
  background: rgba(61, 74, 99, 0.3);
}

/* スマートフォン縦画面での読みやすさ */
@media (max-width: 768px) {
  .ranking {
    padding: 16px;
    width: 94vw;
  }

  .ranking-header h2 {
    font-size: 18px;
  }

  .ranking-table th,
  .ranking-table td {
    padding: 8px 4px;
    font-size: 14px;
  }
}
</style>