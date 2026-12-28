<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import EmployeeSelect from '../components/EmployeeSelect.vue'
import {
  getHrRecruitmentRequests,
  getHrRecruitmentRequestOptions,
  createHrRecruitmentRequest,
  decideHrRecruitmentRequest,
  updateHrRecruitmentRequestHiring,
  getHrVacancies,
} from '../services/hrService'
import { apiError, formatDate } from '../utils/formatters'

const records = ref([])
const vacancies = ref([])
const allVacancies = ref([])
const recruiters = ref([])
const allEmployees = ref([])
const positionTitles = ref([])
const departments = ref([])
const units = ref([])
const search = ref('')
const filterStatus = ref('all')
const filterHiringStatus = ref('all')
const filterHiringType = ref('all')
const message = ref('')
const errorMessage = ref('')
const isSubmitting = ref(false)
const loading = ref(false)

const manualDialogOpen = ref(false)
const decideDialogOpen = ref(false)
const hiringDialogOpen = ref(false)
const detailDialogOpen = ref(false)
const selectedRecord = ref(null)
const manualSubordinateSearch = ref('')

const manualForm = reactive({
  input_mode: 'manual_record',
  requester_nik: '',
  title: '',
  department: '',
  unit: '',
  quantity: 1,
  hiring_type: 'new_hiring',
  replaced_employee_nik: '',
  replaced_employee_name: '',
  replaced_employee_position: '',
  employment_status: 'pkwt',
  direct_report_nik: '',
  direct_report_name: '',
  subordinates: [],
  requires_gm: false,
  request_date: '',
  start_date: '',
  finished_date: '',
  hiring_status: 'ongoing',
  pic_hiring_nik: '',
  vacancy_link_mode: 'none',
  vacancy_id: '',
  description: '',
  hrd_notes: '',
})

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

const employeeOptions = computed(() =>
  allEmployees.value.map((emp) => ({
    ...emp,
    posisi: emp.posisi_title || emp.jabatan || '',
  })),
)

const departmentOptions = computed(() => {
  const items = new Set([
    ...departments.value,
    ...allEmployees.value.map((e) => e.departement).filter(Boolean),
  ])
  if (manualForm.department) items.add(manualForm.department)
  return [...items].sort((a, b) => a.localeCompare(b))
})

const unitOptions = computed(() => {
  const items = new Set([
    ...units.value,
    ...allEmployees.value.map((e) => e.unit).filter(Boolean),
  ])
  if (manualForm.unit) items.add(manualForm.unit)
  return [...items].sort((a, b) => a.localeCompare(b))
})

const availableManualSubordinates = computed(() => {
  const selectedNiks = new Set(manualForm.subordinates.map((s) => s.nik))
  const keyword = manualSubordinateSearch.value.trim().toLowerCase()
  return allEmployees.value.filter((emp) => {
    if (selectedNiks.has(emp.nik)) return false
    if (!keyword) return true
    return (
      (emp.nama_karyawan || '').toLowerCase().includes(keyword) ||
      (emp.nik || '').toLowerCase().includes(keyword) ||
      (emp.posisi_title || emp.jabatan || '').toLowerCase().includes(keyword)
    )
  })
})

function toDateInput(value) {
  if (!value) return ''
  return String(value).slice(0, 10)
}

