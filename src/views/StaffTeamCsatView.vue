<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import EmployeeSelect from '../components/EmployeeSelect.vue'
import {
  followUpStaffTeamCsatResponse,
  getStaffTeamCsatResponses,
  getStaffTeamCsatSummary,
  getStaffTeamCsatTargets,
} from '../services/csatService'
import { apiError } from '../utils/formatters'

const toIso = (d) => d.toISOString().slice(0, 10)
const today = new Date()
const thirtyDaysAgo = new Date(today.getTime() - 29 * 86400000)

const activeTab = ref('overview')
const activePreset = ref('30d')
const startDate = ref(toIso(thirtyDaysAgo))
const endDate = ref(toIso(today))
const employeeNik = ref('')

const loadingSummary = ref(false)
const loadingResponses = ref(false)
const message = ref('')
const errorMessage = ref('')

const summary = ref(null)
const responsesData = ref({ items: [], meta: { total: 0, page: 1, per_page: 10, total_pages: 1 } })
const targetMonth = ref(toIso(today).slice(0, 7))
const loadingTargets = ref(false)
const targetsData = ref({
  period_month: toIso(today).slice(0, 7),
  period_label: '',
  summary: { assigned_employees: 0, achieved_count: 0, under_count: 0 },
  items: [],
})

const PAGE_SIZE = 10
const rankingPage = ref(1)
const targetPage = ref(1)

const validityFilter = ref('all')
const followUpFilter = ref('all')
const respSearch = ref('')
const respPage = ref(1)

const followUpModalItem = ref(null)
const followUpStatus = ref('contacted')
const followUpNotes = ref('')
const savingFollowUp = ref(false)

const fmtNum = (n) => new Intl.NumberFormat('id-ID').format(Number(n) || 0)

const emptyKpi = {
  csat_pct: 0,
  csat_avg: 0,
  nps_score: 0,
  promoters: 0,
  passives: 0,
  detractors: 0,
  total_counted: 0,
  total_submitted: 0,
  excluded_total: 0,
  open_cases: 0,
  resolved_cases: 0,
}

const kpi = computed(() => summary.value?.kpi || emptyKpi)
const npsDisplay = computed(() =>
  kpi.value.nps_score > 0 ? `+${kpi.value.nps_score}` : `${kpi.value.nps_score}`,
)
const teamEmployees = computed(() => summary.value?.filter_options?.employees || [])

const rankingItems = computed(() => summary.value?.employees || [])
const rankingTotalPages = computed(() => Math.max(1, Math.ceil(rankingItems.value.length / PAGE_SIZE)))
const paginatedRanking = computed(() => {
  const start = (rankingPage.value - 1) * PAGE_SIZE
  return rankingItems.value.slice(start, start + PAGE_SIZE)
})

const targetItems = computed(() => targetsData.value?.items || [])
const targetTotalPages = computed(() => Math.max(1, Math.ceil(targetItems.value.length / PAGE_SIZE)))
const paginatedTargets = computed(() => {
  const start = (targetPage.value - 1) * PAGE_SIZE
  return targetItems.value.slice(start, start + PAGE_SIZE)
})

function rangeLabel(total, page) {
  if (!total) return '0 data'
  const start = (page - 1) * PAGE_SIZE + 1
  const end = Math.min(total, page * PAGE_SIZE)
  return `${fmtNum(start)}–${fmtNum(end)} dari ${fmtNum(total)}`
}

function applyDatePreset(preset) {
  activePreset.value = preset
  const now = new Date()
  let start = new Date(now)
  if (preset === '7d') start = new Date(now.getTime() - 6 * 86400000)
  else if (preset === '30d') start = new Date(now.getTime() - 29 * 86400000)
  else if (preset === '90d') start = new Date(now.getTime() - 89 * 86400000)
  else if (preset === 'month') start = new Date(now.getFullYear(), now.getMonth(), 1)
  startDate.value = toIso(start)
  endDate.value = toIso(now)
  reloadAll()
}

async function loadSummary() {
  loadingSummary.value = true
  errorMessage.value = ''
  try {
    const { data } = await getStaffTeamCsatSummary({
      start_date: startDate.value,
      end_date: endDate.value,
      employee_nik: employeeNik.value || 'all',
    })
    summary.value = data?.data || null
    rankingPage.value = 1
  } catch (err) {
    errorMessage.value = apiError(err)
  } finally {
    loadingSummary.value = false
  }
}

