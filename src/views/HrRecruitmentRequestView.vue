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
const positionLevels = ref(['Jr.', 'Md.', 'Sr.'])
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
  position_level: '',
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
  jobdesc: '',
  job_requirement: '',
  kpi: '',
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

function getInitials(name) {
  if (!name) return '?'
  const parts = String(name).trim().split(/\s+/)
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}

function levelOptionLabel(level) {
  switch (level) {
    case 'Jr.':
      return 'Jr. (Junior)'
    case 'Md.':
      return 'Md. (Middle)'
    case 'Sr.':
      return 'Sr. (Senior)'
    default:
      return level
  }
}

const stats = computed(() => {
  const total = records.value.length
  const pending = records.value.filter((r) => r.status === 'pending').length
  const approved = records.value.filter((r) => r.status === 'approved').length
  const ongoing = records.value.filter((r) => r.hiring_status === 'ongoing').length
  const hired = records.value.filter((r) => r.hiring_status === 'hired').length
  return { total, pending, approved, ongoing, hired }
})

const hasActiveFilter = computed(
  () =>
    search.value.trim() !== '' ||
    filterStatus.value !== 'all' ||
    filterHiringStatus.value !== 'all' ||
    filterHiringType.value !== 'all',
)

const kpiCards = computed(() => [
  {
    key: 'total',
    label: 'Total Pengajuan',
    value: stats.value.total,
    note: 'Semua permintaan',
    icon: 'i-lucide-clipboard-list',
    tone: 'slate',
    active:
      filterStatus.value === 'all' &&
      filterHiringStatus.value === 'all' &&
      filterHiringType.value === 'all',
    apply: () => {
      filterStatus.value = 'all'
      filterHiringStatus.value = 'all'
      filterHiringType.value = 'all'
    },
  },
  {
    key: 'pending',
    label: 'Menunggu Approval',
    value: stats.value.pending,
    note: 'Perlu persetujuan',
    icon: 'i-lucide-clock-3',
    tone: 'amber',
    active: filterStatus.value === 'pending' && filterHiringStatus.value === 'all',
    apply: () => {
      filterStatus.value = filterStatus.value === 'pending' ? 'all' : 'pending'
      filterHiringStatus.value = 'all'
    },
  },
  {
    key: 'approved',
    label: 'Disetujui',
    value: stats.value.approved,
    note: 'Lolos approval',
    icon: 'i-lucide-check-circle-2',
    tone: 'sky',
    active: filterStatus.value === 'approved' && filterHiringStatus.value === 'all',
    apply: () => {
      filterStatus.value = filterStatus.value === 'approved' ? 'all' : 'approved'
      filterHiringStatus.value = 'all'
    },
  },
  {
    key: 'ongoing',
    label: 'Proses Sourcing',
    value: stats.value.ongoing,
    note: 'Sedang dicari',
    icon: 'i-lucide-search-check',
    tone: 'blue',
    active: filterHiringStatus.value === 'ongoing',
    apply: () => {
      filterStatus.value = 'all'
      filterHiringStatus.value = filterHiringStatus.value === 'ongoing' ? 'all' : 'ongoing'
    },
  },
  {
    key: 'hired',
    label: 'Terpenuhi (Hired)',
    value: stats.value.hired,
    note: 'Kandidat masuk',
    icon: 'i-lucide-badge-check',
    tone: 'emerald',
    active: filterHiringStatus.value === 'hired',
    apply: () => {
      filterStatus.value = 'all'
      filterHiringStatus.value = filterHiringStatus.value === 'hired' ? 'all' : 'hired'
    },
  },
])

function resetFilters() {
  search.value = ''
  filterStatus.value = 'all'
  filterHiringStatus.value = 'all'
  filterHiringType.value = 'all'
}

