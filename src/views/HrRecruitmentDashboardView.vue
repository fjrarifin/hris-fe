<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { getHrRecruitmentDashboard } from '../services/hrService'
import { apiError } from '../utils/formatters'

const router = useRouter()
const dashboard = ref(null)
const loading = ref(false)
const errorMessage = ref('')

const currentMonthValue = (() => {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 7)
})()

const filters = reactive({
  month: currentMonthValue,
  vacancy_id: '',
  department: '',
  unit: '',
  pic_nik: '',
  source: '',
  status: '',
})

const stageVisuals = {
  applied: { icon: 'i-lucide-file-user', color: '#64748b', soft: 'rgba(100, 116, 139, 0.12)' },
  screening: { icon: 'i-lucide-search-check', color: '#0284c7', soft: 'rgba(2, 132, 199, 0.12)' },
  interview_hr: { icon: 'i-lucide-messages-square', color: '#7c3aed', soft: 'rgba(124, 58, 237, 0.12)' },
  case_study: { icon: 'i-lucide-clipboard-list', color: '#ea580c', soft: 'rgba(234, 88, 12, 0.12)' },
  interview_user: { icon: 'i-lucide-users-round', color: '#4f46e5', soft: 'rgba(79, 70, 229, 0.12)' },
  reference_check: { icon: 'i-lucide-phone-call', color: '#0d9488', soft: 'rgba(13, 148, 136, 0.12)' },
  offering: { icon: 'i-lucide-mail', color: '#db2777', soft: 'rgba(219, 39, 119, 0.12)' },
  pkb: { icon: 'i-lucide-file-signature', color: '#d97706', soft: 'rgba(217, 119, 6, 0.12)' },
  hired: { icon: 'i-lucide-badge-check', color: '#059669', soft: 'rgba(5, 150, 105, 0.12)' },
}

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

const selectedPeriodLabel = computed(() => {
  const month = dashboard.value?.period?.month || filters.month
  if (!month) return 'Bulan berjalan'
  const date = new Date(`${month}-01T00:00:00`)
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(date)
})

const kpis = computed(() => {
  const summary = dashboard.value?.summary
  if (!summary) return []

  return [
    {
      label: 'Kandidat Aktif',
      value: summary.active_candidates,
      note: `${summary.active_candidates} dari ${summary.total_candidates} dalam proses`,
      icon: 'i-lucide-users-round',
      tone: 'blue',
      action: () => openPipeline(),
    },
    {
      label: 'Kandidat Baru',
      value: summary.new_candidates,
      note: `Applied di ${selectedPeriodLabel.value}`,
      icon: 'i-lucide-user-plus',
      tone: 'slate',
      action: () => openPipeline({ month: filters.month }),
    },
    {
      label: 'Lowongan Aktif',
      value: summary.open_vacancies,
      note: `${summary.approved_headcount} kebutuhan disetujui`,
      icon: 'i-lucide-briefcase-business',
      tone: 'slate',
      action: () => router.push({ name: 'hr-recruitment-vacancies' }),
    },
    {
      label: 'Berhasil Hired',
      value: summary.hired_candidates,
      note: `Hire rate ${summary.hire_rate}%`,
      icon: 'i-lucide-badge-check',
      tone: 'emerald',
      action: () => openPipeline({ status: 'hired' }),
    },
    {
      label: 'Permintaan Penambahan',
      value: summary.permintaan_penambahan ?? 0,
      note: 'FPTK penambahan manpower',
      icon: 'i-lucide-user-plus',
      tone: 'slate',
      action: () => router.push({ name: 'hr-recruitment-requests' }),
    },
    {
      label: 'Permintaan Penggantian',
      value: summary.permintaan_penggantian ?? 0,
      note: 'FPTK replacement karyawan',
      icon: 'i-lucide-user-minus',
      tone: 'slate',
      action: () => router.push({ name: 'hr-recruitment-requests' }),
    },
    {
      label: 'Menunggu Tindakan',
      value: summary.pending_actions,
      note: 'Perlu ditindaklanjuti HR',
      icon: 'i-lucide-list-todo',
      tone: summary.pending_actions ? 'amber' : 'emerald',
      action: () => openAllFollowUps(),
    },
    {
      label: 'Join Bulan Terpilih',
      value: summary.joining_in_period ?? summary.joining_soon,
      note: `Mulai kerja di ${selectedPeriodLabel.value}`,
      icon: 'i-lucide-calendar-check-2',
      tone: 'blue',
      action: () => openPipeline({ status: 'hired' }),
    },
  ]
})

const monthlyHiredTrend = computed(() => dashboard.value?.monthly_hired_trend || [])
const maxMonthlyHired = computed(() => Math.max(1, ...(monthlyHiredTrend.value.map((m) => m.karyawan_baru || 0))))
const cvCriteriaMatch = computed(() => dashboard.value?.cv_criteria_match || [])
const stageDistribution = computed(() => dashboard.value?.stage_distribution || [])

const maxPipelineReached = computed(() =>
  Math.max(1, ...(dashboard.value?.pipeline || []).map((item) => item.reached)),
)

const funnelSteps = computed(() => {
  const pipeline = dashboard.value?.pipeline || []
  return pipeline
    .map((stage, index) => {
      const prev = pipeline[index - 1]
      const stepConversion =
        prev && prev.reached > 0 ? Math.round((stage.reached / prev.reached) * 100) : null
      const dropOff = stepConversion !== null ? 100 - stepConversion : null
      const dropOffCount = prev ? prev.reached - stage.reached : 0
      return {
        ...stage,
        stepConversion,
        dropOff,
        dropOffCount,
        isBottleneck: false,
      }
    })
    .map((step, index, arr) => {
      const maxDrop = Math.max(...arr.filter((s) => s.dropOff !== null).map((s) => s.dropOff))
      return {
        ...step,
        isBottleneck: step.dropOff !== null && step.dropOff === maxDrop && maxDrop > 0,
      }
    })
})

