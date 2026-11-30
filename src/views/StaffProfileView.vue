<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { RouterLink } from 'vue-router'
import {
  getStaffProfile,
  requestStaffProfilePhoneOtp,
  updateStaffProfileContact,
  updateStaffProfilePhoto,
} from '../services/staffService'
import { useAuthStore } from '../stores/auth'
import SecureImage from '../components/SecureImage.vue'
import { apiError, formatDate } from '../utils/formatters'

const auth = useAuthStore()
const data = ref(null)
const loading = ref(true)
const errorMessage = ref('')
const message = ref('')
const activeTab = ref('work')
const photoLoadFailed = ref(false)
const selectedPhoto = ref(null)
const photoPreviewUrl = ref('')
const photoInput = ref(null)
const photoModalOpen = ref(false)
const contactModalOpen = ref(false)
const uploadingPhoto = ref(false)
const savingContact = ref(false)
const requestingPhoneOtp = ref(false)
const phoneOtpRequested = ref(false)
const phoneOtp = ref('')
const contactForm = reactive({
  email: '',
  no_hp: '',
})

const tabs = [
  { id: 'work', label: 'Pekerjaan' },
  { id: 'personal', label: 'Data Pribadi' },
  { id: 'family', label: 'Keluarga & Pendidikan' },
  { id: 'payroll', label: 'Rekening & BPJS' },
]

const photoLocked = computed(() => data.value?.user?.can_change_photo === false)
const emailLocked = computed(() => data.value?.user?.can_change_email === false)
const phoneLocked = computed(() => data.value?.user?.can_change_phone === false)
const contactLocked = computed(() => emailLocked.value && phoneLocked.value)
const contactDirty = computed(
  () =>
    contactForm.email !== (data.value?.user?.email || data.value?.employee?.email || '') ||
    contactForm.no_hp !== (data.value?.employee?.no_hp || ''),
)

const tenureDays = computed(() => {
  const joinDate = data.value?.employee?.join_date
  if (!joinDate) return null

  const start = new Date(joinDate)
  const today = new Date()
  start.setHours(0, 0, 0, 0)
  today.setHours(0, 0, 0, 0)

  if (Number.isNaN(start.getTime()) || start > today) return null

  return Math.floor((today - start) / 86400000) + 1
})

const profileInitials = computed(() => {
  const name = data.value?.employee?.nama_karyawan || data.value?.user?.name || 'User'

  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join('')
    .toUpperCase()
})

const workFields = computed(() => [
  { label: 'NIK', value: data.value?.employee?.nik },
  { label: 'Nama Lengkap', value: data.value?.employee?.nama_karyawan },
  {
    label: 'Jabatan',
    value: data.value?.employee?.jabatan || data.value?.employee?.posisi,
  },
  {
    label: 'Departemen',
    value: data.value?.employee?.departement || data.value?.employee?.divisi,
  },
  { label: 'Unit', value: data.value?.employee?.unit },
  {
    label: 'Atasan Langsung',
    value: data.value?.employee?.nama_atasan_langsung,
  },
  {
    label: 'Atasan Tidak Langsung',
    value: data.value?.employee?.atasan_tidak_langsung,
  },
  {
    label: 'Tanggal Bergabung',
    value: formatDate(data.value?.employee?.join_date),
  },
])

const personalFields = computed(() => [
  {
    label: 'Email',
    value: data.value?.user?.email || data.value?.employee?.email,
    note: emailLocked.value ? 'Terkunci (hubungi HRD untuk perubahan berikutnya)' : null,
  },
  {
    label: 'Nomor HP',
    value: data.value?.employee?.no_hp,
    note: phoneLocked.value ? 'Terkunci (hubungi HRD untuk perubahan berikutnya)' : null,
  },
  { label: 'Tempat Lahir', value: data.value?.employee?.tempat_lahir },
  {
    label: 'Tanggal Lahir',
    value: formatDate(data.value?.employee?.tanggal_lahir),
  },
  { label: 'Jenis Kelamin', value: genderLabel(data.value?.employee?.jenis_kelamin) },
  { label: 'Golongan Darah', value: data.value?.employee?.golongan_darah },
  { label: 'Alamat', value: data.value?.employee?.alamat },
  {
    label: 'Status Pernikahan',
    value: data.value?.employee?.status_pernikahan,
  },
  { label: 'Status Pajak', value: data.value?.employee?.status_pajak },
  { label: 'Agama', value: data.value?.employee?.agama },
  { label: 'Kewarganegaraan', value: data.value?.employee?.kewarganegaraan },
])

