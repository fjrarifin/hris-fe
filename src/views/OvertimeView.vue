<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { createOvertime, deleteOvertime, getOvertime } from '../services/staffService'
import { askConfirmation } from '../utils/confirmDialog'
import { apiError, formatDate, statusColor, statusLabel } from '../utils/formatters'

const data = ref({ subordinates: [], requests: [] })
const form = reactive({ employee_niks: [], date: '', start_time: '', end_time: '', reason: '' })
const loading = ref(true)
const saving = ref(false)
const formOpen = ref(false)
const message = ref('')
const errorMessage = ref('')

const summaryStats = computed(() => {
  const total = data.value.requests?.length || 0
  const pending = (data.value.requests || []).filter((r) => r.status === 'pending').length
  const approved = (data.value.requests || []).filter((r) => r.status === 'approved').length
  return [
    { label: 'Disetujui', value: approved, highlight: true },
    { label: 'Menunggu', value: pending, highlight: false },
    { label: 'Total Pengajuan', value: total, highlight: false },
  ]
})

async function load() {
  loading.value = true
  try {
    data.value = (await getOvertime()).data
  } catch (error) {
    errorMessage.value = apiError(error, 'Data lembur tidak dapat dimuat.')
  } finally {
    loading.value = false
  }
}

async function submit() {
  saving.value = true
  message.value = ''
  errorMessage.value = ''
  try {
    message.value = (await createOvertime(form)).data.message
    form.employee_niks = []
    form.date = ''
    form.start_time = ''
    form.end_time = ''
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
      message: 'Batalkan pengajuan lembur ini?',
      confirmLabel: 'Batalkan',
      color: 'error',
    }))
  )
    return
  try {
    message.value = (await deleteOvertime(id)).data.message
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
        <h2 class="ess-title">Pengajuan Lembur Tim</h2>
        <p class="ess-subtitle">Ajukan lembur untuk bawahan langsung dengan durasi 1 sampai 4 jam.</p>
      </div>
      <button
        type="button"
        class="ess-primary-btn"
        :disabled="!data.subordinates.length && !loading"
        @click="formOpen = true"
      >
        <UIcon name="i-lucide-plus" class="size-4" />
        <span>Ajukan Lembur</span>
      </button>
    </header>

    <AlertToastBridge :message="message" :error="errorMessage" />

    <UAlert
      v-if="!data.subordinates.length && !loading"
      color="info"
      variant="subtle"
      description="Anda belum memiliki bawahan langsung untuk diajukan lembur."
    />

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
      <h3 class="mb-3 text-sm font-bold text-highlighted">Riwayat Pengajuan Lembur</h3>
      <div class="ess-grouped-list">
        <div v-if="loading" class="px-5 py-10 text-center text-sm text-muted">
          Memuat riwayat...
        </div>
        <div v-else-if="!data.requests.length" class="px-5 py-10 text-center text-sm text-muted">
          Belum ada pengajuan lembur.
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
                {{ item.user?.karyawan?.nama_karyawan || item.user?.name }}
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
              {{ formatDate(item.date) }} · {{ item.start_time }} - {{ item.end_time }}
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
      aria-label="Ajukan Lembur Tim"
      @click.self="formOpen = false"
    >
      <div class="ess-modal-panel">
        <div class="ess-modal-header">
          <div>
            <h3 class="text-base font-bold text-highlighted">Ajukan Lembur</h3>
            <p class="text-xs text-muted">Pilih karyawan bawahan dan rentang jam lembur (1-4 jam).</p>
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
          <fieldset class="rounded-xl border border-default bg-elevated/50 p-3.5">
            <legend class="px-1 text-xs font-semibold text-muted">
              Pilih Karyawan ({{ form.employee_niks.length }} dipilih)
            </legend>
            <div class="mt-1 grid max-h-48 gap-2 overflow-y-auto sm:grid-cols-2">
              <label
                v-for="employee in data.subordinates"
                :key="employee.nik"
                class="flex cursor-pointer items-center gap-2.5 rounded-lg border border-default bg-default px-3 py-2 text-sm text-highlighted transition hover:border-blue-500/50"
              >
                <input
                  v-model="form.employee_niks"
                  type="checkbox"
                  :value="employee.nik"
                  class="size-4 shrink-0 rounded border-slate-300 text-blue-700"
                />
                <span class="truncate">{{ employee.nama_karyawan }} ({{ employee.nik }})</span>
              </label>
            </div>
          </fieldset>

          <label class="block text-sm font-medium text-toned">
            Tanggal
            <input v-model="form.date" type="date" class="ess-input mt-1.5" required />
          </label>

          <div class="grid gap-4 sm:grid-cols-2">
            <label class="block text-sm font-medium text-toned">
              Jam Mulai
              <input v-model="form.start_time" type="time" class="ess-input mt-1.5" required />
            </label>
            <label class="block text-sm font-medium text-toned">
              Jam Selesai
              <input v-model="form.end_time" type="time" class="ess-input mt-1.5" required />
            </label>
          </div>

          <label class="block text-sm font-medium text-toned">
            Alasan Lembur
            <textarea
              v-model="form.reason"
              rows="2"
              placeholder="Tuliskan pekerjaan atau alasan lembur"
              class="ess-input mt-1.5"
              required
            ></textarea>
          </label>

          <div class="flex justify-end gap-2 pt-2">
            <button type="button" class="ess-secondary-btn" @click="formOpen = false">Batal</button>
            <button
              type="submit"
              class="ess-primary-btn"
              :disabled="saving || !form.employee_niks.length"
            >
              <UIcon v-if="saving" name="i-lucide-loader-circle" class="size-4 animate-spin" />
              <span>{{ saving ? 'Mengirim...' : 'Kirim ke HR' }}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  </section>
</template>
