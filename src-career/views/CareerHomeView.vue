<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import VacancyCard from '../components/VacancyCard.vue'
import { getVacancies } from '../services/careerApi'
import { companyName, setSeo } from '../utils/seo'

const route = useRoute()
const router = useRouter()

const vacancies = ref([])
const filterOptions = ref({ divisions: [], departments: [], units: [], positions: [] })
const meta = ref({ total: 0, current_page: 1, last_page: 1 })
const loading = ref(true)
const error = ref('')
const mobileFiltersOpen = ref(false)
const heroSearchText = ref(String(route.query.search || ''))

const filters = reactive({
  search: String(route.query.search || ''),
  department: String(route.query.department || ''),
  division: String(route.query.division || ''),
  employment_type: '',
  workplace_type: '',
  page: Number(route.query.page || 1),
})

let searchTimer

const isJobsPage = computed(() => route.path === '/jobs')

const totalPositions = computed(() => meta.value.total || vacancies.value.length || 0)
const totalDepartments = computed(() => filterOptions.value.departments?.length || 0)
const totalLocations = computed(() => {
  const locs = vacancies.value.map((v) => v.location).filter(Boolean)
  if (!locs.length) return vacancies.value.length ? 1 : 0
  return [...new Set(locs)].length
})

const displayedVacancies = computed(() => {
  return vacancies.value.filter((v) => {
    if (filters.employment_type && v.employment_type !== filters.employment_type) return false
    if (filters.workplace_type && v.workplace_type !== filters.workplace_type) return false
    return true
  })
})

const activeFilterCount = computed(() => {
  return [
    filters.search.trim(),
    filters.department,
    filters.division,
    filters.employment_type,
    filters.workplace_type,
  ].filter(Boolean).length
})

function buildQueryParams() {
  const params = {}
  if (filters.search.trim()) params.search = filters.search.trim()
  if (filters.department) params.department = filters.department
  if (filters.division) params.division = filters.division
  if (filters.page > 1) params.page = filters.page
  return params
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const { data } = await getVacancies(buildQueryParams())
    vacancies.value = data.data || []
    meta.value = data.meta || { total: 0, current_page: 1, last_page: 1 }
    filterOptions.value = data.filters || { divisions: [], departments: [], units: [], positions: [] }
  } catch {
    error.value = 'Daftar lowongan belum dapat dimuat. Silakan coba muat ulang beberapa saat lagi.'
  } finally {
    loading.value = false
  }
}

function updateServerFilters(immediate = false) {
  clearTimeout(searchTimer)
  filters.page = 1
  heroSearchText.value = filters.search
  const exec = () => {
    router.replace({ query: buildQueryParams() })
    load()
  }
  if (immediate) {
    exec()
  } else {
    searchTimer = setTimeout(exec, 320)
  }
}

function handleHeroSearch() {
  filters.search = heroSearchText.value.trim()
  updateServerFilters(true)
  document.querySelector('#vacancies')?.scrollIntoView({ behavior: 'smooth' })
}

function selectDepartment(dept, shouldScroll = false) {
  filters.department = filters.department === dept ? '' : dept
  updateServerFilters(true)
  if (shouldScroll) {
    document.querySelector('#vacancies')?.scrollIntoView({ behavior: 'smooth' })
  }
}

function resetFilters() {
  filters.search = ''
  filters.department = ''
  filters.division = ''
  filters.employment_type = ''
  filters.workplace_type = ''
  filters.page = 1
  heroSearchText.value = ''
  updateServerFilters(true)
}

function changePage(page) {
  filters.page = page
  router.replace({ query: buildQueryParams() })
  load()
  document.querySelector('#vacancies')?.scrollIntoView({ behavior: 'smooth' })
}

watch(
  () => route.path,
  () => {
    setSeo({
      title: isJobsPage.value ? 'Lowongan Kerja' : 'Bangun Karier Bersama Kami',
      description: `Temukan kesempatan kerja terbaru dan berkarya bersama ${companyName}.`,
      path: route.path,
    })
  },
)

onMounted(() => {
  setSeo({
    title: isJobsPage.value ? 'Lowongan Kerja' : 'Bangun Karier Bersama Kami',
    description: `Temukan kesempatan kerja terbaru dan berkarya bersama ${companyName}.`,
    path: route.path,
  })
  load()
})
</script>

