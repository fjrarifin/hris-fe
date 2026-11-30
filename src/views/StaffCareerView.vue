<script setup>
import { computed, onMounted, ref } from 'vue'
import { getStaffCareerTimeline } from '../services/staffService'
import { apiError, formatDate } from '../utils/formatters'

const loading = ref(true)
const errorMessage = ref('')
const data = ref(null)
const activeFilter = ref('all')

const filters = [
  { value: 'all', label: 'Semua' },
  { value: 'contract', label: 'Kontrak' },
  { value: 'mutation', label: 'Jabatan & Mutasi' },
  { value: 'performance', label: 'Evaluasi KPI' },
  { value: 'join', label: 'Onboarding' },
]

const filteredTimeline = computed(() => {
  const items = data.value?.timeline || []
  if (activeFilter.value === 'all') return items
  return items.filter((item) => item.type === activeFilter.value)
})

function eventIcon(type) {
  switch (type) {
    case 'join':
      return 'i-lucide-flag'
    case 'contract':
      return 'i-lucide-file-signature'
    case 'mutation':
      return 'i-lucide-briefcase'
    case 'performance':
      return 'i-lucide-award'
    default:
      return 'i-lucide-circle-dot'
  }
}

async function load() {
  loading.value = true
  errorMessage.value = ''
  try {
    data.value = (await getStaffCareerTimeline()).data
  } catch (error) {
    errorMessage.value = apiError(error, 'Gagal memuat riwayat karir Anda.')
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <section class="ess-page space-y-5">
    <AlertToastBridge :error="errorMessage" />

    <!-- Header -->
    <header class="ess-header !mb-0">
      <div>
        <h1 class="ess-title">Riwayat Karir</h1>
        <p class="ess-subtitle">
          Linimasa perjalanan karir Anda mulai dari bergabung, kontrak kerja, perubahan jabatan,
          hingga evaluasi KPI.
        </p>
      </div>
    </header>

    <!-- Loading -->
    <div v-if="loading" class="ess-card py-16 text-center">
      <UIcon name="i-lucide-loader-circle" class="mx-auto size-7 animate-spin text-blue-600" />
      <p class="mt-3 text-sm text-slate-500 dark:text-slate-400">Memuat riwayat karir...</p>
    </div>

    <template v-else-if="data">
      <!-- Focal Current Position Card -->
      <div class="ess-focal-card p-5 text-white">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div class="space-y-1">
            <span class="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold text-blue-50">
              <UIcon name="i-lucide-briefcase" class="size-3" />
              <span>{{ data.employee.status || 'Aktif' }}</span>
            </span>
            <h2 class="text-xl font-bold tracking-tight sm:text-2xl">
              {{ data.employee.position || '-' }}
            </h2>
            <p class="text-xs text-blue-100/90 sm:text-sm">
              {{ data.employee.department || '-' }}
            </p>
          </div>

          <div class="rounded-xl bg-white/12 px-4 py-3 sm:text-right">
            <p class="text-xs text-blue-100/85">Masa Kerja</p>
            <p class="mt-0.5 text-lg font-bold">{{ data.summary.tenure_label }}</p>
            <p class="text-xs text-blue-100/80">
              Sejak {{ data.employee.join_date ? formatDate(data.employee.join_date) : '-' }}
            </p>
          </div>
        </div>
      </div>

      <!-- Compact 3-Column Metrics Strip -->
      <div class="grid grid-cols-3 gap-2.5 sm:gap-4">
        <div class="ess-card p-3.5 sm:p-4">
          <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Kontrak</p>
          <p class="mt-1 text-xl font-bold text-slate-900 sm:text-2xl dark:text-slate-100">
            {{ data.summary.contracts_count }}
          </p>
          <p class="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">Riwayat tercatat</p>
        </div>

        <div class="ess-card p-3.5 sm:p-4">
          <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Rata-rata KPI</p>
          <p class="mt-1 text-xl font-bold text-blue-600 sm:text-2xl dark:text-blue-400">
            {{ data.summary.average_kpi_score !== null ? data.summary.average_kpi_score : '-' }}
          </p>
          <p class="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
            {{ data.summary.reviews_count }} evaluasi
          </p>
        </div>

        <div class="ess-card p-3.5 sm:p-4">
          <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Total Catatan</p>
          <p class="mt-1 text-xl font-bold text-slate-900 sm:text-2xl dark:text-slate-100">
            {{ data.timeline?.length || 0 }}
          </p>
          <p class="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">Peristiwa karir</p>
        </div>
      </div>

      <!-- Career Timeline Card -->
      <article class="ess-card overflow-hidden">
        <div class="space-y-3 border-b border-slate-200 p-4 sm:flex sm:items-center sm:justify-between sm:space-y-0 sm:px-5 dark:border-slate-800">
          <h2 class="text-base font-bold text-slate-900 dark:text-slate-100">
            Linimasa Perjalanan Karir
          </h2>

          <div class="flex gap-1.5 overflow-x-auto pb-0.5">
            <button
              v-for="item in filters"
              :key="item.value"
              type="button"
              class="shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold transition"
              :class="
                activeFilter === item.value
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
              "
              @click="activeFilter = item.value"
            >
              {{ item.label }}
            </button>
          </div>
        </div>

        <div v-if="!filteredTimeline.length" class="px-4 py-14 text-center">
          <UIcon name="i-lucide-milestone" class="mx-auto size-9 text-slate-300 dark:text-slate-600" />
          <p class="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
            Belum ada catatan pada kategori ini
          </p>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Pilih kategori lain untuk melihat riwayat karir Anda.
          </p>
        </div>

        <div v-else class="p-4 sm:p-6">
          <ol class="relative space-y-4 border-s-2 border-slate-200 ps-6 dark:border-slate-800">
            <li v-for="event in filteredTimeline" :key="event.id" class="relative">
              <span
                class="absolute -start-[35px] top-1 flex size-7 items-center justify-center rounded-full border-2 border-white bg-blue-50 text-blue-600 dark:border-slate-900 dark:bg-blue-500/20 dark:text-blue-300"
              >
                <UIcon :name="eventIcon(event.type)" class="size-3.5" />
              </span>

              <div class="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 sm:p-4 dark:border-slate-800 dark:bg-slate-800/30">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {{ formatDate(event.date) }}
                  </span>
                  <UBadge :color="event.color || 'neutral'" variant="soft" size="xs">
                    {{ event.badge }}
                  </UBadge>
                </div>

                <h3 class="mt-1.5 text-sm font-bold text-slate-900 dark:text-slate-100">
                  {{ event.title }}
                </h3>
                <p v-if="event.subtitle" class="mt-0.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
                  {{ event.subtitle }}
                </p>
                <p v-if="event.description" class="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {{ event.description }}
                </p>
              </div>
            </li>
          </ol>
        </div>
      </article>
    </template>
  </section>
</template>
