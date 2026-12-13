<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { fetchRankingList } from '../api/ranking'
import type { RankingEntry } from '../logic/ranking'

const entries = ref<RankingEntry[]>([])
const loading = ref(true)
const error = ref<string | null>(null)

onMounted(async () => {
  try {
    const response = await fetchRankingList()
    entries.value = response.entries
  } catch (err) {
    error.value = 'ランキングの取得に失敗しました'
    console.error(err)
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="ranking">
    <div class="ranking-header">
      <h2>ランキング</h2>
      <button class="close-btn" type="button" @click="$emit('close')">×</button>
    </div>

    <div v-if="loading" class="loading">読み込み中...</div>
    <div v-else-if="error" class="error">{{ error }}</div>
    <div v-else-if="entries.length === 0" class="empty">まだ記録がありません</div>
    <table v-else class="ranking-table">
      <thead>
        <tr>
          <th>順位</th>
          <th>名前</th>
          <th>得点</th>
          <th>金色</th>
          <th>Lv</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(entry, index) in entries" :key="index">
          <td>{{ index + 1 }}</td>
          <td>{{ entry.name }}</td>
          <td>{{ entry.score }}</td>
          <td>{{ entry.goldenCount }}匹</td>
          <td>{{ entry.level }}</td>
        </tr>
      </tbody>
    </table>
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
  max-width: 90vw;
  max-height: 80vh;
  overflow-y: auto;
}

.ranking-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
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

.ranking-table {
  width: 100%;
  border-collapse: collapse;
}

.ranking-table th,
.ranking-table td {
  padding: 8px;
  text-align: left;
  border-bottom: 1px solid #3d4a63;
}

.ranking-table th {
  font-weight: bold;
  color: #8d99ae;
}

.ranking-table tbody tr:hover {
  background: rgba(61, 74, 99, 0.3);
}
</style>