const filteredRecords = computed(() => {
  const keyword = search.value.trim().toLowerCase()
  return records.value.filter((record) => {
    const requesterName = record.requester?.nama_karyawan || ''
    const matchesKeyword =
      !keyword ||
      (record.title || '').toLowerCase().includes(keyword) ||
      (record.position_level || '').toLowerCase().includes(keyword) ||
      (record.department || '').toLowerCase().includes(keyword) ||
      (record.unit || '').toLowerCase().includes(keyword) ||
      requesterName.toLowerCase().includes(keyword) ||
      (record.requester_nik || '').toLowerCase().includes(keyword) ||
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
    positionLevels.value = optsRes.data.position_levels?.length
      ? optsRes.data.position_levels
      : ['Jr.', 'Md.', 'Sr.']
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
    position_level: '',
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
    start_date: todayYmd(),
    finished_date: '',
    hiring_status: 'ongoing',
    pic_hiring_nik: '',
    vacancy_link_mode: 'none',
    vacancy_id: '',
    description: '',
    jobdesc: '',
    job_requirement: '',
    kpi: '',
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
      position_level: manualForm.position_level || null,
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
      start_date: isManualRecord ? manualForm.start_date || todayYmd() : null,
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
      jobdesc: manualForm.jobdesc || null,
      job_requirement: manualForm.job_requirement || null,
      kpi: manualForm.kpi || null,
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
    vacancy_link_mode: item.vacancy_id ? 'existing' : 'new',
    vacancy_id: item.vacancy_id || '',
    pic_hiring_nik: item.pic_hiring_nik || '',
    start_date: '',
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
      vacancy_id:
        hiringForm.vacancy_link_mode === 'existing' ? hiringForm.vacancy_id || null : null,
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

function getApprovalPillTone(item) {
  if (item.status === 'rejected') return 'danger'
  if (item.status === 'approved' || item.approval_step === 'completed') return 'success'
  switch (item.approval_step) {
    case 'supervisor':
      return 'warning'
    case 'manager':
      return 'warning'
    case 'gm':
      return 'purple'
    case 'hrbp':
      return 'info'
    default:
      return 'neutral'
  }
}

function getApprovalStepLabel(item) {
  if (item.status === 'rejected') return 'Ditolak'
  if (item.status === 'approved' || item.approval_step === 'completed') return 'Disetujui'
  switch (item.approval_step) {
    case 'supervisor':
      return 'Menunggu Atasan Langsung'
    case 'manager':
      return 'Menunggu Manager Dept'
    case 'gm':
      return 'Menunggu GM'
    case 'hrbp':
      return 'Menunggu Manager HRBP'
    default:
      return 'Menunggu Review'
  }
}

function getHiringPillTone(status) {
  switch (status) {
    case 'accepted':
      return 'info'
    case 'ongoing':
      return 'blue'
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

function getHiringStatusLabel(status) {
  switch (status) {
    case 'accepted':
      return 'Accepted'
    case 'ongoing':
      return 'Ongoing'
    case 'hired':
      return 'Hired'
    case 'canceled':
      return 'Canceled'
    case 'rejected':
      return 'Rejected'
    default:
      return 'Pending'
  }
}

function getStepStateTone(status) {
  if (status === 'approved') return 'success'
  if (status === 'rejected') return 'danger'
  if (status === 'pending') return 'warning'
  return 'neutral'
}

function getStepStateLabel(status) {
  if (status === 'approved') return 'Disetujui'
  if (status === 'rejected') return 'Ditolak'
  if (status === 'pending') return 'Menunggu'
  return 'Belum Dimulai'
}

function formatRequesterMeta(requester) {
  if (!requester) return ''
  const pos = [requester.posisi_level, requester.posisi_title || requester.jabatan]
    .filter(Boolean)
    .join(' ')
  const org = [requester.departement, requester.unit].filter(Boolean).join(' / ')
  return [pos, org].filter(Boolean).join(' · ')
}

const approvalTimeline = computed(() => {
  const item = selectedRecord.value
  if (!item) return []
  const steps = []
  let num = 1

  if (item.supervisor_nik || item.supervisor_name || item.approval_step === 'supervisor') {
    steps.push({
      number: num++,
      role: 'Atasan Langsung',
      name: item.supervisor_name || 'Menunggu penentuan',
      status: item.supervisor_status || (item.approval_step === 'supervisor' ? 'pending' : 'waiting'),
      notes: item.supervisor_notes,
      approvedAt: item.supervisor_approved_at,
      isCurrent: item.status === 'pending' && item.approval_step === 'supervisor',
    })
  }

  steps.push({
    number: num++,
    role: 'Manager Departemen',
    name: item.manager_name || 'Menunggu penentuan',
    status:
      item.manager_status ||
      (item.approval_step === 'manager' ? 'pending' : 'waiting'),
    notes: item.manager_notes,
    approvedAt: item.manager_approved_at,
    isCurrent: item.status === 'pending' && item.approval_step === 'manager',
  })

  if (item.requires_gm) {
    steps.push({
      number: num++,
      role: 'General Manager (GM)',
      name: item.gm_name || 'General Manager',
      status: item.gm_status || (item.approval_step === 'gm' ? 'pending' : 'waiting'),
      notes: item.gm_notes,
      approvedAt: item.gm_approved_at,
      isCurrent: item.status === 'pending' && item.approval_step === 'gm',
    })
  }

  steps.push({
    number: num++,
    role: 'Manager HRBP',
    name: item.hrbp_name || 'Manager HRBP',
    status: item.hrbp_status || (item.approval_step === 'hrbp' ? 'pending' : 'waiting'),
    notes: item.hrbp_notes,
    approvedAt: item.hrbp_approved_at,
    isCurrent: item.status === 'pending' && item.approval_step === 'hrbp',
  })

  return steps
})

onMounted(load)
</script>

<template>
  <section class="ess-page req-page">
    <!-- Header -->
    <header class="req-header">
      <div>
        <h1 class="ess-title">Persetujuan Lowongan</h1>
        <p class="ess-subtitle">
          Tinjau persetujuan bertingkat (Manager, GM, HRBP), kelola PIC recruiter, dan pantau status
          pemenuhan manpower.
        </p>
      </div>
      <div class="req-header-actions">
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

    <!-- KPI Strip (Interactive Quick Filters) -->
    <div class="req-kpi-grid">
      <button
        v-for="card in kpiCards"
        :key="card.key"
        type="button"
        class="req-kpi"
        :class="{ 'req-kpi--active': card.active }"
        @click="card.apply()"
      >
        <div class="flex items-start justify-between gap-2">
          <span class="req-kpi-label">{{ card.label }}</span>
          <span class="req-kpi-icon" :class="`req-kpi-icon--${card.tone}`">
            <UIcon :name="card.icon" class="size-4" />
          </span>
        </div>
        <div class="mt-3 flex items-baseline justify-between gap-2">
          <strong class="req-kpi-value">{{ card.value }}</strong>
          <span class="req-kpi-note">{{ card.note }}</span>
        </div>
      </button>
    </div>

    <!-- Main Card -->
    <article class="ess-card overflow-hidden">
      <!-- Card Header & Filter Bar -->
      <div class="req-toolbar">
        <div class="req-toolbar-top">
          <div>
            <h2 class="req-card-title">Semua Pengajuan Manpower</h2>
            <p class="req-card-sub">
              Menampilkan <strong>{{ filteredRecords.length }}</strong> dari
              <strong>{{ records.length }}</strong> pengajuan. Klik baris untuk melihat detail.
            </p>
          </div>
          <button
            v-if="hasActiveFilter"
            type="button"
            class="req-reset-btn"
            @click="resetFilters"
          >
            <UIcon name="i-lucide-rotate-ccw" class="size-3.5" />
            <span>Reset Filter</span>
          </button>
        </div>

        <div class="req-filter-grid">
          <div class="req-search-wrap">
            <UIcon name="i-lucide-search" class="req-search-icon" />
            <input
              v-model="search"
              type="text"
              placeholder="Cari posisi, pengaju, departemen, atau PIC..."
              class="req-control req-search-input"
            />
            <button
              v-if="search"
              type="button"
              class="req-search-clear"
              aria-label="Hapus pencarian"
              @click="search = ''"
            >
              <UIcon name="i-lucide-x" class="size-3.5" />
            </button>
          </div>

          <select v-model="filterStatus" class="req-control" aria-label="Filter status approval">
            <option value="all">Semua Approval</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>

          <select
            v-model="filterHiringStatus"
            class="req-control"
            aria-label="Filter status hiring"
          >
            <option value="all">Semua Status Hiring</option>
            <option value="pending">Pending</option>
            <option value="accepted">Accepted</option>
            <option value="ongoing">Ongoing</option>
            <option value="hired">Hired</option>
            <option value="canceled">Canceled</option>
            <option value="rejected">Rejected</option>
          </select>

          <select v-model="filterHiringType" class="req-control" aria-label="Filter jenis hiring">
            <option value="all">Semua Jenis</option>
            <option value="new_hiring">New Hiring</option>
            <option value="replacement">Replacement</option>
          </select>
        </div>
      </div>

      <!-- Loading State -->
      <div v-if="loading && !records.length" class="req-empty">
        <UIcon name="i-lucide-loader-2" class="size-6 animate-spin text-blue-600" />
        <p class="text-sm font-medium text-slate-600 dark:text-slate-300">
          Memuat data pengajuan manpower...
        </p>
      </div>

      <!-- Mobile Card List -->
      <div v-else class="divide-y divide-slate-100 lg:hidden dark:divide-slate-800">
        <div
          v-for="item in filteredRecords"
          :key="`m-${item.id}`"
          class="space-y-3 p-4 transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
          @click="openDetailDialog(item)"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="flex min-w-0 items-center gap-2.5">
              <div class="req-avatar">
                {{ getInitials(item.requester?.nama_karyawan || item.requester_nik) }}
              </div>
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-1.5">
                  <p class="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {{ item.title }}
                  </p>
                  <span v-if="item.position_level" class="req-meta-chip">
                    {{ item.position_level }}
                  </span>
                </div>
                <p class="truncate text-xs text-slate-500 dark:text-slate-400">
                  {{ item.requester?.nama_karyawan || item.requester_nik }} •
                  {{ item.department || '-' }}
                </p>
              </div>
            </div>
            <span class="req-pill" :class="`req-pill--${getHiringPillTone(item.hiring_status)}`">
              <span class="req-pill-dot" />
              {{ getHiringStatusLabel(item.hiring_status) }}
            </span>
          </div>

          <div class="flex flex-wrap items-center gap-1.5">
            <span class="req-pill" :class="`req-pill--${getApprovalPillTone(item)}`">
              {{ getApprovalStepLabel(item) }}
            </span>
            <span
              class="req-pill"
              :class="item.hiring_type === 'replacement' ? 'req-pill--warning' : 'req-pill--blue'"
            >
              {{ item.hiring_type === 'replacement' ? 'Replacement' : 'New Hiring' }}
            </span>
            <span class="req-meta-chip">
              {{ (item.employment_status || 'PKWT').toUpperCase() }} • {{ item.quantity }} Orang
            </span>
          </div>

          <div class="flex items-center justify-between gap-2 pt-1 text-xs" @click.stop>
            <span class="text-slate-500 dark:text-slate-400">
              PIC:
              <strong class="font-medium text-slate-700 dark:text-slate-200">
                {{ item.pic_hiring_name || 'Belum di-assign' }}
              </strong>
            </span>
            <div class="flex items-center gap-2">
              <button
                type="button"
                class="req-btn-outline"
                @click="openDetailDialog(item)"
              >
                Detail
              </button>
              <button
                v-if="item.status === 'pending'"
                type="button"
                class="req-btn-primary"
                @click="openDecideDialog(item)"
              >
                Proses
              </button>
              <button
                v-else
                type="button"
                class="req-btn-outline"
                @click="openHiringDialog(item)"
              >
                Kelola
              </button>
            </div>
          </div>
        </div>

        <div v-if="!filteredRecords.length" class="req-empty">
          <UIcon name="i-lucide-inbox" class="size-8 text-slate-300 dark:text-slate-600" />
          <p class="text-sm font-semibold text-slate-700 dark:text-slate-200">
            Pengajuan manpower tidak ditemukan
          </p>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            {{
              hasActiveFilter
                ? 'Coba ubah atau reset filter pencarian Anda.'
                : 'Belum ada data pengajuan. Gunakan tombol Input Manual untuk menambahkan.'
            }}
          </p>
        </div>
      </div>

      <!-- Desktop Table -->
      <div v-if="!loading || records.length" class="hidden overflow-x-auto lg:block">
        <table class="req-table">
          <thead>
            <tr>
              <th>Pengaju</th>
              <th>Posisi &amp; Kebutuhan</th>
              <th>Jenis &amp; Kontrak</th>
              <th>Alur Approval</th>
              <th>Status Hiring</th>
              <th>PIC Hiring</th>
              <th>Mulai / Selesai</th>
              <th class="text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="item in filteredRecords"
              :key="item.id"
              class="req-row"
              @click="openDetailDialog(item)"
            >
              <td>
                <div class="flex items-center gap-3">
                  <div class="req-avatar">
                    {{ getInitials(item.requester?.nama_karyawan || item.requester_nik) }}
                  </div>
                  <div class="min-w-0">
                    <p class="truncate font-semibold text-slate-900 dark:text-slate-100">
                      {{ item.requester?.nama_karyawan || item.requester_nik }}
                    </p>
                    <p class="truncate text-xs text-slate-500 dark:text-slate-400">
                      {{ item.department || '-' }}
                    </p>
                  </div>
                </div>
              </td>

              <td>
                <div class="flex flex-wrap items-center gap-1.5">
                  <p class="font-semibold text-slate-900 dark:text-slate-100">{{ item.title }}</p>
                  <span v-if="item.position_level" class="req-meta-chip">
                    {{ item.position_level }}
                  </span>
                </div>
                <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {{ item.department || '-' }} / {{ item.unit || '-' }} •
                  <strong class="font-semibold text-slate-700 dark:text-slate-200">
                    {{ item.quantity }} Orang
                  </strong>
                </p>
                <div v-if="item.status === 'approved'" class="mt-1">
                  <span
                    v-if="item.vacancy"
                    class="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400"
                  >
                    <UIcon name="i-lucide-link-2" class="size-3.5" />
                    Loker #{{ item.vacancy.id }}
                  </span>
                  <span
                    v-else
                    class="inline-flex items-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-400"
                  >
                    <UIcon name="i-lucide-alert-circle" class="size-3.5" />
                    Belum ada loker
                  </span>
                </div>
              </td>

              <td>
                <div class="flex flex-col items-start gap-1">
                  <span
                    class="req-pill"
                    :class="
                      item.hiring_type === 'replacement' ? 'req-pill--warning' : 'req-pill--blue'
                    "
                  >
                    {{ item.hiring_type === 'replacement' ? 'Replacement' : 'New Hiring' }}
                  </span>
                  <span class="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {{ (item.employment_status || 'PKWT').toUpperCase() }}
                  </span>
                  <span
                    v-if="item.hiring_type === 'replacement' && item.replaced_employee_name"
                    class="max-w-[165px] truncate text-xs text-slate-500 dark:text-slate-400"
                    :title="`Menggantikan: ${item.replaced_employee_name}`"
                  >
                    Gantikan: {{ item.replaced_employee_name }}
                  </span>
                </div>
              </td>

              <td>
                <div class="flex flex-col items-start gap-1">
                  <span class="req-pill" :class="`req-pill--${getApprovalPillTone(item)}`">
                    {{ getApprovalStepLabel(item) }}
                  </span>
                  <span
                    v-if="item.requires_gm"
                    class="text-xs font-medium text-slate-500 dark:text-slate-400"
                  >
                    Termasuk Review GM
                  </span>
                </div>
              </td>

              <td>
                <span class="req-pill" :class="`req-pill--${getHiringPillTone(item.hiring_status)}`">
                  <span class="req-pill-dot" />
                  {{ getHiringStatusLabel(item.hiring_status) }}
                </span>
              </td>

              <td>
                <span
                  v-if="item.pic_hiring_name"
                  class="text-sm font-medium text-slate-900 dark:text-slate-100"
                >
                  {{ item.pic_hiring_name }}
                </span>
                <span v-else class="text-xs italic text-slate-400 dark:text-slate-500">
                  Belum di-assign
                </span>
              </td>

              <td>
                <div class="space-y-0.5 text-xs">
                  <p v-if="item.start_date" class="font-medium text-slate-700 dark:text-slate-200">
                    Mulai: {{ formatDate(item.start_date) }}
                  </p>
                  <p v-else class="italic text-slate-400 dark:text-slate-500">
                    Menunggu approval
                  </p>
                  <p
                    v-if="item.finished_date"
                    class="font-medium text-emerald-600 dark:text-emerald-400"
                  >
                    Selesai: {{ formatDate(item.finished_date) }}
                  </p>
                  <p class="text-slate-400 dark:text-slate-500">
                    Ajuan: {{ formatDate(item.request_date || item.created_at) }}
                  </p>
                </div>
              </td>

              <td class="text-right whitespace-nowrap" @click.stop>
                <div class="inline-flex items-center justify-end gap-2">
                  <button
                    type="button"
                    class="req-btn-outline"
                    @click="openDetailDialog(item)"
                  >
                    Detail
                  </button>
                  <button
                    v-if="item.status === 'pending'"
                    type="button"
                    class="req-btn-primary"
                    @click="openDecideDialog(item)"
                  >
                    Proses
                  </button>
                  <button
                    v-else
                    type="button"
                    class="req-btn-outline"
                    @click="openHiringDialog(item)"
                  >
                    Kelola
                  </button>
                </div>
              </td>
            </tr>

            <tr v-if="!filteredRecords.length">
              <td colspan="8" class="p-0">
                <div class="req-empty">
                  <UIcon name="i-lucide-inbox" class="size-9 text-slate-300 dark:text-slate-600" />
                  <p class="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Pengajuan manpower tidak ditemukan
                  </p>
                  <p class="text-xs text-slate-500 dark:text-slate-400">
                    {{
                      hasActiveFilter
                        ? 'Tidak ada data yang cocok dengan filter saat ini.'
                        : 'Klik tombol Input Manual untuk menambahkan pengajuan baru atau rekap yang sudah berjalan.'
                    }}
                  </p>
                  <button
                    v-if="hasActiveFilter"
                    type="button"
                    class="req-btn-outline mt-2"
                    @click="resetFilters"
                  >
                    Reset Filter
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </article>

    <!-- ================================================================ -->
    <!-- Detail Modal                                                     -->
    <!-- ================================================================ -->
    <div
      v-if="detailDialogOpen && selectedRecord"
      class="ess-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Detail Pengajuan Manpower"
    >
      <button
        type="button"
        class="absolute inset-0"
        aria-label="Tutup dialog"
        @click="closeDetailDialog"
      />
      <div class="ess-modal-panel req-modal-md relative z-10">
        <div class="ess-modal-header">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2.5">
              <h3 class="truncate text-lg font-bold text-slate-900 dark:text-slate-100">
                Detail Pengajuan Manpower
              </h3>
              <span
                class="req-pill"
                :class="`req-pill--${getHiringPillTone(selectedRecord.hiring_status)}`"
              >
                <span class="req-pill-dot" />
                {{ getHiringStatusLabel(selectedRecord.hiring_status) }}
              </span>
            </div>
            <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Diajukan oleh
              <strong class="font-semibold text-slate-700 dark:text-slate-200">
                {{ selectedRecord.requester?.nama_karyawan || selectedRecord.requester_nik }}
              </strong>
              <span v-if="formatRequesterMeta(selectedRecord.requester)">
                ({{ formatRequesterMeta(selectedRecord.requester) }})
              </span>
            </p>
          </div>
          <button
            type="button"
            class="req-close-btn"
            aria-label="Tutup"
            @click="closeDetailDialog"
          >
            <UIcon name="i-lucide-x" class="size-4" />
          </button>
        </div>

        <div class="ess-modal-body space-y-5">
          <!-- Stepper Persetujuan -->
          <div class="req-section-box">
            <div class="mb-3 flex items-center justify-between gap-2">
              <p class="req-section-title">Alur Persetujuan Bertingkat</p>
              <span class="req-pill" :class="`req-pill--${getApprovalPillTone(selectedRecord)}`">
                {{ getApprovalStepLabel(selectedRecord) }}
              </span>
            </div>

            <div class="space-y-2.5">
              <div
                v-for="step in approvalTimeline"
                :key="step.number"
                class="req-step-card"
                :class="{ 'req-step-card--current': step.isCurrent }"
              >
                <div class="flex min-w-0 items-start gap-3">
                  <div class="req-step-dot" :class="`req-step-dot--${getStepStateTone(step.status)}`">
                    <UIcon
                      v-if="step.status === 'approved'"
                      name="i-lucide-check"
                      class="size-3.5"
                    />
                    <UIcon
                      v-else-if="step.status === 'rejected'"
                      name="i-lucide-x"
                      class="size-3.5"
                    />
                    <span v-else>{{ step.number }}</span>
                  </div>
                  <div class="min-w-0">
                    <p class="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {{ step.role }}
                    </p>
                    <p class="text-xs text-slate-500 dark:text-slate-400">{{ step.name }}</p>
                    <p
                      v-if="step.notes"
                      class="mt-1 text-xs italic text-slate-500 dark:text-slate-400"
                    >
                      “{{ step.notes }}”
                    </p>
                  </div>
                </div>
                <span class="req-pill shrink-0" :class="`req-pill--${getStepStateTone(step.status)}`">
                  {{ getStepStateLabel(step.status) }}
                </span>
              </div>
            </div>
          </div>

          <!-- Detail Posisi yang Dibutuhkan (Highlight di tengah) -->
          <div class="space-y-2">
            <p class="req-section-title">Detail Posisi yang Dibutuhkan</p>
            <div class="req-info-grid">
              <div class="req-info-item">
                <span class="req-info-label">Title / Posisi</span>
                <span class="req-info-value">{{ selectedRecord.title || '-' }}</span>
              </div>
              <div class="req-info-item">
                <span class="req-info-label">Level</span>
                <span class="req-info-value">
                  {{ selectedRecord.position_level ? levelOptionLabel(selectedRecord.position_level) : '-' }}
                </span>
              </div>
              <div class="req-info-item">
                <span class="req-info-label">Departemen</span>
                <span class="req-info-value">{{ selectedRecord.department || '-' }}</span>
              </div>
              <div class="req-info-item">
                <span class="req-info-label">Unit</span>
                <span class="req-info-value">{{ selectedRecord.unit || '-' }}</span>
              </div>
              <div class="req-info-item">
                <span class="req-info-label">Jumlah Orang Dibutuhkan</span>
                <span class="req-info-value">{{ selectedRecord.quantity }} Orang</span>
              </div>
              <div class="req-info-item">
                <span class="req-info-label">Status Hubungan Kerja</span>
                <span class="req-info-value">
                  {{ (selectedRecord.employment_status || 'PKWT').toUpperCase() }}
                </span>
              </div>
              <div class="req-info-item">
                <span class="req-info-label">Jenis Kebutuhan</span>
                <span class="req-info-value">
                  {{
                    selectedRecord.hiring_type === 'replacement'
                      ? 'Replacement (Penggantian)'
                      : 'New Hiring (Posisi Baru)'
                  }}
                </span>
              </div>
              <div class="req-info-item">
                <span class="req-info-label">Direct Report</span>
                <span class="req-info-value">{{ selectedRecord.direct_report_name || '-' }}</span>
              </div>
              <div class="req-info-item">
                <span class="req-info-label">PIC Recruiter (HR)</span>
                <span class="req-info-value">
                  {{ selectedRecord.pic_hiring_name || 'Belum di-assign' }}
                </span>
              </div>
              <div class="req-info-item">
                <span class="req-info-label">Tanggal Pengajuan</span>
                <span class="req-info-value">
                  {{ formatDate(selectedRecord.request_date || selectedRecord.created_at) }}
                </span>
              </div>
              <div class="req-info-item">
                <span class="req-info-label">Mulai / Selesai Hiring</span>
                <span class="req-info-value">
                  <template v-if="selectedRecord.start_date">
                    {{ formatDate(selectedRecord.start_date) }}
                    <template v-if="selectedRecord.finished_date">
                      →
                      <span class="text-emerald-600 dark:text-emerald-400">
                        {{ formatDate(selectedRecord.finished_date) }}
                      </span>
                    </template>
                  </template>
                  <span v-else class="font-normal italic text-slate-400 dark:text-slate-500">
                    Otomatis saat approval selesai
                  </span>
                </span>
              </div>
            </div>
          </div>

          <!-- Banner Replacement -->
          <div
            v-if="selectedRecord.hiring_type === 'replacement' && selectedRecord.replaced_employee_name"
            class="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs dark:border-amber-500/30 dark:bg-amber-500/10"
          >
            <UIcon
              name="i-lucide-user-round-minus"
              class="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400"
            />
            <div>
              <p class="font-semibold text-amber-900 dark:text-amber-200">
                Penggantian Karyawan (Replacement)
              </p>
              <p class="mt-0.5 text-amber-800 dark:text-amber-300">
                Menggantikan <strong>{{ selectedRecord.replaced_employee_name }}</strong>
                <span v-if="selectedRecord.replaced_employee_position">
                  ({{ selectedRecord.replaced_employee_position }})
                </span>
              </p>
            </div>
          </div>

          <!-- Banner Lowongan Terhubung -->
          <div
            v-if="selectedRecord.vacancy"
            class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 text-xs dark:border-emerald-500/30 dark:bg-emerald-500/10"
          >
            <div class="flex items-center gap-2.5">
              <UIcon
                name="i-lucide-briefcase"
                class="size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
              />
              <div>
                <p class="font-semibold text-emerald-900 dark:text-emerald-200">
                  Terhubung ke Lowongan #{{ selectedRecord.vacancy.id }}
                </p>
                <p class="text-emerald-700 dark:text-emerald-300">
                  {{ selectedRecord.vacancy.title }} ({{
                    (selectedRecord.vacancy.status || 'open').toUpperCase()
                  }})
                </p>
              </div>
            </div>
            <div class="flex items-center gap-3">
              <RouterLink
                to="/hr/recruitment/vacancies"
                class="font-semibold text-blue-600 hover:underline dark:text-blue-400"
              >
                Lowongan →
              </RouterLink>
              <RouterLink
                :to="`/hr/recruitment/candidates?vacancy_id=${selectedRecord.vacancy.id}`"
                class="font-semibold text-blue-600 hover:underline dark:text-blue-400"
              >
                Pipeline →
              </RouterLink>
            </div>
          </div>

          <!-- Subordinates -->
          <div
            v-if="selectedRecord.subordinates && selectedRecord.subordinates.length > 0"
            class="req-section-box"
          >
            <p class="req-section-title mb-2">Subordinate (Bawahan Posisi Ini)</p>
            <div class="flex flex-wrap gap-1.5">
              <span
                v-for="sub in selectedRecord.subordinates"
                :key="sub.nik"
                class="req-meta-chip"
              >
                {{ sub.nama_karyawan }} ({{ sub.posisi }})
              </span>
            </div>
          </div>

          <!-- Alasan Kebutuhan -->
          <div v-if="selectedRecord.description" class="req-section-box">
            <p class="req-section-title mb-2">Alasan Kebutuhan</p>
            <p class="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-200">
              {{ selectedRecord.description }}
            </p>
          </div>

          <!-- Jobdesc -->
          <div v-if="selectedRecord.jobdesc" class="req-section-box">
            <p class="req-section-title mb-2">Jobdesc (Deskripsi Pekerjaan)</p>
            <p class="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-200">
              {{ selectedRecord.jobdesc }}
            </p>
          </div>

          <!-- Job Requirement -->
          <div v-if="selectedRecord.job_requirement" class="req-section-box">
            <p class="req-section-title mb-2">Job Requirement (Kualifikasi)</p>
            <p class="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-200">
              {{ selectedRecord.job_requirement }}
            </p>
          </div>

          <!-- KPI -->
          <div v-if="selectedRecord.kpi" class="req-section-box">
            <p class="req-section-title mb-2">KPI (Key Performance Indicators)</p>
            <p class="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-200">
              {{ selectedRecord.kpi }}
            </p>
          </div>

          <!-- Catatan HRD -->
          <div v-if="selectedRecord.hrd_notes" class="req-section-box">
            <p class="req-section-title mb-1.5">Catatan HRD</p>
            <p class="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-200">
              {{ selectedRecord.hrd_notes }}
            </p>
          </div>
        </div>

        <div class="req-modal-footer">
          <button type="button" class="ess-secondary-btn" @click="closeDetailDialog">Tutup</button>
          <button
            v-if="selectedRecord.status === 'pending'"
            type="button"
            class="ess-primary-btn"
            @click="closeDetailDialog(); openDecideDialog(selectedRecord)"
          >
            <UIcon name="i-lucide-check-check" class="size-4" />
            <span>Proses Keputusan</span>
          </button>
          <button
            v-else
            type="button"
            class="ess-primary-btn"
            @click="closeDetailDialog(); openHiringDialog(selectedRecord)"
          >
            <UIcon name="i-lucide-sliders-horizontal" class="size-4" />
            <span>Kelola Status Operasional</span>
          </button>
        </div>
      </div>
    </div>

    <!-- ================================================================ -->
    <!-- Decide Modal                                                     -->
    <!-- ================================================================ -->
    <div
      v-if="decideDialogOpen"
      class="ess-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Proses Keputusan Manpower"
    >
      <button
        type="button"
        class="absolute inset-0"
        aria-label="Tutup dialog"
        @click="closeDecideDialog"
      />
      <div class="ess-modal-panel req-modal-sm relative z-10">
        <div class="ess-modal-header">
          <div>
            <h3 class="text-base font-bold text-slate-900 dark:text-slate-100">
              Proses Keputusan Manpower
            </h3>
            <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {{ decideForm.title }} ({{ decideForm.quantity }} Orang) oleh
              {{ decideForm.requester_name }}
            </p>
          </div>
          <button
            type="button"
            class="req-close-btn"
            aria-label="Tutup"
            @click="closeDecideDialog"
          >
            <UIcon name="i-lucide-x" class="size-4" />
          </button>
        </div>

        <form class="flex min-h-0 flex-1 flex-col" @submit.prevent="submitDecision">
          <div class="ess-modal-body space-y-4">
            <!-- Pilihan Keputusan -->
            <div>
              <label class="req-label">Keputusan HRD</label>
              <div class="grid grid-cols-2 gap-2.5">
                <label
                  class="req-radio-card"
                  :class="
                    decideForm.status === 'approved'
                      ? 'req-radio-card--success'
                      : ''
                  "
                >
                  <input
                    v-model="decideForm.status"
                    type="radio"
                    value="approved"
                    class="accent-emerald-600"
                  />
                  <div>
                    <strong class="block text-sm">Setujui</strong>
                    <span class="text-xs text-slate-500 dark:text-slate-400">Approved</span>
                  </div>
                </label>
                <label
                  class="req-radio-card"
                  :class="
                    decideForm.status === 'rejected'
                      ? 'req-radio-card--danger'
                      : ''
                  "
                >
                  <input
                    v-model="decideForm.status"
                    type="radio"
                    value="rejected"
                    class="accent-rose-600"
                  />
                  <div>
                    <strong class="block text-sm">Tolak</strong>
                    <span class="text-xs text-slate-500 dark:text-slate-400">Rejected</span>
                  </div>
                </label>
              </div>
            </div>

            <div v-if="decideForm.status === 'approved'" class="req-section-box space-y-3.5">
              <div>
                <label class="req-label">Link Lowongan Kerja</label>
                <select v-model="decideForm.vacancy_link_mode" class="req-control">
                  <option value="new">Buat lowongan baru otomatis</option>
                  <option value="existing">Hubungkan ke lowongan yang sudah ada</option>
                  <option value="none">Setujui saja (belum dibuatkan lowongan)</option>
                </select>
              </div>

              <div v-if="decideForm.vacancy_link_mode === 'existing'">
                <label class="req-label">Pilih Lowongan Aktif</label>
                <select v-model="decideForm.vacancy_id" required class="req-control">
                  <option value="">Pilih lowongan...</option>
                  <option v-for="v in vacancies" :key="v.id" :value="v.id">
                    #{{ v.id }} {{ v.title }} ({{ v.department || 'Tanpa Divisi' }})
                  </option>
                </select>
              </div>

              <div>
                <label class="req-label">Tugaskan PIC Recruiter (Opsional)</label>
                <select v-model="decideForm.pic_hiring_nik" class="req-control">
                  <option value="">-- Belum Ditugaskan --</option>
                  <option v-for="r in recruiters" :key="r.nik" :value="r.nik">
                    {{ r.nama_karyawan }} ({{ r.posisi_title || r.jabatan || 'HR' }})
                  </option>
                </select>
              </div>
            </div>

            <div>
              <label class="req-label">
                Catatan Keputusan / HRD Notes
                <span v-if="decideForm.status === 'rejected'" class="text-rose-500">*</span>
              </label>
              <textarea
                v-model="decideForm.hrd_notes"
                rows="3"
                placeholder="Tuliskan catatan dari HRD (wajib diisi jika ditolak)"
                :required="decideForm.status === 'rejected'"
                class="req-control req-textarea"
              />
            </div>
          </div>

          <div class="req-modal-footer">
            <button type="button" class="ess-secondary-btn" @click="closeDecideDialog">Batal</button>
            <button type="submit" class="ess-primary-btn" :disabled="isSubmitting">
              {{ isSubmitting ? 'Menyimpan...' : 'Simpan Keputusan' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- ================================================================ -->
    <!-- Manage Hiring Modal                                              -->
    <!-- ================================================================ -->
    <div
      v-if="hiringDialogOpen"
      class="ess-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Kelola Operasional Rekrutmen"
    >
      <button
        type="button"
        class="absolute inset-0"
        aria-label="Tutup dialog"
        @click="closeHiringDialog"
      />
      <div class="ess-modal-panel req-modal-sm relative z-10">
        <div class="ess-modal-header">
          <div>
            <h3 class="text-base font-bold text-slate-900 dark:text-slate-100">
              Kelola Operasional Rekrutmen
            </h3>
            <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Posisi: <strong class="text-slate-700 dark:text-slate-200">{{ hiringForm.title }}</strong>
            </p>
          </div>
          <button
            type="button"
            class="req-close-btn"
            aria-label="Tutup"
            @click="closeHiringDialog"
          >
            <UIcon name="i-lucide-x" class="size-4" />
          </button>
        </div>

        <form class="flex min-h-0 flex-1 flex-col" @submit.prevent="submitHiringUpdate">
          <div class="ess-modal-body space-y-4">
            <div class="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label class="req-label">Status Operasional Hiring</label>
                <select v-model="hiringForm.hiring_status" required class="req-control">
                  <option value="accepted">Accepted (Diterima)</option>
                  <option value="ongoing">Ongoing (Sourcing &amp; Interview)</option>
                  <option value="hired">Hired (Terpenuhi)</option>
                  <option value="canceled">Canceled (Dibatalkan)</option>
                  <option value="rejected">Rejected (Ditolak)</option>
                </select>
              </div>

              <div>
                <label class="req-label">PIC Hiring (Recruiter)</label>
                <select v-model="hiringForm.pic_hiring_nik" class="req-control">
                  <option value="">-- Pilih PIC Recruiter --</option>
                  <option v-for="r in recruiters" :key="r.nik" :value="r.nik">
                    {{ r.nama_karyawan }} ({{ r.posisi_title || r.jabatan || 'HR' }})
                  </option>
                </select>
              </div>
            </div>

            <!-- Integrasi Lowongan Kerja -->
            <div class="req-section-box space-y-2.5">
              <div class="flex items-center justify-between gap-2">
                <span class="req-section-title">Status Lowongan Kerja</span>
                <span
                  class="req-pill"
                  :class="hiringForm.vacancy ? 'req-pill--success' : 'req-pill--warning'"
                >
                  {{ hiringForm.vacancy ? `Terhubung #${hiringForm.vacancy.id}` : 'Belum Terhubung' }}
                </span>
              </div>

              <div
                v-if="hiringForm.vacancy"
                class="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-600 dark:text-slate-300"
              >
                <span>
                  <strong class="text-slate-900 dark:text-slate-100">{{ hiringForm.vacancy.title }}</strong>
                  ({{ (hiringForm.vacancy.status || 'open').toUpperCase() }})
                </span>
                <div class="flex gap-3">
                  <RouterLink
                    to="/hr/recruitment/vacancies"
                    class="font-semibold text-blue-600 hover:underline dark:text-blue-400"
                  >
                    Daftar Lowongan →
                  </RouterLink>
                  <RouterLink
                    :to="`/hr/recruitment/candidates?vacancy_id=${hiringForm.vacancy.id}`"
                    class="font-semibold text-blue-600 hover:underline dark:text-blue-400"
                  >
                    Pipeline Pelamar →
                  </RouterLink>
                </div>
              </div>

              <div v-else class="space-y-2.5 pt-1">
                <p class="text-xs text-slate-500 dark:text-slate-400">
                  Hubungkan pengajuan ini ke lowongan agar kandidat dapat diproses di pipeline:
                </p>
                <select v-model="hiringForm.vacancy_link_mode" class="req-control">
                  <option value="none">Belum dihubungkan sekarang</option>
                  <option value="new">Buat Lowongan Baru Otomatis (Status: Open)</option>
                  <option value="existing">Hubungkan ke Lowongan Aktif yang Ada</option>
                </select>
                <div v-if="hiringForm.vacancy_link_mode === 'existing'">
                  <label class="req-label">Pilih Lowongan Aktif</label>
                  <select v-model="hiringForm.vacancy_id" required class="req-control">
                    <option value="">Pilih lowongan...</option>
                    <option v-for="v in vacancies" :key="v.id" :value="v.id">
                      #{{ v.id }} {{ v.title }} ({{ v.department || 'Tanpa Divisi' }})
                    </option>
                  </select>
                </div>
              </div>
            </div>

            <div class="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label class="req-label">Tanggal Mulai Hiring</label>
                <input v-model="hiringForm.start_date" type="date" class="req-control" />
              </div>
              <div>
                <label class="req-label">Tanggal Selesai</label>
                <input v-model="hiringForm.finished_date" type="date" class="req-control" />
              </div>
            </div>

            <div>
              <label class="req-label">Catatan Perkembangan / HRD Notes</label>
              <textarea
                v-model="hiringForm.hrd_notes"
                rows="3"
                placeholder="Catatan progres kandidat atau kendala rekrutmen..."
                class="req-control req-textarea"
              />
            </div>
          </div>

          <div class="req-modal-footer">
            <button type="button" class="ess-secondary-btn" @click="closeHiringDialog">Batal</button>
            <button type="submit" class="ess-primary-btn" :disabled="isSubmitting">
              {{ isSubmitting ? 'Menyimpan...' : 'Simpan Perubahan' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- ================================================================ -->
    <!-- Manual Input Modal                                               -->
    <!-- ================================================================ -->
    <div
      v-if="manualDialogOpen"
      class="ess-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Input Manual Manpower Request"
    >
      <button
        type="button"
        class="absolute inset-0"
        aria-label="Tutup dialog"
        @click="closeManualDialog"
      />
      <div class="ess-modal-panel req-modal-lg relative z-10">
        <div class="ess-modal-header">
          <div>
            <h3 class="text-lg font-bold text-slate-900 dark:text-slate-100">
              Input Manual Pengajuan Manpower
            </h3>
            <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Catat proses hiring yang sudah berjalan/backdate atau ajukan atas nama user pemohon.
            </p>
          </div>
          <button
            type="button"
            class="req-close-btn"
            aria-label="Tutup"
            @click="closeManualDialog"
          >
            <UIcon name="i-lucide-x" class="size-4" />
          </button>
        </div>

        <form class="flex min-h-0 flex-1 flex-col" @submit.prevent="submitManualRequest">
          <div class="ess-modal-body space-y-5">
            <!-- 1. Mode Pencatatan -->
            <div class="req-section-box space-y-2.5">
              <p class="req-section-title">1. Mode Input HRD</p>
              <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <label
                  class="req-radio-card items-start"
                  :class="manualForm.input_mode === 'manual_record' ? 'req-radio-card--blue' : ''"
                >
                  <input
                    v-model="manualForm.input_mode"
                    type="radio"
                    value="manual_record"
                    class="mt-1 accent-blue-600"
                  />
                  <div>
                    <strong class="block text-sm text-slate-900 dark:text-slate-100">
                      Catat Langsung (Tanpa Approval WA)
                    </strong>
                    <span class="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                      Untuk hiring yang sudah berjalan, sudah selesai, atau disetujui di luar sistem.
                    </span>
                  </div>
                </label>

                <label
                  class="req-radio-card items-start"
                  :class="manualForm.input_mode === 'approval_flow' ? 'req-radio-card--amber' : ''"
                >
                  <input
                    v-model="manualForm.input_mode"
                    type="radio"
                    value="approval_flow"
                    class="mt-1 accent-amber-600"
                  />
                  <div>
                    <strong class="block text-sm text-slate-900 dark:text-slate-100">
                      Ajukan &amp; Kirim Approval WA
                    </strong>
                    <span class="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                      Input mewakili user/atasan dan jalankan alur approval WA (Manager → GM → HRBP).
                    </span>
                  </div>
                </label>
              </div>
            </div>

            <!-- 2. Pengaju & Jenis Kebutuhan -->
            <div class="space-y-4">
              <div>
                <label class="req-label">
                  Pengaju / User Pemohon <span class="text-rose-500">*</span>
                </label>
                <EmployeeSelect
                  v-model="manualForm.requester_nik"
                  :employees="employeeOptions"
                  placeholder="Cari & pilih nama pengaju / atasan pemohon..."
                  @change="onManualRequesterChange"
                />
                <p class="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  Departemen, unit, dan direct report otomatis mengikuti data pengaju (tetap bisa diubah).
                </p>
              </div>

              <div class="req-section-box space-y-3">
                <p class="req-section-title">Jenis Kebutuhan (Hiring Type)</p>
                <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <label
                    class="req-radio-card"
                    :class="manualForm.hiring_type === 'new_hiring' ? 'req-radio-card--blue' : ''"
                  >
                    <input
                      v-model="manualForm.hiring_type"
                      type="radio"
                      value="new_hiring"
                      class="accent-blue-600"
                    />
                    <span class="text-sm font-semibold">New Hiring (Posisi Baru)</span>
                  </label>
                  <label
                    class="req-radio-card"
                    :class="manualForm.hiring_type === 'replacement' ? 'req-radio-card--amber' : ''"
                  >
                    <input
                      v-model="manualForm.hiring_type"
                      type="radio"
                      value="replacement"
                      class="accent-amber-600"
                    />
                    <span class="text-sm font-semibold">Replacement (Penggantian)</span>
                  </label>
                </div>

                <div
                  v-if="manualForm.hiring_type === 'replacement'"
                  class="space-y-2.5 border-t border-slate-200 pt-3 dark:border-slate-700"
                >
                  <label class="req-label">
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
                    class="flex flex-wrap gap-6 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <div>
                      <span class="block text-slate-500">Nama</span>
                      <strong class="text-sm text-slate-900 dark:text-slate-100">
                        {{ manualForm.replaced_employee_name }}
                      </strong>
                    </div>
                    <div>
                      <span class="block text-slate-500">Posisi Terakhir</span>
                      <strong class="text-sm text-slate-900 dark:text-slate-100">
                        {{ manualForm.replaced_employee_position || '-' }}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- 3. Detail Posisi & Penempatan -->
            <div class="space-y-3.5">
              <div class="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <div>
                  <label class="req-label">
                    Title / Nama Posisi <span class="text-rose-500">*</span>
                  </label>
                  <input
                    v-model="manualForm.title"
                    type="text"
                    list="manual-position-titles"
                    required
                    placeholder="Pilih atau ketik posisi..."
                    class="req-control"
                  />
                  <datalist id="manual-position-titles">
                    <option v-for="title in positionTitles" :key="title" :value="title" />
                  </datalist>
                </div>

                <div>
                  <label class="req-label">Level</label>
                  <select v-model="manualForm.position_level" class="req-control">
                    <option value="">Pilih level...</option>
                    <option v-for="lvl in positionLevels" :key="lvl" :value="lvl">
                      {{ levelOptionLabel(lvl) }}
                    </option>
                  </select>
                </div>

                <div>
                  <label class="req-label">
                    Status Hubungan Kerja <span class="text-rose-500">*</span>
                  </label>
                  <select v-model="manualForm.employment_status" required class="req-control">
                    <option value="pkwt">PKWT (Kontrak)</option>
                    <option value="casual">Casual (Pekerja Harian/Lepas)</option>
                  </select>
                </div>
              </div>

              <div class="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <div>
                  <label class="req-label">
                    Departemen <span class="text-rose-500">*</span>
                  </label>
                  <select v-model="manualForm.department" required class="req-control">
                    <option value="">Pilih departemen...</option>
                    <option v-for="dept in departmentOptions" :key="dept" :value="dept">
                      {{ dept }}
                    </option>
                  </select>
                </div>

                <div>
                  <label class="req-label">Unit <span class="text-rose-500">*</span></label>
                  <select v-model="manualForm.unit" required class="req-control">
                    <option value="">Pilih unit...</option>
                    <option v-for="unit in unitOptions" :key="unit" :value="unit">{{ unit }}</option>
                  </select>
                </div>

                <div>
                  <label class="req-label">
                    Jumlah Orang (Qty) <span class="text-rose-500">*</span>
                  </label>
                  <input
                    v-model.number="manualForm.quantity"
                    type="number"
                    min="1"
                    required
                    class="req-control"
                  />
                </div>
              </div>
            </div>

            <!-- 4. Pelaporan & Tanggal Pengajuan -->
            <div class="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label class="req-label">Direct Report (Atasan Langsung)</label>
                <EmployeeSelect
                  v-model="manualForm.direct_report_nik"
                  :employees="employeeOptions"
                  placeholder="Pilih atasan langsung (opsional)..."
                  @change="onManualDirectReportChange"
                />
              </div>
              <div>
                <label class="req-label">Tanggal Pengajuan (Bisa Backdate)</label>
                <input v-model="manualForm.request_date" type="date" class="req-control" />
              </div>
            </div>

            <!-- Subordinates (Opsional) -->
            <div class="req-section-box space-y-2.5">
              <div class="flex items-center justify-between">
                <span class="req-section-title">Subordinate / Bawahan Posisi Ini (Opsional)</span>
                <span class="text-xs text-slate-500">{{ manualForm.subordinates.length }} dipilih</span>
              </div>

              <div
                v-if="manualForm.subordinates.length"
                class="flex flex-wrap gap-1.5 rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900"
              >
                <span
                  v-for="sub in manualForm.subordinates"
                  :key="sub.nik"
                  class="req-pill req-pill--blue"
                >
                  {{ sub.nama_karyawan }} ({{ sub.posisi }})
                  <button
                    type="button"
                    class="ml-1 hover:text-rose-600"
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
                  class="req-control"
                />
                <div
                  v-if="manualSubordinateSearch.trim() && availableManualSubordinates.length"
                  class="absolute left-0 right-0 z-30 mt-1 max-h-44 overflow-y-auto rounded-xl border border-slate-200 bg-white text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900"
                >
                  <button
                    v-for="emp in availableManualSubordinates.slice(0, 10)"
                    :key="emp.nik"
                    type="button"
                    class="flex w-full items-center justify-between border-b border-slate-100 px-3.5 py-2.5 text-left hover:bg-slate-50 last:border-b-0 dark:border-slate-800 dark:hover:bg-slate-800"
                    @click="addManualSubordinate(emp)"
                  >
                    <span>
                      <strong class="text-slate-900 dark:text-slate-100">{{ emp.nama_karyawan }}</strong>
                      <span class="ml-1 text-slate-500">({{ emp.posisi_title || emp.jabatan || '-' }})</span>
                    </span>
                    <span class="text-slate-400">{{ emp.departement || '-' }}</span>
                  </button>
                </div>
              </div>
            </div>

            <!-- Checkbox GM -->
            <label for="manual_requires_gm" class="req-section-box flex cursor-pointer items-start gap-3 select-none">
              <input
                id="manual_requires_gm"
                v-model="manualForm.requires_gm"
                type="checkbox"
                class="mt-1 h-4 w-4 rounded accent-blue-600"
              />
              <div>
                <strong class="block text-sm text-slate-900 dark:text-slate-100">
                  Sertakan Persetujuan General Manager (GM)
                </strong>
                <span class="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                  {{
                    manualForm.input_mode === 'approval_flow'
                      ? 'Aktifkan jika posisi ini membutuhkan approval WA dari GM sebelum masuk ke Manager HRBP.'
                      : 'Tandai jika posisi ini termasuk dalam persetujuan GM pada catatan histori.'
                  }}
                </span>
              </div>
            </label>

            <!-- 5. Operasional Hiring & Link Lowongan -->
            <div class="req-section-box space-y-3.5">
              <p class="req-section-title">Operasional Hiring &amp; Integrasi Lowongan</p>

              <div class="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div v-if="manualForm.input_mode === 'manual_record'">
                  <label class="req-label">Status Operasional Hiring</label>
                  <select v-model="manualForm.hiring_status" class="req-control">
                    <option value="ongoing">Ongoing (Sedang Berjalan / Sourcing)</option>
                    <option value="accepted">Accepted (Disetujui / Siap Diproses)</option>
                    <option value="hired">Hired (Sudah Terpenuhi)</option>
                    <option value="canceled">Canceled (Dibatalkan)</option>
                  </select>
                </div>

                <div>
                  <label class="req-label">PIC Recruiter (HR)</label>
                  <select v-model="manualForm.pic_hiring_nik" class="req-control">
                    <option value="">-- Belum Ditugaskan --</option>
                    <option v-for="r in recruiters" :key="r.nik" :value="r.nik">
                      {{ r.nama_karyawan }} ({{ r.posisi_title || r.jabatan || 'HR' }})
                    </option>
                  </select>
                </div>
              </div>

              <div v-if="manualForm.input_mode === 'manual_record'" class="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label class="req-label">Tanggal Mulai Hiring</label>
                  <input v-model="manualForm.start_date" type="date" class="req-control" />
                </div>
                <div>
                  <label class="req-label">Tanggal Selesai (Opsional)</label>
                  <input v-model="manualForm.finished_date" type="date" class="req-control" />
                </div>
              </div>
              <p v-else class="text-xs text-slate-500 dark:text-slate-400">
                Tanggal Mulai Hiring akan terisi otomatis saat seluruh persetujuan (hingga Manager HRBP) selesai.
              </p>

              <div>
                <label class="req-label">Link Lowongan Kerja</label>
                <select v-model="manualForm.vacancy_link_mode" class="req-control">
                  <option value="none">Belum dihubungkan ke lowongan</option>
                  <option value="existing">Hubungkan ke lowongan yang sudah ada</option>
                  <option v-if="manualForm.input_mode === 'manual_record'" value="new">
                    Buat lowongan baru otomatis
                  </option>
                </select>
              </div>

              <div v-if="manualForm.vacancy_link_mode === 'existing'">
                <label class="req-label">
                  Pilih Lowongan Kerja <span class="text-rose-500">*</span>
                </label>
                <select v-model="manualForm.vacancy_id" required class="req-control">
                  <option value="">Pilih lowongan...</option>
                  <option v-for="v in allVacancies" :key="v.id" :value="v.id">
                    #{{ v.id }} {{ v.title }} ({{ v.department || 'Tanpa Dept' }}) [{{
                      (v.status || 'open').toUpperCase()
                    }}]
                  </option>
                </select>
              </div>
            </div>

            <!-- 6. Alasan Kebutuhan, Jobdesc, Job Requirement, KPI & Catatan HRD -->
            <div class="space-y-3.5">
              <div>
                <label class="req-label">Alasan Kebutuhan</label>
                <textarea
                  v-model="manualForm.description"
                  rows="3"
                  placeholder="Jelaskan alasan mengapa membutuhkan tambahan / penggantian orang pada posisi ini..."
                  class="req-control req-textarea"
                />
              </div>

              <div class="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label class="req-label">Jobdesc (Deskripsi Pekerjaan)</label>
                  <textarea
                    v-model="manualForm.jobdesc"
                    rows="4"
                    placeholder="Tuliskan tugas pokok dan tanggung jawab utama posisi ini..."
                    class="req-control req-textarea"
                  />
                </div>
                <div>
                  <label class="req-label">Job Requirement (Kualifikasi)</label>
                  <textarea
                    v-model="manualForm.job_requirement"
                    rows="4"
                    placeholder="Tuliskan pendidikan, pengalaman, keahlian teknis, dan kualifikasi umum..."
                    class="req-control req-textarea"
                  />
                </div>
              </div>

              <div class="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label class="req-label">KPI (Key Performance Indicators)</label>
                  <textarea
                    v-model="manualForm.kpi"
                    rows="3"
                    placeholder="Tuliskan target kinerja / indikator keberhasilan posisi ini..."
                    class="req-control req-textarea"
                  />
                </div>
                <div>
                  <label class="req-label">Catatan HRD</label>
                  <textarea
                    v-model="manualForm.hrd_notes"
                    rows="3"
                    placeholder="Contoh: Rekap manual proses hiring yang sudah berjalan sejak bulan lalu..."
                    class="req-control req-textarea"
                  />
                </div>
              </div>
            </div>
          </div>

          <div class="req-modal-footer">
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

<style scoped>
.req-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.req-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.req-header-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

/* KPI Grid */
.req-kpi-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

@media (min-width: 640px) {
  .req-kpi-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (min-width: 1024px) {
  .req-kpi-grid {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }
}

.req-kpi {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  text-align: left;
  padding: 16px 18px;
  border-radius: 14px;
  border: 1px solid var(--hris-border);
  background: var(--hris-surface);
  box-shadow: var(--hris-shadow-sm);
  cursor: pointer;
  transition: border-color 150ms ease, box-shadow 150ms ease, transform 150ms ease;
}

.req-kpi:hover {
  border-color: #93c5fd;
  transform: translateY(-1px);
}

.req-kpi--active {
  border-color: var(--hris-brand);
  box-shadow: 0 0 0 3px var(--hris-brand-soft);
}

.req-kpi-label {
  font-size: var(--hris-text-caption);
  font-weight: 600;
  color: var(--hris-text-muted);
}

.req-kpi-value {
  font-size: 1.625rem;
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: -0.02em;
  color: var(--hris-text-primary);
  font-variant-numeric: tabular-nums;
}

.req-kpi-note {
  font-size: var(--hris-text-caption);
  color: var(--hris-text-muted);
}

.req-kpi-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  flex-shrink: 0;
}

.req-kpi-icon--slate {
  background: rgba(100, 116, 139, 0.11);
  color: #475569;
}

.req-kpi-icon--amber {
  background: rgba(217, 119, 6, 0.12);
  color: #d97706;
}

.req-kpi-icon--sky {
  background: rgba(2, 132, 199, 0.11);
  color: #0284c7;
}

.req-kpi-icon--blue {
  background: rgba(29, 78, 216, 0.1);
  color: #1d4ed8;
}

.req-kpi-icon--emerald {
  background: rgba(5, 150, 105, 0.11);
  color: #059669;
}

.portal-dark .req-kpi-icon--slate {
  background: rgba(148, 163, 184, 0.16);
  color: #cbd5e1;
}

.portal-dark .req-kpi-icon--amber {
  background: rgba(245, 158, 11, 0.18);
  color: #fcd34d;
}

.portal-dark .req-kpi-icon--sky {
  background: rgba(56, 189, 248, 0.18);
  color: #7dd3fc;
}

.portal-dark .req-kpi-icon--blue {
  background: rgba(59, 130, 246, 0.2);
  color: #93c5fd;
}

.portal-dark .req-kpi-icon--emerald {
  background: rgba(16, 185, 129, 0.18);
  color: #6ee7b7;
}

/* Toolbar & Filter Bar */
.req-toolbar {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 18px 20px;
  border-bottom: 1px solid var(--hris-border);
}

.req-toolbar-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.req-card-title {
  margin: 0;
  font-size: var(--hris-text-section-title);
  font-weight: 700;
  color: var(--hris-text-primary);
}

.req-card-sub {
  margin: 2px 0 0;
  font-size: var(--hris-text-caption);
  color: var(--hris-text-muted);
}

.req-filter-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 10px;
}

@media (min-width: 640px) {
  .req-filter-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 1024px) {
  .req-filter-grid {
    grid-template-columns: minmax(240px, 1.8fr) repeat(3, minmax(150px, 1fr));
  }
}

/* Scoped Form Controls (never overridden by unlayered .ess-input) */
.req-control {
  width: 100%;
  min-height: 40px;
  padding: 8px 12px;
  border-radius: 10px;
  border: 1px solid var(--hris-border);
  background: var(--hris-surface);
  color: var(--hris-text-primary);
  font-size: 0.875rem;
  line-height: 1.4;
  transition: border-color 150ms ease, box-shadow 150ms ease;
}

.req-control:focus {
  border-color: var(--hris-brand);
  box-shadow: 0 0 0 3px var(--hris-brand-soft);
  outline: none;
}

.req-textarea {
  min-height: 84px;
  resize: vertical;
}

.req-search-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.req-search-icon {
  position: absolute;
  left: 12px;
  width: 16px;
  height: 16px;
  color: var(--hris-text-muted);
  pointer-events: none;
}

.req-search-input {
  padding-left: 38px;
  padding-right: 34px;
}

.req-search-clear {
  position: absolute;
  right: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 6px;
  border: 0;
  background: transparent;
  color: var(--hris-text-muted);
  cursor: pointer;
}

.req-search-clear:hover {
  background: var(--hris-surface-muted);
  color: var(--hris-text-primary);
}

.req-reset-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid var(--hris-border);
  background: var(--hris-surface-subtle);
  color: var(--hris-text-secondary);
  font-size: var(--hris-text-caption);
  font-weight: 600;
  cursor: pointer;
  transition: background-color 150ms ease, color 150ms ease;
}

.req-reset-btn:hover {
  background: var(--hris-surface-muted);
  color: var(--hris-text-primary);
}

/* Table */
.req-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: 0.875rem;
}

.req-table thead th {
  padding: 12px 16px;
  background: var(--hris-surface-subtle);
  border-bottom: 1px solid var(--hris-border);
  color: var(--hris-text-muted);
  font-size: var(--hris-text-caption);
  font-weight: 600;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  white-space: nowrap;
}

.req-table tbody td {
  padding: 14px 16px;
  border-bottom: 1px solid var(--hris-border);
  vertical-align: middle;
}

.req-table tbody tr:last-child td {
  border-bottom: 0;
}

.req-row {
  cursor: pointer;
  transition: background-color 140ms ease;
}

.req-row:hover {
  background: var(--hris-surface-subtle);
}

.req-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: var(--hris-brand-soft);
  color: var(--hris-brand);
  font-size: 0.75rem;
  font-weight: 700;
  flex-shrink: 0;
}

/* Crisp Semantic Pills */
.req-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: var(--hris-text-caption);
  font-weight: 600;
  line-height: 1.25;
  white-space: nowrap;
  border: 1px solid transparent;
}

