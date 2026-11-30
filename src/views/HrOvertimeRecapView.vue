<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import AlertToastBridge from '../components/AlertToastBridge.vue'
import { exportHrOvertimeRecap, getHrOvertimeRecap } from '../services/hrService'
import { apiError, statusColor, statusLabel } from '../utils/formatters'

const loading = ref(true)
const exporting = ref(false)
const message = ref('')
const errorMessage = ref('')

const form = reactive({
  search: '',
  department: '',
  start_date: '',
  end_date: '',
  status: 'all',
})

const summary = reactive({
  total_records: 0,
  total_employees: 0,
  total_minutes: 0,
  total_hours: 0,
  total_duration_formatted: '0 jam',
  approved_count: 0,
  waiting_count: 0,
})

const records = ref([])
const departmentOptions = ref([])

const page = ref(1)
const itemsPerPage = 10

const paginatedRecords = computed(() => {
  const start = (page.value - 1) * itemsPerPage
  return records.value.slice(start, start + itemsPerPage)
})

const visibleRange = computed(() => {
  if (!records.value.length) return '0 data'
  const start = (page.value - 1) * itemsPerPage + 1
  const end = Math.min(page.value * itemsPerPage, records.value.length)
  return `${start}-${end} dari ${records.value.length} data`
})

async function loadData() {
  loading.value = true
  errorMessage.value = ''
  page.value = 1
  try {
    const response = await getHrOvertimeRecap({
      search: form.search,
      department: form.department,
      start_date: form.start_date,
      end_date: form.end_date,
      status: form.status,
    })

    const data = response.data
    records.value = data.records ?? []
    departmentOptions.value = data.department_options ?? []

    if (data.summary) {
      Object.assign(summary, data.summary)
    }
  } catch (error) {
    errorMessage.value = apiError(error, 'Gagal memuat data rekapan lembur.')
  } finally {
    loading.value = false
  }
}

function resetFilter() {
  form.search = ''
  form.department = ''
  form.start_date = ''
  form.end_date = ''
  form.status = 'all'
  loadData()
}

async function handleExport() {
  exporting.value = true
  message.value = ''
  errorMessage.value = ''
  try {
    const response = await exportHrOvertimeRecap({
      search: form.search,
      department: form.department,
      start_date: form.start_date,
      end_date: form.end_date,
      status: form.status,
    })

    const url = window.URL.createObjectURL(new Blob([response.data]))
    const link = document.createElement('a')
    link.href = url
    link.setAttribute(
      'download',
      `Rekap_Lembur_Karyawan_${form.start_date || 'semua'}_s.d_${form.end_date || 'semua'}.xlsx`,
    )
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
    message.value = 'File rekapan lembur berhasil diunduh.'
  } catch (error) {
    errorMessage.value = apiError(error, 'Gagal mengunduh file rekapan lembur.')
  } finally {
    exporting.value = false
  }
}

onMounted(loadData)
</script>

