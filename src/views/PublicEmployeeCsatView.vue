<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { backendLogoUrl } from '../services/api'
import {
  getPublicEmployeeCsat,
  publicEmployeeCsatPhotoUrl,
  submitPublicEmployeeCsat,
} from '../services/csatService'

const route = useRoute()
const token = computed(() => String(route.params.token || '').trim())

const loading = ref(true)
const loadError = ref('')
const profile = ref(null)
const photoBroken = ref(false)

const csatScore = ref(0)
const npsScore = ref(null)
const selectedIndicators = ref([])
const comment = ref('')
const customerName = ref('')
const customerPhone = ref('')

const submitting = ref(false)
const submitted = ref(false)
const submitError = ref('')
const openedAt = ref(Date.now())

const csatLabels = {
  1: 'Sangat Kurang',
  2: 'Kurang Puas',
  3: 'Cukup',
  4: 'Puas',
  5: 'Sangat Puas!',
}

const employee = computed(() => profile.value?.employee || null)
const indicators = computed(() => profile.value?.indicators || [])

const employeePhotoSrc = computed(() => {
  if (!employee.value?.has_photo || photoBroken.value) return ''
  return publicEmployeeCsatPhotoUrl(token.value)
})

const employeeInitials = computed(() => {
  const name = String(employee.value?.nama_lengkap || '').trim()
  if (!name) return 'HP'
  const parts = name.split(/\s+/).filter(Boolean)
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('')
})

function getOrCreateDeviceToken() {
  if (typeof window === 'undefined') return ''
  try {
    const key = 'hris_csat_device_id'
    let existing = window.localStorage.getItem(key)
    if (!existing) {
      existing =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
      window.localStorage.setItem(key, existing)
    }
    return existing
  } catch {
    return ''
  }
}

function hasActiveHrisSession() {
  if (typeof window === 'undefined') return false
  try {
    return Boolean(window.localStorage.getItem('hris_token'))
  } catch {
    return false
  }
}

function toggleIndicator(code) {
  const idx = selectedIndicators.value.indexOf(code)
  if (idx >= 0) {
    selectedIndicators.value.splice(idx, 1)
  } else if (selectedIndicators.value.length < 6) {
    selectedIndicators.value.push(code)
  }
}

function npsButtonTone(n) {
  if (npsScore.value !== n) return 'nps-btn'
  if (n >= 9) return 'nps-btn active-promoter'
  if (n >= 7) return 'nps-btn active-passive'
  return 'nps-btn active-detractor'
}

async function loadProfile() {
  loading.value = true
  loadError.value = ''
  photoBroken.value = false
  openedAt.value = Date.now()

  try {
    const { data } = await getPublicEmployeeCsat(token.value)
    profile.value = data?.data || null
  } catch (err) {
    loadError.value =
      err?.response?.data?.message ||
      'Link penilaian karyawan tidak ditemukan atau sudah dinonaktifkan.'
  } finally {
    loading.value = false
  }
}

async function handleSubmit() {
  if (submitting.value || !profile.value) return

  if (!csatScore.value) {
    submitError.value = 'Mohon pilih bintang kepuasan (1–5) terlebih dahulu.'
    return
  }

  if (npsScore.value === null) {
    submitError.value = 'Mohon pilih skor rekomendasi (0–10) terlebih dahulu.'
    return
  }

  submitting.value = true
  submitError.value = ''

  try {
    await submitPublicEmployeeCsat(token.value, {
      csat_score: csatScore.value,
      nps_score: npsScore.value,
      indicator_codes: selectedIndicators.value,
      comment: comment.value.trim() || null,
      customer_name: customerName.value.trim() || null,
      customer_phone: customerPhone.value.trim() || null,
      device_token: getOrCreateDeviceToken() || null,
      submit_duration_ms: Math.max(0, Date.now() - openedAt.value),
      has_hris_session: hasActiveHrisSession(),
    })
    submitted.value = true
  } catch (err) {
    const status = err?.response?.status
    submitError.value =
      status === 429
        ? 'Terlalu banyak percobaan dalam waktu singkat. Mohon tunggu sebentar lalu coba lagi.'
        : err?.response?.data?.message || 'Gagal mengirim penilaian. Silakan coba lagi.'
  } finally {
    submitting.value = false
  }
}

