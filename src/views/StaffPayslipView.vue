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
  <section class="recruitment-page space-y-6 p-4 sm:p-6 lg:p-8">
    <AlertToastBridge :message="successMessage" :error="errorMessage" />

    <UCard>
      <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div class="flex items-center gap-2">
            <h2 class="text-2xl font-semibold text-highlighted">Riwayat &amp; Slip Gaji</h2>
            <UBadge :color="isUnlocked ? 'success' : 'warning'" variant="subtle">
              {{ isUnlocked ? `Terbuka · ${remainingLabel}` : 'Terkunci' }}
            </UBadge>
          </div>
          <p class="mt-2 text-sm text-muted">
            Arsip slip gaji resmi yang telah dikunci dan dirilis oleh HR. Nominal dilindungi verifikasi password akun dan enkripsi PDF.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <UButton
            v-if="isUnlocked"
            color="neutral"
            variant="outline"
            :icon="showAmounts ? 'i-lucide-eye-off' : 'i-lucide-eye'"
            @click="showAmounts = !showAmounts"
          >
            {{ showAmounts ? 'Sembunyikan Nominal' : 'Tampilkan Nominal' }}
          </UButton>
          <UButton
            v-if="isUnlocked"
            color="warning"
            variant="soft"
            icon="i-lucide-lock"
            @click="lockSession"
          >
            Kunci Sekarang
          </UButton>
          <UButton
            v-else
            color="primary"
            icon="i-lucide-shield-check"
            @click="openVerifyModal(null)"
          >
            Verifikasi untuk Buka Nominal
          </UButton>
        </div>
      </div>
    </UCard>

    <div
      v-if="!isUnlocked"
      class="flex flex-col gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm sm:flex-row sm:items-center sm:justify-between"
    >
      <div class="flex items-start gap-3">
        <UIcon name="i-lucide-lock-keyhole" class="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400" />
        <div>
          <p class="font-semibold text-highlighted">Mode Privasi Aktif</p>
          <p class="mt-0.5 text-muted">
            Untuk keamanan data gaji Anda, nominal tidak dikirim sebelum verifikasi password akun. Sesi akses otomatis terkunci setelah 10 menit.
          </p>
        </div>
      </div>
      <UButton color="primary" size="sm" @click="openVerifyModal(null)">
        Verifikasi Password
      </UButton>
    </div>

    <div
      v-if="loading"
      class="rounded-xl border border-default bg-default py-20 text-center"
    >
      <UIcon name="i-lucide-loader-circle" class="mx-auto size-7 animate-spin text-primary" />
      <p class="mt-3 text-sm text-muted">Memuat riwayat slip gaji...</p>
    </div>

    <template v-else-if="data">
      <!-- Trend Chart (visible when unlocked) -->
      <UCard v-if="isUnlocked && data.trend?.length > 0">
        <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="text-base font-semibold text-highlighted">Tren Take Home Pay (12 Periode Terakhir)</h3>
            <p class="text-xs text-muted">
              {{ showAmounts ? 'Klik periode di daftar bawah untuk melihat rincian komponen.' : 'Klik "Tampilkan Nominal" untuk melihat angka pada grafik.' }}
            </p>
          </div>
          <UBadge color="info" variant="subtle">{{ data.employee?.pdf_password_hint }}</UBadge>
        </div>

        <div class="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          <div
            v-for="point in data.trend"
            :key="point.id"
            class="flex flex-col justify-between rounded-xl border border-default bg-elevated/40 p-3"
          >
            <div class="text-xs font-medium text-muted">{{ point.period_label }}</div>
            <div class="my-3 h-16 flex items-end">
              <div
                class="w-full rounded-t-md bg-primary/80 transition-all"
                :style="{
                  height: `${Math.max(14, Math.round((Number(point.total_dibayarkan || 0) / maxTrendValue) * 100))}%`,
                }"
              />
            </div>
            <div class="text-xs font-semibold text-highlighted">
              {{ formatCurrency(point.total_dibayarkan) }}
            </div>
          </div>
        </div>
      </UCard>

      <!-- Filter + Payslip History List -->
      <div class="overflow-hidden rounded-xl border border-default bg-default">
        <div class="flex flex-col gap-3 border-b border-default px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 class="text-base font-semibold text-highlighted">Arsip Slip Gaji</h3>
            <p class="text-xs text-muted">Menampilkan {{ data.payslips?.length || 0 }} periode yang sudah dirilis HR.</p>
          </div>

          <div class="flex items-center gap-2">
            <label class="text-xs font-medium text-muted" for="payslip-year-filter">Tahun:</label>
            <select
              id="payslip-year-filter"
              v-model="selectedYear"
              class="rounded-lg border border-default bg-default px-3 py-1.5 text-sm text-highlighted"
              @change="loadPayslips"
            >
              <option value="">Semua Tahun</option>
              <option v-for="year in data.available_years" :key="year" :value="String(year)">
                {{ year }}
              </option>
            </select>
          </div>
        </div>

        <div v-if="!data.payslips?.length" class="py-16 text-center">
          <UIcon name="i-lucide-wallet-cards" class="mx-auto size-10 text-muted" />
          <p class="mt-3 text-sm font-medium text-highlighted">Belum ada slip gaji yang dirilis.</p>
          <p class="mt-1 text-xs text-muted">Slip gaji akan tampil otomatis setelah payroll periode terkait dikunci dan dikirim HR.</p>
        </div>

        <div v-else class="divide-y divide-default">
          <div
            v-for="item in data.payslips"
            :key="item.id"
            class="flex flex-col gap-4 px-5 py-4 transition hover:bg-elevated/40 sm:flex-row sm:items-center sm:justify-between"
          >
            <div class="space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-base font-semibold text-highlighted">{{ item.period_label }}</span>
                <UBadge color="success" variant="subtle" size="xs">Final &amp; Dirilis</UBadge>
                <UBadge v-if="item.inquiries_count > 0" color="info" variant="subtle" size="xs">
                  {{ item.inquiries_count }} Pertanyaan HR
                </UBadge>
              </div>
              <p class="text-xs text-muted">
                Periode {{ formatDate(item.periode_start) }} – {{ formatDate(item.periode_end) }} · Hadir {{ item.hadir }}/{{ item.hari_kerja }} hari
              </p>
            </div>

            <div class="flex flex-wrap items-center gap-4">
              <div class="text-left sm:text-right">
                <div class="text-xs text-muted">Take Home Pay</div>
                <div class="text-base font-bold text-highlighted">
                  {{ formatCurrency(item.total_dibayarkan) }}
                </div>
              </div>

              <div class="flex items-center gap-2">
                <UButton
                  size="sm"
                  color="neutral"
                  variant="outline"
                  icon="i-lucide-file-text"
                  @click="openDetail(item.id)"
                >
                  Rincian
                </UButton>
                <UButton
                  size="sm"
                  color="primary"
                  variant="soft"
                  icon="i-lucide-download"
                  @click="handleDownloadPdf(item.id)"
                >
                  PDF
                </UButton>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- 2FA Verification Modal (Step 1: Password -> Step 2: OTP WhatsApp/Email) -->
    <div
      v-if="verifyModal.open"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      @click.self="verifyModal.open = false"
    >
      <div class="w-full max-w-md rounded-2xl border border-default bg-default p-6 shadow-xl">
        <div class="flex items-start justify-between gap-3">
          <div>
            <div class="flex items-center gap-2">
              <h3 class="text-lg font-semibold text-highlighted">Verifikasi Keamanan (2FA)</h3>
              <UBadge color="primary" variant="subtle" size="xs">
                Langkah {{ verifyModal.step }}/2
              </UBadge>
            </div>
            <p class="mt-1 text-xs text-muted">
              {{
                verifyModal.step === 1
                  ? 'Masukkan password akun HRIS Anda untuk menerima kode OTP 6 digit via WhatsApp / Email.'
                  : 'Masukkan kode OTP 6 digit yang telah dikirim untuk membuka slip gaji selama 10 menit.'
              }}
            </p>
          </div>
          <UButton color="neutral" variant="ghost" icon="i-lucide-x" @click="verifyModal.open = false" />
        </div>

        <!-- Step 1: Password -->
        <form v-if="verifyModal.step === 1" class="mt-5 space-y-4" @submit.prevent="submitVerify">
          <div>
            <label class="mb-1.5 block text-xs font-medium text-highlighted" for="payslip-password">
              Password Akun
            </label>
            <input
              id="payslip-password"
              v-model="verifyModal.password"
              type="password"
              autocomplete="current-password"
              placeholder="Masukkan password Anda"
              class="w-full rounded-xl border border-default bg-default px-3.5 py-2.5 text-sm text-highlighted focus:border-primary focus:outline-none"
            />
          </div>

          <div class="flex justify-end gap-2">
            <UButton color="neutral" variant="outline" type="button" @click="verifyModal.open = false">
              Batal
            </UButton>
            <UButton color="primary" type="submit" :loading="verifyModal.submitting">
              Lanjut &amp; Kirim OTP
            </UButton>
          </div>
        </form>

        <!-- Step 2: OTP -->
        <form v-else class="mt-5 space-y-4" @submit.prevent="submitVerifyOtp">
          <div class="flex items-center gap-2.5 rounded-xl border border-primary/25 bg-primary/10 px-3.5 py-2.5 text-xs">
            <UIcon
              :name="verifyModal.channel === 'whatsapp' ? 'i-lucide-message-circle' : 'i-lucide-mail'"
              class="size-4 shrink-0 text-primary"
            />
            <span class="text-highlighted">
              OTP dikirim ke
              <strong>{{ verifyModal.channel === 'whatsapp' ? 'WhatsApp' : 'Email' }}</strong>
              ({{ verifyModal.maskedDestination }}) · Berlaku 5 menit.
            </span>
          </div>

          <div>
            <label class="mb-1.5 block text-xs font-medium text-highlighted" for="payslip-otp">
              Kode OTP (6 Digit)
            </label>
            <input
              id="payslip-otp"
              v-model="verifyModal.otp"
              type="text"
              inputmode="numeric"
              maxlength="6"
              autocomplete="one-time-code"
              placeholder="Contoh: 123456"
              class="w-full rounded-xl border border-default bg-default px-3.5 py-2.5 text-center font-mono text-lg tracking-[0.35em] text-highlighted focus:border-primary focus:outline-none"
            />
          </div>

          <div class="flex items-center justify-between gap-2">
            <UButton color="neutral" variant="ghost" size="sm" type="button" @click="backToPasswordStep">
              Kembali
            </UButton>
            <div class="flex gap-2">
              <UButton color="neutral" variant="outline" type="button" @click="verifyModal.open = false">
                Batal
              </UButton>
              <UButton color="primary" type="submit" :loading="verifyModal.submitting">
                Verifikasi &amp; Buka
              </UButton>
            </div>
          </div>
        </form>
      </div>
    </div>

    <!-- Payslip Detail Modal -->
    <div
      v-if="detailModal.open"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 sm:p-6 backdrop-blur-xs"
      @click.self="detailModal.open = false"
    >
      <div class="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-default bg-default p-6 sm:p-8 shadow-xl">
        <div class="flex flex-wrap items-start justify-between gap-4 border-b border-default pb-5">
          <div>
            <h3 class="text-xl font-semibold text-highlighted">
              Rincian Slip Gaji {{ detailModal.data?.period_label || '' }}
            </h3>
            <p v-if="detailModal.data" class="mt-1 text-sm text-muted">
              Periode {{ formatDate(detailModal.data.periode_start) }} – {{ formatDate(detailModal.data.periode_end) }}
            </p>
          </div>
          <div class="flex items-center gap-2.5">
            <UButton
              v-if="detailModal.data"
              size="sm"
              color="primary"
              icon="i-lucide-download"
              :loading="detailModal.downloading"
              @click="handleDownloadPdf(detailModal.data.id)"
            >
              Unduh PDF Terenkripsi
            </UButton>
            <UButton color="neutral" variant="ghost" icon="i-lucide-x" @click="detailModal.open = false" />
          </div>
        </div>

        <div v-if="detailModal.loading" class="py-16 text-center">
          <UIcon name="i-lucide-loader-circle" class="mx-auto size-7 animate-spin text-primary" />
          <p class="mt-3 text-sm text-muted">Memuat rincian slip gaji...</p>
        </div>

        <div v-else-if="detailModal.data" class="mt-6 space-y-6">
          <div class="grid gap-4 sm:grid-cols-3">
            <div class="rounded-xl border border-default bg-elevated/40 p-4 sm:p-5">
              <div class="text-xs font-medium text-muted">Total Pendapatan</div>
              <div class="mt-1.5 text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {{ formatCurrency(detailModal.data.totals.total_pendapatan) }}
              </div>
            </div>
            <div class="rounded-xl border border-default bg-elevated/40 p-4 sm:p-5">
              <div class="text-xs font-medium text-muted">Total Potongan</div>
              <div class="mt-1.5 text-xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
                {{ formatCurrency(detailModal.data.totals.total_potongan) }}
              </div>
            </div>
            <div class="rounded-xl border border-primary/30 bg-primary/10 p-4 sm:p-5">
              <div class="text-xs font-medium text-primary">Take Home Pay</div>
              <div class="mt-1.5 text-2xl font-bold tabular-nums text-highlighted">
                {{ formatCurrency(detailModal.data.totals.total_dibayarkan) }}
              </div>
            </div>
          </div>

          <div class="grid gap-5 lg:grid-cols-2">
            <div class="rounded-xl border border-default bg-default p-5">
              <h4 class="mb-3 text-sm font-semibold text-highlighted">Komponen Pendapatan</h4>
              <div v-if="detailModal.data.earnings?.length" class="divide-y divide-default text-sm">
                <div
                  v-for="(item, idx) in detailModal.data.earnings"
                  :key="idx"
                  class="flex items-center justify-between gap-6 py-2.5 first:pt-1 last:pb-1"
                >
                  <span class="text-muted leading-relaxed">{{ item.name }}</span>
                  <span class="shrink-0 whitespace-nowrap font-semibold tabular-nums text-highlighted">
                    {{ formatCurrency(item.amount) }}
                  </span>
                </div>
              </div>
              <p v-else class="py-2 text-xs text-muted">Tidak ada rincian pendapatan.</p>
            </div>

            <div class="rounded-xl border border-default bg-default p-5">
              <h4 class="mb-3 text-sm font-semibold text-highlighted">Komponen Potongan</h4>
              <div v-if="detailModal.data.deductions?.length" class="divide-y divide-default text-sm">
                <div
                  v-for="(item, idx) in detailModal.data.deductions"
                  :key="idx"
                  class="flex items-center justify-between gap-6 py-2.5 first:pt-1 last:pb-1"
                >
                  <span class="text-muted leading-relaxed">{{ item.name }}</span>
                  <span class="shrink-0 whitespace-nowrap font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                    {{ formatCurrency(item.amount) }}
                  </span>
                </div>
              </div>
              <p v-else class="py-2 text-xs text-muted">Tidak ada potongan pada periode ini.</p>
            </div>
          </div>

          <div class="rounded-xl border border-default bg-elevated/30 p-5">
            <h4 class="text-sm font-semibold text-highlighted">Ringkasan Kehadiran Periode Ini</h4>
            <div class="mt-3.5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <div class="rounded-lg border border-default bg-default px-3.5 py-2.5">
                <div class="text-xs text-muted">Hari Kerja</div>
                <div class="mt-1 text-base font-bold text-highlighted">{{ detailModal.data.attendance.hari_kerja }}</div>
              </div>
              <div class="rounded-lg border border-default bg-default px-3.5 py-2.5">
                <div class="text-xs text-muted">Hadir</div>
                <div class="mt-1 text-base font-bold text-emerald-600 dark:text-emerald-400">{{ detailModal.data.attendance.hadir }}</div>
              </div>
              <div class="rounded-lg border border-default bg-default px-3.5 py-2.5">
                <div class="text-xs text-muted">Cuti</div>
                <div class="mt-1 text-base font-bold text-highlighted">{{ detailModal.data.attendance.cuti_tahunan }}</div>
              </div>
              <div class="rounded-lg border border-default bg-default px-3.5 py-2.5">
                <div class="text-xs text-muted">Izin</div>
                <div class="mt-1 text-base font-bold text-highlighted">{{ detailModal.data.attendance.izin }}</div>
              </div>
              <div class="rounded-lg border border-default bg-default px-3.5 py-2.5">
                <div class="text-xs text-muted">Sakit</div>
                <div class="mt-1 text-base font-bold text-highlighted">
                  {{ detailModal.data.attendance.sakit_surat + detailModal.data.attendance.sakit_tanpa_surat }}
                </div>
              </div>
              <div class="rounded-lg border border-default bg-default px-3.5 py-2.5">
                <div class="text-xs text-muted">Alpha</div>
                <div class="mt-1 text-base font-bold text-rose-600 dark:text-rose-400">{{ detailModal.data.attendance.tanpa_keterangan }}</div>
              </div>
            </div>
          </div>

          <!-- Ask HR / Correction Request -->
          <div class="rounded-xl border border-default bg-default p-5 sm:p-6">
            <h4 class="text-sm font-semibold text-highlighted">Tanya / Ajukan Pengecekan ke HR</h4>
            <p class="mt-1 text-xs text-muted">
              Menemukan selisih lembur, potongan, atau komponen lain? Kirim pertanyaan langsung ke HR untuk periode ini.
            </p>

            <form class="mt-4 space-y-3.5" @submit.prevent="submitInquiry">
              <select
                v-model="inquiryForm.category"
                class="w-full rounded-lg border border-default bg-default px-3.5 py-2.5 text-sm text-highlighted"
              >
                <option v-for="cat in inquiryCategories" :key="cat.value" :value="cat.value">
                  {{ cat.label }}
                </option>
              </select>

              <textarea
                v-model="inquiryForm.message"
                rows="3"
                placeholder="Jelaskan detail pertanyaan atau komponen yang perlu dicek HR..."
                class="w-full rounded-lg border border-default bg-default px-3.5 py-2.5 text-sm text-highlighted"
              />

              <div class="flex justify-end">
                <UButton size="sm" color="primary" type="submit" :loading="inquiryForm.submitting">
                  Kirim ke HR
                </UButton>
              </div>
            </form>

            <div v-if="detailModal.data.inquiries?.length" class="mt-4 space-y-2 border-t border-default pt-3">
              <div class="text-xs font-semibold text-muted">Riwayat Pertanyaan Anda</div>
              <div
                v-for="inq in detailModal.data.inquiries"
                :key="inq.id"
                class="rounded-lg border border-default bg-elevated/30 p-3 text-xs"
              >
                <div class="flex items-center justify-between gap-2">
                  <UBadge color="info" variant="subtle" size="xs">{{ inq.category }}</UBadge>
                  <UBadge :color="inq.status === 'resolved' ? 'success' : 'warning'" variant="subtle" size="xs">
                    {{ inq.status }}
                  </UBadge>
                </div>
                <p class="mt-1.5 text-highlighted">{{ inq.message }}</p>
                <p v-if="inq.hr_response" class="mt-1.5 rounded bg-default p-2 text-muted">
                  <strong>Balasan HR:</strong> {{ inq.hr_response }}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
