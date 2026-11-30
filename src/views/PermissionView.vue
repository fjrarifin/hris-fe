<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { createPermission, deletePermission, getPermissions } from '../services/staffService'
import { askConfirmation } from '../utils/confirmDialog'
import { apiError, formatDate, statusColor, statusLabel } from '../utils/formatters'

const requests = ref([])
const form = reactive({ type: 'izin', start_date: '', end_date: '', reason: '', document: null })
const loading = ref(true)
const saving = ref(false)
const formOpen = ref(false)
const message = ref('')
const errorMessage = ref('')
const todayDate = new Date().toISOString().slice(0, 10)

const documentPreview = reactive({
  open: false,
  title: '',
  url: '',
  loading: false,
  error: false,
})

const isImageDocument = computed(() => {
  if (!documentPreview.url) return false
  const urlWithoutQuery = documentPreview.url.split('?')[0]
  const ext = urlWithoutQuery.split('.').pop()?.toLowerCase()
  return ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(ext)
})

const summaryStats = computed(() => {
  const total = requests.value.length
  const pending = requests.value.filter((r) => r.status === 'pending').length
  const approved = requests.value.filter((r) => r.status === 'approved').length
  return [
    { label: 'Disetujui', value: approved, highlight: true },
    { label: 'Menunggu', value: pending, highlight: false },
    { label: 'Total Pengajuan', value: total, highlight: false },
  ]
})

function openDocumentPreview(item) {
  documentPreview.open = true
  documentPreview.title = `Dokumen ${item.type === 'sakit' ? 'Surat Sakit' : 'Izin'}`
  let url = item.document_url || ''
  if (url.includes('hr.hompimplay.id/storage/')) {
    url = url.replace('hr.hompimplay.id/storage/', 'api-hr.hompimplay.id/storage/')
  }
  documentPreview.url = url
  documentPreview.loading = true
  documentPreview.error = false
}

function closeDocumentPreview() {
  documentPreview.open = false
  documentPreview.title = ''
  documentPreview.url = ''
  documentPreview.loading = false
  documentPreview.error = false
}

async function load() {
  loading.value = true
  try {
    requests.value = (await getPermissions()).data.requests
  } catch (error) {
    errorMessage.value = apiError(error, 'Data izin tidak dapat dimuat.')
  } finally {
    loading.value = false
  }
}

function selectDocument(event) {
  form.document = event.target.files[0] || null
}

async function submit() {
  const payload = new FormData()
  payload.append('type', form.type)
  payload.append('start_date', form.start_date)
  payload.append('end_date', form.end_date || form.start_date)
  payload.append('reason', form.reason)
  if (form.document) payload.append('document', form.document)

  saving.value = true
  message.value = ''
  errorMessage.value = ''
  try {
    message.value = (await createPermission(payload)).data.message
    form.start_date = ''
    form.end_date = ''
    form.reason = ''
    form.document = null
    formOpen.value = false
    await load()
  } catch (error) {
    errorMessage.value = apiError(error)
  } finally {
    saving.value = false
  }
}

function permissionDateLabel(item) {
  const start = formatDate(item.start_date || item.date)
  const endValue = item.end_date || item.date
  const end = formatDate(endValue)

  return endValue && endValue !== (item.start_date || item.date) ? `${start} - ${end}` : start
}

async function remove(id) {
  if (
    !(await askConfirmation({
      title: 'Batalkan Pengajuan',
      message: 'Batalkan pengajuan izin/sakit ini?',
      confirmLabel: 'Batalkan',
      color: 'error',
    }))
  )
    return
  try {
    message.value = (await deletePermission(id)).data.message
    await load()
  } catch (error) {
    errorMessage.value = apiError(error)
  }
}

onMounted(load)
</script>