.req-pill-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: currentColor;
  flex-shrink: 0;
}

.req-pill--blue {
  background: rgba(29, 78, 216, 0.09);
  color: #1d4ed8;
  border-color: rgba(29, 78, 216, 0.2);
}

.req-pill--info {
  background: rgba(2, 132, 199, 0.1);
  color: #0369a1;
  border-color: rgba(2, 132, 199, 0.22);
}

.req-pill--success {
  background: rgba(5, 150, 105, 0.1);
  color: #047857;
  border-color: rgba(5, 150, 105, 0.22);
}

.req-pill--warning {
  background: rgba(217, 119, 6, 0.11);
  color: #b45309;
  border-color: rgba(217, 119, 6, 0.25);
}

.req-pill--purple {
  background: rgba(124, 58, 237, 0.1);
  color: #6d28d9;
  border-color: rgba(124, 58, 237, 0.22);
}

.req-pill--danger {
  background: rgba(220, 38, 38, 0.1);
  color: #b91c1c;
  border-color: rgba(220, 38, 38, 0.22);
}

.req-pill--neutral {
  background: var(--hris-surface-muted);
  color: var(--hris-text-secondary);
  border-color: var(--hris-border);
}

.portal-dark .req-pill--blue {
  background: rgba(59, 130, 246, 0.18);
  color: #93c5fd;
  border-color: rgba(59, 130, 246, 0.35);
}

