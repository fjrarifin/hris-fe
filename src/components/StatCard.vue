<script setup>
import { RouterLink } from 'vue-router'

const props = defineProps({
  title: String,
  value: [String, Number],
  description: String,
  badge: String,
  color: String,
  to: {
    type: [String, Object],
    default: null,
  },
  clickable: Boolean,
  modalType: String,
  compact: Boolean,
})

defineEmits(['click'])
</script>

<template>
  <component
    :is="props.to ? RouterLink : props.clickable ? 'button' : 'div'"
    :to="props.to || undefined"
    :type="props.clickable && !props.to ? 'button' : undefined"
    class="block w-full rounded-xl text-left"
    :class="
      props.to || props.clickable
        ? 'transition hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-primary'
        : ''
    "
    @click="$emit('click')"
  >
    <div
      class="h-full rounded-xl border border-default bg-default p-4 shadow-xs transition sm:p-5"
      :class="props.to || props.clickable ? 'hover:border-primary/50 hover:shadow-sm' : ''"
    >
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          <p class="text-xs font-semibold uppercase tracking-wide text-muted">{{ title }}</p>
          <p
            class="mt-2 font-bold tabular-nums text-highlighted"
            :class="props.compact ? 'text-2xl sm:text-3xl' : 'text-3xl'"
          >
            {{ value }}
          </p>
        </div>

        <UBadge v-if="badge" :color="color" variant="subtle" :label="badge" />
      </div>

      <p v-if="description" class="text-xs text-muted" :class="props.compact ? 'mt-3 line-clamp-2' : 'mt-4'">
        {{ description }}
      </p>
    </div>
  </component>
</template>
