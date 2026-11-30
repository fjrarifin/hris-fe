<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { RouterLink } from 'vue-router'
import {
  getHrRecruitmentRequests,
  getHrRecruitmentRequestOptions,
  decideHrRecruitmentRequest,
  updateHrRecruitmentRequestHiring,
  getHrVacancies,
} from '../services/hrService'
import { apiError, formatDate } from '../utils/formatters'

const records = ref([])
const vacancies = ref([])
const recruiters = ref([])
const allEmployees = ref([])
const search = ref('')
const filterStatus = ref('all')
const filterHiringStatus = ref('all')
const filterHiringType = ref('all')
const message = ref('')
const errorMessage = ref('')
const isSubmitting = ref(false)
const loading = ref(false)

const decideDialogOpen = ref(false)
const hiringDialogOpen = ref(false)
const detailDialogOpen = ref(false)
const selectedRecord = ref(null)

const decideForm = reactive({
  id: null,
  title: '',
  requester_name: '',
  quantity: 1,
  status: 'approved',
  hrd_notes: '',
  vacancy_link_mode: 'new',
  vacancy_id: '',
  pic_hiring_nik: '',
  start_date: '',
  finished_date: '',
})

const hiringForm = reactive({
  id: null,
  title: '',
  hiring_status: 'ongoing',
  pic_hiring_nik: '',
  start_date: '',
  finished_date: '',
  hrd_notes: '',
  vacancy_id: '',
  vacancy_link_mode: 'none',
  vacancy: null,
})

const formControlClass = 'ess-input'

const stats = computed(() => {
  const total = records.value.length
  const pending = records.value.filter((r) => r.status === 'pending').length
  const approved = records.value.filter((r) => r.status === 'approved').length
  const ongoing = records.value.filter((r) => r.hiring_status === 'ongoing').length
  const hired = records.value.filter((r) => r.hiring_status === 'hired').length
  return { total, pending, approved, ongoing, hired }
})

const filteredRecords = computed(() => {
  const keyword = search.value.trim().toLowerCase()
  return records.value.filter((record) => {
    const requesterName = record.requester?.nama_karyawan || ''
    const matchesKeyword =
      record.title.toLowerCase().includes(keyword) ||
      (record.department || '').toLowerCase().includes(keyword) ||
      (record.unit || '').toLowerCase().includes(keyword) ||
      requesterName.toLowerCase().includes(keyword) ||
      (record.pic_hiring_name || '').toLowerCase().includes(keyword) ||
      (record.replaced_employee_name || '').toLowerCase().includes(keyword)

    const matchesStatus = filterStatus.value === 'all' || record.status === filterStatus.value
    const matchesHiringStatus =
      filterHiringStatus.value === 'all' || record.hiring_status === filterHiringStatus.value
    const matchesHiringType =
      filterHiringType.value === 'all' || record.hiring_type === filterHiringType.value

    return matchesKeyword && matchesStatus && matchesHiringStatus && matchesHiringType
  })
})

async function load() {
  loading.value = true
  try {
    const [reqsRes, vacsRes, optsRes] = await Promise.all([
      getHrRecruitmentRequests(),
      getHrVacancies(),
      getHrRecruitmentRequestOptions(),
    ])
    records.value = reqsRes.data
    vacancies.value = vacsRes.data.filter((v) => v.status === 'open')
    recruiters.value = optsRes.data.recruiters || []
    allEmployees.value = optsRes.data.all_employees || []
  } catch (error) {
    errorMessage.value = apiError(error)
  } finally {
    loading.value = false
  }
}

function openDetailDialog(item) {
  selectedRecord.value = item
  detailDialogOpen.value = true
}

function closeDetailDialog() {
  detailDialogOpen.value = false
  selectedRecord.value = null
}

function openDecideDialog(item) {
  Object.assign(decideForm, {
    id: item.id,
    title: item.title,
    requester_name: item.requester?.nama_karyawan || item.requester_nik,
    quantity: item.quantity,
    status: 'approved',
    hrd_notes: item.hrd_notes || '',
    vacancy_link_mode: 'new',
    vacancy_id: item.vacancy_id || '',
    pic_hiring_nik: item.pic_hiring_nik || '',
    start_date: item.start_date || '',
    finished_date: item.finished_date || '',
  })
  decideDialogOpen.value = true
}