<template>
  <div class="hp-home-page">
    <!-- ARCHITECTURAL NAVY HERO -->
    <section class="hp-navy-band">
      <div class="hp-container hp-hero-inner">
        <div class="hp-hero-grid">
          <!-- Left Focal Content -->
          <div class="hp-hero-copy">
            <p class="hp-hero-kicker">Portal Rekrutmen Resmi {{ companyName }} (CV. 3 Detik)</p>
            <h1 class="hp-hero-title">
              Berkarya di balik pengalaman bermain keluarga terbaik di Bandung.
            </h1>
            <p class="hp-hero-subtitle">
              Seluruh lowongan di halaman ini terhubung langsung dengan sistem HRIS internal
              {{ companyName }}. Pilih posisi sesuai keahlian Anda dan kirim lamaran tanpa
              perantara.
            </p>

            <form class="hp-hero-search" @submit.prevent="handleHeroSearch">
              <label for="hero-search-input" class="sr-only">Cari posisi atau departemen</label>
              <input
                id="hero-search-input"
                v-model="heroSearchText"
                type="search"
                placeholder="Cari posisi, mis. IT Support, Sales, Gardener..."
                class="hp-hero-input"
              />
              <button type="submit" class="hp-hero-submit">Cari Lowongan</button>
            </form>
          </div>

          <!-- Right Dynamic Summary Panel -->
          <div class="hp-summary-panel">
            <div class="hp-summary-head">
              <div>
                <div class="hp-summary-title">Ringkasan Rekrutmen Aktif</div>
                <div class="hp-summary-sub">Data tersinkron langsung dengan HRIS</div>
              </div>
              <span class="hp-summary-loc">Bandung</span>
            </div>

            <dl class="hp-summary-metrics">
              <div class="hp-metric-box">
                <dt>Posisi</dt>
                <dd>{{ loading ? '...' : totalPositions }}</dd>
              </div>
              <div class="hp-metric-box">
                <dt>Departemen</dt>
                <dd>{{ loading ? '...' : totalDepartments }}</dd>
              </div>
              <div class="hp-metric-box">
                <dt>Penempatan</dt>
                <dd>{{ loading ? '...' : totalLocations }}</dd>
              </div>
            </dl>

            <div v-if="filterOptions.departments?.length" class="hp-quick-depts">
              <div class="hp-quick-label">Filter cepat per departemen:</div>
              <div class="hp-quick-list">
                <button
                  v-for="dept in filterOptions.departments.slice(0, 6)"
                  :key="dept"
                  type="button"
                  class="hp-quick-btn"
                  :class="{ 'is-active': filters.department === dept }"
                  @click="selectDepartment(dept, true)"
                >
                  {{ dept }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- MAIN WORKSPACE: FILTER RAIL + STRUCTURED DIRECTORY -->
    <section id="vacancies" class="hp-container hp-workspace">
      <div class="hp-workspace-head">
        <div>
          <h2 class="hp-section-title">Lowongan Terbuka</h2>
          <p class="hp-section-sub">
            <template v-if="loading">Memuat daftar lowongan aktif...</template>
            <template v-else-if="error">Gagal memuat daftar lowongan.</template>
            <template v-else>
              Menampilkan {{ displayedVacancies.length }} dari {{ totalPositions }} posisi aktif di
              {{ companyName }}.
            </template>
          </p>
        </div>

        <div class="hp-workspace-actions">
          <button
            type="button"
            class="hp-btn-secondary hp-btn-sm hp-mobile-filter-btn"
            :aria-expanded="String(mobileFiltersOpen)"
            aria-controls="career-filter-rail"
            @click="mobileFiltersOpen = !mobileFiltersOpen"
          >
            <span>Filter Lowongan</span>
            <span v-if="activeFilterCount > 0" class="hp-filter-count">{{ activeFilterCount }}</span>
          </button>

          <button
            v-if="activeFilterCount > 0"
            type="button"
            class="hp-btn-secondary hp-btn-sm"
            @click="resetFilters"
          >
            Reset Filter
          </button>
        </div>
      </div>

      <div class="hp-directory-layout">
        <!-- LEFT FILTER RAIL -->
        <aside
          id="career-filter-rail"
          class="hp-surface hp-filter-rail"
          :class="{ 'is-open': mobileFiltersOpen }"
          aria-label="Filter daftar lowongan"
        >
          <div class="hp-filter-head">
            <h3>Filter Posisi</h3>
            <button
              v-if="activeFilterCount > 0"
              type="button"
              class="hp-reset-link"
              @click="resetFilters"
            >
              Reset
            </button>
          </div>

          <div class="hp-filter-group">
            <label for="sidebar-search">Kata Kunci</label>
            <input
              id="sidebar-search"
              v-model="filters.search"
              type="search"
              placeholder="Nama posisi atau keahlian"
              class="hp-input"
              @input="updateServerFilters(false)"
            />
          </div>

          <fieldset v-if="filterOptions.departments?.length" class="hp-filter-group hp-fieldset">
            <legend>Departemen</legend>
            <div class="hp-dept-list">
              <button
                type="button"
                class="hp-dept-btn"
                :class="{ 'is-active': !filters.department }"
                @click="
                  filters.department = '';
                  updateServerFilters(true)
                "
              >
                <span>Semua Departemen</span>
              </button>
              <button
                v-for="dept in filterOptions.departments"
                :key="dept"
                type="button"
                class="hp-dept-btn"
                :class="{ 'is-active': filters.department === dept }"
                @click="selectDepartment(dept, false)"
              >
                <span>{{ dept }}</span>
              </button>
            </div>
          </fieldset>

          <div v-if="filterOptions.divisions?.length" class="hp-filter-group">
            <label for="filter-division">Divisi</label>
            <select
              id="filter-division"
              v-model="filters.division"
              class="hp-input"
              @change="updateServerFilters(true)"
            >
              <option value="">Semua Divisi</option>
              <option v-for="div in filterOptions.divisions" :key="div" :value="div">
                {{ div }}
              </option>
            </select>
          </div>

          <div class="hp-filter-group">
            <label for="filter-employment">Tipe Kerja</label>
            <select id="filter-employment" v-model="filters.employment_type" class="hp-input">
              <option value="">Semua Tipe Kerja</option>
              <option value="full_time">Penuh Waktu</option>
              <option value="contract">Kontrak</option>
              <option value="part_time">Paruh Waktu</option>
              <option value="internship">Magang</option>
            </select>
          </div>

          <div class="hp-filter-group">
            <label for="filter-workplace">Mode Kerja</label>
            <select id="filter-workplace" v-model="filters.workplace_type" class="hp-input">
              <option value="">Semua Mode Kerja</option>
              <option value="onsite">On-site</option>
              <option value="hybrid">Hybrid</option>
              <option value="remote">Remote</option>
            </select>
          </div>
        </aside>

        <!-- RIGHT STRUCTURED DIRECTORY -->
        <div class="hp-directory-main">
          <div class="hp-surface hp-directory-card">
            <!-- Loading State -->
            <template v-if="loading">
              <div v-for="n in 4" :key="n" class="hp-skeleton-row">
                <div class="hp-skeleton-top">
                  <div class="hp-skeleton-bar" style="height: 20px; width: 42%"></div>
                  <div class="hp-skeleton-bar" style="height: 16px; width: 20%"></div>
                </div>
                <div class="hp-skeleton-bar" style="height: 14px; width: 82%"></div>
                <div class="hp-skeleton-chips">
                  <div class="hp-skeleton-bar" style="height: 22px; width: 76px"></div>
                  <div class="hp-skeleton-bar" style="height: 22px; width: 76px"></div>
                  <div class="hp-skeleton-bar" style="height: 22px; width: 68px"></div>
                </div>
              </div>
            </template>

            <!-- Error State -->
            <div v-else-if="error" class="hp-state-box">
              <div class="hp-state-icon is-danger" aria-hidden="true">!</div>
              <h3>Daftar lowongan belum dapat dimuat</h3>
              <p>{{ error }}</p>
              <button type="button" class="hp-btn-primary hp-btn-sm" @click="load">
                Muat Ulang Lowongan
              </button>
            </div>

            <!-- Empty State -->
            <div v-else-if="!displayedVacancies.length" class="hp-state-box">
              <div class="hp-state-icon is-neutral" aria-hidden="true">0</div>
              <h3>Belum ada posisi yang sesuai</h3>
              <p>
                Coba ubah kata kunci pencarian atau pilih departemen lain untuk melihat lowongan
                yang sedang terbuka.
              </p>
              <button
                v-if="activeFilterCount > 0"
                type="button"
                class="hp-btn-secondary hp-btn-sm"
                @click="resetFilters"
              >
                Tampilkan Semua Lowongan
              </button>
            </div>

            <!-- Ready State -->
            <template v-else>
              <div class="hp-directory-colhead" aria-hidden="true">
                <div>Posisi dan Ringkasan</div>
                <div>Departemen &amp; Penempatan</div>
                <div class="is-right">Status &amp; Aksi</div>
              </div>
              <VacancyCard
                v-for="vacancy in displayedVacancies"
                :key="vacancy.slug"
                :vacancy="vacancy"
              />
            </template>
          </div>

          <!-- Pagination -->
          <nav
            v-if="!loading && !error && meta.last_page > 1"
            class="hp-pagination"
            aria-label="Navigasi halaman lowongan"
          >
            <button
              type="button"
              class="hp-btn-secondary hp-btn-sm"
              :disabled="meta.current_page <= 1"
              @click="changePage(meta.current_page - 1)"
            >
              Sebelumnya
            </button>
            <span class="hp-pagination-info">
              Halaman {{ meta.current_page }} dari {{ meta.last_page }}
            </span>
            <button
              type="button"
              class="hp-btn-secondary hp-btn-sm"
              :disabled="meta.current_page >= meta.last_page"
              @click="changePage(meta.current_page + 1)"
            >
              Berikutnya
            </button>
          </nav>

          <!-- Company Profile Strip (replaces dashed filler job card) -->
          <div class="hp-surface-subtle hp-info-strip">
            <div class="hp-info-strip-copy">
              <h3>Ingin mengenal {{ companyName }} lebih dekat sebelum melamar?</h3>
              <p>
                Lihat profil perusahaan, informasi lokasi di Bandung, dan kanal resmi melalui situs
                utama kami.
              </p>
            </div>
            <a
              href="https://www.hompimplay.id/about-us"
              target="_blank"
              rel="noopener noreferrer"
              class="hp-btn-secondary hp-btn-sm"
            >
              Kunjungi Profil Perusahaan
            </a>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.hp-hero-inner {
  padding-block: 44px 52px;
}

.hp-hero-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 32px;
  align-items: center;
}