async function loadResponses() {
  loadingResponses.value = true
  try {
    const { data } = await getStaffTeamCsatResponses({
      start_date: startDate.value,
      end_date: endDate.value,
      employee_nik: employeeNik.value || 'all',
      validity_status: validityFilter.value,
      follow_up_status: followUpFilter.value,
      search: respSearch.value.trim() || undefined,
      page: respPage.value,
      per_page: 10,
    })
    responsesData.value = data?.data || {
      items: [],
      meta: { total: 0, page: 1, per_page: 10, total_pages: 1 },
    }
  } catch (err) {
    errorMessage.value = apiError(err)
  } finally {
    loadingResponses.value = false
  }
}

async function reloadAll() {
  respPage.value = 1
  await Promise.all([loadSummary(), loadResponses()])
}

async function loadTargets() {
  loadingTargets.value = true
  try {
    const { data } = await getStaffTeamCsatTargets({
      period_month: targetMonth.value,
      status: 'assigned',
    })
    targetsData.value = data?.data || targetsData.value
    targetPage.value = 1
  } catch (err) {
    errorMessage.value = apiError(err)
  } finally {
    loadingTargets.value = false
  }
}

function switchTab(tab) {
  activeTab.value = tab
  if (tab === 'targets' && !targetsData.value.items.length) {
    loadTargets()
  }
}

function openFollowUpModal(item) {
  followUpModalItem.value = item
  followUpStatus.value = item.follow_up_status === 'none' ? 'contacted' : item.follow_up_status
  followUpNotes.value = item.follow_up_notes || ''
}

async function saveFollowUp() {
  if (!followUpModalItem.value) return
  savingFollowUp.value = true
  message.value = ''
  errorMessage.value = ''
  try {
    const { data } = await followUpStaffTeamCsatResponse(followUpModalItem.value.id, {
      follow_up_status: followUpStatus.value,
      follow_up_notes: followUpNotes.value.trim() || null,
    })
    message.value = data?.message || 'Catatan coaching disimpan.'
    followUpModalItem.value = null
    await reloadAll()
  } catch (err) {
    errorMessage.value = apiError(err)
  } finally {
    savingFollowUp.value = false
  }
}

function attendanceWindowText(item) {
  if (item.attendance_status === 'on_absence_correction') return 'Cuti / Off'
  if (!item.attendance_scan_in) return 'Belum scan'
  const scanIn = String(item.attendance_scan_in).slice(0, 5)
  const scanOut = item.attendance_scan_out ? String(item.attendance_scan_out).slice(0, 5) : 'Aktif'
  return `${scanIn}–${scanOut}`
}

watch([validityFilter, followUpFilter], () => {
  respPage.value = 1
  loadResponses()
})

watch(respPage, () => {
  loadResponses()
})

onMounted(reloadAll)
</script>