const funnelBottleneck = computed(() => funnelSteps.value.find((s) => s.isBottleneck) || null)
const funnelOverallConversion = computed(() => {
  const pipeline = dashboard.value?.pipeline || []
  const first = pipeline[0]
  const last = pipeline[pipeline.length - 1]
  if (!first || !last || first.reached === 0) return 0
  return Math.round((last.reached / first.reached) * 100)
})

const candidateActionGroups = computed(() => {
  const actions = (dashboard.value?.action_center || []).filter((item) => item.count > 0)
  const grouped = new Map()

  for (const action of actions) {
    for (const candidate of action.candidates) {
      const existing = grouped.get(candidate.id)
      if (existing) {
        existing.tasks.push({
          key: action.key,
          label: action.label,
          icon: action.icon,
          color: action.color,
        })
      } else {
        grouped.set(candidate.id, {
          ...candidate,
          tasks: [{ key: action.key, label: action.label, icon: action.icon, color: action.color }],
        })
      }
    }
  }

  return [...grouped.values()]
    .sort((a, b) => new Date(a.updated_at) - new Date(b.updated_at))
    .slice(0, 8)
})

const interviewAspects = computed(() => dashboard.value?.interview_quality?.aspects || [])
const sortedEvaluationCandidates = computed(() =>
  [...(dashboard.value?.interview_quality?.candidates || [])].sort(
    (a, b) => b.average_score - a.average_score,
  ),
)
const topSources = computed(() => (dashboard.value?.sources || []).slice(0, 6))
const maxSourceCount = computed(() => Math.max(1, ...topSources.value.map((item) => item.count)))

const hasFulfillmentData = computed(() =>
  (dashboard.value?.vacancy_performance || []).some((item) => item.fulfillment !== null),
)

const documentPhases = computed(() => {
  const docs = dashboard.value?.document_progress || []
  const phaseMap = {
    resume: 'pre',
    hr_summary: 'pre',
    case_submission: 'pre',
    user_summary: 'post',
    user_evaluation: 'post',
    reference_summary: 'post',
    offering_letter: 'closing',
    pkb: 'closing',
    onboarding: 'closing',
  }
  const phases = {
    pre: { key: 'pre', label: 'Pra-Interview', icon: 'i-lucide-clipboard-list', items: [] },
    post: { key: 'post', label: 'Pasca-Interview', icon: 'i-lucide-clipboard-check', items: [] },
    closing: { key: 'closing', label: 'Closing', icon: 'i-lucide-handshake', items: [] },
  }
  for (const doc of docs) {
    const phaseKey = phaseMap[doc.key] || 'pre'
    phases[phaseKey].items.push(doc)
  }
  return Object.values(phases).filter((p) => p.items.length > 0)
})

const meaningfulActivities = computed(() => {
  const noisePatterns = [
    'autosave',
    'import',
    'draft',
    'token',
    'saved onboarding',
    'imported to employee',
    'generate',
  ]
  return (dashboard.value?.recent_activities || []).filter((item) => {
    const text = `${item.action || ''} ${item.subject || ''}`.toLowerCase()
    return !noisePatterns.some((kw) => text.includes(kw))
  })
})

async function loadDashboard() {
  loading.value = true
  errorMessage.value = ''
  try {
    const params = Object.fromEntries(
      Object.entries(filters).filter(([, value]) => value !== '' && value !== null),
    )
    const response = await getHrRecruitmentDashboard(params)
    dashboard.value = response.data
  } catch (error) {
    errorMessage.value = apiError(error, 'Dashboard recruitment gagal dimuat.')
  } finally {
    loading.value = false
  }
}

function resetFilters() {
  Object.assign(filters, {
    month: currentMonthValue,
    vacancy_id: '',
    department: '',
    unit: '',
    pic_nik: '',
    source: '',
    status: '',
  })
  loadDashboard()
}

function openPipeline(query = {}) {
  router.push({ name: 'hr-recruitment-candidates', query })
}

function openAllFollowUps() {
  const query = Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value !== '' && value !== null),
  )
  router.push({ name: 'hr-recruitment-follow-ups', query })
}

