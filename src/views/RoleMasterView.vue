<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  deleteAccessRole,
  getMenuAccess,
  saveAccessRole,
  updateMenuAccess,
} from '../services/navigationService'
import { useAuthStore } from '../stores/auth'
import { apiError } from '../utils/formatters'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const loading = ref(true)
const busy = ref(false)
const savingMenuId = ref(null)
const loadError = ref('')
const feedback = ref('')
const feedbackType = ref('success')

const activeSection = ref('roles')
const roleSearch = ref('')
const statusFilter = ref('all')

// Checklist filters inside role editor
const checklistSearch = ref('')
const checklistDomain = ref('all')
const expandedGroups = ref(new Set())

// System menu tab filters
const menuSearch = ref('')
const menuGroupFilter = ref('all')

const roles = ref([])
const menus = ref([])
const menuGroups = ref([])

const selectedRoleKey = ref('') // role.slug or '__new__'
const isCreatingNew = ref(false)
const editingIsSystem = ref(false)
const slugTouchedManually = ref(false)
const deleteDialog = ref({ open: false, role: null })

const makeBlankForm = () => ({
  slug: '',
  name: '',
  description: '',
  level: 2,
  is_active: true,
  menu_keys: ['dashboard'],
})

const form = ref(makeBlankForm())

const levelOptions = [
  { value: 1, label: 'Level 1 - Administrator' },
  { value: 2, label: 'Level 2 - HRD' },
  { value: 3, label: 'Level 3 - Karyawan (ESS)' },
]

function levelBadgeLabel(level) {
  if (level === 0) return 'IT Admin'
  if (level === 1) return 'Administrator'
  if (level === 2) return 'HRD'
  return 'Karyawan'
}

function levelBadgeColor(level) {
  if (level === 0) return 'primary'
  if (level === 1) return 'warning'
  if (level === 2) return 'info'
  return 'neutral'
}

function groupDomain(groupId) {
  if (groupId.startsWith('it_')) return 'it'
  if (groupId.startsWith('hr_')) return 'hr'
  if (groupId.startsWith('staff_')) return 'staff'
  return 'general'
}

const selectedRole = computed(() => {
  if (isCreatingNew.value) return null
  return roles.value.find((r) => r.slug === selectedRoleKey.value) || null
})

const isViewingProtectedItAdmin = computed(
  () => !isCreatingNew.value && selectedRole.value && (selectedRole.value.level === 0 || selectedRole.value.slug === 'it_admin'),
)

const assignableMenus = computed(() =>
  menus.value.filter((menu) => !menu.is_admin_only && menu.key !== 'dashboard'),
)

const groupedAssignableMenus = computed(() => {
  const q = checklistSearch.value.trim().toLowerCase()
  const domain = checklistDomain.value
  const byGroup = new Map()

  for (const group of menuGroups.value) {
    byGroup.set(group.id, { ...group, domain: groupDomain(group.id), items: [] })
  }

  for (const menu of assignableMenus.value) {
    const groupId = menu.group || 'general'
    const itemDomain = groupDomain(groupId)

    if (domain === 'selected' && !form.value.menu_keys.includes(menu.key)) continue
    if (domain !== 'all' && domain !== 'selected' && itemDomain !== domain) continue

    if (q) {
      const matches =
        (menu.label || '').toLowerCase().includes(q) ||
        (menu.key || '').toLowerCase().includes(q) ||
        (menu.path || '').toLowerCase().includes(q)
      if (!matches) continue
    }

    if (!byGroup.has(groupId)) {
      byGroup.set(groupId, { id: groupId, label: 'Menu Lainnya', domain: 'general', items: [] })
    }
    byGroup.get(groupId).items.push(menu)
  }

  return Array.from(byGroup.values()).filter((group) => group.items.length > 0)
})

const filteredRoles = computed(() => {
  const q = roleSearch.value.trim().toLowerCase()
  return roles.value.filter((role) => {
    if (statusFilter.value === 'active' && !role.is_active) return false
    if (statusFilter.value === 'inactive' && role.is_active) return false
    if (!q) return true
    return (
      (role.name || '').toLowerCase().includes(q) ||
      (role.slug || '').toLowerCase().includes(q) ||
      (role.description || '').toLowerCase().includes(q)
    )
  })
})

