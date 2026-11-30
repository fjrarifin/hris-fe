<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { createLeave, deleteLeave, getLeaves } from '../services/staffService'
import { askConfirmation } from '../utils/confirmDialog'
import { apiError, formatDate, statusColor, statusLabel } from '../utils/formatters'

const data = ref({ balance: {}, leave_types: {}, requests: [] })
const form = reactive({ leave_type: 'cuti_tahunan', start_date: '', end_date: '', reason: '' })
const loading = ref(true)
const saving = ref(false)
const formOpen = ref(false)
const message = ref('')
const errorMessage = ref('')

const balanceCards = computed(() => [
  { label: 'Tersedia', value: data.value.balance.available || 0, highlight: true },
  { label: 'Terpakai', value: data.value.balance.used || 0, highlight: false },
  { label: 'Total Hak', value: data.value.balance.total || 0, highlight: false },
])

const selectedLeaveLabel = computed(() => {
  return data.value.leave_types && data.value.leave_types[form.leave_type]
    ? data.value.leave_types[form.leave_type]
    : form.leave_type
})

const isNormatif = computed(() => {
  return String(selectedLeaveLabel.value || '')
    .toLowerCase()
    .includes('normatif')
})

async function load() {
  loading.value = true
  try {
    data.value = (await getLeaves()).data
  } catch (error) {
    errorMessage.value = apiError(error, 'Data cuti tidak dapat dimuat.')
  } finally {
    loading.value = false
  }
}

async function submit() {
  saving.value = true
  message.value = ''
  errorMessage.value = ''
  try {
    const response = await createLeave(form)
    message.value = response.data.message
    form.start_date = ''
    form.end_date = ''
    form.reason = ''
    formOpen.value = false
    await load()
  } catch (error) {
    errorMessage.value = apiError(error)
  } finally {
    saving.value = false
  }
}

async function remove(id) {
  if (
    !(await askConfirmation({
      title: 'Batalkan Pengajuan',
      message: 'Batalkan pengajuan cuti ini?',
      confirmLabel: 'Batalkan',
      color: 'error',
    }))
  )
    return
  try {
    message.value = (await deleteLeave(id)).data.message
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
        <h2 class="ess-title">Cuti</h2>
        <p class="ess-subtitle">Ajukan cuti maksimal 5 hari untuk satu pengajuan.</p>
      </div>
      <button type="button" class="ess-primary-btn" @click="formOpen = true">
        <UIcon name="i-lucide-plus" class="size-4" />
        <span>Ajukan Cuti</span>
      </button>
    </header>

    <AlertToastBridge :message="message" :error="errorMessage" />

    <!-- Balance Strip -->
    <div class="ess-balance-strip">
      <div v-for="card in balanceCards" :key="card.label" class="ess-balance-cell">
        <p :class="['ess-balance-value', card.highlight && 'ess-balance-value--brand']">
          {{ card.value }}
        </p>
        <p class="ess-balance-label">{{ card.label }}</p>
      </div>
    </div>

    <!-- History List (List-First) -->
    <div>
      <h3 class="mb-3 text-sm font-bold text-highlighted">Riwayat Pengajuan</h3>
      <div class="ess-grouped-list">
        <div v-if="loading" class="px-5 py-10 text-center text-sm text-muted">
          Memuat riwayat cuti...
        </div>
        <div v-else-if="!data.requests.length" class="px-5 py-10 text-center text-sm text-muted">
          Belum ada pengajuan cuti.
        </div>
        <article
          v-else
          v-for="item in data.requests"
          :key="item.id"
          class="ess-grouped-item flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"
        >
          <div class="min-w-0 space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <p class="text-sm font-semibold text-highlighted">
                {{ data.leave_types[item.leave_type] || item.leave_type }}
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
            <p class="text-xs font-medium text-muted">
              {{ formatDate(item.start_date) }} - {{ formatDate(item.end_date) }}
            </p>
            <p v-if="item.reason" class="text-sm text-toned">{{ item.reason }}</p>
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
      aria-label="Ajukan Cuti Baru"
      @click.self="formOpen = false"
    >
      <div class="ess-modal-panel">
        <div class="ess-modal-header">
          <div>
            <h3 class="text-base font-bold text-highlighted">Ajukan Cuti</h3>
            <p class="text-xs text-muted">Isi jenis cuti, periode tanggal, dan alasan pengajuan.</p>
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
          <label class="block text-sm font-medium text-toned">
            Jenis Cuti
            <select v-model="form.leave_type" class="ess-input mt-1.5">
              <option v-for="(label, value) in data.leave_types" :key="value" :value="value">
                {{ label }}
              </option>
            </select>
            <p
              v-if="isNormatif"
              class="mt-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800 dark:border-blue-800/50 dark:bg-blue-950/40 dark:text-blue-200"
            >
              Cuti normatif adalah cuti khusus (mis. meninggal keluarga dekat, cuti melahirkan) di
              luar hak cuti tahunan.
            </p>
          </label>

          <div class="grid gap-4 sm:grid-cols-2">
            <label class="block text-sm font-medium text-toned">
              Tanggal Mulai
              <input v-model="form.start_date" type="date" class="ess-input mt-1.5" required />
            </label>
            <label class="block text-sm font-medium text-toned">
              Tanggal Selesai
              <input v-model="form.end_date" type="date" class="ess-input mt-1.5" required />
            </label>
          </div>

          <label class="block text-sm font-medium text-toned">
            Alasan
            <textarea
              v-model="form.reason"
              rows="3"
              placeholder="Tuliskan alasan cuti Anda"
              class="ess-input mt-1.5"
              required
            ></textarea>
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
  </section>
</template>
