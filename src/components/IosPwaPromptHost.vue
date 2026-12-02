<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { notifier } from '../utils/notifications'

const route = useRoute()

const ESS_PWA_URL = import.meta.env.VITE_ESS_PWA_URL || 'https://ess.hompimplay.id'
const TUTORIAL_VIDEO_URL = '/tutorials/ios-pwa-install.mp4'
const DISMISS_KEY = 'hris_ios_pwa_tutorial_dismissed_at'
const DISMISS_HOURS = 24

const isOpen = ref(false)
const redirectCountdown = ref(0)
const copied = ref(false)
let redirectTimer = null

const isChromeIos = computed(() => {
  if (typeof navigator === 'undefined') return false
  return /CriOS/i.test(navigator.userAgent || '')
})

const browserLabel = computed(() => (isChromeIos.value ? 'Chrome iOS' : 'Safari iPhone'))

function isIosMobileBrowser() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  const isIos =
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  if (!isIos) return false

  // Must be Safari or Chrome on iOS
  const isSafariOrChrome = /Safari/i.test(ua) || /CriOS/i.test(ua)
  if (!isSafariOrChrome) return false

  // Skip if already running as installed standalone PWA
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  if (isStandalone) return false

  return true
}

function isPublicRoute(path) {
  const value = String(path || '')
  return (
    value.startsWith('/public') ||
    value.startsWith('/visitor') ||
    value.startsWith('/event-absen') ||
    value.startsWith('/qr/') ||
    value.startsWith('/s/') ||
    value.startsWith('/work-order-approval') ||
    value.startsWith('/reference') ||
    value.startsWith('/offering') ||
    value.startsWith('/case-study') ||
    value.startsWith('/onboarding') ||
    value.startsWith('/pkb') ||
    value.startsWith('/evaluation')
  )
}

function isDismissedRecently() {
  try {
    const raw = Number(localStorage.getItem(DISMISS_KEY) || 0)
    return raw > 0 && Date.now() - raw < DISMISS_HOURS * 3600 * 1000
  } catch {
    return false
  }
}

function checkEligibility() {
  if (!isIosMobileBrowser()) {
    isOpen.value = false
    return
  }
  if (isPublicRoute(route.path)) {
    isOpen.value = false
    return
  }
  if (isDismissedRecently()) {
    isOpen.value = false
    return
  }
  isOpen.value = true
}

function clearRedirectTimer() {
  if (redirectTimer) {
    window.clearInterval(redirectTimer)
    redirectTimer = null
  }
  redirectCountdown.value = 0
}

function goToEssPwa() {
  clearRedirectTimer()
  window.location.href = ESS_PWA_URL
}

function handleVideoEnded() {
  clearRedirectTimer()
  redirectCountdown.value = 3
  redirectTimer = window.setInterval(() => {
    redirectCountdown.value -= 1
    if (redirectCountdown.value <= 0) {
      goToEssPwa()
    }
  }, 1000)
}

async function copyEssLink() {
  try {
    await navigator.clipboard.writeText(ESS_PWA_URL)
    copied.value = true
    notifier.success('Tautan ess.hompimplay.id berhasil disalin. Buka di Safari untuk memasang.')
    setTimeout(() => {
      copied.value = false
    }, 2200)
  } catch {
    notifier.info(`Buka ${ESS_PWA_URL} di Safari iPhone Anda.`)
  }
}

function handleDismiss() {
  clearRedirectTimer()
  try {
    localStorage.setItem(DISMISS_KEY, String(Date.now()))
  } catch {
    // Ignore storage errors in private browsing.
  }
  isOpen.value = false
}

watch(() => route.path, () => checkEligibility())

onMounted(() => {
  checkEligibility()
})

onBeforeUnmount(() => {
  clearRedirectTimer()
})
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0"
      leave-active-class="transition duration-150 ease-in"
      leave-to-class="opacity-0"
    >
      <div
        v-if="isOpen"
        class="ess-modal-backdrop z-[125] p-3 sm:p-5"
        role="dialog"
        aria-modal="true"
        aria-label="Panduan Pasang Aplikasi ESS di iPhone"
      >
        <div class="ess-modal-panel w-full max-w-md overflow-hidden">
          <div class="ess-modal-header items-start">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <h3 class="text-base font-bold text-slate-900 dark:text-slate-100">
                  Pasang Aplikasi ESS di iPhone
                </h3>
                <span class="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                  {{ browserLabel }}
                </span>
              </div>
              <p class="mt-1 text-xs text-slate-600 dark:text-slate-300">
                Tonton panduan singkat 16 detik ini. Setelah selesai, Anda otomatis diarahkan ke
                <strong class="text-slate-900 dark:text-slate-100">ess.hompimplay.id</strong>.
              </p>
            </div>
            <button
              type="button"
              class="rounded-lg p-1 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
              aria-label="Tutup panduan"
              @click="handleDismiss"
            >
              <UIcon name="i-lucide-x" class="size-5" />
            </button>
          </div>

          <div class="ess-modal-body space-y-3.5">
            <!-- Chrome iOS Notice -->
            <div
              v-if="isChromeIos"
              class="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/60 dark:text-amber-100"
            >
              <UIcon name="i-lucide-info" class="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-300" />
              <div class="space-y-1.5">
                <p>
                  Anda terdeteksi menggunakan <strong>Chrome di iPhone</strong>. Untuk memasang
                  aplikasi ESS full-screen + Push Notification, silakan buka
                  <strong>ess.hompimplay.id</strong> melalui <strong>Safari</strong>.
                </p>
                <button
                  type="button"
                  class="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-xs font-semibold text-white"
                  @click="copyEssLink"
                >
                  <UIcon :name="copied ? 'i-lucide-check' : 'i-lucide-copy'" class="size-3.5" />
                  <span>{{ copied ? 'Link Disalin' : 'Salin Link ess.hompimplay.id' }}</span>
                </button>
              </div>
            </div>

            <!-- Tutorial Video Player -->
            <div class="overflow-hidden rounded-2xl border border-slate-200 bg-[#0B1A3D] dark:border-slate-700">
              <video
                :src="TUTORIAL_VIDEO_URL"
                class="mx-auto max-h-[52vh] w-full object-contain"
                autoplay
                muted
                playsinline
                controls
                @ended="handleVideoEnded"
              />
            </div>

            <!-- Auto-Redirect Countdown Banner -->
            <div
              v-if="redirectCountdown > 0"
              class="flex items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs font-semibold text-blue-800 dark:border-blue-500/40 dark:bg-blue-950/60 dark:text-blue-100"
            >
              <span>Mengalihkan ke ess.hompimplay.id dalam {{ redirectCountdown }} detik...</span>
              <button type="button" class="underline" @click="clearRedirectTimer">Batal</button>
            </div>

            <!-- Actions -->
            <div class="flex flex-col gap-2 pt-1">
              <button
                type="button"
                class="ess-primary-btn w-full justify-center py-2.5 text-sm"
                @click="goToEssPwa"
              >
                <UIcon name="i-lucide-external-link" class="size-4" />
                <span>Buka ess.hompimplay.id Sekarang</span>
              </button>
              <button
                type="button"
                class="ess-secondary-btn w-full justify-center py-2 text-xs"
                @click="handleDismiss"
              >
                Lanjutkan di Web Saja
              </button>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
