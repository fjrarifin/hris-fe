<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import VuePdfEmbed from 'vue-pdf-embed'
import {
  createHrContract,
  getHrContracts,
  getHrContractPdfPreview,
  getHrEmployeeContracts,
  updateHrContract,
} from '../services/hrService'
import { apiError, formatDate } from '../utils/formatters'

const route = useRoute()
const allowedStatuses = [
  'all',
  'active',
  'expiring_60_days',
  'expiring_45_days',
  'expiring_30_days',
  'expiring_two_months',
  'expiring_this_month',
  'expiring_next_month',
  'expired',
  'no_contract',
]

function normalizeStatus(status) {
  if (status === 'expiring_two_months') return 'expiring_60_days'
  return allowedStatuses.includes(status) ? status : 'all'
}

const filters = reactive({
  q: '',
  status: normalizeStatus(route.query.status),
})
const data = ref(null)
const detail = ref(null)
const activeDetailTab = ref('contracts')
const page = ref(1)
const loading = ref(false)
const loadingDetail = ref(false)
const saving = ref(false)
const detailCardRef = ref(null)
const formOpen = ref(false)
const editingId = ref(null)
const currentContractHasDocument = ref(false)
const replaceDocumentActive = ref(false)
const deleteDocumentPending = ref(false)
const form = reactive({
  jenis_kontrak: 'PKWT',
  status_kontrak: 'AKTIF',
  start_date: '',
  end_date: '',
  keterangan: '',
  document: null,
})
const message = ref('')
const errorMessage = ref('')
const documentPreview = reactive({ open: false, title: '', url: '', contractId: null })
const loadingDocument = ref(false)
let searchTimer = null

const hasActiveContract = computed(() =>
  (detail.value?.contracts ?? []).some((contract) => contract.status === 'AKTIF'),
)

const flattenedAuditLogs = computed(() =>
  (detail.value?.audit_logs || []).flatMap((log) =>
    (log.changes?.length
      ? log.changes
      : [{ field: 'action', label: 'Aktivitas', old: '-', new: actionLabel(log.action) }]
    ).map((change, index) => ({
      id: `${log.id}-${change.field}-${index}`,
      date: formatDate(log.created_at),
      time: new Date(log.created_at).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      changed_by_name: log.changed_by_name,
      source_label: log.source_label,
      subject_label: log.subject_label,
      label: change.label,
      old: change.old,
      new: change.new,
    })),
  ),
)

const summaryCards = computed(() => {
  if (!data.value?.summary) return []
  const s = data.value.summary
  return [
    {
      key: 'active',
      label: 'Kontrak Berjalan',
      value: s.active ?? 0,
      valueClass: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      key: 'expiring_60_days',
      label: 'Berakhir 46–60 Hari',
      value: s.expiring_60_days ?? 0,
      valueClass: 'text-blue-600 dark:text-blue-400',
    },
    {
      key: 'expiring_45_days',
      label: 'Berakhir 31–45 Hari',
      value: s.expiring_45_days ?? 0,
      valueClass: 'text-amber-600 dark:text-amber-400',
    },
    {
      key: 'expiring_30_days',
      label: 'Berakhir 0–30 Hari',
      value: s.expiring_30_days ?? 0,
      valueClass: 'text-rose-600 dark:text-rose-400',
    },
    {
      key: 'expired',
      label: 'Sudah Berakhir',
      value: s.expired ?? 0,
      valueClass: 'text-slate-700 dark:text-slate-300',
    },
    {
      key: 'no_contract',
      label: 'Belum Ada Kontrak',
      value: s.no_contract ?? 0,
      valueClass: 'text-sky-600 dark:text-sky-400',
    },
  ]
})

const stateLabels = {
  active: 'Aktif',
  expiring_this_month: 'Berakhir Bulan Ini',
  expiring_next_month: 'Berakhir Bulan Depan',
  expired: 'Berakhir',
  no_contract: 'Belum Ada Kontrak',
}