.portal-dark .req-pill--info {
  background: rgba(56, 189, 248, 0.16);
  color: #7dd3fc;
  border-color: rgba(56, 189, 248, 0.32);
}

.portal-dark .req-pill--success {
  background: rgba(16, 185, 129, 0.18);
  color: #6ee7b7;
  border-color: rgba(16, 185, 129, 0.32);
}

.portal-dark .req-pill--warning {
  background: rgba(245, 158, 11, 0.18);
  color: #fcd34d;
  border-color: rgba(245, 158, 11, 0.34);
}

.portal-dark .req-pill--purple {
  background: rgba(167, 139, 250, 0.18);
  color: #c4b5fd;
  border-color: rgba(167, 139, 250, 0.34);
}

.portal-dark .req-pill--danger {
  background: rgba(248, 113, 113, 0.18);
  color: #fca5a5;
  border-color: rgba(248, 113, 113, 0.34);
}

.req-meta-chip {
  display: inline-flex;
  align-items: center;
  padding: 3px 9px;
  border-radius: 7px;
  border: 1px solid var(--hris-border);
  background: var(--hris-surface-subtle);
  color: var(--hris-text-secondary);
  font-size: var(--hris-text-caption);
  font-weight: 500;
}

/* Compact Table Action Buttons */
.req-btn-outline,
.req-btn-primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border-radius: 8px;
  font-size: var(--hris-text-caption);
  font-weight: 600;
  cursor: pointer;
  transition: all 140ms ease;
}

