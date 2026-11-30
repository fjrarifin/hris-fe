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
const links = computed(() => auth.menus)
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
      'hris-sidebar fixed inset-y-0 left-0 z-50 flex w-72 -translate-x-full flex-col border-r border-slate-700/80 bg-slate-900 p-4 text-white transition-transform lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:translate-x-0',
      props.isOpen && 'translate-x-0',
    ]"
  >
    <div class="flex items-center justify-between border-b border-slate-700/80 pb-4">
      <div class="flex items-center gap-3">
        <img :src="hrisLogoUrl" alt="HRIS Logo" class="size-10 rounded-xl object-contain ring-1 ring-white/15" />
        <div>
          <p class="font-semibold text-white">HRIS</p>
          <p class="text-xs text-slate-300">{{ auth.user?.level_label || 'Portal' }}</p>
        </div>
      </div>

      <UButton
        class="lg:hidden"
        color="neutral"
        variant="ghost"
        label="Tutup"
        size="sm"
        @click="closeSidebar"
      />
    </div>

    <div class="flex-1 overflow-y-auto min-h-0 my-4 pr-1">
      <UNavigationMenu
        class="w-full"
        :items="links"
        orientation="vertical"
        color="primary"
        variant="pill"
        highlight
      />

      <div v-if="auth.user?.allow_work_order || auth.user?.level === 0" class="mt-3">
        <RouterLink
          to="/ga/work-orders"
          class="flex items-center gap-3 rounded-xl border border-slate-700/80 bg-slate-800/70 px-4 py-2.5 text-sm font-semibold text-slate-100 transition hover:border-blue-500/60 hover:bg-slate-800"
          active-class="!border-blue-500 !bg-blue-700 !text-white"
        >
          <UIcon name="i-lucide-wrench" class="size-4" />
          Work Order
        </RouterLink>
      </div>

      <div v-if="auth.user?.level === 3" class="mt-4 space-y-2">
        <RouterLink
          v-if="auth.user?.allow_mobile_attendance"
          to="/staff/self-attendance"
          class="flex items-center gap-3 rounded-xl border border-primary/40 bg-primary/20 px-4 py-3 text-sm font-semibold text-white transition hover:border-primary hover:bg-primary/30"
        >
          <UIcon name="i-lucide-camera" class="size-4 text-primary" />
          Absensi Mandiri (Web App)
        </RouterLink>
        <RouterLink
          to="/staff/gate-qr"
          class="flex items-center gap-3 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm text-slate-100 transition hover:border-slate-600 hover:bg-slate-700"
        >
          <UIcon name="i-lucide-qrcode" class="size-4 text-slate-100" />
          Akses QR Gate
        </RouterLink>
      </div>
    </div>

    <div ref="accountMenuRef" class="relative mt-auto">
      <div
        v-if="accountMenuOpen"
        class="absolute inset-x-0 bottom-full mb-2 overflow-hidden rounded-xl border border-slate-600 bg-slate-800 p-1 shadow-2xl"
      >
        <a
          v-if="isAndroidBrowser"
          href="/download/ess-hompimplay-latest.apk"
          download="ess-hompimplay-latest.apk"
          class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-slate-100 transition hover:bg-slate-700 hover:text-white"
          @click="selectAccountLink"
        >
          <UIcon name="i-lucide-smartphone" class="size-4 text-emerald-400" />
          Download APK Mobile
        </a>
        <RouterLink
          v-if="hasProfilePage"
          to="/staff/profile"
          class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-slate-100 transition hover:bg-slate-700 hover:text-white"
          @click="selectAccountLink"
        >
          <UIcon name="i-lucide-user-round" class="size-4" />
          Profil Saya
        </RouterLink>
        <RouterLink
          to="/account/change-password"
          class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-slate-100 transition hover:bg-slate-700 hover:text-white"
          @click="selectAccountLink"
        >
          <UIcon name="i-lucide-key-round" class="size-4" />
          Ubah Password
        </RouterLink>
        <button
          type="button"
          class="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-red-300 transition hover:bg-red-950/50 hover:text-red-200"
          @click="logout"
        >
          <UIcon name="i-lucide-log-out" class="size-4" />
          Logout
        </button>
      </div>

      <button
        type="button"
        class="flex w-full items-center gap-3 rounded-xl border border-slate-700 bg-slate-800 p-3 text-left transition hover:border-slate-600 hover:bg-slate-700"
        :aria-expanded="accountMenuOpen"
        aria-label="Buka menu akun"
        @click="toggleAccountMenu"
      >
        <SecureImage
          v-if="accountPhotoUrl"
          :src="accountPhotoUrl"
          :alt="auth.user?.name || 'Foto profil'"
          class="size-10 shrink-0 rounded-full object-cover ring-1 ring-slate-600"
        />
        <UAvatar v-else :text="auth.initials" color="primary" size="md" class="size-10 shrink-0" />
        <div class="min-w-0 flex-1">
          <p class="truncate text-sm font-medium text-white">{{ auth.user?.name }}</p>
          <p class="truncate text-xs text-slate-300">{{ accountSubtitle }}</p>
        </div>
        <UIcon
          name="i-lucide-chevron-up"
          :class="['size-4 text-slate-300 transition-transform', accountMenuOpen && 'rotate-180']"
        />
      </button>
    </div>
  </aside>
</template>