function closeDecideDialog() {
  decideDialogOpen.value = false
}

async function submitDecision() {
  if (isSubmitting.value) return
  isSubmitting.value = true
  message.value = ''
  errorMessage.value = ''

  try {
    const payload = {
      status: decideForm.status,
      hrd_notes: decideForm.hrd_notes,
      vacancy_link_mode: decideForm.status === 'approved' ? decideForm.vacancy_link_mode : 'none',
      vacancy_id:
        decideForm.status === 'approved' && decideForm.vacancy_link_mode === 'existing'
          ? decideForm.vacancy_id
          : null,
      pic_hiring_nik: decideForm.pic_hiring_nik || null,
      start_date: decideForm.start_date || null,
      finished_date: decideForm.finished_date || null,
    }
    const response = await decideHrRecruitmentRequest(decideForm.id, payload)
    message.value = response.data.message || 'Keputusan berhasil disimpan.'
    closeDecideDialog()
    await load()
  } catch (error) {
    errorMessage.value = apiError(error)
  } finally {
    isSubmitting.value = false
  }
}

function openHiringDialog(item) {
  Object.assign(hiringForm, {
    id: item.id,
    title: item.title,
    hiring_status: item.hiring_status || 'ongoing',
    pic_hiring_nik: item.pic_hiring_nik || '',
    start_date: item.start_date || '',
    finished_date: item.finished_date || '',
    hrd_notes: item.hrd_notes || '',
    vacancy_id: item.vacancy_id || '',
    vacancy_link_mode: 'none',
    vacancy: item.vacancy || null,
  })
  hiringDialogOpen.value = true
}

function closeHiringDialog() {
  hiringDialogOpen.value = false
}

async function submitHiringUpdate() {
  if (isSubmitting.value) return
  isSubmitting.value = true
  message.value = ''
  errorMessage.value = ''

  try {
    const payload = {
      hiring_status: hiringForm.hiring_status,
      pic_hiring_nik: hiringForm.pic_hiring_nik || null,
      start_date: hiringForm.start_date || null,
      finished_date: hiringForm.finished_date || null,
      hrd_notes: hiringForm.hrd_notes || null,
      vacancy_link_mode: hiringForm.vacancy_link_mode || 'none',
      vacancy_id: hiringForm.vacancy_link_mode === 'existing' ? (hiringForm.vacancy_id || null) : null,
    }
    const response = await updateHrRecruitmentRequestHiring(hiringForm.id, payload)
    message.value = response.data.message || 'Status operasional rekrutmen berhasil diperbarui.'
    closeHiringDialog()
    await load()
  } catch (error) {
    errorMessage.value = apiError(error)
  } finally {
    isSubmitting.value = false
  }
}

function getStatusColor(status) {
  switch (status) {
    case 'approved':
      return 'success'
    case 'rejected':
      return 'danger'
    default:
      return 'neutral'
  }
}

function getHiringStatusColor(status) {
  switch (status) {
    case 'accepted':
      return 'info'
    case 'ongoing':
      return 'primary'
    case 'hired':
      return 'success'
    case 'canceled':
      return 'neutral'
    case 'rejected':
      return 'danger'
    default:
      return 'warning'
  }
}

function getApprovalStepLabel(item) {
  if (item.status === 'rejected') return 'Ditolak'
  if (item.status === 'approved' || item.approval_step === 'completed') return 'Disetujui'
  switch (item.approval_step) {
    case 'manager':
      return 'Menunggu Manager Dept'
    case 'gm':
      return 'Menunggu GM'
    case 'hrbp':
      return 'Menunggu Manager HRBP'
    default:
      return 'Review'
  }
}

onMounted(load)
</script>

