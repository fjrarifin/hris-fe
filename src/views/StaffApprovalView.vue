<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import {
  decideStaffApproval,
  getSelfieApprovalPhoto,
  getStaffApprovals,
} from '../services/staffService'
import { apiError, formatDate } from '../utils/formatters'

const requests = ref([])
const loading = ref(true)
const message = ref('')
const errorMessage = ref('')
const actingId = ref(null)
const photoPreview = ref({
  open: false,
  loading: false,
  url: '',
  error: '',
  item: null,
})

function typeLabel(type) {
  return (
    {
      leave: 'Cuti',
      ph: 'PH',
      extra_off: 'Extra Off',
      permission: 'Izin / Sakit',
      selfie_attendance: 'Absen Selfie',
    }[type] || type
  )
}

function formatDistance(meters) {
  if (meters === null || meters === undefined || Number.isNaN(Number(meters))) return ''
  const num = Number(meters)
  if (num >= 1000) return `${(num / 1000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} km`
  return `${Math.round(num).toLocaleString('id-ID')} m`
}

function closePhotoPreview() {
  if (photoPreview.value.url) {
    URL.revokeObjectURL(photoPreview.value.url)
  }
  photoPreview.value = { open: false, loading: false, url: '', error: '', item: null }
}

async function openSelfiePhoto(item) {
  closePhotoPreview()
  photoPreview.value = { open: true, loading: true, url: '', error: '', item }
  try {
    const response = await getSelfieApprovalPhoto(item.id)
    photoPreview.value.url = URL.createObjectURL(response.data)
  } catch {
    photoPreview.value.error = 'Foto selfie tidak ditemukan di penyimpanan server.'
  } finally {
    photoPreview.value.loading = false
  }
}

onBeforeUnmount(closePhotoPreview)

async function load() {
  loading.value = true
  try {
    requests.value = (await getStaffApprovals()).data.requests
  } catch (error) {
    errorMessage.value = apiError(error, 'Daftar approval tidak dapat dimuat.')
  } finally {
    loading.value = false
  }
}

async function decide(item, decision) {
  const reason = decision === 'rejected' ? window.prompt('Alasan penolakan (opsional):') : null
  if (decision === 'rejected' && reason === null) return

  actingId.value = item.id
  message.value = ''
  errorMessage.value = ''
  try {
    message.value = (
      await decideStaffApproval(item.type, item.id, { decision, reason })
    ).data.message
    await load()
  } catch (error) {
    errorMessage.value = apiError(error)
  } finally {
    actingId.value = null
  }
}

onMounted(load)
</script>

