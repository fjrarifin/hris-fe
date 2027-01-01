<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { getVacancies, getVacancy, submitApplication } from '../services/careerApi'
import { companyName, setSeo, siteUrl } from '../utils/seo'

const route = useRoute()
const vacancy = ref(null)
const loading = ref(true)
const notFound = ref(false)
const loadError = ref('')
const submitting = ref(false)
const success = ref('')
const formError = ref('')
const errors = ref({})
const showModal = ref(false)
const step = ref(1)
const applicationCard = ref(null)
const showMobileCta = ref(true)
const confirmChecked = ref(false)
const relatedVacancies = ref([])
const activeTab = ref('description')

const parsedDesc = computed(() => {
  const raw = vacancy.value?.description || ''

  let highlightSentence = ''
  let techStack = []
  let valueAdded = []

  const linesArray = raw.split(/\r?\n/)
  const cleanLines = []

  for (const line of linesArray) {
    const trimLine = line.trim()
    const lower = trimLine.toLowerCase()
    if (
      lower.startsWith('tech stack:') ||
      lower.startsWith('teknologi:') ||
      lower.startsWith('stack:')
    ) {
      const content = trimLine.substring(trimLine.indexOf(':') + 1).trim()
      techStack = content
        .split(/,+/)
        .map((s) => s.trim())
        .filter(Boolean)
    } else if (lower.startsWith('nilai tambah:') || lower.startsWith('nice to have:')) {
      const content = trimLine.substring(trimLine.indexOf(':') + 1).trim()
      valueAdded = content
        .split(/,+/)
        .map((s) => s.trim())
        .filter(Boolean)
    } else if (
      lower.startsWith('cocok untuk:') ||
      lower.startsWith('cocok untuk kandidat yang tertarik:')
    ) {
      highlightSentence = trimLine.substring(trimLine.indexOf(':') + 1).trim()
    } else if (
      lower.startsWith('cocok untuk kandidat yang tertarik') ||
      lower.includes('cocok untuk kandidat')
    ) {
      highlightSentence = trimLine
    } else {
      cleanLines.push(line)
    }
  }

  if (techStack.length === 0) {
    const commonTech = [
      'Laravel',
      'PHP',
      'Javascript',
      'Vue',
      'React',
      'Node',
      'MySQL',
      'Python',
      'Java',
      'Go',
      'Kotlin',
      'Swift',
      'Flutter',
      'HTML',
      'CSS',
      'PostgreSQL',
      'MongoDB',
      'Postgres',
      'SQL',
      'Git',
    ]
    const commonValue = [
      'Docker',
      'Kubernetes',
      'CI/CD',
      'AWS',
      'GCP',
      'Scrum',
      'Agile',
      'Unit Testing',
      'Redis',
      'Elasticsearch',
    ]

    commonTech.forEach((tech) => {
      const regex = new RegExp(`\\b${tech}\\b`, 'i')
      if (regex.test(raw)) techStack.push(tech)
    })

    commonValue.forEach((val) => {
      const regex = new RegExp(`\\b${val}\\b`, 'i')
      if (regex.test(raw)) valueAdded.push(val)
    })
  }

  return {
    mainParagraph: cleanLines.join('\n').trim(),
    highlightSentence,
    techStack,
    valueAdded,
  }
})

const form = reactive({
  name: '',
  email: '',
  phone: '',
  marital_status: '',
  known_person: '',
  last_company: '',
  education_level: '',
  education_major: '',
  previous_salary: '',
  expected_salary: '',
  referred_from: '',
  years_of_experience: '< 1 Tahun',
  willing_to_work_in_bandung: 'Ya',
  custom_answers: {},
  resume: null,
  website: '',
})

const labels = {
  full_time: 'Penuh Waktu',
  part_time: 'Paruh Waktu',
  contract: 'Kontrak',
  internship: 'Magang',
  temporary: 'Sementara',
  onsite: 'On-site',
  hybrid: 'Hybrid',
  remote: 'Remote',
}

const lines = (value) =>
  String(value || '')
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-•]\s*/, '').trim())
    .filter(Boolean)

const formatSalary = (value) => {
  const digits = String(value || '').replace(/\D/g, '')
  return digits ? Number(digits).toLocaleString('id-ID') : ''
}

const updateSalary = (field, value) => {
  form[field] = String(value || '')
    .replace(/\D/g, '')
    .slice(0, 10)
}

const isNew = (value) => {
  if (!value) return false
  const diffDays = Math.floor(Math.max(0, Date.now() - new Date(value)) / (1000 * 60 * 60 * 24))
  return diffDays <= 3
}

const postedAgo = (value) => {
  if (!value) return 'Diposting baru-baru ini'
  const diffDays = Math.floor(Math.max(0, Date.now() - new Date(value)) / (1000 * 60 * 60 * 24))
  if (diffDays === 0) return 'Diposting hari ini'
  if (diffDays === 1) return 'Diposting kemarin'
  return `Diposting ${diffDays} hari lalu`
}

const formattedSalaryRange = computed(() => {
  const job = vacancy.value
  if (!job || job.hide_salary || (!job.salary_min && !job.salary_max)) return ''
  const min = job.salary_min ? `Rp ${Number(job.salary_min).toLocaleString('id-ID')}` : ''
  const max = job.salary_max ? `Rp ${Number(job.salary_max).toLocaleString('id-ID')}` : ''
  if (min && max && min !== max) return `${min} s.d. ${max}`
  return min || max
})

const onFile = (event) => {
  const file = event.target.files?.[0] || null
  form.resume = file
  if (errors.value.resume) {
    const next = { ...errors.value }
    delete next.resume
    errors.value = next
  }
}

function openApplication() {
  success.value = ''
  formError.value = ''
  errors.value = {}
  confirmChecked.value = false
  step.value = 1
  showModal.value = true
  document.body.style.overflow = 'hidden'
}

function closeApplication() {
  if (submitting.value) return
  showModal.value = false
  document.body.style.overflow = ''
}

