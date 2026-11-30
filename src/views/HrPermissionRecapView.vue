<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import AlertToastBridge from '../components/AlertToastBridge.vue'
import {
  exportHrPermissionRecap,
  getHrPermissionDocument,
  getHrPermissionRecap,
} from '../services/hrService'
import { apiError, formatDate, statusColor } from '../utils/formatters'

const filters = reactive({
  search: '',
  department: '',
  start_date: '',
  end_date: '',
  type: 'all',
  status: 'all',
})
const records = ref([])
const departments = ref([])
const summary = ref({})
const loading = ref(false)
const exporting = ref(false)
const errorMessage = ref('')
const page = ref(1)
const itemsPerPage = 20
const documentLoading = ref(null)

const visibleRecords = computed(() =>
  records.value.slice((page.value - 1) * itemsPerPage, page.value * itemsPerPage),
)

const visibleRange = computed(() => {
  if (!records.value.length) return '0 data'
  const start = (page.value - 1) * itemsPerPage + 1
  const end = Math.min(page.value * itemsPerPage, records.value.length)
  return `${start}-${end} dari ${records.value.length} data`
})

const statuses = {
  all: 'Semua',
  waiting_manager: 'Menunggu Atasan',
  waiting_hr: 'Menunggu HRD',
  approved: 'Disetujui',
  rejected: 'Ditolak',
  cancelled: 'Dibatalkan',
}

async function loadData() {
  loading.value = true
  errorMessage.value = ''
  try {
    const { data } = await getHrPermissionRecap({ ...filters })
    records.value = data.records || []
    departments.value = data.department_options || []
    summary.value = data.summary || {}
    page.value = 1
  } catch (error) {
    errorMessage.value = apiError(error, 'Rekap izin dan sakit tidak dapat dimuat.')
  } finally {
    loading.value = false
  }
}

function resetFilters() {
  Object.assign(filters, {
    search: '',
    department: '',
    start_date: '',
    end_date: '',
    type: 'all',
    status: 'all',
  })
  loadData()
}

