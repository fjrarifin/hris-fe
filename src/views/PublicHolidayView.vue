<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import {
  createPublicHoliday,
  deletePublicHoliday,
  getPublicHolidays,
} from '../services/staffService'
import { askConfirmation } from '../utils/confirmDialog'
import { apiError, formatDate, statusColor, statusLabel } from '../utils/formatters'

const data = ref({ balance: 0, holidays: [], expired_holidays: [], requests: [] })
const form = reactive({ public_holiday_id: '', claim_date: '' })
const selectedHoliday = computed(
  () =>
    data.value.holidays.find((holiday) => String(holiday.id) === String(form.public_holiday_id)) ||
    null,
)
const loading = ref(true)
const saving = ref(false)
const formOpen = ref(false)
const message = ref('')
const errorMessage = ref('')

const balanceStrip = computed(() => [
  { label: 'Saldo PH Tersedia', value: data.value.balance || 0, highlight: true },
  { label: 'Total Pengajuan', value: data.value.requests?.length || 0, highlight: false },
  { label: 'Hangus / Expired', value: data.value.expired_holidays?.length || 0, highlight: false },
])

async function load() {
  loading.value = true
  try {
    data.value = (await getPublicHolidays()).data
  } catch (error) {
    errorMessage.value = apiError(error, 'Data Public Holiday tidak dapat dimuat.')
  } finally {
    loading.value = false
  }
}

async function submit() {
  saving.value = true
  message.value = ''
  errorMessage.value = ''
  try {
    message.value = (await createPublicHoliday(form)).data.message
    form.public_holiday_id = ''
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
      message: 'Batalkan pengajuan Public Holiday ini?',
      confirmLabel: 'Batalkan',
      color: 'error',
    }))
  )
    return
  try {
    message.value = (await deletePublicHoliday(id)).data.message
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
        <h2 class="ess-title">Public Holiday</h2>
        <p class="ess-subtitle">
          PH berlaku 3 bulan kalender dan wajib digunakan paling lambat pada tanggal kedaluwarsa.
        </p>
      </div>
      <button type="button" class="ess-primary-btn" @click="formOpen = true">
        <UIcon name="i-lucide-plus" class="size-4" />
        <span>Ajukan PH</span>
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
      <h3 class="mb-3 text-sm font-bold text-highlighted">Riwayat Pengajuan PH</h3>
      <div class="ess-grouped-list">
        <div v-if="loading" class="px-5 py-10 text-center text-sm text-muted">
          Memuat riwayat...
        </div>
        <div v-else-if="!data.requests.length" class="px-5 py-10 text-center text-sm text-muted">
          Belum ada pengajuan Public Holiday.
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
                {{ item.holiday?.name || 'Public Holiday' }}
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
              Tanggal pengambilan: {{ formatDate(item.claim_date) }}
            </p>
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

    <!-- Expired Holidays -->
    <div v-if="data.expired_holidays?.length">
      <h3 class="mb-2 text-sm font-bold text-highlighted">PH Kedaluwarsa / Hangus</h3>
      <p class="mb-3 text-xs text-muted">
        Hak Public Holiday yang melewati tanggal kedaluwarsa dan tidak digunakan sehingga hangus otomatis.
      </p>
      <div class="ess-grouped-list">
        <article
          v-for="holiday in data.expired_holidays"
          :key="holiday.id"
          class="ess-grouped-item flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <p class="text-sm font-semibold text-highlighted">{{ holiday.name }}</p>
            <p class="text-xs text-muted">
              Hari libur: {{ formatDate(holiday.holiday_date) }} · Berlaku s/d
              {{ formatDate(holiday.expired_at) }}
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
      aria-label="Ajukan Public Holiday"
      @click.self="formOpen = false"
    >
      <div class="ess-modal-panel">
        <div class="ess-modal-header">
          <div>
            <h3 class="text-base font-bold text-highlighted">Ajukan Public Holiday</h3>
            <p class="text-xs text-muted">Pilih hak PH yang tersedia dan tanggal pengambilannya.</p>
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
            Hari Libur
            <select v-model="form.public_holiday_id" class="ess-input mt-1.5" required>
              <option disabled value="">Pilih Public Holiday</option>
              <option v-for="holiday in data.holidays" :key="holiday.id" :value="holiday.id">
                {{ holiday.name }} - {{ formatDate(holiday.holiday_date)
                }}{{
                  holiday.expired_at ? ` (Berlaku s/d ${formatDate(holiday.expired_at)})` : ''
                }}
              </option>
            </select>
          </label>

          <label class="block text-sm font-medium text-toned">
            Tanggal Pengambilan
            <input
              v-model="form.claim_date"
              type="date"
              :max="selectedHoliday?.expired_at || undefined"
              class="ess-input mt-1.5"
              required
            />
            <span
              v-if="selectedHoliday?.expired_at"
              class="mt-1.5 block text-xs font-medium text-amber-700 dark:text-amber-400"
            >
              Wajib digunakan paling lambat {{ formatDate(selectedHoliday.expired_at) }} (hangus
              mulai hari berikutnya).
            </span>
          </label>

          <div class="flex justify-end gap-2 pt-2">
            <button type="button" class="ess-secondary-btn" @click="formOpen = false">Batal</button>
            <button type="submit" class="ess-primary-btn" :disabled="saving">
              <UIcon v-if="saving" name="i-lucide-loader-circle" class="size-4 animate-spin" />
              <span>{{ saving ? 'Mengirim...' : 'Kirim Pengajuan PH' }}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  </section>
</template>
