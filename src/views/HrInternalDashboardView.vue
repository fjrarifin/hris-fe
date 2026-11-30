<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { getHrDashboard } from '../services/hrService'
import { apiError, formatDate } from '../utils/formatters'

const dashboard = ref(null)
const loading = ref(true)
const errorMessage = ref('')

const leaderSearch = ref('')
const leaderDepartment = ref('')
const incompleteSearch = ref('')
const incompleteType = ref('all')
const incompleteAttendancePage = ref(1)
const incompleteAttendanceItemsPerPage = 10

const leadersPresent = computed(() => dashboard.value?.attendance?.management_present || [])

const leaderDepartments = computed(() =>
  [...new Set(leadersPresent.value.map((e) => e.department).filter(Boolean))].sort(),
)

const filteredLeaders = computed(() => {
  const kw = leaderSearch.value.trim().toLowerCase()
  return leadersPresent.value.filter((emp) => {
    const matchDept = !leaderDepartment.value || emp.department === leaderDepartment.value
    const matchKw =
      !kw ||
      [emp.name, emp.position, emp.department, emp.nik].some((v) =>
        String(v || '').toLowerCase().includes(kw),
      )
    return matchDept && matchKw
  })
})

const leadersWithoutScanOut = computed(
  () => leadersPresent.value.filter((e) => !e.scan_out).length,
)

const incompleteAttendanceRecords = computed(
  () => dashboard.value?.yesterday_incomplete_attendance?.records || [],
)

const filteredIncompleteAttendance = computed(() => {
  const kw = incompleteSearch.value.trim().toLowerCase()
  return incompleteAttendanceRecords.value.filter((item) => {
    const matchType =
      incompleteType.value === 'all' ||
      (incompleteType.value === 'in' && item.missing_scan_in) ||
      (incompleteType.value === 'out' && !item.missing_scan_in)
    const matchKw =
      !kw ||
      [item.name, item.department, item.nik].some((v) =>
        String(v || '').toLowerCase().includes(kw),
      )
    return matchType && matchKw
  })
})

const paginatedIncompleteAttendance = computed(() => {
  const start = (incompleteAttendancePage.value - 1) * incompleteAttendanceItemsPerPage
  return filteredIncompleteAttendance.value.slice(start, start + incompleteAttendanceItemsPerPage)
})

const monthlyRecords = computed(
  () => dashboard.value?.monthly_attendance_monitoring?.records || [],
)

watch([incompleteSearch, incompleteType], () => {
  incompleteAttendancePage.value = 1
})

async function load() {
  loading.value = true
  errorMessage.value = ''

  try {
    dashboard.value = (await getHrDashboard()).data
    incompleteAttendancePage.value = 1
  } catch (error) {
    errorMessage.value = apiError(error, 'Dashboard internal HR tidak dapat dimuat.')
  } finally {
    loading.value = false
  }
}

function formatTime(value) {
  return value ? `${value.slice(0, 5)} WIB` : '-'
}

function missingScanLabel(record) {
  return record.missing_scan_in ? 'Tidak absen masuk' : 'Tidak absen pulang'
}

