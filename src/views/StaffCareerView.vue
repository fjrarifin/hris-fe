<script setup>
import { computed, onMounted, ref } from 'vue'
import { getStaffCareerTimeline } from '../services/staffService'
import { apiError, formatDate } from '../utils/formatters'

const loading = ref(true)
const errorMessage = ref('')
const data = ref(null)
const activeFilter = ref('all')

const filters = [
  { value: 'all', label: 'Semua' },
  { value: 'contract', label: 'Kontrak' },
  { value: 'mutation', label: 'Jabatan & Mutasi' },
  { value: 'performance', label: 'Evaluasi KPI' },
  { value: 'join', label: 'Onboarding' },
]

const filteredTimeline = computed(() => {
  const items = data.value?.timeline || []
  if (activeFilter.value === 'all') return items
  return items.filter((item) => item.type === activeFilter.value)
})

function eventIcon(type) {
  switch (type) {
    case 'join':
      return 'i-lucide-sparkles'
    case 'contract':
      return 'i-lucide-file-signature'
    case 'mutation':
      return 'i-lucide-briefcase'
    case 'performance':
      return 'i-lucide-award'
    default:
      return 'i-lucide-circle-dot'
  }
}

async function load() {
  loading.value = true
  errorMessage.value = ''
  try {
    data.value = (await getStaffCareerTimeline()).data
  } catch (error) {
    errorMessage.value = apiError(error, 'Gagal memuat riwayat karir Anda.')
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <section class="recruitment-page space-y-6 p-4 sm:p-6 lg:p-8">
    <AlertToastBridge :error="errorMessage" />

    <UCard>
      <h2 class="text-2xl font-semibold text-highlighted">Riwayat Karir Saya</h2>
      <p class="mt-2 text-sm text-muted">
        Linimasa perjalanan karir Anda di perusahaan, mulai dari bergabung, kontrak kerja, perubahan jabatan, hingga evaluasi kinerja.
      </p>
    </UCard>

    <div
      v-if="loading"
      class="rounded-xl border border-default bg-default py-20 text-center"
    >
      <UIcon name="i-lucide-loader-circle" class="mx-auto size-7 animate-spin text-primary" />
      <p class="mt-3 text-sm text-muted">Memuat riwayat karir...</p>
    </div>

    <template v-else-if="data">
      <!-- Summary KPI Cards -->
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <UCard>
          <div class="text-xs font-medium text-muted">Masa Kerja</div>
          <div class="mt-1 text-xl font-bold text-highlighted">{{ data.summary.tenure_label }}</div>
          <div class="mt-1 text-xs text-muted">
            Sejak {{ data.employee.join_date ? formatDate(data.employee.join_date) : '-' }}
          </div>
        </UCard>

        <UCard>
          <div class="text-xs font-medium text-muted">Jabatan Saat Ini</div>
          <div class="mt-1 text-lg font-bold text-highlighted">{{ data.employee.position || '-' }}</div>
          <div class="mt-1 text-xs text-muted">{{ data.employee.department || '-' }}</div>
        </UCard>

        <UCard>
          <div class="text-xs font-medium text-muted">Riwayat Kontrak</div>
          <div class="mt-1 text-xl font-bold text-highlighted">{{ data.summary.contracts_count }}</div>
          <div class="mt-1 text-xs text-muted">Status: {{ data.employee.status }}</div>
        </UCard>

        <UCard>
          <div class="text-xs font-medium text-muted">Rata-rata Skor KPI</div>
          <div class="mt-1 text-xl font-bold text-highlighted">
            {{ data.summary.average_kpi_score !== null ? data.summary.average_kpi_score : '-' }}
          </div>
          <div class="mt-1 text-xs text-muted">{{ data.summary.reviews_count }} periode evaluasi</div>
        </UCard>
      </div>

      <!-- Timeline Card -->
      <div class="overflow-hidden rounded-xl border border-default bg-default">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-default px-5 py-4">
          <h3 class="text-base font-semibold text-highlighted">Linimasa Perjalanan Karir</h3>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="item in filters"
              :key="item.value"
              type="button"
              class="rounded-lg px-3 py-1.5 text-xs font-semibold transition"
              :class="
                activeFilter === item.value
                  ? 'bg-primary text-white shadow-xs'
                  : 'bg-elevated text-muted hover:text-highlighted'
              "
              @click="activeFilter = item.value"
            >
              {{ item.label }}
            </button>
          </div>
        </div>

        <div v-if="!filteredTimeline.length" class="py-16 text-center">
          <UIcon name="i-lucide-milestone" class="mx-auto size-10 text-muted" />
          <p class="mt-3 text-sm font-medium text-highlighted">Belum ada catatan pada kategori ini.</p>
        </div>

        <div v-else class="p-5 sm:p-6">
          <ol class="relative space-y-6 border-s border-default ps-6">
            <li v-for="event in filteredTimeline" :key="event.id" class="relative">
              <span
                class="absolute -start-[33px] flex size-7 items-center justify-center rounded-full border border-default bg-default text-primary shadow-xs"
              >
                <UIcon :name="eventIcon(event.type)" class="size-3.5" />
              </span>

              <div class="rounded-xl border border-default bg-elevated/30 p-4">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex flex-wrap items-center gap-2">
                    <h4 class="text-sm font-semibold text-highlighted">{{ event.title }}</h4>
                    <UBadge :color="event.color || 'neutral'" variant="subtle" size="xs">
                      {{ event.badge }}
                    </UBadge>
                  </div>
                  <span class="text-xs font-medium text-muted">{{ formatDate(event.date) }}</span>
                </div>
                <p v-if="event.subtitle" class="mt-1 text-xs font-medium text-primary">
                  {{ event.subtitle }}
                </p>
                <p class="mt-1.5 text-xs text-muted">{{ event.description }}</p>
              </div>
            </li>
          </ol>
        </div>
      </div>
    </template>
  </section>
</template>