onMounted(loadProfile)
</script>

<template>
  <main class="csat-pub-page">
    <div class="csat-shell">
      <header class="csat-head">
        <img :src="backendLogoUrl" alt="HomPim Play" class="csat-logo" />
        <span class="csat-pill">PENILAIAN PELAYANAN</span>
      </header>

      <section v-if="loading" class="csat-card text-center">
        <div class="mx-auto h-16 w-16 animate-pulse rounded-full bg-slate-200"></div>
        <p class="mt-3 text-sm text-slate-500">Memuat profil staf...</p>
      </section>

      <section v-else-if="loadError" class="csat-card text-center">
        <div class="text-4xl">😕</div>
        <h2 class="mt-2 text-lg font-bold text-slate-900">Halaman Tidak Tersedia</h2>
        <p class="mt-1 text-sm text-slate-600">{{ loadError }}</p>
      </section>

      <section v-else-if="submitted" class="csat-card csat-thanks">
        <div class="thanks-emoji">🎉</div>
        <h2>Terima Kasih Atas Penilaian Anda!</h2>
        <p>
          Masukan Anda untuk <strong>{{ employee?.nama_lengkap }}</strong> telah kami terima dan
          sangat berarti untuk menjaga kualitas pelayanan terbaik di HomPim Play.
        </p>
        <div class="thanks-summary">
          <span>CSAT: <strong>{{ csatScore }} / 5 ★</strong></span>
          <span>·</span>
          <span>NPS: <strong>{{ npsScore }} / 10</strong></span>
        </div>
      </section>

      <section v-else-if="employee" class="csat-card">
        <!-- Employee Identity Card -->
        <div class="emp-hero">
          <div class="emp-avatar-wrap">
            <img
              v-if="employeePhotoSrc"
              :src="employeePhotoSrc"
              :alt="employee.nama_lengkap"
              class="emp-avatar"
              @error="photoBroken = true"
            />
            <div v-else class="emp-avatar emp-avatar-fallback">
              {{ employeeInitials }}
            </div>
          </div>
          <div class="emp-info">
            <span class="emp-kicker">Beri nilai untuk pelayanan</span>
            <h1>{{ employee.nama_lengkap }}</h1>
            <p class="emp-role">
              {{ employee.jabatan }}
              <span v-if="employee.divisi"> · {{ employee.divisi }}</span>
            </p>
          </div>
        </div>

        <hr class="csat-divider" />

        <!-- 1. CSAT 1-5 -->
        <div class="q-block">
          <label class="q-label">
            1. Seberapa puas Anda dengan pelayanan staf ini hari ini?
            <span class="req">*</span>
          </label>
          <div class="star-row" role="radiogroup" aria-label="Skor kepuasan 1 sampai 5 bintang">
            <button
              v-for="s in 5"
              :key="s"
              type="button"
              class="star-btn"
              :class="{ active: s <= csatScore }"
              :aria-label="`${s} bintang`"
              @click="csatScore = s"
            >
              ★
            </button>
          </div>
          <p class="star-caption">
            {{ csatScore ? `${csatScore} / 5 — ${csatLabels[csatScore]}` : 'Ketuk bintang untuk memilih' }}
          </p>
        </div>

        <!-- 2. Quick Indicator Tags -->
        <div v-if="indicators.length" class="q-block">
          <label class="q-label">
            2. Hal yang paling menonjol / perlu ditingkatkan (pilih cepat, opsional):
          </label>
          <div class="tag-grid">
            <button
              v-for="ind in indicators"
              :key="ind.code"
              type="button"
              class="tag-btn"
              :class="{ active: selectedIndicators.includes(ind.code) }"
              @click="toggleIndicator(ind.code)"
            >
              {{ ind.label }}
            </button>
          </div>
        </div>

        <!-- 3. NPS 0-10 -->
        <div class="q-block">
          <label class="q-label">
            3. Seberapa besar kemungkinan Anda merekomendasikan HomPim Play berkat pelayanan ini?
            <span class="req">*</span>
          </label>
          <div class="nps-grid" role="radiogroup" aria-label="Skor rekomendasi 0 sampai 10">
            <button
              v-for="n in 11"
              :key="n - 1"
              type="button"
              :class="npsButtonTone(n - 1)"
              @click="npsScore = n - 1"
            >
              {{ n - 1 }}
            </button>
          </div>
          <div class="nps-hints">
            <span>0 · Tidak mungkin</span>
            <span>10 · Sangat mungkin</span>
          </div>
        </div>

        <!-- 4. Optional Comment & Identity -->
        <div class="q-block">
          <label class="q-label">Pujian, saran, atau masukan tambahan (opsional)</label>
          <textarea
            v-model="comment"
            rows="3"
            maxlength="1000"
            class="csat-input"
            placeholder="Contoh: Staf sangat ramah, sabar membantu anak-anak..."
          ></textarea>
        </div>

        <div class="id-grid">
          <div class="q-block">
            <label class="q-label">Nama Anda (opsional)</label>
            <input
              v-model="customerName"
              type="text"
              maxlength="120"
              class="csat-input"
              placeholder="Contoh: Ibu Rina"
            />
          </div>
          <div class="q-block">
            <label class="q-label">No. WhatsApp (opsional)</label>
            <input
              v-model="customerPhone"
              type="tel"
              maxlength="30"
              class="csat-input"
              placeholder="0812xxxxxxxx"
            />
          </div>
        </div>

        <p v-if="submitError" class="csat-err" role="alert">{{ submitError }}</p>

        <button
          type="button"
          class="csat-submit"
          :disabled="submitting"
          @click="handleSubmit"
        >
          {{ submitting ? 'Mengirim Penilaian...' : 'Kirim Penilaian' }}
        </button>
      </section>

      <footer class="csat-foot">HomPim Play · Survei Kepuasan Pelayanan</footer>
    </div>
  </main>
