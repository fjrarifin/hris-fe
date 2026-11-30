<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { hrisLogoUrl } from '../services/api'
import { useAuthStore } from '../stores/auth'
import SecureImage from './SecureImage.vue'

const props = defineProps({
  isOpen: Boolean,
})

const emit = defineEmits(['close-sidebar'])
const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const accountMenuOpen = ref(false)
const accountMenuRef = ref(null)
const accountPhotoFailed = ref(false)
const hasProfilePage = computed(() => auth.user?.level === 3)
const accountPhotoUrl = computed(() => (accountPhotoFailed.value ? null : auth.user?.photo_url))
const accountSubtitle = computed(() => auth.user?.position || auth.user?.level_label || 'Portal')
const isAndroidBrowser = computed(() => {
  if (typeof navigator === 'undefined') return false
  return /Android/i.test(navigator.userAgent)
})

function normalizeMenuKey(item) {
  return String(item?.key || item?.to || item?.label || '').toLowerCase()
}

function isMenuMatch(item, keys = [], paths = [], labels = []) {
  const key = String(item?.key || '').toLowerCase()
  const to = String(item?.to || '').toLowerCase()
  const label = String(item?.label || '').toLowerCase()

  return (
    keys.some((k) => key === k) ||
    paths.some((p) => to === p) ||
    labels.some((l) => label === l)
  )
}

