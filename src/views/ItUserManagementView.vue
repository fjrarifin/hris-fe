<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import {
  createItUser,
  getMenuAccess,
  getItUsers,
  resetItUserEmailLimit,
  resetItUserPassword,
  resetItUserPasswordLimit,
  resetItUserPhotoLimit,
  updateItUser,
} from '../services/navigationService'
import { askConfirmation } from '../utils/confirmDialog'
import { formatDateTime } from '../utils/formatters'

const loading = ref(false)
const saving = ref(false)
const errorMessage = ref('')
const successMessage = ref('')
const records = ref([])
const pagination = ref({})
const selectedUser = ref(null)
const createDialogOpen = ref(false)
const menuOptions = ref([])
const menuLoading = ref(false)
const selectedCreateMenuIds = ref([])
const filters = reactive({
  q: '',
  level: '',
  status: '',
  page: 1,
  per_page: 15,
})
const form = reactive({
  name: '',
  username: '',
  email: '',
  level: 3,
  is_active: true,
  allow_mobile_attendance: false,
  allow_work_order: false,
})
const createForm = reactive({
  name: '',
  username: '',
  email: '',
  level: 2,
  is_active: true,
  allow_mobile_attendance: false,
  allow_work_order: false,
})

const levelOptions = [
  { value: 0, label: 'IT' },
  { value: 1, label: 'Admin' },
  { value: 2, label: 'HRD' },
  { value: 3, label: 'Karyawan' },
]
const formControlClass =
  'w-full rounded-md border border-default bg-default px-3 py-2 text-sm text-highlighted outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20'
const hasRecords = computed(() => records.value.length > 0)
const selectableMenus = computed(() => menuOptions.value.filter((menu) => menu.key !== 'dashboard'))

function clearMessages() {
  errorMessage.value = ''
  successMessage.value = ''
}

function menuAllowedForLevel(menu, level) {
  return (menu.allowed_levels || []).map(Number).includes(Number(level))
}

function resetCreateForm() {
  Object.assign(createForm, {
    name: '',
    username: '',
    email: '',
    level: 2,
    is_active: true,
    allow_mobile_attendance: false,
  allow_work_order: false,
  })
  applyDefaultMenusForLevel()
}

function applyDefaultMenusForLevel() {
  const level = Number(createForm.level)
  selectedCreateMenuIds.value = selectableMenus.value
    .filter((menu) => level === 0 || menuAllowedForLevel(menu, level))
    .map((menu) => menu.id)
}

async function loadMenuOptions() {
  if (menuOptions.value.length) return

  menuLoading.value = true
  try {
    const { data } = await getMenuAccess()
    menuOptions.value = data.menus || []
  } catch {
    errorMessage.value = 'Data menu tidak dapat dimuat.'
  } finally {
    menuLoading.value = false
  }
}

async function openCreateDialog() {
  clearMessages()
  await loadMenuOptions()
  resetCreateForm()
  createDialogOpen.value = true
}

function closeCreateDialog() {
  createDialogOpen.value = false
}

async function saveNewUser() {
  saving.value = true
  clearMessages()

  try {
    const payload = {
      ...createForm,
      menu_ids: selectedCreateMenuIds.value,
    }
    const { data } = await createItUser(payload)
    successMessage.value = data.message || 'User berhasil dibuat.'
    closeCreateDialog()
    await loadUsers(1)
  } catch (error) {
    errorMessage.value =
      error.response?.data?.message ||
      Object.values(error.response?.data?.errors || {})?.flat()?.[0] ||
      'User tidak dapat dibuat.'
  } finally {
    saving.value = false
  }
}

async function loadUsers(page = 1) {
  loading.value = true
  clearMessages()
  filters.page = page

  try {
    const { data } = await getItUsers(filters)
    records.value = data.records || []
    pagination.value = data.pagination || {}
    Object.assign(filters, data.filters || {}, { page })
  } catch {
    errorMessage.value = 'Data user tidak dapat dimuat.'
  } finally {
    loading.value = false
  }
}

