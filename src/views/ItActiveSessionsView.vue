<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import {
  forceLogoutItSession,
  forceLogoutItUserSessions,
  getItActiveSessions,
} from '../services/navigationService'
import { askConfirmation } from '../utils/confirmDialog'
import { apiError, formatDateTime } from '../utils/formatters'

const loading = ref(false)
const saving = ref(false)
const errorMessage = ref('')
const successMessage = ref('')
const records = ref([])
const pagination = ref({})
const summary = ref({})
const filters = reactive({
  q: '',
  platform: '',
  page: 1,
  per_page: 15,
})

const hasRecords = computed(() => records.value.length > 0)
const formControlClass =
  'w-full rounded-md border border-default bg-default px-3 py-2 text-sm text-highlighted outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20'

function clearMessages() {
  errorMessage.value = ''
  successMessage.value = ''
}

async function loadSessions(page = 1) {
  loading.value = true
  filters.page = page
  clearMessages()

  try {
    const { data } = await getItActiveSessions(filters)
    records.value = data.records || []
    pagination.value = data.pagination || {}
    summary.value = data.summary || {}
    Object.assign(filters, data.filters || {}, { page })
  } catch (error) {
    errorMessage.value = apiError(error, 'Sesi login aktif tidak dapat dimuat.')
  } finally {
    loading.value = false
  }
}

function resetFilters() {
  filters.q = ''
  filters.platform = ''
  loadSessions(1)
}

function platformColor(platform) {
  return platform === 'mobile' ? 'info' : 'primary'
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
    const { data } = await forceLogoutItSession(session.id)
    successMessage.value = data.message || 'Sesi login berhasil di-logout.'
    await loadSessions(pagination.value.current_page || 1)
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
    const { data } = await forceLogoutItUserSessions(session.user_id)
    successMessage.value = data.message || 'Sesi login user berhasil di-logout.'
    await loadSessions(pagination.value.current_page || 1)
  } catch (error) {
    errorMessage.value = apiError(error, 'Sesi login user tidak dapat di-logout.')
  } finally {
    saving.value = false
  }
}

onMounted(() => loadSessions())
</script>

<template>
  <section class="ess-page space-y-5">
    <header class="ess-header">
      <div>
        <h2 class="ess-title">Sesi Login Aktif</h2>
        <p class="ess-subtitle">
          Pantau user yang masih memiliki sesi aktif di HRIS Web dan aplikasi mobile.
        </p>
      </div>
      <button
        type="button"
        class="ess-secondary-btn"
        :disabled="loading"
        @click="loadSessions(pagination.current_page || 1)"
      >
        <UIcon name="i-lucide-refresh-cw" :class="['size-4 text-muted', loading && 'animate-spin']" />
        <span>Perbarui</span>
      </button>
    </header>

    <AlertToastBridge :error="errorMessage" :message="successMessage" />

    <!-- 3-Column Summary Strip -->
    <div class="ess-balance-strip">
      <div class="ess-balance-cell">
        <p class="ess-balance-value ess-balance-value--brand">{{ summary.total || 0 }}</p>
        <p class="ess-balance-label">Total Sesi</p>
      </div>
      <div class="ess-balance-cell">
        <p class="ess-balance-value">{{ summary.web || 0 }}</p>
        <p class="ess-balance-label">HRIS Web</p>
      </div>
      <div class="ess-balance-cell">
        <p class="ess-balance-value">{{ summary.mobile || 0 }}</p>
        <p class="ess-balance-label">Mobile App</p>
      </div>
    </div>

    <!-- Filter Bar -->
    <form
      class="ess-card grid gap-3 p-4 md:grid-cols-[minmax(0,1fr)_14rem_auto]"
      @submit.prevent="loadSessions(1)"
    >
      <label class="block text-xs font-semibold text-muted">
        Cari User
        <input
          v-model="filters.q"
          type="search"
          class="ess-input mt-1.5"
          placeholder="Nama, NIK, email, atau jabatan..."
        />
      </label>
      <label class="block text-xs font-semibold text-muted">
        Platform
        <select v-model="filters.platform" class="ess-input mt-1.5">
          <option value="">Semua platform</option>
          <option value="web">HRIS Web</option>
          <option value="mobile">Mobile</option>
        </select>
      </label>
      <div class="flex items-end gap-2">
        <button type="submit" class="ess-primary-btn" :disabled="loading">
          <UIcon name="i-lucide-search" class="size-4" />
          <span>Filter</span>
        </button>
        <button
          type="button"
          class="ess-secondary-btn"
          aria-label="Reset filter"
          @click="resetFilters"
        >
          <UIcon name="i-lucide-rotate-ccw" class="size-4 text-muted" />
        </button>
      </div>
    </form>

    <!-- Sessions Table -->
    <div class="ess-card overflow-hidden">
      <div v-if="loading" class="px-5 py-12 text-center text-sm text-muted">
        Memuat sesi login aktif...
      </div>

      <div v-else-if="hasRecords" class="overflow-x-auto">
        <table class="min-w-full text-left">
          <thead class="border-b border-default bg-elevated/50">
            <tr>
              <th class="px-4 py-3">User</th>
              <th class="px-4 py-3">Platform</th>
              <th class="px-4 py-3">Perangkat</th>
              <th class="px-4 py-3">Login</th>
              <th class="px-4 py-3">Aktif Terakhir</th>
              <th class="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-default">
            <tr v-for="session in records" :key="session.id">
              <td class="px-4 py-3 align-top">
                <div class="min-w-52">
                  <p class="font-semibold text-highlighted">{{ session.user_name }}</p>
                  <p class="text-xs text-muted">
                    {{ session.username || '-' }} · {{ session.level_label }}
                  </p>
                  <p class="text-xs text-muted">
                    {{ session.position || '-'
                    }}<span v-if="session.department"> · {{ session.department }}</span>
                  </p>
                </div>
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
                <p class="max-w-72 font-medium text-highlighted">{{ session.device_name }}</p>
                <p class="text-xs text-muted">
                  {{ session.network_address || 'IP tidak tersedia' }}
                </p>
              </td>
              <td class="whitespace-nowrap px-4 py-3 align-top text-xs text-muted">
                {{ formatDateTime(session.signed_in_at) }}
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
                    label="Semua"
                    :loading="saving"
                    @click="forceLogoutUser(session)"
                  />
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-else class="px-5 py-12 text-center text-sm text-muted">
        Tidak ada sesi login aktif pada filter ini.
      </div>
    </div>

    <div v-if="pagination.last_page > 1" class="flex items-center justify-between">
      <p class="text-xs text-muted">
        {{ pagination.from }}-{{ pagination.to }} dari {{ pagination.total }}
      </p>
      <div class="flex gap-2">
        <button
          type="button"
          class="ess-secondary-btn !min-h-9 !px-3"
          :disabled="pagination.current_page <= 1 || loading"
          @click="loadSessions(pagination.current_page - 1)"
        >
          <UIcon name="i-lucide-chevron-left" class="size-4" />
        </button>
        <button
          type="button"
          class="ess-secondary-btn !min-h-9 !px-3"
          :disabled="pagination.current_page >= pagination.last_page || loading"
          @click="loadSessions(pagination.current_page + 1)"
        >
          <UIcon name="i-lucide-chevron-right" class="size-4" />
        </button>
      </div>
    </div>
  </section>
</template>
