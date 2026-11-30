<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { RouterLink } from 'vue-router'
import {
  forceLogoutItDashboardSession,
  forceLogoutItDashboardUserSessions,
  getAuditLogs,
  getItDashboard,
  getItServiceToggles,
  resetItDashboardUserPassword,
  resetItDashboardUserPasswordLimit,
  resetItDashboardUserPhotoLimit,
  updateItServiceToggle,
} from '../services/navigationService'
import { askConfirmation } from '../utils/confirmDialog'
import { apiError, formatDate, formatDateTime } from '../utils/formatters'

const loading = ref(false)
const saving = ref(false)
const togglingId = ref(null)
const errorMessage = ref('')
const successMessage = ref('')
const dashboard = ref(null)
const serviceToggles = ref([])
const recentAudits = ref([])
const filters = reactive({
  user_q: '',
})

const summary = computed(() => dashboard.value?.summary || {})
const activeSessions = computed(() => dashboard.value?.active_sessions || [])
const latestEmployees = computed(() => dashboard.value?.latest_employees || [])
const users = computed(() => dashboard.value?.users || [])

const activeServicesCount = computed(
  () => serviceToggles.value.filter((item) => item.is_enabled).length,
)

const itQuickModules = [
  {
    label: 'Kelola User',
    desc: 'Akun, level & reset',
    icon: 'i-lucide-users-round',
    to: { name: 'it-users' },
  },
  {
    label: 'Sesi Aktif',
    desc: 'Monitor & force logout',
    icon: 'i-lucide-monitor-check',
    to: { name: 'it-active-sessions' },
  },
  {
    label: 'Role & Akses',
    desc: 'Hak menu per role',
    icon: 'i-lucide-shield-check',
    to: { name: 'menu-access' },
  },
  {
    label: 'Layanan Terjadwal',
    desc: 'Cron & otomatisasi',
    icon: 'i-lucide-sliders-horizontal',
    to: { name: 'it-service-toggles' },
  },
  {
    label: 'Push Notification',
    desc: 'Broadcast ke perangkat',
    icon: 'i-lucide-bell-ring',
    to: { name: 'it-push-notifications' },
  },
  {
    label: 'Mesin Fingerspot',
    desc: 'Sinkronisasi presensi',
    icon: 'i-lucide-fingerprint',
    to: { name: 'it-fingerspot' },
  },
  {
    label: 'Nova Knowledge',
    desc: 'Basis pengetahuan AI',
    icon: 'i-lucide-bot',
    to: { name: 'it-neo-knowledge' },
  },
  {
    label: 'Log Perubahan',
    desc: 'Audit trail sistem',
    icon: 'i-lucide-file-clock',
    to: { name: 'audit-logs' },
  },
]

function clearMessages() {
  errorMessage.value = ''
  successMessage.value = ''
}

function platformColor(platform) {
  return platform === 'mobile' ? 'info' : 'primary'
}

function employeeInitials(name) {
  return (
    String(name || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w.charAt(0))
      .join('')
      .toUpperCase() || 'K'
  )
}

async function loadDashboard() {
  loading.value = true
  clearMessages()

  try {
    const [dashRes, toggleRes, auditRes] = await Promise.allSettled([
      getItDashboard({ user_q: filters.user_q }),
      getItServiceToggles(),
      getAuditLogs({ per_page: 5 }),
    ])

    if (dashRes.status === 'fulfilled') {
      dashboard.value = dashRes.value.data
      filters.user_q = dashRes.value.data.filters?.user_q || filters.user_q
    } else {
      errorMessage.value = apiError(dashRes.reason, 'Dashboard IT tidak dapat dimuat.')
    }

    if (toggleRes.status === 'fulfilled') {
      const raw = toggleRes.value.data
      serviceToggles.value = Array.isArray(raw?.records)
        ? raw.records
        : Array.isArray(raw?.data)
          ? raw.data
          : Array.isArray(raw)
            ? raw
            : []
    }

    if (auditRes.status === 'fulfilled') {
      const raw = auditRes.value.data
      recentAudits.value = Array.isArray(raw?.records)
        ? raw.records.slice(0, 5)
        : Array.isArray(raw?.data)
          ? raw.data.slice(0, 5)
          : []
    }
  } finally {
    loading.value = false
  }
}

