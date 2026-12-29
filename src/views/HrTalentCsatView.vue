<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import QRCode from 'qrcode'
import EmployeeSelect from '../components/EmployeeSelect.vue'
import {
  assignHrCsatTargets,
  auditHrCsatResponse,
  createHrCsatIndicator,
  deleteHrCsatIndicator,
  followUpHrCsatResponse,
  generateMissingHrCsatQrCards,
  getHrCsatIndicators,
  getHrCsatQrCards,
  getHrCsatResponses,
  getHrCsatSummary,
  getHrCsatTargets,
  notifyHrCsatUnderTargets,
  reevaluateHrCsat,
  rotateHrCsatQrCard,
  toggleHrCsatQrCard,
  updateHrCsatIndicator,
} from '../services/csatService'
import { askConfirmation } from '../utils/confirmDialog'
import { apiError } from '../utils/formatters'

const toIso = (d) => d.toISOString().slice(0, 10)
const today = new Date()
const thirtyDaysAgo = new Date(today.getTime() - 29 * 86400000)

const activeTab = ref('overview')
const activePreset = ref('30d')
const startDate = ref(toIso(thirtyDaysAgo))
const endDate = ref(toIso(today))
const department = ref('all')
const employeeNik = ref('')

const loadingSummary = ref(false)
const loadingResponses = ref(false)
const loadingQr = ref(false)
const loadingIndicators = ref(false)
const reevaluating = ref(false)
const message = ref('')
const errorMessage = ref('')

const summary = ref(null)
const responsesData = ref({ items: [], meta: { total: 0, page: 1, per_page: 10, total_pages: 1 } })
const qrCardsData = ref({ items: [], missing_count: 0 })
const indicators = ref([])

// Client-side pagination (10 rows / page)
const PAGE_SIZE = 10
const rankingPage = ref(1)
const targetPage = ref(1)
const qrPage = ref(1)

// Target & Saldo state
const targetMonth = ref(toIso(today).slice(0, 7))
const targetDepartment = ref('all')
const targetStatusFilter = ref('all')
const targetSearch = ref('')
const loadingTargets = ref(false)
const targetsData = ref({
  period_month: toIso(today).slice(0, 7),
  period_label: '',
  summary: { assigned_employees: 0, achieved_count: 0, under_count: 0, total_target: 0, total_achieved: 0 },
  items: [],
})
const selectedTargetNiks = ref([])
const showTargetModal = ref(false)
const savingTarget = ref(false)
const notifyingTargets = ref(false)
const notifyingSingleNik = ref('')
const targetForm = reactive({
  mode: 'single', // 'single' | 'selected' | 'department'
  employee_nik: '',
  employee_name: '',
  department: '',
  target_count: 50,
  scope: 'default', // 'default' | 'month'
})

// Response / Audit filters
const validityFilter = ref('all')
const npsFilter = ref('all')
const followUpFilter = ref('all')
const criticalOnly = ref(false)
const respSearch = ref('')
const respPage = ref(1)
const respPerPage = ref(10)

// QR tab state
const qrSearch = ref('')
const qrDepartment = ref('all')
const qrBusyNik = ref('')
const generatingMissing = ref(false)
const qrModalItem = ref(null)
const qrDataUrl = ref('')
const copiedNik = ref('')

// Audit modal
const auditModalItem = ref(null)
const auditDecision = ref('approve')
const auditNote = ref('')
const savingAudit = ref(false)

// Follow-up modal
const followUpModalItem = ref(null)
const followUpStatus = ref('contacted')
const followUpNotes = ref('')
const savingFollowUp = ref(false)

// Indicator form modal
const showIndicatorModal = ref(false)
const editingIndicatorId = ref(null)
const savingIndicator = ref(false)
const indicatorForm = reactive({
  label: '',
  code: '',
  description: '',
  sort_order: 1,
  is_active: true,
})

const fmtNum = (n) => new Intl.NumberFormat('id-ID').format(Number(n) || 0)

const emptyKpi = {
  csat_count: 0,
  csat_pct: 0,
  csat_avg: 0,
  nps_count: 0,
  nps_score: 0,
  promoters: 0,
  passives: 0,
  detractors: 0,
  promoter_pct: 0,
  passive_pct: 0,
  detractor_pct: 0,
  total_counted: 0,
  total_submitted: 0,
  excluded_total: 0,
  excluded_attendance_count: 0,
  excluded_suspect_count: 0,
  open_cases: 0,
  contacted_cases: 0,
  resolved_cases: 0,
}

const kpi = computed(() => summary.value?.kpi || emptyKpi)
const npsDisplay = computed(() =>
  kpi.value.nps_score > 0 ? `+${kpi.value.nps_score}` : `${kpi.value.nps_score}`,
)
const availableDepartments = computed(() => summary.value?.filter_options?.departments || [])
const availableEmployees = computed(() => summary.value?.filter_options?.employees || [])
const recentTrend = computed(() => (summary.value?.trend || []).slice(-14))
const maxTrendVal = computed(() =>
  Math.max(1, ...recentTrend.value.map((t) => Number(t.responses || 0) + Number(t.excluded || 0))),
)

function buildPageRange(total, current) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const pages = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  if (start > 2) pages.push(-1)
  for (let i = start; i <= end; i++) pages.push(i)
  if (end < total - 1) pages.push(-2)
  pages.push(total)
  return pages
}

function rangeLabel(total, page, perPage = PAGE_SIZE) {
  if (!total) return '0 data'
  const start = (page - 1) * perPage + 1
  const end = Math.min(total, page * perPage)
  return `${fmtNum(start)}–${fmtNum(end)} dari ${fmtNum(total)}`
}

// Ranking Karyawan pagination (10/hal)
const rankingItems = computed(() => summary.value?.employees || [])
const rankingTotalPages = computed(() => Math.max(1, Math.ceil(rankingItems.value.length / PAGE_SIZE)))
const paginatedRanking = computed(() => {
  const start = (rankingPage.value - 1) * PAGE_SIZE
  return rankingItems.value.slice(start, start + PAGE_SIZE)
})

// Target & Saldo pagination (10/hal)
const targetItems = computed(() => targetsData.value?.items || [])
const targetTotalPages = computed(() => Math.max(1, Math.ceil(targetItems.value.length / PAGE_SIZE)))
const paginatedTargets = computed(() => {
  const start = (targetPage.value - 1) * PAGE_SIZE
  return targetItems.value.slice(start, start + PAGE_SIZE)
})
const allCurrentPageTargetsSelected = computed(
  () =>
    paginatedTargets.value.length > 0 &&
    paginatedTargets.value.every((i) => selectedTargetNiks.value.includes(i.nik)),
)

// QR ID Card pagination (10/hal)
const qrItems = computed(() => qrCardsData.value?.items || [])
const qrTotalPages = computed(() => Math.max(1, Math.ceil(qrItems.value.length / PAGE_SIZE)))
const paginatedQrCards = computed(() => {
  const start = (qrPage.value - 1) * PAGE_SIZE
  return qrItems.value.slice(start, start + PAGE_SIZE)
})

function applyDatePreset(preset) {
  activePreset.value = preset
  const now = new Date()
  let start = new Date(now)
  if (preset === '7d') start = new Date(now.getTime() - 6 * 86400000)
  else if (preset === '30d') start = new Date(now.getTime() - 29 * 86400000)
  else if (preset === '90d') start = new Date(now.getTime() - 89 * 86400000)
  else if (preset === 'month') start = new Date(now.getFullYear(), now.getMonth(), 1)
  startDate.value = toIso(start)
  endDate.value = toIso(now)
  reloadAnalytics()
}

function onCustomDateChange() {
  activePreset.value = 'custom'
  reloadAnalytics()
}

async function loadSummary() {
  loadingSummary.value = true
  errorMessage.value = ''
  try {
    const { data } = await getHrCsatSummary({
      start_date: startDate.value,
      end_date: endDate.value,
      department: department.value,
      employee_nik: employeeNik.value || 'all',
    })
    summary.value = data?.data || null
    rankingPage.value = 1
  } catch (err) {
    errorMessage.value = apiError(err)
  } finally {
    loadingSummary.value = false
  }
}

async function loadResponses() {
  loadingResponses.value = true
  try {
    const { data } = await getHrCsatResponses({
      start_date: startDate.value,
      end_date: endDate.value,
      department: department.value,
      employee_nik: employeeNik.value || 'all',
      validity_status: validityFilter.value,
      nps_category: npsFilter.value,
      follow_up_status: followUpFilter.value,
      critical_only: criticalOnly.value ? 1 : 0,
      search: respSearch.value.trim() || undefined,
      page: respPage.value,
      per_page: respPerPage.value,
    })
    responsesData.value = data?.data || {
      items: [],
      meta: { total: 0, page: 1, per_page: respPerPage.value, total_pages: 1 },
    }
  } catch (err) {
    errorMessage.value = apiError(err)
  } finally {
    loadingResponses.value = false
  }
}