async function exportData() {
  exporting.value = true
  errorMessage.value = ''
  try {
    const { data } = await exportHrPermissionRecap({ ...filters })
    const url = URL.createObjectURL(data)
    const link = document.createElement('a')
    link.href = url
    link.download = 'Rekap_Izin_Sakit.xlsx'
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch (error) {
    errorMessage.value = apiError(error, 'Rekap tidak dapat diekspor.')
  } finally {
    exporting.value = false
  }
}

async function openDocument(item) {
  documentLoading.value = item.id
  errorMessage.value = ''
  const preview = window.open('about:blank', '_blank')
  if (preview) preview.opener = null
  try {
    const { data } = await getHrPermissionDocument(item.id)
    const url = URL.createObjectURL(data)
    if (preview) {
      preview.location.replace(url)
    } else {
      const link = document.createElement('a')
      link.href = url
      link.download = `Surat_${item.type}_${item.employee_nik}_${item.id}`
      document.body.appendChild(link)
      link.click()
      link.remove()
    }
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  } catch (error) {
    preview?.close()
    errorMessage.value = apiError(error, 'Surat tidak ditemukan atau tidak dapat dibuka.')
  } finally {
    documentLoading.value = null
  }
}

onMounted(loadData)
</script>

<template>
  <section class="ess-page space-y-5">
    <header class="ess-header">
      <div>
        <h2 class="ess-title">Rekap Izin &amp; Sakit Karyawan</h2>
        <p class="ess-subtitle">
          Laporan pengajuan izin dan sakit karyawan beserta lampiran surat keterangan.
        </p>
      </div>
      <button
        type="button"
        class="ess-primary-btn"
        :disabled="exporting || loading || !records.length"
        @click="exportData"
      >
        <UIcon
          :name="exporting ? 'i-lucide-loader-circle' : 'i-lucide-download'"
          :class="['size-4', exporting && 'animate-spin']"
        />
        <span>{{ exporting ? 'Mengekspor...' : 'Ekspor Excel' }}</span>
      </button>
    </header>

    <AlertToastBridge :error="errorMessage" />

    <!-- 4-Column KPI Strip -->
    <div class="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <div class="ess-card p-4 sm:p-5">
        <p class="text-xs font-semibold uppercase tracking-wide text-muted">Total Pengajuan</p>
        <p class="mt-2 text-2xl font-bold tabular-nums text-blue-700 dark:text-blue-400">
          {{ summary.total_records || 0 }}
        </p>
      </div>
      <div class="ess-card p-4 sm:p-5">
        <p class="text-xs font-semibold uppercase tracking-wide text-muted">Total Karyawan</p>
        <p class="mt-2 text-2xl font-bold tabular-nums text-highlighted">
          {{ summary.total_employees || 0 }}
        </p>
      </div>
      <div class="ess-card p-4 sm:p-5">
        <p class="text-xs font-semibold uppercase tracking-wide text-muted">Hari Izin</p>
        <p class="mt-2 text-2xl font-bold tabular-nums text-highlighted">
          {{ summary.permission_days || 0 }}
        </p>
      </div>
      <div class="ess-card p-4 sm:p-5">
        <p class="text-xs font-semibold uppercase tracking-wide text-muted">Hari Sakit</p>
        <p class="mt-2 text-2xl font-bold tabular-nums text-amber-700 dark:text-amber-400">
          {{ summary.sick_days || 0 }}
        </p>
      </div>
    </div>

    <!-- Filter Bar -->
    <form class="ess-card grid gap-3 p-4 md:grid-cols-3 lg:grid-cols-6" @submit.prevent="loadData">
      <label class="block text-xs font-semibold text-muted">
        Nama / NIK
        <input
          v-model="filters.search"
          maxlength="100"
          placeholder="Cari nama atau NIK..."
          class="ess-input mt-1.5"
        />
      </label>

      <label class="block text-xs font-semibold text-muted">
        Departemen
        <select v-model="filters.department" class="ess-input mt-1.5">
          <option value="">Semua</option>
          <option v-for="d in departments" :key="d" :value="d">{{ d }}</option>
        </select>
      </label>

      <label class="block text-xs font-semibold text-muted">
        Jenis
        <select v-model="filters.type" class="ess-input mt-1.5">
          <option value="all">Semua</option>
          <option value="izin">Izin</option>
          <option value="sakit">Sakit</option>
        </select>
      </label>

      <label class="block text-xs font-semibold text-muted">
        Tanggal Mulai
        <input v-model="filters.start_date" type="date" class="ess-input mt-1.5" />
      </label>

      <label class="block text-xs font-semibold text-muted">
        Tanggal Selesai
        <input
          v-model="filters.end_date"
          type="date"
          :min="filters.start_date || undefined"
          class="ess-input mt-1.5"
        />
      </label>

      <label class="block text-xs font-semibold text-muted">
        Status
        <select v-model="filters.status" class="ess-input mt-1.5">
          <option v-for="(label, key) in statuses" :key="key" :value="key">{{ label }}</option>
        </select>
      </label>

      <div class="flex items-center justify-end gap-2 md:col-span-3 lg:col-span-6">
        <button type="button" class="ess-secondary-btn" @click="resetFilters">Reset</button>
        <button type="submit" class="ess-primary-btn" :disabled="loading">
          <UIcon name="i-lucide-search" class="size-4" />
          <span>Tampilkan</span>
        </button>
      </div>
    </form>

    <p class="text-xs text-muted">
      Jumlah hari adalah hari kalender dalam periode filter sesuai status pilihan, bukan perhitungan
      potongan gaji.
    </p>

    <!-- Data Card -->
    <section class="ess-card overflow-hidden">
      <div class="flex items-center justify-between gap-2 border-b border-default px-5 py-4">
        <h3 class="text-base font-bold text-highlighted">Daftar Pengajuan Izin &amp; Sakit</h3>
        <span class="text-xs text-muted">{{ visibleRange }}</span>
      </div>

      <div v-if="loading" class="px-5 py-12 text-center text-sm text-muted">
        Memuat laporan...
      </div>

      <div v-else-if="!records.length" class="px-5 py-12 text-center text-sm text-muted">
        Tidak ada pengajuan sesuai filter.
      </div>

      <template v-else>
        <!-- Mobile Card List -->
        <div class="divide-y divide-default lg:hidden">
          <article v-for="item in visibleRecords" :key="`mob-${item.id}`" class="space-y-2 p-4">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <p class="truncate text-sm font-semibold text-highlighted">
                  {{ item.employee_name }}
                </p>
                <p class="text-xs text-muted">{{ item.employee_nik }} · {{ item.department }}</p>
              </div>
              <UBadge
                :color="statusColor(item.status)"
                :label="item.status_label"
                variant="subtle"
                size="sm"
              />
            </div>
            <div class="flex flex-wrap items-center gap-2 text-xs text-muted">
              <UBadge
                :color="item.type === 'sakit' ? 'warning' : 'info'"
                variant="subtle"
                size="xs"
                :label="item.type === 'sakit' ? 'Sakit' : 'Izin'"
              />
              <span>{{ formatDate(item.start_date) }} - {{ formatDate(item.end_date) }}</span>
              <span>({{ item.days }} hari)</span>
            </div>
            <p v-if="item.reason" class="text-xs text-toned">{{ item.reason }}</p>
            <p v-if="item.reject_reason" class="text-xs font-medium text-rose-600 dark:text-rose-400">
              Alasan tolak: {{ item.reject_reason }}
            </p>
            <div v-if="item.has_document" class="pt-1">
              <button
                type="button"
                class="ess-secondary-btn !min-h-8 !px-3 !text-xs"
                :disabled="documentLoading !== null"
                @click="openDocument(item)"
              >
                <UIcon name="i-lucide-file-text" class="size-3.5 text-blue-700 dark:text-blue-400" />
                <span>{{ documentLoading === item.id ? 'Membuka...' : 'Lihat Surat' }}</span>
              </button>
            </div>
          </article>
        </div>

        <!-- Desktop Table -->
        <div class="hidden overflow-x-auto lg:block">
          <table class="w-full text-left">
            <thead class="border-b border-default bg-elevated/50">
              <tr>
                <th class="px-4 py-3">Karyawan</th>
                <th class="px-4 py-3">Departemen</th>
                <th class="px-4 py-3">Jenis</th>
                <th class="px-4 py-3">Periode</th>
                <th class="px-4 py-3">Hari</th>
                <th class="px-4 py-3">Alasan</th>
                <th class="px-4 py-3">Dokumen</th>
                <th class="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-default">
              <tr v-for="item in visibleRecords" :key="item.id">
                <td class="px-4 py-3">
                  <p class="font-semibold text-highlighted">{{ item.employee_name }}</p>
                  <p class="text-xs text-muted">{{ item.employee_nik }}</p>
                </td>
                <td class="px-4 py-3 text-muted">{{ item.department }}</td>
                <td class="px-4 py-3">
                  <UBadge
                    :color="item.type === 'sakit' ? 'warning' : 'info'"
                    variant="subtle"
                    size="sm"
                    :label="item.type === 'sakit' ? 'Sakit' : 'Izin'"
                  />
                </td>
                <td class="whitespace-nowrap px-4 py-3 text-highlighted">
                  {{ formatDate(item.start_date) }} - {{ formatDate(item.end_date) }}
                </td>
                <td class="px-4 py-3 tabular-nums font-medium text-highlighted">{{ item.days }}</td>
                <td class="max-w-56 px-4 py-3 text-xs text-muted">{{ item.reason || '-' }}</td>
                <td class="px-4 py-3">
                  <button
                    v-if="item.has_document"
                    type="button"
                    class="ess-secondary-btn !min-h-8 !px-3 !text-xs"
                    :disabled="documentLoading !== null"
                    @click="openDocument(item)"
                  >
                    <UIcon name="i-lucide-file-text" class="size-3.5 text-blue-700 dark:text-blue-400" />
                    <span>{{ documentLoading === item.id ? 'Membuka...' : 'Lihat Surat' }}</span>
                  </button>
                  <span v-else class="text-xs text-muted">-</span>
                </td>
                <td class="px-4 py-3">
                  <UBadge
                    :color="statusColor(item.status)"
                    :label="item.status_label"
                    variant="subtle"
                    size="sm"
                  />
                  <p
                    v-if="item.reject_reason"
                    class="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400"
                  >
                    {{ item.reject_reason }}
                  </p>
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
          show-controls
        />
      </div>
    </section>
  </section>
</template>