.hp-hero-copy {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.hp-hero-kicker {
  margin: 0;
  font-size: 13.5px;
  font-weight: 600;
  color: #93c5fd;
}

.hp-hero-title {
  margin: 0;
  font-size: clamp(28px, 4.2vw, 42px);
  font-weight: 800;
  letter-spacing: -0.025em;
  line-height: 1.15;
  color: #ffffff;
}

.hp-hero-subtitle {
  margin: 0;
  max-width: 580px;
  font-size: 15px;
  line-height: 1.6;
  color: #dbeafe;
}

.hp-hero-search {
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-width: 600px;
  margin-top: 4px;
}

.hp-hero-input {
  flex: 1;
  min-height: 46px;
  padding: 0 14px;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  background-color: #ffffff;
  color: #0f172a;
  font-size: 14px;
}

.hp-hero-input::placeholder {
  color: #64748b;
}

.hp-hero-input:focus {
  outline: none;
  border-color: #60a5fa;
  box-shadow: 0 0 0 3px rgba(147, 197, 253, 0.35);
}

.hp-hero-submit {
  min-height: 46px;
  padding: 0 22px;
  border: 0;
  border-radius: 10px;
  background-color: #2563eb;
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.15s ease;
}

.hp-hero-submit:hover {
  background-color: #1d4ed8;
}

/* Right Summary Panel */
.hp-summary-panel {
  border-radius: 14px;
  background-color: rgba(11, 22, 44, 0.72);
  border: 1px solid rgba(147, 197, 253, 0.25);
  padding: 22px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.hp-summary-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 14px;
  border-bottom: 1px solid rgba(147, 197, 253, 0.2);
}

.hp-summary-title {
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #93c5fd;
}

.hp-summary-sub {
  margin-top: 2px;
  font-size: 13px;
  color: #dbeafe;
}

.hp-summary-loc {
  padding: 4px 10px;
  border-radius: 6px;
  background-color: rgba(29, 78, 216, 0.45);
  border: 1px solid rgba(96, 165, 250, 0.35);
  color: #dbeafe;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.hp-summary-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin: 0;
}

.hp-metric-box {
  border-radius: 10px;
  background-color: rgba(21, 41, 78, 0.78);
  border: 1px solid rgba(147, 197, 253, 0.2);
  padding: 12px;
}

.hp-metric-box dt {
  font-size: 12px;
  font-weight: 500;
  color: #bfdbfe;
}

.hp-metric-box dd {
  margin: 4px 0 0;
  font-size: 24px;
  font-weight: 800;
  color: #ffffff;
  font-variant-numeric: tabular-nums;
}

.hp-quick-depts {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.hp-quick-label {
  font-size: 12px;
  font-weight: 600;
  color: #bfdbfe;
}

.hp-quick-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.hp-quick-btn {
  min-height: 44px;
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid rgba(147, 197, 253, 0.28);
  background-color: rgba(21, 41, 78, 0.78);
  color: #e2e8f0;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.hp-quick-btn:hover {
  background-color: #1e3a8a;
}

.hp-quick-btn.is-active {
  background-color: #2563eb;
  border-color: #60a5fa;
  color: #ffffff;
}

/* Workspace */
.hp-workspace {
  padding-block: 36px 56px;
}

.hp-workspace-head {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-bottom: 22px;
}

.hp-section-title {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--hp-ink);
}

.hp-section-sub {
  margin: 4px 0 0;
  font-size: 14px;
  color: var(--hp-ink-muted);
}

.hp-workspace-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.hp-filter-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: 6px;
  background-color: var(--hp-brand);
  color: #ffffff;
  font-size: 11px;
  font-weight: 700;
}

