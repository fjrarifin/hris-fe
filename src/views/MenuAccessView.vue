<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  assignUserAccessRole,
  bulkAssignUserAccessRole,
  getMenuAccess,
  updateUserMenuAccess,
} from '../services/navigationService'
import { useAuthStore } from '../stores/auth'
import { apiError } from '../utils/formatters'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const loading = ref(true)
const busy = ref(false)
const savingUserId = ref(null)
const savingOverrideMenuId = ref(null)
const loadError = ref('')
const feedback = ref('')
const feedbackType = ref('success')

const roles = ref([])
const menus = ref([])
const menuGroups = ref([])
const users = ref([])

// User table filters
const userSearch = ref('')
const roleFilter = ref(String(route.query.role || 'all'))
const activeFilter = ref('all')

// Tool sub-tabs
const activeToolTab = ref('bulk')

// Bulk role assignment state
const bulkTargetRoleId = ref('')
const bulkUserSearch = ref('')
const selectedBulkUserIds = ref([])

// Per-user menu override state
const overrideUserSearch = ref('')
const selectedOverrideUserId = ref('')

const roleById = computed(() => {
  const map = new Map()
  for (const r of roles.value) map.set(r.id, r)
  return map
})

const roleBySlug = computed(() => {
  const map = new Map()
  for (const r of roles.value) map.set(r.slug, r)
  return map
})

const activeRoles = computed(() => roles.value.filter((r) => r.is_active))
const bulkAssignableRoles = computed(() =>
  roles.value.filter((r) => r.is_active && r.level !== 0 && r.slug !== 'it_admin'),
)

const userCountByRoleSlug = computed(() => {
  const counts = {}
  for (const u of users.value) {
    const slug = u.role_slug || 'unassigned'
    counts[slug] = (counts[slug] || 0) + 1
  }
  return counts
})

const filteredUsers = computed(() => {
  const q = userSearch.value.trim().toLowerCase()
  return users.value.filter((u) => {
    if (roleFilter.value !== 'all' && u.role_slug !== roleFilter.value) return false
    if (activeFilter.value === 'active' && !u.is_active) return false
    if (activeFilter.value === 'inactive' && u.is_active) return false
    if (!q) return true
    return (
      (u.name || '').toLowerCase().includes(q) ||
      (u.username || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q)
    )
  })
})

const selectableBulkUsers = computed(() => {
  const q = bulkUserSearch.value.trim().toLowerCase()
  const selfId = Number(auth.user?.id || 0)

  return users.value.filter((u) => {
    if (u.level === 0 || Number(u.id) === selfId) return false
    if (!q) return true
    return (
      (u.name || '').toLowerCase().includes(q) ||
      (u.username || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.role_name || '').toLowerCase().includes(q)
    )
  })
})

const filteredOverrideUsers = computed(() => {
  const q = overrideUserSearch.value.trim().toLowerCase()
  return users.value.filter((u) => {
    if (!q) return true
    return (
      (u.name || '').toLowerCase().includes(q) ||
      (u.username || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q)
    )
  })
})

const selectedOverrideUser = computed(() =>
  users.value.find((u) => Number(u.id) === Number(selectedOverrideUserId.value)) || null,
)

const groupedOverrideMenus = computed(() => {
  const byGroup = new Map()
  for (const group of menuGroups.value) {
    byGroup.set(group.id, { ...group, items: [] })
  }

  for (const menu of menus.value) {
    if (menu.is_locked) continue
    const groupId = menu.group || 'general'
    if (!byGroup.has(groupId)) {
      byGroup.set(groupId, { id: groupId, label: 'Menu Lainnya', items: [] })
    }
    byGroup.get(groupId).items.push(menu)
  }

  return Array.from(byGroup.values()).filter((group) => group.items.length > 0)
})

watch(
  () => route.query.role,
  (val) => {
    roleFilter.value = val ? String(val) : 'all'
  },
)

