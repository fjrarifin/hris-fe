<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import {
  getHrVacancies,
  createHrVacancy,
  updateHrVacancy,
  deleteHrVacancy,
  getHrVacancyFavorites,
} from '../services/hrService'
import { getEmployees } from '../services/employeeService'
import { apiError } from '../utils/formatters'
import { askConfirmation } from '../utils/confirmDialog'
import api from '../services/api'

const records = ref([])
const favorites = ref([])
const employeesList = ref([])
const search = ref('')
const message = ref('')
const errorMessage = ref('')
const isSubmitting = ref(false)
const isLoading = ref(true)
const copiedPublicLinkId = ref(null)

// Modal form state
const showModal = ref(false)
const isEditMode = ref(false)
const currentEditId = ref(null)

const form = reactive({
  title: '',
  division: '',
  department: '',
  unit: '',
  position: '',
  supervisor_nik: '',
  supervisor_name: '',
  description: '',
  employment_type: '',
  workplace_type: '',
  location: '',
  street_address: '',
  address_region: '',
  postal_code: '',
  salary_min: null,
  salary_max: null,
  hide_salary: false,
  responsibilities: '',
  requirements: '',
  benefits: '',
  published_at: '',
  expires_at: '',
  application_deadline: '',
  status: 'draft',
  hire_type: 'new_hire',
  replaced_employee_nik: '',
  replaced_employee_name: '',
  custom_questions: [],
})

// Autocomplete supervisor
const supervisorSearch = ref('')
const showSupervisorDropdown = ref(false)

// Autocomplete karyawan yang di-replace
const replacedEmployeeSearch = ref('')
const showReplacedEmployeeDropdown = ref(false)


// Master data organisasi flat
const masterDivisions = ref([])
const masterDepartments = ref([])
const masterUnits = ref([])
const masterPositions = ref([])

const formControlClass =
  'w-full rounded-md border border-default bg-default px-3 py-2 text-sm text-highlighted outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-50'

const statusFilter = ref('all')

const statusCounts = computed(() => {
  const counts = { all: records.value.length, open: 0, closed: 0, draft: 0 }
  records.value.forEach((r) => {
    if (r.status in counts) {
      counts[r.status]++
    }
  })
  return counts
})

const filteredRecords = computed(() => {
  const keyword = search.value.trim().toLowerCase()
  const filter = statusFilter.value
  return records.value
    .filter((record) => {
      const matchesStatus = filter === 'all' || record.status === filter
      const matchesSearch =
        record.title.toLowerCase().includes(keyword) ||
        (record.division || '').toLowerCase().includes(keyword) ||
        (record.department || '').toLowerCase().includes(keyword) ||
        (record.unit || '').toLowerCase().includes(keyword) ||
        (record.position || '').toLowerCase().includes(keyword) ||
        (record.supervisor_name || '').toLowerCase().includes(keyword) ||
        (record.description || '').toLowerCase().includes(keyword)
      return matchesStatus && matchesSearch
    })
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
})

// Cascading computed options berdasarkan list karyawan aktif untuk mengunci relasi
const divisionOptions = computed(() => {
  if (masterDivisions.value.length > 0) return masterDivisions.value
  return [...new Set(employeesList.value.map((e) => e.divisi).filter(Boolean))].sort()
})

const departmentOptions = computed(() => {
  const linkedDepts = [
    ...new Set(
      employeesList.value
        .filter((e) => e.divisi === form.division)
        .map((e) => e.departement)
        .filter(Boolean),
    ),
  ]
  if (linkedDepts.length > 0) return linkedDepts.sort()
  return masterDepartments.value.sort()
})

const unitOptions = computed(() => {
  const linkedUnits = [
    ...new Set(
      employeesList.value
        .filter((e) => e.divisi === form.division && e.departement === form.department)
        .map((e) => e.unit)
        .filter(Boolean),
    ),
  ]
  if (linkedUnits.length > 0) return linkedUnits.sort()
  return masterUnits.value.sort()
})

const positionOptions = computed(() => {
  const linkedPositions = [
    ...new Set(
      employeesList.value
        .filter(
          (e) =>
            e.divisi === form.division &&
            e.departement === form.department &&
            (!form.unit || e.unit === form.unit),
        )
        .map((e) => e.posisi_title)
        .filter(Boolean),
    ),
  ]
  if (linkedPositions.length > 0) return linkedPositions.sort()
  return masterPositions.value.sort()
})

const supervisorSuggestions = computed(() => {
  const keyword = supervisorSearch.value.trim().toLowerCase()
  return employeesList.value
    .filter((e) => e.status === 'AKTIF')
    .filter((e) => e.name.toLowerCase().includes(keyword) || e.nik.toLowerCase().includes(keyword))
    .slice(0, 10)
})

const replacedEmployeeSuggestions = computed(() => {
  const keyword = replacedEmployeeSearch.value.trim().toLowerCase()
  return employeesList.value
    .filter((e) => e.status === 'AKTIF')
    .filter((e) => e.name.toLowerCase().includes(keyword) || e.nik.toLowerCase().includes(keyword))
    .slice(0, 10)
})

async function load() {
  isLoading.value = true
  try {
    const [vacanciesResponse, favsResponse, employeesResponse] = await Promise.all([
      getHrVacancies(),
      getHrVacancyFavorites(),
      getEmployees().catch(() => ({ data: { data: [] } })),
    ])
    records.value = vacanciesResponse.data
    favorites.value = favsResponse.data
    employeesList.value = employeesResponse.data?.data || employeesResponse.data || []
  } catch (error) {
    errorMessage.value = apiError(error)
  } finally {
    isLoading.value = false
  }
}

async function loadMasterOrgs() {
  try {
    const [divs, depts, unts, posts] = await Promise.all([
      api.get('/hr/master-orgs/divisions'),
      api.get('/hr/master-orgs/departments'),
      api.get('/hr/master-orgs/units'),
      api.get('/hr/master-orgs/positions'),
    ])
    masterDivisions.value = divs.data.filter((d) => d.is_active).map((d) => d.name)
    masterDepartments.value = depts.data.filter((d) => d.is_active).map((d) => d.name)
    masterUnits.value = unts.data.filter((d) => d.is_active).map((d) => d.name)
    masterPositions.value = posts.data.filter((d) => d.is_active).map((d) => d.name)
  } catch (error) {
    console.error('Gagal mengambil master organisasi:', error)
  }
}

