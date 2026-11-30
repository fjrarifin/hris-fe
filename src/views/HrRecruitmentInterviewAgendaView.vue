<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getHrRecruitmentInterviewAgenda } from '../services/hrService'
import { apiError } from '../utils/formatters'

const route = useRoute()
const router = useRouter()
const loading = ref(false)
const errorMessage = ref('')
const agenda = ref({ items: [], summary: {} })
const selectedItem = ref(null)
const layout = ref(route.query.layout === 'list' ? 'list' : 'calendar')

const currentMonth = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
  .toISOString()
  .slice(0, 7)
const filters = reactive({
  month: String(route.query.month || currentMonth),
  type: String(route.query.type || ''),
  status: String(route.query.status || ''),
  search: String(route.query.search || ''),
})

const weekdays = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
const statusMeta = {
  upcoming: { label: 'Akan Datang', icon: 'i-lucide-clock-3' },
  overdue: { label: 'Belum Selesai', icon: 'i-lucide-circle-alert' },
  completed: { label: 'Selesai', icon: 'i-lucide-circle-check-big' },
}

function localDateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function agendaDateKey(value) {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(value))
}

const selectedMonthDate = computed(() => new Date(`${filters.month}-01T00:00:00`))
const monthLabel = computed(() =>
  new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(
    selectedMonthDate.value,
  ),
)

const calendarRange = computed(() => {
  const first = selectedMonthDate.value
  const start = new Date(first)
  start.setDate(1 - ((first.getDay() + 6) % 7))
  const end = new Date(start)
  end.setDate(start.getDate() + 41)
  return { start, end }
})

const calendarDays = computed(() => {
  const itemsByDate = new Map()
  for (const item of agenda.value.items || []) {
    const key = agendaDateKey(item.scheduled_at)
    if (!itemsByDate.has(key)) itemsByDate.set(key, [])
    itemsByDate.get(key).push(item)
  }

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(calendarRange.value.start)
    date.setDate(date.getDate() + index)
    const key = localDateKey(date)
    return {
      key,
      date,
      day: date.getDate(),
      currentMonth: date.getMonth() === selectedMonthDate.value.getMonth(),
      today: key === localDateKey(new Date()),
      items: itemsByDate.get(key) || [],
    }
  })
})

const groupedList = computed(() => {
  const groups = new Map()
  for (const item of agenda.value.items || []) {
    const key = agendaDateKey(item.scheduled_at)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(item)
  }
  return [...groups.entries()].map(([date, items]) => ({ date, items }))
})

const summary = computed(() => agenda.value.summary || {})

function monthRange() {
  const start = new Date(
    selectedMonthDate.value.getFullYear(),
    selectedMonthDate.value.getMonth(),
    1,
  )
  const end = new Date(
    selectedMonthDate.value.getFullYear(),
    selectedMonthDate.value.getMonth() + 1,
    0,
  )
  return { from: localDateKey(start), to: localDateKey(end) }
}

async function loadAgenda() {
  loading.value = true
  errorMessage.value = ''
  try {
    const range =
      layout.value === 'calendar'
        ? {
            from: localDateKey(calendarRange.value.start),
            to: localDateKey(calendarRange.value.end),
          }
        : monthRange()
    const response = await getHrRecruitmentInterviewAgenda({
      ...range,
      ...(filters.type && { type: filters.type }),
      ...(filters.status && { status: filters.status }),
      ...(filters.search.trim() && { search: filters.search.trim() }),
    })
    agenda.value = response.data
    const currentKey = selectedItem.value?.key
    selectedItem.value =
      response.data.items.find((item) => item.key === currentKey) ||
      response.data.items.find((item) => item.status === 'upcoming') ||
      response.data.items[0] ||
      null
    router.replace({
      query: {
        month: filters.month,
        layout: layout.value,
        ...(filters.type && { type: filters.type }),
        ...(filters.status && { status: filters.status }),
        ...(filters.search.trim() && { search: filters.search.trim() }),
      },
    })
  } catch (error) {
    errorMessage.value = apiError(error, 'Agenda interview gagal dimuat.')
  } finally {
    loading.value = false
  }
}

function changeMonth(offset) {
  const date = new Date(selectedMonthDate.value)
  date.setMonth(date.getMonth() + offset)
  filters.month = localDateKey(date).slice(0, 7)
}

function setLayout(value) {
  if (layout.value === value) return
  layout.value = value
  loadAgenda()
}

