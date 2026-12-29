<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import AttendanceScanEvidenceModal from '../components/AttendanceScanEvidenceModal.vue'
import StatCard from '../components/StatCard.vue'
import { getHrDashboard } from '../services/hrService'
import { getStaffDashboard, sendAbsenceCancellationNotification } from '../services/staffService'
import { useAuthStore } from '../stores/auth'
import { apiError, formatDate, statusColor, statusLabel } from '../utils/formatters'

const auth = useAuthStore()
const isStaff = computed(() => auth.user?.level === 3)
const isHr = computed(() => auth.user?.level === 2)
const dashboard = ref(null)
const hrDashboard = ref(null)
const loading = ref(false)
const message = ref('')
const errorMessage = ref('')
const selectedAttendanceDepartment = ref(null)
const attendanceSearch = ref('')
const selectedDailyStatus = ref(null)
const dailyStatusSearch = ref('')
const selectedSubordinateAction = ref(null)
const actingSubordinateAction = ref('')
const evidenceModal = reactive({
  open: false,
  employee: null,
  date: '',
  scanInMeta: null,
  scanOutMeta: null,
  initialTab: 'in',
})

function hasScanEvidence(meta) {
  return Boolean(meta && (meta.is_selfie || meta.has_location || meta.has_photo))
}

function formatDistanceShort(meters) {
  if (meters === null || meters === undefined || Number.isNaN(Number(meters))) return ''
  const numeric = Number(meters)
  if (numeric >= 1000) {
    return `${(numeric / 1000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} km`
  }
  return `${Math.round(numeric).toLocaleString('id-ID')} m`
}

function openSubordinateEvidence(employee, initialTab = 'in') {
  if (!employee) return
  evidenceModal.employee = {
    nik: employee.nik,
    name: employee.name,
    department: employee.department,
    position: employee.position,
  }
  evidenceModal.date = dashboard.value?.as_of_date || new Date().toISOString().slice(0, 10)
  evidenceModal.scanInMeta = employee.scan_in_meta || null
  evidenceModal.scanOutMeta = employee.scan_out_meta || null
  evidenceModal.initialTab = initialTab
  evidenceModal.open = true
}

const adminStatistics = [
  {
    title: 'Total Karyawan',
    value: '125',
    description: 'Karyawan aktif saat ini',
    badge: 'Aktif',
    color: 'primary',
  },
  {
    title: 'Hadir Hari Ini',
    value: '98',
    description: 'Data absensi sudah masuk',
    badge: '78%',
    color: 'success',
  },
  {
    title: 'Cuti Aktif',
    value: '7',
    description: 'Sedang dalam masa cuti',
    badge: 'Cuti',
    color: 'warning',
  },
  {
    title: 'Payroll',
    value: 'Ready',
    description: 'Periode bulan ini siap diproses',
    badge: 'Mei',
    color: 'info',
  },
]

const staffStatistics = computed(() => {
  if (!dashboard.value) {
    return []
  }

  const summary = dashboard.value.summary
  const period = dashboard.value.attendance_period

  return [
    {
      title: 'Kehadiran Periode Ini',
      value: summary.attendance_days,
      description: `${formatDate(period.start)} - ${formatDate(period.end)}`,
      badge: 'Hadir',
      color: 'success',
      to: '/staff/attendance',
    },
    {
      title: 'Saldo Cuti',
      value: summary.leave_balance,
      description: 'Saldo cuti yang masih tersedia',
      badge: 'Cuti',
      color: 'warning',
      to: '/staff/leave',
    },
    {
      title: 'Saldo PH',
      value: summary.public_holiday_balance,
      description: 'Public Holiday dapat diajukan',
      badge: 'PH',
      color: 'info',
      to: '/staff/public-holiday',
    },
    {
      title: 'Saldo EO',
      value: summary.extra_off_balance,
      description: 'Extra Off dapat diajukan kapanpun',
      badge: 'EO',
      color: 'success',
      to: '/staff/extra-off',
    },
  ]
})

const staffEmployeeName = computed(
  () => dashboard.value?.employee?.name || auth.user?.name || 'Karyawan',
)
const staffEmployeeInitials = computed(() => {
  const words = staffEmployeeName.value.trim().split(/\s+/).filter(Boolean)

  return (
    words
      .slice(0, 2)
      .map((word) => word.charAt(0))
      .join('')
      .toUpperCase() || 'K'
  )
})
const staffTodayAttendance = computed(() => {
  const today = dashboard.value?.as_of_date

  return dashboard.value?.weekly_attendance?.days?.find((day) => day.date === today) || null
})
const staffTodayDateLabel = computed(() => {
  const date = dashboard.value?.as_of_date ? new Date(dashboard.value.as_of_date) : new Date()

  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
})
const staffTodayStatus = computed(() => {
  const status = staffTodayAttendance.value?.status

  return status ? weeklyAttendanceLabel(status) : 'Belum Absen'
})
const staffQuickActions = computed(() => [
  ...(auth.user?.allow_mobile_attendance ? [{
    label: 'Absen Self',
    icon: 'i-lucide-camera',
    to: '/staff/self-attendance',
    color: 'primary',
  }] : []),
  {
    label: 'Absensi',
    icon: 'i-lucide-fingerprint',
    to: '/staff/attendance',
    color: 'primary',
  },
  {
    label: 'Cuti',
    icon: 'i-lucide-calendar-days',
    to: '/staff/leave',
    color: 'warning',
  },
  {
    label: 'PH',
    icon: 'i-lucide-shield-check',
    to: '/staff/public-holiday',
    color: 'info',
  },
  {
    label: 'EO',
    icon: 'i-lucide-calendar-plus',
    to: '/staff/extra-off',
    color: 'success',
  },
  {
    label: 'Izin',
    icon: 'i-lucide-file-text',
    to: '/staff/permission',
    color: 'neutral',
  },
  {
    label: 'Profil',
    icon: 'i-lucide-user-round',
    to: '/staff/profile',
    color: 'primary',
  },
])

const hrPrimaryStatistics = computed(() => {
  if (!hrDashboard.value) {
    return []
  }

  const summary = hrDashboard.value.summary
  const attendance = hrDashboard.value.attendance

  return [
    {
      title: 'Karyawan Aktif',
      value: summary.active_employees,
      description: 'Karyawan dengan status aktif saat ini',
      badge: 'Aktif',
      color: 'primary',
      to: { name: 'employees', query: { status: 'AKTIF' } },
    },
    {
      title: 'Kontrak Akan Habis',
      value: summary.expiring_contracts,
      description: 'Kontrak berakhir dalam 60 hari ke depan',
      badge: 'Kontrak',
      color: 'warning',
      to: { name: 'hr-contracts', query: { status: 'expiring_60_days' } },
    },
    {
      title: 'Hadir Hari Ini',
      value: summary.attendance_today,
      description: 'Karyawan terhubung yang melakukan scan hari ini',
      badge: attendance.unmapped_pin_count ? `${attendance.unmapped_pin_count} belum map` : 'Hadir',
      color: attendance.unmapped_pin_count ? 'warning' : 'success',
      to: {
        name: 'attendance',
        query: { start_date: hrDashboard.value.as_of_date, end_date: hrDashboard.value.as_of_date },
      },
    },
    {
      title: 'PH Hari Ini',
      value: summary.public_holiday_today,
      description: 'Pengambilan PH disetujui HR',
      badge: 'PH',
      color: 'info',
      clickable: true,
      modalType: 'ph',
    },
    {
      title: 'Cuti Hari Ini',
      value: summary.leave_today,
      description: 'Cuti yang telah disetujui HR',
      badge: 'Cuti',
      color: 'warning',
      clickable: true,
      modalType: 'leave',
    },
    {
      title: 'Izin Hari Ini',
      value: summary.permission_today,
      description: 'Izin yang telah disetujui HR',
      badge: 'Izin',
      color: 'neutral',
      clickable: true,
      modalType: 'permission',
    },
    {
      title: 'Sakit Hari Ini',
      value: summary.sick_today,
      description: 'Sakit yang telah disetujui HR',
      badge: 'Sakit',
      color: 'error',
      clickable: true,
      modalType: 'sick',
    },
  ]
})