const groupLabelMap = computed(() => {
  const map = new Map()
  for (const g of menuGroups.value) map.set(g.id, g.label)
  return map
})

const filteredSystemMenus = computed(() => {
  const q = menuSearch.value.trim().toLowerCase()
  return menus.value.filter((menu) => {
    if (menuGroupFilter.value !== 'all' && (menu.group || 'general') !== menuGroupFilter.value) {
      return false
    }
    if (!q) return true
    return (
      (menu.label || '').toLowerCase().includes(q) ||
      (menu.key || '').toLowerCase().includes(q) ||
      (menu.path || '').toLowerCase().includes(q)
    )
  })
})

const summaryStats = computed(() => ({
  totalRoles: roles.value.length,
  activeRoles: roles.value.filter((r) => r.is_active).length,
  customRoles: roles.value.filter((r) => !r.is_system).length,
  activeMenus: menus.value.filter((m) => m.is_active).length,
}))

function normalizeSlug(input) {
  return String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/^[0-9]+/, '')
    .slice(0, 60)
}

function onRoleNameInput() {
  if (isCreatingNew.value && !slugTouchedManually.value) {
    form.value.slug = normalizeSlug(form.value.name)
  }
}

function onRoleSlugInput() {
  slugTouchedManually.value = true
  form.value.slug = normalizeSlug(form.value.slug)
}

function syncDefaultExpandedGroups(selectedKeys) {
  const next = new Set()
  const keySet = new Set(selectedKeys || [])
  for (const menu of assignableMenus.value) {
    if (keySet.has(menu.key)) {
      next.add(menu.group || 'general')
    }
  }
  if (next.size === 0 && menuGroups.value.length > 0) {
    next.add(menuGroups.value[0].id)
  }
  expandedGroups.value = next
}

function isGroupExpanded(groupId) {
  if (checklistSearch.value.trim() || checklistDomain.value !== 'all') return true
  return expandedGroups.value.has(groupId)
}

function toggleGroupExpanded(groupId) {
  const next = new Set(expandedGroups.value)
  if (next.has(groupId)) next.delete(groupId)
  else next.add(groupId)
  expandedGroups.value = next
}

function expandAllGroups() {
  expandedGroups.value = new Set(menuGroups.value.map((g) => g.id))
}

function collapseAllGroups() {
  expandedGroups.value = new Set()
}

function startNewRole() {
  isCreatingNew.value = true
  selectedRoleKey.value = '__new__'
  editingIsSystem.value = false
  slugTouchedManually.value = false
  checklistSearch.value = ''
  checklistDomain.value = 'all'
  form.value = makeBlankForm()
  expandedGroups.value = new Set(['hr_employees', 'hr_attendance'])
  activeSection.value = 'roles'
}

function selectRole(roleItem) {
  isCreatingNew.value = false
  selectedRoleKey.value = roleItem.slug
  editingIsSystem.value = Boolean(roleItem.is_system)
  slugTouchedManually.value = true
  checklistSearch.value = ''
  checklistDomain.value = 'all'

  const menuKeys = Array.isArray(roleItem.menu_keys)
    ? roleItem.menu_keys.filter((key) => key !== 'role-master' && key !== 'menu-access')
    : ['dashboard']

  form.value = {
    slug: roleItem.slug,
    name: roleItem.name || '',
    description: roleItem.description || '',
    level: Number(roleItem.level) || 2,
    is_active: Boolean(roleItem.is_active),
    menu_keys: menuKeys,
  }

  syncDefaultExpandedGroups(menuKeys)
  activeSection.value = 'roles'
}

function isMenuSelected(menuKey) {
  return form.value.menu_keys.includes(menuKey)
}

function toggleMenuSelection(menuKey, checked) {
  if (checked) {
    if (!form.value.menu_keys.includes(menuKey)) {
      form.value.menu_keys = [...form.value.menu_keys, menuKey]
    }
  } else {
    form.value.menu_keys = form.value.menu_keys.filter((key) => key !== menuKey)
  }
}

function selectAllInGroup(group) {
  const next = new Set(form.value.menu_keys)
  for (const item of group.items) {
    next.add(item.key)
  }
  form.value.menu_keys = Array.from(next)
}

