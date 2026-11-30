<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import {
  deleteVisitorLog,
  exportVisitorLogs,
  getVisitorLogs,
} from '../services/visitorService'
import { notifier } from '../utils/notifications'
import { askConfirmation } from '../utils/confirmDialog'
import { apiError, formatDateTime } from '../utils/formatters'

const logs = ref([])
const kpi = ref({
  today_count: 0,
  this_week_count: 0,
  total_count: 0,
})
const loading = ref(false)
const exporting = ref(false)

const search = ref('')
const dateFilter = ref('')
const page = ref(1)
const perPage = ref(20)
const meta = ref({ current_page: 1, last_page: 1, total: 0 })

const publicVisitorUrl = computed(() => {
  if (typeof window !== 'undefined') {
    return `${window.location.origin}/visitor`
  }
  return '/visitor'
})

async function fetchLogs() {
  loading.value = true
  try {
    const { data } = await getVisitorLogs({
      search: search.value,
      date: dateFilter.value,
      page: page.value,
      per_page: perPage.value,
    })
    logs.value = data.data || []
    meta.value = data.meta || { current_page: 1, last_page: 1, total: 0 }
    if (data.kpi) {
      kpi.value = data.kpi
    }
  } catch (err) {
    notifier.error(apiError(err, 'Gagal memuat log data visitor.'))
  } finally {
    loading.value = false
  }
}

async function handleDelete(item) {
  const confirmed = await askConfirmation({
    title: 'Hapus Log Visitor',
    message: `Apakah Anda yakin ingin menghapus data kunjungan visitor "${item.nama_visitor}" (${item.nomor_kunjungan})?`,
    color: 'error',
    confirmLabel: 'Ya, Hapus',
    cancelLabel: 'Batal',
  })

  if (!confirmed) return

  try {
    await deleteVisitorLog(item.id)
    notifier.success('Data kunjungan visitor berhasil dihapus.')
    await fetchLogs()
  } catch (err) {
    notifier.error(apiError(err, 'Gagal menghapus log visitor.'))
  }
}

async function handleExport() {
  exporting.value = true
  try {
    const response = await exportVisitorLogs({
      search: search.value,
      date: dateFilter.value,
    })
    const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' })
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', `buku-tamu-visitor-${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
    notifier.success('Rekap log visitor berhasil diunduh.')
  } catch (err) {
    notifier.error(apiError(err, 'Gagal mengunduh rekap visitor.'))
  } finally {
    exporting.value = false
  }
}

function copyPublicLink() {
  if (navigator.clipboard) {
    navigator.clipboard.writeText(publicVisitorUrl.value)
    notifier.success('Link public buku tamu visitor berhasil disalin ke clipboard.')
  }
}

function resetFilter() {
  search.value = ''
  dateFilter.value = ''
  page.value = 1
  fetchLogs()
}

let searchTimer = null
watch([search, dateFilter], () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    page.value = 1
    fetchLogs()
  }, 300)
})

watch(page, () => {
  fetchLogs()
})

onMounted(() => {
  fetchLogs()
})
</script>

