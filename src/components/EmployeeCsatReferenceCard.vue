<script setup>
import { computed } from 'vue'

const props = defineProps({
  reference: {
    type: Object,
    default: null,
  },
  employeeName: {
    type: String,
    default: '',
  },
})

const kpi = computed(() => props.reference?.kpi || null)
const period = computed(() => props.reference?.period || null)
const strengths = computed(() => props.reference?.top_strengths || [])
const improvements = computed(() => props.reference?.top_improvements || [])
const comments = computed(() => props.reference?.recent_comments || [])
</script>

<template>
  <div
    v-if="reference && kpi"
    class="rounded-xl border border-default bg-default p-4 shadow-sm"
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-2">
        <h4 class="text-sm font-semibold text-highlighted">Referensi CSAT &amp; NPS</h4>
        <UBadge label="Non-KPI" color="info" variant="subtle" />
        <span class="text-xs text-muted">
          {{ period?.start_date }} – {{ period?.end_date }}
        </span>
      </div>
      <UBadge
        :label="`NPS ${kpi.nps_score > 0 ? `+${kpi.nps_score}` : kpi.nps_score}`"
        :color="!kpi.counted_responses ? 'neutral' : kpi.nps_score >= 40 ? 'success' : kpi.nps_score >= 10 ? 'warning' : 'error'"
        variant="subtle"
      />
    </div>

    <div
      v-if="kpi.counted_responses === 0"
      class="mt-3 rounded-lg border border-dashed border-default px-3 py-3 text-xs text-muted"
    >
      Belum ada respon CSAT valid pada periode ini.
      <span v-if="kpi.excluded_responses > 0">({{ kpi.excluded_responses }} diabaikan audit.)</span>
    </div>

    <template v-else>
      <div class="mt-3 grid gap-3 sm:grid-cols-4">
        <div class="rounded-lg border border-default p-3">
          <p class="text-[11px] font-medium text-muted uppercase">CSAT</p>
          <p class="mt-1 text-lg font-bold text-primary">{{ kpi.csat_pct }}%</p>
          <p class="text-[11px] text-muted">{{ kpi.csat_avg }}★</p>
        </div>
        <div class="rounded-lg border border-default p-3">
          <p class="text-[11px] font-medium text-muted uppercase">NPS</p>
          <p class="mt-1 text-lg font-bold text-emerald-500">
            {{ kpi.nps_score > 0 ? `+${kpi.nps_score}` : kpi.nps_score }}
          </p>
          <p class="text-[11px] text-muted">
            P {{ kpi.promoters }} · Pas {{ kpi.passives }} · D {{ kpi.detractors }}
          </p>
        </div>
        <div class="rounded-lg border border-default p-3">
          <p class="text-[11px] font-medium text-muted uppercase">Valid / Audit</p>
          <p class="mt-1 text-lg font-bold text-highlighted">{{ kpi.counted_responses }}</p>
          <p class="text-[11px] text-muted">Diabaikan: {{ kpi.excluded_responses }}</p>
        </div>
        <div class="rounded-lg border border-default p-3">
          <p class="text-[11px] font-medium text-muted uppercase">Keluhan Open</p>
          <p class="mt-1 text-lg font-bold text-rose-500">{{ kpi.open_cases }}</p>
          <p class="text-[11px] text-muted">Perlu coaching</p>
        </div>
      </div>

      <div v-if="strengths.length || improvements.length" class="mt-3 flex flex-wrap gap-2">
        <UBadge
          v-for="item in strengths"
          :key="`s-${item.code}`"
          :label="`+ ${item.label} (${item.positive})`"
          color="success"
          variant="subtle"
        />
        <UBadge
          v-for="item in improvements"
          :key="`i-${item.code}`"
          :label="`- ${item.label} (${item.negative})`"
          color="error"
          variant="subtle"
        />
      </div>

      <ul v-if="comments.length" class="mt-3 space-y-1.5 border-t border-default pt-3">
        <li
          v-for="c in comments"
          :key="c.id"
          class="flex flex-wrap items-baseline justify-between gap-2 text-xs"
        >
          <span class="text-highlighted">"{{ c.comment }}"</span>
          <span class="text-[11px] text-muted">
            {{ c.csat_score }}★ · NPS {{ c.nps_score ?? '-' }} · {{ c.submitted_at }}
          </span>
        </li>
      </ul>
    </template>
  </div>
</template>