const statistics = computed(() => {
  if (isStaff.value) {
    return staffStatistics.value
  }

  return adminStatistics
})

const displayedAttendanceEmployees = computed(() => {
  const keyword = attendanceSearch.value.trim().toLowerCase()
  const employees = selectedAttendanceDepartment.value?.employees || []

  return employees.filter((employee) => matchesEmployeeSearch(employee, keyword))
})

const dailyStatusModal = computed(() => {
  if (!hrDashboard.value || !selectedDailyStatus.value) {
    return null
  }

  return {
    ph: {
      title: 'PH Hari Ini',
      records: hrDashboard.value.public_holiday_today,
      empty: 'Tidak ada karyawan mengambil PH hari ini.',
    },
    leave: {
      title: 'Cuti Hari Ini',
      records: hrDashboard.value.leave_today,
      empty: 'Tidak ada karyawan cuti hari ini.',
    },
    permission: {
      title: 'Izin Hari Ini',
      records: hrDashboard.value.permission_today,
      empty: 'Tidak ada karyawan izin hari ini.',
    },
    sick: {
      title: 'Sakit Hari Ini',
      records: hrDashboard.value.sick_today,
      empty: 'Tidak ada karyawan sakit hari ini.',
    },
  }[selectedDailyStatus.value]
})

const displayedDailyStatusRecords = computed(() => {
  const keyword = dailyStatusSearch.value.trim().toLowerCase()

  return (dailyStatusModal.value?.records || []).filter((record) =>
    matchesEmployeeSearch(record, keyword),
  )
})

async function loadStaffDashboard() {
  loading.value = true
  message.value = ''
  errorMessage.value = ''

  try {
    const { data } = await getStaffDashboard()
    dashboard.value = data
  } catch (error) {
    errorMessage.value = apiError(error, 'Ringkasan dashboard tidak dapat dimuat.')
  } finally {
    loading.value = false
  }
}

async function loadHrDashboard() {
  loading.value = true
  message.value = ''
  errorMessage.value = ''

  try {
    const { data } = await getHrDashboard()
    hrDashboard.value = data
  } catch (error) {
    errorMessage.value = apiError(error, 'Dashboard HR tidak dapat dimuat.')
  } finally {
    loading.value = false
  }
}

async function loadDashboard() {
  if (isStaff.value) {
    await loadStaffDashboard()
  } else if (isHr.value) {
    await loadHrDashboard()
  }
}

function formatTime(value) {
  return value ? `${value.slice(0, 5)} WIB` : '-'
}

function subordinateAttendanceLabel(status) {
  return (
    {
      checked_out: 'Sudah Pulang',
      working: 'Sedang Bekerja',
      present: 'Sedang Bekerja',
      leave: 'Cuti',
      ph: 'PH',
      permission: 'Izin',
      sick: 'Sakit',
      off: 'Libur',
      missing_in: 'Scan Masuk Kosong',
      missing_out: 'Hadir tanpa scan pulang',
      not_present: 'Tidak Masuk',
      alpha: 'Alfa',
      absent: 'Tidak Masuk',
    }[status] || 'Tidak Hadir'
  )
}

function subordinateAttendanceColor(status) {
  return (
    {
      checked_out: 'success',
      working: 'success',
      present: 'success',
      leave: 'warning',
      ph: 'info',
      permission: 'neutral',
      sick: 'error',
      off: 'neutral',
      missing_in: 'warning',
      missing_out: 'warning',
      not_present: 'neutral',
      alpha: 'error',
      absent: 'error',
    }[status] || 'neutral'
  )
}

function subordinateAttendanceStatus(employee) {
  if (employee.scan_in && employee.scan_out) {
    return 'checked_out'
  }

  if (['leave', 'ph', 'permission', 'sick', 'off'].includes(employee.attendance_status)) {
    return employee.attendance_status
  }

  if (employee.scan_in) {
    return 'working'
  }

  if (employee.scan_out) {
    return 'missing_in'
  }

  return employee.attendance_status || 'not_present'
}

function weeklyAttendanceLabel(status) {
  if (status === 'extra_off' || status === 'eo') {
    return 'Extra Off'
  }

  return (
    {
      public_holiday: 'Public Holiday',
      ph: 'Public Holiday',
      checked_out: 'Hadir',
      working: 'Sedang Bekerja',
      present: 'Sedang Bekerja',
      missing_in: 'Hadir tanpa scan masuk',
      missing_out: 'Hadir tanpa scan pulang',
      absent: 'Tidak Hadir',
      future: 'Belum Berjalan',
    }[status] || 'Tidak Hadir'
  )
}

function weeklyAttendanceColor(status) {
  if (status === 'extra_off' || status === 'eo') {
    return 'info'
  }

  return (
    {
      public_holiday: 'info',
      ph: 'info',
      checked_out: 'success',
      working: 'success',
      present: 'success',
      missing_in: 'warning',
      missing_out: 'warning',
      absent: 'error',
      future: 'neutral',
    }[status] || 'neutral'
  )
}

function approvalTypeLabel(type) {
  return (
    { leave: 'Cuti', ph: 'PH', extra_off: 'Extra Off', permission: 'Izin / Sakit' }[type] || type
  )
}

function openAttendanceDepartment(department) {
  selectedAttendanceDepartment.value = department
  attendanceSearch.value = ''
}

function closeAttendanceDepartment() {
  selectedAttendanceDepartment.value = null
  attendanceSearch.value = ''
}

function openDailyStatus(type) {
  if (!type) return

  selectedDailyStatus.value = type
  dailyStatusSearch.value = ''
}

function closeDailyStatus() {
  selectedDailyStatus.value = null
  dailyStatusSearch.value = ''
}

function matchesEmployeeSearch(employee, keyword) {
  if (!keyword) return true

  return [employee.nik, employee.name, employee.position, employee.department].some((value) =>
    value?.toLowerCase().includes(keyword),
  )
}

function dailyStatusDetail(record) {
  if (selectedDailyStatus.value === 'leave') {
    return record.leave_type
  }

  return selectedDailyStatus.value === 'ph'
    ? 'Public Holiday'
    : selectedDailyStatus.value === 'sick'
      ? 'Sakit'
      : 'Izin'
}