const employeeChildren = computed(() => {
  const employee = data.value?.employee
  const children = Array.isArray(employee?.children)
    ? employee.children
    : [employee?.nama_anak_1, employee?.nama_anak_2, employee?.nama_anak_3]

  return children.map((name) => String(name || '').trim()).filter(Boolean)
})

const familyAndEducationFields = computed(() => [
  {
    label: 'Pendidikan Terakhir',
    value: data.value?.employee?.pendidikan_terakhir,
  },
  {
    label: 'Institusi / Nama Sekolah',
    value: data.value?.employee?.nama_institusi,
  },
  { label: 'Jurusan', value: data.value?.employee?.jurusan },
  { label: 'Nama Pasangan', value: data.value?.employee?.nama_pasangan },
  {
    label: 'Jumlah Anak',
    value: employeeChildren.value.length || data.value?.employee?.jumlah_anak,
  },
  ...employeeChildren.value.map((name, index) => ({
    label: `Nama Anak Ke-${index + 1}`,
    value: name,
  })),
  { label: 'Nama Ayah', value: data.value?.employee?.nama_ayah },
  { label: 'Nama Ibu', value: data.value?.employee?.nama_ibu },
  { label: 'Kontak Darurat', value: data.value?.employee?.kontak_darurat_nama },
  {
    label: 'Hubungan Kontak',
    value: data.value?.employee?.kontak_darurat_hubungan,
  },
  { label: 'Nomor Darurat', value: data.value?.employee?.kontak_darurat_no_hp },
])

const payrollFields = computed(() => [
  { label: 'Nama Rekening', value: data.value?.employee?.account_name },
  { label: 'Bank', value: data.value?.employee?.bank },
  { label: 'Nomor Rekening', value: data.value?.employee?.no_rekening },
  {
    label: 'NPWP',
    value: data.value?.employee?.no_npwp || (data.value?.employee?.npwp ? 'Terdaftar' : '-'),
  },
  {
    label: 'BPJS',
    value: data.value?.employee?.no_bpjs || (data.value?.employee?.bpjs ? 'Terdaftar' : '-'),
  },
])

const activeFields = computed(() => {
  if (activeTab.value === 'personal') return personalFields.value
  if (activeTab.value === 'family') return familyAndEducationFields.value
  if (activeTab.value === 'payroll') return payrollFields.value
  return workFields.value
})

const activeTabLabel = computed(
  () => tabs.find((item) => item.id === activeTab.value)?.label || 'Pekerjaan',
)

async function loadProfile() {
  try {
    const response = await getStaffProfile()
    data.value = response.data
    assignContactForm()
    photoLoadFailed.value = false
  } catch (error) {
    errorMessage.value = apiError(error, 'Profil tidak dapat dimuat.')
  } finally {
    loading.value = false
  }
}

function assignContactForm() {
  contactForm.email = data.value?.user?.email || data.value?.employee?.email || ''
  contactForm.no_hp = data.value?.employee?.no_hp || ''
  phoneOtpRequested.value = false
  phoneOtp.value = ''
}

function clearPhotoSelection() {
  if (photoPreviewUrl.value) {
    URL.revokeObjectURL(photoPreviewUrl.value)
  }
  selectedPhoto.value = null
  photoPreviewUrl.value = ''
  if (photoInput.value) {
    photoInput.value.value = ''
  }
}

function openPhotoModal() {
  if (photoLocked.value) return
  errorMessage.value = ''
  message.value = ''
  photoModalOpen.value = true
}

function closePhotoModal() {
  if (uploadingPhoto.value) return
  photoModalOpen.value = false
  clearPhotoSelection()
}

function openContactModal() {
  if (contactLocked.value) return
  errorMessage.value = ''
  message.value = ''
  assignContactForm()
  contactModalOpen.value = true
}

function closeContactModal() {
  if (savingContact.value) return
  contactModalOpen.value = false
  assignContactForm()
}

function choosePhoto(event) {
  if (photoLocked.value) return

  const file = event.target.files?.[0]
  errorMessage.value = ''
  message.value = ''
  clearPhotoSelection()

  if (!file) return

  if (!['image/png', 'image/jpeg'].includes(file.type)) {
    errorMessage.value = 'Foto profil harus berformat PNG, JPG, atau JPEG.'
    return
  }

  if (file.size > 5 * 1024 * 1024) {
    errorMessage.value = 'Ukuran foto profil maksimal 5 MB.'
    return
  }

  selectedPhoto.value = file
  photoPreviewUrl.value = URL.createObjectURL(file)
}