function getRoleMenuSummary(roleId) {
  const role = roleById.value.get(Number(roleId))
  if (!role) return 'Role belum ditetapkan'
  if (role.level === 0 || role.slug === 'it_admin') return 'Akses penuh seluruh modul & sistem'
  const count = (role.menu_keys || []).length
  return `${count} menu dapat diakses${role.is_active ? '' : ' (Role Nonaktif)'}`
}

function isUserDirty(user) {
  return (
    Number(user.role_id || 0) !== Number(user._origRoleId || 0) ||
    Boolean(user.is_active) !== Boolean(user._origActive)
  )
}

function isSelf(user) {
  return Number(user.id) === Number(auth.user?.id || 0)
}

async function loadData() {
  loading.value = true
  loadError.value = ''

  try {
    const { data } = await getMenuAccess()
    roles.value = data.roles || []
    menus.value = data.menus || []
    menuGroups.value = data.menu_groups || []
    users.value = (data.users || []).map((u) => ({
      ...u,
      role_id: u.role_id ? Number(u.role_id) : '',
      is_active: Boolean(u.is_active),
      _origRoleId: u.role_id ? Number(u.role_id) : '',
      _origActive: Boolean(u.is_active),
    }))

    if (
      !bulkTargetRoleId.value ||
      !bulkAssignableRoles.value.some((r) => Number(r.id) === Number(bulkTargetRoleId.value))
    ) {
      bulkTargetRoleId.value = bulkAssignableRoles.value[0]?.id ?? ''
    }
  } catch (error) {
    loadError.value = apiError(error, 'Data Role Akses tidak dapat dimuat.')
  } finally {
    loading.value = false
  }
}

async function saveSingleUser(user) {
  if (!user.role_id) {
    feedbackType.value = 'error'
    feedback.value = 'Pilih role terlebih dahulu.'
    return
  }

  savingUserId.value = user.id
  feedback.value = ''

  try {
    const { data } = await assignUserAccessRole(user.id, {
      role_id: Number(user.role_id),
      is_active: Boolean(user.is_active),
    })
    feedbackType.value = 'success'
    feedback.value = data.message || 'Role pengguna diperbarui.'
    await loadData()
  } catch (error) {
    feedbackType.value = 'error'
    feedback.value = apiError(error, 'Gagal memperbarui role pengguna.')
  } finally {
    savingUserId.value = null
  }
}

function selectAllFilteredBulkUsers() {
  const next = new Set(selectedBulkUserIds.value)
  for (const u of selectableBulkUsers.value) {
    next.add(u.id)
  }
  selectedBulkUserIds.value = Array.from(next)
}

function toggleBulkUser(userId, checked) {
  if (checked) {
    if (!selectedBulkUserIds.value.includes(userId)) {
      selectedBulkUserIds.value = [...selectedBulkUserIds.value, userId]
    }
  } else {
    selectedBulkUserIds.value = selectedBulkUserIds.value.filter((id) => id !== userId)
  }
}

async function submitBulkRoleAssign() {
  if (!selectedBulkUserIds.value.length || !bulkTargetRoleId.value) return

  busy.value = true
  feedback.value = ''

  try {
    const { data } = await bulkAssignUserAccessRole({
      role_id: Number(bulkTargetRoleId.value),
      user_ids: selectedBulkUserIds.value,
    })
    feedbackType.value = 'success'
    feedback.value = data.message || 'Role massal berhasil diterapkan.'
    selectedBulkUserIds.value = []
    await loadData()
  } catch (error) {
    feedbackType.value = 'error'
    feedback.value = apiError(error, 'Gagal menetapkan role secara massal.')
  } finally {
    busy.value = false
  }
}

function userOverrideValue(menu) {
  if (!selectedOverrideUser.value) return 'default'
  const record = (menu.user_access || []).find(
    (item) => Number(item.user_id) === Number(selectedOverrideUser.value.id),
  )
  if (!record) return 'default'
  return record.is_allowed ? 'allow' : 'deny'
}

