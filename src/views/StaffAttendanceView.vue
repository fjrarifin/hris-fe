<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { getStaffAttendance } from '../services/staffService'
import { apiError, formatDate } from '../utils/formatters'

const route = useRoute()
const attendance = ref({
  employee: {},
  filters: {},
  summary: {},
  records: [],
})
const filters = reactive({
  start_date: typeof route.query.start_date === 'string' ? route.query.start_date : '',
  end_date: typeof route.query.end_date === 'string' ? route.query.end_date : '',
})
const loading = ref(true)
const errorMessage = ref('')
const activePreset = ref('period')
const calendarMonth = ref(monthKeyFromDate(new Date()))
const weekDays = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']

function applyPreset(preset) {
  activePreset.value = preset
  if (preset === 'custom') return

  const today = new Date()
  if (preset === 'period') {
    filters.start_date = ''
    filters.end_date = ''
    load()
    return
  }

  if (preset === '7d') {
    const start = new Date(today)
    start.setDate(today.getDate() - 6)
    filters.start_date = dateKeyFromDate(start)
    filters.end_date = dateKeyFromDate(today)
    load()
    return
  }

  if (preset === 'month') {
    const start = new Date(today.getFullYear(), today.getMonth(), 1)
    filters.start_date = dateKeyFromDate(start)
    filters.end_date = dateKeyFromDate(today)
    load()
  }
}

const recordsByDate = computed(
  () => new Map(attendance.value.records.map((record) => [record.date, record])),
)

const calendarTitle = computed(() =>
  new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(
    monthStartFromKey(calendarMonth.value),
  ),
)

const calendarAttendanceCount = computed(
  () => calendarDays.value.filter((day) => day.record?.has_scan).length,
)

const calendarApprovedAbsenceCount = computed(
  () => calendarDays.value.filter((day) => isApprovedAbsence(day.record)).length,
)

const calendarDays = computed(() => {
  const start = monthStartFromKey(calendarMonth.value)
  const year = start.getFullYear()
  const month = start.getMonth()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const leadingDays = start.getDay()
  const days = []

  for (let index = 0; index < leadingDays; index += 1) {
    days.push({ key: `leading-${index}`, inMonth: false })
  }

  for (let date = 1; date <= daysInMonth; date += 1) {
    const current = new Date(year, month, date)
    const key = dateKeyFromDate(current)

    days.push({
      key,
      date,
      inMonth: true,
      isToday: key === dateKeyFromDate(new Date()),
      isInFilterRange: isDateInFilterRange(key),
      record: recordsByDate.value.get(key),
    })
  }

  while (days.length % 7 !== 0) {
    days.push({ key: `trailing-${days.length}`, inMonth: false })
  }

  return days
})