function validateStep(activeStep) {
  const nextErrors = {}
  if (activeStep === 1) {
    if (form.name.trim().length < 2) nextErrors.name = ['Nama lengkap wajib diisi minimal 2 karakter.']
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      nextErrors.email = ['Alamat email tidak valid.']
    }
    if (!/^(?:0?8|628)[0-9]{8,12}$/.test(form.phone.replace(/\D/g, ''))) {
      nextErrors.phone = ['Nomor WhatsApp Indonesia tidak valid (mis. 0812...).']
    }
    if (!form.marital_status) nextErrors.marital_status = ['Status pernikahan wajib dipilih.']
  } else if (activeStep === 2) {
    if (!form.education_level) nextErrors.education_level = ['Pendidikan terakhir wajib dipilih.']
    if (!form.education_major.trim()) {
      nextErrors.education_major = ['Jurusan pendidikan wajib diisi.']
    }
    if (!form.previous_salary) nextErrors.previous_salary = ['Gaji saat ini wajib diisi (isi 0 jika belum bekerja).']
    if (!form.expected_salary) nextErrors.expected_salary = ['Gaji yang diharapkan wajib diisi.']
    if (!form.referred_from) nextErrors.referred_from = ['Sumber informasi wajib dipilih.']
    if (!form.resume) nextErrors.resume = ['Berkas CV wajib dipilih.']
    else if (
      form.resume.type !== 'application/pdf' &&
      !form.resume.name.toLowerCase().endsWith('.pdf')
    ) {
      nextErrors.resume = ['CV harus berupa file PDF.']
    } else if (form.resume.size > 5 * 1024 * 1024) {
      nextErrors.resume = ['Ukuran CV maksimal 5 MB.']
    }
  } else if (activeStep === 3) {
    if (!form.years_of_experience) {
      nextErrors.years_of_experience = ['Pengalaman di posisi ini wajib dipilih.']
    }
    if (!form.willing_to_work_in_bandung) {
      nextErrors.willing_to_work_in_bandung = ['Kesediaan bekerja di Bandung wajib dipilih.']
    }
    if (Array.isArray(vacancy.value?.custom_questions)) {
      vacancy.value.custom_questions.forEach((q) => {
        const qKey = q.id || q.question
        if (
          q.required &&
          (!form.custom_answers ||
            !form.custom_answers[qKey] ||
            !String(form.custom_answers[qKey]).trim())
        ) {
          nextErrors['custom_' + qKey] = [`Pertanyaan "${q.question}" wajib diisi.`]
        }
      })
    }
  }

  errors.value = nextErrors
  formError.value = Object.keys(nextErrors).length
    ? 'Mohon lengkapi bagian yang ditandai sebelum melanjutkan.'
    : ''
  return !Object.keys(nextErrors).length
}

function nextStep() {
  if (!validateStep(step.value)) return
  step.value = Math.min(4, step.value + 1)
  formError.value = ''
  document.querySelector('.hp-modal-body')?.scrollTo({ top: 0, behavior: 'smooth' })
}

function previousStep() {
  step.value = Math.max(1, step.value - 1)
  formError.value = ''
  errors.value = {}
}

function jumpToStep(target) {
  step.value = target
  formError.value = ''
  errors.value = {}
}

function updateMobileCta() {
  if (!applicationCard.value) return
  showMobileCta.value = applicationCard.value.getBoundingClientRect().top > window.innerHeight
}

function jobPosting(job) {
  const published = job.published_at ? new Date(job.published_at) : new Date()
  let validDeadline =
    job.valid_through ||
    (job.application_deadline ? `${job.application_deadline}T23:59:59+07:00` : null)
  if (!validDeadline) {
    const fallbackDate = new Date(published.getTime() + 90 * 24 * 60 * 60 * 1000)
    validDeadline = fallbackDate.toISOString()
  }

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: job.title,
    description:
      [job.description, job.responsibilities, job.requirements].filter(Boolean).join('\n\n') ||
      job.title,
    datePosted: job.published_at || published.toISOString(),
    validThrough: validDeadline,
    employmentType: job.employment_type?.toUpperCase() || 'FULL_TIME',
    hiringOrganization: {
      '@type': 'Organization',
      name: companyName,
      sameAs: siteUrl,
    },
    jobLocation: {
      '@type': 'Place',
      address: {
        '@type': 'PostalAddress',
        streetAddress:
          job.street_address || 'Jl. Soekarno Hatta (Area Outlet / Kantor Hompim Play)',
        addressLocality: job.location || 'Bandung',
        addressRegion: job.address_region || 'Jawa Barat',
        postalCode: job.postal_code || '40235',
        addressCountry: 'ID',
      },
    },
    jobLocationType: job.workplace_type === 'remote' ? 'TELECOMMUTE' : undefined,
  }

  if ((job.salary_min || job.salary_max) && !job.hide_salary) {
    schema.baseSalary = {
      '@type': 'MonetaryAmount',
      currency: 'IDR',
      value: {
        '@type': 'QuantitativeValue',
        minValue: Number(job.salary_min || job.salary_max),
        maxValue: Number(job.salary_max || job.salary_min),
        unitText: 'MONTH',
      },
    }
  }

  return schema
}

async function loadRelated() {
  try {
    const { data } = await getVacancies({ department: vacancy.value.department })
    let filtered = (data.data || []).filter((v) => v.slug !== vacancy.value.slug)
    if (!filtered.length) {
      const allRes = await getVacancies()
      filtered = (allRes.data.data || []).filter((v) => v.slug !== vacancy.value.slug)
    }
    relatedVacancies.value = filtered.slice(0, 2)
  } catch {
    relatedVacancies.value = []
  }
}

async function load() {
  loading.value = true
  notFound.value = false
  loadError.value = ''
  activeTab.value = 'description'
  try {
    const { data } = await getVacancy(route.params.slug)
    vacancy.value = data.data
    setSeo({
      title: data.data.title,
      description: `${data.data.title} di ${data.data.location || companyName}. Lihat tanggung jawab, kualifikasi, dan kirim lamaran.`,
      path: `/jobs/${data.data.slug}`,
      jsonLd: jobPosting(data.data),
    })
    await loadRelated()
  } catch (err) {
    vacancy.value = null
    if (err.response?.status === 404) {
      notFound.value = true
      setSeo({
        title: 'Lowongan Tidak Tersedia',
        description: 'Lowongan ini tidak tersedia.',
        path: route.path,
        robots: 'noindex,follow',
      })
    } else {
      loadError.value = 'Detail lowongan belum dapat dimuat. Silakan coba kembali.'
    }
  } finally {
    loading.value = false
    await nextTick()
    updateMobileCta()
  }
}

async function executeApply() {
  if (
    submitting.value ||
    !confirmChecked.value ||
    !validateStep(1) ||
    !validateStep(2) ||
    !validateStep(3)
  ) {
    return
  }

  submitting.value = true
  formError.value = ''
  errors.value = {}
  const payload = new FormData()
  Object.entries(form).forEach(([key, value]) => {
    if (value === null) return
    if (key === 'phone') {
      let phone = String(value).replace(/\D/g, '')
      if (phone.startsWith('628')) phone = '0' + phone.slice(2)
      else if (phone.startsWith('62')) phone = '0' + phone.slice(2)
      payload.append(key, phone)
    } else if (key === 'custom_answers') {
      payload.append(key, JSON.stringify(value || {}))
    } else {
      payload.append(key, value)
    }
  })

  try {
    const { data } = await submitApplication(vacancy.value.slug, payload)
    success.value = data.message
  } catch (err) {
    errors.value = err.response?.data?.errors || {}
    formError.value =
      err.response?.status === 429
        ? 'Terlalu banyak percobaan. Silakan tunggu sebelum mencoba kembali.'
        : err.response?.data?.message || 'Lamaran gagal dikirim. Periksa kembali data Anda.'
    if (
      Object.keys(errors.value).some((key) =>
        ['name', 'email', 'phone', 'marital_status'].includes(key),
      )
    ) {
      step.value = 1
    } else if (
      Object.keys(errors.value).some((key) =>
        [
          'education_level',
          'education_major',
          'previous_salary',
          'expected_salary',
          'referred_from',
          'resume',
        ].includes(key),
      )
    ) {
      step.value = 2
    } else {
      step.value = 3
    }
  } finally {
    submitting.value = false
  }
}