function editUser(user) {
  selectedUser.value = user
  Object.assign(form, {
    name: user.name || '',
    username: user.username || '',
    email: user.email || '',
    level: user.level,
    is_active: user.is_active,
    allow_mobile_attendance: user.allow_mobile_attendance,
    allow_work_order: Boolean(user.allow_work_order),
  })
  clearMessages()
}

function closeEditor() {
  selectedUser.value = null
  clearMessages()
}

async function saveUser() {
  if (!selectedUser.value) return

  saving.value = true
  clearMessages()

  try {
    const { data } = await updateItUser(selectedUser.value.id, form)
    successMessage.value = data.message || 'User berhasil diperbarui.'
    selectedUser.value = data.record
    await loadUsers(filters.page)
  } catch (error) {
    errorMessage.value =
      error.response?.data?.message ||
      Object.values(error.response?.data?.errors || {})?.flat()?.[0] ||
      'User tidak dapat diperbarui.'
  } finally {
    saving.value = false
  }
}

async function runAction(user, action, message) {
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
    await loadUsers(filters.page)
  } catch {
    errorMessage.value = 'Aksi tidak dapat dijalankan.'
  } finally {
    saving.value = false
  }
}

async function toggleActive(user) {
  const confirmed = await askConfirmation({
    title: user.is_active ? 'Nonaktifkan User' : 'Aktifkan User',
    message: user.is_active
      ? `Nonaktifkan user ${user.name}? Sesi login aktif user ini akan dicabut.`
      : `Aktifkan kembali user ${user.name}?`,
    confirmLabel: user.is_active ? 'Nonaktifkan' : 'Aktifkan',
    color: user.is_active ? 'error' : 'primary',
  })
  if (!confirmed) return

  selectedUser.value = user
  Object.assign(form, {
    name: user.name || '',
    username: user.username || '',
    email: user.email || '',
    level: user.level,
    is_active: !user.is_active,
    allow_mobile_attendance: user.allow_mobile_attendance,
    allow_work_order: Boolean(user.allow_work_order),
  })
  await saveUser()
}

function resetFilters() {
  filters.q = ''
  filters.level = ''
  filters.status = ''
  loadUsers(1)
}

function actionItems(user) {
  return [
    {
      label: 'Edit',
      icon: 'i-lucide-pencil',
      onSelect: () => editUser(user),
    },
    {
      label: user.is_active ? 'Nonaktifkan' : 'Aktifkan',
      icon: user.is_active ? 'i-lucide-user-x' : 'i-lucide-user-check',
      onSelect: () => toggleActive(user),
    },
    {
      label: 'Reset Password',
      icon: 'i-lucide-key-round',
      onSelect: () =>
        runAction(user, resetItUserPassword, 'Reset password user ini ke default 12345678?'),
    },
    {
      label: 'Reset Batas Password',
      icon: 'i-lucide-clock-3',
      onSelect: () =>
        runAction(user, resetItUserPasswordLimit, 'Kosongkan password_changed_at user ini?'),
    },
    {
      label: 'Reset Email',
      icon: 'i-lucide-mail',
      onSelect: () =>
        runAction(user, resetItUserEmailLimit, 'Kosongkan email_updated_at user ini?'),
    },
    {
      label: 'Reset Foto',
      icon: 'i-lucide-image',
      onSelect: () =>
        runAction(user, resetItUserPhotoLimit, 'Kosongkan photo_changed_at user ini?'),
    },
  ]
}

onMounted(() => loadUsers())
</script>

