<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getHrRecruitmentDashboard } from '../services/hrService'
import { apiError } from '../utils/formatters'

const route = useRoute()
const router = useRouter()
const dashboard = ref(null)
const loading = ref(false)
const errorMessage = ref('')
const search = ref('')
const selectedCategory = ref('')
const selectedStage = ref('')
const currentPage = ref(1)
const pageSize = 25

const currentMonth = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
  .toISOString()
  .slice(0, 7)
const selectedMonth = ref(String(route.query.month || currentMonth))

const actionColors = {
  purple: '#7c3aed',
  orange: '#ea580c',
  indigo: '#4f46e5',
  teal: '#0d9488',
  pink: '#db2777',
  amber: '#d97706',
  emerald: '#059669',
  red: '#dc2626',
}

const stageLabels = {
  applied: 'Applied',
  screening: 'Screening',
  interview_hr: 'Wawancara HR',
  case_study: 'Case Study',
  interview_user: 'Wawancara User',
  reference_check: 'Reference Check',
  offering: 'Offering',
  pkb: 'PKB',
  hired: 'Hired & Onboarding',
  rejected: 'Rejected',
}

const activeActions = computed(() =>
  (dashboard.value?.action_center || []).filter((action) => action.count > 0),
)

const allRows = computed(() =>
  activeActions.value.flatMap((action) =>
    action.candidates.map((candidate) => ({
      ...candidate,
      actionKey: action.key,
      actionLabel: action.label,
      actionIcon: action.icon,
      actionColor: action.color,
    })),
  ),
)

const filteredRows = computed(() => {
  const keyword = search.value.trim().toLowerCase()
  return allRows.value.filter((row) => {
    const matchesSearch =
      !keyword ||
      [row.name, row.vacancy, row.detail, row.actionLabel, row.pic].some((value) =>
        String(value || '')
          .toLowerCase()
          .includes(keyword),
      )
    const matchesCategory = !selectedCategory.value || row.actionKey === selectedCategory.value
    const matchesStage = !selectedStage.value || row.stage === selectedStage.value
    return matchesSearch && matchesCategory && matchesStage
  })
})

const totalPages = computed(() => Math.max(1, Math.ceil(filteredRows.value.length / pageSize)))
const paginatedRows = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return filteredRows.value.slice(start, start + pageSize)
})
const uniqueCandidateCount = computed(() => new Set(allRows.value.map((row) => row.id)).size)
const activeStageOptions = computed(() =>
  [...new Set(allRows.value.map((row) => row.stage))].filter(Boolean),
)

watch([search, selectedCategory, selectedStage], () => {
  currentPage.value = 1
})
watch(totalPages, (value) => {
  if (currentPage.value > value) currentPage.value = value
})

function dashboardQuery() {
  const allowedKeys = ['vacancy_id', 'department', 'unit', 'pic_nik', 'source', 'status']
  return Object.fromEntries(
    allowedKeys
      .filter((key) => route.query[key] !== undefined && route.query[key] !== '')
      .map((key) => [key, route.query[key]]),
  )
}

async function loadFollowUps() {
  loading.value = true
  errorMessage.value = ''
  try {
    const response = await getHrRecruitmentDashboard({
      ...dashboardQuery(),
      month: selectedMonth.value,
      action_full: 1,
    })
    dashboard.value = response.data
  } catch (error) {
    errorMessage.value = apiError(error, 'Daftar follow-up recruitment gagal dimuat.')
  } finally {
    loading.value = false
  }
}

function openCandidate(row) {
  router.push({
    name: 'hr-recruitment-candidates',
    query: { candidate: row.id, status: row.stage },
  })
}

function backToDashboard() {
  router.push({
    name: 'hr-recruitment-dashboard',
    query: { ...dashboardQuery(), month: selectedMonth.value },
  })
}

function formatDateTime(value) {
  if (!value) return '-'
  return (
    new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Jakarta',
    })
      .format(new Date(value))
      .replace(/,| pukul /g, ' • ') + ' WIB'
  )
}

onMounted(loadFollowUps)
</script>