const links = computed(() => {
  const rawMenus = Array.isArray(auth.menus) ? auth.menus : []
  const canWorkOrder = Boolean(auth.user?.allow_work_order || auth.user?.level === 0)
  const hasWorkOrderInMenus = rawMenus.some((m) =>
    isMenuMatch(m, ['ga-work-orders', 'work-orders'], ['/ga/work-orders'], ['work order']),
  )

  // Level 0 (IT): clean logical grouping matching Level 3
  if (auth.user?.level === 0) {
    const used = new Set()
    const take = (predicate) => {
      const found = []
      for (const item of rawMenus) {
        const id = normalizeMenuKey(item)
        if (!used.has(id) && predicate(item)) {
          used.add(id)
          found.push(item)
        }
      }
      return found
    }

    const primaryGroup = take((item) =>
      isMenuMatch(item, ['dashboard'], ['/it/dashboard'], ['dashboard', 'dashboard it']),
    )

    const accessGroup = take((item) =>
      isMenuMatch(
        item,
        ['user-management', 'it-active-sessions', 'role-master', 'menu-access'],
        ['/it/users', '/it/active-sessions', '/access/roles', '/access/menus'],
        ['kelola user', 'sesi login aktif', 'role master', 'role akses'],
      ),
    )

    const systemGroup = take((item) =>
      isMenuMatch(
        item,
        ['it-service-toggles', 'it-push-notifications', 'it-fingerspot', 'it-neo-knowledge'],
        ['/it/service-toggles', '/it/push-notifications', '/it/fingerspot', '/it/nova-knowledge'],
        ['layanan terjadwal', 'push notification', 'mesin fingerspot', 'nova knowledge hub'],
      ),
    )

    const opsGroup = [
      ...take((item) =>
        isMenuMatch(
          item,
          ['audit-logs', 'it-event-absen', 'it-visitors'],
          ['/it/audit-logs', '/it/event-absen', '/it/visitors'],
          ['log perubahan', 'absen event', 'buku tamu / visitor'],
        ),
      ),
      ...(canWorkOrder && !hasWorkOrderInMenus
        ? [
            {
              label: 'Work Order',
              icon: 'i-lucide-wrench',
              to: '/ga/work-orders',
            },
          ]
        : take((item) =>
            isMenuMatch(item, ['ga-work-orders', 'work-orders'], ['/ga/work-orders'], ['work order']),
          )),
    ]

    const remainingGroup = rawMenus.filter((item) => !used.has(normalizeMenuKey(item)))

    const groups = []
    if (primaryGroup.length) groups.push(primaryGroup)
    if (accessGroup.length) {
      groups.push([{ label: 'Pengguna & Akses', type: 'label' }, ...accessGroup])
    }
    if (systemGroup.length) {
      groups.push([{ label: 'Sistem & Layanan', type: 'label' }, ...systemGroup])
    }
    if (opsGroup.length) {
      groups.push([{ label: 'Monitoring & Operasional', type: 'label' }, ...opsGroup])
    }
    if (remainingGroup.length) {
      groups.push([{ label: 'Modul Lainnya', type: 'label' }, ...remainingGroup])
    }

    return groups
  }

  // Level 1 & 2 (Admin / HR): enhance Recruitment with Agenda Interview, group cleanly for Level 2 (HRD), & append Work Order uniformly
  if (auth.user?.level !== 3) {
    const enhancedMenus = rawMenus.map((item) => {
      const isRecruitmentGroup =
        String(item?.key || '').toLowerCase() === 'hr-recruitment' ||
        String(item?.label || '').toLowerCase() === 'recruitment'
      if (!isRecruitmentGroup || !Array.isArray(item.children)) return item

      const hasAgenda = item.children.some((child) =>
        isMenuMatch(
          child,
          ['hr-recruitment-interview-agenda'],
          ['/hr/recruitment/interview-agenda'],
          ['agenda interview'],
        ),
      )
      if (hasAgenda) return item

      const agendaItem = {
        key: 'hr-recruitment-interview-agenda',
        label: 'Agenda Interview',
        icon: 'i-lucide-calendar-range',
        to: '/hr/recruitment/interview-agenda',
      }
      const nextChildren = [...item.children]
      const dashboardIdx = nextChildren.findIndex((child) =>
        isMenuMatch(
          child,
          ['hr-recruitment-dashboard'],
          ['/hr/recruitment/dashboard'],
          ['dashboard recruitment'],
        ),
      )
      if (dashboardIdx >= 0) {
        nextChildren.splice(dashboardIdx + 1, 0, agendaItem)
      } else {
        nextChildren.push(agendaItem)
      }
      return { ...item, children: nextChildren }
    })

    // Level 2 (HRD): clean logical grouping with divider labels matching Level 0 & Level 3
    if (auth.user?.level === 2) {
      const used = new Set()
      const take = (predicate) => {
        const found = []
        for (const item of enhancedMenus) {
          const id = normalizeMenuKey(item)
          if (!used.has(id) && predicate(item)) {
            used.add(id)
            found.push(item)
          }
        }
        return found
      }

      const primaryGroup = [
        ...take((item) =>
          isMenuMatch(item, ['dashboard'], ['/hr/dashboard'], ['dashboard', 'dashboard hr']),
        ),
        ...take((item) =>
          isMenuMatch(
            item,
            ['hr-internal-dashboard', 'internal-dashboard'],
            ['/hr/internal-dashboard'],
            ['dashboard internal'],
          ),
        ),
      ]

      const coreHrGroup = [
        ...take((item) =>
          isMenuMatch(item, ['hr-employees', 'employees'], ['/employees'], ['karyawan']),
        ),
        ...take((item) =>
          isMenuMatch(item, ['hr-attendance', 'attendance'], ['/attendance'], ['absensi']),
        ),
        ...take((item) =>
          isMenuMatch(item, ['hr-approvals', 'approvals'], [], ['pengajuan', 'persetujuan']),
        ),
        ...take((item) =>
          isMenuMatch(item, ['hr-payroll', 'payroll'], ['/payroll'], ['payroll']),
        ),
      ]

      const talentRecruitmentGroup = [
        ...take((item) =>
          isMenuMatch(item, ['hr-recruitment'], [], ['recruitment', 'rekrutmen']),
        ),
        ...take((item) =>
          isMenuMatch(item, ['hr-talent'], [], ['talent']),
        ),
      ]

      const servicesGroup = [
        ...take((item) =>
          isMenuMatch(
            item,
            ['it-visitors', 'hr-visitors', 'visitors'],
            ['/it/visitors', '/hr/visitors'],
            ['buku tamu / visitor', 'buku tamu'],
          ),
        ),
        ...(canWorkOrder && !hasWorkOrderInMenus
          ? [
              {
                label: 'Work Order',
                icon: 'i-lucide-wrench',
                to: '/ga/work-orders',
              },
            ]
          : take((item) =>
              isMenuMatch(item, ['ga-work-orders', 'work-orders'], ['/ga/work-orders'], ['work order']),
            )),
        ...take((item) =>
          isMenuMatch(
            item,
            ['it-neo-knowledge', 'hr-neo-knowledge', 'neo-knowledge'],
            ['/it/nova-knowledge', '/hr/nova-knowledge'],
            ['nova knowledge', 'nova knowledge hub'],
          ),
        ),
      ]

      const helpGroup = take((item) =>
        isMenuMatch(
          item,
          ['hr-guide', 'staff-guide', 'guide'],
          ['/hr/guide', '/staff/guide', '/guide'],
          ['panduan aplikasi', 'pusat bantuan'],
        ),
      )

      const remainingGroup = enhancedMenus.filter((item) => !used.has(normalizeMenuKey(item)))

      const groups = []
      if (primaryGroup.length) groups.push(primaryGroup)
      if (coreHrGroup.length) {
        groups.push([{ label: 'Operasional HR', type: 'label' }, ...coreHrGroup])
      }
      if (talentRecruitmentGroup.length) {
        groups.push([{ label: 'Rekrutmen & Talent', type: 'label' }, ...talentRecruitmentGroup])
      }
      if (servicesGroup.length) {
        groups.push([{ label: 'Layanan & Pengetahuan', type: 'label' }, ...servicesGroup])
      }
      if (remainingGroup.length) {
        groups.push([{ label: 'Modul Lainnya', type: 'label' }, ...remainingGroup])
      }
      if (helpGroup.length) {
        groups.push([{ label: 'Bantuan & Lainnya', type: 'label' }, ...helpGroup])
      }

      return groups
    }

    if (canWorkOrder && !hasWorkOrderInMenus) {
      return [
        ...enhancedMenus,
        {
          label: 'Work Order',
          icon: 'i-lucide-wrench',
          to: '/ga/work-orders',
        },
      ]
    }
    return enhancedMenus
  }

  // Level 3 (Karyawan): clean logical grouping with uniform menu items
  const used = new Set()
  const take = (predicate) => {
    const found = []
    for (const item of rawMenus) {
      const id = normalizeMenuKey(item)
      if (!used.has(id) && predicate(item)) {
        used.add(id)
        found.push(item)
      }
    }
    return found
  }

  const primaryGroup = take((item) =>
    isMenuMatch(item, ['dashboard'], ['/staff/dashboard'], ['dashboard']),
  )

  const attendanceGroup = [
    ...take((item) =>
      isMenuMatch(item, ['staff-attendance'], ['/staff/attendance'], ['absensi saya']),
    ),
    ...(auth.user?.allow_mobile_attendance
      ? [
          {
            label: 'Absensi Mandiri',
            icon: 'i-lucide-camera',
            to: '/staff/self-attendance',
          },
        ]
      : []),
    {
      label: 'Akses QR Gate',
      icon: 'i-lucide-qr-code',
      to: '/staff/gate-qr',
    },
    ...take((item) =>
      isMenuMatch(
        item,
        ['staff-overtime-history'],
        ['/staff/overtime-history'],
        ['rekap lembur saya'],
      ),
    ),
  ]

  const requestsGroup = [
    ...take((item) =>
      isMenuMatch(
        item,
        ['staff-requests', 'pengajuan'],
        [],
        ['pengajuan'],
      ),
    ),
    ...(canWorkOrder && !hasWorkOrderInMenus
      ? [
          {
            label: 'Work Order',
            icon: 'i-lucide-wrench',
            to: '/ga/work-orders',
          },
        ]
      : take((item) =>
          isMenuMatch(item, ['ga-work-orders', 'work-orders'], ['/ga/work-orders'], ['work order']),
        )),
  ]

  const personalDocsGroup = take((item) =>
    isMenuMatch(
      item,
      ['staff-payslips', 'staff-contracts', 'staff-career', 'staff-letters', 'staff-talent', 'staff-performance-reviews'],
      ['/staff/payslips', '/staff/contracts', '/staff/career', '/staff/letters', '/staff/talent', '/staff/performance-reviews'],
      ['slip gaji', 'kontrak kerja', 'riwayat karir', 'surat keterangan', 'jobdesk & kpi', 'penilaian kinerja'],
    ),
  )

  const teamGroup = take((item) =>
    isMenuMatch(
      item,
      ['staff-manager', 'menu-atasan', 'staff-approvals', 'staff-team-schedules', 'staff-team-attendances', 'staff-overtime'],
      [],
      ['menu atasan'],
    ),
  )

  const helpGroup = take((item) =>
    isMenuMatch(item, ['staff-guide'], ['/staff/guide'], ['panduan aplikasi', 'pusat bantuan']),
  )

  // Preserve any other dynamic menus so nothing is ever hidden
  const remainingGroup = rawMenus.filter((item) => !used.has(normalizeMenuKey(item)))

  const groups = []
  if (primaryGroup.length) groups.push(primaryGroup)
  if (attendanceGroup.length) {
    groups.push([{ label: 'Kehadiran & Akses', type: 'label' }, ...attendanceGroup])
  }
  if (requestsGroup.length) {
    groups.push([{ label: 'Pengajuan & Operasional', type: 'label' }, ...requestsGroup])
  }
  if (personalDocsGroup.length) {
    groups.push([{ label: 'Data & Dokumen', type: 'label' }, ...personalDocsGroup])
  }
  if (teamGroup.length) {
    groups.push([{ label: 'Manajemen Tim', type: 'label' }, ...teamGroup])
  }
  const bottomItems = [...remainingGroup, ...helpGroup]
  if (bottomItems.length) {
    groups.push([{ label: 'Bantuan & Lainnya', type: 'label' }, ...bottomItems])
  }

  return groups
})