async function loadQrCards() {
  loadingQr.value = true
  try {
    const { data } = await getHrCsatQrCards({
      search: qrSearch.value.trim() || undefined,
      department: qrDepartment.value,
    })
    qrCardsData.value = data?.data || { items: [], missing_count: 0 }
    qrPage.value = 1
  } catch (err) {
    errorMessage.value = apiError(err)
  } finally {
    loadingQr.value = false
  }
}

async function loadIndicators() {
  loadingIndicators.value = true
  try {
    const { data } = await getHrCsatIndicators()
    indicators.value = data?.data || []
  } catch (err) {
    errorMessage.value = apiError(err)
  } finally {
    loadingIndicators.value = false
  }
}

async function loadTargets() {
  loadingTargets.value = true
  try {
    const { data } = await getHrCsatTargets({
      period_month: targetMonth.value,
      department: targetDepartment.value,
      status: targetStatusFilter.value,
      search: targetSearch.value.trim() || undefined,
    })
    targetsData.value = data?.data || targetsData.value
    targetPage.value = 1
    selectedTargetNiks.value = []
  } catch (err) {
    errorMessage.value = apiError(err)
  } finally {
    loadingTargets.value = false
  }
}

function openBulkTargetModal() {
  if (selectedTargetNiks.value.length > 0) {
    targetForm.mode = 'selected'
  } else {
    targetForm.mode = 'department'
  }
  targetForm.employee_nik = ''
  targetForm.employee_name = ''
  targetForm.department = targetDepartment.value !== 'all' ? targetDepartment.value : (availableDepartments.value[0] || '')
  targetForm.target_count = 50
  targetForm.scope = 'default'
  showTargetModal.value = true
}

function openSingleTargetModal(item) {
  targetForm.mode = 'single'
  targetForm.employee_nik = item.nik
  targetForm.employee_name = item.nama_karyawan
  targetForm.target_count = item.target > 0 ? item.target : 50
  targetForm.scope = item.month_override !== null ? 'month' : 'default'
  showTargetModal.value = true
}

function toggleSelectAllTargets(checked) {
  const pageNiks = paginatedTargets.value.map((i) => i.nik)
  if (checked) {
    selectedTargetNiks.value = Array.from(new Set([...selectedTargetNiks.value, ...pageNiks]))
  } else {
    selectedTargetNiks.value = selectedTargetNiks.value.filter((nik) => !pageNiks.includes(nik))
  }
}

async function saveTargetAssignment() {
  savingTarget.value = true
  message.value = ''
  errorMessage.value = ''
  try {
    const payload = {
      target_count: Math.max(0, Number(targetForm.target_count) || 0),
      scope: targetForm.scope,
      period_month: targetMonth.value,
    }
    if (targetForm.mode === 'single') {
      if (!targetForm.employee_nik) {
        errorMessage.value = 'Pilih karyawan terlebih dahulu.'
        savingTarget.value = false
        return
      }
      payload.employee_niks = [targetForm.employee_nik]
    } else if (targetForm.mode === 'selected') {
      payload.employee_niks = [...selectedTargetNiks.value]
    } else {
      payload.department = targetForm.department
    }

    const { data } = await assignHrCsatTargets(payload)
    message.value = data?.message || 'Target berhasil disimpan.'
    showTargetModal.value = false
    await loadTargets()
  } catch (err) {
    errorMessage.value = apiError(err)
  } finally {
    savingTarget.value = false
  }
}

async function handleNotifyUnderTarget(nik = null) {
  if (!nik) {
    const ok = await askConfirmation({
      title: 'Kirim Pengingat Target CSAT',
      message: `Kirim notifikasi (web & mobile) ke semua karyawan yang belum memenuhi target bulan ${targetsData.value.period_label || targetMonth.value}?`,
      confirmLabel: 'Kirim',
      color: 'primary',
    })
    if (!ok) return
    notifyingTargets.value = true
  } else {
    notifyingSingleNik.value = nik
  }

  message.value = ''
  errorMessage.value = ''
  try {
    const { data } = await notifyHrCsatUnderTargets({
      period_month: targetMonth.value,
      employee_nik: nik || undefined,
    })
    message.value = data?.message || 'Pengingat terkirim.'
    await loadTargets()
  } catch (err) {
    errorMessage.value = apiError(err)
  } finally {
    notifyingTargets.value = false
    notifyingSingleNik.value = ''
  }
}

async function reloadAnalytics() {
  respPage.value = 1
  await Promise.all([loadSummary(), loadResponses()])
}

function switchTab(tab) {
  activeTab.value = tab
  if (tab === 'targets' && !targetsData.value.items.length) {
    loadTargets()
  } else if (tab === 'qr-cards' && !qrCardsData.value.items.length) {
    loadQrCards()
  } else if (tab === 'indicators' && !indicators.value.length) {
    loadIndicators()
  }
}

function filterByEmployee(nik) {
  employeeNik.value = employeeNik.value === nik ? '' : nik
  reloadAnalytics()
}

function jumpToResponses(preset) {
  activeTab.value = 'responses'
  validityFilter.value = preset.validity || 'all'
  npsFilter.value = preset.nps || 'all'
  followUpFilter.value = preset.followUp || 'all'
  criticalOnly.value = Boolean(preset.critical)
  respPage.value = 1
  loadResponses()
}

async function handleReevaluate() {
  reevaluating.value = true
  message.value = ''
  errorMessage.value = ''
  try {
    const { data } = await reevaluateHrCsat({
      start_date: startDate.value,
      end_date: endDate.value,
      employee_nik: employeeNik.value || undefined,
    })
    message.value = data?.message || 'Evaluasi ulang selesai.'
    await reloadAnalytics()
  } catch (err) {
    errorMessage.value = apiError(err)
  } finally {
    reevaluating.value = false
  }
}

function openAuditModal(item) {
  auditModalItem.value = item
  auditDecision.value = item.is_counted ? 'exclude' : 'approve'
  auditNote.value = item.audit_note || ''
}

async function saveAudit() {
  if (!auditModalItem.value) return
  savingAudit.value = true
  message.value = ''
  errorMessage.value = ''
  try {
    const { data } = await auditHrCsatResponse(auditModalItem.value.id, {
      decision: auditDecision.value,
      audit_note: auditNote.value.trim() || null,
    })
    message.value = data?.message || 'Status audit diperbarui.'
    auditModalItem.value = null
    await reloadAnalytics()
  } catch (err) {
    errorMessage.value = apiError(err)
  } finally {
    savingAudit.value = false
  }
}

function openFollowUpModal(item) {
  followUpModalItem.value = item
  followUpStatus.value = item.follow_up_status === 'none' ? 'contacted' : item.follow_up_status
  followUpNotes.value = item.follow_up_notes || ''
}

async function saveFollowUp() {
  if (!followUpModalItem.value) return
  savingFollowUp.value = true
  message.value = ''
  errorMessage.value = ''
  try {
    const { data } = await followUpHrCsatResponse(followUpModalItem.value.id, {
      follow_up_status: followUpStatus.value,
      follow_up_notes: followUpNotes.value.trim() || null,
    })
    message.value = data?.message || 'Tindak lanjut disimpan.'
    followUpModalItem.value = null
    await reloadAnalytics()
  } catch (err) {
    errorMessage.value = apiError(err)
  } finally {
    savingFollowUp.value = false
  }
}

async function handleGenerateMissingQr() {
  generatingMissing.value = true
  message.value = ''
  errorMessage.value = ''
  try {
    const { data } = await generateMissingHrCsatQrCards()
    message.value = data?.message || 'QR massal selesai dibuat.'
    await loadQrCards()
  } catch (err) {
    errorMessage.value = apiError(err)
  } finally {
    generatingMissing.value = false
  }
}

async function handleRotateQr(item) {
  if (item.has_qr) {
    const ok = await askConfirmation({
      title: 'Reset Token QR',
      message: `Reset QR untuk ${item.nama_karyawan}? QR lama otomatis tidak berlaku.`,
      confirmLabel: 'Reset',
      color: 'warning',
    })
    if (!ok) return
  }

  qrBusyNik.value = item.nik
  message.value = ''
  errorMessage.value = ''
  try {
    const { data } = await rotateHrCsatQrCard(item.nik)
    message.value = data?.message || 'QR diperbarui.'
    await loadQrCards()
  } catch (err) {
    errorMessage.value = apiError(err)
  } finally {
    qrBusyNik.value = ''
  }
}