<template>
  <section class="ess-page space-y-5">
    <header class="ess-header !mb-0">
      <div>
        <button
          type="button"
          class="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
          @click="backToDashboard"
        >
          <UIcon name="i-lucide-arrow-left" class="size-3.5" />
          <span>Dashboard Recruitment</span>
        </button>
        <h1 class="ess-title">Tindak Lanjut Recruitment</h1>
        <p class="ess-subtitle">
          Seluruh hambatan proses kandidat yang memerlukan tindakan HR agar rekrutmen dapat berlanjut.
        </p>
      </div>
      <div class="flex items-center gap-2">
        <button
          type="button"
          class="ess-primary-btn"
          :disabled="loading"
          @click="loadFollowUps"
        >
          <UIcon
            name="i-lucide-refresh-cw"
            class="size-4"
            :class="{ 'animate-spin': loading }"
          />
          <span>Perbarui</span>
        </button>
      </div>
    </header>

    <div
      v-if="errorMessage"
      class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
    >
      <div class="flex items-center gap-2">
        <UIcon name="i-lucide-circle-alert" class="size-4 shrink-0" />
        <span>{{ errorMessage }}</span>
      </div>
      <button type="button" class="ess-secondary-btn py-1 text-xs" @click="loadFollowUps">
        Coba Lagi
      </button>
    </div>

    <!-- KPI Strip -->
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div class="ess-card flex items-center gap-3.5 p-4">
        <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
          <UIcon name="i-lucide-list-todo" class="size-5" />
        </span>
        <div>
          <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Total Pekerjaan</p>
          <p class="text-xl font-bold text-slate-900 dark:text-slate-100">
            {{ dashboard?.summary?.pending_actions || 0 }}
          </p>
        </div>
      </div>

      <div class="ess-card flex items-center gap-3.5 p-4">
        <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300">
          <UIcon name="i-lucide-layout-list" class="size-5" />
        </span>
        <div>
          <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Jenis Tindak Lanjut</p>
          <p class="text-xl font-bold text-slate-900 dark:text-slate-100">
            {{ activeActions.length }}
          </p>
        </div>
      </div>

      <div class="ess-card flex items-center gap-3.5 p-4">
        <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
          <UIcon name="i-lucide-users-round" class="size-5" />
        </span>
        <div>
          <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Kandidat Terdampak</p>
          <p class="text-xl font-bold text-slate-900 dark:text-slate-100">
            {{ uniqueCandidateCount }}
          </p>
        </div>
      </div>
    </div>

    <!-- Main Card -->
    <article class="ess-card overflow-hidden">
      <div class="grid grid-cols-1 gap-3 border-b border-slate-200 p-4 sm:grid-cols-2 lg:grid-cols-[160px_1fr_220px_180px] dark:border-slate-800">
        <label class="flex flex-col gap-1">
          <span class="text-xs font-semibold text-slate-500 dark:text-slate-400">Periode</span>
          <input
            v-model="selectedMonth"
            type="month"
            :max="currentMonth"
            class="ess-input"
            @change="loadFollowUps"
          />
        </label>

        <label class="flex flex-col gap-1">
          <span class="text-xs font-semibold text-slate-500 dark:text-slate-400">Pencarian</span>
          <div class="relative">
            <UIcon
              name="i-lucide-search"
              class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
            />
            <input
              v-model="search"
              type="search"
              placeholder="Cari kandidat, pekerjaan, lowongan, atau PIC..."
              class="ess-input pl-9"
            />
          </div>
        </label>

        <label class="flex flex-col gap-1">
          <span class="text-xs font-semibold text-slate-500 dark:text-slate-400">Jenis Pekerjaan</span>
          <select v-model="selectedCategory" class="ess-input">
            <option value="">Semua pekerjaan</option>
            <option v-for="action in activeActions" :key="action.key" :value="action.key">
              {{ action.label }} ({{ action.count }})
            </option>
          </select>
        </label>

        <label class="flex flex-col gap-1">
          <span class="text-xs font-semibold text-slate-500 dark:text-slate-400">Tahap</span>
          <select v-model="selectedStage" class="ess-input">
            <option value="">Semua tahap</option>
            <option v-for="stage in activeStageOptions" :key="stage" :value="stage">
              {{ stageLabels[stage] || stage }}
            </option>
          </select>
        </label>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/30">
        <div>
          <p class="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {{ filteredRows.length }} pekerjaan ditemukan
          </p>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Klik baris untuk membuka detail kandidat pada pipeline.
          </p>
        </div>
        <span
          v-if="loading"
          class="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400"
        >
          <UIcon name="i-lucide-loader-circle" class="size-3.5 animate-spin" />
          Memuat data...
        </span>
      </div>

      <template v-if="paginatedRows.length">
        <!-- Mobile Card List -->
        <div class="divide-y divide-slate-100 lg:hidden dark:divide-slate-800">
          <button
            v-for="row in paginatedRows"
            :key="`m-${row.actionKey}-${row.id}`"
            type="button"
            class="flex w-full items-start gap-3 p-4 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/40"
            @click="openCandidate(row)"
          >
            <span
              class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
              :style="{
                color: actionColors[row.actionColor] || '#1d4ed8',
                backgroundColor: `${actionColors[row.actionColor] || '#1d4ed8'}18`,
              }"
            >
              <UIcon :name="row.actionIcon" class="size-4" />
            </span>
            <div class="min-w-0 flex-1 space-y-1">
              <div class="flex items-start justify-between gap-2">
                <p class="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {{ row.actionLabel }}
                </p>
                <span class="shrink-0 rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                  {{ stageLabels[row.stage] || row.stage }}
                </span>
              </div>
              <p class="text-xs font-medium text-slate-700 dark:text-slate-200">
                {{ row.name }} • {{ row.vacancy }}
              </p>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                {{ row.detail || 'Perlu ditindaklanjuti oleh HRD' }}
              </p>
              <p class="text-xs text-slate-400">{{ formatDateTime(row.updated_at) }}</p>
            </div>
          </button>
        </div>

        <!-- Desktop Table -->
        <div class="hidden overflow-x-auto lg:block">
          <table class="w-full text-left text-sm">
            <thead>
              <tr class="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th class="px-4 py-3">Pekerjaan</th>
                <th class="px-4 py-3">Kandidat</th>
                <th class="px-4 py-3">Detail Hambatan</th>
                <th class="px-4 py-3">Tahap</th>
                <th class="px-4 py-3">Aktivitas Terakhir</th>
                <th class="w-10 px-4 py-3" />
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
              <tr
                v-for="row in paginatedRows"
                :key="`${row.actionKey}-${row.id}`"
                tabindex="0"
                class="cursor-pointer transition hover:bg-slate-50 dark:hover:bg-slate-800/40"
                @click="openCandidate(row)"
                @keydown.enter="openCandidate(row)"
              >
                <td class="px-4 py-3">
                  <div class="flex items-center gap-2.5">
                    <span
                      class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                      :style="{
                        color: actionColors[row.actionColor] || '#1d4ed8',
                        backgroundColor: `${actionColors[row.actionColor] || '#1d4ed8'}18`,
                      }"
                    >
                      <UIcon :name="row.actionIcon" class="size-4" />
                    </span>
                    <span class="font-semibold text-slate-900 dark:text-slate-100">
                      {{ row.actionLabel }}
                    </span>
                  </div>
                </td>
                <td class="px-4 py-3">
                  <p class="font-semibold text-slate-900 dark:text-slate-100">{{ row.name }}</p>
                  <p class="text-xs text-slate-500 dark:text-slate-400">{{ row.vacancy }}</p>
                </td>
                <td class="px-4 py-3 text-slate-600 dark:text-slate-300">
                  {{ row.detail || 'Perlu ditindaklanjuti oleh HRD' }}
                </td>
                <td class="px-4 py-3">
                  <span class="inline-flex rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                    {{ stageLabels[row.stage] || row.stage }}
                  </span>
                </td>
                <td class="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                  {{ formatDateTime(row.updated_at) }}
                </td>
                <td class="px-4 py-3 text-right text-slate-400">
                  <UIcon name="i-lucide-chevron-right" class="size-4" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>

      <div v-else-if="!loading" class="flex flex-col items-center justify-center gap-2 px-4 py-14 text-center">
        <UIcon name="i-lucide-circle-check-big" class="size-9 text-emerald-500" />
        <p class="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Tidak ada pekerjaan yang cocok
        </p>
        <p class="text-xs text-slate-500 dark:text-slate-400">
          Ubah pencarian atau filter untuk melihat tindak lanjut lainnya.
        </p>
      </div>

      <footer
        v-if="filteredRows.length > pageSize"
        class="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400"
      >
        <span>Halaman {{ currentPage }} dari {{ totalPages }}</span>
        <div class="flex items-center gap-1.5">
          <button
            type="button"
            class="ess-secondary-btn px-2.5 py-1.5"
            :disabled="currentPage === 1"
            @click="currentPage--"
          >
            <UIcon name="i-lucide-chevron-left" class="size-3.5" />
          </button>
          <button
            type="button"
            class="ess-secondary-btn px-2.5 py-1.5"
            :disabled="currentPage === totalPages"
            @click="currentPage++"
          >
            <UIcon name="i-lucide-chevron-right" class="size-3.5" />
          </button>
        </div>
      </footer>
    </article>
  </section>
</template>
