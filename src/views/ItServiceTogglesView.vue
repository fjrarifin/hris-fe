<script setup>
import { onMounted, ref } from 'vue'
import { apiError } from '../utils/formatters'
import { getItServiceToggles, updateItServiceToggle } from '../services/navigationService'

const loading = ref(false)
const savingId = ref(null)
const records = ref([])
const errorMessage = ref('')
const successMessage = ref('')

function clearMessages() {
  errorMessage.value = ''
  successMessage.value = ''
}

async function loadServiceToggles() {
  loading.value = true
  clearMessages()

  try {
    const { data } = await getItServiceToggles()
    records.value = data.data || []
  } catch (error) {
    errorMessage.value = apiError(error, 'Daftar layanan tidak dapat dimuat.')
  } finally {
    loading.value = false
  }
}

async function toggleService(toggle, value) {
  clearMessages()
  savingId.value = toggle.id

  try {
    const { data } = await updateItServiceToggle(toggle.id, {
      is_enabled: value,
    })
    toggle.is_enabled = data.data.is_enabled
    successMessage.value = data.message || 'Perubahan status layanan tersimpan.'
  } catch (error) {
    errorMessage.value = apiError(error, 'Perubahan status layanan gagal disimpan.')
  } finally {
    savingId.value = null
  }
}

onMounted(loadServiceToggles)
</script>

<template>
  <section class="ess-page space-y-5">
    <header class="ess-header">
      <div>
        <h2 class="ess-title">Layanan Terjadwal</h2>
        <p class="ess-subtitle">
          Aktifkan atau nonaktifkan perintah scheduler otomatis untuk notifikasi dan sinkronisasi.
        </p>
      </div>
      <button type="button" class="ess-secondary-btn" :disabled="loading" @click="loadServiceToggles">
        <UIcon name="i-lucide-refresh-cw" :class="['size-4 text-muted', loading && 'animate-spin']" />
        <span>Perbarui</span>
      </button>
    </header>

    <AlertToastBridge :error="errorMessage" :message="successMessage" />

    <div class="ess-grouped-list">
      <div class="border-b border-default px-5 py-4">
        <h3 class="text-sm font-bold text-highlighted">Daftar Layanan Scheduler</h3>
        <p class="text-xs text-muted">Klik status untuk mengubah keadaan layanan secara langsung.</p>
      </div>

      <div v-if="loading" class="px-5 py-12 text-center text-sm text-muted">
        Memuat layanan...
      </div>
      <div v-else-if="!records.length" class="px-5 py-12 text-center text-sm text-muted">
        Tidak ada layanan terjadwal yang tersedia.
      </div>
      <article
        v-else
        v-for="toggle in records"
        :key="toggle.id"
        class="ess-grouped-item flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div class="min-w-0 space-y-1">
          <div class="flex flex-wrap items-center gap-2">
            <p class="text-sm font-bold text-highlighted">{{ toggle.label }}</p>
            <code class="rounded-md bg-elevated px-2 py-0.5 text-xs text-muted">
              {{ toggle.key }}
            </code>
          </div>
          <p class="text-sm text-muted">{{ toggle.description || '-' }}</p>
        </div>

        <button
          type="button"
          :disabled="savingId === toggle.id"
          :class="[
            'inline-flex min-h-9 shrink-0 items-center gap-2 self-start rounded-full px-3.5 text-xs font-semibold transition sm:self-center',
            toggle.is_enabled
              ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800/60'
              : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700',
          ]"
          @click="toggleService(toggle, !toggle.is_enabled)"
        >
          <span
            :class="[
              'size-2 rounded-full',
              toggle.is_enabled ? 'bg-emerald-500' : 'bg-slate-400',
            ]"
          />
          <span>{{ toggle.is_enabled ? 'Aktif' : 'Nonaktif' }}</span>
        </button>
      </article>
    </div>
  </section>
</template>
