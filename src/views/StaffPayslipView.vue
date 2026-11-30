<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import {
  createStaffPayslipInquiry,
  downloadStaffPayslipPdf,
  getStaffPayslipDetail,
  getStaffPayslips,
  lockStaffPayslipAccess,
  verifyStaffPayslipAccess,
  verifyStaffPayslipOtp,
} from '../services/staffService'
import { apiError, formatDate } from '../utils/formatters'

const loading = ref(true)
const errorMessage = ref('')
const successMessage = ref('')
const data = ref(null)
const selectedYear = ref('')

// Security state: kept strictly in memory (never localStorage)
const unlockToken = ref('')
const unlockExpiresAt = ref(null)
const remainingSeconds = ref(0)
const showAmounts = ref(false)
let countdownTimer = null

const verifyModal = reactive({
  open: false,
  step: 1, // 1: password, 2: otp
  password: '',
  otp: '',
  challengeToken: '',
  channel: '',
  maskedDestination: '',
  submitting: false,
  pendingPayrollId: null,
})

const detailModal = reactive({
  open: false,
  loading: false,
  downloading: false,
  data: null,
})

const inquiryForm = reactive({
  category: 'general',
  message: '',
  submitting: false,
})

const inquiryCategories = [
  { value: 'general', label: 'Pertanyaan Umum' },
  { value: 'overtime', label: 'Selisih Lembur' },
  { value: 'attendance', label: 'Data Kehadiran / Absensi' },
  { value: 'allowance', label: 'Tunjangan' },
  { value: 'deduction', label: 'Potongan / BPJS / Pajak' },
]

const isUnlocked = computed(() => Boolean(unlockToken.value && remainingSeconds.value > 0))

const latestPayslip = computed(() => data.value?.payslips?.[0] || null)

const remainingLabel = computed(() => {
  const mins = Math.floor(remainingSeconds.value / 60)
  const secs = remainingSeconds.value % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
})

const maxTrendValue = computed(() => {
  const list = data.value?.trend || []
  return Math.max(1, ...list.map((item) => Number(item.total_dibayarkan || 0)))
})

function formatCurrency(value) {
  if (!isUnlocked.value || !showAmounts.value || value === null || value === undefined) {
    return 'Rp •••••••'
  }

  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(value || 0))
}

function startCountdown(expiresAtIso) {
  stopCountdown()
  unlockExpiresAt.value = new Date(expiresAtIso).getTime()

  const tick = () => {
    const diff = Math.max(0, Math.floor((unlockExpiresAt.value - Date.now()) / 1000))
    remainingSeconds.value = diff
    if (diff <= 0) {
      handleAutoExpired()
    }
  }

  tick()
  countdownTimer = window.setInterval(tick, 1000)
}

function stopCountdown() {
  if (countdownTimer) {
    window.clearInterval(countdownTimer)
    countdownTimer = null
  }
}

function handleAutoExpired() {
  stopCountdown()
  unlockToken.value = ''
  unlockExpiresAt.value = null
  remainingSeconds.value = 0
  showAmounts.value = false
  detailModal.open = false
  detailModal.data = null
  loadPayslips()
}

async function loadPayslips() {
  loading.value = true
  errorMessage.value = ''
  try {
    const params = selectedYear.value ? { year: selectedYear.value } : undefined
    const response = await getStaffPayslips(params, unlockToken.value || undefined)
    data.value = response.data
    if (!response.data?.is_unlocked && unlockToken.value) {
      handleAutoExpired()
    }
  } catch (error) {
    errorMessage.value = apiError(error, 'Gagal memuat riwayat slip gaji.')
  } finally {
    loading.value = false
  }
}

function openVerifyModal(payrollId = null) {
  verifyModal.step = 1
  verifyModal.password = ''
  verifyModal.otp = ''
  verifyModal.challengeToken = ''
  verifyModal.channel = ''
  verifyModal.maskedDestination = ''
  verifyModal.pendingPayrollId = payrollId
  verifyModal.open = true
}

function backToPasswordStep() {
  verifyModal.step = 1
  verifyModal.otp = ''
  verifyModal.challengeToken = ''
}

