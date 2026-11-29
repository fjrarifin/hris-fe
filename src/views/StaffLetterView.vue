<script setup>
import { onMounted, reactive, ref } from 'vue'
import { createStaffLetter, downloadStaffLetterPdf, getStaffLetters } from '../services/staffService'
import { apiError, formatDate } from '../utils/formatters'

const loading = ref(true)
const errorMessage = ref('')
const successMessage = ref('')
const data = ref(null)
const downloadingId = ref(null)

const form = reactive({
  letter_type: 'active_employment',
  purpose: '',
  recipient_name: '',
  submitting: false,
})

async function load() {
  loading.value = true
  errorMessage.value = ''
  try {
    data.value = (await getStaffLetters()).data
  } catch (error) {
    errorMessage.value = apiError(error, 'Gagal memuat data surat keterangan.')
  } finally {
    loading.value = false
  }
}

async function submitLetter() {
  if (form.purpose.trim().length < 5) {
    errorMessage.value = 'Tuliskan keperluan surat minimal 5 karakter.'
    return
  }

  form.submitting = true
  errorMessage.value = ''
  successMessage.value = ''

  try {
    const { data: res } = await createStaffLetter({
      letter_type: form.letter_type,
      purpose: form.purpose.trim(),
      recipient_name: form.recipient_name.trim() || null,
    })
    form.purpose = ''
    form.recipient_name = ''
    successMessage.value = res.message || 'Surat keterangan berhasil diterbitkan.'
    await load()
  } catch (error) {
    errorMessage.value = apiError(error, 'Gagal menerbitkan surat keterangan.')
  } finally {
    form.submitting = false
  }
}