.req-btn-outline {
  border: 1px solid var(--hris-border);
  background: var(--hris-surface);
  color: var(--hris-text-primary);
}

.req-btn-outline:hover {
  border-color: var(--hris-border-strong);
  background: var(--hris-surface-subtle);
}

.req-btn-primary {
  border: 1px solid var(--hris-brand);
  background: var(--hris-brand);
  color: #ffffff;
}

.req-btn-primary:hover {
  background: var(--hris-brand-hover);
  border-color: var(--hris-brand-hover);
}

/* Empty State */
.req-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 48px 20px;
  text-align: center;
}

/* Modals */
.req-modal-sm {
  max-width: 540px;
}

.req-modal-md {
  max-width: 640px;
}

.req-modal-lg {
  max-width: 740px;
}

.req-close-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 9px;
  border: 1px solid var(--hris-border);
  background: var(--hris-surface);
  color: var(--hris-text-muted);
  cursor: pointer;
  flex-shrink: 0;
  transition: all 140ms ease;
}

.req-close-btn:hover {
  background: var(--hris-surface-subtle);
  color: var(--hris-text-primary);
}

.req-modal-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 20px;
  border-top: 1px solid var(--hris-border);
  background: var(--hris-surface-subtle);
  flex-shrink: 0;
}

.req-label {
  display: block;
  margin-bottom: 6px;
  font-size: var(--hris-text-caption);
  font-weight: 600;
  color: var(--hris-text-secondary);
}