.hp-directory-layout {
  display: grid;
  grid-template-columns: 1fr;
  gap: 24px;
  align-items: start;
}

/* Filter Rail */
.hp-filter-rail {
  display: none;
  padding: 20px;
  flex-direction: column;
  gap: 18px;
}

.hp-filter-rail.is-open {
  display: flex;
}

.hp-filter-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--hp-border);
}

.hp-filter-head h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  color: var(--hp-ink);
}

.hp-reset-link {
  border: 0;
  background: transparent;
  padding: 4px 0;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--hp-brand-link);
  cursor: pointer;
}

.hp-reset-link:hover {
  text-decoration: underline;
}

.hp-filter-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.hp-filter-group label,
.hp-fieldset legend {
  font-size: 12px;
  font-weight: 600;
  color: var(--hp-ink-secondary);
}

.hp-fieldset {
  border: 0;
  padding: 0;
  margin: 0;
}

.hp-fieldset legend {
  margin-bottom: 6px;
}

.hp-dept-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.hp-dept-btn {
  width: 100%;
  min-height: 44px;
  padding: 8px 10px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--hp-ink-secondary);
  font-size: 13px;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.14s ease, color 0.14s ease;
}

.hp-dept-btn:hover {
  background-color: var(--hp-surface-subtle);
  color: var(--hp-ink);
}