function handleKeydown(event) {
  if (event.key === 'Escape' && showModal.value) {
    closeApplication()
  }
}

watch(
  () => route.params.slug,
  () => {
    load()
  },
)

onMounted(() => {
  load()
  window.addEventListener('scroll', updateMobileCta, { passive: true })
  window.addEventListener('resize', updateMobileCta)
  window.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', updateMobileCta)
  window.removeEventListener('resize', updateMobileCta)
  window.removeEventListener('keydown', handleKeydown)
  document.body.style.overflow = ''
})
</script>

<template>
  <!-- LOADING STATE -->
  <section v-if="loading" class="hp-container hp-detail-state">
    <div class="hp-surface hp-detail-skeleton">
      <div class="hp-skeleton-bar" style="height: 22px; width: 180px"></div>
      <div class="hp-skeleton-bar" style="height: 36px; width: 58%"></div>
      <div class="hp-skeleton-bar" style="height: 16px; width: 80%"></div>
      <div class="hp-skeleton-bar" style="height: 16px; width: 70%"></div>
      <div class="hp-skeleton-bar" style="height: 16px; width: 64%"></div>
    </div>
  </section>

  <!-- ERROR STATE -->
  <section v-else-if="loadError" class="hp-container hp-detail-state">
    <div class="hp-surface hp-state-box">
      <div class="hp-state-icon is-danger" aria-hidden="true">!</div>
      <h1>Detail lowongan gagal dimuat</h1>
      <p>{{ loadError }}</p>
      <div class="hp-state-actions">
        <button type="button" class="hp-btn-primary hp-btn-sm" @click="load">Muat Ulang</button>
        <RouterLink to="/jobs" class="hp-btn-secondary hp-btn-sm">Kembali ke Daftar</RouterLink>
      </div>
    </div>
  </section>

  <!-- 404 / CLOSED VACANCY -->
  <section v-else-if="notFound || !vacancy" class="hp-container hp-detail-state">
    <div class="hp-surface hp-state-box">
      <div class="hp-state-icon is-neutral" aria-hidden="true">404</div>
      <h1>Posisi ini sudah ditutup atau tidak ditemukan</h1>
      <p>Lowongan yang Anda cari sudah tidak menerima lamaran. Silakan lihat posisi aktif lainnya.</p>
      <RouterLink to="/jobs" class="hp-btn-primary hp-btn-sm">Lihat Lowongan Aktif</RouterLink>
    </div>
  </section>

  <!-- VACANCY DETAIL -->
  <template v-else>
    <div class="hp-detail-page">
      <!-- COMPACT NAVY HEADER -->
      <section class="hp-navy-band">
        <div class="hp-container hp-detail-hero">
          <nav aria-label="Breadcrumb" class="hp-breadcrumb">
            <RouterLink to="/jobs">Daftar Lowongan</RouterLink>
            <span aria-hidden="true">/</span>
            <span>{{ vacancy.department || vacancy.division || 'Umum' }}</span>
            <span aria-hidden="true">/</span>
            <span class="is-current">{{ vacancy.title }}</span>
          </nav>

          <div class="hp-detail-hero-row">
            <div class="hp-detail-hero-main">
              <div class="hp-detail-tags">
                <span class="hp-detail-dept-chip">
                  {{ vacancy.department || vacancy.division || 'Umum' }}
                </span>
                <span v-if="isNew(vacancy.published_at)" class="hp-detail-new-chip">BARU</span>
              </div>

              <h1 class="hp-detail-title">{{ vacancy.title }}</h1>

              <div class="hp-detail-facts">
                <span>
                  Lokasi: <strong>{{ vacancy.location || 'Bandung' }}</strong>
                </span>
                <span aria-hidden="true" class="hp-fact-sep">|</span>
                <span>
                  Tipe:
                  <strong>{{
                    labels[vacancy.employment_type] || vacancy.employment_type || 'Penuh Waktu'
                  }}</strong>
                </span>
                <template v-if="vacancy.workplace_type">
                  <span aria-hidden="true" class="hp-fact-sep">|</span>
                  <span>
                    Mode:
                    <strong>{{ labels[vacancy.workplace_type] || vacancy.workplace_type }}</strong>
                  </span>
                </template>
                <span aria-hidden="true" class="hp-fact-sep">|</span>
                <span>{{ postedAgo(vacancy.published_at) }}</span>
              </div>
            </div>

            <div class="hp-detail-hero-cta">
              <button type="button" class="hp-btn-primary" @click="openApplication">
                Lamar Posisi Ini
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- TWO-COLUMN READING & ACTION AREA -->
      <section class="hp-container hp-detail-body">
        <div class="hp-detail-grid">
          <!-- Left Reading Surface with Tabs -->
          <article class="hp-surface hp-detail-article">
            <div class="hp-tabs-bar">
              <div class="hp-tabs-list" role="tablist" aria-label="Detail informasi lowongan">
                <button
                  type="button"
                  role="tab"
                  class="hp-tab-btn"
                  :aria-selected="String(activeTab === 'description')"
                  @click="activeTab = 'description'"
                >
                  Deskripsi
                </button>
                <button
                  v-if="lines(vacancy.responsibilities).length"
                  type="button"
                  role="tab"
                  class="hp-tab-btn"
                  :aria-selected="String(activeTab === 'responsibilities')"
                  @click="activeTab = 'responsibilities'"
                >
                  Tanggung Jawab ({{ lines(vacancy.responsibilities).length }})
                </button>
                <button
                  v-if="lines(vacancy.requirements).length"
                  type="button"
                  role="tab"
                  class="hp-tab-btn"
                  :aria-selected="String(activeTab === 'requirements')"
                  @click="activeTab = 'requirements'"
                >
                  Kualifikasi ({{ lines(vacancy.requirements).length }})
                </button>
                <button
                  v-if="lines(vacancy.benefits).length"
                  type="button"
                  role="tab"
                  class="hp-tab-btn"
                  :aria-selected="String(activeTab === 'benefits')"
                  @click="activeTab = 'benefits'"
                >
                  Benefit ({{ lines(vacancy.benefits).length }})
                </button>
              </div>
            </div>

            <div class="hp-tab-panel">
              <!-- Tab 1: Deskripsi -->
              <div v-show="activeTab === 'description'" class="hp-panel-stack">
                <h2 class="hp-panel-heading">Tentang Posisi Ini</h2>
                <p class="hp-prose">
                  {{
                    parsedDesc.mainParagraph ||
                    'Informasi lengkap tanggung jawab dan kualifikasi posisi dapat dilihat pada tab terkait.'
                  }}
                </p>

                <div v-if="parsedDesc.highlightSentence" class="hp-highlight-box">
                  <strong>Cocok untuk kandidat yang tertarik:</strong>
                  <p>{{ parsedDesc.highlightSentence }}</p>
                </div>

                <div v-if="parsedDesc.techStack.length" class="hp-skill-box">
                  <div class="hp-skill-label">Fokus Keahlian / Tech Stack</div>
                  <div class="hp-skill-chips">
                    <span v-for="tag in parsedDesc.techStack" :key="tag" class="hp-skill-chip">
                      {{ tag }}
                    </span>
                  </div>
                </div>

                <div v-if="parsedDesc.valueAdded.length" class="hp-skill-box">
                  <div class="hp-skill-label">Nilai Tambah</div>
                  <div class="hp-skill-chips">
                    <span
                      v-for="tag in parsedDesc.valueAdded"
                      :key="tag"
                      class="hp-skill-chip is-muted"
                    >
                      {{ tag }}
                    </span>
                  </div>
                </div>
              </div>

              <!-- Tab 2: Tanggung Jawab -->
              <div v-show="activeTab === 'responsibilities'" class="hp-panel-stack">
                <h2 class="hp-panel-heading">Tanggung Jawab Utama</h2>
                <ul class="hp-check-list">
                  <li v-for="item in lines(vacancy.responsibilities)" :key="item">
                    <span class="hp-check-mark" aria-hidden="true">&#10003;</span>
                    <span>{{ item }}</span>
                  </li>
                </ul>
              </div>

              <!-- Tab 3: Kualifikasi -->
              <div v-show="activeTab === 'requirements'" class="hp-panel-stack">
                <h2 class="hp-panel-heading">Kualifikasi yang Dicari</h2>
                <ul class="hp-check-list">
                  <li v-for="item in lines(vacancy.requirements)" :key="item">
                    <span class="hp-check-mark" aria-hidden="true">&#10003;</span>
                    <span>{{ item }}</span>
                  </li>
                </ul>
              </div>

              <!-- Tab 4: Benefit -->
              <div v-show="activeTab === 'benefits'" class="hp-panel-stack">
                <h2 class="hp-panel-heading">Yang Akan Anda Dapatkan</h2>
                <ul class="hp-check-list">
                  <li v-for="item in lines(vacancy.benefits)" :key="item">
                    <span class="hp-check-mark" aria-hidden="true">&#10003;</span>
                    <span>{{ item }}</span>
                  </li>
                </ul>
              </div>
            </div>
          </article>

          <!-- Right Sticky Specification & Action Sidebar -->
          <aside class="hp-detail-sidebar">
            <div class="hp-surface hp-side-card">
              <h2 class="hp-side-title">Ringkasan Posisi</h2>
              <dl class="hp-spec-list">
                <div class="hp-spec-row">
                  <dt>Departemen</dt>
                  <dd>{{ vacancy.department || vacancy.division || 'Umum' }}</dd>
                </div>
                <div class="hp-spec-row">
                  <dt>Lokasi Kerja</dt>
                  <dd>{{ vacancy.location || 'Bandung' }}</dd>
                </div>
                <div class="hp-spec-row">
                  <dt>Tipe Kerja</dt>
                  <dd>
                    {{
                      labels[vacancy.employment_type] || vacancy.employment_type || 'Penuh Waktu'
                    }}
                  </dd>
                </div>
                <div v-if="vacancy.workplace_type" class="hp-spec-row">
                  <dt>Mode Kerja</dt>
                  <dd>{{ labels[vacancy.workplace_type] || vacancy.workplace_type }}</dd>
                </div>
                <div v-if="formattedSalaryRange" class="hp-spec-row">
                  <dt>Kisaran Gaji</dt>
                  <dd>{{ formattedSalaryRange }}</dd>
                </div>
                <div v-if="vacancy.application_deadline" class="hp-spec-row">
                  <dt>Batas Lamaran</dt>
                  <dd>{{ vacancy.application_deadline }}</dd>
                </div>
                <div class="hp-spec-row">
                  <dt>Status</dt>
                  <dd>Terbuka untuk Lamaran</dd>
                </div>
              </dl>
            </div>

            <div id="apply" ref="applicationCard" class="hp-surface hp-side-card hp-apply-card">
              <h2 class="hp-apply-heading">Kirim Lamaran Anda</h2>
              <p class="hp-apply-note">
                Siapkan berkas CV dalam format PDF (maksimal 5 MB), informasi pendidikan terakhir,
                dan nomor WhatsApp aktif sebelum memulai formulir.
              </p>
              <button
                type="button"
                class="hp-btn-primary hp-btn-full"
                @click="openApplication"
              >
                Lamar Posisi Ini
              </button>
              <p class="hp-privacy-copy">
                Data lamaran langsung masuk ke sistem recruitment HRIS dan hanya dapat diakses tim
                HRD {{ companyName }}.
              </p>
            </div>
          </aside>
        </div>

        <!-- Related Positions -->
        <div v-if="relatedVacancies.length" class="hp-related-section">
          <div class="hp-related-head">
            <h2>Posisi Lainnya</h2>
            <RouterLink to="/jobs" class="hp-related-all">Lihat Semua Lowongan</RouterLink>
          </div>
          <div class="hp-surface hp-related-list">
            <div v-for="item in relatedVacancies" :key="item.slug" class="hp-related-row">
              <div class="hp-related-info">
                <RouterLink :to="`/jobs/${item.slug}`" class="hp-related-title">
                  {{ item.title }}
                </RouterLink>
                <div class="hp-related-meta">
                  {{ item.department || 'Umum' }} | {{ item.location || 'Bandung' }} |
                  {{ labels[item.employment_type] || item.employment_type || 'Penuh Waktu' }}
                </div>
              </div>
              <RouterLink :to="`/jobs/${item.slug}`" class="hp-btn-secondary hp-btn-sm">
                Lihat Detail
              </RouterLink>
            </div>
          </div>
        </div>
      </section>

      <!-- MOBILE STICKY CTA BAR -->
      <div v-if="showMobileCta" class="hp-mobile-apply-bar">
        <div class="hp-mobile-apply-info">
          <strong>{{ vacancy.title }}</strong>
          <span>
            {{ vacancy.location || 'Bandung' }} |
            {{ labels[vacancy.employment_type] || vacancy.employment_type || 'Penuh Waktu' }}
          </span>
        </div>
        <button type="button" class="hp-btn-primary hp-btn-sm" @click="openApplication">
          Lamar
        </button>
      </div>

      <!-- 4-STEP APPLICATION MODAL -->
      <Teleport to="body">
        <div
          v-if="showModal"
          class="hp-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="application-modal-title"
          @click.self="closeApplication"
        >
          <div class="hp-surface hp-modal-card">
            <header class="hp-modal-header">
              <div class="hp-modal-heading">
                <span class="hp-modal-kicker">Formulir Lamaran</span>
                <h2 id="application-modal-title">{{ vacancy.title }}</h2>
              </div>
              <button
                type="button"
                class="hp-btn-secondary hp-modal-close"
                aria-label="Tutup formulir lamaran"
                @click="closeApplication"
              >
                &times;
              </button>
            </header>

            <div v-if="!success" class="hp-stepper" aria-label="Tahapan formulir">
              <div
                v-for="(label, idx) in ['Profil', 'Pendidikan & CV', 'Pengalaman', 'Review']"
                :key="label"
                class="hp-step-item"
                :class="{ 'is-active': step === idx + 1, 'is-done': step > idx + 1 }"
              >
                <span class="hp-step-num">{{ step > idx + 1 ? '✓' : idx + 1 }}</span>
                <span class="hp-step-text">{{ label }}</span>
              </div>
            </div>

            <div class="hp-modal-body">
              <!-- Success State -->
              <div v-if="success" class="hp-success-box">
                <div class="hp-success-icon" aria-hidden="true">&#10003;</div>
                <h3>Lamaran Berhasil Dikirim</h3>
                <p>{{ success }}</p>
                <button type="button" class="hp-btn-primary" @click="closeApplication">
                  Kembali ke Portal Karir
                </button>
              </div>

              <!-- 4-Step Wizard Form -->
              <form v-else id="career-application-form" novalidate @submit.prevent="executeApply">
                <div v-if="formError" class="hp-form-alert" role="alert">
                  {{ formError }}
                </div>

                <!-- Step 1 -->
                <section v-show="step === 1" class="hp-step-section">
                  <div class="hp-step-head">
                    <h3>1. Profil dan Kontak</h3>
                    <p>Isi data diri dan nomor WhatsApp aktif untuk koordinasi jadwal seleksi.</p>
                  </div>
                  <div class="hp-form-grid">
                    <div class="hp-field hp-field-full">
                      <label for="f-name">Nama Lengkap <span class="hp-req">*</span></label>
                      <input
                        id="f-name"
                        v-model.trim="form.name"
                        type="text"
                        autocomplete="name"
                        placeholder="Nama sesuai KTP"
                        class="hp-input"
                      />
                      <small v-if="errors.name" class="hp-field-err">{{ errors.name[0] }}</small>
                    </div>

                    <div class="hp-field">
                      <label for="f-email">Email <span class="hp-req">*</span></label>
                      <input
                        id="f-email"
                        v-model.trim="form.email"
                        type="email"
                        autocomplete="email"
                        placeholder="nama@email.com"
                        class="hp-input"
                      />
                      <small v-if="errors.email" class="hp-field-err">{{ errors.email[0] }}</small>
                    </div>

                    <div class="hp-field">
                      <label for="f-phone">Nomor WhatsApp <span class="hp-req">*</span></label>
                      <input
                        id="f-phone"
                        v-model.trim="form.phone"
                        type="tel"
                        autocomplete="tel"
                        inputmode="tel"
                        placeholder="081234567890"
                        class="hp-input"
                      />
                      <small v-if="errors.phone" class="hp-field-err">{{ errors.phone[0] }}</small>
                    </div>

                    <div class="hp-field">
                      <label for="f-marital">Status Pernikahan <span class="hp-req">*</span></label>
                      <select id="f-marital" v-model="form.marital_status" class="hp-input">
                        <option value="" disabled>Pilih status</option>
                        <option value="Belum Menikah">Belum Menikah</option>
                        <option value="Menikah">Menikah</option>
                        <option value="Duda / Janda">Duda / Janda</option>
                      </select>
                      <small v-if="errors.marital_status" class="hp-field-err">
                        {{ errors.marital_status[0] }}
                      </small>
                    </div>

                    <div class="hp-field">
                      <label for="f-known">
                        Kenalan di {{ companyName }} <span class="hp-opt">(Opsional)</span>
                      </label>
                      <input
                        id="f-known"
                        v-model.trim="form.known_person"
                        type="text"
                        placeholder="Nama kerabat jika ada"
                        class="hp-input"
                      />
                    </div>

                    <div class="hp-field hp-field-full">
                      <label for="f-company">
                        Perusahaan Terakhir <span class="hp-opt">(Opsional)</span>
                      </label>
                      <input
                        id="f-company"
                        v-model.trim="form.last_company"
                        type="text"
                        placeholder="Nama perusahaan sebelumnya"
                        class="hp-input"
                      />
                    </div>
                  </div>
                </section>

                <!-- Step 2 -->
                <section v-show="step === 2" class="hp-step-section">
                  <div class="hp-step-head">
                    <h3>2. Pendidikan, Ekspektasi Gaji, dan CV</h3>
                    <p>Lampirkan CV terbaru dalam format PDF dengan ukuran maksimal 5 MB.</p>
                  </div>
                  <div class="hp-form-grid">
                    <div class="hp-field">
                      <label for="f-edu-level">
                        Pendidikan Terakhir <span class="hp-req">*</span>
                      </label>
                      <select id="f-edu-level" v-model="form.education_level" class="hp-input">
                        <option value="" disabled>Pilih pendidikan</option>
                        <option value="SMK">SMK</option>
                        <option value="SMA">SMA</option>
                        <option value="D3">D3</option>
                        <option value="D4">D4</option>
                        <option value="S1">S1</option>
                      </select>
                      <small v-if="errors.education_level" class="hp-field-err">
                        {{ errors.education_level[0] }}
                      </small>
                    </div>

                    <div class="hp-field">
                      <label for="f-edu-major">Jurusan <span class="hp-req">*</span></label>
                      <input
                        id="f-edu-major"
                        v-model.trim="form.education_major"
                        type="text"
                        placeholder="Contoh: Teknik Informatika"
                        class="hp-input"
                      />
                      <small v-if="errors.education_major" class="hp-field-err">
                        {{ errors.education_major[0] }}
                      </small>
                    </div>

                    <div class="hp-field">
                      <label for="f-prev-sal">
                        Gaji Saat Ini / Terakhir (Rp) <span class="hp-req">*</span>
                      </label>
                      <input
                        id="f-prev-sal"
                        :value="formatSalary(form.previous_salary)"
                        type="text"
                        inputmode="numeric"
                        placeholder="5.000.000"
                        class="hp-input"
                        @input="updateSalary('previous_salary', $event.target.value)"
                      />
                      <small v-if="errors.previous_salary" class="hp-field-err">
                        {{ errors.previous_salary[0] }}
                      </small>
                    </div>

                    <div class="hp-field">
                      <label for="f-exp-sal">
                        Gaji yang Diharapkan (Rp) <span class="hp-req">*</span>
                      </label>
                      <input
                        id="f-exp-sal"
                        :value="formatSalary(form.expected_salary)"
                        type="text"
                        inputmode="numeric"
                        placeholder="7.000.000"
                        class="hp-input"
                        @input="updateSalary('expected_salary', $event.target.value)"
                      />
                      <small v-if="errors.expected_salary" class="hp-field-err">
                        {{ errors.expected_salary[0] }}
                      </small>
                    </div>

                    <div class="hp-field">
                      <label for="f-source">Info Lowongan Dari <span class="hp-req">*</span></label>
                      <select id="f-source" v-model="form.referred_from" class="hp-input">
                        <option value="" disabled>Pilih sumber info</option>
                        <option value="LinkedIn">LinkedIn</option>
                        <option value="JobStreet">JobStreet</option>
                        <option value="Indeed">Indeed</option>
                        <option value="Instagram">Instagram</option>
                        <option value="Website Resmi">Website Resmi</option>
                        <option value="Lainnya">Lainnya</option>
                      </select>
                      <small v-if="errors.referred_from" class="hp-field-err">
                        {{ errors.referred_from[0] }}
                      </small>
                    </div>

                    <div class="hp-field">
                      <label for="f-resume">
                        Unggah CV (PDF, maks. 5 MB) <span class="hp-req">*</span>
                      </label>
                      <label for="f-resume" class="hp-input hp-file-picker">
                        <span class="hp-file-name">{{
                          form.resume?.name || 'Pilih berkas PDF...'
                        }}</span>
                        <span class="hp-file-cta">Pilih File</span>
                      </label>
                      <input
                        id="f-resume"
                        type="file"
                        accept="application/pdf,.pdf"
                        class="sr-only"
                        @change="onFile"
                      />
                      <small v-if="errors.resume" class="hp-field-err">
                        {{ errors.resume[0] }}
                      </small>
                    </div>
                  </div>
                </section>

                <!-- Step 3 -->
                <section v-show="step === 3" class="hp-step-section">
                  <div class="hp-step-head">
                    <h3>3. Pengalaman dan Kesiapan Kerja</h3>
                    <p>Isi pengalaman serta pertanyaan kualifikasi untuk posisi ini.</p>
                  </div>
                  <div class="hp-form-grid">
                    <div class="hp-field hp-field-full">
                      <label for="f-exp-years">
                        Pengalaman di posisi terkait <span class="hp-req">*</span>
                      </label>
                      <select id="f-exp-years" v-model="form.years_of_experience" class="hp-input">
                        <option value="" disabled>Pilih durasi pengalaman</option>
                        <option value="< 1 Tahun">&lt; 1 Tahun</option>
                        <option value="1 - 2 Tahun">1 - 2 Tahun</option>
                        <option value="3 - 5 Tahun">3 - 5 Tahun</option>
                        <option value="5 - 10 Tahun">5 - 10 Tahun</option>
                        <option value="> 10 Tahun">&gt; 10 Tahun</option>
                        <option value="Belum berpengalaman">Belum berpengalaman</option>
                      </select>
                      <small v-if="errors.years_of_experience" class="hp-field-err">
                        {{ errors.years_of_experience[0] }}
                      </small>
                    </div>

                    <div class="hp-field hp-field-full">
                      <label for="f-bandung">
                        Bersedia bekerja di Bandung? <span class="hp-req">*</span>
                      </label>
                      <select
                        id="f-bandung"
                        v-model="form.willing_to_work_in_bandung"
                        class="hp-input"
                      >
                        <option value="Ya">Ya, bersedia</option>
                        <option value="Tidak">Tidak bersedia</option>
                      </select>
                      <small v-if="errors.willing_to_work_in_bandung" class="hp-field-err">
                        {{ errors.willing_to_work_in_bandung[0] }}
                      </small>
                    </div>

                    <template
                      v-if="Array.isArray(vacancy.custom_questions) && vacancy.custom_questions.length"
                    >
                      <div
                        v-for="q in vacancy.custom_questions"
                        :key="q.id || q.question"
                        class="hp-field hp-field-full"
                      >
                        <label>
                          {{ q.question }}
                          <span v-if="q.required" class="hp-req">*</span>
                          <span v-else class="hp-opt">(Opsional)</span>
                        </label>
                        <select
                          v-if="q.type === 'select'"
                          v-model="form.custom_answers[q.id || q.question]"
                          class="hp-input"
                        >
                          <option value="" disabled>Pilih jawaban</option>
                          <option
                            v-for="opt in Array.isArray(q.options)
                              ? q.options
                              : q.options
                                ? q.options.split(',')
                                : []"
                            :key="opt"
                            :value="opt.trim()"
                          >
                            {{ opt.trim() }}
                          </option>
                        </select>
                        <textarea
                          v-else-if="q.type === 'textarea'"
                          v-model.trim="form.custom_answers[q.id || q.question]"
                          rows="2"
                          placeholder="Tuliskan jawaban Anda..."
                          class="hp-input"
                        ></textarea>
                        <input
                          v-else
                          v-model.trim="form.custom_answers[q.id || q.question]"
                          type="text"
                          placeholder="Jawaban Anda..."
                          class="hp-input"
                        />
                        <small
                          v-if="errors['custom_' + (q.id || q.question)]"
                          class="hp-field-err"
                        >
                          {{ errors['custom_' + (q.id || q.question)][0] }}
                        </small>
                      </div>
                    </template>
                  </div>
                </section>

                <!-- Step 4: Review & Confirmation -->
                <section v-show="step === 4" class="hp-step-section">
                  <div class="hp-step-head">
                    <h3>4. Tinjau dan Kirim Lamaran</h3>
                    <p>
                      Periksa kembali seluruh data sebelum dikirim. Lamaran yang terkirim bersifat
                      final.
                    </p>
                  </div>

                  <div class="hp-review-box">
                    <div class="hp-review-head">
                      <h4>Profil dan Kontak</h4>
                      <button type="button" class="hp-review-edit" @click="jumpToStep(1)">
                        Ubah
                      </button>
                    </div>
                    <dl class="hp-review-grid">
                      <div>
                        <dt>Posisi</dt>
                        <dd>{{ vacancy.title }}</dd>
                      </div>
                      <div>
                        <dt>Nama Lengkap</dt>
                        <dd>{{ form.name }}</dd>
                      </div>
                      <div>
                        <dt>Email</dt>
                        <dd>{{ form.email }}</dd>
                      </div>
                      <div>
                        <dt>Nomor WhatsApp</dt>
                        <dd>{{ form.phone }}</dd>
                      </div>
                      <div>
                        <dt>Status Pernikahan</dt>
                        <dd>{{ form.marital_status }}</dd>
                      </div>
                      <div>
                        <dt>Perusahaan Terakhir</dt>
                        <dd>{{ form.last_company || '-' }}</dd>
                      </div>
                    </dl>
                  </div>

                  <div class="hp-review-box">
                    <div class="hp-review-head">
                      <h4>Pendidikan, Finansial, dan CV</h4>
                      <button type="button" class="hp-review-edit" @click="jumpToStep(2)">
                        Ubah
                      </button>
                    </div>
                    <dl class="hp-review-grid">
                      <div>
                        <dt>Pendidikan</dt>
                        <dd>{{ form.education_level }}, {{ form.education_major }}</dd>
                      </div>
                      <div>
                        <dt>Gaji Saat Ini</dt>
                        <dd>Rp {{ formatSalary(form.previous_salary) }}</dd>
                      </div>
                      <div>
                        <dt>Gaji Diharapkan</dt>
                        <dd>Rp {{ formatSalary(form.expected_salary) }}</dd>
                      </div>
                      <div>
                        <dt>Sumber Informasi</dt>
                        <dd>{{ form.referred_from }}</dd>
                      </div>
                      <div>
                        <dt>Berkas CV</dt>
                        <dd>{{ form.resume?.name || '-' }}</dd>
                      </div>
                    </dl>
                  </div>

                  <div class="hp-review-box">
                    <div class="hp-review-head">
                      <h4>Pengalaman dan Kesiapan</h4>
                      <button type="button" class="hp-review-edit" @click="jumpToStep(3)">
                        Ubah
                      </button>
                    </div>
                    <dl class="hp-review-grid">
                      <div>
                        <dt>Pengalaman Terkait</dt>
                        <dd>{{ form.years_of_experience || '-' }}</dd>
                      </div>
                      <div>
                        <dt>Bersedia di Bandung</dt>
                        <dd>{{ form.willing_to_work_in_bandung || '-' }}</dd>
                      </div>
                      <template
                        v-if="
                          Array.isArray(vacancy.custom_questions) && vacancy.custom_questions.length
                        "
                      >
                        <div v-for="q in vacancy.custom_questions" :key="q.id || q.question">
                          <dt>{{ q.question }}</dt>
                          <dd>{{ form.custom_answers[q.id || q.question] || '-' }}</dd>
                        </div>
                      </template>
                    </dl>
                  </div>

                  <div class="hp-warning-box">
                    <strong>Penting:</strong> Pastikan nomor WhatsApp, alamat email, dan berkas CV
                    Anda sudah benar. Lamaran yang sudah dikirim tidak dapat diubah kembali.
                  </div>

                  <label class="hp-confirm-check">
                    <input v-model="confirmChecked" type="checkbox" />
                    <span>
                      Saya menyatakan data lamaran di atas sudah benar dan menyetujui pemrosesan
                      data untuk kebutuhan rekrutmen {{ companyName }}.
                    </span>
                  </label>
                </section>

                <label class="hp-honeypot" aria-hidden="true">
                  Website
                  <input v-model="form.website" tabindex="-1" autocomplete="off" />
                </label>
              </form>
            </div>

            <footer v-if="!success" class="hp-modal-footer">
              <button
                type="button"
                class="hp-btn-secondary hp-btn-sm"
                :style="{ visibility: step > 1 ? 'visible' : 'hidden' }"
                @click="previousStep"
              >
                Kembali
              </button>

              <button
                v-if="step < 4"
                type="button"
                class="hp-btn-primary hp-btn-sm"
                @click="nextStep"
              >
                Lanjutkan
              </button>
              <button
                v-else
                type="submit"
                form="career-application-form"
                class="hp-btn-primary hp-btn-sm"
                :disabled="!confirmChecked || submitting"
              >
                {{ submitting ? 'Mengirim...' : 'Kirim Lamaran' }}
              </button>
            </footer>
          </div>
        </div>
      </Teleport>
    </div>
  </template>
