<script setup>
import { onMounted, reactive, ref } from 'vue'
import { getStaffOvertimeHistory } from '../services/staffService'
import { apiError, formatDate, statusColor, statusLabel } from '../utils/formatters'

const loading = ref(true)
const errorMessage = ref('')
const data = ref(null)

const filters = reactive({
  periodKey: '',
  status: '',
  search: '',
})

let searchDebounce = null

async function load() {
  loading.value = true
  errorMessage.value = ''
  try {
    const params = {}
    if (filters.periodKey) {
      const [periodStart, periodEnd] = filters.periodKey.split('|')
      if (periodStart) params.period_start = periodStart
      if (periodEnd) params.period_end = periodEnd
    }
    if (filters.status) params.status = filters.status
    if (filters.search.trim()) params.search = filters.search.trim()

    data.value = (await getStaffOvertimeHistory(params)).data
  } catch (error) {
    errorMessage.value = apiError(error, 'Gagal memuat rekap lembur Anda.')
  } finally {
    loading.value = false
  }
}

function handleSearchInput() {
  if (searchDebounce) window.clearTimeout(searchDebounce)
  searchDebounce = window.setTimeout(load, 300)
}

function resetFilters() {
  filters.periodKey = ''
  filters.status = ''
  filters.search = ''
  load()
}

onMounted(load)
</script>

<template>
  <section class="recruitment-page space-y-6 p-4 sm:p-6 lg:p-8">
    <AlertToastBridge :error="errorMessage" />

    <UCard>
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 class="text-2xl font-semibold text-highlighted">Lembur Saya</h2>
          <p class="mt-2 text-sm text-muted">
            Lihat riwayat lembur Anda per periode cut-off (tanggal 25 s/d 24 bulan berikutnya) lengkap dengan durasi,
            alasan lembur, pengaju, dan status persetujuan.
          </p>
        </div>
        <UButton color="neutral" variant="outline" size="sm" icon="i-lucide-refresh-cw" :loading="loading"
          @click="load">
          Muat Ulang
        </UButton>
      </div>
    </UCard>

    <!-- Summary Cards -->
    <div v-if="data" class="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <UCard>
        <div class="text-xs font-medium text-muted">Total Jam Disetujui</div>
        <div class="mt-1.5 text-2xl font-bold text-highlighted">
          {{ data.summary.approved_duration_label }}
        </div>
        <div class="mt-1 text-xs text-muted">
          {{ data.summary.approved_count }} pengajuan disetujui
        </div>
      </UCard>

      <UCard>
        <div class="text-xs font-medium text-muted">Total Pengajuan</div>
        <div class="mt-1.5 text-2xl font-bold text-highlighted">
          {{ data.summary.total_requests }}
        </div>
        <div class="mt-1 text-xs text-muted">Sesuai filter periode</div>
      </UCard>

      <UCard>
        <div class="text-xs font-medium text-muted">Menunggu Persetujuan</div>
        <div class="mt-1.5 text-2xl font-bold text-amber-600 dark:text-amber-400">
          {{ data.summary.pending_count }}
        </div>
        <div class="mt-1 text-xs text-muted">Sedang diproses atasan / HR</div>
      </UCard>

      <UCard>
        <div class="text-xs font-medium text-muted">Ditolak / Dibatalkan</div>
        <div class="mt-1.5 text-2xl font-bold text-rose-600 dark:text-rose-400">
          {{ data.summary.rejected_count }}
        </div>
        <div class="mt-1 text-xs text-muted">Cek catatan pada tabel</div>
      </UCard>
    </div>

    <!-- Filter & Table -->
    <div class="overflow-hidden rounded-xl border border-default bg-default">
      <div
        class="flex flex-col gap-3 border-b border-default p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div class="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <select v-model="filters.periodKey"
            class="w-full rounded-lg border border-default bg-default px-3 py-2 text-sm text-highlighted"
            @change="load">
            <option value="">Semua Periode</option>
            <option v-for="period in data?.available_periods || []" :key="period.key" :value="period.key">
              Periode {{ period.label }}
            </option>
          </select>

          <select v-model="filters.status"
            class="w-full rounded-lg border border-default bg-default px-3 py-2 text-sm text-highlighted"
            @change="load">
            <option value="">Semua Status</option>
            <option value="approved">Disetujui</option>
            <option value="pending">Menunggu</option>
            <option value="rejected">Ditolak</option>
          </select>

          <input v-model="filters.search" type="search" placeholder="Cari alasan lembur / pengaju..."
            class="w-full rounded-lg border border-default bg-default px-3 py-2 text-sm text-highlighted"
            @input="handleSearchInput" />
        </div>

        <UButton v-if="filters.periodKey || filters.status || filters.search" color="neutral" variant="ghost" size="sm"
          @click="resetFilters">
          Reset Filter
        </UButton>
      </div>

      <div v-if="loading" class="py-16 text-center">
        <UIcon name="i-lucide-loader-circle" class="mx-auto size-7 animate-spin text-primary" />
        <p class="mt-3 text-sm text-muted">Memuat riwayat lembur...</p>
      </div>

      <div v-else-if="!data?.items?.length" class="py-16 text-center">
        <UIcon name="i-lucide-clock-4" class="mx-auto size-10 text-muted" />
        <p class="mt-3 text-sm font-medium text-highlighted">Belum ada riwayat lembur.</p>
        <p class="mt-1 text-xs text-muted">
          Data lembur yang diajukan atasan untuk Anda pada periode ini akan muncul otomatis di halaman ini.
        </p>
      </div>

      <div v-else class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead>
            <tr class="border-b border-default uppercase">
              <th class="px-5 py-3.5">Tanggal</th>
              <th class="px-5 py-3.5">Jam &amp; Durasi</th>
              <th class="px-5 py-3.5">Alasan Lembur</th>
              <th class="px-5 py-3.5">Diajukan Oleh</th>
              <th class="px-5 py-3.5">Status</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-default">
            <tr v-for="item in data.items" :key="item.id" class="transition hover:bg-elevated/40">
              <td class="whitespace-nowrap px-5 py-4">
                <div class="font-medium text-highlighted">{{ formatDate(item.date) }}</div>
                <div class="mt-0.5 text-xs text-muted">Periode {{ item.period_label }}</div>
              </td>
              <td class="whitespace-nowrap px-5 py-4">
                <div class="font-semibold text-highlighted">
                  {{ item.start_time }} – {{ item.end_time }}
                </div>
                <div class="mt-0.5 text-xs text-muted">{{ item.duration_label }}</div>
              </td>
              <td class="min-w-[260px] px-5 py-4">
                <p class="text-highlighted leading-relaxed">{{ item.reason }}</p>
                <p v-if="item.reject_reason"
                  class="mt-1.5 rounded-lg bg-rose-500/10 px-2.5 py-1.5 text-xs text-rose-600 dark:text-rose-400">
                  <strong>Alasan ditolak:</strong> {{ item.reject_reason }}
                </p>
              </td>
              <td class="whitespace-nowrap px-5 py-4 text-muted">
                {{ item.requested_by }}
              </td>
              <td class="whitespace-nowrap px-5 py-4">
                <UBadge :color="statusColor(item.status)" variant="subtle">
                  {{ statusLabel(item.status) }}
                </UBadge>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>