<template>
  <section class="ess-page space-y-5">
    <header class="ess-header">
      <div>
        <h2 class="ess-title">Rekap Lembur Karyawan</h2>
        <p class="ess-subtitle">
          Rekapan data lembur seluruh karyawan berdasarkan pencarian, departemen, dan rentang
          tanggal.
        </p>
      </div>
      <button
        type="button"
        class="ess-primary-btn"
        :disabled="loading || exporting || !records.length"
        @click="handleExport"
      >
        <UIcon
          :name="exporting ? 'i-lucide-loader-circle' : 'i-lucide-download'"
          :class="['size-4', exporting && 'animate-spin']"
        />
        <span>{{ exporting ? 'Mengunduh...' : 'Export Excel' }}</span>
      </button>
    </header>

    <AlertToastBridge :message="message" :error="errorMessage" />

    <!-- 4-Column KPI Strip -->
    <div class="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <div class="ess-card p-4 sm:p-5">
        <p class="text-xs font-semibold uppercase tracking-wide text-muted">Total Durasi Lembur</p>
        <p class="mt-2 text-2xl font-bold tabular-nums text-blue-700 dark:text-blue-400">
          {{ summary.total_duration_formatted }}
        </p>
      </div>
      <div class="ess-card p-4 sm:p-5">
        <p class="text-xs font-semibold uppercase tracking-wide text-muted">Total Pengajuan</p>
        <p class="mt-2 text-2xl font-bold tabular-nums text-highlighted">
          {{ summary.total_records }}
        </p>
      </div>
      <div class="ess-card p-4 sm:p-5">
        <p class="text-xs font-semibold uppercase tracking-wide text-muted">Karyawan Lembur</p>
        <p class="mt-2 text-2xl font-bold tabular-nums text-highlighted">
          {{ summary.total_employees }}
        </p>
      </div>
      <div class="ess-card p-4 sm:p-5">
        <p class="text-xs font-semibold uppercase tracking-wide text-muted">Disetujui HRD</p>
        <p class="mt-2 text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
          {{ summary.approved_count }}
        </p>
      </div>
    </div>

    <!-- Filter Bar -->
    <form
      class="ess-card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end"
      @submit.prevent="loadData"
    >
      <label class="block text-xs font-semibold text-muted">
        Cari Karyawan / NIK
        <input
          v-model="form.search"
          type="search"
          placeholder="Nama atau NIK..."
          class="ess-input mt-1.5"
        />
      </label>

      <label class="block text-xs font-semibold text-muted">
        Departemen
        <select v-model="form.department" class="ess-input mt-1.5">
          <option value="">Semua Departemen</option>
          <option v-for="dept in departmentOptions" :key="dept" :value="dept">
            {{ dept }}
          </option>
        </select>
      </label>

      <label class="block text-xs font-semibold text-muted">
        Tanggal Mulai
        <input v-model="form.start_date" type="date" class="ess-input mt-1.5" />
      </label>

      <label class="block text-xs font-semibold text-muted">
        Tanggal Selesai
        <input v-model="form.end_date" type="date" class="ess-input mt-1.5" />
      </label>

      <label class="block text-xs font-semibold text-muted">
        Status
        <select v-model="form.status" class="ess-input mt-1.5">
          <option value="all">Semua Status</option>
          <option value="approved">Disetujui HRD</option>
          <option value="waiting_hr">Menunggu HRD</option>
          <option value="rejected">Ditolak</option>
          <option value="cancelled">Dibatalkan</option>
        </select>
      </label>

      <div class="flex items-center justify-end gap-2 sm:col-span-2 lg:col-span-5">
        <button type="button" class="ess-secondary-btn" @click="resetFilter">Reset</button>
        <button type="submit" class="ess-primary-btn" :disabled="loading">
          <UIcon name="i-lucide-search" class="size-4" />
          <span>Tampilkan Data</span>
        </button>
      </div>
    </form>

    <!-- Data Card -->
    <section class="ess-card overflow-hidden">
      <div class="flex items-center justify-between gap-2 border-b border-default px-5 py-4">
        <h3 class="text-base font-bold text-highlighted">Daftar Rekapan Lembur</h3>
        <span class="text-xs text-muted">{{ visibleRange }}</span>
      </div>

      <div v-if="loading" class="px-5 py-12 text-center text-sm text-muted">
        Memuat data rekapan lembur...
      </div>

      <div v-else-if="!records.length" class="px-5 py-12 text-center text-sm text-muted">
        Tidak ada data lembur untuk filter yang dipilih.
      </div>

      <template v-else>
        <!-- Mobile Card List -->
        <div class="divide-y divide-default lg:hidden">
          <article v-for="item in paginatedRecords" :key="`mob-${item.id}`" class="space-y-2 p-4">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <p class="truncate text-sm font-semibold text-highlighted">
                  {{ item.employee_name }}
                </p>
                <p class="text-xs text-muted">{{ item.employee_nik }} · {{ item.department }}</p>
              </div>
              <UBadge
                :color="statusColor(item.status)"
                variant="subtle"
                size="sm"
                :label="statusLabel(item.status)"
              />
            </div>
            <div class="flex flex-wrap items-center gap-2 text-xs text-muted">
              <span class="font-semibold text-highlighted">{{ item.date_formatted }}</span>
              <span>·</span>
              <span class="font-mono">{{ item.start_time }} - {{ item.end_time }}</span>
              <UBadge color="neutral" variant="subtle" size="xs" :label="item.duration_formatted" />
            </div>
            <p v-if="item.reason" class="text-xs text-toned">{{ item.reason }}</p>
          </article>
        </div>

        <!-- Desktop Table -->
        <div class="hidden overflow-x-auto lg:block">
          <table class="w-full text-left">
            <thead class="border-b border-default bg-elevated/50">
              <tr>
                <th class="px-4 py-3">Tanggal</th>
                <th class="px-4 py-3">Karyawan</th>
                <th class="px-4 py-3">Departemen</th>
                <th class="px-4 py-3">Waktu Lembur</th>
                <th class="px-4 py-3">Durasi</th>
                <th class="px-4 py-3">Keterangan / Alasan</th>
                <th class="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-default">
              <tr v-for="item in paginatedRecords" :key="item.id">
                <td class="whitespace-nowrap px-4 py-3 font-medium text-highlighted">
                  {{ item.date_formatted }}
                </td>
                <td class="px-4 py-3">
                  <p class="font-semibold text-highlighted">{{ item.employee_name }}</p>
                  <p class="text-xs text-muted">NIK: {{ item.employee_nik }}</p>
                </td>
                <td class="whitespace-nowrap px-4 py-3 text-muted">
                  {{ item.department }}
                </td>
                <td class="whitespace-nowrap px-4 py-3">
                  <span class="font-mono text-xs font-semibold text-highlighted">
                    {{ item.start_time }} - {{ item.end_time }}
                  </span>
                </td>
                <td class="whitespace-nowrap px-4 py-3">
                  <UBadge color="neutral" variant="subtle" size="sm" :label="item.duration_formatted" />
                </td>
                <td class="max-w-64 px-4 py-3 text-xs text-muted">
                  {{ item.reason || '-' }}
                </td>
                <td class="px-4 py-3">
                  <UBadge
                    :color="statusColor(item.status)"
                    variant="subtle"
                    size="sm"
                    :label="statusLabel(item.status)"
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>

      <div
        v-if="!loading && records.length > itemsPerPage"
        class="flex flex-col items-center justify-between gap-3 border-t border-default px-5 py-3.5 sm:flex-row"
      >
        <p class="text-xs text-muted">Menampilkan {{ visibleRange }}</p>
        <UPagination
          v-model:page="page"
          :total="records.length"
          :items-per-page="itemsPerPage"
          :sibling-count="1"
          show-controls
        />
      </div>
    </section>
  </section>
</template>
