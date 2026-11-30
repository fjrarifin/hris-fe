<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import VuePdfEmbed from 'vue-pdf-embed'
import { getStaffContractPdfPreview, getStaffContracts } from '../services/staffService'
import { apiError, formatDate } from '../utils/formatters'
import StaffContractCard from '../components/StaffContractCard.vue'

const data = ref(null)
const loading = ref(true)
const errorMessage = ref('')
const tab = ref('mine')
const preview = reactive({ open: false, url: '', filename: '', contractId: null })

const activeContracts = computed(
  () => data.value?.own_contracts?.filter((item) => item.state === 'active') || [],
)
const historyContracts = computed(
  () => data.value?.own_contracts?.filter((item) => item.state !== 'active') || [],
)
const teamContracts = computed(() => data.value?.team_contracts || [])

function employeeInitials(name) {
  return String(name || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase() || 'K'
}

function closePreview() {
  if (preview.url) URL.revokeObjectURL(preview.url)
  Object.assign(preview, { open: false, url: '', filename: '', contractId: null })
}

async function openPreview(contract) {
  closePreview()
  preview.contractId = contract.id
  try {
    const { data: response } = await getStaffContractPdfPreview(contract.id)
    const bytes = Uint8Array.from(atob(response.content_base64), (character) =>
      character.charCodeAt(0),
    )
    preview.url = URL.createObjectURL(
      new Blob([bytes], { type: response.mime_type || 'application/pdf' }),
    )
    preview.filename = response.filename
    preview.open = true
  } catch (error) {
    errorMessage.value = apiError(error, 'Dokumen kontrak tidak dapat ditampilkan.')
  } finally {
    preview.contractId = null
  }
}

async function load() {
  loading.value = true
  errorMessage.value = ''
  try {
    data.value = (await getStaffContracts()).data
  } catch (error) {
    errorMessage.value = apiError(error, 'Data kontrak tidak dapat dimuat.')
  } finally {
    loading.value = false
  }
}

onMounted(load)
onBeforeUnmount(closePreview)
</script>

<template>
  <section class="ess-page space-y-5">
    <header class="ess-header">
      <div>
        <h2 class="ess-title">Kontrak Kerja</h2>
        <p class="ess-subtitle">
          Status kontrak aktif, riwayat perpanjangan Anda, dan kontrak aktif tim.
        </p>
      </div>
      <button type="button" class="ess-secondary-btn" :disabled="loading" @click="load">
        <UIcon name="i-lucide-refresh-cw" :class="['size-4 text-muted', loading && 'animate-spin']" />
        <span>Perbarui</span>
      </button>
    </header>

    <AlertToastBridge :error="errorMessage" />

    <div v-if="loading" class="ess-card px-5 py-14 text-center text-sm text-muted">
      Memuat data kontrak...
    </div>

    <template v-else-if="data">
      <!-- 3-Column Summary Strip -->
      <div class="ess-balance-strip">
        <div class="ess-balance-cell">
          <p class="ess-balance-value ess-balance-value--brand">{{ activeContracts.length }}</p>
          <p class="ess-balance-label">Kontrak Aktif</p>
        </div>
        <div class="ess-balance-cell">
          <p class="ess-balance-value">{{ historyContracts.length }}</p>
          <p class="ess-balance-label">Riwayat</p>
        </div>
        <div class="ess-balance-cell">
          <p class="ess-balance-value">{{ teamContracts.length }}</p>
          <p class="ess-balance-label">Kontrak Tim</p>
        </div>
      </div>

      <!-- Tab Chips -->
      <div class="flex flex-wrap gap-2">
        <button
          type="button"
          :class="['ess-chip', tab === 'mine' && 'ess-chip--active']"
          @click="tab = 'mine'"
        >
          Kontrak Saya
        </button>
        <button
          type="button"
          :class="['ess-chip', tab === 'team' && 'ess-chip--active']"
          @click="tab = 'team'"
        >
          Kontrak Tim ({{ teamContracts.length }})
        </button>
      </div>

      <!-- Tab: Kontrak Saya -->
      <div v-if="tab === 'mine'" class="space-y-6">
        <section>
          <h3 class="mb-3 text-sm font-bold text-highlighted">Kontrak Aktif</h3>
          <div v-if="activeContracts.length" class="space-y-3">
            <StaffContractCard
              v-for="contract in activeContracts"
              :key="contract.id"
              :contract="contract"
              :loading="preview.contractId === contract.id"
              featured
              @preview="openPreview"
            />
          </div>
          <div v-else class="ess-card px-5 py-10 text-center text-sm text-muted">
            Tidak ada kontrak aktif saat ini.
          </div>
        </section>

        <section>
          <h3 class="mb-3 text-sm font-bold text-highlighted">Riwayat Kontrak</h3>
          <div v-if="historyContracts.length" class="ess-grouped-list">
            <StaffContractCard
              v-for="contract in historyContracts"
              :key="contract.id"
              :contract="contract"
              :loading="preview.contractId === contract.id"
              @preview="openPreview"
            />
          </div>
          <div v-else class="ess-card px-5 py-10 text-center text-sm text-muted">
            Belum ada riwayat kontrak sebelumnya.
          </div>
        </section>
      </div>

      <!-- Tab: Kontrak Tim -->
      <div v-else>
        <h3 class="mb-3 text-sm font-bold text-highlighted">Kontrak Aktif Tim</h3>
        <div v-if="teamContracts.length" class="grid gap-3.5 lg:grid-cols-2">
          <article
            v-for="item in teamContracts"
            :key="item.employee.nik"
            class="ess-card p-4 sm:p-5"
          >
            <div class="flex items-start justify-between gap-3">
              <div class="flex min-w-0 items-center gap-3">
                <div
                  class="flex size-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                >
                  {{ employeeInitials(item.employee.name) }}
                </div>
                <div class="min-w-0">
                  <p class="truncate text-sm font-bold text-highlighted">
                    {{ item.employee.name }}
                  </p>
                  <p class="truncate text-xs text-muted">
                    {{ item.employee.nik }} · {{ item.employee.position || '-' }}
                  </p>
                </div>
              </div>
              <UBadge label="Aktif" color="success" variant="subtle" size="sm" />
            </div>

            <div class="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-default pt-3">
              <div>
                <p class="text-xs font-semibold text-highlighted">
                  {{ item.contract.contract_type }} (Kontrak ke-{{ item.contract.contract_number }})
                </p>
                <p class="mt-0.5 text-xs tabular-nums text-muted">
                  {{ formatDate(item.contract.start_date) }} - {{ formatDate(item.contract.end_date) }}
                  <span
                    v-if="item.contract.remaining_days !== null"
                    class="font-semibold text-emerald-700 dark:text-emerald-400"
                  >
                    · Sisa {{ item.contract.remaining_days }} hari
                  </span>
                </p>
              </div>

              <button
                v-if="item.contract.has_document"
                type="button"
                class="ess-secondary-btn !min-h-8 !px-3 !text-xs"
                :disabled="preview.contractId === item.contract.id"
                @click="openPreview(item.contract)"
              >
                <UIcon
                  :name="
                    preview.contractId === item.contract.id
                      ? 'i-lucide-loader-circle'
                      : 'i-lucide-file-text'
                  "
                  :class="[
                    'size-3.5 text-blue-700 dark:text-blue-400',
                    preview.contractId === item.contract.id && 'animate-spin',
                  ]"
                />
                <span>Lihat PDF</span>
              </button>
              <span v-else class="text-xs text-muted">Belum ada PDF</span>
            </div>
          </article>
        </div>
        <div v-else class="ess-card px-5 py-12 text-center text-sm text-muted">
          Belum ada kontrak aktif bawahan yang terdaftar.
        </div>
      </div>
    </template>

    <!-- PDF Preview Modal -->
    <div
      v-if="preview.open"
      class="ess-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Dokumen Kontrak"
      @click.self="closePreview"
    >
      <div class="ess-modal-panel !max-w-4xl">
        <div class="ess-modal-header">
          <div class="min-w-0">
            <h3 class="text-base font-bold text-highlighted">Dokumen Kontrak</h3>
            <p class="truncate text-xs text-muted">{{ preview.filename }}</p>
          </div>
          <UButton
            icon="i-lucide-x"
            color="neutral"
            variant="ghost"
            size="sm"
            aria-label="Tutup"
            @click="closePreview"
          />
        </div>
        <div class="h-[75vh] w-full overflow-y-auto bg-slate-100 p-4 dark:bg-slate-900">
          <VuePdfEmbed :source="preview.url" />
        </div>
      </div>
    </div>
  </section>
</template>