.hp-dept-btn.is-active {
  background-color: var(--hp-brand-soft);
  color: var(--hp-brand-link);
  font-weight: 600;
}

/* Directory Right Column */
.hp-directory-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.hp-directory-card {
  overflow: hidden;
}

.hp-directory-colhead {
  display: none;
  padding: 12px 20px;
  background-color: var(--hp-surface-subtle);
  border-bottom: 1px solid var(--hp-border);
  font-size: 11.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--hp-ink-muted);
}

.hp-directory-colhead .is-right {
  text-align: right;
}

.hp-skeleton-row {
  padding: 20px;
  border-bottom: 1px solid var(--hp-border);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.hp-skeleton-row:last-child {
  border-bottom: 0;
}

.hp-skeleton-top {
  display: flex;
  justify-content: space-between;
  gap: 16px;
}

.hp-skeleton-chips {
  display: flex;
  gap: 8px;
}

.hp-pagination {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
}

.hp-pagination-info {
  font-size: 13px;
  color: var(--hp-ink-muted);
}

.hp-info-strip {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.hp-info-strip-copy h3 {
  margin: 0;
  font-size: 14.5px;
  font-weight: 700;
  color: var(--hp-ink);
}

.hp-info-strip-copy p {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--hp-ink-muted);
}

@media (min-width: 640px) {
  .hp-hero-search {
    flex-direction: row;
  }
  .hp-workspace-head {
    flex-direction: row;
    align-items: flex-end;
    justify-content: space-between;
  }
  .hp-info-strip {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}

@media (min-width: 720px) {
  .hp-directory-colhead {
    display: grid;
    grid-template-columns: minmax(0, 6fr) minmax(0, 3.2fr) minmax(140px, 2.8fr);
    gap: 18px;
  }
}

@media (min-width: 1024px) {
  .hp-hero-inner {
    padding-block: 60px 68px;
  }
  .hp-hero-grid {
    grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
    gap: 40px;
  }
  .hp-mobile-filter-btn {
    display: none;
  }
  .hp-directory-layout {
    grid-template-columns: 268px minmax(0, 1fr);
    gap: 24px;
  }
  .hp-filter-rail {
    display: flex;
    position: sticky;
    top: 84px;
  }
}
</style>