</template>

<style scoped>
.csat-pub-page {
  min-height: 100vh;
  background:
    radial-gradient(circle at 0 8%, #dff5ff 0, transparent 42%),
    radial-gradient(circle at 100% 82%, #e6fffa 0, transparent 42%),
    #f8fafc;
  color: #0f172a;
  color-scheme: light;
  padding: 20px 16px 40px;
  font-family: Inter, system-ui, -apple-system, sans-serif;
  box-sizing: border-box;
}

.csat-shell {
  max-width: 540px;
  margin: 0 auto;
}

.csat-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.csat-logo {
  height: 40px;
  width: auto;
  object-fit: contain;
}

.csat-pill {
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.08em;
  background: #e6fffa;
  color: #0d9488;
  padding: 6px 12px;
  border-radius: 99px;
}

.csat-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 22px;
  padding: 22px;
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.06);
}

.emp-hero {
  display: flex;
  align-items: center;
  gap: 16px;
}

.emp-avatar-wrap {
  flex-shrink: 0;
}

.emp-avatar {
  width: 76px;
  height: 76px;
  border-radius: 999px;
  object-fit: cover;
  border: 3px solid #ccfbf1;
  box-shadow: 0 6px 16px rgba(13, 148, 136, 0.16);
}

.emp-avatar-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #0d9488, #23217c);
  color: #ffffff;
  font-size: 24px;
  font-weight: 800;
}

.emp-info {
  min-width: 0;
}

.emp-kicker {
  display: inline-block;
  font-size: 11px;
  font-weight: 700;
  color: #0d9488;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.emp-info h1 {
  margin: 2px 0 3px;
  font-size: 20px;
  font-weight: 800;
  line-height: 1.25;
  color: #0f172a;
}