function todayYmd() {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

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
    allVacancies.value = vacsRes.data || []
    vacancies.value = allVacancies.value.filter((v) => v.status === 'open')
    recruiters.value = optsRes.data.recruiters || []
    allEmployees.value = optsRes.data.all_employees || []
    positionTitles.value = optsRes.data.position_titles || []
    departments.value = optsRes.data.departments || []
    units.value = optsRes.data.units || []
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

function openManualDialog() {
  Object.assign(manualForm, {
    input_mode: 'manual_record',
    requester_nik: '',
    title: '',
    department: '',
    unit: '',
    quantity: 1,
    hiring_type: 'new_hiring',
    replaced_employee_nik: '',
    replaced_employee_name: '',
    replaced_employee_position: '',
    employment_status: 'pkwt',
    direct_report_nik: '',
    direct_report_name: '',
    subordinates: [],
    requires_gm: false,
    request_date: todayYmd(),
    start_date: '',
    finished_date: '',
    hiring_status: 'ongoing',
    pic_hiring_nik: '',
    vacancy_link_mode: 'none',
    vacancy_id: '',
    description: '',
    hrd_notes: '',
  })
  manualSubordinateSearch.value = ''
  errorMessage.value = ''
  manualDialogOpen.value = true
}

function closeManualDialog() {
  manualDialogOpen.value = false
}

watch(
  () => manualForm.input_mode,
  (mode) => {
    if (mode === 'approval_flow' && manualForm.vacancy_link_mode === 'new') {
      manualForm.vacancy_link_mode = 'none'
    }
  },
)

watch(
  () => manualForm.hiring_type,
  (type) => {
    if (type !== 'replacement') {
      manualForm.replaced_employee_nik = ''
      manualForm.replaced_employee_name = ''
      manualForm.replaced_employee_position = ''
    }
  },
)

function onManualRequesterChange(nik, emp) {
  if (!emp) return
  if (emp.departement) {
    manualForm.department = emp.departement
  }
  if (emp.unit) {
    manualForm.unit = emp.unit
  }
  if (!manualForm.direct_report_nik) {
    manualForm.direct_report_nik = emp.nik
    manualForm.direct_report_name = emp.nama_karyawan || ''
  }
}

function onManualReplacedEmployeeChange(nik, emp) {
  if (emp) {
    manualForm.replaced_employee_name = emp.nama_karyawan || ''
    manualForm.replaced_employee_position = emp.posisi_title || emp.jabatan || '-'
  } else {
    manualForm.replaced_employee_name = ''
    manualForm.replaced_employee_position = ''
  }
}

function onManualDirectReportChange(nik, emp) {
  manualForm.direct_report_name = emp ? emp.nama_karyawan || '' : ''
}

function addManualSubordinate(emp) {
  if (!manualForm.subordinates.some((s) => s.nik === emp.nik)) {
    manualForm.subordinates.push({
      nik: emp.nik,
      nama_karyawan: emp.nama_karyawan,
      posisi: emp.posisi_title || emp.jabatan || '-',
    })
  }
  manualSubordinateSearch.value = ''
}

function removeManualSubordinate(nik) {
  manualForm.subordinates = manualForm.subordinates.filter((s) => s.nik !== nik)
}

async function submitManualRequest() {
  if (isSubmitting.value) return
  message.value = ''
  errorMessage.value = ''

  if (!manualForm.requester_nik) {
    errorMessage.value = 'Pilih pengaju / user pemohon terlebih dahulu.'
    return
  }
  if (manualForm.hiring_type === 'replacement' && !manualForm.replaced_employee_nik) {
    errorMessage.value = 'Pilih karyawan yang digantikan untuk jenis Replacement.'
    return
  }
  if (manualForm.vacancy_link_mode === 'existing' && !manualForm.vacancy_id) {
    errorMessage.value = 'Pilih lowongan kerja yang ingin dihubungkan.'
    return
  }

  isSubmitting.value = true
  try {
    const isManualRecord = manualForm.input_mode === 'manual_record'
    const payload = {
      input_mode: manualForm.input_mode,
      requester_nik: manualForm.requester_nik,
      title: manualForm.title.trim(),
      department: manualForm.department,
      unit: manualForm.unit,
      quantity: Number(manualForm.quantity) || 1,
      hiring_type: manualForm.hiring_type,
      replaced_employee_nik:
        manualForm.hiring_type === 'replacement' ? manualForm.replaced_employee_nik : null,
      employment_status: manualForm.employment_status,
      direct_report_nik: manualForm.direct_report_nik || null,
      subordinates: manualForm.subordinates.map((s) => ({
        nik: s.nik,
        nama_karyawan: s.nama_karyawan,
        posisi: s.posisi,
      })),
      requires_gm: Boolean(manualForm.requires_gm),
      request_date: manualForm.request_date || todayYmd(),
      start_date: manualForm.start_date || null,
      finished_date: isManualRecord ? manualForm.finished_date || null : null,
      hiring_status: isManualRecord ? manualForm.hiring_status : 'pending',
      pic_hiring_nik: manualForm.pic_hiring_nik || null,
      vacancy_link_mode: isManualRecord
        ? manualForm.vacancy_link_mode
        : manualForm.vacancy_link_mode === 'existing'
          ? 'existing'
          : 'none',
      vacancy_id:
        manualForm.vacancy_link_mode === 'existing' ? manualForm.vacancy_id || null : null,
      description: manualForm.description || null,
      hrd_notes: manualForm.hrd_notes || null,
    }

    const response = await createHrRecruitmentRequest(payload)
    message.value = response.data.message || 'Pengajuan manpower manual berhasil disimpan.'
    closeManualDialog()
    await load()
  } catch (error) {
    errorMessage.value = apiError(error)
  } finally {
    isSubmitting.value = false
  }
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
    start_date: toDateInput(item.start_date),
    finished_date: toDateInput(item.finished_date),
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
    start_date: toDateInput(item.start_date),
    finished_date: toDateInput(item.finished_date),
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
        <button type="button" class="ess-secondary-btn" :disabled="loading" @click="load">
          <UIcon name="i-lucide-refresh-cw" class="size-4" :class="{ 'animate-spin': loading }" />
          <span>Perbarui</span>
        </button>
        <button type="button" class="ess-primary-btn" @click="openManualDialog">
          <UIcon name="i-lucide-plus" class="size-4" />
          <span>Input Manual</span>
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
              <div>
                <span class="block text-slate-500 dark:text-slate-400">Tanggal Pengajuan</span>
                <strong class="text-slate-900 dark:text-slate-100">
                  {{ formatDate(selectedRecord.request_date || selectedRecord.created_at) }}
                </strong>
              </div>
              <div>
                <span class="block text-slate-500 dark:text-slate-400">Target / Selesai</span>
                <strong class="text-slate-900 dark:text-slate-100">
                  {{ selectedRecord.start_date ? formatDate(selectedRecord.start_date) : '-' }}
                  <span v-if="selectedRecord.finished_date" class="text-emerald-600 dark:text-emerald-400">
                    → {{ formatDate(selectedRecord.finished_date) }}
                  </span>
                </strong>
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

    <!-- Manual Input Dialog -->
    <div
      v-if="manualDialogOpen"
      class="ess-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Input Manual Manpower Request"
    >
      <button type="button" class="absolute inset-0" aria-label="Tutup" @click="closeManualDialog" />
      <div class="ess-modal-panel relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden">
        <div class="flex items-start justify-between gap-4 border-b border-slate-200 pb-3 dark:border-slate-800">
          <div>
            <h3 class="text-base font-bold text-slate-900 dark:text-slate-100">
              Input Manual Pengajuan Manpower
            </h3>
            <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Catat proses hiring yang sudah berjalan/backdate atau ajukan atas nama user pemohon.
            </p>
          </div>
          <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-x" @click="closeManualDialog" />
        </div>

        <form class="mt-4 flex flex-1 flex-col overflow-hidden" @submit.prevent="submitManualRequest">
          <div class="max-h-[68vh] space-y-4 overflow-y-auto pr-1">
            <!-- 1. Mode Pencatatan -->
            <div class="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
              <label class="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                Mode Input HRD
              </label>
              <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <label
                  class="flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 transition"
                  :class="
                    manualForm.input_mode === 'manual_record'
                      ? 'border-blue-500 bg-blue-50/70 text-slate-900 dark:border-blue-400 dark:bg-blue-500/15 dark:text-slate-100'
                      : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  "
                >
                  <input
                    v-model="manualForm.input_mode"
                    type="radio"
                    value="manual_record"
                    class="mt-0.5 accent-blue-600"
                  />
                  <span class="text-xs">
                    <strong class="block">Catat Langsung (Tanpa Approval WA)</strong>
                    <span class="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">
                      Untuk hiring yang sudah berjalan, sudah selesai, atau sudah disetujui offline.
                    </span>
                  </span>
                </label>
                <label
                  class="flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 transition"
                  :class="
                    manualForm.input_mode === 'approval_flow'
                      ? 'border-amber-500 bg-amber-50/70 text-slate-900 dark:border-amber-400 dark:bg-amber-500/15 dark:text-slate-100'
                      : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  "
                >
                  <input
                    v-model="manualForm.input_mode"
                    type="radio"
                    value="approval_flow"
                    class="mt-0.5 accent-amber-600"
                  />
                  <span class="text-xs">
                    <strong class="block">Ajukan &amp; Kirim Approval WA</strong>
                    <span class="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">
                      Input mewakili user/leader dan jalankan alur approval WA (Manager → GM → HRBP).
                    </span>
                  </span>
                </label>
              </div>
            </div>

            <!-- 2. Pengaju / User Pemohon -->
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Pengaju / User Pemohon <span class="text-rose-500">*</span>
              </label>
              <EmployeeSelect
                v-model="manualForm.requester_nik"
                :employees="employeeOptions"
                placeholder="Cari & pilih nama pengaju / atasan pemohon..."
                @change="onManualRequesterChange"
              />
              <p class="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Departemen, unit, dan direct report otomatis terisi mengikuti data pengaju (tetap bisa diubah).
              </p>
            </div>

            <!-- 3. Jenis Kebutuhan -->
            <div class="space-y-3 rounded-xl border border-slate-200 bg-slate-50/50 p-3 dark:border-slate-800 dark:bg-slate-800/30">
              <label class="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                Jenis Kebutuhan (Hiring Type)
              </label>
              <div class="grid grid-cols-2 gap-2.5">
                <label
                  class="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs transition"
                  :class="
                    manualForm.hiring_type === 'new_hiring'
                      ? 'border-blue-500 bg-blue-50 font-semibold text-blue-700 dark:border-blue-400 dark:bg-blue-500/15 dark:text-blue-300'
                      : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  "
                >
                  <input
                    v-model="manualForm.hiring_type"
                    type="radio"
                    value="new_hiring"
                    class="accent-blue-600"
                  />
                  <span>New Hiring (Posisi Baru)</span>
                </label>
                <label
                  class="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs transition"
                  :class="
                    manualForm.hiring_type === 'replacement'
                      ? 'border-amber-500 bg-amber-50 font-semibold text-amber-700 dark:border-amber-400 dark:bg-amber-500/15 dark:text-amber-300'
                      : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  "
                >
                  <input
                    v-model="manualForm.hiring_type"
                    type="radio"
                    value="replacement"
                    class="accent-amber-600"
                  />
                  <span>Replacement (Penggantian)</span>
                </label>
              </div>

              <div v-if="manualForm.hiring_type === 'replacement'" class="space-y-2 border-t border-slate-200 pt-2.5 dark:border-slate-700">
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Karyawan yang Digantikan <span class="text-rose-500">*</span>
                </label>
                <EmployeeSelect
                  v-model="manualForm.replaced_employee_nik"
                  :employees="employeeOptions"
                  placeholder="Cari karyawan yang digantikan..."
                  @change="onManualReplacedEmployeeChange"
                />
                <div
                  v-if="manualForm.replaced_employee_name"
                  class="flex flex-wrap gap-4 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <div>
                    <span class="block text-[11px] text-slate-500">Nama</span>
                    <strong class="text-slate-900 dark:text-slate-100">{{ manualForm.replaced_employee_name }}</strong>
                  </div>
                  <div>
                    <span class="block text-[11px] text-slate-500">Posisi Terakhir</span>
                    <strong class="text-slate-900 dark:text-slate-100">{{ manualForm.replaced_employee_position || '-' }}</strong>
                  </div>
                </div>
              </div>
            </div>

            <!-- 4. Posisi, Status Kerja, Dept, Unit, Qty -->
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Nama Posisi / Jabatan <span class="text-rose-500">*</span>
                </label>
                <input
                  v-model="manualForm.title"
                  type="text"
                  list="manual-position-titles"
                  required
                  placeholder="Pilih atau ketik nama posisi..."
                  :class="formControlClass"
                />
                <datalist id="manual-position-titles">
                  <option v-for="title in positionTitles" :key="title" :value="title" />
                </datalist>
              </div>
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Status Hubungan Kerja <span class="text-rose-500">*</span>
                </label>
                <select v-model="manualForm.employment_status" required :class="formControlClass">
                  <option value="pkwt">PKWT (Kontrak)</option>
                  <option value="casual">Casual (Pekerja Harian/Lepas)</option>
                </select>
              </div>
            </div>

            <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Departemen <span class="text-rose-500">*</span>
                </label>
                <select v-model="manualForm.department" required :class="formControlClass">
                  <option value="">Pilih departemen...</option>
                  <option v-for="dept in departmentOptions" :key="dept" :value="dept">{{ dept }}</option>
                </select>
              </div>
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Unit <span class="text-rose-500">*</span>
                </label>
                <select v-model="manualForm.unit" required :class="formControlClass">
                  <option value="">Pilih unit...</option>
                  <option v-for="unit in unitOptions" :key="unit" :value="unit">{{ unit }}</option>
                </select>
              </div>
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Jumlah Orang (Qty) <span class="text-rose-500">*</span>
                </label>
                <input
                  v-model.number="manualForm.quantity"
                  type="number"
                  min="1"
                  required
                  :class="formControlClass"
                />
              </div>
            </div>

            <!-- 5. Pelaporan & Tanggal -->
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Direct Report (Atasan Langsung)
                </label>
                <EmployeeSelect
                  v-model="manualForm.direct_report_nik"
                  :employees="employeeOptions"
                  placeholder="Pilih atasan langsung (opsional)..."
                  @change="onManualDirectReportChange"
                />
              </div>
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Tanggal Pengajuan (Bisa Backdate)
                </label>
                <input v-model="manualForm.request_date" type="date" :class="formControlClass" />
              </div>
            </div>

            <!-- Subordinates (Opsional) -->
            <div class="space-y-2 rounded-xl border border-slate-200 bg-slate-50/40 p-3 dark:border-slate-800 dark:bg-slate-800/30">
              <div class="flex items-center justify-between">
                <label class="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Subordinate / Bawahan Posisi Ini (Opsional)
                </label>
                <span class="text-[11px] text-slate-500">{{ manualForm.subordinates.length }} dipilih</span>
              </div>
              <div
                v-if="manualForm.subordinates.length"
                class="flex flex-wrap gap-1.5 rounded-lg border border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900"
              >
                <span
                  v-for="sub in manualForm.subordinates"
                  :key="sub.nik"
                  class="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300"
                >
                  {{ sub.nama_karyawan }} ({{ sub.posisi }})
                  <button
                    type="button"
                    class="ml-0.5 hover:text-rose-600"
                    @click="removeManualSubordinate(sub.nik)"
                  >
                    &times;
                  </button>
                </span>
              </div>
              <div class="relative">
                <input
                  v-model="manualSubordinateSearch"
                  type="text"
                  placeholder="Cari nama/NIK karyawan untuk ditambahkan sebagai bawahan..."
                  :class="formControlClass"
                />
                <div
                  v-if="manualSubordinateSearch.trim() && availableManualSubordinates.length"
                  class="absolute left-0 right-0 z-30 mt-1 max-h-40 overflow-y-auto rounded-lg border border-slate-200 bg-white text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900"
                >
                  <button
                    v-for="emp in availableManualSubordinates.slice(0, 10)"
                    :key="emp.nik"
                    type="button"
                    class="flex w-full items-center justify-between border-b border-slate-100 px-3 py-2 text-left hover:bg-slate-50 last:border-b-0 dark:border-slate-800 dark:hover:bg-slate-800"
                    @click="addManualSubordinate(emp)"
                  >
                    <span>
                      <strong class="text-slate-900 dark:text-slate-100">{{ emp.nama_karyawan }}</strong>
                      <span class="ml-1 text-slate-500">({{ emp.posisi_title || emp.jabatan || '-' }})</span>
                    </span>
                    <span class="text-[11px] text-slate-400">{{ emp.departement || '-' }}</span>
                  </button>
                </div>
              </div>
            </div>

            <!-- Checkbox GM -->
            <label
              for="manual_requires_gm"
              class="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs select-none dark:border-slate-800 dark:bg-slate-800/40"
            >
              <input
                id="manual_requires_gm"
                v-model="manualForm.requires_gm"
                type="checkbox"
                class="mt-0.5 h-4 w-4 rounded accent-blue-600"
              />
              <span>
                <strong class="block text-slate-900 dark:text-slate-100">
                  Sertakan Persetujuan General Manager (GM)
                </strong>
                <span class="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">
                  {{
                    manualForm.input_mode === 'approval_flow'
                      ? 'Aktifkan jika posisi ini membutuhkan approval WA dari GM sebelum masuk ke Manager HRBP.'
                      : 'Tandai jika posisi ini termasuk dalam persetujuan GM pada catatan histori.'
                  }}
                </span>
              </span>
            </label>

            <!-- 6. Operasional Hiring & Link Lowongan -->
            <div class="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
              <p class="text-xs font-semibold text-slate-800 dark:text-slate-100">
                Operasional Hiring &amp; Integrasi Lowongan
              </p>

              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div v-if="manualForm.input_mode === 'manual_record'">
                  <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Status Operasional Hiring
                  </label>
                  <select v-model="manualForm.hiring_status" :class="formControlClass">
                    <option value="ongoing">Ongoing (Sedang Berjalan / Sourcing)</option>
                    <option value="accepted">Accepted (Disetujui / Siap Diproses)</option>
                    <option value="hired">Hired (Sudah Terpenuhi)</option>
                    <option value="canceled">Canceled (Dibatalkan)</option>
                  </select>
                </div>

                <div>
                  <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    PIC Recruiter (HR)
                  </label>
                  <select v-model="manualForm.pic_hiring_nik" :class="formControlClass">
                    <option value="">-- Belum Ditugaskan --</option>
                    <option v-for="r in recruiters" :key="r.nik" :value="r.nik">
                      {{ r.nama_karyawan }} ({{ r.posisi_title || r.jabatan || 'HR' }})
                    </option>
                  </select>
                </div>
              </div>

              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Target / Tanggal Mulai Hiring
                  </label>
                  <input v-model="manualForm.start_date" type="date" :class="formControlClass" />
                </div>
                <div v-if="manualForm.input_mode === 'manual_record'">
                  <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Tanggal Selesai (Opsional)
                  </label>
                  <input v-model="manualForm.finished_date" type="date" :class="formControlClass" />
                </div>
              </div>

              <div>
                <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Link Lowongan Kerja
                </label>
                <select v-model="manualForm.vacancy_link_mode" :class="formControlClass">
                  <option value="none">Belum dihubungkan ke lowongan</option>
                  <option value="existing">Hubungkan ke lowongan yang sudah ada</option>
                  <option v-if="manualForm.input_mode === 'manual_record'" value="new">
                    Buat lowongan baru otomatis
                  </option>
                </select>
              </div>

              <div v-if="manualForm.vacancy_link_mode === 'existing'">
                <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Pilih Lowongan Kerja <span class="text-rose-500">*</span>
                </label>
                <select v-model="manualForm.vacancy_id" required :class="formControlClass">
                  <option value="">Pilih lowongan...</option>
                  <option v-for="v in allVacancies" :key="v.id" :value="v.id">
                    #{{ v.id }} {{ v.title }} ({{ v.department || 'Tanpa Dept' }}) [{{ (v.status || 'open').toUpperCase() }}]
                  </option>
                </select>
              </div>
            </div>

            <!-- 7. Deskripsi & Catatan HRD -->
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Justifikasi / Deskripsi Kebutuhan
                </label>
                <textarea
                  v-model="manualForm.description"
                  rows="3"
                  placeholder="Alasan penambahan / penggantian posisi dan ringkasan tugas..."
                  :class="formControlClass"
                />
              </div>
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Catatan HRD
                </label>
                <textarea
                  v-model="manualForm.hrd_notes"
                  rows="3"
                  placeholder="Contoh: Rekap manual proses hiring yang sudah berjalan sejak bulan lalu..."
                  :class="formControlClass"
                />
              </div>
            </div>
          </div>

          <div class="mt-4 flex justify-end gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
            <button type="button" class="ess-secondary-btn" @click="closeManualDialog">Batal</button>
            <button type="submit" class="ess-primary-btn" :disabled="isSubmitting">
              <UIcon
                :name="manualForm.input_mode === 'approval_flow' ? 'i-lucide-send' : 'i-lucide-check'"
                class="size-4"
              />
              <span>
                {{
                  isSubmitting
                    ? 'Menyimpan...'
                    : manualForm.input_mode === 'approval_flow'
                      ? 'Ajukan & Kirim Approval'
                      : 'Simpan Catatan Manual'
                }}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  </section>
</template>