function resetFilters() {
  filters.type = ''
  filters.status = ''
  filters.search = ''
  loadAgenda()
}

function openCandidate(item = selectedItem.value) {
  if (!item) return
  router.push({
    name: 'hr-recruitment-candidates',
    query: { candidate: item.candidate_id, status: item.candidate_stage },
  })
}

function backToDashboard() {
  router.push({ name: 'hr-recruitment-dashboard', query: { month: filters.month } })
}

function formatDateTime(value) {
  if (!value) return '-'
  return (
    new Intl.DateTimeFormat('id-ID', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Jakarta',
    })
      .format(new Date(value))
      .replace(/ pukul /, ', ') + ' WIB'
  )
}

function formatTime(value) {
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  })
    .format(new Date(value))
    .replace('.', ':')
}

function formatGroupDate(value) {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${value}T00:00:00`))
}

function locationText(item) {
  return item.interview_mode === 'online'
    ? item.meet_link || 'Link meeting belum tersedia'
    : item.location || 'Lokasi belum ditentukan'
}

function statusPillClass(status) {
  if (status === 'completed') {
    return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
  }
  if (status === 'overdue') {
    return 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
  }
  return 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
}

watch(
  () => filters.month,
  (value, oldValue) => {
    if (value && value !== oldValue) loadAgenda()
  },
)
onMounted(loadAgenda)
</script>

<template>
  <section class="ess-page space-y-5">
    <header class="ess-header !mb-0">
      <div>
        <h1 class="ess-title">Agenda Interview</h1>
        <p class="ess-subtitle">
          Seluruh jadwal wawancara HR dan wawancara user dalam satu kalender operasional.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button type="button" class="ess-secondary-btn" @click="backToDashboard">
          <UIcon name="i-lucide-chart-no-axes-combined" class="size-4" />
          <span>Dashboard</span>
        </button>
        <button
          type="button"
          class="ess-primary-btn"
          :disabled="loading"
          @click="loadAgenda"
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
      <button type="button" class="ess-secondary-btn py-1 text-xs" @click="loadAgenda">
        Coba Lagi
      </button>
    </div>

    <!-- Summary Strip -->
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      <div class="ess-card flex items-center gap-3 p-4">
        <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300">
          <UIcon name="i-lucide-calendar-days" class="size-4" />
        </span>
        <div>
          <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Total Agenda</p>
          <p class="text-lg font-bold text-slate-900 dark:text-slate-100">{{ summary.total || 0 }}</p>
        </div>
      </div>

      <div class="ess-card flex items-center gap-3 p-4">
        <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
          <UIcon name="i-lucide-messages-square" class="size-4" />
        </span>
        <div>
          <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Interview HR</p>
          <p class="text-lg font-bold text-slate-900 dark:text-slate-100">{{ summary.hr || 0 }}</p>
        </div>
      </div>

      <div class="ess-card flex items-center gap-3 p-4">
        <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          <UIcon name="i-lucide-users-round" class="size-4" />
        </span>
        <div>
          <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Interview User</p>
          <p class="text-lg font-bold text-slate-900 dark:text-slate-100">{{ summary.user || 0 }}</p>
        </div>
      </div>

      <div class="ess-card flex items-center gap-3 p-4">
        <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
          <UIcon name="i-lucide-clock-3" class="size-4" />
        </span>
        <div>
          <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Akan Datang</p>
          <p class="text-lg font-bold text-slate-900 dark:text-slate-100">{{ summary.upcoming || 0 }}</p>
        </div>
      </div>

      <div class="ess-card flex items-center gap-3 p-4">
        <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
          <UIcon name="i-lucide-circle-check-big" class="size-4" />
        </span>
        <div>
          <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Sudah Selesai</p>
          <p class="text-lg font-bold text-slate-900 dark:text-slate-100">{{ summary.completed || 0 }}</p>
        </div>
      </div>
    </div>

    <!-- Main Agenda Card -->
    <article class="ess-card overflow-hidden">
      <!-- Toolbar -->
      <div class="grid grid-cols-1 gap-3 border-b border-slate-200 p-4 md:grid-cols-2 xl:grid-cols-[auto_1fr_170px_190px_auto] dark:border-slate-800">
        <div class="flex items-end gap-1.5">
          <button
            type="button"
            class="ess-secondary-btn px-2.5"
            aria-label="Bulan sebelumnya"
            @click="changeMonth(-1)"
          >
            <UIcon name="i-lucide-chevron-left" class="size-4" />
          </button>
          <label class="flex flex-col gap-1">
            <span class="text-xs font-semibold text-slate-500 dark:text-slate-400">Periode</span>
            <input v-model="filters.month" type="month" class="ess-input" />
          </label>
          <button
            type="button"
            class="ess-secondary-btn px-2.5"
            aria-label="Bulan berikutnya"
            @click="changeMonth(1)"
          >
            <UIcon name="i-lucide-chevron-right" class="size-4" />
          </button>
        </div>

        <label class="flex flex-col gap-1">
          <span class="text-xs font-semibold text-slate-500 dark:text-slate-400">Pencarian</span>
          <div class="relative">
            <UIcon
              name="i-lucide-search"
              class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
            />
            <input
              v-model="filters.search"
              type="search"
              placeholder="Cari kandidat, lowongan, PIC, lokasi..."
              class="ess-input pl-9"
              @keyup.enter="loadAgenda"
            />
          </div>
        </label>

        <label class="flex flex-col gap-1">
          <span class="text-xs font-semibold text-slate-500 dark:text-slate-400">Jenis</span>
          <select v-model="filters.type" class="ess-input" @change="loadAgenda">
            <option value="">Semua interview</option>
            <option value="hr">Wawancara HR</option>
            <option value="user">Wawancara User</option>
          </select>
        </label>

        <label class="flex flex-col gap-1">
          <span class="text-xs font-semibold text-slate-500 dark:text-slate-400">Status</span>
          <select v-model="filters.status" class="ess-input" @change="loadAgenda">
            <option value="">Semua status</option>
            <option value="upcoming">Akan datang</option>
            <option value="overdue">Belum ditandai selesai</option>
            <option value="completed">Selesai</option>
          </select>
        </label>

        <div class="flex items-end">
          <button type="button" class="ess-secondary-btn" @click="resetFilters">
            <UIcon name="i-lucide-rotate-ccw" class="size-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      <!-- Subheader + View Switcher -->
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/30">
        <div>
          <p class="text-sm font-semibold capitalize text-slate-900 dark:text-slate-100">
            {{ monthLabel }}
          </p>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            {{ summary.total || 0 }} agenda sesuai filter
          </p>
        </div>
        <div class="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition"
            :class="
              layout === 'calendar'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            "
            @click="setLayout('calendar')"
          >
            <UIcon name="i-lucide-calendar-days" class="size-3.5" />
            <span>Kalender</span>
          </button>
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition"
            :class="
              layout === 'list'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            "
            @click="setLayout('list')"
          >
            <UIcon name="i-lucide-list" class="size-3.5" />
            <span>Daftar</span>
          </button>
        </div>
      </div>

      <!-- Main + Detail Grid -->
      <div class="grid grid-cols-1 xl:grid-cols-[1fr_340px]">
        <div class="min-w-0 border-b border-slate-200 xl:border-b-0 xl:border-r dark:border-slate-800">
          <div
            v-if="loading && !agenda.items.length"
            class="flex flex-col items-center justify-center gap-2 py-20 text-slate-500"
          >
            <UIcon name="i-lucide-loader-circle" class="size-7 animate-spin text-blue-600" />
            <span class="text-xs">Memuat agenda...</span>
          </div>

          <template v-else-if="layout === 'calendar'">
            <div class="overflow-x-auto">
              <div class="min-w-[680px]">
                <div class="grid grid-cols-7 border-b border-slate-200 bg-slate-50/70 text-center text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-800/30 dark:text-slate-400">
                  <span v-for="day in weekdays" :key="day" class="py-2">{{ day }}</span>
                </div>
                <div class="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800">
                  <div
                    v-for="day in calendarDays"
                    :key="day.key"
                    class="min-h-[112px] p-1.5"
                    :class="!day.currentMonth && 'bg-slate-50/60 opacity-60 dark:bg-slate-900/40'"
                  >
                    <div class="mb-1 flex justify-end">
                      <span
                        class="inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold"
                        :class="
                          day.today
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-700 dark:text-slate-300'
                        "
                      >
                        {{ day.day }}
                      </span>
                    </div>
                    <div class="space-y-1">
                      <button
                        v-for="item in day.items.slice(0, 3)"
                        :key="item.key"
                        type="button"
                        class="flex w-full flex-col rounded-md border px-1.5 py-1 text-left text-xs transition"
                        :class="[
                          selectedItem?.key === item.key
                            ? 'border-blue-500 bg-blue-50 text-blue-900 dark:border-blue-400 dark:bg-blue-500/20 dark:text-blue-100'
                            : item.kind === 'hr'
                              ? 'border-indigo-200/80 bg-indigo-50/60 text-indigo-900 hover:border-indigo-400 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-200'
                              : 'border-slate-200 bg-white text-slate-800 hover:border-blue-300 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200',
                        ]"
                        @click="selectedItem = item"
                      >
                        <span class="truncate font-semibold">{{ item.candidate_name }}</span>
                        <span class="text-[11px] opacity-75">
                          {{ formatTime(item.scheduled_at) }} · {{ item.kind === 'hr' ? 'HR' : `User T${item.round}` }}
                        </span>
                      </button>
                      <button
                        v-if="day.items.length > 3"
                        type="button"
                        class="w-full rounded px-1.5 py-0.5 text-left text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                        @click="selectedItem = day.items[3]"
                      >
                        +{{ day.items.length - 3 }} lainnya
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </template>

          <template v-else>
            <div v-if="groupedList.length" class="divide-y divide-slate-200 dark:divide-slate-800">
              <section v-for="group in groupedList" :key="group.date" class="p-4">
                <div class="mb-2.5 flex items-center gap-2.5">
                  <span class="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-sm font-bold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                    {{ new Date(`${group.date}T00:00:00`).getDate() }}
                  </span>
                  <div>
                    <p class="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {{ formatGroupDate(group.date) }}
                    </p>
                    <p class="text-xs text-slate-500 dark:text-slate-400">
                      {{ group.items.length }} agenda
                    </p>
                  </div>
                </div>

                <div class="space-y-2">
                  <button
                    v-for="item in group.items"
                    :key="item.key"
                    type="button"
                    class="flex w-full flex-wrap items-center gap-3 rounded-xl border p-3 text-left transition"
                    :class="
                      selectedItem?.key === item.key
                        ? 'border-blue-500 bg-blue-50/60 dark:border-blue-400 dark:bg-blue-500/10'
                        : 'border-slate-200/80 hover:border-blue-300 dark:border-slate-800 dark:hover:border-blue-500/40'
                    "
                    @click="selectedItem = item"
                  >
                    <div class="w-16 shrink-0">
                      <p class="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {{ formatTime(item.scheduled_at) }}
                      </p>
                      <p class="text-xs text-slate-400">WIB</p>
                    </div>
                    <div class="min-w-0 flex-1">
                      <p class="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {{ item.candidate_name }}
                      </p>
                      <p class="truncate text-xs text-slate-500 dark:text-slate-400">
                        {{ item.vacancy }} · {{ item.label }}
                      </p>
                      <p class="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                        {{ item.interview_mode }} · {{ locationText(item) }}
                      </p>
                    </div>
                    <span
                      class="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium"
                      :class="statusPillClass(item.status)"
                    >
                      <UIcon :name="statusMeta[item.status].icon" class="size-3" />
                      {{ statusMeta[item.status].label }}
                    </span>
                  </button>
                </div>
              </section>
            </div>
            <div v-else class="flex flex-col items-center justify-center gap-2 py-16 text-center">
              <UIcon name="i-lucide-calendar-x-2" class="size-9 text-slate-400" />
              <p class="text-sm font-semibold text-slate-900 dark:text-slate-100">Tidak ada agenda</p>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                Tidak ditemukan jadwal interview pada periode dan filter ini.
              </p>
            </div>
          </template>
        </div>

        <!-- Detail Sidebar -->
        <aside class="p-4">
          <template v-if="selectedItem">
            <div class="flex items-start justify-between gap-2">
              <div>
                <p class="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Detail Agenda
                </p>
                <h2 class="mt-0.5 text-base font-bold text-slate-900 dark:text-slate-100">
                  {{ selectedItem.label }}
                </h2>
              </div>
              <span
                class="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium"
                :class="statusPillClass(selectedItem.status)"
              >
                {{ statusMeta[selectedItem.status].label }}
              </span>
            </div>

            <div class="mt-4 flex items-center gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
              <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                {{
                  selectedItem.candidate_name
                    .split(' ')
                    .map((part) => part[0])
                    .join('')
                    .slice(0, 2)
                }}
              </span>
              <div class="min-w-0">
                <p class="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {{ selectedItem.candidate_name }}
                </p>
                <p class="truncate text-xs text-slate-500 dark:text-slate-400">
                  {{ selectedItem.vacancy }}
                </p>
              </div>
            </div>

            <dl class="mt-4 space-y-3 text-xs">
              <div>
                <dt class="font-semibold text-slate-500 dark:text-slate-400">Jadwal</dt>
                <dd class="mt-0.5 text-sm text-slate-900 dark:text-slate-100">
                  {{ formatDateTime(selectedItem.scheduled_at) }}
                </dd>
              </div>
              <div>
                <dt class="font-semibold text-slate-500 dark:text-slate-400">Tipe &amp; Lokasi</dt>
                <dd class="mt-0.5 space-y-0.5 text-slate-700 dark:text-slate-200">
                  <p class="font-medium capitalize">{{ selectedItem.interview_mode }}</p>
                  <a
                    v-if="selectedItem.interview_mode === 'online' && selectedItem.meet_link"
                    :href="selectedItem.meet_link"
                    target="_blank"
                    class="block break-all text-blue-600 hover:underline dark:text-blue-400"
                  >
                    {{ selectedItem.meet_link }}
                  </a>
                  <p v-else>{{ selectedItem.location || '-' }}</p>
                </dd>
              </div>
              <div>
                <dt class="font-semibold text-slate-500 dark:text-slate-400">Pewawancara</dt>
                <dd class="mt-0.5 text-slate-700 dark:text-slate-200">
                  {{ selectedItem.interviewers.join(', ') || selectedItem.pic || '-' }}
                </dd>
              </div>
              <div>
                <dt class="font-semibold text-slate-500 dark:text-slate-400">PIC Recruitment</dt>
                <dd class="mt-0.5 text-slate-700 dark:text-slate-200">{{ selectedItem.pic || '-' }}</dd>
              </div>
              <div>
                <dt class="font-semibold text-slate-500 dark:text-slate-400">Organisasi</dt>
                <dd class="mt-0.5 text-slate-700 dark:text-slate-200">
                  {{ [selectedItem.department, selectedItem.unit].filter(Boolean).join(' · ') || '-' }}
                </dd>
              </div>
              <div>
                <dt class="font-semibold text-slate-500 dark:text-slate-400">Kontak Kandidat</dt>
                <dd class="mt-0.5 space-y-0.5 text-slate-700 dark:text-slate-200">
                  <p>{{ selectedItem.candidate_email || '-' }}</p>
                  <p>{{ selectedItem.candidate_phone || '-' }}</p>
                </dd>
              </div>
              <div>
                <dt class="font-semibold text-slate-500 dark:text-slate-400">Notifikasi</dt>
                <dd class="mt-0.5 space-y-0.5 text-slate-700 dark:text-slate-200">
                  <p>Email: {{ selectedItem.email_sent_at ? 'Terkirim' : 'Belum dikirim' }}</p>
                  <p>WhatsApp: {{ selectedItem.wa_sent_at ? 'Terkirim' : 'Belum dikirim' }}</p>
                  <p>
                    Google Calendar:
                    <a
                      v-if="selectedItem.gcal_event_link"
                      :href="selectedItem.gcal_event_link"
                      target="_blank"
                      class="text-blue-600 hover:underline dark:text-blue-400"
                    >
                      Tersinkron (Buka Event)
                    </a>
                    <template v-else-if="selectedItem.gcal_event_id">Tersinkron</template>
                    <template v-else>Belum tersinkron</template>
                  </p>
                </dd>
              </div>
              <div v-if="selectedItem.completed_at">
                <dt class="font-semibold text-slate-500 dark:text-slate-400">Selesai</dt>
                <dd class="mt-0.5 text-slate-700 dark:text-slate-200">
                  {{ formatDateTime(selectedItem.completed_at) }}
                </dd>
              </div>
            </dl>

            <button
              type="button"
              class="ess-primary-btn mt-5 w-full justify-center"
              @click="openCandidate()"
            >
              <UIcon name="i-lucide-arrow-up-right" class="size-4" />
              <span>Buka Detail Kandidat</span>
            </button>
          </template>

          <div v-else class="flex flex-col items-center justify-center gap-2 py-16 text-center">
            <UIcon name="i-lucide-calendar-search" class="size-8 text-slate-400" />
            <p class="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Pilih salah satu agenda
            </p>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              Detail jadwal akan ditampilkan di sini.
            </p>
          </div>
        </aside>
      </div>
    </article>
  </section>
</template>
