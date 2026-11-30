<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink, RouterView, useRoute } from 'vue-router'
import Sidebar from '../components/Sidebar.vue'
import Navbar from '../components/Navbar.vue'
import NovaChatFloating from '../components/NovaChatFloating.vue'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()
const route = useRoute()
const isSidebarOpen = ref(false)
const isDarkMode = ref(localStorage.getItem('hris_theme') === 'dark')

function syncThemeClass(dark) {
  if (typeof document === 'undefined') return
  document.documentElement.classList.toggle('dark', dark)
  document.documentElement.classList.toggle('portal-dark', dark)
  document.documentElement.classList.toggle('portal-light', !dark)
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
}

onMounted(() => syncThemeClass(isDarkMode.value))
watch(isDarkMode, (dark) => syncThemeClass(dark))

const isStaff = computed(() => auth.user?.level === 3)

const fullWidthRoutes = new Set([
  'employees',
  'employee-detail',
  'hr-dashboard',
  'hr-internal-dashboard',
  'hr-contracts',
  'hr-recruitment-candidates',
  'hr-recruitment-vacancies',
  'hr-recruitment-dashboard',
  'hr-recruitment-requests',
  'hr-recruitment-follow-ups',
  'hr-recruitment-interview-agenda',
  'attendance',
  'hr-overtime-recap',
  'hr-permission-recap',
  'hr-leave-balances',
  'hr-leave-adjustments',
  'hr-ph-adjustments',
  'hr-extra-off-adjustments',
  'hr-attendance-minimum',
  'hr-attendance-corrections',
  'payroll',
  'hr-payroll-master',
  'hr-payroll-process',
  'staff-dashboard',
  'staff-leave',
  'staff-public-holiday',
  'staff-extra-off',
  'staff-permission',
  'staff-attendance',
  'staff-contracts',
  'staff-payslips',
  'staff-career',
  'staff-letters',
  'staff-overtime-history',
  'staff-approvals',
  'staff-kpi-templates',
  'staff-overtime',
  'staff-recruitment-requests',
  'staff-team-schedules',
  'staff-team-attendances',
  'staff-subordinate-candidates',
  'staff-gate-qr',
  'staff-profile',
  'staff-guide',
  'it-dashboard',
  'it-users',
  'it-active-sessions',
  'role-master',
  'menu-access',
  'audit-logs',
  'it-fingerspot',
  'it-push-notifications',
  'it-service-toggles',
  'it-event-absen',
  'it-visitors',
  'it-neo-knowledge',
  'ga-work-orders',
  'staff-work-order-approvals',
])

const staffMobileTabs = [
  { label: 'Beranda', icon: 'i-lucide-home', to: '/staff/dashboard' },
  { label: 'Absensi', icon: 'i-lucide-fingerprint', to: '/staff/attendance' },
  { label: 'Cuti', icon: 'i-lucide-calendar-days', to: '/staff/leave' },
  { label: 'Profil', icon: 'i-lucide-user-round', to: '/staff/profile' },
]

function toggleSidebar() {
  isSidebarOpen.value = !isSidebarOpen.value
}

function closeSidebar() {
  isSidebarOpen.value = false
}

function toggleTheme() {
  isDarkMode.value = !isDarkMode.value
  localStorage.setItem('hris_theme', isDarkMode.value ? 'dark' : 'light')
}
</script>

<template>
  <div :class="['hris-shell min-h-screen lg:flex', isDarkMode ? 'portal-dark' : 'portal-light']">
    <button
      v-if="isSidebarOpen"
      type="button"
      aria-label="Tutup navigasi"
      class="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
      @click="closeSidebar"
    ></button>

    <Sidebar :is-open="isSidebarOpen" @close-sidebar="closeSidebar" />

    <main :class="['hris-content min-w-0 flex-1', isStaff && 'pb-16 lg:pb-0']">
      <Navbar
        :is-dark-mode="isDarkMode"
        @toggle-sidebar="toggleSidebar"
        @toggle-theme="toggleTheme"
      />

      <div
        :class="[
          'min-h-[calc(100vh-8rem)]',
          fullWidthRoutes.has(route.name) ? 'w-full' : 'w-full p-4 sm:p-6 lg:p-8',
        ]"
      >
        <RouterView />
      </div>

      <footer class="border-t border-default px-4 py-4 text-center text-xs text-muted sm:px-6">
        © {{ new Date().getFullYear() }} · HomPim Play · HRIS
      </footer>

      <NovaChatFloating />
    </main>

    <!-- Mobile Bottom Navigation for Level 3 Employees (mirrors hris-mobile) -->
    <nav
      v-if="isStaff"
      aria-label="Navigasi cepat karyawan"
      class="fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t border-default bg-default px-2 lg:hidden"
    >
      <RouterLink
        v-for="tab in staffMobileTabs"
        :key="tab.to"
        :to="tab.to"
        class="flex min-w-14 flex-col items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium text-muted transition"
        active-class="!text-blue-700 dark:!text-blue-400 !font-semibold"
      >
        <UIcon :name="tab.icon" class="size-5" />
        <span>{{ tab.label }}</span>
      </RouterLink>
    </nav>
  </div>
</template>