<template>
  <section class="space-y-6">
    <!-- Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 class="text-2xl font-semibold text-highlighted">CSAT &amp; NPS Tim</h2>
        <p class="mt-1 text-sm text-muted">Kepuasan pelayanan anggota tim dan catatan coaching.</p>
      </div>
      <UButton
        icon="i-lucide-refresh-cw"
        label="Muat Ulang"
        variant="outline"
        color="neutral"
        :loading="loadingSummary"
        @click="reloadAll"
      />
    </div>

    <AlertToastBridge :message="message" :error="errorMessage" />

    <!-- Stats Banner -->
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div class="rounded-xl border border-default bg-default p-4 shadow-sm">
        <p class="text-xs font-medium text-muted uppercase">CSAT Tim</p>
        <p class="mt-2 text-2xl font-bold text-primary">{{ kpi.csat_pct }}%</p>
        <p class="mt-1 text-xs text-muted">Rata-rata {{ kpi.csat_avg }}★</p>
      </div>
      <div class="rounded-xl border border-default bg-default p-4 shadow-sm">
        <p class="text-xs font-medium text-muted uppercase">NPS Tim</p>
        <p class="mt-2 text-2xl font-bold text-emerald-500">{{ npsDisplay }}</p>
        <p class="mt-1 text-xs text-muted">
          P {{ kpi.promoters }} · Pas {{ kpi.passives }} · D {{ kpi.detractors }}
        </p>
      </div>
      <div class="rounded-xl border border-default bg-default p-4 shadow-sm">
        <p class="text-xs font-medium text-muted uppercase">Respon Valid</p>
        <p class="mt-2 text-2xl font-bold text-highlighted">{{ fmtNum(kpi.total_counted) }}</p>
        <p class="mt-1 text-xs text-muted">Audit diabaikan: {{ fmtNum(kpi.excluded_total) }}</p>
      </div>
      <div class="rounded-xl border border-default bg-default p-4 shadow-sm">
        <p class="text-xs font-medium text-muted uppercase">Perlu Coaching</p>
        <p class="mt-2 text-2xl font-bold text-rose-500">{{ fmtNum(kpi.open_cases) }}</p>
        <p class="mt-1 text-xs text-muted">Selesai: {{ fmtNum(kpi.resolved_cases) }}</p>
      </div>
    </div>

    <!-- Underline Tabs -->
    <div class="flex border-b border-default">
      <button
        type="button"
        class="border-b-2 px-4 py-2.5 text-sm font-medium transition-colors"
        :class="
          activeTab === 'overview'
            ? 'border-primary text-primary'
            : 'border-transparent text-muted hover:text-highlighted'
        "
        @click="switchTab('overview')"
      >
        Ringkasan Tim
      </button>
      <button
        type="button"
        class="border-b-2 px-4 py-2.5 text-sm font-medium transition-colors"
        :class="
          activeTab === 'targets'
            ? 'border-primary text-primary'
            : 'border-transparent text-muted hover:text-highlighted'
        "
        @click="switchTab('targets')"
      >
        Target Tim
      </button>
      <button
        type="button"
        class="border-b-2 px-4 py-2.5 text-sm font-medium transition-colors"
        :class="
          activeTab === 'responses'
            ? 'border-primary text-primary'
            : 'border-transparent text-muted hover:text-highlighted'
        "
        @click="switchTab('responses')"
      >
        Masukan &amp; Coaching ({{ fmtNum(kpi.total_submitted) }})
      </button>
    </div>

    <!-- Compact Filters -->
    <div v-if="activeTab !== 'targets'" class="flex flex-wrap items-center gap-2">
      <div class="inline-flex rounded-lg border border-default bg-default p-0.5">
        <button
          v-for="p in [
            { id: '7d', label: '7 Hr' },
            { id: '30d', label: '30 Hr' },
            { id: '90d', label: '90 Hr' },
            { id: 'month', label: 'Bulan Ini' },
          ]"
          :key="p.id"
          type="button"
          class="rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors"
          :class="
            activePreset === p.id
              ? 'bg-primary text-white'
              : 'text-muted hover:text-highlighted'
          "
          @click="applyDatePreset(p.id)"
        >
          {{ p.label }}
        </button>
      </div>

      <input
        v-model="startDate"
        type="date"
        class="rounded-lg border border-default bg-default px-2.5 py-1.5 text-sm"
        @change="activePreset = 'custom'; reloadAll()"
      />
      <span class="text-xs text-muted">–</span>
      <input
        v-model="endDate"
        type="date"
        class="rounded-lg border border-default bg-default px-2.5 py-1.5 text-sm"
        @change="activePreset = 'custom'; reloadAll()"
      />

      <div class="w-full sm:w-72">
        <EmployeeSelect
          v-model="employeeNik"
          :employees="teamEmployees"
          :placeholder="`Semua Bawahan (${teamEmployees.length})`"
          @change="reloadAll"
        />
      </div>
    </div>

    <!-- TAB 1: TEAM OVERVIEW -->
    <div v-if="activeTab === 'overview'" class="space-y-6">
      <div class="rounded-xl border border-default bg-default p-5 shadow-sm">
        <h3 class="mb-4 text-base font-semibold text-highlighted">Performa Anggota Tim</h3>
        <div v-if="summary?.employees?.length" class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead>
              <tr class="border-b border-default text-left text-xs text-muted uppercase">
                <th class="p-2.5">Karyawan</th>
                <th class="p-2.5 text-right">Valid</th>
                <th class="p-2.5 text-right">Audit</th>
                <th class="p-2.5 text-right">CSAT</th>
                <th class="p-2.5 text-right">Rating</th>
                <th class="p-2.5 text-right">NPS</th>
                <th class="p-2.5 text-right">Open</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="emp in paginatedRanking"
                :key="emp.nik"
                class="cursor-pointer border-b border-default last:border-b-0 hover:bg-slate-50 dark:hover:bg-slate-900/40"
                @click="employeeNik = employeeNik === emp.nik ? '' : emp.nik; reloadAll()"
              >
                <td class="p-2.5">
                  <div class="font-medium text-highlighted">{{ emp.nama_karyawan }}</div>
                  <div class="text-xs text-muted">{{ emp.nik }} · {{ emp.jabatan }}</div>
                </td>
                <td class="p-2.5 text-right font-medium">{{ fmtNum(emp.counted_responses) }}</td>
                <td class="p-2.5 text-right text-amber-500">{{ fmtNum(emp.excluded_responses) }}</td>
                <td class="p-2.5 text-right font-semibold">{{ emp.csat_pct }}%</td>
                <td class="p-2.5 text-right text-xs">{{ emp.csat_avg }}★</td>
                <td class="p-2.5 text-right">
                  <UBadge
                    :label="emp.nps_score > 0 ? `+${emp.nps_score}` : `${emp.nps_score}`"
                    :color="emp.nps_score >= 40 ? 'success' : emp.nps_score >= 0 ? 'warning' : 'error'"
                    variant="subtle"
                  />
                </td>
                <td class="p-2.5 text-right text-xs font-semibold text-rose-500">{{ emp.open_cases }}</td>
              </tr>
            </tbody>
          </table>

          <div
            v-if="rankingItems.length > PAGE_SIZE"
            class="mt-3 flex items-center justify-between border-t border-default pt-3 text-xs text-muted"
          >
            <span>Menampilkan {{ rangeLabel(rankingItems.length, rankingPage) }}</span>
            <div class="flex items-center gap-2">
              <UButton size="xs" variant="outline" color="neutral" label="‹" :disabled="rankingPage <= 1" @click="rankingPage--" />
              <span>{{ rankingPage }} / {{ rankingTotalPages }}</span>
              <UButton size="xs" variant="outline" color="neutral" label="›" :disabled="rankingPage >= rankingTotalPages" @click="rankingPage++" />
            </div>
          </div>
        </div>
        <div
          v-else
          class="rounded-xl border border-dashed border-default p-8 text-center text-sm text-muted"
        >
          Belum ada data penilaian tim pada periode ini.
        </div>
      </div>

      <div class="rounded-xl border border-default bg-default p-5 shadow-sm">
        <h3 class="mb-4 text-base font-semibold text-highlighted">Indikator Tim</h3>
        <div v-if="summary?.indicators?.length" class="grid gap-3 md:grid-cols-2">
          <div v-for="ind in summary.indicators" :key="ind.code" class="space-y-1.5">
            <div class="flex items-center justify-between text-xs">
              <span class="font-medium text-highlighted">{{ ind.label }}</span>
              <span class="text-muted">Puas {{ ind.positive }} · Keluhan {{ ind.negative }}</span>
            </div>
            <div class="flex h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                class="bg-emerald-500"
                :style="{ width: `${ind.total ? (ind.positive / ind.total) * 100 : 0}%` }"
              ></div>
              <div
                class="bg-rose-500"
                :style="{ width: `${ind.total ? (ind.negative / ind.total) * 100 : 0}%` }"
              ></div>
            </div>
          </div>
        </div>
        <div
          v-else
          class="rounded-xl border border-dashed border-default p-6 text-center text-sm text-muted"
        >
          Belum ada data indikator.
        </div>
      </div>
    </div>

    <!-- TAB 2: TEAM TARGETS -->
    <div v-if="activeTab === 'targets'" class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <input
          v-model="targetMonth"
          type="month"
          class="rounded-lg border border-default bg-default px-3 py-1.5 text-sm"
          @change="loadTargets"
        />
        <div class="flex gap-4 text-xs text-muted">
          <span>Tercapai: <strong class="text-emerald-600 dark:text-emerald-400">{{ targetsData.summary.achieved_count }}</strong></span>
          <span>Kurang: <strong class="text-amber-600 dark:text-amber-400">{{ targetsData.summary.under_count }}</strong></span>
        </div>
      </div>

      <div class="rounded-xl border border-default bg-default shadow-sm">
        <div v-if="loadingTargets" class="p-8 text-center text-sm text-muted">Memuat...</div>
        <div v-else-if="targetsData.items?.length" class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead>
              <tr class="border-b border-default text-left text-xs text-muted uppercase">
                <th class="p-3">Karyawan</th>
                <th class="p-3 text-right">Target</th>
                <th class="p-3 text-right">Tercapai</th>
                <th class="p-3">Saldo &amp; Progress</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="item in paginatedTargets"
                :key="item.nik"
                class="border-b border-default last:border-b-0"
              >
                <td class="p-3">
                  <div class="font-medium text-highlighted">{{ item.nama_karyawan }}</div>
                  <div class="text-xs text-muted">{{ item.nik }} · {{ item.jabatan }}</div>
                </td>
                <td class="p-3 text-right font-semibold">{{ fmtNum(item.target) }}</td>
                <td class="p-3 text-right font-semibold">{{ fmtNum(item.achieved) }}</td>
                <td class="min-w-[180px] p-3">
                  <div class="flex items-center justify-between gap-2 text-xs">
                    <UBadge
                      :label="item.status === 'achieved' ? (item.surplus > 0 ? `Tercapai (+${item.surplus})` : 'Tercapai') : `Kurang ${item.remaining}`"
                      :color="item.status === 'achieved' ? 'success' : 'warning'"
                      variant="subtle"
                    />
                    <span class="text-muted">{{ item.progress_pct }}%</span>
                  </div>
                  <div class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div
                      class="h-full rounded-full"
                      :class="item.status === 'achieved' ? 'bg-emerald-500' : 'bg-primary'"
                      :style="{ width: `${Math.min(100, item.progress_pct)}%` }"
                    ></div>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>

          <div
            v-if="targetItems.length > PAGE_SIZE"
            class="flex items-center justify-between border-t border-default px-4 py-3 text-xs text-muted"
          >
            <span>Menampilkan {{ rangeLabel(targetItems.length, targetPage) }} karyawan</span>
            <div class="flex items-center gap-2">
              <UButton size="xs" variant="outline" color="neutral" label="‹" :disabled="targetPage <= 1" @click="targetPage--" />
              <span>{{ targetPage }} / {{ targetTotalPages }}</span>
              <UButton size="xs" variant="outline" color="neutral" label="›" :disabled="targetPage >= targetTotalPages" @click="targetPage++" />
            </div>
          </div>
        </div>
        <div v-else class="p-8 text-center text-sm text-muted">
          Belum ada target CSAT yang ditetapkan untuk anggota tim pada bulan ini.
        </div>
      </div>
    </div>

    <!-- TAB 3: RESPONSES & COACHING -->
    <div v-if="activeTab === 'responses'" class="space-y-4">
      <div class="flex flex-wrap gap-2">
        <input
          v-model="respSearch"
          type="search"
          placeholder="Cari nama bawahan atau komentar..."
          class="w-full max-w-xs rounded-lg border border-default bg-default px-3 py-1.5 text-sm"
          @keyup.enter="loadResponses"
        />
        <select
          v-model="validityFilter"
          class="rounded-lg border border-default bg-default px-3 py-1.5 text-sm"
        >
          <option value="all">Semua Status</option>
          <option value="counted">Valid</option>
          <option value="excluded_all">Diabaikan Audit</option>
        </select>
        <select
          v-model="followUpFilter"
          class="rounded-lg border border-default bg-default px-3 py-1.5 text-sm"
        >
          <option value="all">Semua Coaching</option>
          <option value="open">Open</option>
          <option value="contacted">Sudah Di-coaching</option>
          <option value="resolved">Selesai</option>
        </select>
      </div>

      <div class="rounded-xl border border-default bg-default shadow-sm">
        <div v-if="loadingResponses" class="p-8 text-center text-sm text-muted">Memuat...</div>
        <div v-else-if="responsesData.items?.length" class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead>
              <tr class="border-b border-default text-left text-xs text-muted uppercase">
                <th class="p-3">Waktu / Absensi</th>
                <th class="p-3">Karyawan</th>
                <th class="p-3">Skor</th>
                <th class="p-3">Indikator &amp; Komentar</th>
                <th class="p-3">Status</th>
                <th class="p-3">Aksi</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="item in responsesData.items"
                :key="item.id"
                class="border-b border-default align-top last:border-b-0"
              >
                <td class="whitespace-nowrap p-3 text-xs">
                  <div class="font-medium text-highlighted">{{ item.submitted_at_formatted }}</div>
                  <div class="text-muted">{{ attendanceWindowText(item) }}</div>
                </td>
                <td class="p-3 text-xs">
                  <div class="font-medium text-highlighted">{{ item.employee_name }}</div>
                  <div class="text-muted">{{ item.employee_jabatan }}</div>
                </td>
                <td class="whitespace-nowrap p-3 text-xs">
                  <UBadge
                    :label="`${item.csat_score}/5★`"
                    :color="item.csat_score >= 4 ? 'success' : item.csat_score === 3 ? 'warning' : 'error'"
                    variant="subtle"
                  />
                  <div class="mt-1 text-muted">NPS {{ item.nps_score ?? '-' }}</div>
                </td>
                <td class="max-w-[280px] p-3 text-xs">
                  <div v-if="item.indicators?.length" class="mb-1 flex flex-wrap gap-1">
                    <UBadge
                      v-for="ind in item.indicators"
                      :key="ind.code"
                      :label="ind.label"
                      color="neutral"
                      variant="subtle"
                    />
                  </div>
                  <p class="whitespace-pre-wrap text-highlighted">{{ item.comment || '—' }}</p>
                  <p v-if="item.follow_up_notes" class="mt-1 text-[11px] text-primary">
                    Coaching: {{ item.follow_up_notes }}
                  </p>
                </td>
                <td class="p-3 text-xs">
                  <UBadge
                    :label="item.is_counted ? 'Valid' : 'Luar Jam / Audit'"
                    :color="item.is_counted ? 'success' : 'warning'"
                    variant="subtle"
                  />
                </td>
                <td class="whitespace-nowrap p-3">
                  <UButton size="xs" variant="soft" label="Coaching" @click="openFollowUpModal(item)" />
                </td>
              </tr>
            </tbody>
          </table>

          <div
            v-if="responsesData.meta.total > 10"
            class="flex items-center justify-between border-t border-default px-4 py-3 text-xs text-muted"
          >
            <span>Total {{ fmtNum(responsesData.meta.total) }} masukan</span>
            <div class="flex items-center gap-2">
              <UButton size="xs" variant="outline" color="neutral" label="‹" :disabled="respPage <= 1" @click="respPage--" />
              <span>{{ respPage }} / {{ responsesData.meta.total_pages }}</span>
              <UButton size="xs" variant="outline" color="neutral" label="›" :disabled="respPage >= responsesData.meta.total_pages" @click="respPage++" />
            </div>
          </div>
        </div>
        <div v-else class="p-8 text-center text-sm text-muted">Belum ada masukan.</div>
      </div>
    </div>

    <!-- Modal: Coaching -->
    <div
      v-if="followUpModalItem"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      @click.self="followUpModalItem = null"
    >
      <div class="w-full max-w-md space-y-4 rounded-2xl border border-default bg-default p-5 shadow-xl">
        <div>
          <h3 class="text-base font-semibold text-highlighted">
            Coaching — {{ followUpModalItem.employee_name }}
          </h3>
          <p class="text-xs text-muted">
            {{ followUpModalItem.csat_score }}/5★ · NPS {{ followUpModalItem.nps_score ?? '-' }}
          </p>
        </div>
        <div class="rounded-lg bg-slate-100/70 p-3 text-xs text-highlighted dark:bg-slate-900/60">
          {{ followUpModalItem.comment || 'Tanpa komentar.' }}
        </div>
        <div class="space-y-1.5 text-xs">
          <label class="block font-medium text-muted">Status</label>
          <select
            v-model="followUpStatus"
            class="w-full rounded-lg border border-default bg-default p-2 text-sm"
          >
            <option value="open">Open</option>
            <option value="contacted">Sudah Di-coaching</option>
            <option value="resolved">Selesai</option>
          </select>
        </div>
        <div class="space-y-1.5 text-xs">
          <label class="block font-medium text-muted">Catatan</label>
          <textarea
            v-model="followUpNotes"
            rows="3"
            class="w-full rounded-lg border border-default bg-default p-2 text-sm"
            placeholder="Catatan evaluasi / tindak lanjut"
          ></textarea>
        </div>
        <div class="flex justify-end gap-2">
          <UButton size="xs" variant="ghost" color="neutral" label="Batal" @click="followUpModalItem = null" />
          <UButton size="xs" label="Simpan" :loading="savingFollowUp" @click="saveFollowUp" />
        </div>
      </div>
    </div>
  </section>
</template>
