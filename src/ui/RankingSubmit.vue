<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { submitScore } from '../api/ranking'
import { MAX_NAME_LENGTH, type RankingMode } from '../logic/ranking'

const props = defineProps<{
  score: number
  goldenCount: number
  level: number
  /** 登録するモード（land / sea）。指定なしは陸版（2026-12-31 追加） */
  mode?: RankingMode
}>()

const emit = defineEmits<{
  close: []
  submitted: []
  'not-updated': [personalBest: number | undefined]
  failed: []
}>()

const name = ref('')
const submitting = ref(false)
const message = ref<string | null>(null)

// 端末に名前を保存
const STORAGE_KEY = 'paku-paku-ranking-name'

onMounted(() => {
  const savedName = localStorage.getItem(STORAGE_KEY)
  if (savedName !== null) {
    name.value = savedName
  }
})

async function handleSubmit() {
  submitting.value = true
  message.value = null

  const result = await submitScore({
    name: name.value,
    score: props.score,
    goldenCount: props.goldenCount,
    level: props.level,
    // 登録先は遊んでいるモードのランキング（2026-12-31 追加）
    mode: props.mode ?? 'land',
  })

  submitting.value = false

  if (result.success) {
    // 名前を端末に保存
    localStorage.setItem(STORAGE_KEY, name.value)
    
    if (result.updated) {
      // 自己ベストを更新した場合
      emit('submitted')
    } else {
      // 自己ベストを更新できなかった場合
      emit('not-updated', result.personalBest)
    }
    emit('close')
  } else {
    message.value = result.message || '登録に失敗しました'
    emit('failed')
  }
}
</script>

<template>
  <div class="ranking-submit">
    <div class="submit-header">
      <h3>ランキングに登録</h3>
      <button class="close-btn" type="button" @click="$emit('close')">×</button>
    </div>

    <div class="submit-form">
      <div class="form-group">
        <label for="name">名前（ニックネーム）</label>
        <input
          id="name"
          v-model="name"
          type="text"
          :maxlength="MAX_NAME_LENGTH"
          placeholder="なまえなし"
          :disabled="submitting"
        />
      </div>

      <div class="score-info">
        <div>得点: {{ score }}</div>
        <div>金色: {{ goldenCount }}匹</div>
        <div>到達レベル: {{ level }}</div>
      </div>

      <button
        class="submit-btn"
        type="button"
        :disabled="submitting"
        @click="handleSubmit"
      >
        {{ submitting ? '登録中...' : '登録する' }}
      </button>

      <div v-if="message" class="message" :class="{ error: message.includes('失敗') }">
        {{ message }}
      </div>
    </div>
  </div>
</template>

<style scoped>
.ranking-submit {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 10;
  background: rgba(30, 36, 48, 0.98);
  padding: 24px;
  border-radius: 12px;
  color: #e0e6ef;
  width: min(400px, 92vw);
}

.submit-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.submit-header h3 {
  margin: 0;
  font-size: 18px;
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

.submit-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.form-group label {
  font-size: 14px;
  color: #8d99ae;
}

.form-group input {
  background: #1e2430;
  color: #e0e6ef;
  border: 1px solid #3d4a63;
  border-radius: 8px;
  padding: 10px;
  font-size: 16px;
}

.form-group input:disabled {
  opacity: 0.5;
}

.score-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 14px;
  color: #8d99ae;
}

.submit-btn {
  background: #3d4a63;
  color: #e0e6ef;
  border: none;
  border-radius: 8px;
  padding: 14px 24px;
  font-size: 16px;
  cursor: pointer;
}

.submit-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.message {
  text-align: center;
  font-size: 14px;
  color: #7cb518;
}

.message.error {
  color: #ff6b6b;
}

/* スマートフォン縦画面での押しやすさ */
@media (max-width: 768px) {
  .ranking-submit {
    padding: 20px;
    width: 92vw;
  }

  .submit-header h3 {
    font-size: 16px;
  }

  .form-group input {
    font-size: 16px;
  }

  .submit-btn {
    padding: 14px 24px;
    font-size: 16px;
  }
}
</style>