<template>
  <section class="ess-page space-y-5">
    <header class="ess-header !mb-0">
      <div>
        <h1 class="ess-title">Persetujuan Lowongan</h1>
        <p class="ess-subtitle">
          Tinjau persetujuan bertingkat (Manager, GM, HRBP), kelola PIC recruiter, dan pantau status
          pemenuhan manpower.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <RouterLink :to="{ name: 'hr-recruitment-dashboard' }" class="ess-secondary-btn">
          <UIcon name="i-lucide-chart-no-axes-combined" class="size-4" />
          <span>Dashboard</span>
        </RouterLink>
        <button type="button" class="ess-primary-btn" :disabled="loading" @click="load">
          <UIcon name="i-lucide-refresh-cw" class="size-4" :class="{ 'animate-spin': loading }" />
          <span>Perbarui</span>
        </button>
      </div>
    </header>

    <AlertToastBridge :message="message" :error="errorMessage" />

    <!-- KPI Strip -->
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      <div class="ess-card p-4">
        <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Total Pengajuan</p>
        <p class="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">{{ stats.total }}</p>
      </div>
      <div class="ess-card p-4">
        <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Menunggu Approval</p>
        <p class="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">{{ stats.pending }}</p>
      </div>
      <div class="ess-card p-4">
        <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Disetujui</p>
        <p class="mt-1 text-2xl font-bold text-sky-600 dark:text-sky-400">{{ stats.approved }}</p>
      </div>
      <div class="ess-card p-4">
        <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Proses Sourcing</p>
        <p class="mt-1 text-2xl font-bold text-blue-600 dark:text-blue-400">{{ stats.ongoing }}</p>
      </div>
      <div class="ess-card p-4">
        <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Terpenuhi (Hired)</p>
        <p class="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">{{ stats.hired }}</p>
      </div>
    </div>

    <!-- Main Card -->
    <article class="ess-card overflow-hidden">
      <div class="border-b border-slate-200 p-4 sm:px-5 dark:border-slate-800">
        <div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 class="text-base font-bold text-slate-900 dark:text-slate-100">
              Semua Pengajuan Manpower
            </h2>
            <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Filter dan kelola persetujuan serta status rekrutmen lapangan.
            </p>
          </div>
          <div class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center">
            <select v-model="filterStatus" class="ess-input lg:w-40">
              <option value="all">Semua Approval</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
            <select v-model="filterHiringStatus" class="ess-input lg:w-44">
              <option value="all">Semua Status Hiring</option>
              <option value="pending">Pending</option>
              <option value="accepted">Accepted</option>
              <option value="ongoing">Ongoing</option>
              <option value="hired">Hired</option>
              <option value="canceled">Canceled</option>
              <option value="rejected">Rejected</option>
            </select>
            <select v-model="filterHiringType" class="ess-input lg:w-40">
              <option value="all">Semua Jenis</option>
              <option value="new_hiring">New Hiring</option>
              <option value="replacement">Replacement</option>
            </select>
            <div class="relative lg:w-56">
              <UIcon
                name="i-lucide-search"
                class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
              />
              <input
                v-model="search"
                type="search"
                placeholder="Cari posisi, pengaju, PIC..."
                class="ess-input pl-9"
              />
            </div>
          </div>
        </div>
      </div>

      <!-- Mobile Card List -->
      <div class="divide-y divide-slate-100 lg:hidden dark:divide-slate-800">
        <div
          v-for="item in filteredRecords"
          :key="`m-${item.id}`"
          class="space-y-2.5 p-4"
          @click="openDetailDialog(item)"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <p class="font-semibold text-slate-900 dark:text-slate-100">{{ item.title }}</p>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                {{ item.requester?.nama_karyawan || item.requester_nik }} • {{ item.department || '-' }}
              </p>
            </div>
            <UBadge :color="getHiringStatusColor(item.hiring_status || 'pending')" variant="soft" size="xs">
              {{ (item.hiring_status || 'pending').toUpperCase() }}
            </UBadge>
          </div>

          <div class="flex flex-wrap items-center gap-1.5 text-xs">
            <UBadge :color="getStatusColor(item.status)" variant="soft" size="xs">
              {{ getApprovalStepLabel(item) }}
            </UBadge>
            <UBadge
              :color="item.hiring_type === 'replacement' ? 'warning' : 'primary'"
              variant="soft"
              size="xs"
            >
              {{ item.hiring_type === 'replacement' ? 'Replacement' : 'New Hiring' }}
            </UBadge>
            <span class="text-slate-500 dark:text-slate-400">{{ item.quantity }} Orang</span>
          </div>

          <div class="flex items-center justify-between gap-2 pt-1 text-xs" @click.stop>
            <span class="text-slate-500 dark:text-slate-400">
              PIC: {{ item.pic_hiring_name || 'Belum di-assign' }}
            </span>
            <div class="flex items-center gap-1.5">
              <button type="button" class="ess-secondary-btn px-2.5 py-1 text-xs" @click="openDetailDialog(item)">
                Detail
              </button>
              <button
                v-if="item.status === 'pending'"
                type="button"
                class="ess-primary-btn px-2.5 py-1 text-xs"
                @click="openDecideDialog(item)"
              >
                Proses
              </button>
              <button
                v-else
                type="button"
                class="ess-secondary-btn px-2.5 py-1 text-xs"
                @click="openHiringDialog(item)"
              >
                Kelola
              </button>
            </div>
          </div>
        </div>
        <p v-if="!filteredRecords.length" class="p-8 text-center text-sm text-slate-500">
          Pengajuan manpower tidak ditemukan.
        </p>
      </div>

      <!-- Desktop Table -->
      <div class="hidden overflow-x-auto lg:block">
        <table class="w-full text-left text-sm">
          <thead>
            <tr class="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-800/30 dark:text-slate-400">
              <th class="px-4 py-3">Pengaju</th>
              <th class="px-4 py-3">Posisi &amp; Kebutuhan</th>
              <th class="px-4 py-3">Jenis &amp; Status</th>
              <th class="px-4 py-3">Alur Approval</th>
              <th class="px-4 py-3">Status Hiring</th>
              <th class="px-4 py-3">PIC Hiring</th>
              <th class="px-4 py-3">Target / Selesai</th>
              <th class="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr
              v-for="item in filteredRecords"
              :key="item.id"
              class="cursor-pointer transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
              @click="openDetailDialog(item)"
            >
              <td class="px-4 py-3">
                <p class="font-semibold text-slate-900 dark:text-slate-100">
                  {{ item.requester?.nama_karyawan || item.requester_nik }}
                </p>
                <p class="text-xs text-slate-500 dark:text-slate-400">{{ item.department || '-' }}</p>
              </td>
              <td class="px-4 py-3">
                <p class="font-semibold text-slate-900 dark:text-slate-100">{{ item.title }}</p>
                <p class="text-xs text-slate-500 dark:text-slate-400">
                  Unit: {{ item.unit || '-' }} • <strong>{{ item.quantity }} Orang</strong>
                </p>
                <div v-if="item.status === 'approved'" class="mt-1">
                  <span
                    v-if="item.vacancy"
                    class="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400"
                  >
                    <UIcon name="i-lucide-check-circle-2" class="size-3.5" />
                    Loker Terhubung (#{{ item.vacancy.id }})
                  </span>
                  <span
                    v-else
                    class="inline-flex items-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-400"
                  >
                    <UIcon name="i-lucide-alert-triangle" class="size-3.5" />
                    Belum ada loker
                  </span>
                </div>
              </td>
              <td class="px-4 py-3">
                <div class="flex flex-col items-start gap-1">
                  <UBadge
                    :color="item.hiring_type === 'replacement' ? 'warning' : 'primary'"
                    variant="soft"
                    size="xs"
                  >
                    {{ item.hiring_type === 'replacement' ? 'Replacement' : 'New Hiring' }}
                  </UBadge>
                  <span class="text-xs text-slate-500 dark:text-slate-400">
                    {{ (item.employment_status || 'PKWT').toUpperCase() }}
                  </span>
                  <span
                    v-if="item.hiring_type === 'replacement' && item.replaced_employee_name"
                    class="max-w-[150px] truncate text-xs text-slate-500 dark:text-slate-400"
                    :title="`Menggantikan: ${item.replaced_employee_name}`"
                  >
                    Gantikan: {{ item.replaced_employee_name }}
                  </span>
                </div>
              </td>
              <td class="px-4 py-3">
                <UBadge :color="getStatusColor(item.status)" variant="soft" size="xs">
                  {{ getApprovalStepLabel(item) }}
                </UBadge>
                <p v-if="item.requires_gm" class="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                  + Review GM
                </p>
              </td>
              <td class="px-4 py-3">
                <UBadge :color="getHiringStatusColor(item.hiring_status || 'pending')" variant="soft" size="xs">
                  {{ (item.hiring_status || 'pending').toUpperCase() }}
                </UBadge>
              </td>
              <td class="px-4 py-3">
                <span v-if="item.pic_hiring_name" class="font-medium text-slate-900 dark:text-slate-100">
                  {{ item.pic_hiring_name }}
                </span>
                <span v-else class="text-xs text-slate-400">Belum di-assign</span>
              </td>
              <td class="px-4 py-3 text-xs">
                <p v-if="item.start_date" class="text-slate-700 dark:text-slate-200">
                  Mulai: {{ formatDate(item.start_date) }}
                </p>
                <p v-if="item.finished_date" class="text-emerald-600 dark:text-emerald-400">
                  Selesai: {{ formatDate(item.finished_date) }}
                </p>
                <span v-if="!item.start_date && !item.finished_date" class="text-slate-400">-</span>
              </td>
              <td class="px-4 py-3 text-right whitespace-nowrap" @click.stop>
                <div class="flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    class="ess-secondary-btn px-2.5 py-1 text-xs"
                    @click="openDetailDialog(item)"
                  >
                    Detail
                  </button>
                  <button
                    v-if="item.status === 'pending'"
                    type="button"
                    class="ess-primary-btn px-2.5 py-1 text-xs"
                    @click="openDecideDialog(item)"
                  >
                    Proses
                  </button>
                  <button
                    v-else
                    type="button"
                    class="ess-secondary-btn px-2.5 py-1 text-xs"
                    @click="openHiringDialog(item)"
                  >
                    Kelola
                  </button>
                </div>
              </td>
            </tr>
            <tr v-if="!filteredRecords.length">
              <td colspan="8" class="p-8 text-center text-sm text-slate-500">
                Pengajuan manpower tidak ditemukan.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </article>

    <!-- Detail Dialog -->
    <div
      v-if="detailDialogOpen && selectedRecord"
      class="ess-modal-backdrop"
      role="dialog"
      aria-modal="true"
    >
      <button type="button" class="absolute inset-0" aria-label="Tutup" @click="closeDetailDialog" />
      <div class="ess-modal-panel relative flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden">
        <div class="flex items-start justify-between gap-4 border-b border-slate-200 pb-3 dark:border-slate-800">
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <h3 class="text-base font-bold text-slate-900 dark:text-slate-100">
                {{ selectedRecord.title }}
              </h3>
              <UBadge :color="getHiringStatusColor(selectedRecord.hiring_status || 'pending')" variant="soft" size="xs">
                {{ (selectedRecord.hiring_status || 'pending').toUpperCase() }}
              </UBadge>
            </div>
            <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Pengaju: {{ selectedRecord.requester?.nama_karyawan || selectedRecord.requester_nik }}
              ({{ selectedRecord.department }} - {{ selectedRecord.unit }})
            </p>
          </div>
          <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-x" @click="closeDetailDialog" />
        </div>

        <div class="my-4 max-h-[65vh] space-y-4 overflow-y-auto pr-1 text-xs">
          <!-- Stepper Persetujuan -->
          <div class="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
            <p class="font-semibold text-slate-900 dark:text-slate-100">Status Persetujuan Bertingkat</p>
            <div class="space-y-2">
              <div class="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900">
                <div>
                  <p class="font-medium text-slate-900 dark:text-slate-100">1. Manager Departemen</p>
                  <p class="text-xs text-slate-500 dark:text-slate-400">
                    {{ selectedRecord.manager_name || 'Menunggu penentuan' }}
                  </p>
                </div>
                <UBadge
                  :color="selectedRecord.manager_status === 'approved' ? 'success' : selectedRecord.manager_status === 'rejected' ? 'danger' : 'warning'"
                  variant="soft"
                  size="xs"
                >
                  {{ (selectedRecord.manager_status || 'pending').toUpperCase() }}
                </UBadge>
              </div>
              <div
                v-if="selectedRecord.requires_gm"
                class="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900"
              >
                <div>
                  <p class="font-medium text-slate-900 dark:text-slate-100">2. General Manager (GM)</p>
                  <p class="text-xs text-slate-500 dark:text-slate-400">
                    {{ selectedRecord.gm_name || 'Riswan Septiawan (GM)' }}
                  </p>
                </div>
                <UBadge
                  :color="selectedRecord.gm_status === 'approved' ? 'success' : selectedRecord.gm_status === 'rejected' ? 'danger' : 'neutral'"
                  variant="soft"
                  size="xs"
                >
                  {{ (selectedRecord.gm_status || 'pending').toUpperCase() }}
                </UBadge>
              </div>
              <div class="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900">
                <div>
                  <p class="font-medium text-slate-900 dark:text-slate-100">
                    {{ selectedRecord.requires_gm ? '3. Manager HRBP' : '2. Manager HRBP' }}
                  </p>
                  <p class="text-xs text-slate-500 dark:text-slate-400">
                    {{ selectedRecord.hrbp_name || 'Akmal Rahman (HRBP)' }}
                  </p>
                </div>
                <UBadge
                  :color="selectedRecord.hrbp_status === 'approved' ? 'success' : selectedRecord.hrbp_status === 'rejected' ? 'danger' : 'neutral'"
                  variant="soft"
                  size="xs"
                >
                  {{ (selectedRecord.hrbp_status || 'pending').toUpperCase() }}
                </UBadge>
              </div>
            </div>
          </div>

          <!-- Parameter Informasi -->
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div class="space-y-1 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <span class="block text-slate-500 dark:text-slate-400">Jenis Kebutuhan</span>
              <strong class="block text-sm text-slate-900 dark:text-slate-100">
                {{ selectedRecord.hiring_type === 'replacement' ? 'Replacement (Penggantian)' : 'New Hiring' }}
              </strong>
              <div
                v-if="selectedRecord.hiring_type === 'replacement'"
                class="border-t border-slate-100 pt-1.5 text-slate-500 dark:border-slate-800 dark:text-slate-400"
              >
                Menggantikan: <strong>{{ selectedRecord.replaced_employee_name }}</strong>
                ({{ selectedRecord.replaced_employee_position }})
              </div>
            </div>
            <div class="space-y-1 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <span class="block text-slate-500 dark:text-slate-400">Status Hubungan Kerja</span>
              <strong class="block text-sm text-slate-900 dark:text-slate-100">
                {{ (selectedRecord.employment_status || 'PKWT').toUpperCase() }}
              </strong>
              <span class="block border-t border-slate-100 pt-1.5 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                Jumlah: <strong class="text-slate-900 dark:text-slate-100">{{ selectedRecord.quantity }} Orang</strong>
              </span>
            </div>
          </div>

          <!-- Pelaporan Tim -->
          <div class="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
            <p class="font-semibold text-slate-900 dark:text-slate-100">Struktur Pelaporan &amp; Rekrutmen</p>
            <div class="grid grid-cols-2 gap-2">
              <div>
                <span class="block text-slate-500 dark:text-slate-400">Direct Report</span>
                <strong class="text-slate-900 dark:text-slate-100">{{ selectedRecord.direct_report_name || '-' }}</strong>
              </div>
              <div>
                <span class="block text-slate-500 dark:text-slate-400">PIC Rekrutmen (HR)</span>
                <strong class="text-slate-900 dark:text-slate-100">{{ selectedRecord.pic_hiring_name || 'Belum di-assign' }}</strong>
              </div>
            </div>
            <div
              v-if="selectedRecord.subordinates && selectedRecord.subordinates.length > 0"
              class="border-t border-slate-100 pt-2 dark:border-slate-800"
            >
              <span class="mb-1 block text-slate-500 dark:text-slate-400">Subordinate (Bawahan)</span>
              <div class="flex flex-wrap gap-1.5">
                <span
                  v-for="sub in selectedRecord.subordinates"
                  :key="sub.nik"
                  class="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {{ sub.nama_karyawan }} ({{ sub.posisi }})
                </span>
              </div>
            </div>
          </div>

          <div v-if="selectedRecord.description" class="space-y-1 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
            <span class="block text-slate-500 dark:text-slate-400">Justifikasi Kebutuhan</span>
            <p class="whitespace-pre-wrap text-slate-800 dark:text-slate-200">{{ selectedRecord.description }}</p>
          </div>
          <div v-if="selectedRecord.hrd_notes" class="space-y-1 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
            <span class="block text-slate-500 dark:text-slate-400">Catatan HRD</span>
            <p class="whitespace-pre-wrap text-slate-800 dark:text-slate-200">{{ selectedRecord.hrd_notes }}</p>
          </div>
        </div>

        <div class="flex justify-end gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
          <button type="button" class="ess-secondary-btn" @click="closeDetailDialog">Tutup</button>
          <button
            v-if="selectedRecord.status === 'pending'"
            type="button"
            class="ess-primary-btn"
            @click="closeDetailDialog(); openDecideDialog(selectedRecord)"
          >
            Proses Keputusan
          </button>
          <button
            v-else
            type="button"
            class="ess-primary-btn"
            @click="closeDetailDialog(); openHiringDialog(selectedRecord)"
          >
            Kelola Status Operasional
          </button>
        </div>
      </div>
    </div>

    <!-- Decide Dialog -->
    <div v-if="decideDialogOpen" class="ess-modal-backdrop" role="dialog" aria-modal="true">
      <button type="button" class="absolute inset-0" aria-label="Tutup" @click="closeDecideDialog" />
      <div class="ess-modal-panel relative max-h-[88vh] w-full max-w-lg overflow-y-auto">
        <div class="mb-4 flex items-start justify-between gap-4 border-b border-slate-200 pb-3 dark:border-slate-800">
          <div>
            <h3 class="text-base font-bold text-slate-900 dark:text-slate-100">
              Proses Keputusan Manpower
            </h3>
            <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {{ decideForm.title }} ({{ decideForm.quantity }} Orang) oleh {{ decideForm.requester_name }}
            </p>
          </div>
          <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-x" @click="closeDecideDialog" />
        </div>

        <form class="space-y-4" @submit.prevent="submitDecision">
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Keputusan</label>
            <select v-model="decideForm.status" :class="formControlClass">
              <option value="approved">Setujui (Approved)</option>
              <option value="rejected">Tolak (Rejected)</option>
            </select>
          </div>

          <div
            v-if="decideForm.status === 'approved'"
            class="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40"
          >
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Link Lowongan Kerja
              </label>
              <select v-model="decideForm.vacancy_link_mode" :class="formControlClass">
                <option value="new">Buat lowongan baru otomatis</option>
                <option value="existing">Hubungkan ke lowongan yang sudah ada</option>
                <option value="none">Setujui saja (belum dibuatkan lowongan)</option>
              </select>
            </div>
            <div v-if="decideForm.vacancy_link_mode === 'existing'">
              <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Pilih Lowongan Aktif
              </label>
              <select v-model="decideForm.vacancy_id" required :class="formControlClass">
                <option value="">Pilih lowongan...</option>
                <option v-for="v in vacancies" :key="v.id" :value="v.id">
                  {{ v.title }} ({{ v.department || 'Tanpa Divisi' }})
                </option>
              </select>
            </div>
            <div>
              <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Tugaskan PIC Recruiter (Opsional)
              </label>
              <select v-model="decideForm.pic_hiring_nik" :class="formControlClass">
                <option value="">-- Belum Ditugaskan --</option>
                <option v-for="r in recruiters" :key="r.nik" :value="r.nik">
                  {{ r.nama_karyawan }} ({{ r.posisi_title || 'HR' }})
                </option>
              </select>
            </div>
          </div>

          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Catatan Keputusan / HRD Notes
            </label>
            <textarea
              v-model="decideForm.hrd_notes"
              rows="3"
              placeholder="Tuliskan catatan dari HRD (wajib diisi jika ditolak)"
              :required="decideForm.status === 'rejected'"
              :class="formControlClass"
            />
          </div>

          <div class="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button type="button" class="ess-secondary-btn" @click="closeDecideDialog">Batal</button>
            <button type="submit" class="ess-primary-btn" :disabled="isSubmitting">
              {{ isSubmitting ? 'Menyimpan...' : 'Simpan Keputusan' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Manage Hiring Dialog -->
    <div v-if="hiringDialogOpen" class="ess-modal-backdrop" role="dialog" aria-modal="true">
      <button type="button" class="absolute inset-0" aria-label="Tutup" @click="closeHiringDialog" />
      <div class="ess-modal-panel relative max-h-[88vh] w-full max-w-lg overflow-y-auto">
        <div class="mb-4 flex items-start justify-between gap-4 border-b border-slate-200 pb-3 dark:border-slate-800">
          <div>
            <h3 class="text-base font-bold text-slate-900 dark:text-slate-100">
              Kelola Operasional Rekrutmen
            </h3>
            <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Posisi: {{ hiringForm.title }}
            </p>
          </div>
          <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-x" @click="closeHiringDialog" />
        </div>

        <form class="space-y-4" @submit.prevent="submitHiringUpdate">
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Status Operasional Hiring
            </label>
            <select v-model="hiringForm.hiring_status" required :class="formControlClass">
              <option value="accepted">Accepted (Pengajuan Diterima)</option>
              <option value="ongoing">Ongoing (Proses Sourcing &amp; Interview)</option>
              <option value="hired">Hired (Kandidat Terpilih &amp; Terpenuhi)</option>
              <option value="canceled">Canceled (Dibatalkan)</option>
              <option value="rejected">Rejected (Ditolak)</option>
            </select>
          </div>

          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              PIC Hiring (Recruiter Ditugaskan)
            </label>
            <select v-model="hiringForm.pic_hiring_nik" :class="formControlClass">
              <option value="">-- Pilih PIC Recruiter --</option>
              <option v-for="r in recruiters" :key="r.nik" :value="r.nik">
                {{ r.nama_karyawan }} ({{ r.posisi_title || 'HR' }})
              </option>
            </select>
          </div>

          <!-- Integrasi Lowongan Kerja -->
          <div class="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
            <div class="flex items-center justify-between">
              <label class="text-xs font-semibold text-slate-800 dark:text-slate-100">
                Status Lowongan Kerja
              </label>
              <UBadge v-if="hiringForm.vacancy" color="success" variant="soft" size="xs">
                Terhubung: #{{ hiringForm.vacancy.id }}
              </UBadge>
              <UBadge v-else color="warning" variant="soft" size="xs">
                Belum Terhubung
              </UBadge>
            </div>

            <div
              v-if="hiringForm.vacancy"
              class="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-600 dark:text-slate-300"
            >
              <span>
                Lowongan: <strong class="text-slate-900 dark:text-slate-100">{{ hiringForm.vacancy.title }}</strong>
                ({{ (hiringForm.vacancy.status || 'open').toUpperCase() }})
              </span>
              <div class="flex gap-3">
                <RouterLink
                  to="/hr/recruitment/vacancies"
                  class="font-medium text-blue-600 hover:underline dark:text-blue-400"
                >
                  Daftar Lowongan →
                </RouterLink>
                <RouterLink
                  :to="`/hr/recruitment/candidates?vacancy_id=${hiringForm.vacancy.id}`"
                  class="font-medium text-blue-600 hover:underline dark:text-blue-400"
                >
                  Pipeline Pelamar →
                </RouterLink>
              </div>
            </div>

            <div v-else class="space-y-2 pt-1">
              <p class="text-xs text-slate-500 dark:text-slate-400">
                Pengajuan ini belum terhubung ke lowongan kerja. Hubungkan agar calon kandidat dapat
                diproses ke pipeline:
              </p>
              <select v-model="hiringForm.vacancy_link_mode" :class="formControlClass">
                <option value="none">Belum dihubungkan sekarang</option>
                <option value="new">Buat Lowongan Baru Otomatis (Status: Open)</option>
                <option value="existing">Hubungkan ke Lowongan Aktif yang Ada</option>
              </select>
              <div v-if="hiringForm.vacancy_link_mode === 'existing'">
                <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Pilih Lowongan Aktif
                </label>
                <select v-model="hiringForm.vacancy_id" required :class="formControlClass">
                  <option value="">Pilih lowongan...</option>
                  <option v-for="v in vacancies" :key="v.id" :value="v.id">
                    {{ v.title }} ({{ v.department || 'Tanpa Divisi' }})
                  </option>
                </select>
              </div>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Target Mulai
              </label>
              <input v-model="hiringForm.start_date" type="date" :class="formControlClass" />
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Tanggal Selesai
              </label>
              <input v-model="hiringForm.finished_date" type="date" :class="formControlClass" />
            </div>
          </div>

          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Catatan Perkembangan / HRD Notes
            </label>
            <textarea
              v-model="hiringForm.hrd_notes"
              rows="3"
              placeholder="Catatan progres kandidat atau kendala rekrutmen..."
              :class="formControlClass"
            />
          </div>

          <div class="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button type="button" class="ess-secondary-btn" @click="closeHiringDialog">Batal</button>
            <button type="submit" class="ess-primary-btn" :disabled="isSubmitting">
              {{ isSubmitting ? 'Menyimpan...' : 'Simpan Perubahan' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </section>
</template>
