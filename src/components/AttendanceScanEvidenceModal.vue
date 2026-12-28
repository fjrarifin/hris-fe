<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { getHrAttendanceLogLocation, getHrAttendanceLogPhoto } from '../services/hrService'
import { getTeamAttendanceLogLocation, getTeamAttendanceLogPhoto } from '../services/staffService'
import { apiError } from '../utils/formatters'

const props = defineProps({
  open: { type: Boolean, default: false },
  scope: { type: String, default: 'hr' },
  employee: { type: Object, default: null },
  date: { type: String, default: '' },
  scanInMeta: { type: Object, default: null },
  scanOutMeta: { type: Object, default: null },
  initialTab: { type: String, default: 'in' },
})

const emit = defineEmits(['close'])

const activeTab = ref('in')
const mapMode = ref('google') // 'google' | 'satellite' | 'osm'
const loadingLocation = ref(false)
const locationError = ref('')
const locationDetail = ref(null)
const clientAddress = ref(null)
const clientShortAddress = ref(null)
const loadingClientGeocode = ref(false)

const loadingPhoto = ref(false)
const photoError = ref('')
const photoUrl = ref('')
const lightboxOpen = ref(false)
const copiedCoords = ref(false)

let requestSeq = 0
let copyTimer = null

const availableTabs = computed(() => {
  const tabs = []
  if (props.scanInMeta) {
    tabs.push({ key: 'in', label: 'Scan Masuk', meta: props.scanInMeta })
  }
  if (props.scanOutMeta) {
    tabs.push({ key: 'out', label: 'Scan Pulang', meta: props.scanOutMeta })
  }
  return tabs
})

const activeMeta = computed(() =>
  activeTab.value === 'out' ? props.scanOutMeta : props.scanInMeta,
)

const displayLatitude = computed(
  () => locationDetail.value?.latitude ?? activeMeta.value?.latitude ?? null,
)
const displayLongitude = computed(
  () => locationDetail.value?.longitude ?? activeMeta.value?.longitude ?? null,
)
const hasLocation = computed(
  () => displayLatitude.value !== null && displayLongitude.value !== null,
)

const displayDistanceMeters = computed(
  () => locationDetail.value?.distance_meters ?? activeMeta.value?.distance_meters ?? null,
)

const withinOfficeRadius = computed(() => {
  if (typeof locationDetail.value?.within_office_radius === 'boolean') {
    return locationDetail.value.within_office_radius
  }
  if (typeof activeMeta.value?.within_office_radius === 'boolean') {
    return activeMeta.value.within_office_radius
  }
  return null
})

const radiusLimitMeters = computed(
  () => locationDetail.value?.office_center?.radius_meters ?? 300,
)

const radiusRequired = computed(() => {
  if (typeof locationDetail.value?.attendance_radius_required === 'boolean') {
    return locationDetail.value.attendance_radius_required
  }
  if (typeof activeMeta.value?.attendance_radius_required === 'boolean') {
    return activeMeta.value.attendance_radius_required
  }
  return null
})

const resolvedShortAddress = computed(
  () =>
    locationDetail.value?.short_address ||
    clientShortAddress.value ||
    activeMeta.value?.location_address ||
    null,
)

const resolvedFullAddress = computed(
  () =>
    locationDetail.value?.address ||
    clientAddress.value ||
    activeMeta.value?.location_address ||
    null,
)

const displayVisitNote = computed(
  () => locationDetail.value?.visit_note || activeMeta.value?.visit_note || null,
)

const isSelfieScan = computed(
  () => Boolean(locationDetail.value?.is_selfie ?? activeMeta.value?.is_selfie),
)

const hasPhoto = computed(() =>
  Boolean(locationDetail.value?.has_photo ?? activeMeta.value?.has_photo),
)

const coordinatesText = computed(() => {
  if (!hasLocation.value) return '-'
  return `${Number(displayLatitude.value).toFixed(7)}, ${Number(displayLongitude.value).toFixed(7)}`
})