async function submitPhoto() {
  if (!selectedPhoto.value) return

  uploadingPhoto.value = true
  errorMessage.value = ''
  message.value = ''
  const payload = new FormData()
  payload.append('photo', selectedPhoto.value)

  try {
    const response = await updateStaffProfilePhoto(payload)
    Object.assign(data.value.user, {
      photo_url: response.data.photo_url,
      photo_changed_at: response.data.photo_changed_at,
      photo_change_available_at: response.data.photo_change_available_at,
      can_change_photo: response.data.can_change_photo,
    })
    auth.updatePhoto(response.data.photo_url)
    photoLoadFailed.value = false
    message.value = response.data.message
    clearPhotoSelection()
    photoModalOpen.value = false
  } catch (error) {
    errorMessage.value = apiError(error, 'Foto profil tidak dapat diperbarui.')
  } finally {
    uploadingPhoto.value = false
  }
}

async function submitContact() {
  if (!contactDirty.value || contactLocked.value) return

  savingContact.value = true
  errorMessage.value = ''
  message.value = ''

  try {
    const payload = {}

    if (!emailLocked.value && contactForm.email !== (data.value?.user?.email || '')) {
      payload.email = contactForm.email
    }

    if (!phoneLocked.value && contactForm.no_hp !== (data.value?.employee?.no_hp || '')) {
      payload.no_hp = contactForm.no_hp

      if (!phoneOtpRequested.value) {
        requestingPhoneOtp.value = true
        const response = await requestStaffProfilePhoneOtp({ no_hp: contactForm.no_hp })
        phoneOtpRequested.value = true
        message.value = response.data.message
        return
      }

      payload.phone_otp = phoneOtp.value
    }

    const response = await updateStaffProfileContact(payload)
    Object.assign(data.value.user, response.data.user)
    Object.assign(data.value.employee, response.data.employee)

    if (auth.user && response.data.user?.email) {
      auth.user = { ...auth.user, email: response.data.user.email }
    }

    assignContactForm()
    contactModalOpen.value = false
    message.value = response.data.message
  } catch (error) {
    errorMessage.value = apiError(error, 'Kontak tidak dapat diperbarui.')
  } finally {
    savingContact.value = false
    requestingPhoneOtp.value = false
  }
}

function handlePhotoError() {
  photoLoadFailed.value = true
}

function displayValue(value) {
  if (value === null || value === undefined || value === '') {
    return '-'
  }
  return String(value)
}

function genderLabel(value) {
  return (
    {
      L: 'Laki-laki',
      P: 'Perempuan',
    }[value] || value
  )
}

onMounted(loadProfile)
onBeforeUnmount(clearPhotoSelection)
</script>