<template>
  <section class="ess-page space-y-5">
    <header class="ess-header">
      <div>
        <h2 class="ess-title">Izin / Sakit</h2>
        <p class="ess-subtitle">Ajukan izin atau sakit kepada atasan langsung Anda.</p>
      </div>
      <button type="button" class="ess-primary-btn" @click="formOpen = true">
        <UIcon name="i-lucide-plus" class="size-4" />
        <span>Ajukan Izin / Sakit</span>
      </button>
    </header>

    <AlertToastBridge :message="message" :error="errorMessage" />

    <!-- Summary Strip -->
    <div class="ess-balance-strip">
      <div v-for="card in summaryStats" :key="card.label" class="ess-balance-cell">
        <p :class="['ess-balance-value', card.highlight && 'ess-balance-value--brand']">
          {{ card.value }}
        </p>
        <p class="ess-balance-label">{{ card.label }}</p>
      </div>
    </div>

    <!-- History List -->
    <div>
      <h3 class="mb-3 text-sm font-bold text-highlighted">Riwayat Izin / Sakit</h3>
      <div class="ess-grouped-list">
        <div v-if="loading" class="px-5 py-10 text-center text-sm text-muted">
          Memuat riwayat...
        </div>
        <div v-else-if="!requests.length" class="px-5 py-10 text-center text-sm text-muted">
          Belum ada pengajuan izin atau sakit.
        </div>
        <article
          v-else
          v-for="item in requests"
          :key="item.id"
          class="ess-grouped-item flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"
        >
          <div class="min-w-0 space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <p class="text-sm font-semibold text-highlighted">
                {{ item.type === 'sakit' ? 'Sakit' : 'Izin' }}
              </p>
              <UBadge
                :color="statusColor(item.status)"
                variant="subtle"
                size="sm"
                :label="
                  item.status === 'pending' && item.pending_with
                    ? `Menunggu ${item.pending_with}`
                    : statusLabel(item.status)
                "
              />
            </div>
            <p class="text-xs font-medium text-muted">{{ permissionDateLabel(item) }}</p>
            <p v-if="item.reason" class="text-sm text-toned">{{ item.reason }}</p>
            <div v-if="item.document_url" class="pt-1">
              <button
                type="button"
                class="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
                @click="openDocumentPreview(item)"
              >
                <UIcon name="i-lucide-file-text" class="size-3.5" />
                Lihat lampiran dokumen
              </button>
            </div>
            <div
              v-if="item.status === 'rejected'"
              class="space-y-0.5 pt-1 text-xs font-medium text-rose-600 dark:text-rose-400"
            >
              <p v-if="item.rejected_by_name">
                Ditolak oleh: <span class="font-semibold">{{ item.rejected_by_name }}</span>
              </p>
              <p v-if="item.reject_reason" class="italic">Alasan: {{ item.reject_reason }}</p>
            </div>
          </div>

          <div v-if="item.status === 'pending'" class="shrink-0">
            <UButton
              color="error"
              variant="soft"
              size="xs"
              label="Batalkan"
              @click="remove(item.id)"
            />
          </div>
        </article>
      </div>
    </div>

    <!-- Form Modal -->
    <div
      v-if="formOpen"
      class="ess-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Ajukan Izin atau Sakit"
      @click.self="formOpen = false"
    >
      <div class="ess-modal-panel">
        <div class="ess-modal-header">
          <div>
            <h3 class="text-base font-bold text-highlighted">Ajukan Izin / Sakit</h3>
            <p class="text-xs text-muted">Pilih jenis pengajuan dan lengkapi tanggal serta bukti.</p>
          </div>
          <UButton
            color="neutral"
            variant="ghost"
            icon="i-lucide-x"
            size="sm"
            aria-label="Tutup"
            @click="formOpen = false"
          />
        </div>

        <form class="ess-modal-body space-y-4" @submit.prevent="submit">
          <div class="grid grid-cols-2 gap-2 rounded-xl border border-default bg-elevated p-1">
            <button
              type="button"
              :class="[
                'rounded-lg py-2 text-sm font-semibold transition',
                form.type === 'izin'
                  ? 'bg-blue-700 text-white shadow-xs'
                  : 'text-muted hover:text-highlighted',
              ]"
              @click="form.type = 'izin'"
            >
              Izin
            </button>
            <button
              type="button"
              :class="[
                'rounded-lg py-2 text-sm font-semibold transition',
                form.type === 'sakit'
                  ? 'bg-blue-700 text-white shadow-xs'
                  : 'text-muted hover:text-highlighted',
              ]"
              @click="form.type = 'sakit'"
            >
              Sakit
            </button>
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <label class="block text-sm font-medium text-toned">
              Dari Tanggal
              <input
                v-model="form.start_date"
                type="date"
                :min="form.type === 'izin' ? todayDate : null"
                class="ess-input mt-1.5"
                required
              />
            </label>
            <label class="block text-sm font-medium text-toned">
              Sampai Tanggal
              <input
                v-model="form.end_date"
                type="date"
                :min="form.start_date || (form.type === 'izin' ? todayDate : null)"
                class="ess-input mt-1.5"
                required
              />
            </label>
          </div>

          <label v-if="form.type === 'izin'" class="block text-sm font-medium text-toned">
            Alasan
            <textarea
              v-model="form.reason"
              rows="3"
              placeholder="Tuliskan alasan izin Anda"
              class="ess-input mt-1.5"
              required
            ></textarea>
          </label>
          <label v-else class="block text-sm font-medium text-toned">
            Surat Sakit (PDF / JPG / PNG)
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              class="ess-input mt-1.5"
              required
              @change="selectDocument"
            />
          </label>

          <div class="flex justify-end gap-2 pt-2">
            <button type="button" class="ess-secondary-btn" @click="formOpen = false">Batal</button>
            <button type="submit" class="ess-primary-btn" :disabled="saving">
              <UIcon v-if="saving" name="i-lucide-loader-circle" class="size-4 animate-spin" />
              <span>{{ saving ? 'Mengirim...' : 'Kirim Pengajuan' }}</span>
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Document Preview Modal -->
    <div
      v-if="documentPreview.open"
      class="ess-modal-backdrop"
      role="dialog"
      aria-modal="true"
      :aria-label="documentPreview.title"
      @click.self="closeDocumentPreview"
    >
      <div class="ess-modal-panel !max-w-4xl">
        <div class="ess-modal-header">
          <div>
            <h3 class="text-base font-bold text-highlighted">{{ documentPreview.title }}</h3>
            <p class="text-xs text-muted">Pratinjau berkas dokumen pengajuan.</p>
          </div>
          <div class="flex items-center gap-2">
            <a
              :href="documentPreview.url"
              target="_blank"
              rel="noopener"
              class="ess-secondary-btn !min-h-8 !px-3 !text-xs"
            >
              <UIcon name="i-lucide-external-link" class="size-3.5" />
              Tab Baru
            </a>
            <UButton
              color="neutral"
              variant="ghost"
              icon="i-lucide-x"
              size="sm"
              aria-label="Tutup"
              @click="closeDocumentPreview"
            />
          </div>
        </div>

        <div class="relative flex h-[70vh] w-full items-center justify-center overflow-auto bg-slate-950/90 p-3">
          <div
            v-if="documentPreview.loading"
            class="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-slate-950/60 text-slate-200"
          >
            <UIcon name="i-lucide-loader-2" class="size-7 animate-spin text-blue-400" />
            <span class="text-xs">Memuat pratinjau berkas...</span>
          </div>

          <div
            v-if="documentPreview.error"
            class="flex max-w-md flex-col items-center justify-center space-y-3 p-6 text-center text-slate-300"
          >
            <UIcon name="i-lucide-alert-triangle" class="size-10 text-amber-400" />
            <div>
              <p class="text-sm font-semibold text-white">Pratinjau tidak dapat dimuat langsung</p>
              <p class="mt-1 text-xs text-slate-400">
                Berkas tidak ditemukan atau format tidak didukung pratinjau browser.
              </p>
            </div>
            <a
              :href="documentPreview.url"
              target="_blank"
              rel="noopener"
              class="ess-primary-btn !min-h-9 !text-xs"
            >
              <UIcon name="i-lucide-external-link" class="size-3.5" />
              Buka / Unduh Berkas
            </a>
          </div>

          <template v-else>
            <img
              v-if="isImageDocument"
              :src="documentPreview.url"
              :alt="documentPreview.title"
              class="max-h-full max-w-full rounded object-contain shadow-lg"
              @load="documentPreview.loading = false"
              @error="documentPreview.error = true; documentPreview.loading = false"
            />
            <iframe
              v-else
              :src="documentPreview.url"
              class="size-full rounded border-0 bg-white"
              title="Pratinjau Dokumen"
              @load="documentPreview.loading = false"
              @error="documentPreview.error = true; documentPreview.loading = false"
            ></iframe>
          </template>
        </div>
      </div>
    </div>
  </section>
</template>