async function toggleService(service) {
  togglingId.value = service.id
  clearMessages()
  try {
    const nextState = !service.is_enabled
    await updateItServiceToggle(service.id, { is_enabled: nextState })
    service.is_enabled = nextState
    successMessage.value = `Layanan "${service.label || service.name}" berhasil ${nextState ? 'diaktifkan' : 'dinonaktifkan'}.`
  } catch (error) {
    errorMessage.value = apiError(error, 'Status layanan tidak dapat diperbarui.')
  } finally {
    togglingId.value = null
  }
}

function resetFilters() {
  filters.user_q = ''
  loadDashboard()
}

async function runUserAction(user, action, message) {
  const confirmed = await askConfirmation({
    title: 'Konfirmasi Aksi User',
    message,
    confirmLabel: 'Lanjutkan',
    color: 'warning',
  })
  if (!confirmed) return

  saving.value = true
  clearMessages()

  try {
    const { data } = await action(user.id)
    successMessage.value = data.message || 'Aksi berhasil dijalankan.'
    await loadDashboard()
  } catch (error) {
    errorMessage.value = apiError(error, 'Aksi user tidak dapat dijalankan.')
  } finally {
    saving.value = false
  }
}

async function forceLogoutSession(session) {
  const confirmed = await askConfirmation({
    title: 'Logout Paksa Sesi',
    message: `Logout sesi ${session.user_name} dari ${session.platform_label}?`,
    confirmLabel: 'Logout',
    color: 'error',
  })
  if (!confirmed) return

  saving.value = true
  clearMessages()

  try {
    const { data } = await forceLogoutItDashboardSession(session.id)
    successMessage.value = data.message || 'Sesi login berhasil di-logout.'
    await loadDashboard()
  } catch (error) {
    errorMessage.value = apiError(error, 'Sesi login tidak dapat di-logout.')
  } finally {
    saving.value = false
  }
}

async function forceLogoutUser(session) {
  const confirmed = await askConfirmation({
    title: 'Logout Semua Sesi User',
    message: `Logout semua sesi aktif milik ${session.user_name}?`,
    confirmLabel: 'Logout Semua',
    color: 'error',
  })
  if (!confirmed) return

  saving.value = true
  clearMessages()

  try {
    const { data } = await forceLogoutItDashboardUserSessions(session.user_id)
    successMessage.value = data.message || 'Semua sesi user berhasil di-logout.'
    await loadDashboard()
  } catch (error) {
    errorMessage.value = apiError(error, 'Semua sesi user tidak dapat di-logout.')
  } finally {
    saving.value = false
  }
}

onMounted(loadDashboard)
</script>