function stateLabel(state) {
  return stateLabels[state] || state
}

function stateColor(state) {
  return (
    {
      active: 'success',
      expiring_this_month: 'error',
      expiring_next_month: 'warning',
      expired: 'neutral',
      no_contract: 'info',
    }[state] || 'neutral'
  )
}

function auditValue(value) {
  if (Array.isArray(value)) {
    return value.length ? value.join(', ') : '-'
  }
  return value === null || value === undefined || value === '' ? '-' : value
}

function actionLabel(action) {
  return action === 'created' ? 'Dibuat' : action === 'deleted' ? 'Dihapus' : 'Diubah'
}

function initials(name) {
  return String(name || '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase()
}

function toggleStatusCard(key) {
  filters.status = filters.status === key ? 'all' : key
}

function clearForm() {
  editingId.value = null
  form.jenis_kontrak = 'PKWT'
  form.status_kontrak = 'AKTIF'
  form.start_date = ''
  form.end_date = ''
  form.keterangan = ''
  form.document = null
  currentContractHasDocument.value = false
  replaceDocumentActive.value = false
  deleteDocumentPending.value = false
}

async function load(requestedPage = 1) {
  loading.value = true
  errorMessage.value = ''
  try {
    data.value = (await getHrContracts({ ...filters, page: requestedPage })).data
    page.value = data.value.pagination.current_page
  } catch (error) {
    errorMessage.value = apiError(error, 'Data kontrak tidak dapat dimuat.')
  } finally {
    loading.value = false
  }
}

async function openDetail(nik, scrollToDetail = true) {
  loadingDetail.value = true
  formOpen.value = false
  activeDetailTab.value = 'contracts'
  clearForm()
  errorMessage.value = ''
  if (scrollToDetail) {
    await nextTick()
    const el = detailCardRef.value?.$el || detailCardRef.value
    el?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }

  try {
    detail.value = (await getHrEmployeeContracts(nik)).data
  } catch (error) {
    errorMessage.value = apiError(error, 'Riwayat kontrak tidak dapat dimuat.')
  } finally {
    loadingDetail.value = false
  }
}

function closeDetail() {
  detail.value = null
  formOpen.value = false
  clearForm()
}

function createContract() {
  clearForm()
  activeDetailTab.value = 'contracts'
  formOpen.value = true
}

function editContract(contract) {
  editingId.value = contract.id
  form.jenis_kontrak = contract.contract_type || 'PKWT'
  form.status_kontrak = contract.status
  form.start_date = contract.start_date || ''
  form.end_date = contract.end_date || ''
  form.keterangan = contract.description || ''
  form.document = null
  currentContractHasDocument.value = contract.has_document
  replaceDocumentActive.value = false
  deleteDocumentPending.value = false
  activeDetailTab.value = 'contracts'
  formOpen.value = true
}

function selectDocument(event) {
  form.document = event.target.files[0] || null
}

function activateReplaceDocument() {
  replaceDocumentActive.value = true
  deleteDocumentPending.value = false
  form.document = null
}

function cancelReplaceDocument() {
  replaceDocumentActive.value = false
  deleteDocumentPending.value = false
  form.document = null
}

function deleteDocumentAction() {
  deleteDocumentPending.value = true
  replaceDocumentActive.value = false
  form.document = null
}

function closeDocumentPreview() {
  if (documentPreview.url) URL.revokeObjectURL(documentPreview.url)
  documentPreview.open = false
  documentPreview.title = ''
  documentPreview.url = ''
  documentPreview.contractId = null
}

function pdfBlobUrl(contentBase64, mimeType) {
  const bytes = Uint8Array.from(atob(contentBase64), (character) => character.charCodeAt(0))
  return URL.createObjectURL(new Blob([bytes], { type: mimeType }))
}

async function previewDocument(contract) {
  closeDocumentPreview()
  documentPreview.open = true
  documentPreview.title = `Kontrak ke-${contract.contract_number}`
  documentPreview.contractId = contract.id
  loadingDocument.value = true
  errorMessage.value = ''

  try {
    const response = await getHrContractPdfPreview(contract.id)
    documentPreview.url = pdfBlobUrl(response.data.content_base64, response.data.mime_type)
  } catch (error) {
    closeDocumentPreview()
    errorMessage.value = apiError(error, 'Dokumen kontrak tidak dapat ditampilkan.')
  } finally {
    loadingDocument.value = false
  }
}

async function saveContract() {
  saving.value = true
  message.value = ''
  errorMessage.value = ''
  const values = {
    jenis_kontrak: form.jenis_kontrak,
    status_kontrak: form.status_kontrak,
    start_date: form.start_date,
    end_date: form.end_date,
    keterangan: form.keterangan || null,
  }
  const payload = new FormData()
  Object.entries(values).forEach(([key, value]) => {
    if (value !== null) payload.append(key, value)
  })
  if (editingId.value) {
    payload.append('_method', 'PUT')
    if (deleteDocumentPending.value) {
      payload.append('document', 'null')
    } else if (form.document) {
      payload.append('document', form.document)
    }
  } else if (form.document) {
    payload.append('document', form.document)
  }

  try {
    const response = editingId.value
      ? await updateHrContract(editingId.value, payload)
      : await createHrContract(detail.value.employee.nik, payload)
    message.value = response.data.message
    formOpen.value = false
    await Promise.all([openDetail(detail.value.employee.nik, false), load(page.value)])
  } catch (error) {
    errorMessage.value = apiError(error, 'Kontrak tidak dapat disimpan.')
  } finally {
    saving.value = false
  }
}

watch(
  () => filters.q,
  () => {
    clearTimeout(searchTimer)
    searchTimer = setTimeout(() => load(1), 300)
  },
)

watch(
  () => filters.status,
  () => {
    load(1)
  },
)

watch(
  () => route.query.status,
  (status) => {
    filters.status = normalizeStatus(status)
  },
)

onBeforeUnmount(() => {
  clearTimeout(searchTimer)
  closeDocumentPreview()
})
onMounted(() => load())
</script>

<template>
  <section class="ess-page space-y-5">
    <!-- Header -->
    <header class="ess-header !mb-0">
      <div>
        <h1 class="ess-title">Kontrak Karyawan</h1>
        <p class="ess-subtitle">
          Pantau masa berlaku kontrak berjalan, kontrak yang segera berakhir, dan kelola dokumen
          riwayat kontrak karyawan.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <RouterLink to="/hr/dashboard" class="ess-secondary-btn">
          <UIcon name="i-lucide-layout-dashboard" class="size-4" />
          <span>Dashboard HR</span>
        </RouterLink>
        <button type="button" class="ess-primary-btn" :disabled="loading" @click="load(page)">
          <UIcon name="i-lucide-refresh-cw" class="size-4" :class="{ 'animate-spin': loading }" />
          <span>Perbarui</span>
        </button>
      </div>
    </header>

    <AlertToastBridge :message="message" :error="errorMessage" />

    <!-- Interactive KPI Filter Strip -->
    <div v-if="data" class="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
      <button
        v-for="card in summaryCards"
        :key="card.key"
        type="button"
        class="ess-card flex flex-col justify-between p-4 text-left transition"
        :class="
          filters.status === card.key
            ? 'border-blue-600 ring-2 ring-blue-600/15 dark:border-blue-400'
            : 'hover:border-blue-300 dark:hover:border-blue-500/40'
        "
        @click="toggleStatusCard(card.key)"
      >
        <span class="text-xs font-medium text-slate-500 dark:text-slate-400">{{ card.label }}</span>
        <strong class="mt-2 text-2xl font-bold tracking-tight" :class="card.valueClass">
          {{ Number(card.value).toLocaleString('id-ID') }}
        </strong>
      </button>
    </div>

    <!-- Main Contract Directory Card -->
    <article class="ess-card overflow-hidden">
      <div class="border-b border-slate-200 p-4 sm:px-5 dark:border-slate-800">
        <form
          class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"
          @submit.prevent="load(1)"
        >
          <div>
            <h2 class="text-base font-bold text-slate-900 dark:text-slate-100">
              Daftar Kontrak Karyawan
            </h2>
            <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Klik kartu ringkasan di atas atau pilih kondisi kontrak untuk memfilter daftar.
            </p>
          </div>
          <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div class="relative w-full sm:w-64">
              <UIcon
                name="i-lucide-search"
                class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
              />
              <input
                v-model="filters.q"
                type="search"
                placeholder="Cari nama, NIK, jabatan, dept..."
                class="ess-input pl-9"
              />
            </div>
            <select v-model="filters.status" class="ess-input w-full sm:w-48">
              <option value="all">Semua kondisi</option>
              <option value="active">Kontrak berjalan</option>
              <option value="expiring_60_days">Berakhir 46-60 hari</option>
              <option value="expiring_45_days">Berakhir 31-45 hari</option>
              <option value="expiring_30_days">Berakhir 0-30 hari</option>
              <option value="expired">Sudah berakhir</option>
              <option value="no_contract">Belum ada kontrak</option>
            </select>
            <button
              v-if="filters.status !== 'all' || filters.q"
              type="button"
              class="ess-secondary-btn px-3"
              title="Reset filter"
              @click="filters.q = ''; filters.status = 'all'"
            >
              <UIcon name="i-lucide-rotate-ccw" class="size-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </form>
      </div>

      <div v-if="loading && !data" class="py-12 text-center text-sm text-slate-500">
        Memuat kontrak karyawan...
      </div>

      <template v-else-if="data">
        <!-- Mobile Card List -->
        <div class="divide-y divide-slate-100 lg:hidden dark:divide-slate-800">
          <div
            v-for="record in data.records"
            :key="`m-${record.nik}`"
            class="space-y-2.5 p-4"
            :class="detail?.employee?.nik === record.nik && 'bg-blue-50/50 dark:bg-blue-500/10'"
          >
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <p class="font-semibold text-slate-900 dark:text-slate-100">{{ record.name }}</p>
                <p class="text-xs text-slate-500 dark:text-slate-400">
                  {{ record.nik }} • {{ record.position }}
                </p>
                <p class="text-xs text-slate-500 dark:text-slate-400">{{ record.department }}</p>
              </div>
              <UBadge
                :label="stateLabel(record.contract_state)"
                :color="stateColor(record.contract_state)"
                variant="soft"
                size="xs"
              />
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
              <div>
                <template v-if="record.contract">
                  <strong>{{ record.contract.contract_type }} #{{ record.contract.contract_number }}</strong>
                  · {{ formatDate(record.contract.start_date) }} – {{ formatDate(record.contract.end_date) }}
                </template>
                <span v-else class="text-slate-400">Belum ada kontrak</span>
              </div>
              <button
                type="button"
                class="ess-secondary-btn py-1 text-xs"
                @click="openDetail(record.nik)"
              >
                Kelola ({{ record.contracts_count }})
              </button>
            </div>
          </div>
          <p v-if="!data.records.length" class="p-8 text-center text-sm text-slate-500">
            Tidak ada karyawan pada filter kontrak ini.
          </p>
        </div>

        <!-- Desktop Table -->
        <div class="hidden overflow-x-auto lg:block">
          <table class="w-full text-left text-sm">
            <thead>
              <tr class="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-800/30 dark:text-slate-400">
                <th class="px-4 py-3">Karyawan</th>
                <th class="px-4 py-3">Departemen</th>
                <th class="px-4 py-3">Kontrak Aktif</th>
                <th class="px-4 py-3">Periode</th>
                <th class="px-4 py-3">Kondisi</th>
                <th class="px-4 py-3">Riwayat</th>
                <th class="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
              <tr
                v-for="record in data.records"
                :key="record.nik"
                class="cursor-pointer transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                :class="detail?.employee?.nik === record.nik && 'bg-blue-50/60 dark:bg-blue-500/10'"
                @click="openDetail(record.nik)"
              >
                <td class="px-4 py-3">
                  <p class="font-semibold text-slate-900 dark:text-slate-100">{{ record.name }}</p>
                  <p class="text-xs text-slate-500 dark:text-slate-400">
                    {{ record.nik }} • {{ record.position }}
                  </p>
                </td>
                <td class="px-4 py-3 text-slate-600 dark:text-slate-300">{{ record.department }}</td>
                <td class="px-4 py-3">
                  <template v-if="record.contract">
                    <span class="font-semibold text-slate-900 dark:text-slate-100">
                      {{ record.contract.contract_type }}
                    </span>
                    <span class="ml-1 text-xs text-slate-500 dark:text-slate-400">
                      Ke-{{ record.contract.contract_number }}
                    </span>
                  </template>
                  <span v-else class="text-slate-400">-</span>
                </td>
                <td class="px-4 py-3 text-xs text-slate-700 whitespace-nowrap dark:text-slate-200">
                  <template v-if="record.contract">
                    {{ formatDate(record.contract.start_date) }} –
                    {{ formatDate(record.contract.end_date) }}
                  </template>
                  <span v-else class="text-slate-400">-</span>
                </td>
                <td class="px-4 py-3">
                  <UBadge
                    :label="stateLabel(record.contract_state)"
                    :color="stateColor(record.contract_state)"
                    variant="soft"
                    size="xs"
                  />
                  <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Status: {{ record.employee_status }}
                  </p>
                </td>
                <td class="px-4 py-3 text-xs font-medium text-slate-600 dark:text-slate-300">
                  {{ record.contracts_count }} kontrak
                </td>
                <td class="px-4 py-3 text-right" @click.stop>
                  <button
                    type="button"
                    class="ess-secondary-btn py-1 text-xs"
                    @click="openDetail(record.nik)"
                  >
                    <UIcon name="i-lucide-folder-open" class="size-3.5" />
                    <span>Kelola</span>
                  </button>
                </td>
              </tr>
              <tr v-if="!data.records.length">
                <td colspan="7" class="p-8 text-center text-sm text-slate-500">
                  Tidak ada karyawan pada filter kontrak ini.
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div
          v-if="data?.pagination.total"
          class="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 sm:flex-row dark:border-slate-800"
        >
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Menampilkan {{ data.pagination.from }}–{{ data.pagination.to }} dari
            {{ data.pagination.total }} karyawan
          </p>
          <UPagination
            :page="page"
            :total="data.pagination.total"
            :items-per-page="data.pagination.per_page"
            show-controls
            @update:page="load"
          />
        </div>
      </template>
    </article>

    <!-- Focused Employee Contract Detail Card (Tabbed: Kontrak & Log Perubahan) -->
    <article
      v-if="detail || loadingDetail"
      ref="detailCardRef"
      class="ess-card overflow-hidden"
    >
      <div v-if="loadingDetail" class="flex flex-col items-center justify-center gap-2 py-14 text-sm text-slate-500">
        <UIcon name="i-lucide-loader-circle" class="size-6 animate-spin text-blue-600" />
        <span>Memuat riwayat kontrak...</span>
      </div>

      <template v-else-if="detail">
        <!-- Detail Header -->
        <div class="flex flex-col justify-between gap-4 border-b border-slate-200 p-5 sm:flex-row sm:items-center dark:border-slate-800">
          <div class="flex items-center gap-3.5">
            <span class="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-sm font-bold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
              {{ initials(detail.employee.name) }}
            </span>
            <div>
              <h2 class="text-base font-bold text-slate-900 dark:text-slate-100">
                {{ detail.employee.name }}
              </h2>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                {{ detail.employee.nik }} • {{ detail.employee.department }}
              </p>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              class="ess-primary-btn"
              :disabled="hasActiveContract"
              :title="hasActiveContract ? 'Nonaktifkan kontrak aktif terlebih dahulu' : 'Tambah kontrak baru'"
              @click="createContract"
            >
              <UIcon name="i-lucide-plus" class="size-4" />
              <span>Tambah Kontrak Baru</span>
            </button>
            <button type="button" class="ess-secondary-btn px-2.5" title="Tutup panel" @click="closeDetail">
              <UIcon name="i-lucide-x" class="size-4" />
            </button>
          </div>
        </div>

        <div
          v-if="hasActiveContract"
          class="flex items-center gap-2 border-b border-amber-200/80 bg-amber-50/70 px-5 py-2.5 text-xs text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300"
        >
          <UIcon name="i-lucide-info" class="size-3.5 shrink-0" />
          <span>Karyawan masih memiliki kontrak aktif. Nonaktifkan kontrak aktif terlebih dahulu sebelum menambahkan kontrak baru.</span>
        </div>

        <!-- Underline Tabs -->
        <div class="flex items-center gap-6 border-b border-slate-200 px-5 pt-3 dark:border-slate-800">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 border-b-2 pb-3 text-sm font-semibold transition"
            :class="
              activeDetailTab === 'contracts'
                ? 'border-blue-600 text-blue-700 dark:border-blue-400 dark:text-blue-300'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            "
            @click="activeDetailTab = 'contracts'"
          >
            <span>Riwayat Kontrak</span>
            <span class="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {{ detail.contracts.length }}
            </span>
          </button>

          <button
            type="button"
            class="inline-flex items-center gap-1.5 border-b-2 pb-3 text-sm font-semibold transition"
            :class="
              activeDetailTab === 'audit'
                ? 'border-blue-600 text-blue-700 dark:border-blue-400 dark:text-blue-300'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            "
            @click="activeDetailTab = 'audit'"
          >
            <span>Log Perubahan</span>
            <span class="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {{ flattenedAuditLogs.length }}
            </span>
          </button>
        </div>

        <!-- Tab 1: Contracts + Inline Form -->
        <div v-if="activeDetailTab === 'contracts'" class="p-5 space-y-5">
          <form
            v-if="formOpen"
            class="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/30"
            @submit.prevent="saveContract"
          >
            <div class="mb-4 flex items-center justify-between">
              <h3 class="text-sm font-bold text-slate-900 dark:text-slate-100">
                {{ editingId ? 'Edit Kontrak' : 'Tambah Kontrak Baru' }}
              </h3>
              <button type="button" class="text-xs font-medium text-slate-500 hover:text-slate-800" @click="formOpen = false">
                Tutup
              </button>
            </div>

            <div class="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-5">
              <label class="flex flex-col gap-1">
                <span class="text-xs font-semibold text-slate-600 dark:text-slate-300">Jenis Kontrak</span>
                <select v-model="form.jenis_kontrak" required class="ess-input">
                  <option value="PKWT">PKWT</option>
                  <option value="PKWTT">PKWTT</option>
                </select>
              </label>

              <label class="flex flex-col gap-1">
                <span class="text-xs font-semibold text-slate-600 dark:text-slate-300">Status Kontrak</span>
                <select v-model="form.status_kontrak" required class="ess-input">
                  <option value="AKTIF">AKTIF</option>
                  <option value="NONAKTIF">TIDAK AKTIF</option>
                </select>
              </label>

              <label class="flex flex-col gap-1">
                <span class="text-xs font-semibold text-slate-600 dark:text-slate-300">Tanggal Mulai</span>
                <input v-model="form.start_date" type="date" required class="ess-input" />
              </label>

              <label class="flex flex-col gap-1">
                <span class="text-xs font-semibold text-slate-600 dark:text-slate-300">Tanggal Selesai</span>
                <input v-model="form.end_date" type="date" required class="ess-input" />
              </label>

              <label class="flex flex-col gap-1">
                <span class="text-xs font-semibold text-slate-600 dark:text-slate-300">Keterangan</span>
                <input
                  v-model="form.keterangan"
                  type="text"
                  placeholder="Catatan kontrak"
                  class="ess-input"
                />
              </label>

              <div class="sm:col-span-2 xl:col-span-5">
                <span class="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Dokumen Kontrak (Opsional, PDF, maks. 10 MB)
                </span>

                <div
                  v-if="editingId && currentContractHasDocument && !deleteDocumentPending"
                  class="mt-2 flex flex-wrap items-center gap-2"
                >
                  <span class="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                    <UIcon name="i-lucide-file-check-2" class="size-3.5" />
                    Sudah ada dokumen
                  </span>
                  <button
                    v-if="!replaceDocumentActive"
                    type="button"
                    class="ess-secondary-btn py-1 text-xs"
                    @click="activateReplaceDocument"
                  >
                    Ganti Dokumen
                  </button>
                  <button
                    v-if="!replaceDocumentActive"
                    type="button"
                    class="ess-secondary-btn py-1 text-xs text-rose-600"
                    @click="deleteDocumentAction"
                  >
                    Hapus Dokumen
                  </button>
                  <button
                    v-if="replaceDocumentActive"
                    type="button"
                    class="ess-secondary-btn py-1 text-xs"
                    @click="cancelReplaceDocument"
                  >
                    Batal Ganti
                  </button>
                </div>

                <div v-else-if="editingId && deleteDocumentPending" class="mt-2 flex items-center gap-2">
                  <span class="rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
                    Dokumen akan dihapus saat disimpan
                  </span>
                  <button type="button" class="ess-secondary-btn py-1 text-xs" @click="cancelReplaceDocument">
                    Batal Hapus
                  </button>
                </div>

                <input
                  v-if="!editingId || !currentContractHasDocument || replaceDocumentActive"
                  type="file"
                  accept=".pdf,application/pdf"
                  class="ess-input mt-2"
                  @change="selectDocument"
                />
              </div>
            </div>

            <div class="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
              <p class="text-xs text-slate-500 dark:text-slate-400">
                Durasi kontrak dihitung otomatis dari tanggal mulai hingga tanggal selesai.
              </p>
              <div class="flex items-center gap-2">
                <button type="button" class="ess-secondary-btn" @click="formOpen = false">Batal</button>
                <button type="submit" class="ess-primary-btn" :disabled="saving">
                  {{ saving ? 'Menyimpan...' : 'Simpan Kontrak' }}
                </button>
              </div>
            </div>
          </form>

          <div class="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table class="w-full text-left text-sm">
              <thead>
                <tr class="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-800/30 dark:text-slate-400">
                  <th class="px-4 py-3">Kontrak</th>
                  <th class="px-4 py-3">Jenis</th>
                  <th class="px-4 py-3">Periode</th>
                  <th class="px-4 py-3">Durasi</th>
                  <th class="px-4 py-3">Status</th>
                  <th class="px-4 py-3">Keterangan</th>
                  <th class="px-4 py-3">Dokumen</th>
                  <th class="px-4 py-3">Kondisi</th>
                  <th class="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                <tr v-for="contract in detail.contracts" :key="contract.id">
                  <td class="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">
                    Kontrak ke-{{ contract.contract_number }}
                  </td>
                  <td class="px-4 py-3 text-slate-700 dark:text-slate-200">{{ contract.contract_type }}</td>
                  <td class="px-4 py-3 text-xs whitespace-nowrap text-slate-700 dark:text-slate-200">
                    {{ formatDate(contract.start_date) }} – {{ formatDate(contract.end_date) }}
                  </td>
                  <td class="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">{{ contract.duration_label }}</td>
                  <td class="px-4 py-3 text-xs font-semibold text-slate-700 dark:text-slate-200">{{ contract.status }}</td>
                  <td class="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">{{ contract.description || '-' }}</td>
                  <td class="px-4 py-3">
                    <button
                      v-if="contract.has_document"
                      type="button"
                      class="ess-secondary-btn py-1 text-xs"
                      :disabled="loadingDocument && documentPreview.contractId === contract.id"
                      @click="previewDocument(contract)"
                    >
                      <UIcon name="i-lucide-file-text" class="size-3.5" />
                      <span>Lihat PDF</span>
                    </button>
                    <span v-else class="text-xs text-slate-400">-</span>
                  </td>
                  <td class="px-4 py-3">
                    <UBadge :label="stateLabel(contract.state)" :color="stateColor(contract.state)" variant="soft" size="xs" />
                  </td>
                  <td class="px-4 py-3 text-right">
                    <button type="button" class="ess-secondary-btn py-1 text-xs" @click="editContract(contract)">
                      Edit
                    </button>
                  </td>
                </tr>
                <tr v-if="!detail.contracts.length">
                  <td colspan="9" class="p-8 text-center text-sm text-slate-500">
                    Karyawan ini belum memiliki kontrak. Tambahkan kontrak pertamanya.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Tab 2: Audit Logs -->
        <div v-else class="p-5">
          <div v-if="flattenedAuditLogs.length" class="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table class="w-full text-left text-sm">
              <thead>
                <tr class="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-800/30 dark:text-slate-400">
                  <th class="px-4 py-3">Tanggal</th>
                  <th class="px-4 py-3">Jam</th>
                  <th class="px-4 py-3">Diubah Oleh</th>
                  <th class="px-4 py-3">Kontrak</th>
                  <th class="px-4 py-3">Field</th>
                  <th class="px-4 py-3">Sebelumnya</th>
                  <th class="px-4 py-3">Menjadi</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                <tr v-for="log in flattenedAuditLogs" :key="log.id">
                  <td class="px-4 py-3 text-xs whitespace-nowrap text-slate-600 dark:text-slate-300">{{ log.date }}</td>
                  <td class="px-4 py-3 text-xs whitespace-nowrap text-slate-500 dark:text-slate-400">{{ log.time }}</td>
                  <td class="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">{{ log.changed_by_name }}</td>
                  <td class="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">{{ log.subject_label }}</td>
                  <td class="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">{{ log.label }}</td>
                  <td class="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">{{ auditValue(log.old) }}</td>
                  <td class="px-4 py-3 text-xs font-medium text-slate-900 dark:text-slate-100">{{ auditValue(log.new) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-else class="py-10 text-center text-sm text-slate-500">
            Belum ada riwayat perubahan kontrak untuk karyawan ini.
          </p>
        </div>
      </template>
    </article>

    <!-- PDF Preview Modal -->
    <div
      v-if="documentPreview.open"
      class="ess-modal-backdrop"
      role="dialog"
      aria-modal="true"
      :aria-label="documentPreview.title"
    >
      <button
        type="button"
        class="absolute inset-0"
        aria-label="Tutup dokumen kontrak"
        @click="closeDocumentPreview"
      />
      <div class="ess-modal-panel relative flex h-[86vh] w-full max-w-4xl flex-col overflow-hidden">
        <div class="mb-4 flex items-start justify-between gap-4 border-b border-slate-200 pb-3 dark:border-slate-800">
          <div>
            <h3 class="text-base font-bold text-slate-900 dark:text-slate-100">
              {{ documentPreview.title }}
            </h3>
            <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Pratinjau dokumen PDF kontrak karyawan.
            </p>
          </div>
          <UButton
            color="neutral"
            variant="ghost"
            size="sm"
            icon="i-lucide-x"
            aria-label="Tutup"
            @click="closeDocumentPreview"
          />
        </div>
        <div v-if="loadingDocument" class="flex flex-1 items-center justify-center text-sm text-slate-500">
          Memuat dokumen kontrak...
        </div>
        <div
          v-else-if="documentPreview.url"
          class="flex-1 overflow-y-auto rounded-xl border border-slate-200 bg-slate-100 p-4 dark:border-slate-800 dark:bg-slate-950"
        >
          <VuePdfEmbed :source="documentPreview.url" />
        </div>
      </div>
    </div>
  </section>
</template>
