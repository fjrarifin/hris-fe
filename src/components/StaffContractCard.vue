<script setup>
import { formatDate } from '../utils/formatters'

defineProps({
  contract: { type: Object, required: true },
  loading: Boolean,
  featured: Boolean,
})

defineEmits(['preview'])

function stateLabel(state) {
  if (state === 'active') return 'Aktif'
  if (state === 'upcoming') return 'Akan Datang'
  return 'Selesai'
}

function stateColor(state) {
  if (state === 'active') return 'success'
  if (state === 'upcoming') return 'info'
  return 'neutral'
}
</script>

<template>
  <article
    :class="[
      featured
        ? 'ess-card p-4 sm:p-5'
        : 'ess-grouped-item',
    ]"
  >
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-2">
          <h3 class="text-sm font-bold text-highlighted sm:text-base">
            {{ contract.contract_type }}
          </h3>
          <UBadge
            :label="stateLabel(contract.state)"
            :color="stateColor(contract.state)"
            variant="subtle"
            size="sm"
          />
        </div>
        <p class="mt-0.5 text-xs text-muted">Kontrak ke-{{ contract.contract_number }}</p>
      </div>

      <button
        v-if="contract.has_document"
        type="button"
        class="ess-secondary-btn !min-h-8 !px-3 !text-xs"
        :disabled="loading"
        @click="$emit('preview', contract)"
      >
        <UIcon
          :name="loading ? 'i-lucide-loader-circle' : 'i-lucide-file-text'"
          :class="['size-3.5 text-blue-700 dark:text-blue-400', loading && 'animate-spin']"
        />
        <span>{{ loading ? 'Memuat...' : 'Lihat PDF' }}</span>
      </button>
      <span v-else class="text-xs text-muted">Dokumen belum tersedia</span>
    </div>

    <dl
      class="mt-4 grid grid-cols-3 divide-x divide-default border-t border-default pt-3 text-xs sm:text-sm"
    >
      <div class="pr-3">
        <dt class="text-[11px] font-medium text-muted">Mulai</dt>
        <dd class="mt-0.5 font-semibold tabular-nums text-highlighted">
          {{ formatDate(contract.start_date) }}
        </dd>
      </div>
      <div class="px-3">
        <dt class="text-[11px] font-medium text-muted">Berakhir</dt>
        <dd class="mt-0.5 font-semibold tabular-nums text-highlighted">
          {{ formatDate(contract.end_date) }}
        </dd>
      </div>
      <div class="pl-3">
        <dt class="text-[11px] font-medium text-muted">Sisa Masa</dt>
        <dd
          v-if="contract.state === 'active' && contract.remaining_days !== null"
          class="mt-0.5 font-bold tabular-nums text-emerald-700 dark:text-emerald-400"
        >
          {{ contract.remaining_days }} hari
        </dd>
        <dd v-else class="mt-0.5 font-semibold text-muted">Selesai</dd>
      </div>
    </dl>

    <p v-if="contract.description" class="mt-3 text-xs leading-relaxed text-toned sm:text-sm">
      {{ contract.description }}
    </p>
  </article>
</template>