function clearGroup(group) {
  const remove = new Set(group.items.map((item) => item.key))
  form.value.menu_keys = form.value.menu_keys.filter((key) => !remove.has(key))
}

function countSelectedInGroup(group) {
  return group.items.filter((item) => form.value.menu_keys.includes(item.key)).length
}

function openRoleUsers(roleItem) {
  router.push({ name: 'menu-access', query: { role: roleItem.slug } })
}

async function loadData(preferredSlug = '') {
  loading.value = true
  loadError.value = ''

  try {
    const { data } = await getMenuAccess()
    roles.value = data.roles || []
    menus.value = (data.menus || []).map((menu) => ({
      ...menu,
      _origLabel: menu.label,
      _origSortOrder: menu.sort_order,
      _origActive: Boolean(menu.is_active),
    }))
    menuGroups.value = data.menu_groups || []

    const targetSlug = preferredSlug || String(route.query.role || '') || selectedRoleKey.value
    if (targetSlug && targetSlug !== '__new__') {
      const found = roles.value.find((r) => r.slug === targetSlug)
      if (found) {
        selectRole(found)
        return
      }
    }

    if (!isCreatingNew.value && roles.value.length > 0) {
      const defaultRole = roles.value.find((r) => r.level !== 0) || roles.value[0]
      selectRole(defaultRole)
    }
  } catch (error) {
    loadError.value = apiError(error, 'Data Role Master tidak dapat dimuat.')
  } finally {
    loading.value = false
  }
}

async function submitRoleForm() {
  if (!form.value.name.trim() || !form.value.slug.trim()) {
    feedbackType.value = 'error'
    feedback.value = 'Nama role dan slug wajib diisi.'
    return
  }

  busy.value = true
  feedback.value = ''
  const savedSlug = form.value.slug.trim()

  try {
    const { data } = await saveAccessRole({
      slug: savedSlug,
      name: form.value.name.trim(),
      description: form.value.description?.trim() || null,
      level: Number(form.value.level),
      is_active: Boolean(form.value.is_active),
      menu_keys: form.value.menu_keys,
    })
    feedbackType.value = 'success'
    feedback.value = data.message || 'Role berhasil disimpan.'
    isCreatingNew.value = false
    await loadData(savedSlug)
    await auth.refresh()
  } catch (error) {
    feedbackType.value = 'error'
    feedback.value = apiError(error, 'Gagal menyimpan role.')
  } finally {
    busy.value = false
  }
}

function askDeleteRole(roleItem) {
  if (!roleItem || roleItem.is_system || roleItem.users_count > 0) return
  deleteDialog.value = { open: true, role: roleItem }
}

function closeDeleteDialog() {
  deleteDialog.value = { open: false, role: null }
}

async function confirmDeleteRole() {
  const target = deleteDialog.value.role
  if (!target) return
  closeDeleteDialog()

  busy.value = true
  feedback.value = ''

  try {
    const { data } = await deleteAccessRole(target.id)
    feedbackType.value = 'success'
    feedback.value = data.message || 'Role berhasil dihapus.'
    selectedRoleKey.value = ''
    await loadData()
  } catch (error) {
    feedbackType.value = 'error'
    feedback.value = apiError(error, 'Gagal menghapus role.')
  } finally {
    busy.value = false
  }
}

function isMenuDirty(menu) {
  return (
    menu.label !== menu._origLabel ||
    Number(menu.sort_order) !== Number(menu._origSortOrder) ||
    Boolean(menu.is_active) !== Boolean(menu._origActive)
  )
}

async function saveSystemMenu(menu) {
  savingMenuId.value = menu.id
  feedback.value = ''

  try {
    const { data } = await updateMenuAccess(menu.id, {
      label: String(menu.label || '').trim(),
      sort_order: Number(menu.sort_order) || 0,
      is_active: Boolean(menu.is_active),
    })
    feedbackType.value = 'success'
    feedback.value = data.message || 'Pengaturan menu disimpan.'
    await loadData(selectedRoleKey.value)
    await auth.refresh()
  } catch (error) {
    feedbackType.value = 'error'
    feedback.value = apiError(error, 'Gagal menyimpan pengaturan menu.')
  } finally {
    savingMenuId.value = null
  }
}

function handleKeydown(event) {
  if (event.key === 'Escape' && deleteDialog.value.open) {
    closeDeleteDialog()
  }
}