function initials(name) {
  return String(name || '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
}

onMounted(load)
</script>

<template>
  <section class="ess-page space-y-5">
    <!-- Header -->
    <header class="ess-header !mb-0">
      <div>
        <h1 class="ess-title">Dashboard Internal HR</h1>
        <p class="ess-subtitle">
          Monitoring kehadiran atasan operasional hari ini, temuan absensi belum lengkap kemarin,
          dan kepatuhan kehadiran bulanan.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <RouterLink to="/hr/dashboard" class="ess-secondary-btn">
          <UIcon name="i-lucide-layout-dashboard" class="size-4" />
          <span>Dashboard HR</span>
        </RouterLink>
        <RouterLink to="/hr/attendance-corrections" class="ess-secondary-btn">
          <UIcon name="i-lucide-pencil-line" class="size-4" />
          <span>Koreksi Absensi</span>
        </RouterLink>
        <button type="button" class="ess-primary-btn" :disabled="loading" @click="load">
          <UIcon name="i-lucide-refresh-cw" class="size-4" :class="{ 'animate-spin': loading }" />
          <span>Perbarui</span>
        </button>
      </div>
    </header>

    <AlertToastBridge :error="errorMessage" />

    <!-- Loading Skeleton -->
    <template v-if="loading && !dashboard">
      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div
          v-for="i in 4"
          :key="i"
          class="ess-card h-24 animate-pulse bg-slate-100 dark:bg-slate-800/40"
        />
      </div>
      <div class="ess-card h-64 animate-pulse bg-slate-100 dark:bg-slate-800/40" />
    </template>

    <template v-else-if="dashboard">
      <!-- Row 1: Operational Summary Strip -->
      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div class="ess-card p-4">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Leader Hadir</span>
            <span class="flex size-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <UIcon name="i-lucide-user-check" class="size-4" />
            </span>
          </div>
          <p class="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {{ leadersPresent.length }}
          </p>
          <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Atasan operasional scan hari ini
          </p>
        </div>

        <div class="ess-card p-4">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Belum Scan Pulang</span>
            <span class="flex size-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
              <UIcon name="i-lucide-clock-3" class="size-4" />
            </span>
          </div>
          <p class="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {{ leadersWithoutScanOut }}
          </p>
          <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Dari {{ leadersPresent.length }} leader hadir
          </p>
        </div>

        <div class="ess-card p-4">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Absensi Belum Lengkap</span>
            <span class="flex size-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
              <UIcon name="i-lucide-alert-circle" class="size-4" />
            </span>
          </div>
          <p
            class="mt-2 text-2xl font-bold"
            :class="
              incompleteAttendanceRecords.length
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-slate-900 dark:text-slate-100'
            "
          >
            {{ incompleteAttendanceRecords.length }}
          </p>
          <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Per {{ formatDate(dashboard.yesterday_incomplete_attendance?.date) }}
          </p>
        </div>

        <div class="ess-card p-4">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-500 dark:text-slate-400">
              {{ dashboard.monthly_attendance_monitoring?.visible ? 'Di Bawah Target Bulanan' : 'Belum Ada PIN' }}
            </span>
            <span class="flex size-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
              <UIcon name="i-lucide-shield-alert" class="size-4" />
            </span>
          </div>
          <p class="mt-2 text-2xl font-bold text-amber-600 dark:text-amber-400">
            {{
              dashboard.monthly_attendance_monitoring?.visible
                ? monthlyRecords.length
                : dashboard.yesterday_incomplete_attendance?.unlinked_pin_count || 0
            }}
          </p>
          <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {{
              dashboard.monthly_attendance_monitoring?.visible
                ? `Target ${dashboard.monthly_attendance_monitoring.ideal_attendance_days} hari kerja`
                : 'Karyawan terjadwal tanpa PIN'
            }}
          </p>
        </div>
      </div>

      <!-- Alert Unlinked PIN -->
      <div
        v-if="dashboard.yesterday_incomplete_attendance?.unlinked_pin_count"
        class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
      >
        <div class="flex items-start gap-2.5">
          <UIcon name="i-lucide-alert-triangle" class="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <p class="font-semibold">
              {{ dashboard.yesterday_incomplete_attendance.unlinked_pin_count }} Karyawan Belum Ada PIN
            </p>
            <p class="mt-0.5 text-xs opacity-90">
              Karyawan terjadwal belum memiliki PIN mesin absensi sehingga belum dapat diperiksa otomatis.
            </p>
          </div>
        </div>
      </div>

      <!-- Section 1: Absensi Belum Lengkap Kemarin (Actionable First) -->
      <article class="ess-card overflow-hidden">
        <div class="border-b border-slate-200 p-4 sm:px-5 dark:border-slate-800">
          <div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 class="text-base font-bold text-slate-900 dark:text-slate-100">
                Absensi Belum Lengkap Kemarin
              </h2>
              <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Data {{ formatDate(dashboard.yesterday_incomplete_attendance?.date) }} dengan salah satu scan belum tercatat.
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <div class="relative w-full sm:w-56">
                <UIcon
                  name="i-lucide-search"
                  class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
                />
                <input
                  v-model="incompleteSearch"
                  type="search"
                  placeholder="Cari nama atau departemen..."
                  class="ess-input pl-9"
                />
              </div>
              <select v-model="incompleteType" class="ess-input w-full sm:w-44">
                <option value="all">Semua Temuan</option>
                <option value="in">Tidak Absen Masuk</option>
                <option value="out">Tidak Absen Pulang</option>
              </select>
            </div>
          </div>
        </div>

        <!-- Mobile Card List -->
        <div class="divide-y divide-slate-100 lg:hidden dark:divide-slate-800">
          <div v-for="item in paginatedIncompleteAttendance" :key="`m-${item.nik}`" class="space-y-2 p-4">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <p class="font-semibold text-slate-900 dark:text-slate-100">{{ item.name }}</p>
                <p class="text-xs text-slate-500 dark:text-slate-400">{{ item.department }}</p>
              </div>
              <span class="shrink-0 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                {{ missingScanLabel(item) }}
              </span>
            </div>
            <div class="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
              <span>Masuk: <strong>{{ formatTime(item.scan_in) }}</strong> • Pulang: <strong>{{ formatTime(item.scan_out) }}</strong></span>
              <RouterLink
                :to="{
                  name: 'hr-attendance-corrections',
                  query: { date: dashboard.yesterday_incomplete_attendance.date, nik: item.nik },
                }"
                class="font-semibold text-blue-600 hover:underline dark:text-blue-400"
              >
                Koreksi →
              </RouterLink>
            </div>
          </div>
          <p v-if="!filteredIncompleteAttendance.length" class="p-8 text-center text-sm text-slate-500">
            Tidak ada absensi belum lengkap yang perlu ditindaklanjuti.
          </p>
        </div>

        <!-- Desktop Table -->
        <div class="hidden overflow-x-auto lg:block">
          <table class="w-full text-left text-sm">
            <thead>
              <tr class="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-800/30 dark:text-slate-400">
                <th class="px-4 py-3">Karyawan</th>
                <th class="px-4 py-3">Departemen</th>
                <th class="px-4 py-3">Masuk</th>
                <th class="px-4 py-3">Pulang</th>
                <th class="px-4 py-3">Temuan</th>
                <th class="px-4 py-3">Notifikasi WA</th>
                <th class="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
              <tr
                v-for="item in paginatedIncompleteAttendance"
                :key="item.nik"
                class="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
              >
                <td class="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">{{ item.name }}</td>
                <td class="px-4 py-3 text-slate-600 dark:text-slate-300">{{ item.department }}</td>
                <td class="px-4 py-3 font-medium text-slate-800 dark:text-slate-200">{{ formatTime(item.scan_in) }}</td>
                <td class="px-4 py-3 font-medium text-slate-800 dark:text-slate-200">{{ formatTime(item.scan_out) }}</td>
                <td class="px-4 py-3">
                  <span class="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                    {{ missingScanLabel(item) }}
                  </span>
                </td>
                <td class="px-4 py-3">
                  <span class="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                    {{ item.whatsapp_notification_status || 'Terkirim' }}
                  </span>
                </td>
                <td class="px-4 py-3 text-right">
                  <RouterLink
                    :to="{
                      name: 'hr-attendance-corrections',
                      query: { date: dashboard.yesterday_incomplete_attendance.date, nik: item.nik },
                    }"
                    class="ess-secondary-btn py-1 text-xs"
                  >
                    <UIcon name="i-lucide-pencil-line" class="size-3.5" />
                    <span>Koreksi</span>
                  </RouterLink>
                </td>
              </tr>
              <tr v-if="!filteredIncompleteAttendance.length">
                <td colspan="7" class="p-8 text-center text-sm text-slate-500">
                  Tidak ada absensi terpetakan yang belum lengkap kemarin.
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div
          v-if="filteredIncompleteAttendance.length > incompleteAttendanceItemsPerPage"
          class="flex items-center justify-between border-t border-slate-100 px-4 py-3 dark:border-slate-800"
        >
          <span class="text-xs text-slate-500 dark:text-slate-400">
            Menampilkan {{ paginatedIncompleteAttendance.length }} dari {{ filteredIncompleteAttendance.length }} data
          </span>
          <UPagination
            v-model:page="incompleteAttendancePage"
            :total="filteredIncompleteAttendance.length"
            :items-per-page="incompleteAttendanceItemsPerPage"
            :sibling-count="1"
            show-controls
          />
        </div>
      </article>

      <!-- Section 2: Atasan Operasional Hadir Hari Ini -->
      <article class="ess-card p-5">
        <div class="flex flex-col gap-3 border-b border-slate-100 pb-4 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800">
          <div>
            <h2 class="text-base font-bold text-slate-900 dark:text-slate-100">
              Atasan Operasional Hadir Hari Ini
            </h2>
            <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Manager, Asst. Manager, Supervisor/SPV, dan Leader berdasarkan scan absensi hari ini.
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <div class="relative w-full sm:w-52">
              <UIcon
                name="i-lucide-search"
                class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
              />
              <input
                v-model="leaderSearch"
                type="search"
                placeholder="Cari leader atau posisi..."
                class="ess-input pl-9"
              />
            </div>
            <select v-model="leaderDepartment" class="ess-input w-full sm:w-44">
              <option value="">Semua Departemen</option>
              <option v-for="dept in leaderDepartments" :key="dept" :value="dept">{{ dept }}</option>
            </select>
          </div>
        </div>

        <div v-if="filteredLeaders.length" class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <div
            v-for="employee in filteredLeaders"
            :key="employee.nik"
            class="flex flex-col justify-between rounded-xl border border-slate-200/80 p-3.5 transition hover:border-blue-300 dark:border-slate-800 dark:hover:border-blue-500/40"
          >
            <div class="flex items-start gap-3">
              <span class="flex size-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                {{ initials(employee.name) }}
              </span>
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-semibold text-slate-900 dark:text-slate-100" :title="employee.name">
                  {{ employee.name }}
                </p>
                <p class="truncate text-xs text-slate-500 dark:text-slate-400" :title="employee.position">
                  {{ employee.position }}
                </p>
                <span class="mt-1.5 inline-block rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {{ employee.department }}
                </span>
              </div>
            </div>

            <div class="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-2.5 text-xs dark:border-slate-800">
              <div>
                <span class="block text-slate-400">Masuk</span>
                <strong class="font-semibold text-slate-900 dark:text-slate-100">{{ formatTime(employee.scan_in) }}</strong>
              </div>
              <div class="text-right">
                <span class="block text-slate-400">Keluar</span>
                <strong
                  class="font-semibold"
                  :class="employee.scan_out ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400 font-normal'"
                >
                  {{ employee.scan_out ? formatTime(employee.scan_out) : 'Belum scan' }}
                </strong>
              </div>
            </div>
          </div>
        </div>
        <p v-else class="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
          Tidak ada atasan operasional yang cocok dengan filter.
        </p>
      </article>

      <!-- Section 3: Monitoring Minimum Kehadiran Bulanan -->
      <article
        v-if="dashboard.monthly_attendance_monitoring?.visible"
        class="ess-card overflow-hidden"
      >
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4 sm:px-5 dark:border-slate-800">
          <div>
            <h2 class="text-base font-bold text-slate-900 dark:text-slate-100">
              Monitoring Minimum Kehadiran Bulanan
            </h2>
            <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Target: {{ dashboard.monthly_attendance_monitoring.ideal_attendance_days }} hari hadir
              dan durasi {{ dashboard.monthly_attendance_monitoring.minimum_work_duration }}.
            </p>
          </div>
          <div class="flex items-center gap-2">
            <span class="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
              Tampil Tanggal 26+
            </span>
            <RouterLink to="/hr/attendance/minimum-monitoring" class="ess-secondary-btn py-1.5 text-xs">
              <span>Lihat Laporan</span>
              <UIcon name="i-lucide-arrow-right" class="size-3.5" />
            </RouterLink>
          </div>
        </div>

        <div
          v-if="!monthlyRecords.length"
          class="flex items-center gap-3 p-5 text-sm text-emerald-700 dark:text-emerald-300"
        >
          <UIcon name="i-lucide-check-circle-2" class="size-5 shrink-0" />
          <span>Seluruh karyawan telah mencapai minimum hari dan durasi kerja pada periode berjalan.</span>
        </div>

        <div v-else class="max-h-80 overflow-auto">
          <table class="w-full text-left text-sm">
            <thead class="sticky top-0 border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
              <tr>
                <th class="px-4 py-3">Karyawan</th>
                <th class="px-4 py-3">Departemen</th>
                <th class="px-4 py-3">Kehadiran</th>
                <th class="px-4 py-3">Durasi</th>
                <th class="px-4 py-3">Perhatian</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
              <tr
                v-for="record in monthlyRecords"
                :key="record.nik"
                class="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
              >
                <td class="px-4 py-3">
                  <p class="font-semibold text-slate-900 dark:text-slate-100">{{ record.name }}</p>
                  <p class="text-xs text-slate-500 dark:text-slate-400">{{ record.nik }}</p>
                </td>
                <td class="px-4 py-3 text-slate-600 dark:text-slate-300">{{ record.department }}</td>
                <td class="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">
                  {{ record.total_attendance }} hari
                </td>
                <td class="px-4 py-3 text-slate-600 dark:text-slate-300">{{ record.total_work_duration }}</td>
                <td class="px-4 py-3">
                  <div class="flex flex-wrap gap-1.5">
                    <span
                      v-if="record.attendance_shortage"
                      class="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                    >
                      Kurang {{ record.attendance_shortage }} hari
                    </span>
                    <span
                      v-if="record.work_duration_shortage_minutes"
                      class="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                    >
                      Kurang {{ record.work_duration_shortage }}
                    </span>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </article>
    </template>
  </section>
</template>
