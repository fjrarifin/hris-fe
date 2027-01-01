<script setup>
defineProps({ vacancy: { type: Object, required: true } })

const labels = {
  full_time: 'Penuh Waktu',
  part_time: 'Paruh Waktu',
  contract: 'Kontrak',
  internship: 'Magang',
  temporary: 'Sementara',
  onsite: 'On-site',
  hybrid: 'Hybrid',
  remote: 'Remote',
}

function isNew(value) {
  if (!value) return false
  const published = new Date(value)
  const now = new Date()
  const diffTime = Math.max(0, now - published)
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))
  return diffDays <= 3
}

function postedAgo(value) {
  if (!value) return 'Diposting baru-baru ini'
  const posted = new Date(value)
  const now = new Date()
  const diffTime = Math.max(0, now - posted)
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))
  if (diffDays === 0) return 'Diposting hari ini'
  if (diffDays === 1) return 'Diposting kemarin'
  return `Diposting ${diffDays} hari lalu`
}

function cleanSummary(value) {
  const raw = String(value || '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!raw) {
    return 'Lihat detail tanggung jawab, kualifikasi, dan informasi penempatan untuk posisi ini.'
  }
  return raw
}
</script>

<template>
  <article class="hp-job-row">
    <div class="hp-row-main">
      <div class="hp-row-title-wrap">
        <h3 class="hp-row-title">
          <RouterLink :to="`/jobs/${vacancy.slug}`" class="hp-job-title-link">
            {{ vacancy.title }}
          </RouterLink>
        </h3>
        <span v-if="isNew(vacancy.published_at)" class="hp-badge-new">BARU</span>
      </div>
      <p class="hp-row-desc">{{ cleanSummary(vacancy.description) }}</p>
    </div>

    <div class="hp-row-meta">
      <div class="hp-row-dept">{{ vacancy.department || vacancy.division || 'Umum' }}</div>
      <div class="hp-row-chips">
        <span class="hp-chip">{{ vacancy.location || 'Bandung' }}</span>
        <span v-if="vacancy.employment_type" class="hp-chip">
          {{ labels[vacancy.employment_type] || vacancy.employment_type }}
        </span>
        <span v-if="vacancy.workplace_type" class="hp-chip">
          {{ labels[vacancy.workplace_type] || vacancy.workplace_type }}
        </span>
      </div>
    </div>

    <div class="hp-row-action">
      <span class="hp-row-posted">{{ postedAgo(vacancy.published_at) }}</span>
      <RouterLink :to="`/jobs/${vacancy.slug}`" class="hp-btn-secondary hp-btn-sm">
        Lihat Detail
      </RouterLink>
    </div>
  </article>
</template>

<style scoped>
.hp-row-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.hp-row-title-wrap {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.hp-row-title {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  line-height: 1.35;
  color: var(--hp-ink);
}

.hp-job-title-link {
  color: var(--hp-ink);
  transition: color 0.14s ease;
}

.hp-row-desc {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.55;
  color: var(--hp-ink-secondary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.hp-row-meta {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.hp-row-dept {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--hp-ink);
}

.hp-row-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.hp-row-action {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--hp-border);
}

.hp-row-posted {
  font-size: 12px;
  color: var(--hp-ink-muted);
}

@media (min-width: 720px) {
  .hp-row-action {
    flex-direction: column;
    align-items: flex-end;
    justify-content: center;
    gap: 8px;
    padding-top: 0;
    border-top: 0;
  }
}
</style>