function openInterviewAgenda() {
  router.push({ name: 'hr-recruitment-interview-agenda', query: { month: filters.month } })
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

function formatHours(value) {
  const hours = Number(value || 0)
  if (hours >= 24) return `${(hours / 24).toFixed(1)} hari`
  return `${hours.toFixed(1)} jam`
}

function daysSince(dateStr) {
  if (!dateStr) return 0
  return Math.max(0, Math.floor((Date.now() - new Date(dateStr).getTime()) / (1000 * 60 * 60 * 24)))
}

onMounted(loadDashboard)
</script>

<template>
  <section class="ess-page rec-dash space-y-5">
    <!-- Header -->
    <header class="ess-header !mb-0">
      <div>
        <h1 class="ess-title">Dashboard Recruitment</h1>
        <p class="ess-subtitle">
          Pantau funnel kandidat, tindakan tertunda, agenda wawancara, dan performa lowongan untuk
          {{ selectedPeriodLabel }}.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button type="button" class="ess-secondary-btn" @click="openPipeline()">
          <UIcon name="i-lucide-kanban" class="size-4" />
          <span>Buka Pipeline</span>
        </button>
        <button
          type="button"
          class="ess-primary-btn"
          :disabled="loading"
          @click="loadDashboard"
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

    <!-- Filter Bar -->
    <form class="ess-card p-4" @submit.prevent="loadDashboard">
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
        <label class="rec-field">
          <span class="rec-field-label" title="Data berdasarkan tanggal kandidat melamar (cohort Applied)">
            Periode Bulan
            <UIcon name="i-lucide-info" class="size-3.5 text-slate-400" />
          </span>
          <input
            v-model="filters.month"
            type="month"
            :max="currentMonthValue"
            required
            class="ess-input"
          />
        </label>

        <label class="rec-field">
          <span class="rec-field-label">Lowongan</span>
          <select v-model="filters.vacancy_id" class="ess-input">
            <option value="">Semua lowongan</option>
            <option
              v-for="item in dashboard?.filter_options?.vacancies || []"
              :key="item.id"
              :value="item.id"
            >
              {{ item.title }}
            </option>
          </select>
        </label>

        <label class="rec-field">
          <span class="rec-field-label">Departemen</span>
          <select v-model="filters.department" class="ess-input">
            <option value="">Semua departemen</option>
            <option
              v-for="item in dashboard?.filter_options?.departments || []"
              :key="item"
              :value="item"
            >
              {{ item }}
            </option>
          </select>
        </label>

        <label class="rec-field">
          <span class="rec-field-label">Unit</span>
          <select v-model="filters.unit" class="ess-input">
            <option value="">Semua unit</option>
            <option v-for="item in dashboard?.filter_options?.units || []" :key="item" :value="item">
              {{ item }}
            </option>
          </select>
        </label>

        <label class="rec-field">
          <span class="rec-field-label">PIC</span>
          <select v-model="filters.pic_nik" class="ess-input">
            <option value="">Semua PIC</option>
            <option
              v-for="item in dashboard?.filter_options?.pics || []"
              :key="item.nik"
              :value="item.nik"
            >
              {{ item.name }}
            </option>
          </select>
        </label>

        <label class="rec-field">
          <span class="rec-field-label">Sumber</span>
          <select v-model="filters.source" class="ess-input">
            <option value="">Semua sumber</option>
            <option
              v-for="item in dashboard?.filter_options?.sources || []"
              :key="item"
              :value="item"
            >
              {{ item }}
            </option>
          </select>
        </label>

        <label class="rec-field">
          <span class="rec-field-label">Tahap</span>
          <select v-model="filters.status" class="ess-input">
            <option value="">Semua tahap</option>
            <option value="applied">Applied</option>
            <option value="screening">Screening</option>
            <option value="interview_hr">Wawancara HR</option>
            <option value="case_study">Case Study</option>
            <option value="interview_user">Wawancara User</option>
            <option value="reference_check">Reference Check</option>
            <option value="offering">Offering</option>
            <option value="pkb">PKB</option>
            <option value="hired">Hired &amp; Onboarding</option>
            <option value="rejected">Rejected</option>
          </select>
        </label>

        <div class="flex items-end gap-2">
          <button type="submit" class="ess-primary-btn flex-1 justify-center" :disabled="loading">
            <UIcon name="i-lucide-filter" class="size-3.5" />
            <span>Terapkan</span>
          </button>
          <button
            type="button"
            class="ess-secondary-btn px-2.5"
            title="Reset filter"
            @click="resetFilters"
          >
            <UIcon name="i-lucide-rotate-ccw" class="size-3.5" />
          </button>
        </div>
      </div>
    </form>

    <!-- Error Alert -->
    <div
      v-if="errorMessage"
      class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
    >
      <div class="flex items-center gap-2">
        <UIcon name="i-lucide-circle-alert" class="size-4 shrink-0" />
        <span>{{ errorMessage }}</span>
      </div>
      <button type="button" class="ess-secondary-btn py-1 text-xs" @click="loadDashboard">
        Coba Lagi
      </button>
    </div>

    <!-- Loading Skeleton -->
    <template v-if="loading && !dashboard">
      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div
          v-for="item in 8"
          :key="item"
          class="ess-card h-24 animate-pulse bg-slate-100 dark:bg-slate-800/40"
        />
      </div>
      <div class="ess-card h-72 animate-pulse bg-slate-100 dark:bg-slate-800/40" />
    </template>

    <template v-else-if="dashboard">
      <!-- KPI Grid -->
      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          v-for="item in kpis"
          :key="item.label"
          type="button"
          class="rec-kpi"
          @click="item.action()"
        >
          <div class="flex items-start justify-between gap-2">
            <span class="rec-kpi-label">{{ item.label }}</span>
            <span class="rec-kpi-icon" :class="`rec-kpi-icon--${item.tone}`">
              <UIcon :name="item.icon" class="size-4" />
            </span>
          </div>
          <div class="mt-2 flex items-baseline justify-between gap-2">
            <strong class="rec-kpi-value">{{ item.value.toLocaleString('id-ID') }}</strong>
            <UIcon name="i-lucide-arrow-up-right" class="size-3.5 text-slate-400" />
          </div>
          <p class="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">{{ item.note }}</p>
        </button>
      </div>

      <!-- Row 1: Action Center & Agenda 7 Hari ke Depan -->
      <div class="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <article class="ess-card p-5 xl:col-span-8">
          <div class="rec-card-head">
            <div>
              <h2 class="rec-card-title">Pekerjaan yang Perlu Ditindaklanjuti</h2>
              <p class="rec-card-sub">
                Dikelompokkan per kandidat, diurutkan dari yang paling lama menunggu tindakan.
              </p>
            </div>
            <div class="flex items-center gap-2">
              <span
                class="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
              >
                {{ dashboard.summary.pending_actions }} tindakan
              </span>
              <button type="button" class="ess-secondary-btn py-1.5 text-xs" @click="openAllFollowUps">
                <span>Lihat Semua</span>
                <UIcon name="i-lucide-arrow-right" class="size-3.5" />
              </button>
            </div>
          </div>

          <div v-if="candidateActionGroups.length" class="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            <button
              v-for="group in candidateActionGroups"
              :key="group.id"
              type="button"
              class="rec-list-row"
              @click="openPipeline({ candidate: group.id, status: group.stage })"
            >
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {{ group.name }}
                </p>
                <p class="truncate text-xs text-slate-500 dark:text-slate-400">{{ group.vacancy }}</p>
                <div class="mt-1.5 flex flex-wrap gap-1.5">
                  <span
                    v-for="task in group.tasks"
                    :key="task.key"
                    class="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium"
                    :style="{
                      color: actionColors[task.color] || '#334155',
                      borderColor: `${actionColors[task.color] || '#cbd5e1'}33`,
                      backgroundColor: `${actionColors[task.color] || '#f1f5f9'}12`,
                    }"
                  >
                    <UIcon :name="task.icon" class="size-3" />
                    {{ task.label }}
                  </span>
                </div>
              </div>

              <div class="flex shrink-0 items-center gap-2">
                <span
                  class="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium"
                  :class="
                    daysSince(group.updated_at) >= 7
                      ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                      : daysSince(group.updated_at) >= 3
                        ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  "
                >
                  <UIcon name="i-lucide-clock" class="size-3" />
                  {{ daysSince(group.updated_at) }} hari
                </span>
                <UIcon name="i-lucide-chevron-right" class="size-4 text-slate-400" />
              </div>
            </button>
          </div>
          <div v-else class="rec-empty">
            <UIcon name="i-lucide-circle-check-big" class="size-7 text-emerald-500" />
            <p class="text-sm font-semibold text-slate-900 dark:text-slate-100">Semua proses terkendali</p>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              Tidak ada tindakan recruitment yang tertunda.
            </p>
          </div>
        </article>

        <article class="ess-card p-5 xl:col-span-4">
          <div class="rec-card-head">
            <div>
              <h2 class="rec-card-title">Agenda 7 Hari ke Depan</h2>
              <p class="rec-card-sub">Jadwal wawancara HR dan user.</p>
            </div>
            <button type="button" class="ess-secondary-btn py-1.5 text-xs" @click="openInterviewAgenda">
              <span>Lihat Semua</span>
              <UIcon name="i-lucide-arrow-right" class="size-3.5" />
            </button>
          </div>

          <div v-if="dashboard.upcoming_schedules.length" class="mt-4 space-y-2">
            <button
              v-for="item in dashboard.upcoming_schedules"
              :key="`${item.id}-${item.scheduled_at}-${item.type}`"
              type="button"
              class="flex w-full items-center gap-3 rounded-xl border border-slate-200/80 p-3 text-left transition hover:border-blue-300 hover:bg-slate-50 dark:border-slate-800 dark:hover:border-blue-500/40 dark:hover:bg-slate-800/40"
              @click="openPipeline({ candidate: item.id, status: item.stage })"
            >
              <div
                class="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300"
              >
                <strong class="text-sm leading-none">{{ new Date(item.scheduled_at).getDate() }}</strong>
                <span class="mt-0.5 text-xs leading-none">
                  {{
                    new Intl.DateTimeFormat('id-ID', { month: 'short' }).format(
                      new Date(item.scheduled_at),
                    )
                  }}
                </span>
              </div>
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {{ item.name }}
                </p>
                <p class="truncate text-xs text-slate-500 dark:text-slate-400">
                  {{ item.type }} • {{ item.vacancy }}
                </p>
                <p class="mt-0.5 text-xs font-medium text-blue-600 dark:text-blue-400">
                  {{ formatDateTime(item.scheduled_at) }}
                </p>
              </div>
              <UIcon name="i-lucide-chevron-right" class="size-4 shrink-0 text-slate-400" />
            </button>
          </div>
          <div v-else class="rec-empty">
            <UIcon name="i-lucide-calendar-x-2" class="size-7 text-slate-400" />
            <p class="text-sm font-semibold text-slate-900 dark:text-slate-100">Belum ada agenda</p>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              Tidak ada wawancara dalam tujuh hari ke depan.
            </p>
          </div>
        </article>
      </div>

      <!-- Row 2: Pipeline per Tahap & Konversi Funnel -->
      <div class="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <article class="ess-card p-5 xl:col-span-7">
          <div class="rec-card-head">
            <div>
              <h2 class="rec-card-title">Perjalanan Kandidat per Tahap</h2>
              <p class="rec-card-sub">
                Jumlah kandidat yang mencapai setiap tahap dan kandidat yang masih aktif diproses.
              </p>
            </div>
            <span class="rec-badge">{{ dashboard.summary.total_candidates }} kandidat</span>
          </div>

          <div
            v-if="dashboard.pipeline[1]"
            class="mt-3 flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300"
          >
            <UIcon name="i-lucide-info" class="mt-0.5 size-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
            <span>
              <strong>Cara baca:</strong> {{ dashboard.pipeline[1].reached }} dari
              {{ dashboard.summary.total_candidates }} kandidat mencapai tahap
              {{ dashboard.pipeline[1].label }}; {{ dashboard.pipeline[1].current }} kandidat masih
              diproses di tahap tersebut.
            </span>
          </div>

          <div class="mt-4 space-y-2">
            <button
              v-for="stage in dashboard.pipeline"
              :key="stage.key"
              type="button"
              class="grid w-full grid-cols-[auto_1fr_auto] items-center gap-3 rounded-xl border border-slate-200/70 px-3 py-2.5 text-left transition hover:border-blue-300 hover:bg-slate-50 sm:grid-cols-[auto_140px_1fr_92px_52px] dark:border-slate-800 dark:hover:border-blue-500/40 dark:hover:bg-slate-800/40"
              @click="openPipeline({ status: stage.key })"
            >
              <span
                class="flex h-8 w-8 items-center justify-center rounded-lg"
                :style="{
                  color: stageVisuals[stage.key]?.color,
                  backgroundColor: stageVisuals[stage.key]?.soft,
                }"
              >
                <UIcon :name="stageVisuals[stage.key]?.icon" class="size-4" />
              </span>

              <span class="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                {{ stage.label }}
              </span>

              <div class="col-span-3 sm:col-span-1">
                <div class="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    class="h-full rounded-full transition-all"
                    :style="{
                      width: `${(stage.reached / maxPipelineReached) * 100}%`,
                      backgroundColor: stageVisuals[stage.key]?.color,
                    }"
                  />
                </div>
                <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {{ stage.reached }} dari {{ dashboard.summary.total_candidates }} mencapai tahap
                </p>
              </div>

              <div class="hidden text-right sm:block">
                <p class="text-sm font-semibold text-slate-900 dark:text-slate-100">{{ stage.current }}</p>
                <p class="text-xs text-slate-500 dark:text-slate-400">diproses</p>
              </div>

              <div class="text-right text-sm font-semibold text-slate-900 dark:text-slate-100">
                {{ stage.conversion.toLocaleString('id-ID') }}%
              </div>
            </button>
          </div>
        </article>

        <article class="ess-card p-5 xl:col-span-5">
          <div class="rec-card-head">
            <div>
              <h2 class="rec-card-title">Konversi &amp; Drop-off Funnel</h2>
              <p class="rec-card-sub">
                Persentase lolos antar tahap dan identifikasi bottleneck rekrutmen.
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="rec-badge rec-badge--blue">
                Applied → Hired: {{ funnelOverallConversion }}%
              </span>
              <span v-if="funnelBottleneck" class="rec-badge rec-badge--danger">
                Bottleneck: {{ funnelBottleneck.label }}
              </span>
            </div>
          </div>

          <div class="mt-4 space-y-1.5">
            <div v-for="(step, index) in funnelSteps" :key="step.key">
              <button
                type="button"
                class="flex w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition hover:border-blue-300 dark:hover:border-blue-500/40"
                :class="
                  step.isBottleneck
                    ? 'border-rose-200 bg-rose-50/60 dark:border-rose-500/30 dark:bg-rose-500/10'
                    : 'border-slate-200/80 dark:border-slate-800'
                "
                @click="openPipeline({ status: step.key })"
              >
                <span
                  class="flex h-7 w-7 shrink-0 items-center justify-center rounded-md"
                  :style="{
                    color: stageVisuals[step.key]?.color,
                    backgroundColor: stageVisuals[step.key]?.soft,
                  }"
                >
                  <UIcon :name="stageVisuals[step.key]?.icon" class="size-3.5" />
                </span>
                <span class="min-w-0 flex-1 truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                  {{ step.label }}
                </span>
                <span class="text-xs text-slate-500 dark:text-slate-400">
                  {{ step.reached }} kandidat
                </span>
                <span
                  v-if="index === 0"
                  class="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                >
                  Masuk
                </span>
                <span
                  v-else-if="step.stepConversion !== null"
                  class="w-12 text-right text-sm font-semibold"
                  :class="
                    step.isBottleneck
                      ? 'text-rose-600 dark:text-rose-400'
                      : step.stepConversion >= 70
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                  "
                >
                  {{ step.stepConversion }}%
                </span>
              </button>

              <div
                v-if="index < funnelSteps.length - 1 && step.dropOffCount > 0"
                class="flex items-center justify-center py-0.5"
              >
                <span
                  class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium"
                  :class="
                    step.isBottleneck
                      ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                  "
                >
                  <UIcon name="i-lucide-arrow-down" class="size-3" />
                  {{ step.dropOffCount }} gugur
                </span>
              </div>
            </div>
          </div>

          <div class="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
            <p class="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Rata-rata Durasi per Tahap
            </p>
            <div v-if="dashboard.stage_durations.length" class="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              <div
                v-for="stage in dashboard.stage_durations.slice(0, 6)"
                :key="stage.key"
                class="rounded-lg border border-slate-200/80 px-2.5 py-2 dark:border-slate-800"
              >
                <p class="truncate text-xs text-slate-500 dark:text-slate-400">{{ stage.label }}</p>
                <p class="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {{ formatHours(stage.average_hours) }}
                </p>
              </div>
            </div>
            <p v-else class="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Durasi tahap akan tampil setelah perpindahan tahap baru tercatat.
            </p>
          </div>
        </article>
      </div>

      <!-- Row 3: Kelengkapan Dokumen & Performa Lowongan -->
      <div class="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <article class="ess-card p-5">
          <div class="rec-card-head">
            <div>
              <h2 class="rec-card-title">Progress Kelengkapan Dokumen</h2>
              <p class="rec-card-sub">
                Dihitung dari kandidat yang sudah mencapai masing-masing fase.
              </p>
            </div>
          </div>

          <div class="mt-4 space-y-4">
            <div v-for="phase in documentPhases" :key="phase.key" class="space-y-2">
              <div class="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                <UIcon :name="phase.icon" class="size-3.5" />
                <span>{{ phase.label }}</span>
              </div>
              <div class="space-y-1.5">
                <button
                  v-for="item in phase.items"
                  :key="item.key"
                  type="button"
                  class="grid w-full grid-cols-[1fr_100px_44px] items-center gap-3 rounded-lg border border-slate-200/70 px-3 py-2 text-left transition hover:border-blue-300 hover:bg-slate-50 dark:border-slate-800 dark:hover:border-blue-500/40 dark:hover:bg-slate-800/40"
                  @click="openPipeline()"
                >
                  <div class="min-w-0">
                    <p class="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {{ item.label }}
                    </p>
                    <p class="text-xs text-slate-500 dark:text-slate-400">
                      {{ item.complete }}/{{ item.eligible }} lengkap
                      <span v-if="item.missing"> • {{ item.missing }} kurang</span>
                    </p>
                  </div>
                  <div class="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      class="h-full rounded-full bg-blue-600"
                      :style="{ width: `${item.percentage}%` }"
                    />
                  </div>
                  <span class="text-right text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {{ item.percentage }}%
                  </span>
                </button>
              </div>
            </div>
          </div>
        </article>

        <article class="ess-card p-5">
          <div class="rec-card-head">
            <div>
              <h2 class="rec-card-title">Performa Lowongan</h2>
              <p class="rec-card-sub">Volume kandidat dan pemenuhan kebutuhan per posisi.</p>
            </div>
            <RouterLink
              :to="{ name: 'hr-recruitment-vacancies' }"
              class="ess-secondary-btn py-1.5 text-xs"
            >
              <span>Semua Lowongan</span>
              <UIcon name="i-lucide-arrow-right" class="size-3.5" />
            </RouterLink>
          </div>

          <div class="mt-4 overflow-x-auto">
            <table class="w-full text-left text-sm">
              <thead>
                <tr class="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th class="pb-2.5 pr-3">Lowongan</th>
                  <th class="pb-2.5 px-2 text-right">Kandidat</th>
                  <th class="pb-2.5 px-2 text-right">Aktif</th>
                  <th class="pb-2.5 px-2 text-right">Hired</th>
                  <th v-if="hasFulfillmentData" class="pb-2.5 pl-2 text-right">Pemenuhan</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                <tr
                  v-for="item in dashboard.vacancy_performance.slice(0, 7)"
                  :key="item.id"
                  class="cursor-pointer transition hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  @click="openPipeline({ vacancy_id: item.id })"
                >
                  <td class="py-2.5 pr-3">
                    <p class="font-medium text-slate-900 dark:text-slate-100">{{ item.title }}</p>
                    <p class="text-xs text-slate-500 dark:text-slate-400">
                      {{ [item.department, item.unit].filter(Boolean).join(' • ') || 'Umum' }}
                    </p>
                  </td>
                  <td class="px-2 py-2.5 text-right font-medium text-slate-700 dark:text-slate-200">
                    {{ item.candidates }}
                  </td>
                  <td class="px-2 py-2.5 text-right text-slate-600 dark:text-slate-300">
                    {{ item.active }}
                  </td>
                  <td class="px-2 py-2.5 text-right font-semibold text-emerald-600 dark:text-emerald-400">
                    {{ item.hired }}
                  </td>
                  <td v-if="hasFulfillmentData" class="py-2.5 pl-2 text-right">
                    <span v-if="item.fulfillment !== null" class="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {{ item.fulfillment }}%
                    </span>
                    <span v-else class="text-xs text-slate-400">-</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </article>
      </div>

      <!-- Row 4: Evaluasi Kandidat & Aspek Kompetensi -->
      <div class="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <article class="ess-card p-5">
          <div class="rec-card-head">
            <div>
              <h2 class="rec-card-title">Skor Individual Kandidat</h2>
              <p class="rec-card-sub">Rata-rata skor evaluasi wawancara user (maks. 36 poin).</p>
            </div>
            <span class="rec-badge rec-badge--blue">
              Rata-rata {{ dashboard.interview_quality.average_total_score }}/36
            </span>
          </div>

          <div class="mt-3 flex flex-wrap gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span class="rounded-lg bg-slate-100 px-2.5 py-1 dark:bg-slate-800">
              <strong>{{ dashboard.interview_quality.candidate_count }}</strong> kandidat
            </span>
            <span class="rounded-lg bg-slate-100 px-2.5 py-1 dark:bg-slate-800">
              <strong>{{ dashboard.interview_quality.interviewer_count }}</strong> pewawancara
            </span>
            <span class="rounded-lg bg-slate-100 px-2.5 py-1 dark:bg-slate-800">
              <strong>{{ dashboard.interview_quality.submitted }}/{{ dashboard.interview_quality.total }}</strong>
              evaluasi diisi
            </span>
          </div>

          <div v-if="sortedEvaluationCandidates.length" class="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            <button
              v-for="candidate in sortedEvaluationCandidates"
              :key="candidate.id"
              type="button"
              class="rec-list-row"
              @click="openPipeline({ candidate: candidate.id, status: 'interview_user' })"
            >
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {{ candidate.name }}
                </p>
                <p class="truncate text-xs text-slate-500 dark:text-slate-400">
                  {{ candidate.vacancy }} • {{ candidate.evaluation_count }} evaluasi
                </p>
              </div>
              <div class="flex shrink-0 items-center gap-2">
                <span class="text-sm font-semibold text-blue-700 dark:text-blue-400">
                  {{ candidate.average_score }}<span class="text-xs font-normal text-slate-400">/36</span>
                </span>
                <UIcon name="i-lucide-chevron-right" class="size-4 text-slate-400" />
              </div>
            </button>
          </div>
          <p v-else class="mt-4 text-xs text-slate-500 dark:text-slate-400">
            Belum ada evaluasi wawancara user yang diselesaikan pada filter ini.
          </p>
        </article>

        <article class="ess-card p-5">
          <div class="rec-card-head">
            <div>
              <h2 class="rec-card-title">Rata-rata Aspek Kompetensi</h2>
              <p class="rec-card-sub">Agregat nilai per aspek (maks. 4 poin) dari seluruh evaluasi.</p>
            </div>
          </div>

          <div v-if="interviewAspects.length" class="mt-4 space-y-2.5">
            <div
              v-for="aspect in interviewAspects"
              :key="aspect.key"
              class="grid grid-cols-[1fr_110px_48px] items-center gap-3 text-sm"
            >
              <span class="truncate text-slate-700 dark:text-slate-200">{{ aspect.label }}</span>
              <div class="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  class="h-full rounded-full bg-blue-600"
                  :style="{ width: `${(aspect.average / 4) * 100}%` }"
                />
              </div>
              <span class="text-right text-xs font-semibold text-slate-900 dark:text-slate-100">
                {{ aspect.average }}/4
              </span>
            </div>
          </div>
          <p v-else class="mt-4 text-xs text-slate-500 dark:text-slate-400">
            Belum ada evaluasi yang diselesaikan pada filter ini.
          </p>
        </article>
      </div>

      <!-- Row 5: Closing & Sumber Kandidat -->
      <div class="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <article class="ess-card p-5">
          <div class="rec-card-head">
            <div>
              <h2 class="rec-card-title">Offering, PKB &amp; Onboarding</h2>
              <p class="rec-card-sub">Progress kandidat setelah tahap seleksi selesai.</p>
            </div>
          </div>

          <div class="mt-4 space-y-2.5">
            <div class="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 p-3 dark:border-slate-800">
              <div class="flex items-center gap-3">
                <span class="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                  <UIcon name="i-lucide-file-signature" class="size-4" />
                </span>
                <div>
                  <p class="text-sm font-semibold text-slate-900 dark:text-slate-100">Offering Ditandatangani</p>
                  <p class="text-xs text-slate-500 dark:text-slate-400">
                    {{ dashboard.offering_onboarding.offering.signed }} dari
                    {{ dashboard.offering_onboarding.offering.eligible }} kandidat
                  </p>
                </div>
              </div>
              <strong class="text-base font-bold text-slate-900 dark:text-slate-100">
                {{ dashboard.offering_onboarding.offering.acceptance_rate }}%
              </strong>
            </div>

            <div class="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 p-3 dark:border-slate-800">
              <div class="flex items-center gap-3">
                <span class="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
                  <UIcon name="i-lucide-stamp" class="size-4" />
                </span>
                <div>
                  <p class="text-sm font-semibold text-slate-900 dark:text-slate-100">Persetujuan PKB</p>
                  <p class="text-xs text-slate-500 dark:text-slate-400">
                    {{ dashboard.offering_onboarding.pkb.signed }} signer selesai
                  </p>
                </div>
              </div>
              <strong class="text-sm font-semibold text-amber-600 dark:text-amber-400">
                {{ dashboard.offering_onboarding.pkb.pending }} pending
              </strong>
            </div>

            <div class="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 p-3 dark:border-slate-800">
              <div class="flex items-center gap-3">
                <span class="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                  <UIcon name="i-lucide-user-round-check" class="size-4" />
                </span>
                <div>
                  <p class="text-sm font-semibold text-slate-900 dark:text-slate-100">Onboarding Selesai</p>
                  <p class="text-xs text-slate-500 dark:text-slate-400">
                    {{ dashboard.offering_onboarding.onboarding.imported }} sudah diimpor ke data karyawan
                  </p>
                </div>
              </div>
              <strong class="text-base font-bold text-emerald-600 dark:text-emerald-400">
                {{ dashboard.offering_onboarding.onboarding.completed }}
              </strong>
            </div>
          </div>
        </article>

        <article class="ess-card p-5">
          <div class="rec-card-head">
            <div>
              <h2 class="rec-card-title">Sumber Kandidat</h2>
              <p class="rec-card-sub">Distribusi sumber pelamar pada periode terpilih.</p>
            </div>
          </div>

          <div v-if="topSources.length" class="mt-4 space-y-2.5">
            <div
              v-for="item in topSources"
              :key="item.source"
              class="grid grid-cols-[1fr_110px_40px] items-center gap-3"
            >
              <div class="min-w-0">
                <p class="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                  {{ item.source }}
                </p>
                <p class="text-xs text-slate-500 dark:text-slate-400">{{ item.hired }} hired</p>
              </div>
              <div class="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  class="h-full rounded-full bg-blue-600"
                  :style="{ width: `${(item.count / maxSourceCount) * 100}%` }"
                />
              </div>
              <span class="text-right text-sm font-semibold text-slate-900 dark:text-slate-100">
                {{ item.count }}
              </span>
            </div>
          </div>
          <p v-else class="mt-4 text-xs text-slate-500 dark:text-slate-400">
            Sumber kandidat belum tercatat.
          </p>
        </article>
      </div>

      <!-- Row 6: Tren Karyawan Baru & Kualifikasi CV -->
      <div class="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <article class="ess-card p-5 xl:col-span-7">
          <div class="rec-card-head">
            <div>
              <h2 class="rec-card-title">Karyawan Baru per Bulan</h2>
              <p class="rec-card-sub">Tren kandidat bergabung (Hired / Onboarding) 12 bulan terakhir.</p>
            </div>
            <span class="rec-badge">12 Bulan</span>
          </div>

          <div class="mt-4 flex h-44 items-end gap-2 border-b border-slate-200 pb-2 dark:border-slate-800">
            <div
              v-for="item in monthlyHiredTrend"
              :key="item.month_key"
              class="group relative flex flex-1 flex-col items-center gap-1"
            >
              <span class="text-xs font-medium text-slate-500 dark:text-slate-400">
                {{ item.karyawan_baru || '' }}
              </span>
              <div
                class="w-full max-w-[28px] rounded-t bg-blue-600 transition-colors group-hover:bg-blue-500"
                :style="{ height: `${Math.max(6, (item.karyawan_baru / maxMonthlyHired) * 124)}px` }"
              />
              <span class="text-xs text-slate-500 dark:text-slate-400">
                {{ item.month_label.split(' ')[0] }}
              </span>
              <div
                class="pointer-events-none absolute bottom-full z-20 mb-2 hidden w-36 rounded-lg bg-slate-900 p-2 text-xs text-white shadow-lg group-hover:block"
              >
                <div class="font-semibold">{{ item.month_label }}</div>
                <div class="text-blue-200">Karyawan Baru: {{ item.karyawan_baru }}</div>
              </div>
            </div>
          </div>
        </article>

        <article class="ess-card p-5 xl:col-span-5">
          <div class="rec-card-head">
            <div>
              <h2 class="rec-card-title">Kesesuaian Kriteria CV</h2>
              <p class="rec-card-sub">Rasio kualifikasi CV masuk dan sebaran status tahap.</p>
            </div>
          </div>

          <div class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div class="rounded-xl border border-slate-200/80 p-3 dark:border-slate-800">
              <p class="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                Rasio Kualifikasi CV
              </p>
              <div class="space-y-2">
                <div v-for="item in cvCriteriaMatch" :key="item.label" class="space-y-1">
                  <div class="flex justify-between text-xs font-medium">
                    <span class="flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                      <span class="size-2.5 rounded-full" :style="{ backgroundColor: item.color }" />
                      {{ item.label }}
                    </span>
                    <span class="font-semibold text-slate-900 dark:text-slate-100">{{ item.value }}</span>
                  </div>
                  <div class="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      class="h-full rounded-full"
                      :style="{
                        width: `${dashboard.summary.total_candidates ? (item.value / dashboard.summary.total_candidates) * 100 : 0}%`,
                        backgroundColor: item.color,
                      }"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div class="rounded-xl border border-slate-200/80 p-3 dark:border-slate-800">
              <p class="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                Sebaran Status Tahap
              </p>
              <div class="max-h-36 space-y-1 overflow-y-auto pr-1 text-xs">
                <div
                  v-for="stg in stageDistribution"
                  :key="stg.key"
                  class="flex items-center justify-between border-b border-slate-100 py-1 dark:border-slate-800"
                >
                  <span class="truncate text-slate-600 dark:text-slate-300" :title="stg.label">
                    {{ stg.label }}
                  </span>
                  <span class="ml-2 font-semibold text-slate-900 dark:text-slate-100">{{ stg.value }}</span>
                </div>
              </div>
            </div>
          </div>
        </article>
      </div>

      <!-- Row 7: Aktivitas Terbaru -->
      <article class="ess-card p-5">
        <div class="rec-card-head">
          <div>
            <h2 class="rec-card-title">Aktivitas Recruitment Terbaru</h2>
            <p class="rec-card-sub">
              Perubahan status dan tahap kandidat dalam periode filter.
            </p>
          </div>
        </div>

        <div v-if="meaningfulActivities.length" class="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
          <button
            v-for="item in meaningfulActivities"
            :key="item.id"
            type="button"
            class="rec-list-row"
            @click="openPipeline({ candidate: item.candidate_id })"
          >
            <div class="flex min-w-0 flex-1 items-start gap-2.5">
              <span class="mt-1.5 size-2 shrink-0 rounded-full bg-blue-600" />
              <div class="min-w-0">
                <p class="text-sm font-semibold text-slate-900 dark:text-slate-100">{{ item.actor }}</p>
                <p class="text-xs text-slate-600 dark:text-slate-300">{{ item.subject }}</p>
              </div>
            </div>
            <div class="flex shrink-0 items-center gap-2">
              <time class="text-xs text-slate-500 dark:text-slate-400">
                {{ formatDateTime(item.occurred_at) }}
              </time>
              <UIcon name="i-lucide-chevron-right" class="size-4 text-slate-400" />
            </div>
          </button>
        </div>
        <p v-else class="mt-4 text-xs text-slate-500 dark:text-slate-400">
          Belum ada perubahan status kandidat yang tercatat pada periode ini.
        </p>
      </article>
    </template>
  </section>