onMounted(() => {
  document.addEventListener('keydown', handleKeydown)
  loadData()
})

onBeforeUnmount(() => {
  document.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <section class="ess-page space-y-5">
    <header class="ess-header">
      <div>
        <div class="flex flex-wrap items-center gap-2">
          <h2 class="ess-title">Role Master</h2>
          <span
            v-if="!loading && !loadError"
            class="rounded-full bg-elevated px-2.5 py-0.5 text-xs font-semibold text-muted ring-1 ring-default"
          >
            {{ summaryStats.totalRoles }} Role · {{ summaryStats.activeRoles }} Aktif ·
            {{ summaryStats.customRoles }} Kustom · {{ summaryStats.activeMenus }} Menu
          </span>
        </div>
        <p class="ess-subtitle">
          Pilih role di panel kiri untuk mengatur hak akses halaman, atau kelola menu sistem secara
          global.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          class="ess-secondary-btn"
          @click="router.push({ name: 'menu-access' })"
        >
          <UIcon name="i-lucide-user-cog" class="size-4 text-muted" />
          <span>Buka Role Akses</span>
        </button>
        <button type="button" class="ess-primary-btn" @click="startNewRole">
          <UIcon name="i-lucide-plus" class="size-4" />
          <span>Tambah Role Baru</span>
        </button>
      </div>
    </header>

    <UAlert
      v-if="loadError"
      color="error"
      variant="soft"
      title="Gagal Memuat Data"
      :description="loadError"
    >
      <template #actions>
        <UButton size="xs" color="error" variant="solid" label="Muat Ulang" @click="loadData()" />
      </template>
    </UAlert>

    <UAlert
      v-if="feedback"
      :color="feedbackType === 'error' ? 'error' : 'success'"
      variant="soft"
      :title="feedbackType === 'error' ? 'Terjadi Kesalahan' : 'Berhasil'"
      :description="feedback"
    />

    <!-- Mode Switch Tabs -->
    <div class="flex flex-wrap items-center gap-2 border-b border-default pb-3">
      <UButton
        size="sm"
        :color="activeSection === 'roles' ? 'primary' : 'neutral'"
        :variant="activeSection === 'roles' ? 'solid' : 'ghost'"
        icon="i-lucide-shield"
        label="Kelola Role & Menu"
        @click="activeSection = 'roles'"
      />
      <UButton
        size="sm"
        :color="activeSection === 'menus' ? 'primary' : 'neutral'"
        :variant="activeSection === 'menus' ? 'solid' : 'ghost'"
        icon="i-lucide-layout-list"
        label="Pengaturan Menu Sistem"
        @click="activeSection = 'menus'"
      />
    </div>

    <div v-if="loading" class="rounded-xl border border-default p-10 text-center text-sm text-muted">
      Memuat daftar role dan konfigurasi menu...
    </div>

    <!-- TAB 1: MASTER-DETAIL SPLIT WORKSPACE -->
    <div
      v-else-if="!loadError && activeSection === 'roles'"
      class="grid items-start gap-5 xl:grid-cols-12"
    >
      <!-- LEFT PANEL: ROLE LIST -->
      <UCard class="xl:col-span-4 2xl:col-span-3">
        <template #header>
          <div class="space-y-2.5">
            <div class="flex items-center justify-between">
              <h2 class="text-sm font-semibold text-highlighted">Daftar Role</h2>
              <span class="text-xs text-muted">{{ filteredRoles.length }} role</span>
            </div>
            <div class="flex gap-2">
              <input
                v-model="roleSearch"
                type="search"
                placeholder="Cari role..."
                class="min-w-0 flex-1 rounded-lg border border-default bg-default px-2.5 py-1.5 text-sm text-highlighted focus:border-primary focus:outline-none"
              />
              <select
                v-model="statusFilter"
                aria-label="Filter status role"
                class="rounded-lg border border-default bg-default px-2 py-1.5 text-xs text-highlighted focus:border-primary focus:outline-none"
              >
                <option value="all">Semua</option>
                <option value="active">Aktif</option>
                <option value="inactive">Nonaktif</option>
              </select>
            </div>
          </div>
        </template>

        <div v-if="!filteredRoles.length" class="py-8 text-center text-sm text-muted">
          Tidak ada role yang cocok.
        </div>

        <div v-else class="space-y-2">
          <button
            v-for="roleItem in filteredRoles"
            :key="roleItem.id"
            type="button"
            :class="[
              'w-full rounded-xl border p-3 text-left transition focus:outline-none focus:ring-2 focus:ring-primary',
              !isCreatingNew && selectedRoleKey === roleItem.slug
                ? 'border-primary bg-primary/8'
                : 'border-default bg-default hover:bg-elevated/60',
            ]"
            @click="selectRole(roleItem)"
          >
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <p class="truncate text-sm font-semibold text-highlighted">{{ roleItem.name }}</p>
                <p class="truncate font-mono text-xs text-muted">{{ roleItem.slug }}</p>
              </div>
              <UBadge
                size="xs"
                :color="roleItem.is_active ? 'success' : 'error'"
                variant="soft"
                :label="roleItem.is_active ? 'Aktif' : 'Nonaktif'"
              />
            </div>

            <div class="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
              <div class="flex items-center gap-1.5">
                <UBadge
                  size="xs"
                  :color="levelBadgeColor(roleItem.level)"
                  variant="subtle"
                  :label="levelBadgeLabel(roleItem.level)"
                />
                <span>
                  {{
                    roleItem.level === 0
                      ? 'Semua menu'
                      : `${(roleItem.menu_keys || []).length} menu`
                  }}
                </span>
              </div>
              <span class="font-medium text-highlighted">{{ roleItem.users_count }} user</span>
            </div>
          </button>
        </div>
      </UCard>

      <!-- RIGHT PANEL: ROLE DETAIL & EDITOR -->
      <div class="xl:col-span-8 2xl:col-span-9">
        <!-- Protected IT Admin Notice -->
        <UCard v-if="isViewingProtectedItAdmin">
          <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div class="space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <h2 class="text-lg font-semibold text-highlighted">{{ selectedRole.name }}</h2>
                <code class="rounded bg-elevated px-2 py-0.5 text-xs text-muted">
                  {{ selectedRole.slug }}
                </code>
                <UBadge size="xs" color="primary" variant="soft" label="Dilindungi Sistem" />
              </div>
              <p class="text-sm text-muted">
                {{ selectedRole.description }}
              </p>
              <p class="pt-2 text-xs text-muted">
                Role IT Administrator selalu memiliki akses penuh ke seluruh halaman dan pengaturan
                sistem agar akses administrasi tidak pernah terkunci.
              </p>
            </div>
            <UButton
              color="neutral"
              variant="outline"
              size="sm"
              :label="`Lihat ${selectedRole.users_count} Pengguna`"
              @click="openRoleUsers(selectedRole)"
            />
          </div>
        </UCard>

        <!-- Editable Role Form -->
        <UCard v-else>
          <template #header>
            <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div class="flex flex-wrap items-center gap-2">
                  <h2 class="text-base font-semibold text-highlighted">
                    {{ isCreatingNew ? 'Buat Role Baru' : form.name || form.slug }}
                  </h2>
                  <UBadge
                    v-if="!isCreatingNew && editingIsSystem"
                    size="xs"
                    color="neutral"
                    variant="subtle"
                    label="Role Sistem"
                  />
                  <UBadge
                    v-else-if="!isCreatingNew"
                    size="xs"
                    color="info"
                    variant="subtle"
                    label="Role Kustom"
                  />
                </div>
                <p class="text-xs text-muted">
                  Atur profil role dan centang halaman yang diizinkan untuk role ini.
                </p>
              </div>

              <div class="flex flex-wrap items-center gap-2">
                <UButton
                  v-if="!isCreatingNew && selectedRole"
                  size="xs"
                  color="neutral"
                  variant="outline"
                  :label="`${selectedRole.users_count} Pengguna`"
                  icon="i-lucide-users"
                  @click="openRoleUsers(selectedRole)"
                />
                <UButton
                  v-if="!isCreatingNew && selectedRole && !selectedRole.is_system"
                  size="xs"
                  color="error"
                  variant="soft"
                  label="Hapus Role"
                  :disabled="busy || selectedRole.users_count > 0"
                  :title="
                    selectedRole.users_count > 0
                      ? 'Pindahkan pengguna ke role lain terlebih dahulu di Role Akses'
                      : 'Hapus role kustom'
                  "
                  @click="askDeleteRole(selectedRole)"
                />
              </div>
            </div>
          </template>

          <form class="space-y-5" @submit.prevent="submitRoleForm">
            <!-- Compact Role Metadata -->
            <div class="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
              <label class="space-y-1 text-xs">
                <span class="font-medium text-muted">Nama Role</span>
                <input
                  v-model="form.name"
                  type="text"
                  required
                  placeholder="Contoh: HR Recruitment"
                  class="w-full rounded-lg border border-default bg-default px-3 py-2 text-sm text-highlighted focus:border-primary focus:outline-none"
                  @input="onRoleNameInput"
                />
              </label>

              <label class="space-y-1 text-xs">
                <span class="font-medium text-muted">Slug</span>
                <input
                  v-model="form.slug"
                  type="text"
                  required
                  :disabled="!isCreatingNew"
                  placeholder="hr_recruitment"
                  class="w-full rounded-lg border border-default bg-default px-3 py-2 font-mono text-sm text-highlighted disabled:opacity-60 focus:border-primary focus:outline-none"
                  @input="onRoleSlugInput"
                />
              </label>

              <label class="space-y-1 text-xs">
                <span class="font-medium text-muted">Base Level Portal</span>
                <select
                  v-model.number="form.level"
                  :disabled="editingIsSystem"
                  class="w-full rounded-lg border border-default bg-default px-3 py-2 text-sm text-highlighted disabled:opacity-60 focus:border-primary focus:outline-none"
                >
                  <option v-for="opt in levelOptions" :key="opt.value" :value="opt.value">
                    {{ opt.label }}
                  </option>
                </select>
              </label>

              <div class="flex items-end pb-2">
                <label class="inline-flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    v-model="form.is_active"
                    type="checkbox"
                    class="size-4 rounded border-default text-primary"
                  />
                  <span class="font-medium text-highlighted">Status Role Aktif</span>
                </label>
              </div>
            </div>

            <label class="block space-y-1 text-xs">
              <span class="font-medium text-muted">Deskripsi Singkat</span>
              <input
                v-model="form.description"
                type="text"
                maxlength="255"
                placeholder="Ringkasan cakupan tugas atau batasan role ini..."
                class="w-full rounded-lg border border-default bg-default px-3 py-2 text-sm text-highlighted focus:border-primary focus:outline-none"
              />
            </label>

            <!-- Menu Checklist Toolbar -->
            <div class="space-y-3 border-t border-default pt-4">
              <div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <h3 class="text-sm font-semibold text-highlighted">
                    Hak Akses Halaman ({{ form.menu_keys.length }} dipilih)
                  </h3>
                  <p class="text-xs text-muted">
                    Dashboard selalu aktif otomatis. Klik header grup untuk buka/tutup daftar menu.
                  </p>
                </div>

                <div class="flex flex-wrap items-center gap-2">
                  <input
                    v-model="checklistSearch"
                    type="search"
                    placeholder="Cari nama halaman..."
                    class="w-full rounded-lg border border-default bg-default px-3 py-1.5 text-sm text-highlighted focus:border-primary focus:outline-none sm:w-52"
                  />
                  <UButton
                    type="button"
                    size="xs"
                    color="neutral"
                    variant="ghost"
                    label="Buka Semua"
                    @click="expandAllGroups"
                  />
                  <UButton
                    type="button"
                    size="xs"
                    color="neutral"
                    variant="ghost"
                    label="Tutup Semua"
                    @click="collapseAllGroups"
                  />
                </div>
              </div>

              <!-- Domain Filter Pills -->
              <div class="flex flex-wrap gap-1.5">
                <button
                  v-for="pill in [
                    { id: 'all', label: 'Semua Modul' },
                    { id: 'selected', label: `Terpilih (${form.menu_keys.length})` },
                    { id: 'hr', label: 'HRD' },
                    { id: 'staff', label: 'Karyawan (ESS)' },
                    { id: 'it', label: 'IT & Event' },
                  ]"
                  :key="pill.id"
                  type="button"
                  :class="[
                    'rounded-lg border px-3 py-1.5 text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-primary',
                    checklistDomain === pill.id
                      ? 'border-primary bg-primary text-white'
                      : 'border-default bg-default text-muted hover:text-highlighted',
                  ]"
                  @click="checklistDomain = pill.id"
                >
                  {{ pill.label }}
                </button>
              </div>

              <div
                v-if="!groupedAssignableMenus.length"
                class="rounded-xl border border-default py-8 text-center text-sm text-muted"
              >
                Tidak ada halaman yang cocok dengan filter.
              </div>

              <!-- Collapsible Group Accordions -->
              <div v-else class="space-y-2.5">
                <div
                  v-for="group in groupedAssignableMenus"
                  :key="group.id"
                  class="overflow-hidden rounded-xl border border-default"
                >
                  <div
                    class="flex flex-wrap items-center justify-between gap-2 bg-elevated/40 px-3.5 py-2.5"
                  >
                    <button
                      type="button"
                      class="flex min-w-0 flex-1 items-center gap-2 text-left focus:outline-none"
                      @click="toggleGroupExpanded(group.id)"
                    >
                      <UIcon
                        :name="
                          isGroupExpanded(group.id)
                            ? 'i-lucide-chevron-down'
                            : 'i-lucide-chevron-right'
                        "
                        class="size-4 shrink-0 text-muted"
                      />
                      <span class="text-sm font-semibold text-highlighted">{{ group.label }}</span>
                      <UBadge
                        size="xs"
                        :color="countSelectedInGroup(group) > 0 ? 'primary' : 'neutral'"
                        variant="subtle"
                        :label="`${countSelectedInGroup(group)} / ${group.items.length}`"
                      />
                    </button>

                    <div class="flex items-center gap-1">
                      <UButton
                        type="button"
                        size="xs"
                        color="neutral"
                        variant="ghost"
                        label="Pilih Semua"
                        @click="selectAllInGroup(group)"
                      />
                      <UButton
                        type="button"
                        size="xs"
                        color="neutral"
                        variant="ghost"
                        label="Kosongkan"
                        @click="clearGroup(group)"
                      />
                    </div>
                  </div>

                  <div
                    v-if="isGroupExpanded(group.id)"
                    class="grid gap-2 border-t border-default p-3 sm:grid-cols-2 lg:grid-cols-3"
                  >
                    <label
                      v-for="menu in group.items"
                      :key="menu.id"
                      :title="`${menu.path} (${menu.key})`"
                      :class="[
                        'flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-sm transition',
                        isMenuSelected(menu.key)
                          ? 'border-primary/40 bg-primary/5 text-highlighted'
                          : 'border-default bg-default text-muted hover:text-highlighted',
                      ]"
                    >
                      <input
                        type="checkbox"
                        :checked="isMenuSelected(menu.key)"
                        class="size-4 shrink-0 rounded border-default text-primary"
                        @change="toggleMenuSelection(menu.key, $event.target.checked)"
                      />
                      <span class="min-w-0 flex-1 truncate font-medium">{{ menu.label }}</span>
                      <UBadge
                        v-if="!menu.is_active"
                        size="xs"
                        color="warning"
                        variant="subtle"
                        label="Off"
                      />
                    </label>
                  </div>
                </div>
              </div>
            </div>

            <!-- Sticky Action Footer -->
            <div class="flex flex-wrap items-center justify-end gap-2 border-t border-default pt-4">
              <UButton
                v-if="isCreatingNew"
                type="button"
                color="neutral"
                variant="outline"
                label="Batal"
                :disabled="busy"
                @click="roles.length && selectRole(roles.find((r) => r.level !== 0) || roles[0])"
              />
              <UButton
                type="submit"
                color="primary"
                :loading="busy"
                :label="isCreatingNew ? 'Buat Role Baru' : 'Simpan Perubahan Role'"
              />
            </div>
          </form>
        </UCard>
      </div>
    </div>

    <!-- TAB 2: SYSTEM MENU SETTINGS (SINGLE CLEAN FILTERABLE TABLE) -->
    <UCard v-else-if="!loadError && activeSection === 'menus'">
      <template #header>
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 class="font-semibold text-highlighted">Pengaturan Menu Sistem</h2>
            <p class="text-xs text-muted">
              Menampilkan {{ filteredSystemMenus.length }} dari {{ menus.length }} menu terdaftar.
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <select
              v-model="menuGroupFilter"
              aria-label="Filter grup menu"
              class="rounded-lg border border-default bg-default px-3 py-2 text-sm text-highlighted focus:border-primary focus:outline-none"
            >
              <option value="all">Semua Grup</option>
              <option v-for="group in menuGroups" :key="group.id" :value="group.id">
                {{ group.label }}
              </option>
            </select>
            <input
              v-model="menuSearch"
              type="search"
              placeholder="Cari label, key, atau path..."
              class="w-full rounded-lg border border-default bg-default px-3 py-2 text-sm text-highlighted focus:border-primary focus:outline-none sm:w-60"
            />
          </div>
        </div>
      </template>

      <div v-if="!filteredSystemMenus.length" class="py-10 text-center text-sm text-muted">
        Tidak ada menu yang cocok dengan filter.
      </div>

      <div v-else class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="border-b border-default text-xs uppercase text-muted">
            <tr>
              <th class="py-3 pr-3">Menu &amp; Path</th>
              <th class="px-3 py-3">Grup</th>
              <th class="px-3 py-3">Label Tampilan</th>
              <th class="px-3 py-3 w-28">Urutan</th>
              <th class="px-3 py-3 text-center w-28">Status</th>
              <th class="py-3 pl-3 text-right w-24">Aksi</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="menu in filteredSystemMenus"
              :key="menu.id"
              :class="[
                'border-b border-default last:border-0',
                isMenuDirty(menu) && 'bg-primary/5',
              ]"
            >
              <td class="py-2.5 pr-3">
                <code class="text-xs font-medium text-highlighted">{{ menu.key }}</code>
                <p class="text-xs text-muted">{{ menu.path }}</p>
              </td>
              <td class="px-3 py-2.5 text-xs text-muted">
                {{ groupLabelMap.get(menu.group) || menu.group }}
              </td>
              <td class="px-3 py-2.5">
                <input
                  v-model="menu.label"
                  type="text"
                  class="w-full rounded-lg border border-default bg-default px-2.5 py-1.5 text-sm text-highlighted focus:border-primary focus:outline-none"
                />
              </td>
              <td class="px-3 py-2.5">
                <input
                  v-model.number="menu.sort_order"
                  type="number"
                  min="0"
                  max="9999"
                  class="w-24 rounded-lg border border-default bg-default px-2.5 py-1.5 text-sm text-highlighted focus:border-primary focus:outline-none"
                />
              </td>
              <td class="px-3 py-2.5 text-center">
                <label class="inline-flex cursor-pointer items-center gap-1.5 text-xs">
                  <input
                    v-model="menu.is_active"
                    type="checkbox"
                    :disabled="menu.is_locked"
                    class="size-4 rounded border-default text-primary disabled:opacity-50"
                  />
                  <span class="text-muted">{{ menu.is_active ? 'Aktif' : 'Nonaktif' }}</span>
                </label>
              </td>
              <td class="py-2.5 pl-3 text-right">
                <UButton
                  size="xs"
                  :color="isMenuDirty(menu) ? 'primary' : 'neutral'"
                  :variant="isMenuDirty(menu) ? 'solid' : 'outline'"
                  label="Simpan"
                  :loading="savingMenuId === menu.id"
                  :disabled="!isMenuDirty(menu)"
                  @click="saveSystemMenu(menu)"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </UCard>

    <!-- Delete Confirmation Dialog -->
    <div
      v-if="deleteDialog.open"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-role-title"
    >
      <UCard class="w-full max-w-md">
        <template #header>
          <h3 id="delete-role-title" class="font-semibold text-highlighted">Hapus Role Kustom</h3>
        </template>

        <p class="text-sm text-muted">
          Anda yakin ingin menghapus role
          <strong class="text-highlighted">{{ deleteDialog.role?.name }}</strong>
          (<code>{{ deleteDialog.role?.slug }}</code>)? Tindakan ini tidak dapat dibatalkan.
        </p>

        <template #footer>
          <div class="flex justify-end gap-2">
            <UButton color="neutral" variant="outline" label="Batal" @click="closeDeleteDialog" />
            <UButton color="error" label="Hapus Role" @click="confirmDeleteRole" />
          </div>
        </template>
      </UCard>
    </div>
  </section>
</template>