</template>

<style scoped>
.hp-detail-state {
  padding-block: 48px 72px;
}

.hp-detail-skeleton {
  padding: 28px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.hp-state-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
}

.hp-detail-page {
  padding-bottom: 84px;
}

.hp-detail-hero {
  padding-block: 32px 40px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.hp-breadcrumb {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  color: #bfdbfe;
}

.hp-breadcrumb a:hover {
  color: #ffffff;
  text-decoration: underline;
}

.hp-breadcrumb .is-current {
  color: #ffffff;
  font-weight: 600;
}

.hp-detail-hero-row {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.hp-detail-hero-main {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.hp-detail-tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.hp-detail-dept-chip {
  padding: 4px 10px;
  border-radius: 6px;
  background-color: rgba(29, 78, 216, 0.45);
  border: 1px solid rgba(96, 165, 250, 0.35);
  color: #dbeafe;
  font-size: 12px;
  font-weight: 600;
}

.hp-detail-new-chip {
  padding: 4px 9px;
  border-radius: 6px;
  background-color: #166534;
  color: #dcfce7;
  font-size: 11px;
  font-weight: 700;
}

.hp-detail-title {
  margin: 0;
  font-size: clamp(26px, 4vw, 38px);
  font-weight: 800;
  letter-spacing: -0.025em;
  line-height: 1.15;
  color: #ffffff;
}

.hp-detail-facts {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 14px;
  font-size: 13.5px;
  color: #dbeafe;
}

.hp-detail-facts strong {
  color: #ffffff;
  font-weight: 600;
}

.hp-fact-sep {
  color: #60a5fa;
}

.hp-detail-hero-cta {
  display: none;
}

/* Body Layout */
.hp-detail-body {
  padding-top: 32px;
}

.hp-detail-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 24px;
  align-items: start;
}

.hp-detail-article {
  overflow: hidden;
  min-width: 0;
}

.hp-tabs-bar {
  border-bottom: 1px solid var(--hp-border);
  padding-inline: 16px;
  overflow-x: auto;
}

.hp-tabs-list {
  display: flex;
  align-items: center;
  gap: 22px;
}

.hp-tab-btn {
  min-height: 48px;
  padding: 0;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--hp-ink-muted);
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.15s ease, border-color 0.15s ease;
}

.hp-tab-btn:hover {
  color: var(--hp-ink);
}

.hp-tab-btn[aria-selected='true'] {
  color: var(--hp-brand-link);
  border-bottom-color: var(--hp-brand-link);
}

.hp-tab-panel {
  padding: 24px 20px;
}

.hp-panel-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.hp-panel-heading {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: var(--hp-ink);
}

.hp-prose {
  margin: 0;
  font-size: 14.5px;
  line-height: 1.7;
  color: var(--hp-ink-secondary);
  white-space: pre-line;
}

.hp-highlight-box {
  padding: 16px;
  border-radius: 10px;
  background-color: var(--hp-brand-soft);
  border: 1px solid var(--hp-brand-border);
  color: var(--hp-ink);
  font-size: 14px;
}

.hp-highlight-box p {
  margin: 6px 0 0;
  color: var(--hp-ink-secondary);
}

.hp-skill-box {
  padding: 16px;
  border-radius: 10px;
  background-color: var(--hp-surface-subtle);
  border: 1px solid var(--hp-border);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.hp-skill-label {
  font-size: 11.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--hp-ink-muted);
}

.hp-skill-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.hp-skill-chip {
  padding: 4px 10px;
  border-radius: 6px;
  background-color: var(--hp-brand-soft);
  border: 1px solid var(--hp-brand-border);
  color: var(--hp-brand-link);
  font-size: 12.5px;
  font-weight: 600;
}

.hp-skill-chip.is-muted {
  background-color: var(--hp-surface-muted);
  border-color: var(--hp-border);
  color: var(--hp-ink-secondary);
}

.hp-check-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.hp-check-list li {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  font-size: 14.5px;
  line-height: 1.65;
  color: var(--hp-ink-secondary);
}

.hp-check-mark {
  margin-top: 3px;
  width: 20px;
  height: 20px;
  border-radius: 6px;
  background-color: var(--hp-brand-soft);
  color: var(--hp-brand-link);
  font-size: 12px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

/* Sidebar */
.hp-detail-sidebar {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.hp-side-card {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.hp-side-title {
  margin: 0;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--hp-border);
  font-size: 14px;
  font-weight: 700;
  color: var(--hp-ink);
}

.hp-spec-list {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-size: 13.5px;
}

.hp-spec-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--hp-border);
}

.hp-spec-row:last-child {
  padding-bottom: 0;
  border-bottom: 0;
}

.hp-spec-row dt {
  color: var(--hp-ink-muted);
}

.hp-spec-row dd {
  margin: 0;
  font-weight: 600;
  text-align: right;
  color: var(--hp-ink);
}

.hp-apply-heading {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  color: var(--hp-ink);
}

.hp-apply-note {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.55;
  color: var(--hp-ink-secondary);
}

.hp-privacy-copy {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--hp-ink-muted);
}