</template>

<style scoped>
.rec-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.rec-field-label {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: var(--hris-text-caption);
  font-weight: 600;
  color: var(--hris-muted);
}

.rec-kpi {
  display: flex;
  flex-direction: column;
  text-align: left;
  padding: 16px;
  border-radius: 14px;
  border: 1px solid var(--hris-border);
  background: var(--hris-surface);
  transition: border-color 150ms ease, background-color 150ms ease;
  cursor: pointer;
}

.rec-kpi:hover {
  border-color: #93c5fd;
}

.portal-dark .rec-kpi:hover {
  border-color: rgba(59, 130, 246, 0.45);
}

.rec-kpi-label {
  font-size: var(--hris-text-caption);
  font-weight: 600;
  color: var(--hris-muted);
}

.rec-kpi-value {
  font-size: var(--hris-text-metric);
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: -0.02em;
  color: var(--hris-text);
}

.rec-kpi-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 9px;
  flex-shrink: 0;
}

.rec-kpi-icon--blue {
  background: rgba(29, 78, 216, 0.1);
  color: #1d4ed8;
}

.rec-kpi-icon--emerald {
  background: rgba(5, 150, 105, 0.1);
  color: #059669;
}

.rec-kpi-icon--amber {
  background: rgba(217, 119, 6, 0.12);
  color: #d97706;
}