.req-section-box {
  padding: 16px;
  border-radius: 12px;
  border: 1px solid var(--hris-border);
  background: var(--hris-surface-subtle);
}

.req-section-title {
  margin: 0;
  font-size: var(--hris-text-caption);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  color: var(--hris-text-muted);
}

/* Detail Modal Timeline */
.req-step-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 10px;
  border: 1px solid var(--hris-border);
  background: var(--hris-surface);
}

.req-step-card--current {
  border-color: rgba(217, 119, 6, 0.45);
  box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.1);
}

.req-step-dot {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 700;
  flex-shrink: 0;
  margin-top: 1px;
}

.req-step-dot--success {
  background: rgba(5, 150, 105, 0.14);
  color: #059669;
}

.req-step-dot--warning {
  background: rgba(217, 119, 6, 0.14);
  color: #d97706;
}

.req-step-dot--danger {
  background: rgba(220, 38, 38, 0.14);
  color: #dc2626;
}

.req-step-dot--neutral {
  background: var(--hris-surface-muted);
  color: var(--hris-text-muted);
}

.portal-dark .req-step-dot--success {
  background: rgba(16, 185, 129, 0.2);
  color: #6ee7b7;
}

.portal-dark .req-step-dot--warning {
  background: rgba(245, 158, 11, 0.2);
  color: #fcd34d;
}