function roleHasMenu(menu) {
  const user = selectedOverrideUser.value
  if (!user) return false
  if (user.level === 0) return true
  const role = roleById.value.get(Number(user.role_id))
  if (!role) return false
  return (role.menu_keys || []).includes(menu.key)
}

async function updateOverride(menu, mode) {
  if (!selectedOverrideUser.value) return

  savingOverrideMenuId.value = menu.id
  feedback.value = ''

  const value = mode === 'default' ? null : mode === 'allow'

  try {
    const { data } = await updateUserMenuAccess(menu.id, selectedOverrideUser.value.id, value)
    feedbackType.value = 'success'
    feedback.value = data.message || 'Override menu khusus user diperbarui.'
    await loadData()
    await auth.refresh()
  } catch (error) {
    feedbackType.value = 'error'
    feedback.value = apiError(error, 'Gagal menyimpan override menu user.')
  } finally {
    savingOverrideMenuId.value = null
  }
}

onMounted(loadData)
</script>

<template>
  <section class="space-y-6">
    <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <p class="text-sm font-medium text-primary">Akses &amp; Pengguna</p>
        <h1 class="text-2xl font-semibold text-highlighted">Role Akses Pengguna</h1>
        <p class="mt-1 text-sm text-muted">
          Tentukan role setiap pengguna, lakukan penetapan role secara massal, atau atur override
          akses halaman khusus per pengguna.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <UButton
          color="primary"
          variant="outline"
          icon="i-lucide-shield"
          label="Kelola Role & Menu di Role Master"
          @click="
            router.push({
              name: 'role-master',
              query: roleFilter !== 'all' ? { role: roleFilter } : {},
            })
          "
        />
      </div>
    </div>

    <UAlert
      v-if="loadError"
      color="error"
      variant="soft"
      title="Gagal Memuat Role Akses"
      :description="loadError"
    >
      <template #actions>
        <UButton size="xs" color="error" variant="solid" label="Muat Ulang" @click="loadData" />
      </template>
    </UAlert>

    <UAlert
      v-if="feedback"
      :color="feedbackType === 'error' ? 'error' : 'success'"
      variant="soft"
      :title="feedbackType === 'error' ? 'Terjadi Kesalahan' : 'Berhasil'"
      :description="feedback"
    />

    <div v-if="loading" class="rounded-xl border border-default p-10 text-center text-sm text-muted">
      Memuat daftar pengguna dan pemetaan role...
    </div>

    <template v-else-if="!loadError">
      <!-- Role Filter Chips -->
      <div class="flex flex-wrap gap-2" role="group" aria-label="Filter pengguna berdasarkan role">
        <button
          type="button"
          :class="[
            'inline-flex min-h-10 items-center gap-2 rounded-lg border px-3.5 py-2 text-sm transition focus:outline-none focus:ring-2 focus:ring-primary',
            roleFilter === 'all'
              ? 'border-primary bg-primary text-white font-semibold'
              : 'border-default bg-default text-highlighted hover:bg-elevated',
          ]"
          @click="roleFilter = 'all'"
        >
          <span>Semua Pengguna</span>
          <span class="rounded-md bg-black/15 px-1.5 py-0.5 text-xs">{{ users.length }}</span>
        </button>

        <button
          v-for="roleItem in roles"
          :key="roleItem.id"
          type="button"
          :class="[
            'inline-flex min-h-10 items-center gap-2 rounded-lg border px-3.5 py-2 text-sm transition focus:outline-none focus:ring-2 focus:ring-primary',
            roleFilter === roleItem.slug
              ? 'border-primary bg-primary text-white font-semibold'
              : 'border-default bg-default text-highlighted hover:bg-elevated',
          ]"
          @click="roleFilter = roleItem.slug"
        >
          <span>{{ roleItem.name }}</span>
          <span class="rounded-md bg-black/15 px-1.5 py-0.5 text-xs">
            {{ userCountByRoleSlug[roleItem.slug] || 0 }}
          </span>
        </button>
      </div>

      <!-- Primary Workspace: User -> Role Assignment Table -->
      <UCard>
        <template #header>
          <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 class="font-semibold text-highlighted">Penetapan Role Pengguna</h2>
              <p v-if="roleFilter !== 'all'" class="text-xs text-muted">
                Menampilkan anggota role
                <strong class="text-highlighted">
                  {{ roleBySlug.get(roleFilter)?.name || roleFilter }}
                </strong>
                ({{ getRoleMenuSummary(roleBySlug.get(roleFilter)?.id) }})
              </p>
              <p v-else class="text-xs text-muted">
                Menampilkan {{ filteredUsers.length }} dari {{ users.length }} pengguna.
              </p>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <input
                v-model="userSearch"
                type="search"
                aria-label="Cari nama, username, atau email"
                placeholder="Cari nama, NIK/username, email..."
                class="w-full rounded-lg border border-default bg-default px-3 py-2 text-sm text-highlighted focus:border-primary focus:outline-none sm:w-60"
              />
              <select
                v-model="activeFilter"
                aria-label="Filter status akun"
                class="rounded-lg border border-default bg-default px-3 py-2 text-sm text-highlighted focus:border-primary focus:outline-none"
              >
                <option value="all">Semua Status</option>
                <option value="active">Akun Aktif</option>
                <option value="inactive">Akun Nonaktif</option>
              </select>
            </div>
          </div>
        </template>

        <div v-if="!filteredUsers.length" class="py-10 text-center text-sm text-muted">
          Tidak ada pengguna yang cocok dengan filter saat ini.
        </div>

        <div v-else class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="border-b border-default text-xs uppercase text-muted">
              <tr>
                <th class="py-3 pr-4">Pengguna</th>
                <th class="px-3 py-3">Username / NIK</th>
                <th class="px-3 py-3">Role &amp; Cakupan Menu</th>
                <th class="px-3 py-3 text-center">Status Akun</th>
                <th class="py-3 pl-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="user in filteredUsers"
                :key="user.id"
                :class="[
                  'border-b border-default last:border-0 transition-colors',
                  isUserDirty(user) && 'bg-primary/5',
                ]"
              >
                <td class="py-3 pr-4">
                  <div class="flex items-center gap-2">
                    <span class="font-medium text-highlighted">{{ user.name }}</span>
                    <UBadge
                      v-if="isSelf(user)"
                      size="xs"
                      color="primary"
                      variant="subtle"
                      label="Akun Anda"
                    />
                  </div>
                  <p class="text-xs text-muted">{{ user.email || '-' }}</p>
                </td>

                <td class="px-3 py-3">
                  <code class="rounded bg-elevated px-2 py-0.5 text-xs text-highlighted">
                    {{ user.username }}
                  </code>
                </td>

                <td class="px-3 py-3">
                  <div v-if="isSelf(user)" class="space-y-0.5">
                    <p class="font-medium text-highlighted">
                      {{ user.role_name || 'IT Administrator' }} (Dilindungi)
                    </p>
                    <p class="text-xs text-muted">
                      Akun yang sedang login tidak dapat diubah sendiri
                    </p>
                  </div>
                  <div v-else class="space-y-1">
                    <select
                      v-model.number="user.role_id"
                      :aria-label="`Pilih role untuk ${user.name}`"
                      class="w-full max-w-xs rounded-lg border border-default bg-default px-2.5 py-1.5 text-sm text-highlighted focus:border-primary focus:outline-none"
                    >
                      <option
                        v-if="
                          user.role_id && !activeRoles.some((r) => Number(r.id) === Number(user.role_id))
                        "
                        :value="user.role_id"
                        disabled
                      >
                        {{ user.role_name || `Role #${user.role_id}` }} (Role Nonaktif)
                      </option>
                      <option v-for="roleOpt in activeRoles" :key="roleOpt.id" :value="roleOpt.id">
                        {{ roleOpt.name }} ({{ roleOpt.slug }})
                      </option>
                    </select>
                    <p class="text-xs text-muted">{{ getRoleMenuSummary(user.role_id) }}</p>
                  </div>
                </td>

                <td class="px-3 py-3 text-center">
                  <label class="inline-flex cursor-pointer items-center gap-1.5 text-xs">
                    <input
                      v-model="user.is_active"
                      type="checkbox"
                      :disabled="isSelf(user)"
                      class="size-4 rounded border-default text-primary disabled:opacity-50"
                    />
                    <span class="text-muted">{{ user.is_active ? 'Aktif' : 'Nonaktif' }}</span>
                  </label>
                </td>

                <td class="py-3 pl-3 text-right">
                  <UButton
                    v-if="!isSelf(user)"
                    size="xs"
                    :color="isUserDirty(user) ? 'primary' : 'neutral'"
                    :variant="isUserDirty(user) ? 'solid' : 'outline'"
                    label="Simpan"
                    :loading="savingUserId === user.id"
                    :disabled="!isUserDirty(user)"
                    @click="saveSingleUser(user)"
                  />
                  <span v-else class="text-xs text-muted">-</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </UCard>

      <!-- Secondary Tools Card: Bulk Assign & Per-User Menu Override -->
      <UCard>
        <template #header>
          <div class="flex flex-wrap items-center gap-2">
            <UButton
              size="sm"
              :color="activeToolTab === 'bulk' ? 'primary' : 'neutral'"
              :variant="activeToolTab === 'bulk' ? 'solid' : 'ghost'"
              icon="i-lucide-users"
              label="Penetapan Role Massal"
              @click="activeToolTab = 'bulk'"
            />
            <UButton
              size="sm"
              :color="activeToolTab === 'override' ? 'primary' : 'neutral'"
              :variant="activeToolTab === 'override' ? 'solid' : 'ghost'"
              icon="i-lucide-sliders-horizontal"
              label="Override Menu Khusus Per User"
              @click="activeToolTab = 'override'"
            />
          </div>
        </template>

        <!-- TAB 1: BULK ROLE ASSIGN -->
        <div v-if="activeToolTab === 'bulk'" class="space-y-4">
          <div class="grid gap-4 md:grid-cols-2">
            <label class="space-y-1.5 text-sm">
              <span class="font-medium text-highlighted">Role Target</span>
              <select
                v-model.number="bulkTargetRoleId"
                class="w-full rounded-lg border border-default bg-default px-3 py-2 text-sm text-highlighted focus:border-primary focus:outline-none"
              >
                <option
                  v-for="roleOpt in bulkAssignableRoles"
                  :key="roleOpt.id"
                  :value="roleOpt.id"
                >
                  {{ roleOpt.name }} ({{ roleOpt.slug }})
                </option>
              </select>
              <p class="text-xs text-muted">{{ getRoleMenuSummary(bulkTargetRoleId) }}</p>
            </label>

            <label class="space-y-1.5 text-sm">
              <span class="font-medium text-highlighted">Cari Pengguna</span>
              <input
                v-model="bulkUserSearch"
                type="search"
                placeholder="Filter nama, username, email, atau role saat ini..."
                class="w-full rounded-lg border border-default bg-default px-3 py-2 text-sm text-highlighted focus:border-primary focus:outline-none"
              />
            </label>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="text-xs text-muted">
              {{ selectedBulkUserIds.length }} pengguna dipilih (akun IT Administrator dilindungi
              dari perubahan massal).
            </p>
            <div class="flex items-center gap-2">
              <UButton
                size="xs"
                color="neutral"
                variant="outline"
                label="Pilih Semua Terfilter"
                @click="selectAllFilteredBulkUsers"
              />
              <UButton
                size="xs"
                color="neutral"
                variant="ghost"
                label="Kosongkan"
                :disabled="!selectedBulkUserIds.length"
                @click="selectedBulkUserIds = []"
              />
            </div>
          </div>

          <div
            v-if="!selectableBulkUsers.length"
            class="rounded-lg border border-default py-8 text-center text-sm text-muted"
          >
            Tidak ada pengguna yang tersedia untuk penetapan massal.
          </div>

          <div
            v-else
            class="grid max-h-72 gap-2 overflow-y-auto rounded-lg border border-default p-3 sm:grid-cols-2 lg:grid-cols-3"
          >
            <label
              v-for="u in selectableBulkUsers"
              :key="u.id"
              class="flex cursor-pointer items-start gap-2 rounded-lg border border-transparent p-2 hover:border-default hover:bg-elevated/60"
            >
              <input
                type="checkbox"
                :checked="selectedBulkUserIds.includes(u.id)"
                class="mt-0.5 size-4 rounded border-default text-primary"
                @change="toggleBulkUser(u.id, $event.target.checked)"
              />
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-medium text-highlighted">{{ u.name }}</p>
                <p class="truncate text-xs text-muted">
                  {{ u.username }} · {{ u.role_name || 'Tanpa role' }}
                </p>
              </div>
            </label>
          </div>

          <div class="flex justify-end">
            <UButton
              color="primary"
              :loading="busy"
              :disabled="!selectedBulkUserIds.length || !bulkTargetRoleId"
              :label="`Terapkan ke ${selectedBulkUserIds.length} Pengguna`"
              @click="submitBulkRoleAssign"
            />
          </div>
        </div>

        <!-- TAB 2: PER-USER MENU OVERRIDE -->
        <div v-else class="space-y-4">
          <p class="text-sm text-muted">
            Gunakan override jika satu pengguna tertentu perlu akses tambahan atau pembatasan
            halaman khusus di luar bawaan role-nya.
          </p>

          <div class="grid gap-3 md:grid-cols-2">
            <input
              v-model="overrideUserSearch"
              type="search"
              placeholder="Cari nama atau username..."
              class="rounded-lg border border-default bg-default px-3 py-2 text-sm text-highlighted focus:border-primary focus:outline-none"
            />
            <select
              v-model="selectedOverrideUserId"
              aria-label="Pilih user untuk override menu"
              class="rounded-lg border border-default bg-default px-3 py-2 text-sm text-highlighted focus:border-primary focus:outline-none"
            >
              <option value="">-- Pilih User --</option>
              <option v-for="u in filteredOverrideUsers" :key="u.id" :value="u.id">
                {{ u.name }} ({{ u.username }}) - {{ u.role_name || `Level ${u.level}` }}
              </option>
            </select>
          </div>

          <div v-if="!selectedOverrideUser" class="py-6 text-center text-sm text-muted">
            Pilih salah satu pengguna di atas untuk mengatur override menu per halaman.
          </div>

          <div v-else class="space-y-4">
            <div
              v-for="group in groupedOverrideMenus"
              :key="group.id"
              class="rounded-xl border border-default p-4"
            >
              <h3 class="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">
                {{ group.label }}
              </h3>

              <div class="grid gap-2.5 md:grid-cols-2">
                <div
                  v-for="menu in group.items"
                  :key="menu.id"
                  class="flex items-center justify-between gap-3 rounded-lg border border-default px-3 py-2"
                >
                  <div class="min-w-0">
                    <p class="truncate text-sm font-medium text-highlighted">{{ menu.label }}</p>
                    <p class="truncate text-xs text-muted">
                      Bawaan Role: {{ roleHasMenu(menu) ? 'Diizinkan' : 'Tidak' }}
                    </p>
                  </div>

                  <select
                    :value="userOverrideValue(menu)"
                    :disabled="savingOverrideMenuId === menu.id"
                    class="rounded-lg border border-default bg-default px-2.5 py-1.5 text-xs text-highlighted focus:border-primary focus:outline-none"
                    @change="updateOverride(menu, $event.target.value)"
                  >
                    <option value="default">Ikuti Role</option>
                    <option value="allow">Paksa Izinkan</option>
                    <option value="deny">Paksa Tolak</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        </div>
      </UCard>
    </template>
  </section>
</template>