function openSubordinateAction(action) {
  selectedSubordinateAction.value = action
}

function closeSubordinateAction() {
  selectedSubordinateAction.value = null
}

function scheduleActionRoute(action) {
  return {
    name: 'staff-team-schedules',
    query: {
      start_date: action.date || dashboard.value?.as_of_date,
      end_date: action.date || dashboard.value?.as_of_date,
      employee_nik: action.employee_nik,
      autoload: '1',
    },
  }
}

async function notifyHrCancellation(action) {
  const reason =
    action.message || `${action.employee_name} tetap masuk kerja pada tanggal pengajuan.`

  actingSubordinateAction.value = action.key || `${action.approval_type}-${action.approval_id}`
  message.value = ''
  errorMessage.value = ''

  try {
    const response = await sendAbsenceCancellationNotification({
      type: action.approval_type,
      id: action.approval_id,
      reason,
    })
    message.value = response.data.message
  } catch (error) {
    errorMessage.value = apiError(error, 'Notifikasi ke HRD tidak dapat dikirim.')
  } finally {
    actingSubordinateAction.value = ''
  }
}

function employeeInitials(name) {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean)
  return words.slice(0, 2).map((w) => w.charAt(0)).join('').toUpperCase() || 'K'
}

function shortDayName(dateStr) {
  if (!dateStr) return '-'
  const date = new Date(`${dateStr}T00:00:00`)
  return new Intl.DateTimeFormat('id-ID', { weekday: 'short' }).format(date).replace('.', '')
}

function dayNumber(dateStr) {
  if (!dateStr) return '-'
  return String(Number(dateStr.slice(8, 10)))
}

function weeklyShortCode(status) {
  if (status === 'checked_out') return 'H'
  if (status === 'working' || status === 'present') return 'M'
  if (status === 'public_holiday' || status === 'ph') return 'PH'
  if (status === 'extra_off' || status === 'eo') return 'EO'
  if (status === 'missing_in' || status === 'missing_out') return '!'
  if (status === 'absent') return 'A'
  return '-'
}

function weeklyTileClass(status) {
  if (status === 'checked_out') {
    return 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300'
  }
  if (status === 'working' || status === 'present') {
    return 'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-800/60 dark:bg-blue-950/40 dark:text-blue-300'
  }
  if (status === 'public_holiday' || status === 'ph' || status === 'extra_off' || status === 'eo') {
    return 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800/60 dark:bg-sky-950/40 dark:text-sky-300'
  }
  if (status === 'missing_in' || status === 'missing_out') {
    return 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300'
  }
  if (status === 'absent') {
    return 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300'
  }
  return 'border-default bg-elevated/60 text-muted'
}

onMounted(loadDashboard)
</script>