<template>
  <section class="ess-page space-y-5">
    <header class="ess-header">
      <div>
        <h2 class="ess-title">Dashboard IT</h2>
        <p class="ess-subtitle">
          Pusat monitoring sesi aktif, layanan terjadwal, keamanan akses, dan dukungan akun.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button type="button" class="ess-secondary-btn" :disabled="loading" @click="loadDashboard">
          <UIcon
            name="i-lucide-refresh-cw"
            :class="['size-4 text-muted', loading && 'animate-spin']"
          />
          <span>Perbarui</span>
        </button>
        <RouterLink :to="{ name: 'it-push-notifications' }" class="ess-secondary-btn">
          <UIcon name="i-lucide-bell-ring" class="size-4 text-blue-700 dark:text-blue-400" />
          <span>Kirim Push</span>
        </RouterLink>
        <RouterLink :to="{ name: 'it-users' }" class="ess-primary-btn">
          <UIcon name="i-lucide-users-round" class="size-4" />
          <span>Kelola User</span>
        </RouterLink>
      </div>
    </header>

    <AlertToastBridge :error="errorMessage" :message="successMessage" />

    <div v-if="loading && !dashboard" class="ess-card px-5 py-14 text-center text-sm text-muted">
      Memuat dashboard IT...
    </div>

    <div v-else class="space-y-5">
      <!-- 4-Column KPI Strip -->
      <div class="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <div class="ess-card p-4 sm:p-5">
          <div class="flex items-start justify-between gap-2">
            <p class="text-xs font-semibold uppercase tracking-wide text-muted">Online Sekarang</p>
            <UBadge color="success" variant="subtle" size="sm" label="2 mnt" />
          </div>
          <p class="mt-2 text-2xl font-bold tabular-nums text-highlighted sm:text-3xl">
            {{ summary.online_now || 0 }}
          </p>
          <p class="mt-1.5 text-xs text-muted">Aktif dalam 2 menit terakhir</p>
        </div>

        <div class="ess-card p-4 sm:p-5">
          <div class="flex items-start justify-between gap-2">
            <p class="text-xs font-semibold uppercase tracking-wide text-muted">Sesi Aktif</p>
            <UBadge color="primary" variant="subtle" size="sm" label="Total" />
          </div>
          <p class="mt-2 text-2xl font-bold tabular-nums text-highlighted sm:text-3xl">
            {{ summary.active_sessions?.total || 0 }}
          </p>
          <p class="mt-1.5 text-xs text-muted">
            Web {{ summary.active_sessions?.web || 0 }} · Mobile
            {{ summary.active_sessions?.mobile || 0 }}
          </p>
        </div>

        <RouterLink
          :to="{ name: 'it-service-toggles' }"
          class="ess-card block p-4 transition hover:border-blue-500/50 sm:p-5"
        >
          <div class="flex items-start justify-between gap-2">
            <p class="text-xs font-semibold uppercase tracking-wide text-muted">Layanan Aktif</p>
            <UBadge color="info" variant="subtle" size="sm" label="Scheduler" />
          </div>
          <p class="mt-2 text-2xl font-bold tabular-nums text-highlighted sm:text-3xl">
            {{ activeServicesCount
            }}<span class="text-base font-medium text-muted"> / {{ serviceToggles.length }}</span>
          </p>
          <p class="mt-1.5 text-xs text-muted">Otomatisasi sistem terjadwal</p>
        </RouterLink>

        <RouterLink
          :to="{ name: 'audit-logs' }"
          class="ess-card block p-4 transition hover:border-blue-500/50 sm:p-5"
        >
          <div class="flex items-start justify-between gap-2">
            <p class="text-xs font-semibold uppercase tracking-wide text-muted">Audit Trail</p>
            <UBadge color="neutral" variant="subtle" size="sm" label="Log" />
          </div>
          <p class="mt-2 text-2xl font-bold tabular-nums text-highlighted sm:text-3xl">
            {{ recentAudits.length }}
          </p>
          <p class="mt-1.5 text-xs text-muted">Aktivitas perubahan terbaru</p>
        </RouterLink>
      </div>

      <!-- IT Quick Module Hub -->
      <section class="ess-card p-4 sm:p-5">
        <div class="mb-3.5 flex items-center justify-between gap-2">
          <div>
            <h3 class="text-sm font-bold text-highlighted sm:text-base">Akses Cepat Modul IT</h3>
            <p class="text-xs text-muted">Pintasan langsung ke seluruh tools administrasi sistem.</p>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <RouterLink
            v-for="mod in itQuickModules"
            :key="mod.label"
            :to="mod.to"
            class="flex flex-col items-start gap-2 rounded-xl border border-default bg-elevated/50 p-3 transition hover:border-blue-500/50 hover:bg-accented sm:flex-row sm:items-center sm:gap-3"
          >
            <span
              class="flex size-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
            >
              <UIcon :name="mod.icon" class="size-4.5" />
            </span>
            <div class="min-w-0 w-full">
              <p class="truncate text-sm font-semibold text-highlighted">{{ mod.label }}</p>
              <p class="truncate text-xs text-muted">{{ mod.desc }}</p>
            </div>
          </RouterLink>
        </div>
      </section>

      <!-- Active Sessions + Scheduled Services Split -->
      <div class="grid gap-5 xl:grid-cols-12">
        <!-- Active Login Sessions -->
        <section class="ess-card flex flex-col overflow-hidden xl:col-span-7">
          <div class="flex items-center justify-between gap-3 border-b border-default px-4 py-3.5 sm:px-5 sm:py-4">
            <div>
              <h3 class="text-sm font-bold text-highlighted sm:text-base">User Sedang Login</h3>
              <p class="text-xs text-muted">Pantau dan hentikan sesi aktif secara langsung.</p>
            </div>
            <RouterLink
              class="shrink-0 text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
              :to="{ name: 'it-active-sessions' }"
            >
              Lihat Semua
            </RouterLink>
          </div>

          <template v-if="activeSessions.length">
            <!-- Mobile Card List -->
            <div class="divide-y divide-default lg:hidden">
              <article v-for="session in activeSessions" :key="`mob-${session.id}`" class="space-y-2.5 p-4">
                <div class="flex items-start justify-between gap-2">
                  <div class="min-w-0">
                    <p class="truncate text-sm font-semibold text-highlighted">
                      {{ session.user_name }}
                    </p>
                    <p class="truncate text-xs text-muted">
                      {{ session.username || '-' }} · {{ session.level_label }}
                    </p>
                  </div>
                  <div class="flex shrink-0 flex-wrap justify-end gap-1">
                    <UBadge
                      :color="platformColor(session.platform)"
                      variant="subtle"
                      size="sm"
                      :label="session.platform_label"
                    />
                    <UBadge
                      v-if="session.is_current_session"
                      color="warning"
                      variant="subtle"
                      size="xs"
                      label="Anda"
                    />
                  </div>
                </div>
                <div class="text-xs text-muted">
                  <p class="truncate font-medium text-toned">{{ session.device_name }}</p>
                  <p class="mt-0.5">
                    {{ session.network_address || 'IP tidak tersedia' }} ·
                    {{ formatDateTime(session.last_active_at) }}
                  </p>
                </div>
                <div class="flex gap-2 pt-0.5">
                  <UButton
                    size="xs"
                    color="error"
                    variant="soft"
                    icon="i-lucide-log-out"
                    label="Logout"
                    :loading="saving"
                    :disabled="session.is_current_session"
                    @click="forceLogoutSession(session)"
                  />
                  <UButton
                    size="xs"
                    color="neutral"
                    variant="soft"
                    icon="i-lucide-user-x"
                    label="Logout Semua"
                    :loading="saving"
                    @click="forceLogoutUser(session)"
                  />
                </div>
              </article>
            </div>

            <!-- Desktop Table -->
            <div class="hidden overflow-x-auto lg:block">
              <table class="min-w-full text-left">
                <thead class="border-b border-default bg-elevated/50">
                  <tr>
                    <th class="px-4 py-3">User</th>
                    <th class="px-4 py-3">Platform</th>
                    <th class="px-4 py-3">Perangkat</th>
                    <th class="px-4 py-3">Aktif</th>
                    <th class="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-default">
                  <tr v-for="session in activeSessions" :key="session.id">
                    <td class="px-4 py-3 align-top">
                      <p class="font-semibold text-highlighted">{{ session.user_name }}</p>
                      <p class="text-xs text-muted">
                        {{ session.username || '-' }} · {{ session.level_label }}
                      </p>
                    </td>
                    <td class="px-4 py-3 align-top">
                      <div class="flex flex-col items-start gap-1">
                        <UBadge
                          :color="platformColor(session.platform)"
                          variant="subtle"
                          size="sm"
                          :label="session.platform_label"
                        />
                        <UBadge
                          v-if="session.is_current_session"
                          color="warning"
                          variant="subtle"
                          size="xs"
                          label="Sesi Anda"
                        />
                      </div>
                    </td>
                    <td class="px-4 py-3 align-top">
                      <p class="max-w-48 truncate font-medium text-highlighted">
                        {{ session.device_name }}
                      </p>
                      <p class="text-xs text-muted">
                        {{ session.network_address || 'IP tidak tersedia' }}
                      </p>
                    </td>
                    <td class="whitespace-nowrap px-4 py-3 align-top text-xs text-muted">
                      {{ formatDateTime(session.last_active_at) }}
                    </td>
                    <td class="px-4 py-3 align-top">
                      <div class="flex justify-end gap-1.5">
                        <UButton
                          size="xs"
                          color="error"
                          variant="soft"
                          icon="i-lucide-log-out"
                          label="Logout"
                          :loading="saving"
                          :disabled="session.is_current_session"
                          @click="forceLogoutSession(session)"
                        />
                        <UButton
                          size="xs"
                          color="neutral"
                          variant="soft"
                          icon="i-lucide-user-x"
                          title="Logout semua sesi user ini"
                          aria-label="Logout semua sesi user"
                          :loading="saving"
                          @click="forceLogoutUser(session)"
                        />
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>
          <div v-else class="px-5 py-10 text-center text-sm text-muted">
            Tidak ada sesi login aktif.
          </div>
        </section>

        <!-- Scheduled Service Toggles -->
        <section class="ess-card flex flex-col overflow-hidden xl:col-span-5">
          <div class="flex items-center justify-between gap-3 border-b border-default px-5 py-4">
            <div>
              <h3 class="text-sm font-bold text-highlighted sm:text-base">Layanan Terjadwal</h3>
              <p class="text-xs text-muted">Kontrol cepat cron &amp; layanan otomatis.</p>
            </div>
            <RouterLink
              class="shrink-0 text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
              :to="{ name: 'it-service-toggles' }"
            >
              Kelola
            </RouterLink>
          </div>

          <div v-if="serviceToggles.length" class="divide-y divide-default">
            <div
              v-for="service in serviceToggles.slice(0, 6)"
              :key="service.id"
              class="flex items-center justify-between gap-3 px-5 py-3"
            >
              <div class="min-w-0">
                <p class="truncate text-sm font-semibold text-highlighted">
                  {{ service.label || service.name }}
                </p>
                <p class="truncate text-xs text-muted">
                  {{ service.schedule || service.description || service.key }}
                </p>
              </div>
              <button
                type="button"
                :disabled="togglingId === service.id"
                :class="[
                  'inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition',
                  service.is_enabled
                    ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800/60'
                    : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700',
                ]"
                @click="toggleService(service)"
              >
                <span
                  :class="[
                    'size-1.5 rounded-full',
                    service.is_enabled ? 'bg-emerald-500' : 'bg-slate-400',
                  ]"
                />
                <span>{{ service.is_enabled ? 'Aktif' : 'Nonaktif' }}</span>
              </button>
            </div>
          </div>
          <div v-else class="px-5 py-10 text-center text-sm text-muted">
            Belum ada data layanan terjadwal.
          </div>
        </section>
      </div>

      <!-- Quick Action User -->
      <section class="ess-card overflow-hidden">
        <div
          class="flex flex-col justify-between gap-3 border-b border-default px-5 py-4 xl:flex-row xl:items-center"
        >
          <div>
            <h3 class="text-sm font-bold text-highlighted sm:text-base">Quick Action User</h3>
            <p class="text-xs text-muted">
              Cari user lalu reset password, batas password, atau batas foto secara instan.
            </p>
          </div>
          <form
            class="flex w-full flex-col gap-2 sm:flex-row xl:max-w-lg"
            @submit.prevent="loadDashboard"
          >
            <input
              v-model="filters.user_q"
              type="search"
              class="ess-input"
              placeholder="Cari nama, NIK, username, atau email..."
            />
            <div class="flex shrink-0 gap-2">
              <button type="submit" class="ess-primary-btn" :disabled="loading">
                <UIcon name="i-lucide-search" class="size-4" />
                <span>Cari</span>
              </button>
              <button
                type="button"
                class="ess-secondary-btn"
                aria-label="Reset pencarian"
                @click="resetFilters"
              >
                <UIcon name="i-lucide-rotate-ccw" class="size-4 text-muted" />
              </button>
            </div>
          </form>
        </div>

        <template v-if="users.length">
          <!-- Mobile User Action Cards -->
          <div class="divide-y divide-default lg:hidden">
            <article v-for="user in users" :key="`mob-user-${user.id}`" class="space-y-2.5 p-4">
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <p class="truncate text-sm font-semibold text-highlighted">{{ user.name }}</p>
                  <p class="truncate text-xs text-muted">
                    {{ user.username }}<span v-if="user.position"> · {{ user.position }}</span>
                  </p>
                </div>
                <div class="flex shrink-0 flex-wrap justify-end gap-1">
                  <UBadge color="neutral" variant="subtle" size="xs" :label="user.level_label" />
                  <UBadge
                    :color="user.is_active ? 'success' : 'error'"
                    variant="subtle"
                    size="xs"
                    :label="user.is_active ? 'Aktif' : 'Nonaktif'"
                  />
                </div>
              </div>

              <p class="text-xs text-muted">
                Last seen: {{ formatDateTime(user.last_seen_at) }}
              </p>

              <div class="flex flex-wrap gap-1.5 pt-0.5">
                <UButton
                  size="xs"
                  color="warning"
                  variant="soft"
                  icon="i-lucide-key-round"
                  label="Reset Pass"
                  :loading="saving"
                  @click="
                    runUserAction(
                      user,
                      resetItDashboardUserPassword,
                      `Reset password ${user.name} ke default 12345678?`,
                    )
                  "
                />
                <UButton
                  size="xs"
                  color="neutral"
                  variant="soft"
                  icon="i-lucide-clock-3"
                  label="Limit Pass"
                  :loading="saving"
                  @click="
                    runUserAction(
                      user,
                      resetItDashboardUserPasswordLimit,
                      `Kosongkan batas ganti password ${user.name}?`,
                    )
                  "
                />
                <UButton
                  size="xs"
                  color="neutral"
                  variant="soft"
                  icon="i-lucide-image"
                  label="Limit Foto"
                  :loading="saving"
                  @click="
                    runUserAction(
                      user,
                      resetItDashboardUserPhotoLimit,
                      `Kosongkan batas ganti foto ${user.name}?`,
                    )
                  "
                />
              </div>
            </article>
          </div>

          <!-- Desktop User Table -->
          <div class="hidden overflow-x-auto lg:block">
            <table class="w-full min-w-[920px] text-left">
              <thead class="border-b border-default bg-elevated/50">
                <tr>
                  <th class="px-4 py-3">User</th>
                  <th class="px-4 py-3">Role</th>
                  <th class="px-4 py-3">Status</th>
                  <th class="px-4 py-3">Last Seen</th>
                  <th class="px-4 py-3">Batas Perubahan</th>
                  <th class="px-4 py-3 text-right">Aksi Cepat</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-default">
                <tr v-for="user in users" :key="user.id">
                  <td class="px-4 py-3 align-top">
                    <p class="font-semibold text-highlighted">{{ user.name }}</p>
                    <p class="text-xs text-muted">
                      {{ user.username }}<span v-if="user.email"> · {{ user.email }}</span>
                    </p>
                    <p class="text-xs text-muted">
                      {{ user.position || '-'
                      }}<span v-if="user.department"> · {{ user.department }}</span>
                    </p>
                  </td>
                  <td class="px-4 py-3 align-top">
                    <UBadge color="neutral" variant="subtle" size="sm" :label="user.level_label" />
                  </td>
                  <td class="px-4 py-3 align-top">
                    <div class="flex flex-col items-start gap-1">
                      <UBadge
                        :color="user.is_active ? 'success' : 'error'"
                        variant="subtle"
                        size="sm"
                        :label="user.is_active ? 'Aktif' : 'Nonaktif'"
                      />
                      <UBadge
                        v-if="user.must_change_password"
                        color="warning"
                        variant="subtle"
                        size="xs"
                        label="Wajib ganti password"
                      />
                    </div>
                  </td>
                  <td class="whitespace-nowrap px-4 py-3 align-top text-xs text-muted">
                    {{ formatDateTime(user.last_seen_at) }}
                  </td>
                  <td class="px-4 py-3 align-top text-xs text-muted">
                    <p>Password: {{ formatDateTime(user.password_changed_at) }}</p>
                    <p>Foto: {{ formatDateTime(user.photo_changed_at) }}</p>
                  </td>
                  <td class="px-4 py-3 align-top">
                    <div class="flex flex-wrap justify-end gap-1.5">
                      <UButton
                        size="xs"
                        color="warning"
                        variant="soft"
                        icon="i-lucide-key-round"
                        label="Password"
                        :loading="saving"
                        @click="
                          runUserAction(
                            user,
                            resetItDashboardUserPassword,
                            `Reset password ${user.name} ke default 12345678?`,
                          )
                        "
                      />
                      <UButton
                        size="xs"
                        color="neutral"
                        variant="soft"
                        icon="i-lucide-clock-3"
                        label="Limit Pass"
                        :loading="saving"
                        @click="
                          runUserAction(
                            user,
                            resetItDashboardUserPasswordLimit,
                            `Kosongkan batas ganti password ${user.name}?`,
                          )
                        "
                      />
                      <UButton
                        size="xs"
                        color="neutral"
                        variant="soft"
                        icon="i-lucide-image"
                        label="Limit Foto"
                        :loading="saving"
                        @click="
                          runUserAction(
                            user,
                            resetItDashboardUserPhotoLimit,
                            `Kosongkan batas ganti foto ${user.name}?`,
                          )
                        "
                      />
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
        <div v-else class="px-5 py-10 text-center text-sm text-muted">
          Tidak ada user sesuai pencarian.
        </div>
      </section>

      <!-- Bottom Split: Recent Audit Logs & Latest Employees -->
      <div class="grid gap-5 xl:grid-cols-12">
        <section class="ess-card overflow-hidden xl:col-span-7">
          <div class="flex items-center justify-between gap-3 border-b border-default px-5 py-4">
            <div>
              <h3 class="text-sm font-bold text-highlighted sm:text-base">Log Perubahan Terbaru</h3>
              <p class="text-xs text-muted">5 aktivitas sistem terakhir yang tercatat.</p>
            </div>
            <RouterLink
              class="shrink-0 text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
              :to="{ name: 'audit-logs' }"
            >
              Lihat Semua
            </RouterLink>
          </div>
          <div v-if="recentAudits.length" class="divide-y divide-default">
            <div
              v-for="log in recentAudits"
              :key="log.id"
              class="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div class="min-w-0">
                <p class="truncate text-sm font-semibold text-highlighted">
                  {{ log.action || log.event || 'Aktivitas Sistem' }}
                </p>
                <p class="truncate text-xs text-muted">
                  {{ log.user_name || log.actor_name || 'Sistem' }}
                  <span v-if="log.description"> · {{ log.description }}</span>
                </p>
              </div>
              <span class="shrink-0 text-xs text-muted">
                {{ formatDateTime(log.created_at) }}
              </span>
            </div>
          </div>
          <div v-else class="px-5 py-10 text-center text-sm text-muted">
            Belum ada log perubahan terbaru.
          </div>
        </section>

        <section class="ess-card overflow-hidden xl:col-span-5">
          <div class="flex items-center justify-between gap-3 border-b border-default px-5 py-4">
            <div>
              <h3 class="text-sm font-bold text-highlighted sm:text-base">Karyawan Terbaru</h3>
              <p class="text-xs text-muted">Data karyawan yang paling akhir ditambahkan.</p>
            </div>
            <RouterLink
              class="shrink-0 text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
              to="/employees"
            >
              Semua Karyawan
            </RouterLink>
          </div>

          <div v-if="latestEmployees.length" class="divide-y divide-default">
            <RouterLink
              v-for="employee in latestEmployees"
              :key="employee.nik"
              class="flex items-center justify-between gap-3 px-5 py-3 transition hover:bg-elevated/60"
              :to="{ name: 'employee-detail', params: { nik: employee.nik } }"
            >
              <div class="flex min-w-0 items-center gap-3">
                <div
                  class="flex size-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                >
                  {{ employeeInitials(employee.name) }}
                </div>
                <div class="min-w-0">
                  <p class="truncate text-sm font-semibold text-highlighted">{{ employee.name }}</p>
                  <p class="truncate text-xs text-muted">
                    {{ employee.nik }} · {{ employee.position || '-' }}
                  </p>
                </div>
              </div>
              <UBadge
                color="neutral"
                variant="subtle"
                size="sm"
                :label="formatDate(employee.join_date)"
              />
            </RouterLink>
          </div>
          <div v-else class="px-5 py-10 text-center text-sm text-muted">
            Belum ada data karyawan.
          </div>
        </section>
      </div>
    </div>
  </section>
</template>