.emp-role {
  margin: 0;
  font-size: 13px;
  color: #475569;
}

.csat-divider {
  border: none;
  border-top: 1px solid #e2e8f0;
  margin: 18px 0;
}

.q-block {
  margin-bottom: 18px;
}

.q-label {
  display: block;
  font-size: 13px;
  font-weight: 700;
  color: #334155;
  margin-bottom: 8px;
  line-height: 1.4;
}

.req {
  color: #dc2626;
}

.star-row {
  display: flex;
  justify-content: center;
  gap: 10px;
}

.star-btn {
  width: 52px;
  height: 52px;
  border: none;
  border-radius: 14px;
  background: #f1f5f9;
  color: #cbd5e1;
  font-size: 30px;
  cursor: pointer;
  transition: transform 0.12s ease, background 0.12s ease, color 0.12s ease;
}

.star-btn.active {
  background: #fef3c7;
  color: #f59e0b;
  transform: scale(1.06);
}

.star-caption {
  text-align: center;
  font-size: 12px;
  font-weight: 600;
  color: #64748b;
  margin: 8px 0 0;
}

.tag-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.tag-btn {
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #334155;
  border-radius: 99px;
  padding: 8px 13px;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.12s ease;
}

.tag-btn.active {
  background: #0d9488;
  color: #ffffff;
  border-color: #0d9488;
}

.nps-grid {
  display: grid;
  grid-template-columns: repeat(11, 1fr);
  gap: 4px;
}

.nps-btn {
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  border-radius: 8px;
  padding: 10px 0;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.nps-btn.active-promoter {
  background: #0d9488;
  border-color: #0d9488;
  color: #ffffff;
}

.nps-btn.active-passive {
  background: #f59e0b;
  border-color: #f59e0b;
  color: #ffffff;
}

.nps-btn.active-detractor {
  background: #dc2626;
  border-color: #dc2626;
  color: #ffffff;
}

.nps-hints {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: #64748b;
  margin-top: 6px;
}

.id-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.csat-input {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid #cbd5e1;
  border-radius: 12px;
  padding: 10px 12px;
  font: inherit;
  font-size: 13.5px;
  color: #0f172a;
  background: #ffffff;
}

.csat-input:focus {
  outline: 2px solid rgba(13, 148, 136, 0.35);
  border-color: #0d9488;
}

.csat-err {
  padding: 10px 12px;
  border-radius: 10px;
  background: #fef2f2;
  color: #dc2626;
  font-size: 13px;
  margin-bottom: 12px;
}

.csat-submit {
  width: 100%;
  padding: 14px;
  border: none;
  border-radius: 14px;
  background: #0d9488;
  color: #ffffff;
  font-weight: 700;
  font-size: 15px;
  cursor: pointer;
}

.csat-submit:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.csat-thanks {
  text-align: center;
  padding: 36px 24px;
}

.thanks-emoji {
  font-size: 48px;
  margin-bottom: 10px;
}

.csat-thanks h2 {
  margin: 0 0 8px;
  font-size: 20px;
  font-weight: 800;
  color: #0f172a;
}

.csat-thanks p {
  margin: 0;
  font-size: 13.5px;
  color: #475569;
  line-height: 1.55;
}

.thanks-summary {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin-top: 18px;
  padding: 8px 16px;
  border-radius: 99px;
  background: #f0fdfa;
  color: #0d9488;
  font-size: 13px;
}

.csat-foot {
  text-align: center;
  font-size: 11.5px;
  color: #94a3b8;
  margin-top: 18px;
}

@media (max-width: 480px) {
  .id-grid {
    grid-template-columns: 1fr;
  }
  .emp-avatar {
    width: 64px;
    height: 64px;
  }
  .star-btn {
    width: 48px;
    height: 48px;
    font-size: 26px;
  }
}
</style>