<template>
  <section :class="isStaff ? 'employee-page staff-dashboard-page space-y-6 p-4 sm:p-6 lg:p-8' : 'ess-page space-y-5'">
    <header v-if="!isStaff" class="ess-header !mb-0">
      <div>
        <h1 class="ess-title">{{ isHr ? 'Dashboard HR' : 'Dashboard HRIS' }}</h1>
        <p v-if="isHr" class="ess-subtitle">
          Ringkasan operasional kehadiran, ketidakhadiran, lembur, dan kontrak karyawan
          <span v-if="hrDashboard?.as_of_date">per {{ formatDate(hrDashboard.as_of_date) }}</span>.
        </p>
        <p v-else class="ess-subtitle">
          Pantau ringkasan data karyawan, absensi, cuti, dan payroll dari satu halaman.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <RouterLink
          v-if="isHr"
          to="/hr/internal-dashboard"
          class="ess-secondary-btn"
        >
          <UIcon name="i-lucide-shield-check" class="size-4" />
          <span>Dashboard Internal</span>
        </RouterLink>
        <RouterLink
          v-if="auth.canAccess('employees')"
          to="/employees"
          class="ess-secondary-btn"
        >
          <UIcon name="i-lucide-users" class="size-4" />
          <span>Data Karyawan</span>
        </RouterLink>
        <button
          v-if="isHr"
          type="button"
          class="ess-primary-btn"
          :disabled="loading"
          @click="loadDashboard"
        >
          <UIcon name="i-lucide-refresh-cw" class="size-4" :class="{ 'animate-spin': loading }" />
          <span>Perbarui</span>
        </button>
      </div>
    </header>

    <AlertToastBridge :message="message" :error="errorMessage" />

    <div v-if="loading" class="py-12 text-center text-sm text-muted">Memuat ringkasan...</div>

    <div v-else-if="isStaff && dashboard" class="w-full space-y-5">
      <!-- Top Greeting Strip -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex min-w-0 items-center gap-3.5">
          <div
            class="flex size-12 shrink-0 items-center justify-center rounded-full bg-blue-700 text-sm font-bold text-white shadow-xs"
          >
            {{ staffEmployeeInitials }}
          </div>
          <div class="min-w-0">
            <h2 class="truncate text-xl font-bold tracking-tight text-highlighted sm:text-2xl">
              Halo, {{ staffEmployeeName }}
            </h2>
            <p class="truncate text-xs text-muted sm:text-sm">
              {{ dashboard.employee.position || 'Karyawan' }} ·
              {{ dashboard.employee.department || '-' }}
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <RouterLink to="/staff/gate-qr" class="ess-secondary-btn !min-h-9 !px-3 !text-xs">
            <UIcon name="i-lucide-qr-code" class="size-4 text-blue-700 dark:text-blue-400" />
            <span>QR Gate</span>
          </RouterLink>
          <RouterLink to="/staff/profile" class="ess-secondary-btn !min-h-9 !px-3 !text-xs">
            <UIcon name="i-lucide-user-round" class="size-4 text-muted" />
            <span>Profil</span>
          </RouterLink>
        </div>
      </div>

      <!-- Hero Grid: Corporate Blue Attendance Focal Card + Quick Menu -->
      <div class="grid gap-4 lg:grid-cols-12">
        <section class="ess-focal-card flex flex-col justify-between p-5 sm:p-6 lg:col-span-7">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p class="text-xs font-medium text-blue-100/90">Kehadiran Hari Ini</p>
              <p class="mt-0.5 text-base font-bold text-white sm:text-lg">{{ staffTodayDateLabel }}</p>
            </div>
            <span
              class="inline-flex items-center rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white ring-1 ring-white/25"
            >
              {{ staffTodayStatus }}
            </span>
          </div>

          <div class="mt-5 grid grid-cols-2 gap-3">
            <div class="rounded-xl bg-white/12 px-4 py-3 ring-1 ring-white/15">
              <div class="flex items-center gap-2 text-xs text-blue-100">
                <UIcon name="i-lucide-log-in" class="size-4 text-emerald-300" />
                <span>Jam Masuk</span>
              </div>
              <p class="mt-1.5 text-xl font-bold tabular-nums text-white sm:text-2xl">
                {{ formatTime(staffTodayAttendance?.scan_in) }}
              </p>
            </div>
            <div class="rounded-xl bg-white/12 px-4 py-3 ring-1 ring-white/15">
              <div class="flex items-center gap-2 text-xs text-blue-100">
                <UIcon name="i-lucide-log-out" class="size-4 text-amber-300" />
                <span>Jam Pulang</span>
              </div>
              <p class="mt-1.5 text-xl font-bold tabular-nums text-white sm:text-2xl">
                {{ formatTime(staffTodayAttendance?.scan_out) }}
              </p>
            </div>
          </div>

          <div class="mt-5 flex flex-wrap items-center gap-2.5">
            <RouterLink
              v-if="auth.user?.allow_mobile_attendance"
              to="/staff/self-attendance"
              class="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-blue-800 shadow-xs transition hover:bg-blue-50"
            >
              <UIcon name="i-lucide-camera" class="size-4" />
              <span>Absen Sekarang</span>
            </RouterLink>
            <RouterLink
              to="/staff/attendance"
              class="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-white/12 px-4 text-sm font-semibold text-white ring-1 ring-white/20 transition hover:bg-white/20"
            >
              <UIcon name="i-lucide-calendar-clock" class="size-4" />
              <span>Riwayat Absensi</span>
            </RouterLink>
          </div>
        </section>

        <!-- Quick Menu Card -->
        <section class="ess-card flex flex-col justify-between p-5 lg:col-span-5">
          <div class="mb-3 flex items-center justify-between">
            <h3 class="text-sm font-bold text-highlighted">Menu Cepat</h3>
            <RouterLink
              to="/staff/guide"
              class="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
            >
              Pusat Bantuan
            </RouterLink>
          </div>
          <div class="grid grid-cols-4 gap-2">
            <RouterLink
              v-for="action in staffQuickActions.slice(0, 8)"
              :key="action.label"
              :to="action.to"
              class="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-default bg-elevated px-2 py-3 text-center transition hover:border-blue-500/50 hover:bg-accented"
            >
              <span
                class="flex size-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
              >
                <UIcon :name="action.icon" class="size-4.5" />
              </span>
              <span class="truncate text-[11px] font-semibold text-highlighted">
                {{ action.label }}
              </span>
            </RouterLink>
          </div>
        </section>
      </div>

      <!-- Cutoff Attendance & Balances -->
      <div class="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          v-for="statistic in statistics"
          :key="statistic.title"
          v-bind="statistic"
          compact
        />
      </div>

      <!-- Saldo Target Review CSAT Bulanan (hanya muncul jika HRD sudah generate QR aktif) -->
      <section v-if="dashboard.csat_target" class="ess-card p-4 sm:p-5">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <h3 class="text-sm font-bold text-highlighted sm:text-base">
                Target Review CSAT — {{ dashboard.csat_target.period_label }}
              </h3>
              <UBadge
                v-if="dashboard.csat_target.has_target"
                :label="
                  dashboard.csat_target.status === 'achieved'
                    ? dashboard.csat_target.surplus > 0
                      ? `Tercapai (+${dashboard.csat_target.surplus})`
                      : 'Target Tercapai'
                    : `Kurang ${dashboard.csat_target.remaining} review`
                "
                :color="dashboard.csat_target.status === 'achieved' ? 'success' : 'warning'"
                variant="subtle"
              />
              <UBadge v-else label="QR Aktif" color="info" variant="subtle" />
            </div>
            <p class="mt-1 text-xs text-muted">
              <template v-if="dashboard.csat_target.has_target">
                Review valid bulan ini:
                <strong class="text-highlighted">{{ dashboard.csat_target.achieved }}</strong> /
                <strong class="text-highlighted">{{ dashboard.csat_target.target }}</strong>
              </template>
              <template v-else>
                Review valid bulan ini:
                <strong class="text-highlighted">{{ dashboard.csat_target.achieved }}</strong>
                <span> · Target bulanan belum ditetapkan</span>
              </template>
              <span v-if="dashboard.csat_target.achieved > 0">
                · CSAT {{ dashboard.csat_target.csat_pct }}% ({{ dashboard.csat_target.csat_avg }}★)
              </span>
            </p>
          </div>
          <div
            v-if="dashboard.csat_target.has_target"
            class="text-right text-lg font-bold tabular-nums text-primary sm:text-xl"
          >
            {{ dashboard.csat_target.progress_pct }}%
          </div>
        </div>
        <div
          v-if="dashboard.csat_target.has_target"
          class="mt-3 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
        >
          <div
            class="h-full rounded-full transition-all"
            :class="dashboard.csat_target.status === 'achieved' ? 'bg-emerald-500' : 'bg-blue-600'"
            :style="{ width: `${Math.min(100, dashboard.csat_target.progress_pct)}%` }"
          ></div>
        </div>
      </section>

      <!-- Ringkasan Bulan Berjalan & Layanan Mandiri -->
      <section v-if="dashboard.monthly_insights" class="ess-card p-4 sm:p-5">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <h3 class="text-sm font-bold text-highlighted sm:text-base">
                Ringkasan Bulan Berjalan
              </h3>
              <span
                class="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
              >
                {{ formatDate(dashboard.monthly_insights.period_start) }} -
                {{ formatDate(dashboard.monthly_insights.period_end) }}
              </span>
            </div>
            <p class="mt-1 text-xs text-muted">
              Lembur disetujui, pengajuan aktif, dan akses cepat layanan mandiri.
            </p>
          </div>

          <div class="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <RouterLink to="/staff/payslips" class="ess-secondary-btn !min-h-9 !px-3 !text-xs">
              <UIcon name="i-lucide-wallet-cards" class="size-3.5 text-blue-700 dark:text-blue-400" />
              <span>Slip Gaji</span>
            </RouterLink>
            <RouterLink to="/staff/career" class="ess-secondary-btn !min-h-9 !px-3 !text-xs">
              <UIcon name="i-lucide-trending-up" class="size-3.5 text-muted" />
              <span>Karir</span>
            </RouterLink>
            <RouterLink to="/staff/letters" class="ess-secondary-btn !min-h-9 !px-3 !text-xs">
              <UIcon name="i-lucide-file-badge" class="size-3.5 text-muted" />
              <span>Surat</span>
            </RouterLink>
            <RouterLink to="/staff/overtime-history" class="ess-secondary-btn !min-h-9 !px-3 !text-xs">
              <UIcon name="i-lucide-clock-4" class="size-3.5 text-muted" />
              <span>Lembur</span>
            </RouterLink>
          </div>
        </div>

        <div class="mt-4 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
          <div class="rounded-xl border border-default bg-elevated/60 p-3 sm:p-3.5">
            <p class="text-[11px] font-medium text-muted sm:text-xs">Lembur Disetujui</p>
            <p class="mt-1 text-base font-bold tabular-nums text-highlighted sm:text-lg">
              {{ dashboard.monthly_insights.approved_overtime_hours }} jam
            </p>
            <p class="mt-0.5 text-[11px] text-muted">
              {{ dashboard.monthly_insights.approved_overtime_count }} pengajuan
            </p>
          </div>

          <div class="rounded-xl border border-default bg-elevated/60 p-3 sm:p-3.5">
            <p class="text-[11px] font-medium text-muted sm:text-xs">Cuti &amp; Izin</p>
            <p class="mt-1 text-base font-bold tabular-nums text-highlighted sm:text-lg">
              {{
                dashboard.monthly_insights.approved_leave_count +
                dashboard.monthly_insights.approved_permission_count
              }}
            </p>
            <p class="mt-0.5 text-[11px] text-muted">
              {{ dashboard.monthly_insights.approved_leave_count }} cuti ·
              {{ dashboard.monthly_insights.approved_permission_count }} izin/sakit
            </p>
          </div>

          <div class="rounded-xl border border-default bg-elevated/60 p-3 sm:p-3.5">
            <p class="text-[11px] font-medium text-muted sm:text-xs">Menunggu Approval</p>
            <p class="mt-1 text-base font-bold tabular-nums text-highlighted sm:text-lg">
              {{ dashboard.monthly_insights.pending_requests_count }}
            </p>
            <p class="mt-0.5 text-[11px] text-muted">Pengajuan aktif Anda</p>
          </div>

          <div class="rounded-xl border border-default bg-elevated/60 p-3 sm:p-3.5">
            <p class="text-[11px] font-medium text-muted sm:text-xs">Slip Gaji Terbaru</p>
            <p class="mt-1 truncate text-sm font-bold text-highlighted sm:text-base">
              {{
                dashboard.monthly_insights.latest_payslip
                  ? dashboard.monthly_insights.latest_payslip.period_label
                  : 'Belum dirilis'
              }}
            </p>
            <p class="mt-0.5 truncate text-[11px] text-muted">
              {{
                dashboard.monthly_insights.latest_payslip
                  ? 'Tersedia (PDF terproteksi)'
                  : 'Menunggu rilis HR'
              }}
            </p>
          </div>
        </div>
      </section>

      <!-- Kehadiran Minggu Ini & Bawahan Langsung (side-by-side on desktop when subordinates exist) -->
      <div
        :class="[
          'grid gap-4',
          dashboard.has_subordinates ? 'xl:grid-cols-12' : 'grid-cols-1',
        ]"
      >
        <!-- Kehadiran Minggu Ini -->
        <section
          :class="[
            'ess-card flex flex-col p-4 sm:p-5',
            dashboard.has_subordinates ? 'xl:col-span-7' : '',
          ]"
        >
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 class="text-sm font-bold text-highlighted sm:text-base">Kehadiran Minggu Ini</h3>
              <p class="mt-0.5 text-xs text-muted">
                {{ formatDate(dashboard.weekly_attendance.start_date) }} -
                {{ formatDate(dashboard.weekly_attendance.end_date) }}
              </p>
            </div>
            <div class="flex items-center gap-2">
              <span
                class="inline-flex items-center rounded-full bg-elevated px-2.5 py-1 text-[11px] font-semibold text-highlighted ring-1 ring-default"
              >
                Total: {{ dashboard.weekly_attendance.total_duration }}
              </span>
              <RouterLink
                to="/staff/attendance"
                class="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
              >
                Lihat Semua
              </RouterLink>
            </div>
          </div>

          <!-- 7-Day Compact Strip (responsive on mobile & desktop) -->
          <div class="mt-4 grid grid-cols-7 gap-1.5 sm:gap-2">
            <div
              v-for="day in dashboard.weekly_attendance.days"
              :key="`strip-${day.date}`"
              :class="[
                'flex flex-col items-center justify-center rounded-xl border px-1 py-2 text-center transition',
                weeklyTileClass(day.status),
                day.date === dashboard.as_of_date && 'ring-2 ring-blue-600/60',
              ]"
            >
              <span class="text-[10px] font-medium opacity-80">{{ shortDayName(day.date) }}</span>
              <span class="mt-0.5 text-sm font-bold tabular-nums">{{ dayNumber(day.date) }}</span>
              <span class="mt-0.5 text-[10px] font-bold">{{ weeklyShortCode(day.status) }}</span>
            </div>
          </div>

          <!-- Compact Daily Detail Rows -->
          <div class="mt-4 divide-y divide-default rounded-xl border border-default bg-elevated/35">
            <div
              v-for="day in dashboard.weekly_attendance.days"
              :key="day.date"
              class="flex items-center justify-between gap-3 px-3 py-2.5 text-xs sm:px-3.5"
            >
              <div class="min-w-0">
                <p class="font-semibold text-highlighted">{{ formatDate(day.date) }}</p>
                <p class="mt-0.5 text-[11px] text-muted">
                  Masuk {{ formatTime(day.scan_in) }} · Pulang {{ formatTime(day.scan_out) }}
                </p>
              </div>
              <div class="flex shrink-0 items-center gap-2">
                <span
                  v-if="day.duration && day.duration !== '-'"
                  class="hidden text-[11px] font-medium tabular-nums text-muted sm:inline"
                >
                  {{ day.duration }}
                </span>
                <UBadge
                  :color="weeklyAttendanceColor(day.status)"
                  variant="subtle"
                  size="xs"
                  :label="weeklyAttendanceLabel(day.status)"
                />
              </div>
            </div>
          </div>
        </section>

        <!-- Bawahan Langsung -->
        <section
          v-if="dashboard.has_subordinates"
          class="ess-card flex flex-col p-4 sm:p-5 xl:col-span-5"
        >
          <div class="flex items-start justify-between gap-3">
            <div>
              <div class="flex items-center gap-2">
                <h3 class="text-sm font-bold text-highlighted sm:text-base">Bawahan Langsung</h3>
                <span
                  class="inline-flex items-center rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                >
                  {{ dashboard.subordinates_today.length }}
                </span>
              </div>
              <p class="mt-0.5 text-xs text-muted">Status kehadiran tim hari ini.</p>
            </div>
            <RouterLink
              to="/staff/team-attendances"
              class="shrink-0 text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
            >
              Kehadiran Tim
            </RouterLink>
          </div>

          <div class="mt-4 divide-y divide-default rounded-xl border border-default bg-elevated/35">
            <div
              v-for="employee in dashboard.subordinates_today"
              :key="employee.nik"
              class="space-y-2.5 p-3 sm:p-3.5"
            >
              <div class="flex items-start justify-between gap-2.5">
                <div class="flex min-w-0 items-center gap-2.5">
                  <div
                    class="flex size-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                  >
                    {{ employeeInitials(employee.name) }}
                  </div>
                  <div class="min-w-0">
                    <p class="truncate text-sm font-semibold text-highlighted">
                      {{ employee.name }}
                    </p>
                    <p class="truncate text-[11px] text-muted">
                      {{ employee.position }} · {{ employee.department }}
                    </p>
                  </div>
                </div>
                <UBadge
                  :color="subordinateAttendanceColor(subordinateAttendanceStatus(employee))"
                  variant="subtle"
                  size="xs"
                  :label="subordinateAttendanceLabel(subordinateAttendanceStatus(employee))"
                />
              </div>

              <div class="grid grid-cols-2 gap-2 rounded-lg border border-default bg-default px-3 py-2 text-xs">
                <div>
                  <span class="text-[10px] font-medium uppercase text-muted">Masuk</span>
                  <p class="mt-0.5 font-semibold tabular-nums text-highlighted">
                    {{ formatTime(employee.scan_in) }}
                  </p>
                  <div v-if="hasScanEvidence(employee.scan_in_meta)" class="mt-1.5 flex flex-wrap items-center gap-1">
                    <UButton
                      size="xs"
                      color="primary"
                      variant="soft"
                      icon="i-lucide-map-pin"
                      :label="
                        employee.scan_in_meta.distance_meters !== null &&
                        employee.scan_in_meta.distance_meters !== undefined
                          ? `Lokasi & Foto (${formatDistanceShort(employee.scan_in_meta.distance_meters)})`
                          : 'Lokasi & Foto'
                      "
                      @click="openSubordinateEvidence(employee, 'in')"
                    />
                  </div>
                </div>
                <div class="text-right">
                  <span class="text-[10px] font-medium uppercase text-muted">Keluar</span>
                  <p class="mt-0.5 font-semibold tabular-nums text-highlighted">
                    {{ formatTime(employee.scan_out) }}
                  </p>
                  <div
                    v-if="hasScanEvidence(employee.scan_out_meta)"
                    class="mt-1.5 flex flex-wrap items-center justify-end gap-1"
                  >
                    <UButton
                      size="xs"
                      color="primary"
                      variant="soft"
                      icon="i-lucide-map-pin"
                      :label="
                        employee.scan_out_meta.distance_meters !== null &&
                        employee.scan_out_meta.distance_meters !== undefined
                          ? `Lokasi & Foto (${formatDistanceShort(employee.scan_out_meta.distance_meters)})`
                          : 'Lokasi & Foto'
                      "
                      @click="openSubordinateEvidence(employee, 'out')"
                    />
                  </div>
                </div>
              </div>

              <div v-if="employee.status_actions?.length" class="flex flex-wrap items-center gap-2">
                <template v-for="action in employee.status_actions" :key="action.key">
                  <UButton
                    v-if="action.type === 'edit_schedule'"
                    size="xs"
                    color="warning"
                    variant="soft"
                    icon="i-lucide-calendar-clock"
                    :label="action.label"
                    :to="scheduleActionRoute(action)"
                  />
                  <UButton
                    v-else-if="action.type === 'notify_hr_cancellation'"
                    size="xs"
                    color="warning"
                    variant="soft"
                    icon="i-lucide-send"
                    :label="action.label"
                    :loading="actingSubordinateAction === action.key"
                    @click="notifyHrCancellation(action)"
                  />
                </template>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>

    <div v-else-if="!isHr" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
      <StatCard v-for="statistic in statistics" :key="statistic.title" v-bind="statistic" />
    </div>

    <div
      v-if="selectedSubordinateAction"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Informasi koreksi status bawahan"
    >
      <button
        type="button"
        class="absolute inset-0 bg-slate-950/60"
        aria-label="Tutup informasi koreksi status"
        @click="closeSubordinateAction"
      ></button>
      <UCard class="relative w-full max-w-lg">
        <div class="flex items-start justify-between gap-4">
          <div>
            <h3 class="text-lg font-semibold text-highlighted">
              {{ selectedSubordinateAction.label }}
            </h3>
            <p class="mt-1 text-sm text-muted">
              {{ selectedSubordinateAction.employee_name }} -
              {{ selectedSubordinateAction.employee_nik }}
            </p>
          </div>
          <UButton
            color="neutral"
            variant="ghost"
            icon="i-lucide-x"
            aria-label="Tutup"
            @click="closeSubordinateAction"
          />
        </div>
        <p class="mt-4 text-sm text-muted">{{ selectedSubordinateAction.message }}</p>
        <div class="mt-4 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm">
          <p class="font-medium text-highlighted">Langkah yang perlu dilakukan</p>
          <p class="mt-1 text-muted">
            Informasikan ke HRD untuk membatalkan pengajuan
            {{ selectedSubordinateAction.approval_label }} karyawan tersebut. Setelah dibatalkan,
            jatah akan kembali mengikuti status pembatalan.
          </p>
        </div>
        <div class="mt-5 flex justify-end">
          <UButton label="Mengerti" @click="closeSubordinateAction" />
        </div>
      </UCard>
    </div>

    <div v-if="isHr && hrDashboard" class="space-y-5">
      <!-- Warning Unmapped PIN -->
      <div
        v-if="hrDashboard.attendance.unmapped_pin_count"
        class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
      >
        <div class="flex items-start gap-2.5">
          <UIcon name="i-lucide-alert-triangle" class="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <p class="font-semibold">Pemetaan PIN absensi belum lengkap</p>
            <p class="mt-0.5 text-xs opacity-90">
              {{ hrDashboard.attendance.unmapped_pin_count }} PIN yang scan hari ini belum terhubung
              ke data karyawan sehingga belum dihitung dalam angka Hadir Hari Ini.
            </p>
          </div>
        </div>
        <RouterLink to="/employees" class="ess-secondary-btn py-1.5 text-xs">
          Periksa Karyawan
        </RouterLink>
      </div>

      <!-- Row 1: 3 Headline Operational KPIs -->
      <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
        <RouterLink
          :to="{ name: 'employees', query: { status: 'AKTIF' } }"
          class="ess-card group flex flex-col justify-between p-5 transition hover:border-blue-300 dark:hover:border-blue-500/40"
        >
          <div class="flex items-center justify-between">
            <span class="text-xs font-semibold text-slate-500 dark:text-slate-400">Karyawan Aktif</span>
            <span class="flex size-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
              <UIcon name="i-lucide-users" class="size-4" />
            </span>
          </div>
          <div class="mt-3 flex items-baseline justify-between gap-2">
            <strong class="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {{ Number(hrDashboard.summary.active_employees || 0).toLocaleString('id-ID') }}
            </strong>
            <span class="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400">
              Lihat daftar
              <UIcon name="i-lucide-arrow-up-right" class="size-3.5 transition group-hover:translate-x-0.5" />
            </span>
          </div>
          <p class="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Total karyawan dengan status aktif di sistem.
          </p>
        </RouterLink>

        <RouterLink
          :to="{
            name: 'attendance',
            query: { start_date: hrDashboard.as_of_date, end_date: hrDashboard.as_of_date },
          }"
          class="ess-card group flex flex-col justify-between p-5 transition hover:border-emerald-300 dark:hover:border-emerald-500/40"
        >
          <div class="flex items-center justify-between">
            <span class="text-xs font-semibold text-slate-500 dark:text-slate-400">Hadir Hari Ini</span>
            <span class="flex size-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <UIcon name="i-lucide-user-check" class="size-4" />
            </span>
          </div>
          <div class="mt-3 flex items-baseline justify-between gap-2">
            <strong class="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {{ Number(hrDashboard.summary.attendance_today || 0).toLocaleString('id-ID') }}
            </strong>
            <span class="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
              {{
                hrDashboard.summary.active_employees
                  ? Math.round((hrDashboard.summary.attendance_today / hrDashboard.summary.active_employees) * 100)
                  : 0
              }}% hadir
            </span>
          </div>
          <div class="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              class="h-full rounded-full bg-emerald-600 transition-all"
              :style="{
                width: `${
                  hrDashboard.summary.active_employees
                    ? Math.min(100, Math.round((hrDashboard.summary.attendance_today / hrDashboard.summary.active_employees) * 100))
                    : 0
                }%`,
              }"
            />
          </div>
        </RouterLink>

        <RouterLink
          :to="{ name: 'hr-contracts', query: { status: 'expiring_60_days' } }"
          class="ess-card group flex flex-col justify-between p-5 transition hover:border-amber-300 dark:hover:border-amber-500/40"
        >
          <div class="flex items-center justify-between">
            <span class="text-xs font-semibold text-slate-500 dark:text-slate-400">Kontrak Akan Habis</span>
            <span class="flex size-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
              <UIcon name="i-lucide-file-clock" class="size-4" />
            </span>
          </div>
          <div class="mt-3 flex items-baseline justify-between gap-2">
            <strong
              class="text-3xl font-bold tracking-tight"
              :class="
                hrDashboard.summary.expiring_contracts
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-slate-900 dark:text-slate-100'
              "
            >
              {{ Number(hrDashboard.summary.expiring_contracts || 0).toLocaleString('id-ID') }}
            </strong>
            <span class="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400">
              Tinjau kontrak
              <UIcon name="i-lucide-arrow-up-right" class="size-3.5 transition group-hover:translate-x-0.5" />
            </span>
          </div>
          <p class="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Berakhir dalam 60 hari ke depan.
          </p>
        </RouterLink>
      </div>

      <!-- Row 2: Ketidakhadiran Hari Ini (4 Interactive Status Cards) -->
      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          v-for="item in [
            { key: 'leave', label: 'Cuti Hari Ini', value: hrDashboard.summary.leave_today, icon: 'i-lucide-calendar-off', tone: 'text-amber-600 bg-amber-50 dark:bg-amber-500/15 dark:text-amber-300' },
            { key: 'ph', label: 'PH Hari Ini', value: hrDashboard.summary.public_holiday_today, icon: 'i-lucide-calendar-heart', tone: 'text-sky-600 bg-sky-50 dark:bg-sky-500/15 dark:text-sky-300' },
            { key: 'permission', label: 'Izin Hari Ini', value: hrDashboard.summary.permission_today, icon: 'i-lucide-file-check-2', tone: 'text-slate-600 bg-slate-100 dark:bg-slate-800 dark:text-slate-300' },
            { key: 'sick', label: 'Sakit Hari Ini', value: hrDashboard.summary.sick_today, icon: 'i-lucide-heart-pulse', tone: 'text-rose-600 bg-rose-50 dark:bg-rose-500/15 dark:text-rose-300' },
          ]"
          :key="item.key"
          type="button"
          class="ess-card flex items-center justify-between gap-3 p-4 text-left transition hover:border-blue-300 dark:hover:border-blue-500/40"
          @click="openDailyStatus(item.key)"
        >
          <div class="flex items-center gap-3">
            <span class="flex size-10 shrink-0 items-center justify-center rounded-xl" :class="item.tone">
              <UIcon :name="item.icon" class="size-4" />
            </span>
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">{{ item.label }}</p>
              <p class="mt-0.5 text-xl font-bold text-slate-900 dark:text-slate-100">{{ item.value || 0 }}</p>
            </div>
          </div>
          <UIcon name="i-lucide-chevron-right" class="size-4 shrink-0 text-slate-400" />
        </button>
      </div>

      <!-- Row 3: 12-Col Operational Workspace -->
      <div class="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <!-- Left (7 cols): Kehadiran per Departemen -->
        <article class="ess-card p-5 xl:col-span-7">
          <div class="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div>
              <h2 class="text-base font-bold text-slate-900 dark:text-slate-100">
                Kehadiran per Departemen
              </h2>
              <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Klik departemen untuk melihat daftar karyawan dan jam scan hari ini.
              </p>
            </div>
            <span class="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {{ hrDashboard.attendance.by_department.length }} departemen
            </span>
          </div>

          <div v-if="hrDashboard.attendance.by_department.length" class="mt-4 space-y-2">
            <button
              v-for="department in hrDashboard.attendance.by_department"
              :key="department.department"
              type="button"
              class="grid w-full grid-cols-[1fr_90px_auto] items-center gap-3 rounded-xl border border-slate-200/80 px-3.5 py-2.5 text-left transition hover:border-blue-300 hover:bg-slate-50 sm:grid-cols-[180px_1fr_76px_auto] dark:border-slate-800 dark:hover:border-blue-500/40 dark:hover:bg-slate-800/40"
              @click="openAttendanceDepartment(department)"
            >
              <span class="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                {{ department.department }}
              </span>
              <div class="hidden h-2 w-full overflow-hidden rounded-full bg-slate-100 sm:block dark:bg-slate-800">
                <div
                  class="h-full rounded-full bg-blue-600"
                  :style="{
                    width: `${
                      Math.max(
                        6,
                        Math.round(
                          (department.total /
                            Math.max(1, ...hrDashboard.attendance.by_department.map((d) => d.total))) *
                            100,
                        ),
                      )
                    }%`,
                  }"
                />
              </div>
              <span class="text-right text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                {{ department.total }} hadir
              </span>
              <UIcon name="i-lucide-chevron-right" class="size-4 text-slate-400" />
            </button>
          </div>
          <p v-else class="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            Belum ada kehadiran yang terhubung ke data karyawan hari ini.
          </p>
        </article>

        <!-- Right (5 cols): Lembur Hari Ini + Akses Cepat HR -->
        <div class="space-y-5 xl:col-span-5">
          <article class="ess-card p-5">
            <div class="flex items-start justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <h2 class="text-base font-bold text-slate-900 dark:text-slate-100">
                  Lembur Hari Ini
                </h2>
                <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Karyawan dengan pengajuan lembur aktif hari ini.
                </p>
              </div>
              <span class="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                {{ hrDashboard.overtime_today.length }} orang
              </span>
            </div>

            <div v-if="hrDashboard.overtime_today.length" class="mt-3 max-h-72 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
              <div
                v-for="item in hrDashboard.overtime_today"
                :key="item.id"
                class="flex items-start justify-between gap-3 py-3"
              >
                <div class="min-w-0">
                  <p class="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {{ item.name }}
                  </p>
                  <p class="truncate text-xs text-slate-500 dark:text-slate-400">{{ item.department }}</p>
                  <p class="mt-1 inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400">
                    <UIcon name="i-lucide-clock" class="size-3" />
                    {{ formatTime(item.start_time) }} - {{ formatTime(item.end_time) }}
                  </p>
                </div>
                <UBadge
                  :color="statusColor(item.status)"
                  variant="soft"
                  size="xs"
                  :label="statusLabel(item.status)"
                />
              </div>
            </div>
            <div v-else class="flex flex-col items-center justify-center gap-1.5 py-8 text-center">
              <UIcon name="i-lucide-clock-3" class="size-6 text-slate-300 dark:text-slate-600" />
              <p class="text-sm font-medium text-slate-600 dark:text-slate-300">Tidak ada lembur hari ini</p>
            </div>
          </article>

          <article class="ess-card p-5">
            <h2 class="text-sm font-bold text-slate-900 dark:text-slate-100">Akses Cepat HR</h2>
            <div class="mt-3 grid grid-cols-2 gap-2.5">
              <RouterLink
                to="/hr/attendance-corrections"
                class="flex items-center gap-2.5 rounded-xl border border-slate-200/80 p-3 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-200 dark:hover:border-blue-500/40 dark:hover:bg-slate-800/40"
              >
                <UIcon name="i-lucide-pencil-line" class="size-4 text-blue-600 dark:text-blue-400" />
                <span>Koreksi Absensi</span>
              </RouterLink>
              <RouterLink
                to="/hr/attendance/minimum-monitoring"
                class="flex items-center gap-2.5 rounded-xl border border-slate-200/80 p-3 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-200 dark:hover:border-blue-500/40 dark:hover:bg-slate-800/40"
              >
                <UIcon name="i-lucide-clipboard-check" class="size-4 text-emerald-600 dark:text-emerald-400" />
                <span>Minimum Hadir</span>
              </RouterLink>
              <RouterLink
                to="/hr/recruitment/dashboard"
                class="flex items-center gap-2.5 rounded-xl border border-slate-200/80 p-3 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-200 dark:hover:border-blue-500/40 dark:hover:bg-slate-800/40"
              >
                <UIcon name="i-lucide-user-search" class="size-4 text-indigo-600 dark:text-indigo-400" />
                <span>Recruitment</span>
              </RouterLink>
              <RouterLink
                to="/payroll"
                class="flex items-center gap-2.5 rounded-xl border border-slate-200/80 p-3 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-200 dark:hover:border-blue-500/40 dark:hover:bg-slate-800/40"
              >
                <UIcon name="i-lucide-wallet-cards" class="size-4 text-amber-600 dark:text-amber-400" />
                <span>Payroll</span>
              </RouterLink>
            </div>
          </article>
        </div>
      </div>

      <!-- Modal Kehadiran Departemen -->
      <div
        v-if="selectedAttendanceDepartment"
        class="ess-modal-backdrop"
        role="dialog"
        aria-modal="true"
        :aria-label="`Karyawan hadir departemen ${selectedAttendanceDepartment.department}`"
      >
        <button
          type="button"
          class="absolute inset-0"
          aria-label="Tutup detail kehadiran departemen"
          @click="closeAttendanceDepartment"
        />
        <div class="ess-modal-panel relative flex max-h-[82vh] w-full max-w-3xl flex-col overflow-hidden">
          <div class="mb-4 flex items-start justify-between gap-4 border-b border-slate-200 pb-3 dark:border-slate-800">
            <div>
              <h3 class="text-base font-bold text-slate-900 dark:text-slate-100">
                Kehadiran {{ selectedAttendanceDepartment.department }}
              </h3>
              <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {{ selectedAttendanceDepartment.total }} karyawan hadir hari ini.
              </p>
            </div>
            <UButton
              color="neutral"
              variant="ghost"
              size="sm"
              icon="i-lucide-x"
              aria-label="Tutup"
              @click="closeAttendanceDepartment"
            />
          </div>
          <div class="relative mb-3">
            <UIcon
              name="i-lucide-search"
              class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
            />
            <input
              v-model="attendanceSearch"
              type="search"
              placeholder="Cari nama, NIK, posisi, atau departemen..."
              class="ess-input pl-9"
            />
          </div>
          <div class="max-h-[58vh] overflow-y-auto">
            <table class="w-full text-left text-sm">
              <thead class="sticky top-0 border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                <tr>
                  <th class="p-3">Karyawan</th>
                  <th class="p-3">Posisi</th>
                  <th class="p-3">Masuk</th>
                  <th class="p-3">Pulang</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                <tr v-for="employee in displayedAttendanceEmployees" :key="employee.nik">
                  <td class="p-3">
                    <p class="font-semibold text-slate-900 dark:text-slate-100">{{ employee.name }}</p>
                    <p class="text-xs text-slate-500 dark:text-slate-400">{{ employee.nik }}</p>
                  </td>
                  <td class="p-3 text-slate-600 dark:text-slate-300">{{ employee.position }}</td>
                  <td class="p-3 font-medium text-slate-900 dark:text-slate-100">{{ formatTime(employee.scan_in) }}</td>
                  <td class="p-3 text-slate-600 dark:text-slate-300">{{ formatTime(employee.scan_out) }}</td>
                </tr>
                <tr v-if="!displayedAttendanceEmployees.length">
                  <td colspan="4" class="p-6 text-center text-sm text-slate-500">Karyawan tidak ditemukan.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- Modal Status Harian (Cuti / PH / Izin / Sakit) -->
      <div
        v-if="dailyStatusModal"
        class="ess-modal-backdrop"
        role="dialog"
        aria-modal="true"
        :aria-label="dailyStatusModal.title"
      >
        <button
          type="button"
          class="absolute inset-0"
          aria-label="Tutup detail status hari ini"
          @click="closeDailyStatus"
        />
        <div class="ess-modal-panel relative flex max-h-[82vh] w-full max-w-3xl flex-col overflow-hidden">
          <div class="mb-4 flex items-start justify-between gap-4 border-b border-slate-200 pb-3 dark:border-slate-800">
            <div>
              <h3 class="text-base font-bold text-slate-900 dark:text-slate-100">{{ dailyStatusModal.title }}</h3>
              <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {{ dailyStatusModal.records.length }} karyawan tercatat hari ini.
              </p>
            </div>
            <UButton
              color="neutral"
              variant="ghost"
              size="sm"
              icon="i-lucide-x"
              aria-label="Tutup"
              @click="closeDailyStatus"
            />
          </div>
          <div class="relative mb-3">
            <UIcon
              name="i-lucide-search"
              class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
            />
            <input
              v-model="dailyStatusSearch"
              type="search"
              placeholder="Cari nama, NIK, posisi, atau departemen..."
              class="ess-input pl-9"
            />
          </div>
          <div class="max-h-[58vh] overflow-y-auto">
            <table class="w-full text-left text-sm">
              <thead class="sticky top-0 border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                <tr>
                  <th class="p-3">Karyawan</th>
                  <th class="p-3">Departemen</th>
                  <th class="p-3">Posisi</th>
                  <th class="p-3">Keterangan</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                <tr v-for="record in displayedDailyStatusRecords" :key="record.nik">
                  <td class="p-3">
                    <p class="font-semibold text-slate-900 dark:text-slate-100">{{ record.name }}</p>
                    <p class="text-xs text-slate-500 dark:text-slate-400">{{ record.nik }}</p>
                  </td>
                  <td class="p-3 text-slate-600 dark:text-slate-300">{{ record.department }}</td>
                  <td class="p-3 text-slate-600 dark:text-slate-300">{{ record.position }}</td>
                  <td class="p-3 text-slate-700 dark:text-slate-200">{{ dailyStatusDetail(record) }}</td>
                </tr>
                <tr v-if="!displayedDailyStatusRecords.length">
                  <td colspan="4" class="p-6 text-center text-sm text-slate-500">
                    {{ dailyStatusModal.empty }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>

    <AttendanceScanEvidenceModal
      :open="evidenceModal.open"
      scope="team"
      :employee="evidenceModal.employee"
      :date="evidenceModal.date"
      :scan-in-meta="evidenceModal.scanInMeta"
      :scan-out-meta="evidenceModal.scanOutMeta"
      :initial-tab="evidenceModal.initialTab"
      @close="evidenceModal.open = false"
    />
  </section>
</template>