/* Related */
.hp-related-section {
  margin-top: 36px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.hp-related-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.hp-related-head h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: var(--hp-ink);
}

.hp-related-all {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--hp-brand-link);
}

.hp-related-all:hover {
  text-decoration: underline;
}

.hp-related-list {
  overflow: hidden;
}

.hp-related-row {
  padding: 16px 20px;
  border-bottom: 1px solid var(--hp-border);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.hp-related-row:last-child {
  border-bottom: 0;
}

.hp-related-row:hover {
  background-color: var(--hp-surface-subtle);
}

.hp-related-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.hp-related-title {
  font-size: 15px;
  font-weight: 700;
  color: var(--hp-ink);
}

.hp-related-title:hover {
  color: var(--hp-brand-link);
}

.hp-related-meta {
  font-size: 12.5px;
  color: var(--hp-ink-muted);
}

/* Mobile Sticky Apply Bar */
.hp-mobile-apply-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 30;
  background-color: var(--hp-header-bg);
  border-top: 1px solid var(--hp-border);
  padding: 12px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.hp-mobile-apply-info {
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.hp-mobile-apply-info strong {
  font-size: 14px;
  color: var(--hp-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.hp-mobile-apply-info span {
  font-size: 12px;
  color: var(--hp-ink-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Application Modal */
.hp-modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 60;
  background-color: rgba(2, 6, 23, 0.72);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px;
}

.hp-modal-card {
  width: 100%;
  max-width: 680px;
  max-height: 92vh;
  border-radius: 14px;
  box-shadow: var(--hp-shadow-md);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.hp-modal-header {
  padding: 16px 20px;
  border-bottom: 1px solid var(--hp-border);
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  flex-shrink: 0;
}

.hp-modal-heading {
  min-width: 0;
}

.hp-modal-kicker {
  display: block;
  font-size: 11.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--hp-brand-link);
}

.hp-modal-heading h2 {
  margin: 2px 0 0;
  font-size: 18px;
  font-weight: 700;
  color: var(--hp-ink);
}

.hp-modal-close {
  width: 44px;
  padding: 0;
  font-size: 20px;
  flex-shrink: 0;
}

.hp-stepper {
  padding: 12px 20px;
  background-color: var(--hp-surface-subtle);
  border-bottom: 1px solid var(--hp-border);
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  flex-shrink: 0;
}

.hp-step-item {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.hp-step-num {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  background-color: var(--hp-surface-muted);
  color: var(--hp-ink-muted);
  font-size: 12px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.hp-step-item.is-active .hp-step-num {
  background-color: var(--hp-brand);
  color: #ffffff;
}

.hp-step-item.is-done .hp-step-num {
  background-color: var(--hp-success-bg);
  color: var(--hp-success-text);
}

.hp-step-text {
  display: none;
  font-size: 12px;
  font-weight: 600;
  color: var(--hp-ink-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.hp-step-item.is-active .hp-step-text {
  color: var(--hp-ink);
}

.hp-modal-body {
  padding: 20px;
  overflow-y: auto;
  flex: 1;
}

.hp-form-alert {
  margin-bottom: 16px;
  padding: 12px 14px;
  border-radius: 10px;
  background-color: var(--hp-danger-bg);
  color: var(--hp-danger-text);
  font-size: 13px;
  font-weight: 500;
}

.hp-step-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.hp-step-head h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  color: var(--hp-ink);
}

.hp-step-head p {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--hp-ink-muted);
}

.hp-form-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 14px;
}

.hp-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.hp-field label {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--hp-ink);
}

.hp-req {
  color: var(--hp-danger-text);
}

.hp-opt {
  font-weight: 400;
  color: var(--hp-ink-muted);
}

.hp-field-err {
  font-size: 12px;
  color: var(--hp-danger-text);
}

.hp-file-picker {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  border-style: dashed;
  cursor: pointer;
}

.hp-file-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--hp-ink-secondary);
}

.hp-file-cta {
  font-size: 12px;
  font-weight: 600;
  color: var(--hp-brand-link);
  flex-shrink: 0;
}

/* Review Step */
.hp-review-box {
  padding: 14px 16px;
  border-radius: 10px;
  background-color: var(--hp-surface-subtle);
  border: 1px solid var(--hp-border);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.hp-review-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--hp-border);
}

.hp-review-head h4 {
  margin: 0;
  font-size: 11.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--hp-ink-muted);
}

.hp-review-edit {
  border: 0;
  background: transparent;
  padding: 4px 0;
  font-size: 12px;
  font-weight: 600;
  color: var(--hp-brand-link);
  cursor: pointer;
}

.hp-review-edit:hover {
  text-decoration: underline;
}

.hp-review-grid {
  margin: 0;
  display: grid;
  grid-template-columns: 1fr;
  gap: 10px 16px;
  font-size: 12.5px;
}

.hp-review-grid dt {
  color: var(--hp-ink-muted);
}

.hp-review-grid dd {
  margin: 2px 0 0;
  font-weight: 600;
  color: var(--hp-ink);
  word-break: break-word;
}

.hp-warning-box {
  padding: 12px 14px;
  border-radius: 10px;
  background-color: var(--hp-warning-bg);
  color: var(--hp-warning-text);
  font-size: 12.5px;
  line-height: 1.5;
}

.hp-confirm-check {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  font-size: 13.5px;
  line-height: 1.5;
  color: var(--hp-ink-secondary);
  cursor: pointer;
}

.hp-confirm-check input {
  margin-top: 3px;
  width: 16px;
  height: 16px;
  accent-color: #1d4ed8;
  flex-shrink: 0;
}

.hp-modal-footer {
  padding: 14px 20px;
  border-top: 1px solid var(--hp-border);
  background-color: var(--hp-surface-subtle);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-shrink: 0;
}

.hp-success-box {
  padding: 24px 8px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.hp-success-icon {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background-color: var(--hp-success-bg);
  color: var(--hp-success-text);
  font-size: 24px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.hp-success-box h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: var(--hp-ink);
}

.hp-success-box p {
  margin: 0;
  max-width: 440px;
  font-size: 14px;
  color: var(--hp-ink-secondary);
}

@media (min-width: 640px) {
  .hp-tabs-bar {
    padding-inline: 24px;
  }
  .hp-tab-panel {
    padding: 28px;
  }
  .hp-related-row {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
  .hp-step-text {
    display: inline;
  }
  .hp-form-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .hp-field-full {
    grid-column: 1 / -1;
  }
  .hp-review-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 768px) {
  .hp-detail-page {
    padding-bottom: 48px;
  }
  .hp-detail-hero-row {
    flex-direction: row;
    align-items: flex-end;
    justify-content: space-between;
  }
  .hp-detail-hero-cta {
    display: block;
    flex-shrink: 0;
  }
  .hp-mobile-apply-bar {
    display: none;
  }
}

@media (min-width: 1024px) {
  .hp-detail-grid {
    grid-template-columns: minmax(0, 8fr) minmax(300px, 4fr);
    gap: 28px;
  }
  .hp-detail-sidebar {
    position: sticky;
    top: 84px;
  }
}
</style>
