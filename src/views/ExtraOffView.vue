<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { createExtraOff, deleteExtraOff, getExtraOffs } from '../services/staffService'
import { askConfirmation } from '../utils/confirmDialog'
import { apiError, formatDate, statusColor, statusLabel } from '../utils/formatters'

const data = ref({ balance: 0, sources: [], expired_sources: [], requests: [] })
const form = reactive({
  source_id: null,
  source_period_start: '',
  source_period_end: '',
  claim_date: '',
})
const loading = ref(true)
const saving = ref(false)
const formOpen = ref(false)
const message = ref('')
const errorMessage = ref('')

const balanceStrip = computed(() => [
  { label: 'Saldo EO Tersedia', value: data.value.balance || 0, highlight: true },
  { label: 'Total Pengajuan', value: data.value.requests?.length || 0, highlight: false },
  { label: 'Hangus / Expired', value: data.value.expired_sources?.length || 0, highlight: false },
])

async function load() {
  loading.value = true
  try {
    data.value = (await getExtraOffs()).data
  } catch (error) {
    errorMessage.value = apiError(error, 'Data Extra Off tidak dapat dimuat.')
  } finally {
    loading.value = false
  }
}

function chooseSource(value) {
  const [start, end, id] = value.split('|')
  form.source_id = id ? Number(id) : null
  form.source_period_start = start || ''
  form.source_period_end = end || ''
}

async function submit() {
  saving.value = true
  message.value = ''
  errorMessage.value = ''
  try {
    message.value = (await createExtraOff(form)).data.message
    form.source_id = null
    form.source_period_start = ''
    form.source_period_end = ''
    form.claim_date = ''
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
      message: 'Batalkan pengajuan Extra Off ini?',
      confirmLabel: 'Batalkan',
      color: 'error',
    }))
  )
    return
  try {
    message.value = (await deleteExtraOff(id)).data.message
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
        <h2 class="ess-title">Extra Off</h2>
        <p class="ess-subtitle">
          Ajukan Extra Off dari kelebihan hari masuk periode payroll (berlaku 3 bulan) atau konversi
          PH.
        </p>
      </div>
      <button type="button" class="ess-primary-btn" @click="formOpen = true">
        <UIcon name="i-lucide-plus" class="size-4" />
        <span>Ajukan Extra Off</span>
      </button>
    </header>

    <AlertToastBridge :message="message" :error="errorMessage" />

    <!-- Balance Strip -->
    <div class="ess-balance-strip">
      <div v-for="card in balanceStrip" :key="card.label" class="ess-balance-cell">
        <p :class="['ess-balance-value', card.highlight && 'ess-balance-value--brand']">
          {{ card.value }}
        </p>
        <p class="ess-balance-label">{{ card.label }}</p>
      </div>
    </div>

    <!-- History List -->
    <div>
      <h3 class="mb-3 text-sm font-bold text-highlighted">Riwayat Pengajuan Extra Off</h3>
      <div class="ess-grouped-list">
        <div v-if="loading" class="px-5 py-10 text-center text-sm text-muted">
          Memuat riwayat...
        </div>
        <div v-else-if="!data.requests.length" class="px-5 py-10 text-center text-sm text-muted">
          Belum ada pengajuan Extra Off.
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
                Periode {{ formatDate(item.source_period_start) }} -
                {{ formatDate(item.source_period_end) }}
              </p>
              <UBadge
                :color="statusColor(item.status)"
                variant="subtle"
                size="sm"
                :label="statusLabel(item.status)"
              />
            </div>
            <p class="text-xs font-medium text-muted">
              Tanggal pengambilan: {{ formatDate(item.claim_date) }}
            </p>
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

    <!-- Expired Sources -->
    <div v-if="data.expired_sources?.length">
      <h3 class="mb-2 text-sm font-bold text-highlighted">EO Kedaluwarsa / Hangus</h3>
      <p class="mb-3 text-xs text-muted">
        Saldo Extra Off yang melewati batas kedaluwarsa dan tidak digunakan sehingga hangus otomatis.
      </p>
      <div class="ess-grouped-list">
        <article
          v-for="source in data.expired_sources"
          :key="`exp-${source.source_id}-${source.source_period_start}`"
          class="ess-grouped-item flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <p class="text-sm font-semibold text-highlighted">{{ source.label }}</p>
            <p class="text-xs text-muted">
              Sisa hangus: {{ source.expired_days }} hari · Berlaku s/d
              {{ formatDate(source.expired_at) }}
            </p>
          </div>
          <UBadge color="error" variant="subtle" size="sm" label="Kedaluwarsa / Hangus" />
        </article>
      </div>
    </div>

    <!-- Form Modal -->
    <div
      v-if="formOpen"
      class="ess-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Ajukan Extra Off"
      @click.self="formOpen = false"
    >
      <div class="ess-modal-panel">
        <div class="ess-modal-header">
          <div>
            <h3 class="text-base font-bold text-highlighted">Ajukan Extra Off</h3>
            <p class="text-xs text-muted">Pilih sumber saldo EO dan tanggal pengambilannya.</p>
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
            Sumber Saldo EO
            <select
              class="ess-input mt-1.5"
              required
              :value="
                form.source_period_start && form.source_period_end
                  ? `${form.source_period_start}|${form.source_period_end}|${form.source_id}`
                  : ''
              "
              @change="chooseSource($event.target.value)"
            >
              <option disabled value="">Pilih Periode Payroll</option>
              <option
                v-for="source in data.sources"
                :key="`${source.source_period_start}|${source.source_period_end}|${source.source_id}`"
                :value="`${source.source_period_start}|${source.source_period_end}|${source.source_id}`"
              >
                {{ source.label }} - sisa {{ source.remaining_days }} hari (Exp:
                {{ formatDate(source.expired_at) }})
              </option>
            </select>
          </label>

          <label class="block text-sm font-medium text-toned">
            Tanggal Pengambilan
            <input v-model="form.claim_date" type="date" class="ess-input mt-1.5" required />
          </label>

          <div class="flex justify-end gap-2 pt-2">
            <button type="button" class="ess-secondary-btn" @click="formOpen = false">Batal</button>
            <button type="submit" class="ess-primary-btn" :disabled="saving">
              <UIcon v-if="saving" name="i-lucide-loader-circle" class="size-4 animate-spin" />
              <span>{{ saving ? 'Mengirim...' : 'Kirim Pengajuan EO' }}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  </section>
</template>