async function handleDownload(letter) {
  downloadingId.value = letter.id
  errorMessage.value = ''
  try {
    const { data: res } = await downloadStaffLetterPdf(letter.id)
    const bytes = Uint8Array.from(atob(res.content_base64), (char) => char.charCodeAt(0))
    const blob = new Blob([bytes], { type: res.mime_type || 'application/pdf' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = res.filename || 'Surat_Keterangan.pdf'
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    await load()
  } catch (error) {
    errorMessage.value = apiError(error, 'Gagal mengunduh PDF surat keterangan.')
  } finally {
    downloadingId.value = null
  }
}

async function copyCode(code) {
  try {
    await navigator.clipboard.writeText(code)
    successMessage.value = `Kode verifikasi ${code} disalin.`
  } catch {
    errorMessage.value = 'Tidak dapat menyalin kode verifikasi.'
  }
}

onMounted(load)
</script>

<template>
  <section class="recruitment-page space-y-6 p-4 sm:p-6 lg:p-8">
    <AlertToastBridge :message="successMessage" :error="errorMessage" />

    <UCard>
      <h2 class="text-2xl font-semibold text-highlighted">Surat Keterangan Kerja Mandiri</h2>
      <p class="mt-2 text-sm text-muted">
        Terbitkan dan unduh Surat Keterangan Aktif Bekerja atau Surat Referensi secara instan, dilengkapi nomor surat resmi dan kode verifikasi keaslian online.
      </p>
    </UCard>

    <div
      v-if="loading"
      class="rounded-xl border border-default bg-default py-20 text-center"
    >
      <UIcon name="i-lucide-loader-circle" class="mx-auto size-7 animate-spin text-primary" />
      <p class="mt-3 text-sm text-muted">Memuat layanan surat keterangan...</p>
    </div>

    <div v-else-if="data" class="grid gap-5 lg:grid-cols-12">
      <!-- Generator Form -->
      <div class="lg:col-span-5">
        <UCard>
          <h3 class="text-base font-semibold text-highlighted">Terbitkan Surat Baru</h3>
          <p class="mt-1 text-xs text-muted">
            Data nama, NIK, jabatan, departemen, dan tanggal bergabung diambil otomatis dari profil HRIS Anda.
          </p>

          <form class="mt-4 space-y-4" @submit.prevent="submitLetter">
            <div>
              <label class="mb-1.5 block text-xs font-medium text-highlighted" for="letter-type">
                Jenis Surat
              </label>
              <select
                id="letter-type"
                v-model="form.letter_type"
                class="w-full rounded-xl border border-default bg-default px-3.5 py-2.5 text-sm text-highlighted"
              >
                <option v-for="t in data.types" :key="t.value" :value="t.value">
                  {{ t.label }}
                </option>
              </select>
            </div>

            <div>
              <label class="mb-1.5 block text-xs font-medium text-highlighted" for="letter-purpose">
                Keperluan Surat
              </label>
              <input
                id="letter-purpose"
                v-model="form.purpose"
                type="text"
                placeholder="Contoh: Pengajuan KPR / Pembukaan Rekening Bank / Pengajuan Visa"
                class="w-full rounded-xl border border-default bg-default px-3.5 py-2.5 text-sm text-highlighted"
              />
            </div>

            <div>
              <label class="mb-1.5 block text-xs font-medium text-highlighted" for="letter-recipient">
                Ditujukan Kepada (Opsional)
              </label>
              <input
                id="letter-recipient"
                v-model="form.recipient_name"
                type="text"
                placeholder="Contoh: Pimpinan Cabang Bank Mandiri / Kedutaan Besar"
                class="w-full rounded-xl border border-default bg-default px-3.5 py-2.5 text-sm text-highlighted"
              />
            </div>

            <UButton
              block
              color="primary"
              type="submit"
              icon="i-lucide-file-plus-2"
              :loading="form.submitting"
            >
              Terbitkan Surat Keterangan
            </UButton>
          </form>
        </UCard>
      </div>

      <!-- History List -->
      <div class="lg:col-span-7">
        <div class="overflow-hidden rounded-xl border border-default bg-default">
          <div class="border-b border-default px-5 py-4">
            <h3 class="text-base font-semibold text-highlighted">Riwayat Surat Diterbitkan</h3>
            <p class="text-xs text-muted">{{ data.letters?.length || 0 }} dokumen tercatat untuk akun Anda.</p>
          </div>

          <div v-if="!data.letters?.length" class="py-16 text-center">
            <UIcon name="i-lucide-file-badge" class="mx-auto size-10 text-muted" />
            <p class="mt-3 text-sm font-medium text-highlighted">Belum ada surat yang diterbitkan.</p>
            <p class="mt-1 text-xs text-muted">Gunakan formulir di sebelah kiri untuk membuat surat keterangan kerja pertama Anda.</p>
          </div>

          <div v-else class="divide-y divide-default">
            <div v-for="letter in data.letters" :key="letter.id" class="space-y-3 px-5 py-4">
              <div class="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="text-sm font-semibold text-highlighted">{{ letter.letter_type_label }}</span>
                    <UBadge :color="letter.status === 'issued' ? 'success' : 'error'" variant="subtle" size="xs">
                      {{ letter.status === 'issued' ? 'Aktif' : 'Dicabut' }}
                    </UBadge>
                  </div>
                  <p class="mt-0.5 font-mono text-xs text-muted">{{ letter.letter_number }}</p>
                </div>

                <UButton
                  size="sm"
                  color="primary"
                  variant="soft"
                  icon="i-lucide-download"
                  :loading="downloadingId === letter.id"
                  @click="handleDownload(letter)"
                >
                  Unduh PDF
                </UButton>
              </div>

              <p class="text-xs text-highlighted">
                <span class="text-muted">Keperluan:</span> {{ letter.purpose }}
                <template v-if="letter.recipient_name">
                  · <span class="text-muted">Kepada:</span> {{ letter.recipient_name }}
                </template>
              </p>

              <div class="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-elevated/40 px-3 py-2 text-xs">
                <div class="flex items-center gap-2">
                  <span class="text-muted">Kode Verifikasi:</span>
                  <code class="font-mono font-semibold text-highlighted">{{ letter.verification_code }}</code>
                  <button
                    type="button"
                    class="text-primary hover:underline"
                    @click="copyCode(letter.verification_code)"
                  >
                    Salin
                  </button>
                </div>
                <span class="text-muted">
                  Terbit {{ formatDate(letter.issued_at) }} · Diunduh {{ letter.download_count }}x
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