<template>
  <section class="recruitment-page space-y-6 p-4 sm:p-6 lg:p-8">
    <div>
      <h2 class="text-2xl font-semibold text-highlighted">Approval Pengajuan Tim</h2>
      <p class="mt-1 text-sm text-muted">Pengajuan bawahan langsung dapat diproses. Pengajuan bawahan tidak langsung hanya dapat dilihat.</p>
    </div>

    <AlertToastBridge :message="message" :error="errorMessage" />

    <UCard>
      <div v-if="loading" class="py-10 text-center text-sm text-muted">Memuat pengajuan...</div>
      <div v-else-if="!requests.length" class="py-10 text-center text-sm text-muted">
        Belum ada riwayat pengajuan bawahan.
      </div>
      <div v-else class="space-y-4">
        <div
          v-for="item in requests"
          :key="`${item.type}-${item.id}`"
          class="rounded-xl border border-default p-4"
        >
          <div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <div class="flex items-center gap-2">
                <UBadge color="primary" variant="subtle" :label="typeLabel(item.type)" />
                <p class="font-semibold text-highlighted">{{ item.employee_name }}</p>
              </div>
              <p class="mt-2 text-sm text-muted">{{ item.employee_nik }} - {{ item.label }}</p>
              <p class="mt-1 text-sm text-muted">
                {{ formatDate(item.start_date)
                }}<span v-if="item.end_date"> - {{ formatDate(item.end_date) }}</span>
              </p>
              <p v-if="item.reason" class="mt-2 text-sm text-highlighted">
                <span v-if="item.type === 'selfie_attendance'" class="font-medium text-muted">Catatan Kunjungan: </span>{{ item.reason }}
              </p>
              <div v-if="item.type === 'selfie_attendance'" class="mt-2 space-y-1.5 text-xs text-muted">
                <p v-if="item.location_address || item.distance_meters !== null">
                  📍 {{ item.location_address || `${item.latitude}, ${item.longitude}` }}
                  <span v-if="item.distance_meters !== null && item.distance_meters !== undefined">
                    ({{ formatDistance(item.distance_meters) }} dari kantor)
                  </span>
                </p>
                <div class="flex flex-wrap items-center gap-2 pt-1">
                  <UButton
                    v-if="item.has_photo"
                    size="xs"
                    color="primary"
                    variant="soft"
                    icon="i-lucide-camera"
                    label="Lihat Foto Selfie"
                    @click="openSelfiePhoto(item)"
                  />
                  <a
                    v-if="item.google_maps_url"
                    :href="item.google_maps_url"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="inline-flex items-center gap-1 rounded-md border border-default px-2.5 py-1 text-xs font-medium text-highlighted hover:bg-elevated"
                  >
                    <UIcon name="i-lucide-map-pin" class="size-3.5 text-primary" />
                    <span>Buka Google Maps</span>
                  </a>
                  <a
                    v-if="item.public_approval_url"
                    :href="item.public_approval_url"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="inline-flex items-center gap-1 rounded-md border border-default px-2.5 py-1 text-xs font-medium text-primary hover:bg-elevated"
                  >
                    <UIcon name="i-lucide-external-link" class="size-3.5" />
                    <span>Buka Link Approval</span>
                  </a>
                </div>
              </div>
              <p v-if="item.rejected_by_name" class="mt-2 text-xs font-semibold text-rose-600 dark:text-rose-400">
                Ditolak oleh: {{ item.rejected_by_name }}
              </p>
              <p v-if="item.reject_reason" class="mt-1 text-xs text-rose-600 dark:text-rose-400 italic">
                Alasan: {{ item.reject_reason }}
              </p>
            </div>
            <div v-if="item.can_decide" class="flex gap-2">
              <UButton
                color="success"
                variant="soft"
                label="Setujui"
                :loading="actingId === item.id"
                @click="decide(item, 'approved')"
              />
              <UButton
                color="error"
                variant="soft"
                label="Tolak"
                :disabled="actingId === item.id"
                @click="decide(item, 'rejected')"
              />
            </div>
          </div>
        </div>
      </div>
    </UCard>

    <div
      v-if="photoPreview.open"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      @click.self="closePhotoPreview"
    >
      <div class="w-full max-w-lg overflow-hidden rounded-xl border border-default bg-default shadow-2xl">
        <div class="flex items-center justify-between border-b border-default px-4 py-3">
          <div>
            <h3 class="text-sm font-semibold text-highlighted">
              Foto Selfie — {{ photoPreview.item?.employee_name }}
            </h3>
            <p class="text-xs text-muted">
              {{ photoPreview.item?.label }} · {{ formatDate(photoPreview.item?.start_date) }}
            </p>
          </div>
          <UButton color="neutral" variant="ghost" icon="i-lucide-x" @click="closePhotoPreview" />
        </div>
        <div class="p-4 text-center">
          <div v-if="photoPreview.loading" class="py-12 text-xs text-muted">Memuat foto selfie...</div>
          <img
            v-else-if="photoPreview.url"
            :src="photoPreview.url"
            alt="Foto Selfie Approval"
            class="mx-auto max-h-[65vh] w-auto rounded-xl border border-default object-contain"
          />
          <p v-else class="py-10 text-xs text-rose-500">{{ photoPreview.error }}</p>
          <p v-if="photoPreview.item?.location_address" class="mt-3 text-xs text-muted">
            📍 {{ photoPreview.item.location_address }}
          </p>
        </div>
      </div>
    </div>
  </section>
</template>