function resetForm() {
  Object.assign(form, {
    title: '',
    division: '',
    department: '',
    unit: '',
    position: '',
    supervisor_nik: '',
    supervisor_name: '',
    description: '',
    employment_type: '',
    workplace_type: '',
    location: '',
    responsibilities: '',
    requirements: '',
    benefits: '',
    published_at: '',
    expires_at: '',
    application_deadline: '',
    status: 'draft',
    hire_type: 'new_hire',
    replaced_employee_nik: '',
    replaced_employee_name: '',
    custom_questions: [],
  })
  supervisorSearch.value = ''
  replacedEmployeeSearch.value = ''
}

function addCustomQuestion() {
  if (!Array.isArray(form.custom_questions)) {
    form.custom_questions = []
  }
  form.custom_questions.push({
    id: 'q_' + Date.now(),
    question: '',
    type: 'text',
    options: '',
    required: true,
  })
}

function removeCustomQuestion(index) {
  if (Array.isArray(form.custom_questions)) {
    form.custom_questions.splice(index, 1)
  }
}

function openCreate() {
  isEditMode.value = false
  currentEditId.value = null
  resetForm()
  showModal.value = true
}

function openEdit(record) {
  isEditMode.value = true
  currentEditId.value = record.id
  Object.assign(form, {
    title: record.title,
    division: record.division || '',
    department: record.department || '',
    unit: record.unit || '',
    position: record.position || '',
    supervisor_nik: record.supervisor_nik || '',
    supervisor_name: record.supervisor_name || '',
    description: record.description || '',
    employment_type: record.employment_type || '',
    workplace_type: record.workplace_type || '',
    location: record.location || '',
    street_address: record.street_address || '',
    address_region: record.address_region || '',
    postal_code: record.postal_code || '',
    salary_min: record.salary_min != null ? record.salary_min : null,
    salary_max: record.salary_max != null ? record.salary_max : null,
    hide_salary: Boolean(record.hide_salary),
    responsibilities: record.responsibilities || '',
    requirements: record.requirements || '',
    benefits: record.benefits || '',
    published_at: record.published_at ? record.published_at.slice(0, 16) : '',
    expires_at: record.expires_at ? record.expires_at.slice(0, 16) : '',
    application_deadline: record.application_deadline
      ? record.application_deadline.slice(0, 10)
      : '',
    status: record.status,
    hire_type: record.hire_type || 'new_hire',
    replaced_employee_nik: record.replaced_employee_nik || '',
    replaced_employee_name: record.replaced_employee_name || '',
    custom_questions: Array.isArray(record.custom_questions)
      ? JSON.parse(JSON.stringify(record.custom_questions))
      : [],
  })
  supervisorSearch.value = ''
  replacedEmployeeSearch.value = record.replaced_employee_name || ''
  showModal.value = true
}

function closeModal() {
  showModal.value = false
}

let previousBodyOverflow = ''

watch(showModal, (isOpen) => {
  if (typeof document === 'undefined') return
  if (isOpen) {
    previousBodyOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
  } else {
    document.body.style.overflow = previousBodyOverflow
  }
})

onBeforeUnmount(() => {
  if (typeof document !== 'undefined' && showModal.value) {
    document.body.style.overflow = previousBodyOverflow
  }
})

async function handleSubmit() {
  if (isSubmitting.value) return
  isSubmitting.value = true
  message.value = ''
  errorMessage.value = ''

  const payload = {
    ...form,
    custom_questions: (form.custom_questions || []).map((q) => ({
      ...q,
      options:
        typeof q.options === 'string'
          ? q.options
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : Array.isArray(q.options)
            ? q.options
            : [],
    })),
  }

  try {
    if (isEditMode.value) {
      const response = await updateHrVacancy(currentEditId.value, payload)
      message.value = response.data.message || 'Lowongan berhasil diperbarui.'
    } else {
      const response = await createHrVacancy(payload)
      message.value = response.data.message || 'Lowongan berhasil dibuat.'
    }
    closeModal()
    await load()
  } catch (error) {
    errorMessage.value = apiError(error)
  } finally {
    isSubmitting.value = false
  }
}

async function deleteVacancy(record) {
  if (
    !(await askConfirmation({
      title: 'Hapus Lowongan',
      message: `Lowongan "${record.title}" akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`,
      confirmLabel: 'Hapus Lowongan',
      cancelLabel: 'Batal',
      color: 'error',
      variant: 'structured',
      warningTitle: 'Penting',
      warningMessage:
        'Data lowongan yang sudah dihapus tidak dapat dipulihkan kembali. Pastikan lowongan ini memang tidak lagi dibutuhkan.',
    }))
  )
    return
  message.value = ''
  errorMessage.value = ''

  try {
    const response = await deleteHrVacancy(record.id)
    message.value = response.data.message || 'Lowongan berhasil dihapus.'
    await load()
  } catch (error) {
    errorMessage.value = apiError(error)
  }
}

async function closeVacancy(record) {
  if (
    !(await askConfirmation({
      title: 'Tutup Lowongan',
      message: `Lowongan "${record.title}" akan berstatus CLOSED dan tidak lagi tampil atau menerima lamaran dari web career public. Data pelamar yang sudah ada tetap tersimpan.`,
      confirmLabel: 'Tutup Lowongan',
      cancelLabel: 'Batal',
      color: 'warning',
      variant: 'structured',
      warningTitle: 'Penting',
      warningMessage:
        'Lowongan langsung hilang dari web career dan pelamar baru tidak dapat mengirim lamaran. Data kandidat yang sudah masuk tidak akan dihapus.',
    }))
  )
    return
  message.value = ''
  errorMessage.value = ''
  isSubmitting.value = true

  try {
    const response = await updateHrVacancy(record.id, {
      title: record.title,
      division: record.division || '',
      department: record.department || '',
      unit: record.unit || '',
      position: record.position || '',
      supervisor_nik: record.supervisor_nik || '',
      supervisor_name: record.supervisor_name || '',
      description: record.description || '',
      employment_type: record.employment_type || '',
      workplace_type: record.workplace_type || '',
      location: record.location || '',
      responsibilities: record.responsibilities || '',
      requirements: record.requirements || '',
      benefits: record.benefits || '',
      published_at: record.published_at || '',
      expires_at: record.expires_at || '',
      application_deadline: record.application_deadline || '',
      status: 'closed',
    })
    message.value = response.data.message || 'Lowongan berhasil ditutup.'
    await load()
  } catch (error) {
    errorMessage.value = apiError(error)
  } finally {
    isSubmitting.value = false
  }
}

function selectSupervisor(employee) {
  form.supervisor_nik = employee.nik
  form.supervisor_name = employee.name
  supervisorSearch.value = ''
  showSupervisorDropdown.value = false
}

function removeSupervisor() {
  form.supervisor_nik = ''
  form.supervisor_name = ''
}