.portal-dark .req-step-dot--danger {
  background: rgba(248, 113, 113, 0.2);
  color: #fca5a5;
}

/* Detail Metadata Grid */
.req-info-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1px;
  background: var(--hris-border);
  border: 1px solid var(--hris-border);
  border-radius: 12px;
  overflow: hidden;
}

@media (min-width: 640px) {
  .req-info-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.req-info-item {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 12px 14px;
  background: var(--hris-surface);
}

.req-info-label {
  font-size: var(--hris-text-caption);
  color: var(--hris-text-muted);
}

.req-info-value {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--hris-text-primary);
}

/* Radio Option Cards */
.req-radio-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 10px;
  border: 1px solid var(--hris-border);
  background: var(--hris-surface);
  color: var(--hris-text-secondary);
  cursor: pointer;
  transition: border-color 140ms ease, background-color 140ms ease;
}

.req-radio-card:hover {
  border-color: var(--hris-border-strong);
}

.req-radio-card--blue {
  border-color: var(--hris-brand);
  background: var(--hris-brand-soft);
  color: var(--hris-text-primary);
}

.req-radio-card--amber {
  border-color: #d97706;
  background: rgba(245, 158, 11, 0.09);
  color: var(--hris-text-primary);
}

.req-radio-card--success {
  border-color: #059669;
  background: rgba(16, 185, 129, 0.09);
  color: var(--hris-text-primary);
}

.req-radio-card--danger {
  border-color: #dc2626;
  background: rgba(239, 68, 68, 0.09);
  color: var(--hris-text-primary);
}
</style>