watch(
  () => auth.user?.photo_url,
  () => {
    accountPhotoFailed.value = false
  },
)

watch(
  () => route.fullPath,
  () => {
    if (props.isOpen) {
      closeSidebar()
    }
  },
)

function closeSidebar() {
  emit('close-sidebar')
}

function toggleAccountMenu() {
  accountMenuOpen.value = !accountMenuOpen.value
}

function closeAccountMenu() {
  accountMenuOpen.value = false
}

function selectAccountLink() {
  closeAccountMenu()
  closeSidebar()
}

function handleOutsideClick(event) {
  if (accountMenuRef.value && !accountMenuRef.value.contains(event.target)) {
    closeAccountMenu()
  }
}

async function logout() {
  closeAccountMenu()
  await auth.logout()
  closeSidebar()
  await router.push('/login')
}

onMounted(() => document.addEventListener('click', handleOutsideClick))
onBeforeUnmount(() => document.removeEventListener('click', handleOutsideClick))
</script>

<template>
  <aside
    :class="[
      'hris-sidebar fixed inset-y-0 left-0 z-50 flex w-72 -translate-x-full flex-col p-4 transition-transform lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:translate-x-0',
      props.isOpen && 'translate-x-0',
    ]"
  >
    <div class="flex items-center justify-between border-b border-default pb-4">
      <div class="flex items-center gap-3">
        <div
          class="flex size-10 shrink-0 items-center justify-center rounded-xl border border-default bg-default p-1 shadow-xs"
        >
          <img :src="hrisLogoUrl" alt="HRIS Logo" class="size-full rounded-lg object-contain" />
        </div>
        <div class="min-w-0">
          <p class="truncate text-sm font-bold tracking-tight text-highlighted">HomPim Play</p>
          <p class="truncate text-xs text-muted">{{ auth.user?.level_label || 'HRIS Portal' }}</p>
        </div>
      </div>

      <UButton
        class="lg:hidden"
        color="neutral"
        variant="ghost"
        icon="i-lucide-x"
        aria-label="Tutup navigasi"
        size="sm"
        @click="closeSidebar"
      />
    </div>

    <div class="my-3 min-h-0 flex-1 overflow-y-auto pr-1">
      <UNavigationMenu
        class="w-full"
        :items="links"
        orientation="vertical"
        color="primary"
        variant="pill"
        highlight
        :ui="{
          label: 'px-2.5 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400',
          link: 'rounded-xl px-2.5 py-2 text-[13.5px] font-medium text-slate-800 hover:bg-slate-100 hover:text-slate-950 data-[active]:bg-blue-50 data-[active]:font-semibold data-[active]:text-blue-700 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white dark:data-[active]:bg-blue-500/15 dark:data-[active]:text-blue-300',
          linkLeadingIcon: 'size-4.5 text-slate-500 group-hover:text-slate-800 group-data-[active]:text-blue-700 dark:text-slate-400 dark:group-hover:text-slate-100 dark:group-data-[active]:text-blue-300',
        }"
      />
    </div>

    <div ref="accountMenuRef" class="relative mt-auto border-t border-default pt-2">
      <div
        v-if="accountMenuOpen"
        class="absolute inset-x-0 bottom-full mb-2 overflow-hidden rounded-xl border border-default bg-default p-1 shadow-xl"
      >
        <a
          v-if="isAndroidBrowser"
          href="/download/ess-hompimplay-latest.apk"
          download="ess-hompimplay-latest.apk"
          class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-highlighted transition hover:bg-elevated"
          @click="selectAccountLink"
        >
          <UIcon name="i-lucide-smartphone" class="size-4 text-emerald-600" />
          Download APK Mobile
        </a>
        <RouterLink
          v-if="hasProfilePage"
          to="/staff/profile"
          class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-highlighted transition hover:bg-elevated"
          @click="selectAccountLink"
        >
          <UIcon name="i-lucide-user-round" class="size-4 text-muted" />
          Profil Saya
        </RouterLink>
        <RouterLink
          to="/account/change-password"
          class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-highlighted transition hover:bg-elevated"
          @click="selectAccountLink"
        >
          <UIcon name="i-lucide-key-round" class="size-4 text-muted" />
          Ubah Password
        </RouterLink>
        <button
          type="button"
          class="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
          @click="logout"
        >
          <UIcon name="i-lucide-log-out" class="size-4" />
          Logout
        </button>
      </div>

      <button
        type="button"
        class="flex w-full items-center gap-3 rounded-xl border border-default bg-elevated p-2.5 text-left transition hover:border-primary/40 hover:bg-accented"
        :aria-expanded="accountMenuOpen"
        aria-label="Buka menu akun"
        @click="toggleAccountMenu"
      >
        <SecureImage
          v-if="accountPhotoUrl"
          :src="accountPhotoUrl"
          :alt="auth.user?.name || 'Foto profil'"
          class="size-10 shrink-0 rounded-full object-cover ring-1 ring-default"
        />
        <UAvatar v-else :text="auth.initials" color="primary" size="md" class="size-10 shrink-0" />
        <div class="min-w-0 flex-1">
          <p class="truncate text-sm font-semibold text-highlighted">{{ auth.user?.name }}</p>
          <p class="truncate text-xs text-muted">{{ accountSubtitle }}</p>
        </div>
        <UIcon
          name="i-lucide-chevron-up"
          :class="['size-4 text-muted transition-transform', accountMenuOpen && 'rotate-180']"
        />
      </button>
    </div>
  </aside>
</template>