<template>
  <section class="ess-page space-y-5">
    <header class="ess-header">
      <div>
        <h2 class="ess-title">Buku Tamu / Visitor Log</h2>
        <p class="ess-subtitle">
          Pantau seluruh registrasi tamu dan pengunjung gedung secara real-time.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button type="button" class="ess-secondary-btn" @click="copyPublicLink">
          <UIcon name="i-lucide-copy" class="size-4 text-blue-700 dark:text-blue-400" />
          <span>Salin Link Visitor</span>
        </button>
        <button type="button" class="ess-primary-btn" :disabled="exporting" @click="handleExport">
          <UIcon name="i-lucide-download" class="size-4" />
          <span>{{ exporting ? 'Mengunduh...' : 'Export CSV' }}</span>
        </button>
      </div>
    </header>

    <!-- 3-Column KPI Strip -->
    <div class="ess-balance-strip">
      <div class="ess-balance-cell">
        <p class="ess-balance-value ess-balance-value--brand">{{ kpi.today_count }}</p>
        <p class="ess-balance-label">Tamu Hari Ini</p>
      </div>
      <div class="ess-balance-cell">
        <p class="ess-balance-value">{{ kpi.this_week_count }}</p>
        <p class="ess-balance-label">Minggu Ini</p>
      </div>
      <div class="ess-balance-cell">
        <p class="ess-balance-value">{{ kpi.total_count }}</p>
        <p class="ess-balance-label">Total Keseluruhan</p>
      </div>
    </div>

    <!-- Filter Toolbar -->
    <div class="ess-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex flex-1 flex-wrap items-center gap-2.5">
        <input
          v-model="search"
          type="search"
          placeholder="Cari no. kunjungan, identitas, nama, keperluan..."
          class="ess-input w-full sm:max-w-sm"
        />
        <input v-model="dateFilter" type="date" class="ess-input w-full sm:w-44" />
        <button
          v-if="search || dateFilter"
          type="button"
          class="ess-secondary-btn"
          @click="resetFilter"
        >
          Reset
        </button>
      </div>
      <div class="text-xs text-muted">
        Total: <strong class="text-highlighted">{{ meta.total }}</strong> kunjungan
      </div>
    </div>

    <!-- Table Card -->
    <div class="ess-card overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left">
          <thead class="border-b border-default bg-elevated/50">
            <tr>
              <th class="px-4 py-3">No. Tiket &amp; Waktu</th>
              <th class="px-4 py-3">Identitas &amp; Nama Tamu</th>
              <th class="px-4 py-3">Instansi &amp; Kontak</th>
              <th class="px-4 py-3">Tujuan &amp; Keperluan</th>
              <th class="px-4 py-3">IP &amp; Perangkat</th>
              <th class="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-default">
            <tr v-if="loading">
              <td colspan="6" class="py-12 text-center text-sm text-muted">
                Memuat log buku tamu visitor...
              </td>
            </tr>
            <tr v-else-if="logs.length === 0">
              <td colspan="6" class="py-12 text-center text-sm text-muted">
                Belum ada data kunjungan tamu ditemukan.
              </td>
            </tr>
            <tr v-for="item in logs" v-else :key="item.id">
              <td class="whitespace-nowrap px-4 py-3">
                <UBadge color="primary" variant="subtle" size="sm" class="font-mono font-bold">
                  {{ item.nomor_kunjungan }}
                </UBadge>
                <p class="mt-1 text-xs text-muted">
                  {{ formatDateTime(item.waktu_masuk || item.created_at) }}
                </p>
              </td>
              <td class="px-4 py-3">
                <p class="font-semibold text-highlighted">{{ item.nama_visitor }}</p>
                <p class="font-mono text-xs text-blue-700 dark:text-blue-400">
                  {{ item.nomor_identitas }}
                </p>
              </td>
              <td class="px-4 py-3">
                <p class="font-medium text-highlighted">{{ item.instansi || '-' }}</p>
                <p class="font-mono text-xs text-muted">{{ item.no_hp || '-' }}</p>
              </td>
              <td class="max-w-xs px-4 py-3">
                <p v-if="item.tujuan_bertemu" class="font-semibold text-highlighted">
                  Bertemu: {{ item.tujuan_bertemu }}
                </p>
                <p class="line-clamp-2 text-xs text-muted" :title="item.keperluan">
                  {{ item.keperluan }}
                </p>
              </td>
              <td class="max-w-[180px] px-4 py-3">
                <p class="font-mono text-xs text-muted">{{ item.ip_address || '-' }}</p>
                <p class="truncate text-xs text-muted" :title="item.user_agent">
                  {{ item.user_agent || '-' }}
                </p>
              </td>
              <td class="px-4 py-3 text-right">
                <UButton
                  size="xs"
                  color="error"
                  variant="soft"
                  icon="i-lucide-trash-2"
                  title="Hapus Log"
                  aria-label="Hapus Log"
                  @click="handleDelete(item)"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div
        v-if="meta.total > meta.per_page"
        class="flex items-center justify-between border-t border-default px-4 py-3"
      >
        <p class="text-xs text-muted">
          Menampilkan {{ logs.length }} dari total {{ meta.total }} kunjungan
        </p>
        <UPagination v-model="page" :page-count="meta.per_page" :total="meta.total" />
      </div>
    </div>
  </section>
</template>