function dateKeyFromDate(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function monthKeyFromDate(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')

  return `${year}-${month}`
}

function monthStartFromKey(value) {
  const [year, month] = value.split('-').map(Number)

  return new Date(year, month - 1, 1)
}

function preferredCalendarMonth(periodFilters) {
  const today = dateKeyFromDate(new Date())
  const start = periodFilters.start_date
  const end = periodFilters.end_date

  if (start && end && start <= today && today <= end) {
    return today.slice(0, 7)
  }

  return (start || end || today).slice(0, 7)
}

function isDateInFilterRange(date) {
  const start = filters.start_date
  const end = filters.end_date

  if (start && date < start) {
    return false
  }

  if (end && date > end) {
    return false
  }

  return true
}

function formatTime(value) {
  return value ? `${value.slice(0, 5)} WIB` : '-'
}

function formatShortTime(value) {
  return value ? value.slice(0, 5) : '--:--'
}

function recordDayNumber(dateStr) {
  if (!dateStr) return '-'
  return String(Number(dateStr.slice(8, 10)))
}

function recordMonthShort(dateStr) {
  if (!dateStr) return ''
  const date = new Date(`${dateStr}T00:00:00`)
  return new Intl.DateTimeFormat('id-ID', { month: 'short' }).format(date).replace('.', '')
}

function attendanceShortCode(record) {
  const status = normalizedStatus(record)
  if (status === 'public_holiday' || status === 'ph') return 'PH'
  if (status === 'extra_off' || status === 'eo') return 'EO'
  if (status === 'leave' || status === 'cuti') return 'C'
  return record?.is_complete ? 'H' : '!'
}

function attendanceCodeBadgeClass(record) {
  const status = normalizedStatus(record)
  if (status === 'public_holiday' || status === 'ph' || status === 'extra_off' || status === 'eo') {
    return 'bg-sky-50 text-sky-700 ring-1 ring-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:ring-sky-800/60'
  }
  if (status === 'leave' || status === 'cuti') {
    return 'bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800/60'
  }
  if (record?.is_complete) {
    return 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800/60'
  }
  return 'bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800/60'
}

function normalizedStatus(record) {
  return record?.status?.toLowerCase?.() || ''
}

function isApprovedAbsence(record) {
  return (
    record?.attendance_source === 'approved_absence' ||
    ['leave', 'cuti', 'public_holiday', 'ph', 'extra_off', 'eo'].includes(normalizedStatus(record))
  )
}

function attendanceStatusLabel(record) {
  if (!record) {
    return '-'
  }

  const status = normalizedStatus(record)

  if (status === 'public_holiday' || status === 'ph') return 'PH'
  if (status === 'extra_off' || status === 'eo') return 'Extra Off'
  if (status === 'leave' || status === 'cuti') return record.status_label || 'Cuti'

  return record.is_complete ? 'Lengkap' : 'Belum Lengkap'
}

function attendanceStatusColor(record) {
  const status = normalizedStatus(record)

  if (status === 'public_holiday' || status === 'ph') return 'info'
  if (status === 'extra_off' || status === 'eo') return 'info'
  if (status === 'leave' || status === 'cuti') return 'warning'

  return record?.is_complete ? 'success' : 'warning'
}

function calendarStatusClass(record) {
  const status = normalizedStatus(record)

  if (status === 'public_holiday' || status === 'ph') {
    return 'border-blue-700 bg-blue-600 text-white dark:border-blue-400/60 dark:bg-blue-500 dark:text-white'
  }

  if (status === 'extra_off' || status === 'eo') {
    return 'border-cyan-700 bg-cyan-600 text-white dark:border-cyan-400/60 dark:bg-cyan-500 dark:text-white'
  }

  if (status === 'leave' || status === 'cuti') {
    return 'border-amber-700 bg-amber-500 text-slate-950 dark:border-amber-300/70 dark:bg-amber-400 dark:text-slate-950'
  }

  if (record?.is_complete) {
    return 'border-emerald-700 bg-emerald-600 text-white dark:border-emerald-400/60 dark:bg-emerald-500 dark:text-white'
  }

  return 'border-amber-700 bg-amber-500 text-slate-950 dark:border-amber-300/70 dark:bg-amber-400 dark:text-slate-950'
}

function calendarApprovedAbsenceClass(record) {
  const status = normalizedStatus(record)

  if (status === 'leave' || status === 'cuti') {
    return 'border border-amber-700 bg-amber-500 text-slate-950 dark:border-amber-300/70 dark:bg-amber-400 dark:text-slate-950'
  }

  if (status === 'extra_off' || status === 'eo') {
    return 'border border-cyan-700 bg-cyan-600 text-white dark:border-cyan-400/60 dark:bg-cyan-500 dark:text-white'
  }

  return 'border border-blue-700 bg-blue-600 text-white dark:border-blue-400/60 dark:bg-blue-500 dark:text-white'
}

function calendarScanClass(type) {
  if (type === 'in') {
    return 'border border-emerald-700 bg-emerald-600 text-white dark:border-emerald-400/60 dark:bg-emerald-500 dark:text-white'
  }

  if (type === 'out') {
    return 'border border-blue-700 bg-blue-600 text-white dark:border-blue-400/60 dark:bg-blue-500 dark:text-white'
  }

  return 'border border-slate-700 bg-slate-600 text-white dark:border-slate-500 dark:bg-slate-600 dark:text-white'
}

function changeCalendarMonth(offset) {
  const current = monthStartFromKey(calendarMonth.value)
  current.setMonth(current.getMonth() + offset)
  calendarMonth.value = monthKeyFromDate(current)
}

async function load() {
  loading.value = true
  errorMessage.value = ''

  try {
    const { data } = await getStaffAttendance({
      start_date: filters.start_date || undefined,
      end_date: filters.end_date || undefined,
    })

    attendance.value = data
    filters.start_date = data.filters.start_date
    filters.end_date = data.filters.end_date
    calendarMonth.value = preferredCalendarMonth(data.filters)
  } catch (error) {
    errorMessage.value = apiError(error, 'Riwayat absensi tidak dapat dimuat.')
  } finally {
    loading.value = false
  }
}

async function resetFilters() {
  filters.start_date = ''
  filters.end_date = ''
  await load()
}

watch(
  () => route.fullPath,
  async () => {
    const startDate = typeof route.query.start_date === 'string' ? route.query.start_date : ''
    const endDate = typeof route.query.end_date === 'string' ? route.query.end_date : ''

    if (!startDate && !endDate) {
      return
    }

    filters.start_date = startDate || endDate
    filters.end_date = endDate || startDate
    await load()
  },
)

onMounted(load)
</script>

<template>
  <section class="ess-page space-y-5">
    <header class="ess-header">
      <div>
        <h2 class="ess-title">Absensi Saya</h2>
        <p class="ess-subtitle">
          Jam masuk dari scan pertama dan jam pulang dari scan terakhir setiap tanggal.
        </p>
      </div>
    </header>

    <UAlert
      v-if="!loading && !attendance.employee.pin"
      color="warning"
      variant="subtle"
      title="PIN absensi belum tersedia"
      description="Hubungi HR agar PIN mesin absensi terhubung ke data karyawan Anda."
    />

    <AlertToastBridge :error="errorMessage" />

    <!-- Quick Period Chips + Collapsible Custom Date Picker -->
    <div class="space-y-3">
      <div class="flex flex-wrap gap-2">
        <button
          type="button"
          :class="['ess-chip', activePreset === 'period' && 'ess-chip--active']"
          @click="applyPreset('period')"
        >
          Periode 25 - 24
        </button>
        <button
          type="button"
          :class="['ess-chip', activePreset === '7d' && 'ess-chip--active']"
          @click="applyPreset('7d')"
        >
          7 Hari Terakhir
        </button>
        <button
          type="button"
          :class="['ess-chip', activePreset === 'month' && 'ess-chip--active']"
          @click="applyPreset('month')"
        >
          Bulan Ini
        </button>
        <button
          type="button"
          :class="['ess-chip', activePreset === 'custom' && 'ess-chip--active']"
          @click="applyPreset('custom')"
        >
          Kustom
        </button>
      </div>

      <form
        v-if="activePreset === 'custom'"
        class="ess-card grid grid-cols-2 gap-3 p-4 sm:flex sm:items-end"
        @submit.prevent="load"
      >
        <label class="min-w-0 text-xs font-semibold text-muted">
          Tanggal Mulai
          <input v-model="filters.start_date" type="date" class="ess-input mt-1.5" />
        </label>
        <label class="min-w-0 text-xs font-semibold text-muted">
          Tanggal Selesai
          <input v-model="filters.end_date" type="date" class="ess-input mt-1.5" />
        </label>
        <div class="col-span-2 flex gap-2 sm:col-span-1">
          <button type="submit" class="ess-primary-btn" :disabled="loading">Tampilkan</button>
          <button type="button" class="ess-secondary-btn" @click="resetFilters">Reset</button>
        </div>
      </form>
    </div>

    <!-- 3-Column Summary Strip -->
    <div class="ess-balance-strip">
      <div class="ess-balance-cell">
        <p class="ess-balance-value ess-balance-value--brand">
          {{ attendance.summary.attendance_days || 0 }}
        </p>
        <p class="ess-balance-label">Hari Tercatat</p>
      </div>
      <div class="ess-balance-cell">
        <p class="ess-balance-value">{{ attendance.summary.complete_days || 0 }}</p>
        <p class="ess-balance-label">Scan Lengkap</p>
      </div>
      <div class="ess-balance-cell">
        <p class="ess-balance-value">{{ attendance.summary.incomplete_days || 0 }}</p>
        <p class="ess-balance-label">Belum Lengkap</p>
      </div>
    </div>

    <!-- Mobile Attendance Log (mirrors hris-mobile /tabs/attendance) -->
    <section class="lg:hidden">
      <div class="mb-2.5 flex items-center justify-between gap-2">
        <h3 class="text-sm font-bold text-highlighted">Riwayat Kehadiran</h3>
        <span v-if="filters.start_date && filters.end_date" class="text-[11px] text-muted">
          {{ formatDate(filters.start_date) }} - {{ formatDate(filters.end_date) }}
        </span>
      </div>

      <div class="ess-grouped-list">
        <div v-if="loading" class="px-4 py-10 text-center text-sm text-muted">
          Memuat data kehadiran...
        </div>
        <div
          v-else-if="!attendance.records.length"
          class="px-4 py-10 text-center text-sm text-muted"
        >
          Tidak ada data kehadiran pada periode ini.
        </div>
        <article
          v-else
          v-for="record in attendance.records"
          :key="`mob-${record.date}`"
          class="ess-grouped-item flex items-center gap-3.5 !px-3.5 !py-3"
        >
          <div
            class="flex w-11 shrink-0 flex-col items-center justify-center rounded-xl border border-default bg-elevated py-1.5 text-center"
          >
            <strong class="text-base font-bold leading-none tabular-nums text-highlighted">
              {{ recordDayNumber(record.date) }}
            </strong>
            <span class="mt-1 text-[10px] font-semibold uppercase text-muted">
              {{ recordMonthShort(record.date) }}
            </span>
          </div>

          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
              <span class="inline-flex items-baseline gap-1">
                <small class="text-[11px] text-muted">Masuk</small>
                <strong class="font-bold tabular-nums text-highlighted">
                  {{ formatShortTime(record.scan_in) }}
                </strong>
              </span>
              <span class="text-muted" aria-hidden="true">·</span>
              <span class="inline-flex items-baseline gap-1">
                <small class="text-[11px] text-muted">Pulang</small>
                <strong class="font-bold tabular-nums text-highlighted">
                  {{ formatShortTime(record.scan_out) }}
                </strong>
              </span>
            </div>

            <p class="mt-1 truncate text-[11px] text-muted">
              {{ attendanceStatusLabel(record) }}
              <span v-if="record.schedule_code"> · Jadwal {{ record.schedule_code }}</span>
              <span v-else-if="record.total_scans"> · {{ record.total_scans }} scan</span>
            </p>

            <p
              v-if="record.is_corrected"
              class="mt-1 text-[11px] font-medium text-blue-700 dark:text-blue-400"
            >
              Koreksi HRD: {{ record.correction_notes || 'Diperbaiki oleh HRD' }}
            </p>
          </div>

          <span
            class="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold"
            :class="attendanceCodeBadgeClass(record)"
          >
            {{ attendanceShortCode(record) }}
          </span>
        </article>
      </div>
    </section>

    <!-- Desktop Calendar & Table (untouched on lg+) -->
    <div class="hidden space-y-5 lg:block">
      <UCard>
        <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p class="text-sm text-muted">Kalender Absensi</p>
            <h3 class="mt-1 text-xl font-semibold capitalize text-highlighted">
              {{ calendarTitle }}
            </h3>
            <p class="mt-1 text-sm text-muted">
              {{ calendarAttendanceCount }} hari memiliki data scan,
              {{ calendarApprovedAbsenceCount }} hari approved CUTI/PH/EO.
            </p>
          </div>
          <div class="flex items-center gap-2">
            <UButton
              type="button"
              color="neutral"
              variant="soft"
              icon="i-lucide-chevron-left"
              aria-label="Bulan sebelumnya"
              @click="changeCalendarMonth(-1)"
            />
            <UButton
              type="button"
              color="neutral"
              variant="soft"
              icon="i-lucide-chevron-right"
              aria-label="Bulan berikutnya"
              @click="changeCalendarMonth(1)"
            />
          </div>
        </div>

        <div v-if="loading" class="py-8 text-center text-sm text-muted">
          Memuat kalender absensi...
        </div>
        <div v-else class="mt-5 overflow-x-auto">
          <div class="min-w-[760px] overflow-hidden rounded-lg border border-default">
            <div class="grid grid-cols-7 border-b border-default bg-muted/50">
              <div
                v-for="day in weekDays"
                :key="day"
                class="border-r border-default px-3 py-2 text-center text-xs font-semibold text-muted last:border-r-0"
              >
                {{ day }}
              </div>
            </div>

            <div class="grid grid-cols-7 bg-default">
              <div
                v-for="day in calendarDays"
                :key="day.key"
                class="min-h-28 border-r border-b border-default p-2 last:border-r-0"
                :class="[
                  day.inMonth ? 'bg-default' : 'bg-muted/30',
                  day.isToday ? 'ring-2 ring-primary ring-inset' : '',
                  day.inMonth && !day.isInFilterRange ? 'text-dimmed' : '',
                ]"
              >
                <template v-if="day.inMonth">
                  <div class="flex items-start justify-between gap-2">
                    <span class="text-sm font-semibold text-highlighted">{{ day.date }}</span>
                    <span
                      v-if="day.record"
                      class="inline-flex shrink-0 items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold leading-none"
                      :class="calendarStatusClass(day.record)"
                    >
                      {{ attendanceStatusLabel(day.record) }}
                    </span>
                  </div>

                  <div
                    v-if="day.record && isApprovedAbsence(day.record)"
                    class="mt-3 space-y-1.5 text-[11px] leading-tight"
                  >
                    <div
                      class="rounded-md px-2 py-1 font-medium"
                      :class="calendarApprovedAbsenceClass(day.record)"
                    >
                      {{ attendanceStatusLabel(day.record) }} disetujui
                    </div>
                    <div
                      v-if="day.record.has_scan"
                      class="rounded-md px-2 py-1"
                      :class="calendarScanClass('in')"
                    >
                      Scan {{ formatShortTime(day.record.scan_in) }} -
                      {{ formatShortTime(day.record.scan_out) }}
                    </div>
                    <div
                      v-if="day.record.schedule_code"
                      class="rounded-md px-2 py-1"
                      :class="calendarScanClass('schedule')"
                    >
                      Jadwal {{ day.record.schedule_code }}
                    </div>
                  </div>
                  <div v-else-if="day.record" class="mt-3 space-y-1.5 text-[11px] leading-tight">
                    <div class="rounded-md px-2 py-1 font-medium" :class="calendarScanClass('in')">
                      Masuk {{ formatShortTime(day.record.scan_in) }}
                    </div>
                    <div class="rounded-md px-2 py-1 font-medium" :class="calendarScanClass('out')">
                      Pulang {{ formatShortTime(day.record.scan_out) }}
                    </div>
                  </div>
                  <p v-else class="mt-5 text-xs font-medium text-slate-600 dark:text-slate-300">
                    {{ day.isInFilterRange ? 'Tidak ada scan' : 'Di luar filter' }}
                  </p>
                </template>
              </div>
            </div>
          </div>
        </div>
      </UCard>

      <UCard title="Riwayat Absensi Harian">
        <div v-if="loading" class="py-8 text-center text-sm text-muted">
          Memuat riwayat absensi...
        </div>
        <div v-else class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead class="text-left text-muted">
              <tr>
                <th class="p-3">Tanggal</th>
                <th class="p-3">Jam Masuk</th>
                <th class="p-3">Jam Pulang</th>
                <th class="p-3">Total Scan</th>
                <th class="p-3">Status</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="record in attendance.records"
                :key="record.date"
                class="border-t border-default"
              >
                <td class="p-3">{{ formatDate(record.date) }}</td>
                <td class="p-3 font-medium text-highlighted">{{ formatTime(record.scan_in) }}</td>
                <td class="p-3 font-medium text-highlighted">{{ formatTime(record.scan_out) }}</td>
                <td class="p-3">{{ record.total_scans }}</td>
                <td class="p-3">
                  <UBadge
                    :color="attendanceStatusColor(record)"
                    variant="subtle"
                    :label="attendanceStatusLabel(record)"
                  />
                </td>
              </tr>
              <tr v-if="!attendance.records.length">
                <td colspan="5" class="p-6 text-center text-muted">
                  Tidak ada data absensi pada periode ini.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </UCard>
    </div>
  </section>
</template>