function onSupervisorBlur() {
  setTimeout(() => {
    showSupervisorDropdown.value = false
  }, 200)
}

function selectReplacedEmployee(employee) {
  form.replaced_employee_nik = employee.nik
  form.replaced_employee_name = employee.name
  replacedEmployeeSearch.value = employee.name
  showReplacedEmployeeDropdown.value = false
}

function removeReplacedEmployee() {
  form.replaced_employee_nik = ''
  form.replaced_employee_name = ''
  replacedEmployeeSearch.value = ''
}

function onReplacedEmployeeBlur() {
  setTimeout(() => {
    showReplacedEmployeeDropdown.value = false
  }, 200)
}


function onDivisionChange() {
  form.department = ''
  form.unit = ''
  form.position = ''
}

function onDepartmentChange() {
  form.unit = ''
  form.position = ''
}

function onUnitChange() {
  form.position = ''
}

function onPositionChange() {
  if (form.position) {
    form.title = form.position
  }
}

const careerSiteUrl = computed(() => {
  const configuredUrl = import.meta.env.VITE_CAREER_SITE_URL
  if (configuredUrl) return configuredUrl.replace(/\/$/, '')

  if (globalThis.location?.port === '5173') {
    return `${globalThis.location.protocol}//${globalThis.location.hostname}:5174`
  }

  return 'https://karir.hompimplay.id'
})

function publicVacancyUrl(record) {
  if (!record?.slug) return ''
  return `${careerSiteUrl.value}/jobs/${encodeURIComponent(record.slug)}`
}

function canSharePublicVacancy(record) {
  return record?.status === 'open' && Boolean(record?.slug)
}

async function copyPublicVacancyLink(record) {
  const url = publicVacancyUrl(record)
  if (!url) return

  message.value = ''
  errorMessage.value = ''

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url)
    } else {
      const textarea = document.createElement('textarea')
      textarea.value = url
      textarea.setAttribute('readonly', '')
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
    }

    copiedPublicLinkId.value = record.id
    message.value = `Link public lowongan "${record.title}" berhasil disalin.`
    setTimeout(() => {
      if (copiedPublicLinkId.value === record.id) copiedPublicLinkId.value = null
    }, 1800)
  } catch (error) {
    errorMessage.value = 'Gagal menyalin link lowongan. Silakan salin manual dari tombol buka link.'
  }
}

function openPublicVacancy(record) {
  const url = publicVacancyUrl(record)
  if (!url) return
  globalThis.open?.(url, '_blank', 'noopener,noreferrer')
}