const googleMapsUrl = computed(() => {
  if (locationDetail.value?.google_maps_url) return locationDetail.value.google_maps_url
  if (activeMeta.value?.google_maps_url) return activeMeta.value.google_maps_url
  if (!hasLocation.value) return ''
  return `https://www.google.com/maps?q=${Number(displayLatitude.value).toFixed(7)},${Number(displayLongitude.value).toFixed(7)}`
})

const googleMapsDirectionsUrl = computed(() => {
  if (locationDetail.value?.google_maps_directions_url) {
    return locationDetail.value.google_maps_directions_url
  }
  if (!hasLocation.value) return ''
  const centerLat = locationDetail.value?.office_center?.latitude ?? -6.8698601
  const centerLng = locationDetail.value?.office_center?.longitude ?? 107.6282757
  return `https://www.google.com/maps/dir/${centerLat},${centerLng}/${Number(displayLatitude.value).toFixed(7)},${Number(displayLongitude.value).toFixed(7)}`
})

const mapEmbedUrl = computed(() => {
  if (!hasLocation.value) return ''
  const lat = Number(displayLatitude.value)
  const lng = Number(displayLongitude.value)
  const latStr = lat.toFixed(7)
  const lngStr = lng.toFixed(7)

  if (mapMode.value === 'satellite') {
    return `https://maps.google.com/maps?q=${latStr},${lngStr}&hl=id&t=k&z=19&output=embed`
  }

  if (mapMode.value === 'osm') {
    const deltaLat = 0.0012
    const deltaLng = 0.0018
    const bbox = [
      (lng - deltaLng).toFixed(6),
      (lat - deltaLat).toFixed(6),
      (lng + deltaLng).toFixed(6),
      (lat + deltaLat).toFixed(6),
    ].join(',')
    return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${latStr},${lngStr}`
  }

  return `https://maps.google.com/maps?q=${latStr},${lngStr}&hl=id&z=18&output=embed`
})

const formattedDate = computed(() => {
  const value = props.date || locationDetail.value?.date
  if (!value) return '-'
  const parsed = new Date(`${value}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return value
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(parsed)
})

const formattedScanTime = computed(() => {
  const value = locationDetail.value?.scan_time || activeMeta.value?.scan_time
  return value ? `${value} WIB` : '-'
})

function formatShortTime(value) {
  return value ? `${value.slice(0, 5)} WIB` : '-'
}

function formatDistance(meters) {
  if (meters === null || meters === undefined || Number.isNaN(Number(meters))) return '-'
  const numeric = Number(meters)
  if (numeric >= 1000) {
    return `${(numeric / 1000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} km`
  }
  return `${numeric.toLocaleString('id-ID', { maximumFractionDigits: 2 })} m`
}

function sourceLabel(meta) {
  if (!meta) return '-'
  if (meta.is_selfie || meta.source === 'mobile' || meta.verify === 'selfie') {
    return 'Absensi Mandiri / Selfie'
  }
  if (meta.cloud_id) {
    return `Mesin Fingerspot (${meta.cloud_id})`
  }
  return 'Mesin Fingerspot'
}

function revokePhotoUrl() {
  if (photoUrl.value) {
    URL.revokeObjectURL(photoUrl.value)
    photoUrl.value = ''
  }
}

async function fetchClientReverseGeocode(lat, lng, seq) {
  loadingClientGeocode.value = true
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      Number(lat).toFixed(7),
    )}&lon=${encodeURIComponent(Number(lng).toFixed(7))}&zoom=18&addressdetails=1&accept-language=id`
    const response = await fetch(url, { headers: { Accept: 'application/json' } })
    if (!response.ok || seq !== requestSeq) return
    const payload = await response.json()
    if (seq !== requestSeq) return

    const displayName = typeof payload?.display_name === 'string' ? payload.display_name.trim() : ''
    if (!displayName) return

    const addr = payload?.address || {}
    const road = [
      addr.road || addr.pedestrian || addr.footway || addr.amenity || addr.building || '',
      addr.house_number || '',
    ]
      .filter(Boolean)
      .join(' ')
      .trim()
    const area = addr.neighbourhood || addr.suburb || addr.village || addr.hamlet || ''
    const district = addr.city_district || addr.subdistrict || addr.municipality || ''
    const city = addr.city || addr.town || addr.county || ''
    const shortParts = [...new Set([road || payload?.name || '', area, district, city].filter(Boolean))]

    clientAddress.value = displayName
    clientShortAddress.value = shortParts.length ? shortParts.join(', ') : displayName
  } catch {
    // Graceful fallback: coordinates & embedded map remain fully usable
  } finally {
    if (seq === requestSeq) {
      loadingClientGeocode.value = false
    }
  }
}

async function loadEvidence() {
  const seq = ++requestSeq
  revokePhotoUrl()
  locationDetail.value = null
  locationError.value = ''
  clientAddress.value = null
  clientShortAddress.value = null
  photoError.value = ''
  lightboxOpen.value = false

  const meta = activeMeta.value
  if (!props.open || !meta?.log_id) {
    loadingLocation.value = false
    loadingPhoto.value = false
    return
  }

  const fetchLocation =
    props.scope === 'team' ? getTeamAttendanceLogLocation : getHrAttendanceLogLocation
  const fetchPhoto = props.scope === 'team' ? getTeamAttendanceLogPhoto : getHrAttendanceLogPhoto

  loadingLocation.value = true
  const locationPromise = fetchLocation(meta.log_id)
    .then((response) => {
      if (seq !== requestSeq) return null
      locationDetail.value = response.data
      if (
        response.data?.has_location &&
        !response.data?.address &&
        response.data?.geocode_status === 'unavailable'
      ) {
        fetchClientReverseGeocode(response.data.latitude, response.data.longitude, seq)
      }
      return response.data
    })
    .catch((error) => {
      if (seq !== requestSeq) return null
      locationError.value = apiError(error, 'Detail lokasi tidak dapat dimuat.')
      return null
    })
    .finally(() => {
      if (seq === requestSeq) {
        loadingLocation.value = false
      }
    })

  if (meta.has_photo) {
    loadingPhoto.value = true
    fetchPhoto(meta.log_id)
      .then((response) => {
        if (seq !== requestSeq) return
        photoUrl.value = URL.createObjectURL(response.data)
      })
      .catch(() => {
        if (seq !== requestSeq) return
        photoError.value = 'File foto selfie tidak ditemukan di penyimpanan server.'
      })
      .finally(() => {
        if (seq === requestSeq) {
          loadingPhoto.value = false
        }
      })
  } else {
    loadingPhoto.value = false
  }

  await locationPromise
}

async function copyCoordinates() {
  if (!hasLocation.value) return
  try {
    await navigator.clipboard.writeText(coordinatesText.value)
    copiedCoords.value = true
    if (copyTimer) clearTimeout(copyTimer)
    copyTimer = setTimeout(() => {
      copiedCoords.value = false
    }, 2000)
  } catch {
    // Ignore clipboard rejection in insecure contexts
  }
}

function downloadPhoto() {
  if (!photoUrl.value) return
  const link = document.createElement('a')
  link.href = photoUrl.value
  const nik = props.employee?.nik || 'karyawan'
  const date = props.date || 'absen'
  const type = activeTab.value === 'out' ? 'pulang' : 'masuk'
  link.download = `selfie-${nik}-${date}-${type}.jpg`
  link.click()
}

function handleKeydown(event) {
  if (!props.open || event.key !== 'Escape') return
  if (lightboxOpen.value) {
    lightboxOpen.value = false
    return
  }
  emit('close')
}

watch(
  () => [props.open, props.initialTab, props.scanInMeta?.log_id, props.scanOutMeta?.log_id],
  ([isOpen, nextTab]) => {
    if (!isOpen) {
      requestSeq += 1
      revokePhotoUrl()
      lightboxOpen.value = false
      return
    }

    if (nextTab === 'out' && props.scanOutMeta) {
      activeTab.value = 'out'
    } else if (nextTab === 'in' && props.scanInMeta) {
      activeTab.value = 'in'
    } else if (props.scanInMeta) {
      activeTab.value = 'in'
    } else if (props.scanOutMeta) {
      activeTab.value = 'out'
    }

    mapMode.value = 'google'
    loadEvidence()
  },
  { immediate: true },
)

watch(activeTab, () => {
  if (props.open) {
    loadEvidence()
  }
})

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
  if (copyTimer) clearTimeout(copyTimer)
  revokePhotoUrl()
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-xs sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Detail Lokasi dan Foto Selfie Absensi"
      @click.self="emit('close')"
    >
      <div
        class="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-default bg-default shadow-2xl"
      >
        <!-- Header -->
        <div
          class="flex flex-col gap-3 border-b border-default px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6"
        >
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <UIcon name="i-lucide-map-pin" class="size-5 shrink-0 text-primary" />
              <h3 class="truncate text-base font-semibold text-highlighted sm:text-lg">
                Lokasi Akurat &amp; Foto Selfie Absensi
              </h3>
              <UBadge
                :color="activeTab === 'out' ? 'info' : 'success'"
                variant="subtle"
                :label="activeTab === 'out' ? 'Scan Pulang' : 'Scan Masuk'"
              />
            </div>
            <p class="mt-1 truncate text-xs text-muted sm:text-sm">
              <span class="font-medium text-highlighted">{{ employee?.name || '-' }}</span>
              <span v-if="employee?.nik"> ({{ employee.nik }})</span>
              <span v-if="employee?.department"> · {{ employee.department }}</span>
              <span> · {{ formattedDate }}</span>
            </p>
          </div>

          <div class="flex items-center justify-between gap-2 sm:justify-end">
            <!-- Switch Scan Masuk / Pulang -->
            <div
              v-if="availableTabs.length > 1"
              class="inline-flex rounded-lg border border-default bg-muted/30 p-0.5"
            >
              <button
                v-for="tab in availableTabs"
                :key="tab.key"
                type="button"
                class="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition"
                :class="
                  activeTab === tab.key
                    ? 'bg-default text-highlighted shadow-xs'
                    : 'text-muted hover:text-highlighted'
                "
                @click="activeTab = tab.key"
              >
                <UIcon
                  :name="tab.meta?.is_selfie ? 'i-lucide-camera' : 'i-lucide-fingerprint'"
                  class="size-3.5"
                />
                <span>{{ tab.label }}</span>
                <span class="text-[11px] opacity-75">{{ formatShortTime(tab.meta?.scan_time) }}</span>
              </button>
            </div>

            <UButton
              color="neutral"
              variant="ghost"
              icon="i-lucide-x"
              aria-label="Tutup"
              @click="emit('close')"
            />
          </div>
        </div>

        <!-- Body -->
        <div class="overflow-y-auto p-4 sm:p-6">
          <div v-if="!activeMeta" class="py-12 text-center text-sm text-muted">
            Data log scan tidak tersedia untuk tipe ini.
          </div>

          <div v-else class="grid gap-6 lg:grid-cols-12">
            <!-- Left: Preview Foto Selfie -->
            <div class="space-y-3 lg:col-span-5">
              <div class="flex items-center justify-between">
                <h4 class="flex items-center gap-1.5 text-sm font-semibold text-highlighted">
                  <UIcon name="i-lucide-camera" class="size-4 text-primary" />
                  <span>Preview Foto Selfie</span>
                </h4>
                <div v-if="photoUrl" class="flex items-center gap-1">
                  <UButton
                    size="xs"
                    color="neutral"
                    variant="ghost"
                    icon="i-lucide-zoom-in"
                    label="Perbesar"
                    @click="lightboxOpen = true"
                  />
                  <UButton
                    size="xs"
                    color="neutral"
                    variant="ghost"
                    icon="i-lucide-download"
                    aria-label="Unduh foto selfie"
                    @click="downloadPhoto"
                  />
                </div>
              </div>

              <div
                class="relative flex aspect-[3/4] max-h-[430px] w-full items-center justify-center overflow-hidden rounded-xl border border-default bg-slate-950/90"
              >
                <div
                  v-if="loadingPhoto"
                  class="flex flex-col items-center gap-2 p-6 text-center text-slate-300"
                >
                  <UIcon name="i-lucide-loader-2" class="size-7 animate-spin text-primary" />
                  <span class="text-xs">Memuat foto selfie...</span>
                </div>

                <template v-else-if="photoUrl">
                  <img
                    :src="photoUrl"
                    :alt="`Foto selfie ${employee?.name || ''} ${formattedDate}`"
                    class="h-full w-full cursor-zoom-in object-cover transition hover:scale-[1.01]"
                    @click="lightboxOpen = true"
                  />
                  <button
                    type="button"
                    class="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-xs transition hover:bg-black/85"
                    @click="lightboxOpen = true"
                  >
                    <UIcon name="i-lucide-maximize-2" class="size-3.5" />
                    <span>Lihat Penuh</span>
                  </button>
                </template>

                <div
                  v-else
                  class="flex flex-col items-center gap-2 p-6 text-center text-slate-400"
                >
                  <UIcon
                    :name="hasPhoto ? 'i-lucide-image-off' : 'i-lucide-fingerprint'"
                    class="size-10 opacity-75"
                  />
                  <p class="text-xs font-medium text-slate-200">
                    {{
                      photoError ||
                      (isSelfieScan
                        ? 'Foto selfie tidak tersimpan pada log ini.'
                        : 'Tidak ada foto (scan melalui mesin absensi).')
                    }}
                  </p>
                </div>
              </div>

              <!-- Scan Info Summary -->
              <div
                class="space-y-2 rounded-xl border border-default bg-elevated/60 p-3.5 text-xs"
              >
                <div class="flex items-center justify-between gap-2">
                  <span class="text-muted">Waktu Scan</span>
                  <span class="font-mono font-semibold text-highlighted">
                    {{ formattedScanTime }}
                  </span>
                </div>
                <div class="flex items-center justify-between gap-2 border-t border-default pt-2">
                  <span class="text-muted">Metode Absensi</span>
                  <UBadge
                    :color="isSelfieScan ? 'primary' : 'neutral'"
                    variant="subtle"
                    size="xs"
                    :label="sourceLabel(locationDetail || activeMeta)"
                  />
                </div>
                <div
                  v-if="locationDetail?.source || activeMeta?.source"
                  class="flex items-center justify-between gap-2 border-t border-default pt-2"
                >
                  <span class="text-muted">Sumber / ID Log</span>
                  <span class="font-mono text-highlighted">
                    {{ locationDetail?.source || activeMeta?.source }} · #{{ activeMeta.log_id }}
                  </span>
                </div>
              </div>
            </div>

            <!-- Right: Lokasi Akurat & Peta -->
            <div class="space-y-4 lg:col-span-7">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <h4 class="flex items-center gap-1.5 text-sm font-semibold text-highlighted">
                  <UIcon name="i-lucide-navigation" class="size-4 text-primary" />
                  <span>Lokasi Akurat GPS</span>
                </h4>

                <div v-if="hasLocation" class="flex flex-wrap items-center gap-1.5">
                  <UBadge
                    v-if="withinOfficeRadius === true"
                    color="success"
                    variant="subtle"
                    size="xs"
                    :label="`Dalam Radius Kantor (≤ ${radiusLimitMeters} m)`"
                  />
                  <UBadge
                    v-else-if="withinOfficeRadius === false"
                    color="warning"
                    variant="subtle"
                    size="xs"
                    :label="`Di Luar Radius Kantor (> ${radiusLimitMeters} m)`"
                  />
                </div>
              </div>

              <UAlert
                v-if="locationError"
                color="warning"
                variant="subtle"
                :description="locationError"
              />

              <div
                v-if="displayVisitNote"
                class="rounded-xl border border-primary/25 bg-primary/5 p-3.5"
              >
                <p class="text-[11px] font-semibold tracking-wide text-primary uppercase">
                  Catatan / Lokasi Kunjungan
                </p>
                <p class="mt-1 whitespace-pre-line text-sm font-medium text-highlighted">
                  {{ displayVisitNote }}
                </p>
              </div>

              <template v-if="hasLocation">
                <!-- Alamat Akurat Card -->
                <div class="rounded-xl border border-default bg-elevated/50 p-3.5">
                  <p class="text-[11px] font-semibold tracking-wide text-muted uppercase">
                    Alamat Lokasi Terdeteksi
                  </p>
                  <div
                    v-if="loadingLocation || loadingClientGeocode"
                    class="mt-2 flex items-center gap-2 text-xs text-muted"
                  >
                    <UIcon name="i-lucide-loader-2" class="size-4 animate-spin text-primary" />
                    <span>Mengambil detail alamat akurat dari koordinat GPS...</span>
                  </div>
                  <template v-else-if="resolvedFullAddress">
                    <p class="mt-1.5 text-sm font-semibold text-highlighted">
                      {{ resolvedShortAddress }}
                    </p>
                    <p
                      v-if="resolvedFullAddress !== resolvedShortAddress"
                      class="mt-1 text-xs leading-relaxed text-muted"
                    >
                      {{ resolvedFullAddress }}
                    </p>
                  </template>
                  <p v-else class="mt-1.5 text-xs text-muted">
                    Nama jalan tidak dapat dimuat otomatis. Gunakan peta interaktif atau buka titik
                    koordinat di Google Maps di bawah untuk melihat lokasi pastinya.
                  </p>
                </div>

                <!-- Metrics Grid: Coordinates & Distance -->
                <div class="grid gap-3 sm:grid-cols-2">
                  <div class="rounded-xl border border-default bg-default p-3">
                    <div class="flex items-center justify-between gap-2">
                      <span class="text-[11px] font-medium text-muted">Koordinat GPS</span>
                      <button
                        type="button"
                        class="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                        @click="copyCoordinates"
                      >
                        <UIcon
                          :name="copiedCoords ? 'i-lucide-check' : 'i-lucide-copy'"
                          class="size-3"
                        />
                        <span>{{ copiedCoords ? 'Tersalin' : 'Salin' }}</span>
                      </button>
                    </div>
                    <p class="mt-1 font-mono text-xs font-semibold text-highlighted">
                      {{ coordinatesText }}
                    </p>
                  </div>

                  <div class="rounded-xl border border-default bg-default p-3">
                    <span class="text-[11px] font-medium text-muted">
                      Jarak dari Titik Kantor
                    </span>
                    <p class="mt-1 text-sm font-bold text-highlighted">
                      {{ formatDistance(displayDistanceMeters) }}
                    </p>
                    <p
                      v-if="radiusRequired === false"
                      class="mt-0.5 text-[11px] text-muted"
                    >
                      Pengecekan radius tidak diwajibkan saat absen ini
                    </p>
                  </div>
                </div>

                <!-- Map Container -->
                <div class="space-y-2">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-xs font-medium text-muted">Peta Pinpoint Lokasi</span>
                    <div class="inline-flex rounded-lg border border-default bg-muted/30 p-0.5">
                      <button
                        type="button"
                        class="rounded-md px-2.5 py-1 text-[11px] font-medium transition"
                        :class="
                          mapMode === 'google'
                            ? 'bg-default text-highlighted shadow-xs'
                            : 'text-muted hover:text-highlighted'
                        "
                        @click="mapMode = 'google'"
                      >
                        Peta
                      </button>
                      <button
                        type="button"
                        class="rounded-md px-2.5 py-1 text-[11px] font-medium transition"
                        :class="
                          mapMode === 'satellite'
                            ? 'bg-default text-highlighted shadow-xs'
                            : 'text-muted hover:text-highlighted'
                        "
                        @click="mapMode = 'satellite'"
                      >
                        Satelit
                      </button>
                      <button
                        type="button"
                        class="rounded-md px-2.5 py-1 text-[11px] font-medium transition"
                        :class="
                          mapMode === 'osm'
                            ? 'bg-default text-highlighted shadow-xs'
                            : 'text-muted hover:text-highlighted'
                        "
                        @click="mapMode = 'osm'"
                      >
                        OpenStreetMap
                      </button>
                    </div>
                  </div>

                  <div class="overflow-hidden rounded-xl border border-default bg-muted/20">
                    <iframe
                      :key="`${mapMode}-${coordinatesText}`"
                      :src="mapEmbedUrl"
                      title="Peta Lokasi Akurat Absensi"
                      class="h-64 w-full border-0 sm:h-72"
                      loading="lazy"
                      referrerpolicy="no-referrer-when-downgrade"
                    ></iframe>
                  </div>

                  <div class="flex flex-wrap items-center gap-2 pt-1">
                    <a
                      v-if="googleMapsUrl"
                      :href="googleMapsUrl"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-white shadow-xs transition hover:opacity-90"
                    >
                      <UIcon name="i-lucide-external-link" class="size-3.5" />
                      <span>Buka di Google Maps</span>
                    </a>
                    <a
                      v-if="googleMapsDirectionsUrl"
                      :href="googleMapsDirectionsUrl"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="inline-flex items-center gap-1.5 rounded-lg border border-default bg-default px-3 py-1.5 text-xs font-medium text-highlighted transition hover:bg-elevated"
                    >
                      <UIcon name="i-lucide-route" class="size-3.5" />
                      <span>Lihat Rute dari Kantor</span>
                    </a>
                  </div>
                </div>
              </template>

              <div
                v-else
                class="flex flex-col items-center justify-center rounded-xl border border-dashed border-default bg-muted/15 px-6 py-14 text-center"
              >
                <UIcon name="i-lucide-map-pin-off" class="size-10 text-muted opacity-70" />
                <p class="mt-3 text-sm font-medium text-highlighted">
                  Koordinat GPS Tidak Tersedia
                </p>
                <p class="mt-1 max-w-md text-xs text-muted">
                  {{
                    isSelfieScan
                      ? 'Log absensi ini tidak memiliki data koordinat latitude/longitude.'
                      : 'Absensi ini tercatat dari mesin Fingerspot fisik sehingga tidak menyertakan lokasi GPS.'
                  }}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Fullscreen Lightbox for Selfie Photo -->
    <div
      v-if="lightboxOpen && photoUrl"
      class="fixed inset-0 z-[80] flex items-center justify-center bg-black/90 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Perbesar Foto Selfie"
      @click.self="lightboxOpen = false"
    >
      <div class="relative flex max-h-[94vh] max-w-4xl flex-col items-center gap-3">
        <div class="flex w-full items-center justify-between text-white">
          <div class="text-xs sm:text-sm">
            <span class="font-semibold">{{ employee?.name }}</span>
            <span class="opacity-75">
              · {{ activeTab === 'out' ? 'Scan Pulang' : 'Scan Masuk' }} ({{ formattedScanTime }})
            </span>
          </div>
          <div class="flex items-center gap-2">
            <UButton
              size="xs"
              color="neutral"
              variant="soft"
              icon="i-lucide-download"
              label="Unduh"
              @click="downloadPhoto"
            />
            <UButton
              size="xs"
              color="neutral"
              variant="ghost"
              icon="i-lucide-x"
              class="text-white hover:bg-white/10"
              aria-label="Tutup preview"
              @click="lightboxOpen = false"
            />
          </div>
        </div>
        <img
          :src="photoUrl"
          :alt="`Foto selfie ${employee?.name || ''}`"
          class="max-h-[85vh] w-auto max-w-full rounded-xl object-contain shadow-2xl"
        />
      </div>
    </div>
  </Teleport>
</template>
