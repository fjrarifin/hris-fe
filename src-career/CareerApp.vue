<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { companyName } from './utils/seo'

const THEME_KEY = 'hp_career_theme'
const route = useRoute()
const router = useRouter()

const theme = ref('light')
const mobileMenuOpen = ref(false)

function applyTheme(nextTheme) {
  theme.value = nextTheme
  document.documentElement.setAttribute('data-theme', nextTheme)
  try {
    localStorage.setItem(THEME_KEY, nextTheme)
  } catch {
    // Ignore storage unavailability
  }
}

function toggleTheme() {
  applyTheme(theme.value === 'light' ? 'dark' : 'light')
}

function toggleMobileMenu() {
  mobileMenuOpen.value = !mobileMenuOpen.value
}

function closeMobileMenu() {
  mobileMenuOpen.value = false
}

async function scrollToVacancies() {
  closeMobileMenu()
  if (route.path !== '/' && route.path !== '/jobs') {
    await router.push('/jobs')
  }
  setTimeout(() => {
    document.querySelector('#vacancies')?.scrollIntoView({ behavior: 'smooth' })
  }, 40)
}

function handleKeydown(event) {
  if (event.key === 'Escape' && mobileMenuOpen.value) {
    closeMobileMenu()
  }
}

onMounted(() => {
  let initial = 'light'
  try {
    const saved = localStorage.getItem(THEME_KEY)
    if (saved === 'dark' || saved === 'light') {
      initial = saved
    } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      initial = 'dark'
    }
  } catch {
    initial = 'light'
  }
  applyTheme(initial)
  window.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <div class="career-shell" :data-theme="theme">
    <header class="hp-header">
      <div class="hp-container hp-header-inner">
        <RouterLink to="/" class="hp-brand" aria-label="Halaman utama karir HomPim Play" @click="closeMobileMenu">
          <img src="/hompimplay_icon.png" alt="Logo HomPim Play" class="hp-brand-logo" />
          <span class="hp-brand-divider" aria-hidden="true"></span>
          <span class="hp-brand-label">Karir</span>
        </RouterLink>

        <nav class="hp-nav-desktop" aria-label="Navigasi utama">
          <a href="#vacancies" class="hp-nav-link" @click.prevent="scrollToVacancies">
            Daftar Lowongan
          </a>
          <a
            href="https://www.hompimplay.id/about-us"
            target="_blank"
            rel="noopener noreferrer"
            class="hp-nav-link"
          >
            Tentang HomPim Play
          </a>
        </nav>

        <div class="hp-header-actions">
          <button
            type="button"
            class="hp-btn-secondary hp-btn-sm"
            :aria-label="theme === 'light' ? 'Aktifkan mode gelap' : 'Aktifkan mode terang'"
            @click="toggleTheme"
          >
            {{ theme === 'light' ? 'Mode Gelap' : 'Mode Terang' }}
          </button>

          <button
            type="button"
            class="hp-btn-primary hp-btn-sm hp-header-cta"
            @click="scrollToVacancies"
          >
            Cari Posisi
          </button>

          <button
            type="button"
            class="hp-btn-secondary hp-btn-sm hp-mobile-menu-btn"
            :aria-expanded="String(mobileMenuOpen)"
            aria-controls="career-mobile-nav"
            aria-label="Buka menu navigasi"
            @click="toggleMobileMenu"
          >
            {{ mobileMenuOpen ? 'Tutup' : 'Menu' }}
          </button>
        </div>
      </div>

      <nav
        v-if="mobileMenuOpen"
        id="career-mobile-nav"
        class="hp-nav-mobile"
        aria-label="Navigasi seluler"
      >
        <div class="hp-container hp-nav-mobile-inner">
          <a href="#vacancies" class="hp-nav-mobile-link" @click.prevent="scrollToVacancies">
            Daftar Lowongan
          </a>
          <a
            href="https://www.hompimplay.id/about-us"
            target="_blank"
            rel="noopener noreferrer"
            class="hp-nav-mobile-link"
            @click="closeMobileMenu"
          >
            Tentang HomPim Play
          </a>
        </div>
      </nav>
    </header>

    <main>
      <RouterView />
    </main>

    <footer class="hp-footer">
      <div class="hp-container hp-footer-inner">
        <div class="hp-footer-brand">
          <strong>{{ companyName }} Karir</strong>
          <p>Portal rekrutmen resmi CV. 3 Detik (HomPim Play), Bandung. Terintegrasi dengan HRIS internal.</p>
        </div>
        <div class="hp-footer-meta">
          <a href="https://www.hompimplay.id/about-us" target="_blank" rel="noopener noreferrer">
            hompimplay.id
          </a>
          <span aria-hidden="true">|</span>
          <span>&copy; {{ new Date().getFullYear() }} {{ companyName }}. Build by IT Dept HomPim Play.</span>
        </div>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.hp-header {
  position: sticky;
  top: 0;
  z-index: 30;
  background-color: var(--hp-header-bg);
  border-bottom: 1px solid var(--hp-border);
}

.hp-header-inner {
  height: 64px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.hp-brand {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  padding-right: 6px;
}

.hp-brand-logo {
  display: block;
  height: 38px;
  width: auto;
  object-fit: contain;
  flex-shrink: 0;
}

.hp-brand-divider {
  width: 1px;
  height: 20px;
  background-color: var(--hp-border-strong);
}

.hp-brand-label {
  font-size: 14px;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: var(--hp-ink);
}

.hp-nav-desktop {
  display: none;
  align-items: center;
  gap: 24px;
}

.hp-nav-link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  font-size: 14px;
  font-weight: 500;
  color: var(--hp-ink-secondary);
  transition: color 0.15s ease;
}

.hp-nav-link:hover {
  color: var(--hp-brand-link);
}

.hp-header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.hp-header-cta {
  display: none;
}

.hp-mobile-menu-btn {
  display: inline-flex;
}

.hp-nav-mobile {
  border-top: 1px solid var(--hp-border);
  background-color: var(--hp-header-bg);
}

.hp-nav-mobile-inner {
  padding-block: 10px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.hp-nav-mobile-link {
  display: flex;
  align-items: center;
  min-height: 44px;
  padding-inline: 8px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--hp-ink);
}

.hp-nav-mobile-link:hover {
  background-color: var(--hp-surface-subtle);
}

.hp-footer {
  background-color: #0b162c;
  color: #cbd5e1;
  border-top: 1px solid #1e293b;
}

.hp-footer-inner {
  padding-block: 32px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.hp-footer-brand strong {
  display: block;
  font-size: 14px;
  font-weight: 700;
  color: #ffffff;
}

.hp-footer-brand p {
  margin: 4px 0 0;
  font-size: 12px;
  color: #94a3b8;
}

.hp-footer-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  font-size: 12px;
  color: #94a3b8;
}

.hp-footer-meta a:hover {
  color: #ffffff;
  text-decoration: underline;
}

@media (min-width: 640px) {
  .hp-header-cta {
    display: inline-flex;
  }
}

@media (min-width: 768px) {
  .hp-nav-desktop {
    display: flex;
  }
  .hp-mobile-menu-btn,
  .hp-nav-mobile {
    display: none;
  }
  .hp-footer-inner {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}
</style>