function formatDate(value) {
  if (!value) return '-'
  const date = new Date(value)
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

function getStatusColor(status) {
  switch (status) {
    case 'open':
      return 'success'
    case 'closed':
      return 'danger'
    default:
      return 'neutral'
  }
}

onMounted(() => {
  load()
  loadMasterOrgs()
})
</script>

<template>
  <section class="ess-page space-y-5">
    <header class="ess-header !mb-0">
      <div>
        <h1 class="ess-title">Manajemen Lowongan Kerja</h1>
        <p class="ess-subtitle">
          Buat, kelola, dan bagikan tautan lowongan pekerjaan yang terbuka di sistem.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <RouterLink :to="{ name: 'hr-recruitment-dashboard' }" class="ess-secondary-btn">
          <UIcon name="i-lucide-chart-no-axes-combined" class="size-4" />
          <span>Dashboard</span>
        </RouterLink>
        <button type="button" class="ess-primary-btn" @click="openCreate">
          <UIcon name="i-lucide-plus" class="size-4" />
          <span>Tambah Lowongan</span>
        </button>
      </div>
    </header>

    <AlertToastBridge :message="message" :error="errorMessage" />

    <!-- KPI Strip -->
    <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <div class="ess-card p-4">
        <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Total Lowongan</p>
        <p class="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
          {{ statusCounts.all }}
        </p>
      </div>
      <div class="ess-card p-4">
        <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Sedang Dibuka</p>
        <p class="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
          {{ statusCounts.open }}
        </p>
      </div>
      <div class="ess-card p-4">
        <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Ditutup</p>
        <p class="mt-1 text-2xl font-bold text-slate-700 dark:text-slate-300">
          {{ statusCounts.closed }}
        </p>
      </div>
      <div class="ess-card p-4">
        <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Draft</p>
        <p class="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
          {{ statusCounts.draft }}
        </p>
      </div>
    </div>

    <!-- Skeleton loader saat pertama kali loading -->
    <template v-if="isLoading">
      <div class="ess-card space-y-3 p-5 animate-pulse">
        <div class="h-5 w-48 rounded bg-slate-200 dark:bg-slate-800" />
        <div class="h-3.5 w-72 rounded bg-slate-100 dark:bg-slate-800/60" />
        <div class="space-y-3 pt-2">
          <div v-for="i in 3" :key="i" class="h-9 rounded-lg bg-slate-100 dark:bg-slate-800/50" />
        </div>
      </div>
      <div class="ess-card space-y-3 p-5 animate-pulse">
        <div class="h-5 w-40 rounded bg-slate-200 dark:bg-slate-800" />
        <div v-for="i in 5" :key="i" class="h-12 rounded-lg bg-slate-100 dark:bg-slate-800/50" />
      </div>
    </template>

    <template v-else>
      <!-- Lowongan Paling Favorit -->
      <article v-if="favorites.length" class="ess-card p-5">
        <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 class="text-base font-bold text-slate-900 dark:text-slate-100">
              Lowongan Paling Favorit
            </h2>
            <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Diurutkan berdasarkan jumlah kandidat yang melamar pada periode berjalan.
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
            <span class="inline-flex items-center gap-1.5">
              <span class="size-2.5 rounded-sm bg-blue-600" />
              Jumlah pelamar
            </span>
            <span class="inline-flex items-center gap-1.5">
              <span class="size-2.5 rounded-sm bg-emerald-600" />
              % lolos ke wawancara HR
            </span>
          </div>
        </div>

        <div class="mt-4 space-y-3">
          <div
            v-for="(fav, index) in favorites"
            :key="fav.id"
            class="grid grid-cols-[28px_1fr_76px] items-center gap-3 sm:grid-cols-[28px_200px_1fr_84px]"
          >
            <span
              class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
              :class="
                index === 0
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              "
            >
              {{ index + 1 }}
            </span>

            <div class="min-w-0">
              <p class="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                {{ fav.title }}
              </p>
              <p class="truncate text-xs text-slate-500 dark:text-slate-400">{{ fav.department }}</p>
            </div>

            <div class="col-span-3 sm:col-span-1">
              <div class="relative h-6 w-full overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
                <div
                  class="flex h-full items-center justify-end rounded-lg bg-blue-600 pr-2.5 transition-all duration-300"
                  :style="{
                    width: `${Math.max(12, favorites[0]?.total_applied ? (fav.total_applied / favorites[0].total_applied) * 100 : 0)}%`,
                  }"
                >
                  <span class="text-xs font-semibold text-white">{{ fav.total_applied }}</span>
                </div>
              </div>
            </div>

            <div class="text-right">
              <span
                class="block text-sm font-bold leading-none"
                :class="
                  fav.percentage >= 60
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : fav.percentage >= 30
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-rose-600 dark:text-rose-400'
                "
              >
                {{ fav.percentage }}%
              </span>
              <span class="mt-0.5 block text-xs text-slate-400">lolos</span>
            </div>
          </div>
        </div>
      </article>

      <!-- Daftar Lowongan -->
      <article class="ess-card overflow-hidden">
        <div class="border-b border-slate-200 p-4 sm:px-5 dark:border-slate-800">
          <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 class="text-base font-bold text-slate-900 dark:text-slate-100">Daftar Lowongan</h2>
              <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Seluruh lowongan pekerjaan yang terdaftar di sistem.
              </p>
            </div>
            <div class="relative w-full sm:w-72">
              <UIcon
                name="i-lucide-search"
                class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
              />
              <input
                v-model="search"
                type="search"
                placeholder="Cari lowongan, unit, atau atasan..."
                class="ess-input pl-9"
              />
            </div>
          </div>

          <div class="mt-4 flex items-center gap-5 overflow-x-auto border-b border-slate-100 text-sm dark:border-slate-800">
            <button
              type="button"
              class="flex items-center gap-1.5 whitespace-nowrap border-b-2 pb-2.5 text-xs font-semibold transition"
              :class="
                statusFilter === 'all'
                  ? 'border-blue-600 text-blue-700 dark:border-blue-400 dark:text-blue-300'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              "
              @click="statusFilter = 'all'"
            >
              <span>Semua</span>
              <span class="text-xs font-normal opacity-75">({{ statusCounts.all }})</span>
            </button>

            <button
              type="button"
              class="flex items-center gap-1.5 whitespace-nowrap border-b-2 pb-2.5 text-xs font-semibold transition"
              :class="
                statusFilter === 'open'
                  ? 'border-blue-600 text-blue-700 dark:border-blue-400 dark:text-blue-300'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              "
              @click="statusFilter = 'open'"
            >
              <span>Open</span>
              <span class="text-xs font-normal opacity-75">({{ statusCounts.open }})</span>
            </button>

            <button
              type="button"
              class="flex items-center gap-1.5 whitespace-nowrap border-b-2 pb-2.5 text-xs font-semibold transition"
              :class="
                statusFilter === 'closed'
                  ? 'border-blue-600 text-blue-700 dark:border-blue-400 dark:text-blue-300'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              "
              @click="statusFilter = 'closed'"
            >
              <span>Closed</span>
              <span class="text-xs font-normal opacity-75">({{ statusCounts.closed }})</span>
            </button>

            <button
              v-if="statusCounts.draft > 0 || statusFilter === 'draft'"
              type="button"
              class="flex items-center gap-1.5 whitespace-nowrap border-b-2 pb-2.5 text-xs font-semibold transition"
              :class="
                statusFilter === 'draft'
                  ? 'border-blue-600 text-blue-700 dark:border-blue-400 dark:text-blue-300'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              "
              @click="statusFilter = 'draft'"
            >
              <span>Draft</span>
              <span class="text-xs font-normal opacity-75">({{ statusCounts.draft }})</span>
            </button>
          </div>
        </div>

        <!-- Mobile Card List -->
        <div class="divide-y divide-slate-100 lg:hidden dark:divide-slate-800">
          <div v-for="record in filteredRecords" :key="`m-${record.id}`" class="space-y-2.5 p-4">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <p class="font-semibold text-slate-900 dark:text-slate-100">{{ record.title }}</p>
                <p class="text-xs text-slate-500 dark:text-slate-400">
                  {{ [record.division, record.department, record.unit].filter(Boolean).join(' / ') || '-' }}
                </p>
              </div>
              <UBadge :color="getStatusColor(record.status)" variant="soft" class="shrink-0 capitalize">
                {{ record.status === 'open' ? 'Open' : record.status === 'closed' ? 'Closed' : record.status }}
              </UBadge>
            </div>

            <div class="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>{{ record.candidates_count ?? 0 }} kandidat</span>
              <span>•</span>
              <span>{{ formatDate(record.created_at) }}</span>
              <span
                v-if="record.hire_type === 'replacement'"
                class="rounded bg-amber-50 px-1.5 py-0.5 font-medium text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
              >
                Replacement
              </span>
              <span
                v-else
                class="rounded bg-blue-50 px-1.5 py-0.5 font-medium text-blue-700 dark:bg-blue-500/15 dark:text-blue-300"
              >
                New Hire
              </span>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div v-if="canSharePublicVacancy(record)" class="flex items-center gap-1.5">
                <button
                  type="button"
                  class="ess-secondary-btn py-1 text-xs"
                  @click.stop="copyPublicVacancyLink(record)"
                >
                  <UIcon :name="copiedPublicLinkId === record.id ? 'i-lucide-check' : 'i-lucide-copy'" class="size-3.5" />
                  <span>{{ copiedPublicLinkId === record.id ? 'Disalin' : 'Salin Link' }}</span>
                </button>
                <button
                  type="button"
                  class="ess-secondary-btn px-2 py-1 text-xs"
                  title="Buka halaman public"
                  @click.stop="openPublicVacancy(record)"
                >
                  <UIcon name="i-lucide-external-link" class="size-3.5" />
                </button>
              </div>
              <span v-else class="text-xs text-slate-400">Tidak tampil public</span>

              <div class="flex items-center gap-1.5">
                <button type="button" class="ess-secondary-btn px-2.5 py-1 text-xs" @click="openEdit(record)">
                  Edit
                </button>
                <button
                  v-if="!record.candidates_count"
                  type="button"
                  class="ess-secondary-btn px-2.5 py-1 text-xs text-rose-600"
                  @click="deleteVacancy(record)"
                >
                  Hapus
                </button>
                <button
                  v-else-if="record.status !== 'closed'"
                  type="button"
                  class="ess-secondary-btn px-2.5 py-1 text-xs text-amber-600"
                  @click="closeVacancy(record)"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
          <p v-if="!filteredRecords.length" class="p-8 text-center text-sm text-slate-500">
            Tidak ada lowongan ditemukan.
          </p>
        </div>

        <!-- Desktop Table -->
        <div class="hidden overflow-x-auto lg:block">
          <table class="w-full text-left text-sm">
            <thead>
              <tr class="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-800/30 dark:text-slate-400">
                <th class="px-4 py-3">Lowongan</th>
                <th class="px-4 py-3">Unit</th>
                <th class="px-4 py-3">Status</th>
                <th class="px-4 py-3">Kandidat</th>
                <th class="px-4 py-3">Dibuat</th>
                <th class="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
              <tr
                v-for="record in filteredRecords"
                :key="record.id"
                class="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
              >
                <td class="px-4 py-3.5">
                  <p class="font-semibold text-slate-900 dark:text-slate-100">{{ record.title }}</p>
                  <div class="mt-1 flex flex-wrap items-center gap-1.5">
                    <span
                      v-if="record.hire_type === 'replacement'"
                      class="inline-flex items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 text-xs font-medium text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                      :title="record.replaced_employee_name ? `Menggantikan: ${record.replaced_employee_name}` : 'Replacement'"
                    >
                      <UIcon name="i-lucide-user-round-x" class="size-3" />
                      Replacement{{ record.replaced_employee_name ? `: ${record.replaced_employee_name}` : '' }}
                    </span>
                    <span
                      v-else
                      class="inline-flex items-center gap-1 rounded bg-blue-50 px-1.5 py-0.5 text-xs font-medium text-blue-700 dark:bg-blue-500/15 dark:text-blue-300"
                    >
                      <UIcon name="i-lucide-user-plus" class="size-3" />
                      New Hire
                    </span>
                  </div>
                  <div class="mt-2 flex items-center gap-1.5 text-xs">
                    <template v-if="canSharePublicVacancy(record)">
                      <a
                        :href="publicVacancyUrl(record)"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="inline-flex max-w-[220px] items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 font-medium text-blue-700 hover:underline dark:bg-blue-500/15 dark:text-blue-300"
                        :title="publicVacancyUrl(record)"
                      >
                        <UIcon name="i-lucide-link" class="size-3 shrink-0" />
                        <span class="truncate">/jobs/{{ record.slug }}</span>
                      </a>
                      <button
                        type="button"
                        class="inline-flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 text-slate-500 transition hover:border-blue-300 hover:text-blue-600 dark:border-slate-700 dark:text-slate-400"
                        :title="copiedPublicLinkId === record.id ? 'Link sudah disalin' : 'Salin link public'"
                        @click.stop="copyPublicVacancyLink(record)"
                      >
                        <UIcon
                          :name="copiedPublicLinkId === record.id ? 'i-lucide-check' : 'i-lucide-copy'"
                          class="size-3.5"
                        />
                      </button>
                      <button
                        type="button"
                        class="inline-flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 text-slate-500 transition hover:border-blue-300 hover:text-blue-600 dark:border-slate-700 dark:text-slate-400"
                        title="Buka halaman public"
                        @click.stop="openPublicVacancy(record)"
                      >
                        <UIcon name="i-lucide-external-link" class="size-3.5" />
                      </button>
                    </template>
                    <span
                      v-else
                      class="inline-flex items-center gap-1 text-slate-400"
                      title="Link public hanya aktif untuk lowongan berstatus Open"
                    >
                      <UIcon name="i-lucide-lock" class="size-3" />
                      Tidak tampil public
                    </span>
                  </div>
                </td>

                <td class="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                  <div
                    class="max-w-[240px] truncate"
                    :title="[record.division, record.department, record.unit].filter(Boolean).join(' / ')"
                  >
                    {{ [record.division, record.department, record.unit].filter(Boolean).join(' / ') || '-' }}
                  </div>
                </td>

                <td class="px-4 py-3.5 whitespace-nowrap">
                  <UBadge :color="getStatusColor(record.status)" variant="soft" class="capitalize">
                    {{ record.status === 'open' ? 'Open' : record.status === 'closed' ? 'Closed' : record.status }}
                  </UBadge>
                </td>

                <td class="px-4 py-3.5 font-medium text-slate-800 whitespace-nowrap dark:text-slate-200">
                  {{ record.candidates_count ?? 0 }} kandidat
                </td>

                <td class="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap dark:text-slate-400">
                  {{ formatDate(record.created_at) }}
                </td>

                <td class="px-4 py-3.5 text-right whitespace-nowrap">
                  <div class="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      class="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-blue-300 hover:text-blue-600 dark:border-slate-700 dark:text-slate-300"
                      title="Edit Lowongan"
                      @click="openEdit(record)"
                    >
                      <UIcon name="i-lucide-pencil" class="size-4" />
                    </button>
                    <button
                      v-if="!record.candidates_count"
                      type="button"
                      class="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-rose-300 hover:text-rose-600 dark:border-slate-700 dark:text-slate-300"
                      title="Hapus Lowongan"
                      @click="deleteVacancy(record)"
                    >
                      <UIcon name="i-lucide-trash-2" class="size-4" />
                    </button>
                    <button
                      v-else-if="record.status !== 'closed'"
                      type="button"
                      class="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-amber-300 hover:text-amber-600 dark:border-slate-700 dark:text-slate-300"
                      title="Tutup Lowongan"
                      @click="closeVacancy(record)"
                    >
                      <UIcon name="i-lucide-ban" class="size-4" />
                    </button>
                  </div>
                </td>
              </tr>
              <tr v-if="!filteredRecords.length">
                <td colspan="6" class="p-8 text-center text-sm text-slate-500">
                  Tidak ada lowongan ditemukan.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </article>
    </template>

    <!-- Modal Tambah/Edit Lowongan -->
    <div v-if="showModal" class="ess-modal-backdrop" role="dialog" aria-modal="true">
      <button
        type="button"
        class="absolute inset-0"
        aria-label="Tutup modal"
        @click="closeModal"
      />
      <div class="ess-modal-panel relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden">
        <div class="ess-modal-header items-start">
          <div>
            <h3 class="text-base font-bold text-slate-900 dark:text-slate-100">
              {{ isEditMode ? 'Edit Lowongan Kerja' : 'Tambah Lowongan Baru' }}
            </h3>
            <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Isi detail divisi, departemen, unit, jabatan dan atasan langsung.
            </p>
          </div>
          <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-x" @click="closeModal" />
        </div>

        <form class="flex min-h-0 flex-1 flex-col overflow-hidden" @submit.prevent="handleSubmit">
          <div class="ess-modal-body space-y-4">
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <!-- KOLOM KIRI: Organisasi, Posisi & Atasan -->
            <div class="space-y-4">
              <!-- Kelompok Struktur Organisasi Cascading -->
              <div class="rounded-xl border border-dashed border-default bg-muted/10 p-4 space-y-4">
                <div class="flex items-center justify-between">
                  <p class="text-[10px] font-semibold text-primary uppercase tracking-wider">
                    Struktur Organisasi
                  </p>
                  <span class="text-[10px] text-muted">* Wajib diisi</span>
                </div>

                <!-- Breadcrumb Chip visual -->
                <div v-if="form.division || form.department || form.unit || form.position"
                  class="flex flex-wrap gap-1 text-[10px]">
                  <span v-if="form.division"
                    class="px-1.5 py-0.5 rounded bg-default border border-default text-highlighted truncate max-w-[120px]">{{
                      form.division }}</span>
                  <span v-if="form.department" class="text-muted/50 flex items-center gap-0.5">❯
                    <span
                      class="px-1.5 py-0.5 rounded bg-default border border-default text-highlighted truncate max-w-[120px]">{{
                        form.department }}</span></span>
                  <span v-if="form.unit" class="text-muted/50 flex items-center gap-0.5">❯
                    <span
                      class="px-1.5 py-0.5 rounded bg-default border border-default text-highlighted truncate max-w-[120px]">{{
                        form.unit }}</span></span>
                  <span v-if="form.position" class="text-muted/50 flex items-center gap-0.5">❯
                    <span
                      class="px-1.5 py-0.5 rounded bg-default border border-default text-highlighted truncate max-w-[120px]">{{
                        form.position }}</span></span>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <!-- Divisi -->
                  <div>
                    <label class="mb-1 block text-xs font-semibold text-muted">Divisi <span
                        class="text-danger">*</span></label>
                    <select v-model="form.division" required :class="formControlClass" @change="onDivisionChange">
                      <option value="">Pilih Divisi</option>
                      <option v-for="name in divisionOptions" :key="name" :value="name">
                        {{ name }}
                      </option>
                    </select>
                  </div>

                  <!-- Departemen -->
                  <div>
                    <label class="mb-1 block text-xs font-semibold text-muted">Departemen <span
                        class="text-danger">*</span></label>
                    <select v-model="form.department" required :disabled="!form.division" :class="formControlClass"
                      @change="onDepartmentChange">
                      <option value="">Pilih Departemen</option>
                      <option v-for="name in departmentOptions" :key="name" :value="name">
                        {{ name }}
                      </option>
                    </select>
                  </div>

                  <!-- Unit -->
                  <div>
                    <label class="mb-1 block text-xs font-semibold text-muted">Unit</label>
                    <select v-model="form.unit" :disabled="!form.department" :class="formControlClass"
                      @change="onUnitChange">
                      <option value="">Pilih Unit</option>
                      <option v-for="name in unitOptions" :key="name" :value="name">{{ name }}</option>
                    </select>
                  </div>

                  <!-- Jabatan -->
                  <div>
                    <label class="mb-1 block text-xs font-semibold text-muted">Jabatan / Posisi</label>
                    <select v-model="form.position" :disabled="!form.department" :class="formControlClass"
                      @change="onPositionChange">
                      <option value="">Pilih Jabatan</option>
                      <option v-for="name in positionOptions" :key="name" :value="name">
                        {{ name }}
                      </option>
                    </select>
                  </div>
                </div>
              </div>


              <!-- Tipe Lowongan -->
              <div>
                <label class="mb-2 block text-xs font-semibold text-muted">Tipe Lowongan <span
                    class="text-danger">*</span></label>
                <div class="grid grid-cols-2 gap-2">
                  <button type="button"
                    class="flex items-center gap-2.5 rounded-xl border-2 px-4 py-3 text-left transition-all" :class="form.hire_type === 'new_hire'
                      ? 'border-primary bg-primary/5 text-primary'
                      : 'border-default bg-default text-muted hover:border-default/70 hover:text-highlighted'"
                    @click="form.hire_type = 'new_hire'; removeReplacedEmployee()">
                    <div class="flex size-8 shrink-0 items-center justify-center rounded-lg"
                      :class="form.hire_type === 'new_hire' ? 'bg-primary/10' : 'bg-muted/10'">
                      <UIcon name="i-lucide-user-plus" class="size-4" />
                    </div>
                    <div class="min-w-0">
                      <p class="text-xs font-semibold leading-tight">New Hire</p>
                      <p class="text-[10px] leading-tight opacity-70 mt-0.5">Rekrut karyawan baru</p>
                    </div>
                  </button>
                  <button type="button"
                    class="flex items-center gap-2.5 rounded-xl border-2 px-4 py-3 text-left transition-all" :class="form.hire_type === 'replacement'
                      ? 'border-amber-500 bg-amber-500/5 text-amber-600 dark:text-amber-400'
                      : 'border-default bg-default text-muted hover:border-default/70 hover:text-highlighted'"
                    @click="form.hire_type = 'replacement'">
                    <div class="flex size-8 shrink-0 items-center justify-center rounded-lg"
                      :class="form.hire_type === 'replacement' ? 'bg-amber-500/10' : 'bg-muted/10'">
                      <UIcon name="i-lucide-user-round-x" class="size-4" />
                    </div>
                    <div class="min-w-0">
                      <p class="text-xs font-semibold leading-tight">Replacement</p>
                      <p class="text-[10px] leading-tight opacity-70 mt-0.5">Menggantikan karyawan</p>
                    </div>
                  </button>
                </div>
              </div>

              <!-- Karyawan yang digantikan (hanya muncul jika replacement) -->
              <div v-if="form.hire_type === 'replacement'" class="relative">
                <label class="mb-1 block text-xs font-semibold text-muted">
                  Karyawan yang Digantikan <span class="text-danger">*</span>
                </label>

                <!-- Selected state -->
                <div v-if="form.replaced_employee_nik"
                  class="flex items-center justify-between rounded-xl border border-amber-400/50 bg-amber-50 dark:bg-amber-900/10 px-3 py-2">
                  <div class="flex items-center gap-2.5">
                    <div
                      class="flex size-8 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 font-bold text-[10px] shrink-0">
                      {{form.replaced_employee_name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase()}}
                    </div>
                    <div>
                      <p class="text-sm font-semibold text-highlighted">{{ form.replaced_employee_name }}</p>
                      <p class="text-[10px] text-muted">NIK: {{ form.replaced_employee_nik }}</p>
                    </div>
                  </div>
                  <button type="button" @click="removeReplacedEmployee"
                    class="size-6 flex items-center justify-center rounded-full hover:bg-muted/10 text-muted hover:text-highlighted transition-colors">
                    <UIcon name="i-lucide-x" class="size-3.5" />
                  </button>
                </div>

                <!-- Search state -->
                <div v-else>
                  <div class="flex items-center gap-1.5 bg-default border border-default rounded-md px-2.5 py-1.5">
                    <UIcon name="i-lucide-search" class="size-4 text-muted" />
                    <input v-model="replacedEmployeeSearch" placeholder="Cari nama karyawan atau NIK..."
                      class="w-full bg-transparent border-0 text-sm outline-none text-highlighted"
                      @focus="showReplacedEmployeeDropdown = true" @blur="onReplacedEmployeeBlur" />
                  </div>
                  <div v-if="showReplacedEmployeeDropdown && replacedEmployeeSearch.trim()"
                    class="absolute z-20 w-full mt-1 max-h-48 overflow-y-auto rounded-md border border-default bg-default shadow-lg">
                    <button v-for="employee in replacedEmployeeSuggestions" :key="employee.nik" type="button"
                      class="flex w-full items-center gap-3 px-3 py-2 text-left text-xs text-highlighted hover:bg-muted/10"
                      @click="selectReplacedEmployee(employee)">
                      <div
                        class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/30 font-bold text-amber-700 dark:text-amber-400 text-[9px]">
                        {{employee.name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase()}}
                      </div>
                      <div class="flex flex-col min-w-0">
                        <span class="font-semibold truncate">{{ employee.name }}</span>
                        <span class="text-[9px] text-muted">{{ employee.position || 'Staf' }} • NIK: {{ employee.nik
                        }}</span>
                      </div>
                    </button>
                    <p v-if="!replacedEmployeeSuggestions.length" class="px-3 py-2 text-xs text-muted">
                      Karyawan tidak ditemukan.
                    </p>
                  </div>
                </div>
              </div>

              <!-- Nama Lowongan & Status Lowongan -->
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label class="mb-1 block text-xs font-semibold text-muted">Nama Lowongan / Posisi <span
                      class="text-danger">*</span></label>
                  <input v-model="form.title" required placeholder="Masukkan nama lowongan secara spesifik"
                    :class="formControlClass" />
                </div>
                <div>
                  <label class="mb-1 block text-xs font-semibold text-muted">Status Lowongan</label>
                  <select v-model="form.status" :class="formControlClass">
                    <option value="draft">Draft</option>
                    <option value="open">Open (Aktif)</option>
                    <option value="closed">Closed (Ditutup)</option>
                  </select>
                </div>
              </div>


              <!-- Atasan Langsung Search-Select -->
              <div class="relative">
                <label class="mb-1 block text-xs font-semibold text-muted">Atasan Langsung</label>
                <div class="flex items-center gap-1 bg-default border border-default rounded-md px-2.5 py-1">
                  <UIcon name="i-lucide-search" class="size-4 text-muted" />
                  <input v-model="supervisorSearch" placeholder="Cari nama karyawan atau NIK..."
                    class="w-full bg-transparent border-0 text-sm outline-none text-highlighted"
                    @focus="showSupervisorDropdown = true" @blur="onSupervisorBlur" />
                </div>

                <!-- Suggestions list -->
                <div v-if="showSupervisorDropdown && supervisorSearch.trim()"
                  class="absolute z-10 w-full mt-1 max-h-48 overflow-y-auto rounded-md border border-default bg-default shadow-lg">
                  <button v-for="employee in supervisorSuggestions" :key="employee.nik" type="button"
                    class="flex w-full items-center gap-3 px-3 py-2 text-left text-xs text-highlighted hover:bg-muted/10"
                    @click="selectSupervisor(employee)">
                    <div
                      class="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 font-bold text-primary text-[9px]">
                      {{
                        employee.name
                          .split(' ')
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join('')
                          .toUpperCase()
                      }}
                    </div>
                    <div class="flex flex-col min-w-0">
                      <span class="font-semibold truncate">{{ employee.name }}</span>
                      <span class="text-[9px] text-muted">{{ employee.position || 'Staf' }} • NIK: {{ employee.nik
                      }}</span>
                    </div>
                  </button>
                  <div v-if="!supervisorSuggestions.length" class="p-3 text-center text-muted text-xs">
                    Karyawan aktif tidak ditemukan
                  </div>
                </div>

                <!-- Preview Card Atasan Langsung -->
                <div v-if="form.supervisor_nik"
                  class="mt-2 flex items-center justify-between p-2 rounded-lg border border-default bg-muted/10">
                  <div class="flex items-center gap-3">
                    <div
                      class="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                      {{
                        form.supervisor_name
                          .split(' ')
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join('')
                          .toUpperCase()
                      }}
                    </div>
                    <div class="flex flex-col">
                      <span class="text-xs font-semibold text-highlighted">{{
                        form.supervisor_name
                      }}</span>
                      <span class="text-[9px] text-muted">Atasan Langsung • NIK: {{ form.supervisor_nik }}</span>
                    </div>
                  </div>
                  <UButton color="danger" variant="ghost" size="xs" icon="i-lucide-trash-2" @click="removeSupervisor" />
                </div>
              </div>

              <!-- Informasi Career Public -->
              <div class="rounded-xl border border-dashed border-default bg-muted/10 p-4 space-y-4">
                <p class="text-[10px] font-semibold text-primary uppercase tracking-wider">
                  Informasi Lowongan
                </p>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label class="mb-1 block text-xs font-semibold text-muted">Tipe Pekerjaan</label>
                    <select v-model="form.employment_type" :class="formControlClass">
                      <option value="">Pilih tipe</option>
                      <option value="full_time">Penuh Waktu</option>
                      <option value="part_time">Paruh Waktu</option>
                      <option value="contract">Kontrak</option>
                      <option value="internship">Magang</option>
                    </select>

                  </div>
                  <div>
                    <label class="mb-1 block text-xs font-semibold text-muted">Sistem Kerja</label>
                    <select v-model="form.workplace_type" :class="formControlClass">
                      <option value="">Pilih sistem</option>
                      <option value="onsite">On-site</option>
                      <option value="hybrid">Hybrid</option>
                      <option value="remote">Remote</option>
                    </select>
                  </div>
                  <div>
                    <label class="mb-1 block text-xs font-semibold text-muted">Lokasi Kerja</label><input
                      v-model="form.location" maxlength="150" placeholder="Contoh: Jakarta Selatan"
                      :class="formControlClass" />
                  </div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label class="mb-1 block text-xs font-semibold text-muted">Mulai Tayang</label><input
                      v-model="form.published_at" type="datetime-local" :class="formControlClass" />
                  </div>
                  <div>
                    <label class="mb-1 block text-xs font-semibold text-muted">Berhenti Tayang</label><input
                      v-model="form.expires_at" type="datetime-local" :class="formControlClass" />
                  </div>
                  <div>
                    <label class="mb-1 block text-xs font-semibold text-muted">Batas Lamaran</label><input
                      v-model="form.application_deadline" type="date" :class="formControlClass" />
                  </div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-default/50 pt-3">
                  <div>
                    <label class="mb-1 block text-xs font-semibold text-muted">Alamat Jalan (SEO Google)</label>
                    <input v-model="form.street_address" placeholder="Contoh: Jl. Soekarno Hatta No. 123" :class="formControlClass" />
                  </div>
                  <div>
                    <label class="mb-1 block text-xs font-semibold text-muted">Provinsi / Region (SEO)</label>
                    <input v-model="form.address_region" placeholder="Contoh: Jawa Barat" :class="formControlClass" />
                  </div>
                  <div>
                    <label class="mb-1 block text-xs font-semibold text-muted">Kode Pos (SEO)</label>
                    <input v-model="form.postal_code" placeholder="Contoh: 40235" :class="formControlClass" />
                  </div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-default/50 pt-3">
                  <div>
                    <label class="mb-1 block text-xs font-semibold text-muted">Gaji Min (Rp/bulan)</label>
                    <input v-model.number="form.salary_min" type="number" min="0" placeholder="Contoh: 4000000" :class="formControlClass" />
                  </div>
                  <div>
                    <label class="mb-1 block text-xs font-semibold text-muted">Gaji Max (Rp/bulan)</label>
                    <input v-model.number="form.salary_max" type="number" min="0" placeholder="Contoh: 7000000" :class="formControlClass" />
                  </div>
                  <div class="flex items-center pt-5">
                    <label class="flex items-center gap-2 cursor-pointer text-xs font-semibold text-muted">
                      <input v-model="form.hide_salary" type="checkbox" class="rounded border-default text-primary focus:ring-primary" />
                      <span>Sembunyikan Gaji di Publik</span>
                    </label>
                  </div>
                </div>
              </div>
            </div>


            <!-- KOLOM KANAN: Kualifikasi & Benefit -->
            <div class="space-y-4">

              <!-- Deskripsi, Kualifikasi & Benefit -->
              <div class="space-y-3">
                <div>
                  <label class="mb-1 block text-xs font-semibold text-muted">Deskripsi Lowongan</label><textarea
                    v-model="form.description" rows="3" placeholder="Gambaran umum mengenai posisi dan peran lowongan ini"
                    :class="formControlClass"></textarea>
                </div>
                <div>
                  <label class="mb-1 block text-xs font-semibold text-muted">Kualifikasi</label><textarea
                    v-model="form.requirements" rows="3" placeholder="Satu poin per baris"
                    :class="formControlClass"></textarea>
                </div>
                <div>
                  <label class="mb-1 block text-xs font-semibold text-muted">Benefit</label><textarea
                    v-model="form.benefits" rows="3" placeholder="Satu poin per baris"
                    :class="formControlClass"></textarea>
                </div>
              </div>
              <!-- Tanggung Jawab -->
              <div class="space-y-3">
                <div>
                  <label class="mb-1 block text-xs font-semibold text-muted">Tanggung Jawab</label><textarea
                    v-model="form.responsibilities" rows="3" placeholder="Satu poin per baris"
                    :class="formControlClass"></textarea>
                </div>
              </div>

              <!-- Pertanyaan Tambahan (Screening Questions) -->
              <div class="space-y-3 border-t border-default pt-4">
                <div class="flex items-center justify-between gap-3">
                  <div class="min-w-0">
                    <h4 class="text-xs font-bold text-main">Pertanyaan Tambahan Lowongan (Screening Questions)</h4>
                    <p class="text-[0.7rem] text-muted">Pertanyaan khusus yang diisi kandidat saat melamar lowongan ini.</p>
                  </div>
                  <UButton type="button" size="xs" color="primary" variant="soft" icon="i-heroicons-plus" label="Tambah Pertanyaan" class="shrink-0" @click="addCustomQuestion" />
                </div>

                <div v-if="!form.custom_questions || !form.custom_questions.length" class="rounded-lg border border-dashed border-default p-3 text-center text-xs text-muted">
                  Belum ada pertanyaan tambahan khusus. Dua pertanyaan default (Pengalaman & Bekerja di Bandung) akan selalu otomatis ditampilkan.
                </div>

                <div v-for="(q, index) in form.custom_questions" :key="q.id || index" class="rounded-lg border border-default p-3 bg-subtle space-y-2">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-bold text-main">Pertanyaan #{{ index + 1 }}</span>
                    <UButton type="button" size="xs" color="red" variant="ghost" icon="i-heroicons-trash" label="Hapus" @click="removeCustomQuestion(index)" />
                  </div>
                  <div>
                    <label class="mb-1 block text-[0.7rem] font-semibold text-muted">Teks Pertanyaan</label>
                    <input v-model="q.question" type="text" placeholder="Contoh: Apakah Anda memiliki SIM A/C aktif?" :class="formControlClass" />
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label class="mb-1 block text-[0.7rem] font-semibold text-muted">Tipe Input</label>
                      <select v-model="q.type" :class="formControlClass">
                        <option value="text">Teks Isian Pendek</option>
                        <option value="textarea">Teks Isian Panjang (Textarea)</option>
                        <option value="select">Pilihan Dropdown (Select)</option>
                      </select>
                    </div>
                    <div class="flex items-center pt-4">
                      <label class="inline-flex items-center gap-2 text-xs font-medium text-main cursor-pointer">
                        <input v-model="q.required" type="checkbox" class="rounded border-default text-primary focus:ring-primary" />
                        Wajib Diisi oleh Kandidat
                      </label>
                    </div>
                  </div>
                  <div v-if="q.type === 'select'">
                    <label class="mb-1 block text-[0.7rem] font-semibold text-muted">Opsi Pilihan (pisahkan dengan koma)</label>
                    <input :value="Array.isArray(q.options) ? q.options.join(', ') : q.options" @input="q.options = $event.target.value" type="text" placeholder="Contoh: Ya, Tidak, Lainnya" :class="formControlClass" />
                  </div>
                </div>
              </div>
            </div>
          </div>
          </div>

          <!-- Footer -->
          <div class="flex shrink-0 justify-end gap-2 border-t border-slate-200 px-5 py-4 dark:border-slate-800">
            <UButton type="button" label="Batal" color="neutral" variant="ghost" @click="closeModal" />
            <UButton type="submit" :label="isEditMode ? 'Simpan Perubahan' : 'Buat Lowongan'" :loading="isSubmitting" />
          </div>
        </form>
      </div>
    </div>
  </section>
</template>