<template>
  <section class="ess-page space-y-5">
    <header class="ess-header">
      <div>
        <h2 class="ess-title">Profil Saya</h2>
        <p class="ess-subtitle">Data kepegawaian, kontak pribadi, dan keamanan akun Anda.</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button
          v-if="!contactLocked && data"
          type="button"
          class="ess-secondary-btn"
          @click="openContactModal"
        >
          <UIcon name="i-lucide-pencil" class="size-4 text-blue-700 dark:text-blue-400" />
          <span>Ubah Kontak</span>
        </button>
        <RouterLink to="/account/change-password" class="ess-secondary-btn">
          <UIcon name="i-lucide-key-round" class="size-4 text-muted" />
          <span>Ubah Password</span>
        </RouterLink>
      </div>
    </header>

    <AlertToastBridge :message="message" :error="errorMessage" />

    <div v-if="loading" class="ess-card px-5 py-14 text-center text-sm text-muted">
      Memuat profil...
    </div>

    <template v-else-if="data">
      <!-- Compact Horizontal Identity Card -->
      <section class="ess-card p-5 sm:p-6">
        <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div class="flex items-center gap-4 min-w-0">
            <div class="relative shrink-0">
              <SecureImage
                v-if="photoPreviewUrl || (data.user.photo_url && !photoLoadFailed)"
                :src="photoPreviewUrl || data.user.photo_url"
                :alt="data.employee.nama_karyawan"
                class="size-16 rounded-full object-cover ring-2 ring-default sm:size-20"
                @error="handlePhotoError"
              />
              <div
                v-else
                class="flex size-16 items-center justify-center rounded-full bg-blue-700 text-lg font-bold text-white sm:size-20 sm:text-xl"
              >
                {{ profileInitials }}
              </div>
              <button
                v-if="!photoLocked"
                type="button"
                aria-label="Perbarui foto profil"
                class="absolute -bottom-1 -right-1 flex size-7 items-center justify-center rounded-full border border-default bg-default text-highlighted shadow-xs transition hover:border-blue-600 hover:text-blue-700"
                @click="openPhotoModal"
              >
                <UIcon name="i-lucide-camera" class="size-3.5" />
              </button>
            </div>

            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <h3 class="truncate text-base font-bold text-highlighted sm:text-lg">
                  {{ displayValue(data.employee.nama_karyawan) }}
                </h3>
                <UBadge color="primary" variant="subtle" size="sm" :label="data.employee.nik" />
              </div>
              <p class="mt-0.5 truncate text-sm text-muted">
                {{ displayValue(data.employee.jabatan || data.employee.posisi) }} ·
                {{ displayValue(data.employee.departement || data.employee.divisi) }}
              </p>
              <p class="mt-1 truncate text-xs text-muted">
                {{ displayValue(data.user.email || data.employee.email) }}
                <span v-if="data.employee.no_hp"> · {{ data.employee.no_hp }}</span>
              </p>
            </div>
          </div>

          <button
            v-if="!photoLocked"
            type="button"
            class="ess-secondary-btn shrink-0 self-start sm:self-center"
            @click="openPhotoModal"
          >
            <UIcon name="i-lucide-camera" class="size-4 text-blue-700 dark:text-blue-400" />
            <span>Ganti Foto</span>
          </button>
        </div>
      </section>

      <!-- 3-Column Key Info Strip -->
      <div class="ess-balance-strip">
        <div class="ess-balance-cell">
          <p class="ess-balance-value ess-balance-value--brand">
            {{ tenureDays === null ? '-' : tenureDays.toLocaleString('id-ID') }}
          </p>
          <p class="ess-balance-label">Hari Masa Kerja</p>
        </div>
        <div class="ess-balance-cell">
          <p class="text-sm font-bold text-highlighted sm:text-base">
            {{ formatDate(data.employee.join_date) }}
          </p>
          <p class="ess-balance-label">Bergabung Sejak</p>
        </div>
        <div class="ess-balance-cell">
          <p class="truncate text-sm font-bold text-highlighted sm:text-base">
            {{ displayValue(data.employee.unit || data.employee.departement) }}
          </p>
          <p class="ess-balance-label">Unit / Departemen</p>
        </div>
      </div>

      <!-- Category Tabs -->
      <div class="flex flex-wrap gap-2">
        <button
          v-for="item in tabs"
          :key="item.id"
          type="button"
          :class="['ess-chip', activeTab === item.id && 'ess-chip--active']"
          @click="activeTab = item.id"
        >
          {{ item.label }}
        </button>
      </div>

      <!-- Active Tab Data Card -->
      <section class="ess-card overflow-hidden">
        <div class="border-b border-default px-5 py-3.5">
          <h3 class="text-sm font-bold text-highlighted">{{ activeTabLabel }}</h3>
        </div>
        <dl class="grid divide-y divide-default md:grid-cols-2 md:divide-y-0">
          <div
            v-for="field in activeFields"
            :key="field.label"
            class="border-default px-5 py-3.5 md:border-b md:odd:border-r"
          >
            <dt class="text-xs font-medium text-muted">{{ field.label }}</dt>
            <dd class="mt-1 break-words text-sm font-semibold text-highlighted">
              {{ displayValue(field.value) }}
            </dd>
            <p v-if="field.note" class="mt-1 text-xs text-amber-700 dark:text-amber-400">
              {{ field.note }}
            </p>
          </div>
        </dl>
      </section>

      <!-- Contact Edit Modal -->
      <Teleport to="body">
        <div
          v-if="contactModalOpen"
          class="ess-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Ubah Kontak Pribadi"
          @click.self="closeContactModal"
        >
          <div class="ess-modal-panel">
            <div class="ess-modal-header">
              <div>
                <h3 class="text-base font-bold text-highlighted">Ubah Kontak Pribadi</h3>
                <p class="text-xs text-muted">
                  Email dan nomor HP dapat diubah sendiri maksimal 1 kali.
                </p>
              </div>
              <UButton
                color="neutral"
                variant="ghost"
                icon="i-lucide-x"
                size="sm"
                aria-label="Tutup"
                :disabled="savingContact"
                @click="closeContactModal"
              />
            </div>

            <form class="ess-modal-body space-y-4" @submit.prevent="submitContact">
              <label class="block text-sm font-medium text-toned">
                Email
                <input
                  v-model="contactForm.email"
                  type="email"
                  class="ess-input mt-1.5 disabled:cursor-not-allowed disabled:opacity-60"
                  :disabled="emailLocked || savingContact"
                />
                <span v-if="emailLocked" class="mt-1 block text-xs text-amber-700 dark:text-amber-400">
                  Email sudah pernah diubah. Hubungi HRD untuk perubahan berikutnya.
                </span>
              </label>

              <label class="block text-sm font-medium text-toned">
                Nomor Telepon (WhatsApp)
                <input
                  v-model="contactForm.no_hp"
                  type="text"
                  class="ess-input mt-1.5 disabled:cursor-not-allowed disabled:opacity-60"
                  :disabled="phoneLocked || savingContact"
                />
                <span v-if="phoneLocked" class="mt-1 block text-xs text-amber-700 dark:text-amber-400">
                  Nomor telepon sudah pernah diubah. Hubungi HRD untuk perubahan berikutnya.
                </span>
              </label>

              <label v-if="phoneOtpRequested" class="block text-sm font-medium text-toned">
                OTP Nomor Telepon Baru
                <input
                  v-model="phoneOtp"
                  type="text"
                  inputmode="numeric"
                  maxlength="6"
                  class="ess-input mt-1.5"
                  placeholder="Masukkan 6 digit OTP WhatsApp"
                  required
                />
              </label>

              <div class="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  class="ess-secondary-btn"
                  :disabled="savingContact"
                  @click="closeContactModal"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  class="ess-primary-btn"
                  :disabled="contactLocked || !contactDirty || savingContact"
                >
                  <UIcon
                    v-if="savingContact"
                    name="i-lucide-loader-circle"
                    class="size-4 animate-spin"
                  />
                  <span>
                    {{
                      requestingPhoneOtp
                        ? 'Mengirim OTP...'
                        : phoneOtpRequested
                          ? 'Verifikasi & Simpan'
                          : 'Simpan Kontak'
                    }}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </Teleport>

      <!-- Photo Update Modal -->
      <Teleport to="body">
        <div
          v-if="photoModalOpen"
          class="ess-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Perbarui Foto Profil"
          @click.self="closePhotoModal"
        >
          <div class="ess-modal-panel">
            <div class="ess-modal-header">
              <div>
                <h3 class="text-base font-bold text-highlighted">Perbarui Foto Profil</h3>
                <p class="text-xs text-muted">
                  Foto formal, wajah jelas, menghadap depan. Maksimal 5 MB (1x per 30 hari).
                </p>
              </div>
              <UButton
                color="neutral"
                variant="ghost"
                icon="i-lucide-x"
                size="sm"
                aria-label="Tutup"
                :disabled="uploadingPhoto"
                @click="closePhotoModal"
              />
            </div>

            <form class="ess-modal-body space-y-4" @submit.prevent="submitPhoto">
              <div class="flex items-center gap-4">
                <SecureImage
                  v-if="photoPreviewUrl || (data.user.photo_url && !photoLoadFailed)"
                  :src="photoPreviewUrl || data.user.photo_url"
                  :alt="data.employee.nama_karyawan"
                  class="size-16 shrink-0 rounded-full object-cover ring-2 ring-default"
                />
                <div
                  v-else
                  class="flex size-16 shrink-0 items-center justify-center rounded-full bg-blue-700 text-lg font-bold text-white"
                >
                  {{ profileInitials }}
                </div>
                <div class="min-w-0">
                  <p class="truncate text-sm font-bold text-highlighted">
                    {{ displayValue(data.employee.nama_karyawan) }}
                  </p>
                  <p class="text-xs text-muted">{{ data.employee.nik }}</p>
                  <p v-if="selectedPhoto" class="mt-1 truncate text-xs text-blue-700 dark:text-blue-400">
                    File dipilih: {{ selectedPhoto.name }}
                  </p>
                </div>
              </div>

              <label class="block text-sm font-medium text-toned">
                Pilih Foto (PNG / JPG / JPEG)
                <input
                  ref="photoInput"
                  type="file"
                  accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                  class="ess-input mt-1.5"
                  :disabled="photoLocked || uploadingPhoto"
                  @change="choosePhoto"
                />
              </label>

              <div class="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  class="ess-secondary-btn"
                  :disabled="uploadingPhoto"
                  @click="closePhotoModal"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  class="ess-primary-btn"
                  :disabled="photoLocked || !selectedPhoto || uploadingPhoto"
                >
                  <UIcon
                    v-if="uploadingPhoto"
                    name="i-lucide-loader-circle"
                    class="size-4 animate-spin"
                  />
                  <span>{{ uploadingPhoto ? 'Mengunggah...' : 'Simpan Foto' }}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </Teleport>
    </template>
  </section>
</template>