.rec-kpi-icon--slate {
  background: rgba(100, 116, 139, 0.1);
  color: #475569;
}

.portal-dark .rec-kpi-icon--blue {
  background: rgba(59, 130, 246, 0.18);
  color: #93c5fd;
}

.portal-dark .rec-kpi-icon--emerald {
  background: rgba(16, 185, 129, 0.18);
  color: #6ee7b7;
}

.portal-dark .rec-kpi-icon--amber {
  background: rgba(245, 158, 11, 0.18);
  color: #fcd34d;
}

.portal-dark .rec-kpi-icon--slate {
  background: rgba(148, 163, 184, 0.14);
  color: #cbd5e1;
}

.rec-card-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.rec-card-title {
  font-size: var(--hris-text-section-title);
  font-weight: 700;
  color: var(--hris-text);
  line-height: 1.3;
}

.rec-card-sub {
  margin-top: 2px;
  font-size: var(--hris-text-caption);
  color: var(--hris-muted);
}

.rec-badge {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: var(--hris-text-caption);
  font-weight: 600;
  background: var(--hris-surface-subtle);
  color: var(--hris-muted);
  border: 1px solid var(--hris-border);
}

.rec-badge--blue {
  background: rgba(29, 78, 216, 0.08);
  color: #1d4ed8;
  border-color: rgba(29, 78, 216, 0.2);
}

.rec-badge--danger {
  background: rgba(225, 29, 72, 0.08);
  color: #be123c;
  border-color: rgba(225, 29, 72, 0.2);
}

.portal-dark .rec-badge--blue {
  background: rgba(59, 130, 246, 0.15);
  color: #93c5fd;
  border-color: rgba(59, 130, 246, 0.3);
}

.portal-dark .rec-badge--danger {
  background: rgba(244, 63, 94, 0.15);
  color: #fda4af;
  border-color: rgba(244, 63, 94, 0.3);
}

.rec-list-row {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 4px;
  text-align: left;
  cursor: pointer;
  transition: background-color 140ms ease;
}

.rec-list-row:hover {
  background: var(--hris-surface-subtle);
}

.rec-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 36px 16px;
  text-align: center;
}
</style>
