<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { getAuditLogs } from '../services/navigationService'
import { formatDateTime } from '../utils/formatters'

const loading = ref(false)
const errorMessage = ref('')
const records = ref([])
const modules = ref([])
const pagination = ref({})
const hasSearched = ref(false)
const filters = reactive({
  start_date: '',
  end_date: '',
  module: '',
  action: '',
  q: '',
  page: 1,
  per_page: 15,
})

const actionColors = {
  created: 'success',
  updated: 'warning',
  deleted: 'error',
}
const hiddenChangeFields = ['created_at', 'updated_at', 'created_by', 'updated_by', 'deleted_at']

const hasRecords = computed(() => records.value.length > 0)
const formControlClass =
  'w-full rounded-md border border-default bg-default px-3 py-2 text-sm text-highlighted outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20'

function today() {
  return new Date().toISOString().slice(0, 10)
}

function daysAgo(days) {
  const date = new Date()
  date.setDate(date.getDate() - days)

  return date.toISOString().slice(0, 10)
}

function displayValue(value) {
  if (value === null || value === undefined || value === '') {
    return '-'
  }

  if (Array.isArray(value)) {
    return value.length ? value.join(', ') : '-'
  }

  if (typeof value === 'object') {
    return JSON.stringify(value)
  }

  return String(value)
}

function visibleChanges(record) {
  return (record.changes || []).filter((change) => !hiddenChangeFields.includes(change.field))
}

async function loadLogs(page = 1) {
  if (!filters.start_date || !filters.end_date) {
    errorMessage.value = 'Isi tanggal dari dan sampai dulu.'
    return
  }

  loading.value = true
  errorMessage.value = ''
  filters.page = page
  hasSearched.value = true

  try {
    const { data } = await getAuditLogs(filters)
    records.value = data.records || []
    modules.value = data.modules || []
    pagination.value = data.pagination || {}
    Object.assign(filters, data.filters || {}, { page })
  } catch {
    errorMessage.value = 'Log perubahan tidak dapat dimuat.'
  } finally {
    loading.value = false
  }
}

function resetFilters() {
  filters.start_date = daysAgo(30)
  filters.end_date = today()
  filters.module = ''
  filters.action = ''
  filters.q = ''
  filters.page = 1
  records.value = []
  pagination.value = {}
  hasSearched.value = false
  errorMessage.value = ''
}

onMounted(() => {
  filters.start_date = daysAgo(30)
  filters.end_date = today()
})
</script>

<template>
  <section class="ess-page space-y-5">
    <header class="ess-header">
      <div>
        <h2 class="ess-title">Log Perubahan</h2>
        <p class="ess-subtitle">Daftar audit trail perubahan data yang tersimpan di database.</p>
      </div>
      <UBadge color="primary" variant="subtle" size="md" :label="`${pagination.total || 0} perubahan`" />
    </header>

    <AlertToastBridge :error="errorMessage" />

    <form
      class="ess-card grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-6"
      @submit.prevent="loadLogs(1)"
    >
      <label class="block text-xs font-semibold text-muted">
        Dari
        <input v-model="filters.start_date" type="date" class="ess-input mt-1.5" />
      </label>
      <label class="block text-xs font-semibold text-muted">
        Sampai
        <input v-model="filters.end_date" type="date" class="ess-input mt-1.5" />
      </label>
      <label class="block text-xs font-semibold text-muted">
        Modul
        <select v-model="filters.module" class="ess-input mt-1.5">
          <option value="">Semua modul</option>
          <option v-for="module in modules" :key="module" :value="module">{{ module }}</option>
        </select>
      </label>
      <label class="block text-xs font-semibold text-muted">
        Aksi
        <select v-model="filters.action" class="ess-input mt-1.5">
          <option value="">Semua aksi</option>
          <option value="created">Dibuat</option>
          <option value="updated">Diubah</option>
          <option value="deleted">Dihapus</option>
        </select>
      </label>
      <label class="block text-xs font-semibold text-muted">
        Cari
        <input
          v-model="filters.q"
          type="search"
          class="ess-input mt-1.5"
          placeholder="Data, user, modul..."
        />
      </label>
      <div class="flex items-end gap-2">
        <button type="submit" class="ess-primary-btn" :disabled="loading">
          <UIcon name="i-lucide-search" class="size-4" />
          <span>Filter</span>
        </button>
        <button
          type="button"
          class="ess-secondary-btn"
          aria-label="Reset filter"
          @click="resetFilters"
        >
          <UIcon name="i-lucide-rotate-ccw" class="size-4 text-muted" />
        </button>
      </div>
    </form>

    <div v-if="!hasSearched && !loading" class="ess-card px-5 py-12 text-center text-sm text-muted">
      Pilih filter lalu tekan <strong>Filter</strong> untuk menampilkan log perubahan.
    </div>

    <div v-else-if="loading" class="ess-card px-5 py-12 text-center text-sm text-muted">
      Memuat log perubahan...
    </div>

    <div v-else-if="!hasRecords" class="ess-card px-5 py-12 text-center text-sm text-muted">
      Tidak ada perubahan pada rentang filter ini.
    </div>

    <div v-else class="space-y-4">
      <article v-for="record in records" :key="record.id" class="ess-card overflow-hidden">
        <div class="border-b border-default px-5 py-4">
          <div class="flex flex-wrap items-center gap-2">
            <UBadge
              :color="actionColors[record.action] || 'neutral'"
              variant="subtle"
              size="sm"
              :label="record.action_label"
            />
            <span class="text-sm font-bold text-highlighted">{{ record.module }}</span>
          </div>
          <h3 class="mt-2 text-base font-bold text-highlighted">
            {{ record.subject_label }}
          </h3>
          <p class="mt-0.5 text-xs text-muted">
            {{ record.actor_name }}
            <span v-if="record.actor_username">({{ record.actor_username }})</span> ·
            {{ formatDateTime(record.occurred_at) }}
          </p>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left">
            <thead class="border-b border-default bg-elevated/50">
              <tr>
                <th class="px-5 py-2.5">Field</th>
                <th class="px-5 py-2.5">Sebelumnya</th>
                <th class="px-5 py-2.5">Setelahnya</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-default">
              <tr v-for="change in visibleChanges(record)" :key="change.field">
                <td class="px-5 py-2.5 font-semibold text-highlighted">{{ change.label }}</td>
                <td class="px-5 py-2.5 text-muted">{{ displayValue(change.old) }}</td>
                <td class="px-5 py-2.5 text-highlighted">{{ displayValue(change.new) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </article>
    </div>

    <div v-if="pagination.last_page > 1" class="flex items-center justify-between">
      <p class="text-xs text-muted">
        {{ pagination.from }}-{{ pagination.to }} dari {{ pagination.total }}
      </p>
      <div class="flex gap-2">
        <button
          type="button"
          class="ess-secondary-btn !min-h-9 !px-3"
          :disabled="pagination.current_page <= 1 || loading"
          @click="loadLogs(pagination.current_page - 1)"
        >
          <UIcon name="i-lucide-chevron-left" class="size-4" />
        </button>
        <button
          type="button"
          class="ess-secondary-btn !min-h-9 !px-3"
          :disabled="pagination.current_page >= pagination.last_page || loading"
          @click="loadLogs(pagination.current_page + 1)"
        >
          <UIcon name="i-lucide-chevron-right" class="size-4" />
        </button>
      </div>
    </div>
  </section>
</template>