async function handleToggleQr(item) {
  qrBusyNik.value = item.nik
  message.value = ''
  errorMessage.value = ''
  try {
    const { data } = await toggleHrCsatQrCard(item.nik)
    message.value = data?.message || 'Status QR diperbarui.'
    await loadQrCards()
  } catch (err) {
    errorMessage.value = apiError(err)
  } finally {
    qrBusyNik.value = ''
  }
}

async function openQrModal(item) {
  if (!item.public_url) return
  qrModalItem.value = item
  qrDataUrl.value = ''
  try {
    qrDataUrl.value = await QRCode.toDataURL(item.public_url, {
      width: 512,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
  } catch {
    errorMessage.value = 'Gagal merender QR Code.'
  }
}

function downloadQrPng() {
  if (!qrDataUrl.value || !qrModalItem.value) return
  const link = document.createElement('a')
  link.href = qrDataUrl.value
  link.download = `qr-csat-${qrModalItem.value.nik}.png`
  link.click()
}

function downloadPrintableCard() {
  if (!qrDataUrl.value || !qrModalItem.value) return
  const item = qrModalItem.value
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 840
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  ctx.fillStyle = '#2563eb'
  ctx.fillRect(0, 0, canvas.width, 130)

  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.font = 'bold 28px Inter, Arial, sans-serif'
  ctx.fillText('HOMPIM PLAY', canvas.width / 2, 58)
  ctx.font = '600 18px Inter, Arial, sans-serif'
  ctx.fillText('SCAN UNTUK NILAI PELAYANAN', canvas.width / 2, 98)

  const img = new Image()
  img.onload = () => {
    ctx.drawImage(img, 110, 165, 420, 420)

    ctx.fillStyle = '#0f172a'
    ctx.font = 'bold 30px Inter, Arial, sans-serif'
    ctx.fillText(item.nama_karyawan, canvas.width / 2, 645, 560)

    ctx.fillStyle = '#475569'
    ctx.font = '600 20px Inter, Arial, sans-serif'
    ctx.fillText(item.jabatan || '', canvas.width / 2, 685, 560)

    ctx.fillStyle = '#64748b'
    ctx.font = '500 16px Inter, Arial, sans-serif'
    ctx.fillText(item.departement || '', canvas.width / 2, 720, 560)

    ctx.fillStyle = '#2563eb'
    ctx.font = '600 15px Inter, Arial, sans-serif'
    ctx.fillText('CSAT · NPS · HomPim Play', canvas.width / 2, 785)

    const link = document.createElement('a')
    link.href = canvas.toDataURL('image/png')
    link.download = `kartu-qr-csat-${item.nik}.png`
    link.click()
  }
  img.src = qrDataUrl.value
}

async function copyQrLink(item) {
  if (!item.public_url) return
  try {
    await navigator.clipboard.writeText(item.public_url)
    copiedNik.value = item.nik
    setTimeout(() => {
      copiedNik.value = ''
    }, 2000)
  } catch {
    // ignore clipboard error
  }
}

function openCreateIndicator() {
  editingIndicatorId.value = null
  Object.assign(indicatorForm, {
    label: '',
    code: '',
    description: '',
    sort_order: indicators.value.length + 1,
    is_active: true,
  })
  showIndicatorModal.value = true
}

function openEditIndicator(ind) {
  editingIndicatorId.value = ind.id
  Object.assign(indicatorForm, {
    label: ind.label,
    code: ind.code,
    description: ind.description || '',
    sort_order: ind.sort_order ?? 1,
    is_active: Boolean(ind.is_active),
  })
  showIndicatorModal.value = true
}

async function saveIndicator() {
  if (!indicatorForm.label.trim()) return
  savingIndicator.value = true
  message.value = ''
  errorMessage.value = ''
  try {
    const payload = {
      label: indicatorForm.label.trim(),
      code: editingIndicatorId.value ? undefined : indicatorForm.code.trim() || undefined,
      description: indicatorForm.description.trim() || null,
      sort_order: Number(indicatorForm.sort_order) || 0,
      is_active: Boolean(indicatorForm.is_active),
    }
    const { data } = editingIndicatorId.value
      ? await updateHrCsatIndicator(editingIndicatorId.value, payload)
      : await createHrCsatIndicator(payload)
    message.value = data?.message || 'Indikator disimpan.'
    showIndicatorModal.value = false
    await loadIndicators()
  } catch (err) {
    errorMessage.value = apiError(err)
  } finally {
    savingIndicator.value = false
  }
}

async function removeIndicator(ind) {
  const ok = await askConfirmation({
    title: 'Hapus Indikator',
    message: `Hapus indikator "${ind.label}"?`,
    confirmLabel: 'Hapus',
    color: 'error',
  })
  if (!ok) return
  try {
    const { data } = await deleteHrCsatIndicator(ind.id)
    message.value = data?.message || 'Indikator dihapus.'
    await loadIndicators()
  } catch (err) {
    errorMessage.value = apiError(err)
  }
}

function validityBadge(item) {
  switch (item.validity_status) {
    case 'valid':
      return { label: 'Valid', color: 'success' }
    case 'approved_manual':
      return { label: 'Disetujui HRD', color: 'info' }
    case 'excluded_attendance':
      return { label: 'Luar Jam Kerja', color: 'warning' }
    case 'excluded_suspect':
      return { label: 'Anomali', color: 'error' }
    case 'excluded_manual':
      return { label: 'Dikeluarkan', color: 'neutral' }
    default:
      return { label: item.validity_status, color: 'neutral' }
  }
}

function attendanceWindowText(item) {
  if (item.attendance_status === 'on_absence_correction') return 'Cuti / Off'
  if (!item.attendance_scan_in) return 'Belum scan'
  const scanIn = String(item.attendance_scan_in).slice(0, 5)
  const scanOut = item.attendance_scan_out ? String(item.attendance_scan_out).slice(0, 5) : 'Aktif'
  return `${scanIn}–${scanOut}`
}

function followUpBadge(status) {
  if (status === 'open') return { label: 'Open', color: 'error' }
  if (status === 'contacted') return { label: 'Dihubungi', color: 'warning' }
  if (status === 'resolved') return { label: 'Selesai', color: 'success' }
  return { label: 'Normal', color: 'neutral' }
}

function waLink(phone) {
  const digits = String(phone || '').replace(/\D+/g, '')
  const intl = digits.startsWith('0') ? `62${digits.slice(1)}` : digits
  return `https://wa.me/${intl}`
}

watch([validityFilter, npsFilter, followUpFilter, criticalOnly, respPerPage], () => {
  respPage.value = 1
  loadResponses()
})

watch(respPage, () => {
  loadResponses()
})

onMounted(() => {
  reloadAnalytics()
})
</script>

<template>
  <section class="space-y-6">
    <!-- Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 class="text-2xl font-semibold text-highlighted">Survei CSAT &amp; NPS</h2>
        <p class="mt-1 text-sm text-muted">
          Kepuasan pelayanan karyawan, validasi jam absensi, dan QR ID Card.
        </p>
      </div>
      <div class="flex items-center gap-2">
        <UButton
          icon="i-lucide-refresh-cw"
          label="Muat Ulang"
          variant="outline"
          color="neutral"
          :loading="loadingSummary"
          @click="reloadAnalytics"
        />
        <UButton
          icon="i-lucide-qr-code"
          label="QR ID Card"
          color="primary"
          @click="switchTab('qr-cards')"
        />
      </div>
    </div>

    <AlertToastBridge :message="message" :error="errorMessage" />

    <!-- Stats Banner -->
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div class="rounded-xl border border-default bg-default p-4 shadow-sm">
        <p class="text-xs font-medium text-muted uppercase">CSAT (Puas 4–5★)</p>
        <p class="mt-2 text-2xl font-bold text-primary">{{ kpi.csat_pct }}%</p>
        <p class="mt-1 text-xs text-muted">
          Rata-rata {{ kpi.csat_avg }}★ · {{ fmtNum(kpi.csat_count) }} valid
        </p>
      </div>

      <div class="rounded-xl border border-default bg-default p-4 shadow-sm">
        <p class="text-xs font-medium text-muted uppercase">Net Promoter Score</p>
        <p class="mt-2 text-2xl font-bold text-emerald-500">{{ npsDisplay }}</p>
        <p class="mt-1 text-xs text-muted">
          P {{ fmtNum(kpi.promoters) }} · Pas {{ fmtNum(kpi.passives) }} · D {{ fmtNum(kpi.detractors) }}
        </p>
      </div>

      <div
        class="cursor-pointer rounded-xl border border-default bg-default p-4 shadow-sm transition hover:border-primary/40"
        @click="jumpToResponses({ validity: 'excluded_all' })"
      >
        <p class="text-xs font-medium text-muted uppercase">Audit Diabaikan</p>
        <p class="mt-2 text-2xl font-bold text-amber-500">{{ fmtNum(kpi.excluded_total) }}</p>
        <p class="mt-1 text-xs text-muted">Dari {{ fmtNum(kpi.total_submitted) }} total respon</p>
      </div>

      <div
        class="cursor-pointer rounded-xl border border-default bg-default p-4 shadow-sm transition hover:border-primary/40"
        @click="jumpToResponses({ followUp: 'open' })"
      >
        <p class="text-xs font-medium text-muted uppercase">Keluhan Terbuka</p>
        <p class="mt-2 text-2xl font-bold text-rose-500">{{ fmtNum(kpi.open_cases) }}</p>
        <p class="mt-1 text-xs text-muted">Selesai: {{ fmtNum(kpi.resolved_cases) }}</p>
      </div>
    </div>

    <!-- Underline Tabs (Matching HRIS Standard) -->
    <div class="flex overflow-x-auto border-b border-default">
      <button
        type="button"
        class="border-b-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors"
        :class="
          activeTab === 'overview'
            ? 'border-primary text-primary'
            : 'border-transparent text-muted hover:text-highlighted'
        "
        @click="switchTab('overview')"
      >
        Ringkasan
      </button>
      <button
        type="button"
        class="flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors"
        :class="
          activeTab === 'responses'
            ? 'border-primary text-primary'
            : 'border-transparent text-muted hover:text-highlighted'
        "
        @click="switchTab('responses')"
      >
        Respon &amp; Audit ({{ fmtNum(kpi.total_submitted) }})
        <span
          v-if="kpi.excluded_total"
          class="rounded-full bg-amber-500/20 px-2 py-0.5 text-xs font-bold text-amber-500"
        >
          {{ kpi.excluded_total }}
        </span>
      </button>
      <button
        type="button"
        class="border-b-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors"
        :class="
          activeTab === 'targets'
            ? 'border-primary text-primary'
            : 'border-transparent text-muted hover:text-highlighted'
        "
        @click="switchTab('targets')"
      >
        Target &amp; Saldo
      </button>
      <button
        type="button"
        class="border-b-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors"
        :class="
          activeTab === 'qr-cards'
            ? 'border-primary text-primary'
            : 'border-transparent text-muted hover:text-highlighted'
        "
        @click="switchTab('qr-cards')"
      >
        QR ID Card
      </button>
      <button
        type="button"
        class="border-b-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors"
        :class="
          activeTab === 'indicators'
            ? 'border-primary text-primary'
            : 'border-transparent text-muted hover:text-highlighted'
        "
        @click="switchTab('indicators')"
      >
        Indikator
      </button>
    </div>

    <!-- Compact Period & Scope Filter (for Overview & Responses) -->
    <div
      v-if="activeTab === 'overview' || activeTab === 'responses'"
      class="flex flex-wrap items-center gap-2"
    >
      <div class="inline-flex rounded-lg border border-default bg-default p-0.5">
        <button
          v-for="p in [
            { id: '7d', label: '7 Hr' },
            { id: '30d', label: '30 Hr' },
            { id: '90d', label: '90 Hr' },
            { id: 'month', label: 'Bulan Ini' },
          ]"
          :key="p.id"
          type="button"
          class="rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors"
          :class="
            activePreset === p.id
              ? 'bg-primary text-white'
              : 'text-muted hover:text-highlighted'
          "
          @click="applyDatePreset(p.id)"
        >
          {{ p.label }}
        </button>
      </div>

      <input
        v-model="startDate"
        type="date"
        class="rounded-lg border border-default bg-default px-2.5 py-1.5 text-sm"
        @change="onCustomDateChange"
      />
      <span class="text-xs text-muted">–</span>
      <input
        v-model="endDate"
        type="date"
        class="rounded-lg border border-default bg-default px-2.5 py-1.5 text-sm"
        @change="onCustomDateChange"
      />

      <select
        v-model="department"
        class="rounded-lg border border-default bg-default px-3 py-1.5 text-sm"
        @change="reloadAnalytics"
      >
        <option value="all">Semua Departemen</option>
        <option v-for="dept in availableDepartments" :key="dept" :value="dept">
          {{ dept }}
        </option>
      </select>

      <div class="w-full sm:w-72">
        <EmployeeSelect
          v-model="employeeNik"
          :employees="availableEmployees"
          placeholder="Semua Karyawan"
          @change="reloadAnalytics"
        />
      </div>
    </div>

    <!-- TAB 1: OVERVIEW -->
    <div v-if="activeTab === 'overview'" class="space-y-6">
      <div class="rounded-xl border border-default bg-default p-5 shadow-sm">
        <div class="mb-4 flex items-center justify-between">
          <h3 class="text-base font-semibold text-highlighted">Ranking Karyawan</h3>
          <UButton
            v-if="employeeNik"
            size="xs"
            variant="ghost"
            label="Reset Filter"
            @click="employeeNik = ''; reloadAnalytics()"
          />
        </div>

        <div v-if="summary?.employees?.length" class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead>
              <tr class="border-b border-default text-left text-xs text-muted uppercase">
                <th class="p-2.5">Karyawan</th>
                <th class="p-2.5">Departemen</th>
                <th class="p-2.5 text-right">Valid</th>
                <th class="p-2.5 text-right">Audit</th>
                <th class="p-2.5">CSAT</th>
                <th class="p-2.5 text-right">Rating</th>
                <th class="p-2.5 text-right">NPS</th>
                <th class="p-2.5 text-right">Open</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="emp in paginatedRanking"
                :key="emp.nik"
                class="cursor-pointer border-b border-default transition hover:bg-slate-50 dark:hover:bg-slate-900/40"
                :class="employeeNik === emp.nik ? 'bg-primary/5' : ''"
                @click="filterByEmployee(emp.nik)"
              >
                <td class="p-2.5">
                  <div class="font-medium text-highlighted">{{ emp.nama_karyawan }}</div>
                  <div class="text-xs text-muted">{{ emp.nik }} · {{ emp.jabatan }}</div>
                </td>
                <td class="p-2.5 text-muted">{{ emp.departement }}</td>
                <td class="p-2.5 text-right font-medium">{{ fmtNum(emp.counted_responses) }}</td>
                <td class="p-2.5 text-right text-amber-500">{{ fmtNum(emp.excluded_responses) }}</td>
                <td class="p-2.5">
                  <div class="flex min-w-[110px] items-center gap-2">
                    <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        class="h-full rounded-full"
                        :class="
                          emp.csat_pct >= 85
                            ? 'bg-emerald-500'
                            : emp.csat_pct >= 70
                              ? 'bg-amber-500'
                              : 'bg-rose-500'
                        "
                        :style="{ width: `${Math.min(100, emp.csat_pct)}%` }"
                      ></div>
                    </div>
                    <span class="text-xs font-semibold">{{ emp.csat_pct }}%</span>
                  </div>
                </td>
                <td class="p-2.5 text-right text-xs font-medium">{{ emp.csat_avg }}★</td>
                <td class="p-2.5 text-right">
                  <UBadge
                    :label="emp.nps_score > 0 ? `+${emp.nps_score}` : `${emp.nps_score}`"
                    :color="emp.nps_score >= 40 ? 'success' : emp.nps_score >= 0 ? 'warning' : 'error'"
                    variant="subtle"
                  />
                </td>
                <td class="p-2.5 text-right text-xs font-semibold text-rose-500">
                  {{ emp.open_cases }}
                </td>
              </tr>
            </tbody>
          </table>

          <div
            v-if="rankingItems.length > PAGE_SIZE"
            class="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-default pt-3 text-xs text-muted"
          >
            <span>Menampilkan {{ rangeLabel(rankingItems.length, rankingPage) }}</span>
            <div class="flex items-center gap-1">
              <UButton
                size="xs"
                variant="outline"
                color="neutral"
                label="‹"
                :disabled="rankingPage <= 1"
                @click="rankingPage--"
              />
              <template v-for="p in buildPageRange(rankingTotalPages, rankingPage)" :key="`rk-${p}`">
                <span v-if="p < 0" class="px-1">…</span>
                <UButton
                  v-else
                  size="xs"
                  :variant="p === rankingPage ? 'solid' : 'outline'"
                  :color="p === rankingPage ? 'primary' : 'neutral'"
                  :label="String(p)"
                  @click="rankingPage = p"
                />
              </template>
              <UButton
                size="xs"
                variant="outline"
                color="neutral"
                label="›"
                :disabled="rankingPage >= rankingTotalPages"
                @click="rankingPage++"
              />
            </div>
          </div>
        </div>
        <div
          v-else
          class="rounded-xl border border-dashed border-default p-8 text-center text-sm text-muted"
        >
          Belum ada data penilaian pada periode ini.
        </div>
      </div>

      <div class="grid gap-6 lg:grid-cols-2">
        <div class="rounded-xl border border-default bg-default p-5 shadow-sm">
          <h3 class="mb-4 text-base font-semibold text-highlighted">Indikator Pelayanan</h3>
          <div v-if="summary?.indicators?.length" class="space-y-3">
            <div v-for="ind in summary.indicators" :key="ind.code" class="space-y-1.5">
              <div class="flex items-center justify-between text-xs">
                <span class="font-medium text-highlighted">{{ ind.label }}</span>
                <span class="text-muted">Puas {{ ind.positive }} · Keluhan {{ ind.negative }}</span>
              </div>
              <div class="flex h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  class="bg-emerald-500"
                  :style="{ width: `${ind.total ? (ind.positive / ind.total) * 100 : 0}%` }"
                ></div>
                <div
                  class="bg-rose-500"
                  :style="{ width: `${ind.total ? (ind.negative / ind.total) * 100 : 0}%` }"
                ></div>
              </div>
            </div>
          </div>
          <div
            v-else
            class="rounded-xl border border-dashed border-default p-6 text-center text-sm text-muted"
          >
            Belum ada data indikator.
          </div>
        </div>

        <div class="rounded-xl border border-default bg-default p-5 shadow-sm">
          <h3 class="mb-4 text-base font-semibold text-highlighted">Tren Harian</h3>
          <div v-if="recentTrend.length" class="flex h-40 items-end gap-2 overflow-x-auto pt-4">
            <div
              v-for="pt in recentTrend"
              :key="pt.period"
              class="flex h-full min-w-[28px] flex-1 flex-col items-center gap-1"
              :title="`${pt.period}: ${pt.responses} valid, ${pt.excluded} audit · CSAT ${pt.csat_pct}%`"
            >
              <span class="text-[10px] font-semibold text-muted">{{ pt.responses }}</span>
              <div class="flex w-full max-w-[24px] flex-1 items-end overflow-hidden rounded-t bg-slate-100 dark:bg-slate-800">
                <div
                  class="w-full rounded-t bg-primary"
                  :style="{
                    height: `${Math.max(10, Math.round((pt.responses / maxTrendVal) * 100))}%`,
                  }"
                ></div>
              </div>
              <span class="text-[10px] text-muted">{{ pt.period.slice(5) }}</span>
            </div>
          </div>
          <div
            v-else
            class="rounded-xl border border-dashed border-default p-6 text-center text-sm text-muted"
          >
            Belum ada tren harian.
          </div>
        </div>
      </div>
    </div>

    <!-- TAB 2: RESPONSES & AUDIT -->
    <div v-if="activeTab === 'responses'" class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-1 flex-wrap items-center gap-2">
          <input
            v-model="respSearch"
            type="search"
            placeholder="Cari karyawan, pengisi, komentar..."
            class="w-full max-w-xs rounded-lg border border-default bg-default px-3 py-1.5 text-sm"
            @keyup.enter="loadResponses"
          />
          <select
            v-model="validityFilter"
            class="rounded-lg border border-default bg-default px-3 py-1.5 text-sm"
          >
            <option value="all">Semua Status</option>
            <option value="counted">Masuk Rekap</option>
            <option value="excluded_all">Diabaikan Audit</option>
            <option value="excluded_attendance">Luar Jam Kerja</option>
            <option value="excluded_suspect">Anomali</option>
            <option value="approved_manual">Disetujui HRD</option>
          </select>
          <select
            v-model="npsFilter"
            class="rounded-lg border border-default bg-default px-3 py-1.5 text-sm"
          >
            <option value="all">Semua NPS</option>
            <option value="promoter">Promoter</option>
            <option value="passive">Passive</option>
            <option value="detractor">Detractor</option>
          </select>
          <select
            v-model="followUpFilter"
            class="rounded-lg border border-default bg-default px-3 py-1.5 text-sm"
          >
            <option value="all">Semua Follow-up</option>
            <option value="open">Open</option>
            <option value="contacted">Dihubungi</option>
            <option value="resolved">Selesai</option>
          </select>
          <label class="inline-flex items-center gap-1.5 text-xs text-muted">
            <input v-model="criticalOnly" type="checkbox" /> Skor Kritis
          </label>
        </div>

        <UButton
          size="sm"
          variant="outline"
          color="neutral"
          icon="i-lucide-clock-check"
          label="Evaluasi Ulang Absensi"
          :loading="reevaluating"
          @click="handleReevaluate"
        />
      </div>

      <div class="rounded-xl border border-default bg-default shadow-sm">
        <div v-if="loadingResponses" class="p-8 text-center text-sm text-muted">Memuat...</div>
        <div v-else-if="responsesData.items?.length" class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead>
              <tr class="border-b border-default text-left text-xs text-muted uppercase">
                <th class="p-3">Waktu / Absensi</th>
                <th class="p-3">Karyawan</th>
                <th class="p-3">Skor</th>
                <th class="p-3">Indikator &amp; Komentar</th>
                <th class="p-3">Validitas</th>
                <th class="p-3">Follow-up</th>
                <th class="p-3">Aksi</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="item in responsesData.items"
                :key="item.id"
                class="border-b border-default align-top last:border-b-0"
              >
                <td class="whitespace-nowrap p-3 text-xs">
                  <div class="font-medium text-highlighted">{{ item.submitted_at_formatted }}</div>
                  <div class="text-muted">{{ attendanceWindowText(item) }}</div>
                </td>
                <td class="p-3 text-xs">
                  <div class="font-medium text-highlighted">{{ item.employee_name }}</div>
                  <div class="text-muted">{{ item.employee_nik }} · {{ item.customer_name }}</div>
                </td>
                <td class="whitespace-nowrap p-3 text-xs">
                  <UBadge
                    :label="`${item.csat_score}/5★`"
                    :color="item.csat_score >= 4 ? 'success' : item.csat_score === 3 ? 'warning' : 'error'"
                    variant="subtle"
                  />
                  <div v-if="item.nps_score !== null" class="mt-1 text-muted">
                    NPS {{ item.nps_score }}
                  </div>
                </td>
                <td class="max-w-[260px] p-3 text-xs">
                  <div v-if="item.indicators?.length" class="mb-1 flex flex-wrap gap-1">
                    <UBadge
                      v-for="ind in item.indicators"
                      :key="ind.code"
                      :label="ind.label"
                      color="neutral"
                      variant="subtle"
                    />
                  </div>
                  <p class="whitespace-pre-wrap text-highlighted">{{ item.comment || '—' }}</p>
                </td>
                <td class="max-w-[210px] p-3 text-xs">
                  <UBadge
                    :label="validityBadge(item).label"
                    :color="validityBadge(item).color"
                    variant="subtle"
                  />
                  <ul v-if="item.audit_flags?.length" class="mt-1 space-y-0.5 text-[11px] text-amber-600 dark:text-amber-400">
                    <li v-for="fl in item.audit_flags" :key="fl.code">• {{ fl.label }}</li>
                  </ul>
                  <p v-if="item.audit_note" class="mt-1 text-[11px] text-muted">
                    {{ item.audit_note }}
                  </p>
                </td>
                <td class="whitespace-nowrap p-3 text-xs">
                  <UBadge
                    :label="followUpBadge(item.follow_up_status).label"
                    :color="followUpBadge(item.follow_up_status).color"
                    variant="subtle"
                  />
                </td>
                <td class="whitespace-nowrap p-3">
                  <div class="flex items-center gap-1.5">
                    <UButton size="xs" variant="soft" label="Audit" @click="openAuditModal(item)" />
                    <UButton
                      size="xs"
                      variant="outline"
                      color="neutral"
                      label="Follow-up"
                      @click="openFollowUpModal(item)"
                    />
                    <a
                      v-if="item.can_contact_wa"
                      :href="waLink(item.customer_phone)"
                      target="_blank"
                      rel="noopener"
                      class="rounded-md bg-emerald-600 px-2 py-1 text-xs font-medium text-white hover:bg-emerald-700"
                    >
                      WA
                    </a>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>

          <div class="flex items-center justify-between border-t border-default px-4 py-3 text-xs text-muted">
            <span>Total {{ fmtNum(responsesData.meta.total) }} respon</span>
            <div class="flex items-center gap-2">
              <UButton
                size="xs"
                variant="outline"
                color="neutral"
                label="‹"
                :disabled="respPage <= 1"
                @click="respPage--"
              />
              <span>{{ respPage }} / {{ responsesData.meta.total_pages }}</span>
              <UButton
                size="xs"
                variant="outline"
                color="neutral"
                label="›"
                :disabled="respPage >= responsesData.meta.total_pages"
                @click="respPage++"
              />
            </div>
          </div>
        </div>
        <div v-else class="p-8 text-center text-sm text-muted">
          Tidak ada data respon yang cocok.
        </div>
      </div>
    </div>

    <!-- TAB 3: TARGET & SALDO -->
    <div v-if="activeTab === 'targets'" class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-1 flex-wrap items-center gap-2">
          <input
            v-model="targetMonth"
            type="month"
            class="rounded-lg border border-default bg-default px-3 py-1.5 text-sm"
            @change="loadTargets"
          />
          <select
            v-model="targetDepartment"
            class="rounded-lg border border-default bg-default px-3 py-1.5 text-sm"
            @change="loadTargets"
          >
            <option value="all">Semua Departemen</option>
            <option v-for="dept in availableDepartments" :key="dept" :value="dept">
              {{ dept }}
            </option>
          </select>
          <select
            v-model="targetStatusFilter"
            class="rounded-lg border border-default bg-default px-3 py-1.5 text-sm"
            @change="loadTargets"
          >
            <option value="all">Semua Status</option>
            <option value="assigned">Punya Target</option>
            <option value="under">Belum Tercapai</option>
            <option value="achieved">Tercapai</option>
            <option value="unassigned">Belum Di-set</option>
          </select>
          <input
            v-model="targetSearch"
            type="search"
            placeholder="Cari NIK / nama..."
            class="w-full max-w-xs rounded-lg border border-default bg-default px-3 py-1.5 text-sm"
            @keyup.enter="loadTargets"
          />
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <UButton
            size="sm"
            variant="outline"
            color="neutral"
            icon="i-lucide-bell"
            label="Ingatkan yang Kurang"
            :loading="notifyingTargets"
            @click="handleNotifyUnderTarget(null)"
          />
          <UButton
            size="sm"
            icon="i-lucide-target"
            :label="selectedTargetNiks.length ? `Set Target (${selectedTargetNiks.length})` : 'Set Target'"
            color="primary"
            @click="openBulkTargetModal"
          />
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-default bg-default px-4 py-3 text-xs text-muted">
        <div class="flex flex-wrap items-center gap-4">
          <span>Periode: <strong class="text-highlighted">{{ targetsData.period_label || targetMonth }}</strong></span>
          <span>Punya Target: <strong class="text-highlighted">{{ targetsData.summary.assigned_employees }}</strong></span>
          <span>Tercapai: <strong class="text-emerald-600 dark:text-emerald-400">{{ targetsData.summary.achieved_count }}</strong></span>
          <span>Kurang: <strong class="text-amber-600 dark:text-amber-400">{{ targetsData.summary.under_count }}</strong></span>
        </div>
        <span>Pengingat otomatis: Setiap Jumat 08:30 (Web &amp; Mobile)</span>
      </div>

      <div class="rounded-xl border border-default bg-default shadow-sm">
        <div v-if="loadingTargets" class="p-8 text-center text-sm text-muted">Memuat...</div>
        <div v-else-if="targetsData.items?.length" class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead>
              <tr class="border-b border-default text-left text-xs text-muted uppercase">
                <th class="w-10 p-3">
                  <input
                    type="checkbox"
                    :checked="allCurrentPageTargetsSelected"
                    @change="toggleSelectAllTargets($event.target.checked)"
                  />
                </th>
                <th class="p-3">Karyawan</th>
                <th class="p-3 text-right">Target</th>
                <th class="p-3 text-right">Tercapai</th>
                <th class="p-3">Saldo &amp; Progress</th>
                <th class="p-3">Notifikasi</th>
                <th class="p-3">Aksi</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="item in paginatedTargets"
                :key="item.nik"
                class="border-b border-default last:border-b-0"
              >
                <td class="p-3">
                  <input v-model="selectedTargetNiks" type="checkbox" :value="item.nik" />
                </td>
                <td class="p-3">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="font-medium text-highlighted">{{ item.nama_karyawan }}</span>
                    <UBadge
                      v-if="!item.has_active_qr"
                      label="Belum Ada QR"
                      color="neutral"
                      variant="subtle"
                    />
                  </div>
                  <div class="text-xs text-muted">{{ item.nik }} · {{ item.departement }}</div>
                </td>
                <td class="p-3 text-right">
                  <span class="font-semibold text-highlighted">{{ fmtNum(item.target) }}</span>
                  <div v-if="item.month_override !== null" class="text-[11px] text-primary">
                    Khusus bulan ini
                  </div>
                </td>
                <td class="p-3 text-right font-semibold">{{ fmtNum(item.achieved) }}</td>
                <td class="min-w-[180px] p-3">
                  <template v-if="item.target > 0">
                    <div class="flex items-center justify-between gap-2 text-xs">
                      <UBadge
                        :label="item.status === 'achieved' ? (item.surplus > 0 ? `Tercapai (+${item.surplus})` : 'Tercapai') : `Kurang ${item.remaining}`"
                        :color="item.status === 'achieved' ? 'success' : 'warning'"
                        variant="subtle"
                      />
                      <span class="text-muted">{{ item.progress_pct }}%</span>
                    </div>
                    <div class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        class="h-full rounded-full"
                        :class="item.status === 'achieved' ? 'bg-emerald-500' : 'bg-primary'"
                        :style="{ width: `${Math.min(100, item.progress_pct)}%` }"
                      ></div>
                    </div>
                  </template>
                  <span v-else class="text-xs text-muted">Belum di-set</span>
                </td>
                <td class="p-3 text-xs text-muted">
                  <div v-if="item.achieved_notified_at" class="text-emerald-600 dark:text-emerald-400">
                    Tercapai: {{ item.achieved_notified_at }}
                  </div>
                  <div v-if="item.last_reminded_at">
                    Pengingat ({{ item.reminder_count }}×): {{ item.last_reminded_at }}
                  </div>
                  <span v-if="!item.achieved_notified_at && !item.last_reminded_at">—</span>
                </td>
                <td class="whitespace-nowrap p-3">
                  <div class="flex gap-1.5">
                    <UButton
                      v-if="item.has_active_qr"
                      size="xs"
                      variant="soft"
                      label="Atur"
                      @click="openSingleTargetModal(item)"
                    />
                    <UButton
                      v-else
                      size="xs"
                      variant="outline"
                      color="neutral"
                      label="Buat QR Dulu"
                      @click="switchTab('qr-cards')"
                    />
                    <UButton
                      v-if="item.status === 'under'"
                      size="xs"
                      variant="outline"
                      color="neutral"
                      label="Ingatkan"
                      :loading="notifyingSingleNik === item.nik"
                      @click="handleNotifyUnderTarget(item.nik)"
                    />
                  </div>
                </td>
              </tr>
            </tbody>
          </table>

          <div
            v-if="targetItems.length > PAGE_SIZE"
            class="flex flex-wrap items-center justify-between gap-2 border-t border-default px-4 py-3 text-xs text-muted"
          >
            <span>Menampilkan {{ rangeLabel(targetItems.length, targetPage) }} karyawan</span>
            <div class="flex items-center gap-1">
              <UButton
                size="xs"
                variant="outline"
                color="neutral"
                label="‹"
                :disabled="targetPage <= 1"
                @click="targetPage--"
              />
              <template v-for="p in buildPageRange(targetTotalPages, targetPage)" :key="`tg-${p}`">
                <span v-if="p < 0" class="px-1">…</span>
                <UButton
                  v-else
                  size="xs"
                  :variant="p === targetPage ? 'solid' : 'outline'"
                  :color="p === targetPage ? 'primary' : 'neutral'"
                  :label="String(p)"
                  @click="targetPage = p"
                />
              </template>
              <UButton
                size="xs"
                variant="outline"
                color="neutral"
                label="›"
                :disabled="targetPage >= targetTotalPages"
                @click="targetPage++"
              />
            </div>
          </div>
        </div>
        <div v-else class="p-8 text-center text-sm text-muted">Tidak ada karyawan ditemukan.</div>
      </div>
    </div>

    <!-- TAB 4: QR ID CARD -->
    <div v-if="activeTab === 'qr-cards'" class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-1 flex-wrap items-center gap-2">
          <input
            v-model="qrSearch"
            type="search"
            placeholder="Cari NIK, nama, atau jabatan..."
            class="w-full max-w-sm rounded-lg border border-default bg-default px-3 py-2 text-sm"
            @keyup.enter="loadQrCards"
          />
          <select
            v-model="qrDepartment"
            class="rounded-lg border border-default bg-default px-3 py-2 text-sm"
            @change="loadQrCards"
          >
            <option value="all">Semua Departemen</option>
            <option v-for="dept in availableDepartments" :key="dept" :value="dept">
              {{ dept }}
            </option>
          </select>
        </div>
        <UButton
          icon="i-lucide-sparkles"
          label="Generate QR Massal"
          color="primary"
          :loading="generatingMissing"
          @click="handleGenerateMissingQr"
        />
      </div>

      <div class="rounded-xl border border-default bg-default shadow-sm">
        <div v-if="loadingQr" class="p-8 text-center text-sm text-muted">Memuat...</div>
        <div v-else-if="qrCardsData.items?.length" class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead>
              <tr class="border-b border-default text-left text-xs text-muted uppercase">
                <th class="p-3">Karyawan</th>
                <th class="p-3">Departemen</th>
                <th class="p-3">Status QR</th>
                <th class="p-3 text-right">Respon</th>
                <th class="p-3">Aksi</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="item in paginatedQrCards"
                :key="item.nik"
                class="border-b border-default last:border-b-0"
              >
                <td class="p-3">
                  <div class="font-medium text-highlighted">{{ item.nama_karyawan }}</div>
                  <div class="text-xs text-muted">{{ item.nik }} · {{ item.jabatan }}</div>
                </td>
                <td class="p-3 text-muted">{{ item.departement }}</td>
                <td class="p-3">
                  <div v-if="item.has_qr" class="flex flex-wrap items-center gap-1.5">
                    <UBadge
                      :label="item.is_active ? 'Aktif' : 'Nonaktif'"
                      :color="item.is_active ? 'success' : 'warning'"
                      variant="subtle"
                    />
                    <UBadge
                      v-if="!item.has_photo"
                      label="Tanpa Foto"
                      color="neutral"
                      variant="subtle"
                    />
                  </div>
                  <span v-else class="text-xs text-muted">Belum dibuat</span>
                </td>
                <td class="p-3 text-right text-xs">
                  <strong>{{ fmtNum(item.counted_responses) }}</strong>
                  <span class="text-muted"> / {{ fmtNum(item.total_responses) }}</span>
                </td>
                <td class="p-3">
                  <div class="flex flex-wrap gap-1.5">
                    <template v-if="item.has_qr">
                      <UButton size="xs" label="QR" icon="i-lucide-qr-code" @click="openQrModal(item)" />
                      <UButton
                        size="xs"
                        variant="soft"
                        :label="copiedNik === item.nik ? 'Tersalin' : 'Salin'"
                        @click="copyQrLink(item)"
                      />
                      <a
                        :href="`/nilai/${item.public_token}`"
                        target="_blank"
                        rel="noopener"
                        class="inline-flex items-center rounded-md border border-default px-2.5 py-1 text-xs font-medium text-highlighted hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        Buka
                      </a>
                      <UButton
                        size="xs"
                        variant="outline"
                        color="neutral"
                        :loading="qrBusyNik === item.nik"
                        :label="item.is_active ? 'Nonaktifkan' : 'Aktifkan'"
                        @click="handleToggleQr(item)"
                      />
                      <UButton
                        size="xs"
                        variant="soft"
                        color="warning"
                        :loading="qrBusyNik === item.nik"
                        label="Reset"
                        @click="handleRotateQr(item)"
                      />
                    </template>
                    <UButton
                      v-else
                      size="xs"
                      :loading="qrBusyNik === item.nik"
                      label="Buat QR"
                      @click="handleRotateQr(item)"
                    />
                  </div>
                </td>
              </tr>
            </tbody>
          </table>

          <div
            v-if="qrItems.length > PAGE_SIZE"
            class="flex flex-wrap items-center justify-between gap-2 border-t border-default px-4 py-3 text-xs text-muted"
          >
            <span>Menampilkan {{ rangeLabel(qrItems.length, qrPage) }} karyawan</span>
            <div class="flex items-center gap-1">
              <UButton
                size="xs"
                variant="outline"
                color="neutral"
                label="‹"
                :disabled="qrPage <= 1"
                @click="qrPage--"
              />
              <template v-for="p in buildPageRange(qrTotalPages, qrPage)" :key="`qr-${p}`">
                <span v-if="p < 0" class="px-1">…</span>
                <UButton
                  v-else
                  size="xs"
                  :variant="p === qrPage ? 'solid' : 'outline'"
                  :color="p === qrPage ? 'primary' : 'neutral'"
                  :label="String(p)"
                  @click="qrPage = p"
                />
              </template>
              <UButton
                size="xs"
                variant="outline"
                color="neutral"
                label="›"
                :disabled="qrPage >= qrTotalPages"
                @click="qrPage++"
              />
            </div>
          </div>
        </div>
        <div v-else class="p-8 text-center text-sm text-muted">Tidak ada karyawan ditemukan.</div>
      </div>
    </div>

    <!-- TAB 4: INDICATORS -->
    <div v-if="activeTab === 'indicators'" class="space-y-4">
      <div class="flex items-center justify-between">
        <p class="text-sm text-muted">Pilihan tag cepat pada form penilaian publik.</p>
        <UButton
          icon="i-lucide-plus"
          label="Tambah Indikator"
          color="primary"
          @click="openCreateIndicator"
        />
      </div>

      <div class="rounded-xl border border-default bg-default shadow-sm">
        <div v-if="loadingIndicators" class="p-8 text-center text-sm text-muted">Memuat...</div>
        <div v-else-if="indicators.length" class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead>
              <tr class="border-b border-default text-left text-xs text-muted uppercase">
                <th class="p-3">#</th>
                <th class="p-3">Label</th>
                <th class="p-3">Kode</th>
                <th class="p-3">Status</th>
                <th class="p-3">Aksi</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="ind in indicators"
                :key="ind.id"
                class="border-b border-default last:border-b-0"
              >
                <td class="p-3 text-xs text-muted">{{ ind.sort_order }}</td>
                <td class="p-3 font-medium text-highlighted">{{ ind.label }}</td>
                <td class="p-3 font-mono text-xs text-muted">{{ ind.code }}</td>
                <td class="p-3">
                  <UBadge
                    :label="ind.is_active ? 'Aktif' : 'Nonaktif'"
                    :color="ind.is_active ? 'success' : 'neutral'"
                    variant="subtle"
                  />
                </td>
                <td class="p-3">
                  <div class="flex gap-1.5">
                    <UButton size="xs" variant="soft" label="Edit" @click="openEditIndicator(ind)" />
                    <UButton
                      size="xs"
                      variant="soft"
                      color="error"
                      label="Hapus"
                      @click="removeIndicator(ind)"
                    />
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- Modal: Assign Target -->
    <div
      v-if="showTargetModal"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      @click.self="showTargetModal = false"
    >
      <div class="w-full max-w-md space-y-4 rounded-2xl border border-default bg-default p-5 shadow-xl">
        <h3 class="text-base font-semibold text-highlighted">Atur Target Review CSAT</h3>

        <div v-if="targetForm.mode === 'single' && targetForm.employee_name" class="rounded-lg bg-slate-100/70 px-3 py-2 text-xs dark:bg-slate-900/60">
          Karyawan: <strong class="text-highlighted">{{ targetForm.employee_name }}</strong> ({{ targetForm.employee_nik }})
        </div>

        <div v-else class="space-y-3 text-xs">
          <div class="flex gap-2">
            <button
              type="button"
              class="flex-1 rounded-lg border px-3 py-2 text-xs font-medium"
              :class="targetForm.mode === 'department' ? 'border-primary bg-primary/10 text-primary' : 'border-default text-muted'"
              @click="targetForm.mode = 'department'"
            >
              Per Departemen
            </button>
            <button
              type="button"
              class="flex-1 rounded-lg border px-3 py-2 text-xs font-medium"
              :class="targetForm.mode === 'single' ? 'border-primary bg-primary/10 text-primary' : 'border-default text-muted'"
              @click="targetForm.mode = 'single'"
            >
              Pilih 1 Karyawan
            </button>
            <button
              v-if="selectedTargetNiks.length"
              type="button"
              class="flex-1 rounded-lg border px-3 py-2 text-xs font-medium"
              :class="targetForm.mode === 'selected' ? 'border-primary bg-primary/10 text-primary' : 'border-default text-muted'"
              @click="targetForm.mode = 'selected'"
            >
              Tercentang ({{ selectedTargetNiks.length }})
            </button>
          </div>

          <div v-if="targetForm.mode === 'department'">
            <label class="mb-1 block font-medium text-muted">Departemen</label>
            <select
              v-model="targetForm.department"
              class="w-full rounded-lg border border-default bg-default p-2 text-sm"
            >
              <option value="">-- Pilih Departemen --</option>
              <option v-for="dept in availableDepartments" :key="dept" :value="dept">
                {{ dept }}
              </option>
            </select>
          </div>

          <div v-if="targetForm.mode === 'single'">
            <label class="mb-1 block font-medium text-muted">Karyawan</label>
            <EmployeeSelect
              v-model="targetForm.employee_nik"
              :employees="availableEmployees"
              placeholder="Cari karyawan..."
            />
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3 text-xs">
          <div>
            <label class="mb-1 block font-medium text-muted">Target Review / Bulan</label>
            <input
              v-model.number="targetForm.target_count"
              type="number"
              min="0"
              max="10000"
              class="w-full rounded-lg border border-default bg-default p-2 text-sm"
            />
            <p class="mt-1 text-[11px] text-muted">Isi 0 untuk nonaktifkan target.</p>
          </div>
          <div>
            <label class="mb-1 block font-medium text-muted">Berlaku Untuk</label>
            <select
              v-model="targetForm.scope"
              class="w-full rounded-lg border border-default bg-default p-2 text-sm"
            >
              <option value="default">Setiap Bulan (Default)</option>
              <option value="month">Khusus {{ targetMonth }}</option>
            </select>
          </div>
        </div>

        <div class="flex justify-end gap-2">
          <UButton size="xs" variant="ghost" color="neutral" label="Batal" @click="showTargetModal = false" />
          <UButton size="xs" label="Simpan Target" :loading="savingTarget" @click="saveTargetAssignment" />
        </div>
      </div>
    </div>

    <!-- Modal: QR Preview -->
    <div
      v-if="qrModalItem"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      @click.self="qrModalItem = null"
    >
      <div class="w-full max-w-sm rounded-2xl border border-default bg-default p-6 text-center shadow-xl">
        <h3 class="text-base font-semibold text-highlighted">{{ qrModalItem.nama_karyawan }}</h3>
        <p class="text-xs text-muted">{{ qrModalItem.jabatan }} · {{ qrModalItem.departement }}</p>
        <div class="my-4 flex justify-center">
          <img
            v-if="qrDataUrl"
            :src="qrDataUrl"
            alt="QR Code CSAT"
            class="h-56 w-56 rounded-xl border border-default bg-white p-2"
          />
          <div v-else class="flex h-56 w-56 items-center justify-center text-xs text-muted">
            Merender QR...
          </div>
        </div>
        <p class="break-all text-[11px] text-muted">{{ qrModalItem.public_url }}</p>
        <div class="mt-4 flex flex-wrap justify-center gap-2">
          <UButton size="xs" label="Unduh PNG" @click="downloadQrPng" />
          <UButton size="xs" variant="soft" label="Kartu Siap Cetak" @click="downloadPrintableCard" />
          <UButton size="xs" variant="ghost" color="neutral" label="Tutup" @click="qrModalItem = null" />
        </div>
      </div>
    </div>

    <!-- Modal: Audit Override -->
    <div
      v-if="auditModalItem"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      @click.self="auditModalItem = null"
    >
      <div class="w-full max-w-md space-y-4 rounded-2xl border border-default bg-default p-5 shadow-xl">
        <div>
          <h3 class="text-base font-semibold text-highlighted">Audit Respon #{{ auditModalItem.id }}</h3>
          <p class="text-xs text-muted">
            {{ auditModalItem.employee_name }} · {{ auditModalItem.submitted_at_formatted }} ·
            Absensi {{ attendanceWindowText(auditModalItem) }}
          </p>
        </div>

        <div
          v-if="auditModalItem.audit_flags?.length"
          class="rounded-lg bg-amber-500/10 p-3 text-xs text-amber-600 dark:text-amber-400"
        >
          <ul class="space-y-0.5">
            <li v-for="fl in auditModalItem.audit_flags" :key="fl.code">• {{ fl.label }}</li>
          </ul>
        </div>

        <div class="space-y-1.5 text-xs">
          <label class="block font-medium text-muted">Keputusan</label>
          <select
            v-model="auditDecision"
            class="w-full rounded-lg border border-default bg-default p-2 text-sm"
          >
            <option value="approve">Masukkan ke Rekap</option>
            <option value="exclude">Keluarkan dari Rekap</option>
          </select>
        </div>

        <div class="space-y-1.5 text-xs">
          <label class="block font-medium text-muted">Catatan</label>
          <textarea
            v-model="auditNote"
            rows="3"
            class="w-full rounded-lg border border-default bg-default p-2 text-sm"
            placeholder="Catatan audit (opsional)"
          ></textarea>
        </div>

        <div class="flex justify-end gap-2">
          <UButton size="xs" variant="ghost" color="neutral" label="Batal" @click="auditModalItem = null" />
          <UButton size="xs" label="Simpan" :loading="savingAudit" @click="saveAudit" />
        </div>
      </div>
    </div>

    <!-- Modal: Follow-up -->
    <div
      v-if="followUpModalItem"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      @click.self="followUpModalItem = null"
    >
      <div class="w-full max-w-md space-y-4 rounded-2xl border border-default bg-default p-5 shadow-xl">
        <div>
          <h3 class="text-base font-semibold text-highlighted">
            Follow-up #{{ followUpModalItem.id }}
          </h3>
          <p class="text-xs text-muted">
            {{ followUpModalItem.employee_name }} · {{ followUpModalItem.csat_score }}/5★ · NPS
            {{ followUpModalItem.nps_score ?? '-' }}
          </p>
        </div>
        <div class="rounded-lg bg-slate-100/70 p-3 text-xs text-highlighted dark:bg-slate-900/60">
          {{ followUpModalItem.comment || 'Tanpa komentar.' }}
        </div>
        <div class="space-y-1.5 text-xs">
          <label class="block font-medium text-muted">Status</label>
          <select
            v-model="followUpStatus"
            class="w-full rounded-lg border border-default bg-default p-2 text-sm"
          >
            <option value="open">Open</option>
            <option value="contacted">Sudah Dihubungi / Coaching</option>
            <option value="resolved">Selesai</option>
          </select>
        </div>
        <div class="space-y-1.5 text-xs">
          <label class="block font-medium text-muted">Catatan</label>
          <textarea
            v-model="followUpNotes"
            rows="3"
            class="w-full rounded-lg border border-default bg-default p-2 text-sm"
            placeholder="Hasil coaching / tindak lanjut"
          ></textarea>
        </div>
        <div class="flex justify-end gap-2">
          <UButton size="xs" variant="ghost" color="neutral" label="Batal" @click="followUpModalItem = null" />
          <UButton size="xs" label="Simpan" :loading="savingFollowUp" @click="saveFollowUp" />
        </div>
      </div>
    </div>

    <!-- Modal: Indicator -->
    <div
      v-if="showIndicatorModal"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      @click.self="showIndicatorModal = false"
    >
      <div class="w-full max-w-md space-y-4 rounded-2xl border border-default bg-default p-5 shadow-xl">
        <h3 class="text-base font-semibold text-highlighted">
          {{ editingIndicatorId ? 'Edit Indikator' : 'Tambah Indikator' }}
        </h3>
        <div class="space-y-3 text-xs">
          <div>
            <label class="mb-1 block font-medium text-muted">Label</label>
            <input
              v-model="indicatorForm.label"
              type="text"
              class="w-full rounded-lg border border-default bg-default p-2 text-sm"
              placeholder="Contoh: Keramahan & Sikap"
            />
          </div>
          <div v-if="!editingIndicatorId">
            <label class="mb-1 block font-medium text-muted">Kode (Opsional)</label>
            <input
              v-model="indicatorForm.code"
              type="text"
              class="w-full rounded-lg border border-default bg-default p-2 text-sm"
            />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="mb-1 block font-medium text-muted">Urutan</label>
              <input
                v-model.number="indicatorForm.sort_order"
                type="number"
                min="0"
                class="w-full rounded-lg border border-default bg-default p-2 text-sm"
              />
            </div>
            <label class="mt-6 inline-flex items-center gap-2 text-sm">
              <input v-model="indicatorForm.is_active" type="checkbox" /> Aktif
            </label>
          </div>
        </div>
        <div class="flex justify-end gap-2">
          <UButton size="xs" variant="ghost" color="neutral" label="Batal" @click="showIndicatorModal = false" />
          <UButton size="xs" label="Simpan" :loading="savingIndicator" @click="saveIndicator" />
        </div>
      </div>
    </div>
  </section>
</template>