<template>
  <section class="ess-page space-y-5">
    <header class="ess-header">
      <div>
        <h2 class="ess-title">Kelola User</h2>
        <p class="ess-subtitle">
          Aktifkan, nonaktifkan, edit akun, dan reset batas perubahan user.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <UBadge color="primary" variant="subtle" size="md" :label="`${pagination.total || 0} user`" />
        <button type="button" class="ess-primary-btn" @click="openCreateDialog">
          <UIcon name="i-lucide-user-plus" class="size-4" />
          <span>Tambah User</span>
        </button>
      </div>
    </header>

    <AlertToastBridge :error="errorMessage" :message="successMessage" />

    <div
      v-if="createDialogOpen"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Tambah user"
    >
      <button
        type="button"
        class="absolute inset-0 bg-slate-950/60"
        aria-label="Tutup tambah user"
        @click="closeCreateDialog"
      ></button>
      <UCard class="relative max-h-[88vh] w-full max-w-5xl overflow-hidden">
        <template #header>
          <div class="flex items-start justify-between gap-4">
            <div>
              <p class="text-sm font-semibold text-highlighted">Tambah User</p>
              <p class="mt-1 text-xs text-muted">
                Buat akun aplikasi untuk HRD, admin, IT, atau user internal non-karyawan.
              </p>
            </div>
            <UButton
              color="neutral"
              variant="ghost"
              size="sm"
              icon="i-lucide-x"
              @click="closeCreateDialog"
            />
          </div>
        </template>

        <form class="space-y-5" @submit.prevent="saveNewUser">
          <div class="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            <div>
              <label class="mb-1 block text-sm font-medium text-muted">Nama</label>
              <input
                v-model="createForm.name"
                :class="formControlClass"
                placeholder="Nama user"
                required
              />
            </div>
            <div>
              <label class="mb-1 block text-sm font-medium text-muted">Username</label>
              <input
                v-model="createForm.username"
                :class="formControlClass"
                placeholder="contoh: hrd0005"
                required
              />
            </div>
            <div>
              <label class="mb-1 block text-sm font-medium text-muted">Email</label>
              <input
                v-model="createForm.email"
                type="email"
                :class="formControlClass"
                placeholder="opsional"
              />
            </div>
            <div>
              <label class="mb-1 block text-sm font-medium text-muted">Role / Level</label>
              <select
                v-model.number="createForm.level"
                :class="formControlClass"
                @change="applyDefaultMenusForLevel"
              >
                <option v-for="level in levelOptions" :key="level.value" :value="level.value">
                  {{ level.label }}
                </option>
              </select>
            </div>
            <div class="flex items-end gap-6 pb-2 xl:col-span-2">
              <label class="flex items-center gap-2 text-sm font-medium text-highlighted">
                <input
                  v-model="createForm.is_active"
                  type="checkbox"
                  class="size-4 rounded border-default"
                />
                User aktif
              </label>
              <label class="flex items-center gap-2 text-sm font-medium text-highlighted">
                <input
                  v-model="createForm.allow_mobile_attendance"
                  type="checkbox"
                  class="size-4 rounded border-default"
                />
                Akses Absensi Mobile
              </label>
              <label class="flex items-center gap-2 text-sm font-medium text-highlighted">
                <input
                  v-model="createForm.allow_work_order"
                  type="checkbox"
                  class="size-4 rounded border-default"
                />
                Akses Work Order
              </label>
            </div>
          </div>

          <div class="rounded-lg border border-default bg-muted/30 p-4">
            <div class="mb-3 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <p class="text-sm font-semibold text-highlighted">Menu yang Ditampilkan</p>
                <p class="text-xs text-muted">
                  Dashboard selalu aktif. Centang menu lain yang boleh muncul untuk user ini.
                </p>
              </div>
              <UButton
                type="button"
                size="xs"
                color="neutral"
                variant="soft"
                icon="i-lucide-list-checks"
                label="Default Role"
                @click="applyDefaultMenusForLevel"
              />
            </div>
            <div v-if="menuLoading" class="py-6 text-center text-sm text-muted">Memuat menu...</div>
            <div
              v-else
              class="grid max-h-[34vh] gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3"
            >
              <label
                v-for="menu in selectableMenus"
                :key="menu.id"
                class="flex items-start gap-2 rounded-lg border border-default bg-default p-3 text-sm"
              >
                <input
                  v-model="selectedCreateMenuIds"
                  type="checkbox"
                  class="mt-0.5 size-4 rounded border-default"
                  :value="menu.id"
                />
                <span>
                  <span class="block font-medium text-highlighted">{{ menu.label }}</span>
                  <span class="block text-xs text-muted">{{ menu.path }}</span>
                </span>
              </label>
            </div>
          </div>

          <div
            class="flex flex-col gap-2 border-t border-default pt-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <p class="text-xs text-muted">
              Password awal user baru: <span class="font-semibold text-highlighted">12345678</span>,
              lalu wajib diganti saat login.
            </p>
            <div class="flex gap-2">
              <UButton
                type="button"
                color="neutral"
                variant="soft"
                label="Batal"
                @click="closeCreateDialog"
              />
              <UButton type="submit" icon="i-lucide-save" label="Simpan User" :loading="saving" />
            </div>
          </div>
        </form>
      </UCard>
    </div>

    <UCard>
      <form class="grid gap-3 md:grid-cols-2 xl:grid-cols-5" @submit.prevent="loadUsers(1)">
        <div class="xl:col-span-2">
          <label class="mb-1 block text-sm font-medium text-muted">Cari</label>
          <input
            v-model="filters.q"
            type="search"
            :class="formControlClass"
            placeholder="Nama, username, email"
          />
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium text-muted">Level</label>
          <select v-model="filters.level" :class="formControlClass">
            <option value="">Semua level</option>
            <option v-for="level in levelOptions" :key="level.value" :value="level.value">
              {{ level.label }}
            </option>
          </select>
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium text-muted">Status</label>
          <select v-model="filters.status" :class="formControlClass">
            <option value="">Semua status</option>
            <option value="active">Aktif</option>
            <option value="inactive">Nonaktif</option>
          </select>
        </div>
        <div class="flex items-end gap-2">
          <UButton type="submit" icon="i-lucide-search" label="Filter" :loading="loading" />
          <UButton
            type="button"
            color="neutral"
            variant="soft"
            icon="i-lucide-rotate-ccw"
            @click="resetFilters"
          />
        </div>
      </form>
    </UCard>

    <UCard v-if="selectedUser">
      <template #header>
        <div class="flex items-center justify-between gap-3">
          <div>
            <p class="text-sm font-semibold text-highlighted">Edit User</p>
            <p class="text-xs text-muted">{{ selectedUser.username }}</p>
          </div>
          <UButton
            color="neutral"
            variant="ghost"
            size="sm"
            icon="i-lucide-x"
            @click="closeEditor"
          />
        </div>
      </template>

      <form class="grid gap-3 md:grid-cols-2 xl:grid-cols-5" @submit.prevent="saveUser">
        <div>
          <label class="mb-1 block text-sm font-medium text-muted">Nama</label>
          <input v-model="form.name" :class="formControlClass" required />
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium text-muted">Username</label>
          <input v-model="form.username" :class="formControlClass" required />
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium text-muted">Email</label>
          <input v-model="form.email" type="email" :class="formControlClass" />
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium text-muted">Level</label>
          <select v-model.number="form.level" :class="formControlClass">
            <option v-for="level in levelOptions" :key="level.value" :value="level.value">
              {{ level.label }}
            </option>
          </select>
        </div>
        <div class="md:col-span-2 xl:col-span-5 flex items-center gap-6 pb-2">
          <label class="flex items-center gap-2 text-sm font-medium text-highlighted">
            <input v-model="form.is_active" type="checkbox" class="size-4 rounded border-default" />
            User aktif
          </label>
          <label class="flex items-center gap-2 text-sm font-medium text-highlighted">
            <input
              v-model="form.allow_mobile_attendance"
              type="checkbox"
              class="size-4 rounded border-default"
            />
            Akses Absensi Mobile
          </label>
          <label class="flex items-center gap-2 text-sm font-medium text-highlighted">
            <input
              v-model="form.allow_work_order"
              type="checkbox"
              class="size-4 rounded border-default"
            />
            Akses Work Order
          </label>
        </div>
        <div class="md:col-span-2 xl:col-span-5">
          <UButton type="submit" icon="i-lucide-save" label="Simpan Perubahan" :loading="saving" />
        </div>
      </form>
    </UCard>

    <div v-if="loading" class="py-10 text-center text-sm text-muted">Memuat user...</div>
    <div
      v-else-if="!hasRecords"
      class="rounded-lg border border-dashed border-gray-300 p-8 text-center text-sm text-muted dark:border-gray-700"
    >
      Tidak ada user sesuai filter.
    </div>

    <div v-else class="overflow-hidden rounded-lg border border-default bg-default">
      <div class="overflow-x-auto">
        <table class="w-full min-w-[1180px] text-left text-sm">
          <thead class="border-b border-default bg-elevated text-muted">
            <tr>
              <th class="px-4 py-3 font-medium">User</th>
              <th class="px-4 py-3 font-medium">Level</th>
              <th class="px-4 py-3 font-medium">Status</th>
              <th class="px-4 py-3 font-medium">Last Login / Seen</th>
              <th class="px-4 py-3 font-medium">Batas Perubahan</th>
              <th class="px-4 py-3 font-medium">Aksi</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="user in records"
              :key="user.id"
              class="border-b border-default last:border-0"
            >
              <td class="px-4 py-3">
                <p class="font-semibold text-highlighted">{{ user.name }}</p>
                <p class="text-xs text-muted">
                  {{ user.username }}<span v-if="user.email"> · {{ user.email }}</span>
                </p>
                <p v-if="user.position || user.department" class="mt-1 text-xs text-muted">
                  {{ user.position || '-' }} · {{ user.department || '-' }}
                </p>
              </td>
              <td class="px-4 py-3">
                <UBadge color="neutral" variant="subtle" :label="user.level_label" />
              </td>
              <td class="px-4 py-3">
                <UBadge
                  :color="user.is_active ? 'success' : 'error'"
                  variant="subtle"
                  :label="user.is_active ? 'Aktif' : 'Nonaktif'"
                />
              </td>
              <td class="px-4 py-3 text-muted">{{ formatDateTime(user.last_seen_at) }}</td>
              <td class="px-4 py-3 text-xs text-muted">
                <p>Password: {{ formatDateTime(user.password_changed_at) }}</p>
                <p>Email: {{ formatDateTime(user.email_updated_at) }}</p>
                <p>Foto: {{ formatDateTime(user.photo_changed_at) }}</p>
              </td>
              <td class="px-4 py-3">
                <div class="flex items-center">
                  <UDropdownMenu
                    :items="actionItems(user)"
                    :content="{ align: 'end', sideOffset: 8 }"
                  >
                    <UButton
                      size="sm"
                      color="neutral"
                      variant="ghost"
                      icon="i-lucide-more-vertical"
                    />
                  </UDropdownMenu>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-if="pagination.last_page > 1" class="flex items-center justify-between">
      <p class="text-sm text-muted">
        {{ pagination.from }}-{{ pagination.to }} dari {{ pagination.total }}
      </p>
      <div class="flex gap-2">
        <UButton
          color="neutral"
          variant="soft"
          icon="i-lucide-chevron-left"
          :disabled="pagination.current_page <= 1 || loading"
          @click="loadUsers(pagination.current_page - 1)"
        />
        <UButton
          color="neutral"
          variant="soft"
          icon="i-lucide-chevron-right"
          :disabled="pagination.current_page >= pagination.last_page || loading"
          @click="loadUsers(pagination.current_page + 1)"
        />
      </div>
    </div>
  </section>
</template>