async function submitVerify() {
  if (!verifyModal.password) {
    errorMessage.value = 'Masukkan password akun Anda terlebih dahulu.'
    return
  }

  verifyModal.submitting = true
  errorMessage.value = ''
  successMessage.value = ''

  try {
    const { data: res } = await verifyStaffPayslipAccess(verifyModal.password)
    if (res.requires_otp) {
      verifyModal.challengeToken = res.challenge_token
      verifyModal.channel = res.channel || 'whatsapp'
      verifyModal.maskedDestination = res.masked_destination || ''
      verifyModal.otp = ''
      verifyModal.step = 2
      successMessage.value = res.message || 'Kode OTP 6 digit telah dikirim.'
      return
    }

    await finishUnlock(res)
  } catch (error) {
    errorMessage.value = apiError(error, 'Verifikasi password gagal.')
  } finally {
    verifyModal.submitting = false
  }
}

async function submitVerifyOtp() {
  const cleanOtp = verifyModal.otp.replace(/\D/g, '')
  if (cleanOtp.length !== 6) {
    errorMessage.value = 'Masukkan 6 digit kode OTP yang dikirim ke WhatsApp / Email Anda.'
    return
  }

  verifyModal.submitting = true
  errorMessage.value = ''
  successMessage.value = ''

  try {
    const { data: res } = await verifyStaffPayslipOtp(verifyModal.challengeToken, cleanOtp)
    await finishUnlock(res)
  } catch (error) {
    errorMessage.value = apiError(error, 'Kode OTP tidak valid atau sudah kedaluwarsa.')
  } finally {
    verifyModal.submitting = false
  }
}

async function finishUnlock(res) {
  unlockToken.value = res.unlock_token
  startCountdown(res.expires_at)
  verifyModal.open = false
  verifyModal.step = 1
  verifyModal.password = ''
  verifyModal.otp = ''
  verifyModal.challengeToken = ''
  successMessage.value = res.message || 'Verifikasi 2FA berhasil. Sesi akses slip gaji aktif selama 10 menit.'

  await loadPayslips()

  if (verifyModal.pendingPayrollId) {
    const targetId = verifyModal.pendingPayrollId
    verifyModal.pendingPayrollId = null
    await openDetail(targetId)
  }
}

async function lockSession() {
  const token = unlockToken.value
  stopCountdown()
  unlockToken.value = ''
  unlockExpiresAt.value = null
  remainingSeconds.value = 0
  showAmounts.value = false
  detailModal.open = false
  detailModal.data = null

  try {
    if (token) {
      await lockStaffPayslipAccess(token)
    }
    successMessage.value = 'Sesi slip gaji telah dikunci kembali.'
  } catch {
    // Ignore revoke failure, client state is already cleared.
  }

  await loadPayslips()
}

async function openDetail(payrollId) {
  if (!isUnlocked.value) {
    openVerifyModal(payrollId)
    return
  }

  detailModal.open = true
  detailModal.loading = true
  detailModal.data = null
  errorMessage.value = ''
  inquiryForm.category = 'general'
  inquiryForm.message = ''

  try {
    const { data: res } = await getStaffPayslipDetail(payrollId, unlockToken.value)
    detailModal.data = res
  } catch (error) {
    if (error?.response?.status === 403) {
      detailModal.open = false
      openVerifyModal(payrollId)
    } else {
      errorMessage.value = apiError(error, 'Detail slip gaji tidak dapat dimuat.')
      detailModal.open = false
    }
  } finally {
    detailModal.loading = false
  }
}

async function handleDownloadPdf(payrollId) {
  if (!isUnlocked.value) {
    openVerifyModal(payrollId)
    return
  }

  detailModal.downloading = true
  errorMessage.value = ''
  successMessage.value = ''

  try {
    const { data: res } = await downloadStaffPayslipPdf(payrollId, unlockToken.value)
    const bytes = Uint8Array.from(atob(res.content_base64), (char) => char.charCodeAt(0))
    const blob = new Blob([bytes], { type: res.mime_type || 'application/pdf' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = res.filename || 'Slip_Gaji.pdf'
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    successMessage.value = `Slip gaji berhasil diunduh. ${res.pdf_password_hint || ''}`
  } catch (error) {
    if (error?.response?.status === 403) {
      openVerifyModal(payrollId)
    } else {
      errorMessage.value = apiError(error, 'Gagal mengunduh PDF slip gaji.')
    }
  } finally {
    detailModal.downloading = false
  }
}

async function submitInquiry() {
  if (!detailModal.data?.id) return
  if (inquiryForm.message.trim().length < 10) {
    errorMessage.value = 'Tuliskan detail pertanyaan minimal 10 karakter.'
    return
  }

  inquiryForm.submitting = true
  errorMessage.value = ''
  successMessage.value = ''

  try {
    const { data: res } = await createStaffPayslipInquiry(detailModal.data.id, {
      category: inquiryForm.category,
      message: inquiryForm.message.trim(),
    })
    detailModal.data.inquiries = [res.data, ...(detailModal.data.inquiries || [])]
    inquiryForm.message = ''
    successMessage.value = res.message || 'Pertanyaan berhasil dikirim ke HR.'
    await loadPayslips()
  } catch (error) {
    errorMessage.value = apiError(error, 'Gagal mengirim pertanyaan ke HR.')
  } finally {
    inquiryForm.submitting = false
  }
}

onMounted(loadPayslips)
onBeforeUnmount(() => {
  stopCountdown()
  unlockToken.value = ''
})
</script>

<template>
  <section class="ess-page space-y-5">
    <AlertToastBridge :message="successMessage" :error="errorMessage" />

    <!-- Header -->
    <header class="ess-header !mb-0">
      <div>
        <div class="flex flex-wrap items-center gap-2">
          <h1 class="ess-title">Slip Gaji</h1>
          <span
            class="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold"
            :class="
              isUnlocked
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
            "
          >
            <UIcon :name="isUnlocked ? 'i-lucide-unlock' : 'i-lucide-lock'" class="size-3" />
            <span>{{ isUnlocked ? `Terbuka · ${remainingLabel}` : 'Terkunci' }}</span>
          </span>
        </div>
        <p class="ess-subtitle">
          Arsip slip gaji resmi yang telah dirilis HR dengan perlindungan 2FA &amp; enkripsi PDF.
        </p>
      </div>
    </header>

    <!-- Focal Security & Latest Payslip Card -->
    <div class="ess-focal-card p-5 text-white">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div class="space-y-1.5">
          <p class="text-xs font-medium text-blue-100/90">
            {{
              isUnlocked
                ? latestPayslip
                  ? `Take Home Pay · ${latestPayslip.period_label}`
                  : 'Sesi Akses Terbuka'
                : 'Mode Privasi Aktif'
            }}
          </p>
          <p class="text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">
            {{
              isUnlocked
                ? latestPayslip
                  ? formatCurrency(latestPayslip.total_dibayarkan)
                  : 'Siap diakses'
                : 'Rp •••••••'
            }}
          </p>
          <p class="text-xs leading-relaxed text-blue-100/85">
            {{
              isUnlocked
                ? `Sesi otomatis terkunci dalam ${remainingLabel}. ${data?.employee?.pdf_password_hint || ''}`
                : 'Verifikasi password akun & OTP untuk melihat nominal dan mengunduh slip gaji resmi.'
            }}
          </p>
        </div>

        <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
          <template v-if="isUnlocked">
            <button
              type="button"
              class="inline-flex items-center justify-center gap-2 rounded-xl bg-white/15 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/25"
              @click="showAmounts = !showAmounts"
            >
              <UIcon :name="showAmounts ? 'i-lucide-eye-off' : 'i-lucide-eye'" class="size-4" />
              <span>{{ showAmounts ? 'Sembunyikan' : 'Tampilkan Nominal' }}</span>
            </button>
            <button
              type="button"
              class="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-semibold text-blue-800 transition hover:bg-blue-50"
              @click="lockSession"
            >
              <UIcon name="i-lucide-lock" class="size-4" />
              <span>Kunci Sesi</span>
            </button>
          </template>
          <button
            v-else
            type="button"
            class="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-blue-800 transition hover:bg-blue-50 sm:w-auto"
            @click="openVerifyModal(null)"
          >
            <UIcon name="i-lucide-shield-check" class="size-4" />
            <span>Verifikasi &amp; Buka Nominal</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Loading State -->
    <div v-if="loading" class="ess-card py-16 text-center">
      <UIcon name="i-lucide-loader-circle" class="mx-auto size-7 animate-spin text-blue-600" />
      <p class="mt-3 text-sm text-slate-500 dark:text-slate-400">Memuat riwayat slip gaji...</p>
    </div>

    <template v-else-if="data">
      <!-- Trend Chart (visible when unlocked) -->
      <article v-if="isUnlocked && data.trend?.length > 0" class="ess-card p-4 sm:p-5">
        <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="text-sm font-bold text-slate-900 dark:text-slate-100">
              Tren Take Home Pay
            </h2>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              12 periode terakhir yang telah dirilis.
            </p>
          </div>
        </div>

        <div class="flex gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-4 lg:grid-cols-6">
          <div
            v-for="point in data.trend"
            :key="point.id"
            class="flex min-w-[128px] shrink-0 flex-col justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 sm:min-w-0 dark:border-slate-800 dark:bg-slate-800/30"
          >
            <span class="truncate text-xs font-medium text-slate-500 dark:text-slate-400">
              {{ point.period_label }}
            </span>
            <div class="my-2.5 flex h-12 items-end">
              <div
                class="w-full rounded-t bg-blue-600 transition-all"
                :style="{
                  height: `${Math.max(16, Math.round((Number(point.total_dibayarkan || 0) / maxTrendValue) * 100))}%`,
                }"
              />
            </div>
            <span class="truncate text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {{ formatCurrency(point.total_dibayarkan) }}
            </span>
          </div>
        </div>
      </article>

      <!-- Payslip History List -->
      <article class="ess-card overflow-hidden">
        <div class="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5 dark:border-slate-800">
          <div>
            <h2 class="text-base font-bold text-slate-900 dark:text-slate-100">Arsip Slip Gaji</h2>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              {{ data.payslips?.length || 0 }} periode tersedia.
            </p>
          </div>

          <select
            id="payslip-year-filter"
            v-model="selectedYear"
            aria-label="Filter Tahun"
            class="ess-input w-full sm:w-40"
            @change="loadPayslips"
          >
            <option value="">Semua Tahun</option>
            <option v-for="year in data.available_years" :key="year" :value="String(year)">
              Tahun {{ year }}
            </option>
          </select>
        </div>

        <div v-if="!data.payslips?.length" class="px-4 py-14 text-center">
          <UIcon name="i-lucide-wallet-cards" class="mx-auto size-9 text-slate-300 dark:text-slate-600" />
          <p class="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
            Belum ada slip gaji yang dirilis
          </p>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Slip gaji akan muncul otomatis setelah payroll periode terkait dikunci HR.
          </p>
        </div>

        <div v-else class="divide-y divide-slate-100 dark:divide-slate-800">
          <div
            v-for="item in data.payslips"
            :key="item.id"
            class="flex flex-col gap-3.5 p-4 transition hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between sm:px-5 dark:hover:bg-slate-800/40"
          >
            <div class="min-w-0 space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-sm font-bold text-slate-900 dark:text-slate-100 sm:text-base">
                  {{ item.period_label }}
                </span>
                <span class="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                  Final
                </span>
                <span
                  v-if="item.inquiries_count > 0"
                  class="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300"
                >
                  {{ item.inquiries_count }} Pertanyaan
                </span>
              </div>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                {{ formatDate(item.periode_start) }} – {{ formatDate(item.periode_end) }} · Hadir
                {{ item.hadir }}/{{ item.hari_kerja }} hari
              </p>
            </div>

            <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
              <div class="flex items-baseline justify-between rounded-xl bg-slate-50 px-3 py-2 sm:block sm:bg-transparent sm:p-0 sm:text-right dark:bg-slate-800/40 sm:dark:bg-transparent">
                <span class="text-xs text-slate-500 dark:text-slate-400">Take Home Pay</span>
                <span class="block text-sm font-bold tabular-nums text-slate-900 sm:text-base dark:text-slate-100">
                  {{ formatCurrency(item.total_dibayarkan) }}
                </span>
              </div>

              <div class="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                <button
                  type="button"
                  class="ess-secondary-btn justify-center py-2 text-xs"
                  @click="openDetail(item.id)"
                >
                  <UIcon name="i-lucide-file-text" class="size-3.5" />
                  <span>Rincian</span>
                </button>
                <button
                  type="button"
                  class="ess-primary-btn justify-center py-2 text-xs"
                  @click="handleDownloadPdf(item.id)"
                >
                  <UIcon name="i-lucide-download" class="size-3.5" />
                  <span>PDF</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </article>
    </template>

    <!-- 2FA Verification Modal -->
    <div
      v-if="verifyModal.open"
      class="ess-modal-backdrop"
      role="dialog"
      aria-modal="true"
      @click.self="verifyModal.open = false"
    >
      <div class="ess-modal-panel relative w-full max-w-md">
        <div class="ess-modal-header items-start">
          <div>
            <div class="flex items-center gap-2">
              <h3 class="text-base font-bold text-slate-900 dark:text-slate-100">
                Verifikasi Keamanan
              </h3>
              <span class="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                {{ verifyModal.step }}/2
              </span>
            </div>
            <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {{
                verifyModal.step === 1
                  ? 'Masukkan password akun HRIS Anda untuk menerima kode OTP 6 digit.'
                  : 'Masukkan kode OTP 6 digit untuk membuka akses slip gaji selama 10 menit.'
              }}
            </p>
          </div>
          <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-x" @click="verifyModal.open = false" />
        </div>

        <div class="ess-modal-body">
          <form v-if="verifyModal.step === 1" class="space-y-4" @submit.prevent="submitVerify">
            <div>
              <label class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200" for="payslip-password">
                Password Akun
              </label>
              <input
                id="payslip-password"
                v-model="verifyModal.password"
                type="password"
                autocomplete="current-password"
                placeholder="Masukkan password Anda"
                class="ess-input"
              />
            </div>

            <div class="flex justify-end gap-2 pt-1">
              <button type="button" class="ess-secondary-btn" @click="verifyModal.open = false">Batal</button>
              <button type="submit" class="ess-primary-btn" :disabled="verifyModal.submitting">
                {{ verifyModal.submitting ? 'Memproses...' : 'Lanjut & Kirim OTP' }}
              </button>
            </div>
          </form>

          <form v-else class="space-y-4" @submit.prevent="submitVerifyOtp">
            <div class="flex items-center gap-2.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-900 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-200">
              <UIcon
                :name="verifyModal.channel === 'whatsapp' ? 'i-lucide-message-circle' : 'i-lucide-mail'"
                class="size-4 shrink-0"
              />
              <span>
                OTP dikirim ke
                <strong>{{ verifyModal.channel === 'whatsapp' ? 'WhatsApp' : 'Email' }}</strong>
                ({{ verifyModal.maskedDestination }}) · Berlaku 5 menit.
              </span>
            </div>

            <div>
              <label class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200" for="payslip-otp">
                Kode OTP (6 Digit)
              </label>
              <input
                id="payslip-otp"
                v-model="verifyModal.otp"
                type="text"
                inputmode="numeric"
                maxlength="6"
                autocomplete="one-time-code"
                placeholder="123456"
                class="ess-input text-center font-mono text-lg tracking-[0.35em]"
              />
            </div>

            <div class="flex items-center justify-between gap-2 pt-1">
              <button type="button" class="text-xs font-semibold text-slate-500 hover:text-slate-900" @click="backToPasswordStep">
                ← Kembali
              </button>
              <div class="flex gap-2">
                <button type="button" class="ess-secondary-btn" @click="verifyModal.open = false">Batal</button>
                <button type="submit" class="ess-primary-btn" :disabled="verifyModal.submitting">
                  {{ verifyModal.submitting ? 'Memverifikasi...' : 'Verifikasi & Buka' }}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>

    <!-- Payslip Detail Modal -->
    <div
      v-if="detailModal.open"
      class="ess-modal-backdrop"
      role="dialog"
      aria-modal="true"
      @click.self="detailModal.open = false"
    >
      <div class="ess-modal-panel relative max-h-[90vh] w-full !max-w-4xl">
        <div class="ess-modal-header items-start">
          <div>
            <h3 class="text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">
              Rincian Slip Gaji {{ detailModal.data?.period_label || '' }}
            </h3>
            <p v-if="detailModal.data" class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Periode {{ formatDate(detailModal.data.periode_start) }} – {{ formatDate(detailModal.data.periode_end) }}
            </p>
          </div>
          <div class="flex items-center gap-2">
            <button
              v-if="detailModal.data"
              type="button"
              class="ess-primary-btn py-1.5 text-xs"
              :disabled="detailModal.downloading"
              @click="handleDownloadPdf(detailModal.data.id)"
            >
              <UIcon name="i-lucide-download" class="size-3.5" />
              <span>{{ detailModal.downloading ? 'Mengunduh...' : 'Unduh PDF' }}</span>
            </button>
            <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-x" @click="detailModal.open = false" />
          </div>
        </div>

        <div class="ess-modal-body">
        <div v-if="detailModal.loading" class="py-14 text-center">
          <UIcon name="i-lucide-loader-circle" class="mx-auto size-7 animate-spin text-blue-600" />
          <p class="mt-3 text-sm text-slate-500">Memuat rincian slip gaji...</p>
        </div>

        <div v-else-if="detailModal.data" class="space-y-5">
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div class="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/30">
              <div class="text-xs font-medium text-slate-500 dark:text-slate-400">Total Pendapatan</div>
              <div class="mt-1 text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {{ formatCurrency(detailModal.data.totals.total_pendapatan) }}
              </div>
            </div>
            <div class="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/30">
              <div class="text-xs font-medium text-slate-500 dark:text-slate-400">Total Potongan</div>
              <div class="mt-1 text-lg font-bold tabular-nums text-rose-600 dark:text-rose-400">
                {{ formatCurrency(detailModal.data.totals.total_potongan) }}
              </div>
            </div>
            <div class="rounded-xl border border-blue-200 bg-blue-50/70 p-4 dark:border-blue-500/30 dark:bg-blue-500/10">
              <div class="text-xs font-semibold text-blue-700 dark:text-blue-300">Take Home Pay</div>
              <div class="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {{ formatCurrency(detailModal.data.totals.total_dibayarkan) }}
              </div>
            </div>
          </div>

          <div class="grid gap-4 lg:grid-cols-2">
            <div class="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <h4 class="mb-3 text-sm font-bold text-slate-900 dark:text-slate-100">Komponen Pendapatan</h4>
              <div v-if="detailModal.data.earnings?.length" class="divide-y divide-slate-100 text-sm dark:divide-slate-800">
                <div
                  v-for="(item, idx) in detailModal.data.earnings"
                  :key="idx"
                  class="flex items-center justify-between gap-4 py-2"
                >
                  <span class="text-slate-600 dark:text-slate-300">{{ item.name }}</span>
                  <span class="shrink-0 whitespace-nowrap font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {{ formatCurrency(item.amount) }}
                  </span>
                </div>
              </div>
              <p v-else class="py-2 text-xs text-slate-500">Tidak ada rincian pendapatan.</p>
            </div>

            <div class="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <h4 class="mb-3 text-sm font-bold text-slate-900 dark:text-slate-100">Komponen Potongan</h4>
              <div v-if="detailModal.data.deductions?.length" class="divide-y divide-slate-100 text-sm dark:divide-slate-800">
                <div
                  v-for="(item, idx) in detailModal.data.deductions"
                  :key="idx"
                  class="flex items-center justify-between gap-4 py-2"
                >
                  <span class="text-slate-600 dark:text-slate-300">{{ item.name }}</span>
                  <span class="shrink-0 whitespace-nowrap font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                    {{ formatCurrency(item.amount) }}
                  </span>
                </div>
              </div>
              <p v-else class="py-2 text-xs text-slate-500">Tidak ada potongan pada periode ini.</p>
            </div>
          </div>

          <div class="rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/30">
            <h4 class="text-sm font-bold text-slate-900 dark:text-slate-100">Ringkasan Kehadiran</h4>
            <div class="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-6">
              <div class="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900">
                <div class="text-xs text-slate-500 dark:text-slate-400">Hari Kerja</div>
                <div class="mt-0.5 text-base font-bold text-slate-900 dark:text-slate-100">{{ detailModal.data.attendance.hari_kerja }}</div>
              </div>
              <div class="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900">
                <div class="text-xs text-slate-500 dark:text-slate-400">Hadir</div>
                <div class="mt-0.5 text-base font-bold text-emerald-600 dark:text-emerald-400">{{ detailModal.data.attendance.hadir }}</div>
              </div>
              <div class="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900">
                <div class="text-xs text-slate-500 dark:text-slate-400">Cuti</div>
                <div class="mt-0.5 text-base font-bold text-slate-900 dark:text-slate-100">{{ detailModal.data.attendance.cuti_tahunan }}</div>
              </div>
              <div class="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900">
                <div class="text-xs text-slate-500 dark:text-slate-400">Izin</div>
                <div class="mt-0.5 text-base font-bold text-slate-900 dark:text-slate-100">{{ detailModal.data.attendance.izin }}</div>
              </div>
              <div class="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900">
                <div class="text-xs text-slate-500 dark:text-slate-400">Sakit</div>
                <div class="mt-0.5 text-base font-bold text-slate-900 dark:text-slate-100">
                  {{ detailModal.data.attendance.sakit_surat + detailModal.data.attendance.sakit_tanpa_surat }}
                </div>
              </div>
              <div class="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900">
                <div class="text-xs text-slate-500 dark:text-slate-400">Alpha</div>
                <div class="mt-0.5 text-base font-bold text-rose-600 dark:text-rose-400">{{ detailModal.data.attendance.tanpa_keterangan }}</div>
              </div>
            </div>
          </div>

          <!-- Ask HR -->
          <div class="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <h4 class="text-sm font-bold text-slate-900 dark:text-slate-100">Tanya / Ajukan Pengecekan ke HR</h4>
            <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Menemukan selisih lembur, potongan, atau komponen lain? Kirim pertanyaan langsung ke HR.
            </p>

            <form class="mt-3 space-y-3" @submit.prevent="submitInquiry">
              <select v-model="inquiryForm.category" class="ess-input">
                <option v-for="cat in inquiryCategories" :key="cat.value" :value="cat.value">
                  {{ cat.label }}
                </option>
              </select>

              <textarea
                v-model="inquiryForm.message"
                rows="3"
                placeholder="Jelaskan detail pertanyaan atau komponen yang perlu dicek HR..."
                class="ess-input"
              />

              <div class="flex justify-end">
                <button type="submit" class="ess-primary-btn py-2 text-xs" :disabled="inquiryForm.submitting">
                  {{ inquiryForm.submitting ? 'Mengirim...' : 'Kirim ke HR' }}
                </button>
              </div>
            </form>

            <div v-if="detailModal.data.inquiries?.length" class="mt-4 space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <div class="text-xs font-semibold text-slate-500 dark:text-slate-400">Riwayat Pertanyaan Anda</div>
              <div
                v-for="inq in detailModal.data.inquiries"
                :key="inq.id"
                class="rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/30"
              >
                <div class="flex items-center justify-between gap-2">
                  <UBadge color="info" variant="soft" size="xs">{{ inq.category }}</UBadge>
                  <UBadge :color="inq.status === 'resolved' ? 'success' : 'warning'" variant="soft" size="xs">
                    {{ inq.status }}
                  </UBadge>
                </div>
                <p class="mt-1.5 text-slate-800 dark:text-slate-200">{{ inq.message }}</p>
                <p v-if="inq.hr_response" class="mt-1.5 rounded-lg bg-white p-2 text-slate-600 dark:bg-slate-900 dark:text-slate-300">
                  <strong>Balasan HR:</strong> {{ inq.hr_response }}
                </p>
              </div>
            </div>
          </div>
        </div>
        </div>
      </div>
    </div>
  </section>
</template>
