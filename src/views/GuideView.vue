<script setup>
import { computed, ref } from 'vue'

const searchQuery = ref('')
const activeCategory = ref('Semua')
const activeArticle = ref(null)

const categories = ['Semua', 'Kehadiran & Waktu', 'Cuti & Izin', 'Akun & Keamanan']

const sections = [
  {
    category: 'Kehadiran & Waktu',
    title: 'Dashboard Karyawan',
    icon: 'i-lucide-layout-dashboard',
    note: 'Ringkasan status pribadi dan tim.',
    steps: [
      'Kartu Kehadiran Hari Ini menampilkan status harian, jam masuk, dan jam pulang Anda.',
      'Jika Anda memiliki bawahan, dashboard menampilkan Bawahan Langsung dan Persetujuan Bawahan.',
      'Gunakan tombol Profil untuk melihat data pekerjaan, keluarga, rekening, dan kontak darurat.',
    ],
  },
  {
    category: 'Kehadiran & Waktu',
    title: 'Absensi Saya',
    icon: 'i-lucide-fingerprint',
    note: 'Periksa scan masuk dan pulang secara berkala.',
    steps: [
      'Buka menu Absensi Saya, lalu tentukan tanggal mulai dan tanggal selesai bila ingin melihat periode tertentu.',
      'Jam masuk berasal dari scan pertama dan jam pulang berasal dari scan terakhir pada tanggal tersebut.',
      'Pada dashboard, status hari ini menjadi Sedang Bekerja bila Anda sudah scan masuk tetapi belum scan pulang.',
      'Jika ada data absensi yang belum lengkap, segera laporkan kepada HRD untuk pengecekan.',
    ],
  },
  {
    category: 'Kehadiran & Waktu',
    title: 'Pengajuan Lembur',
    icon: 'i-lucide-clock-arrow-up',
    note: 'Khusus atasan yang memiliki bawahan langsung.',
    steps: [
      'Menu Pengajuan Lembur muncul apabila Anda terdaftar sebagai atasan langsung.',
      'Pilih satu atau beberapa bawahan, lalu isi tanggal, jam mulai, jam selesai, dan alasan lembur.',
      'Durasi lembur yang dapat diajukan adalah 1 sampai 4 jam dan tidak boleh bertabrakan dengan pengajuan yang sudah ada.',
      'Kirim pengajuan ke HRD dan pantau statusnya pada riwayat; pengajuan yang belum diproses dapat dibatalkan.',
    ],
  },
  {
    category: 'Kehadiran & Waktu',
    title: 'Jadwal Tim',
    icon: 'i-lucide-calendar-range',
    note: 'Khusus karyawan pada level Supervisor.',
    steps: [
      'Menu Jadwal Tim hanya tampil bagi Supervisor dan menampilkan bawahan yang menjadi tanggung jawabnya.',
      'Pilih periode jadwal terlebih dahulu dengan rentang maksimal 46 hari, lalu pilih Atur Jadwal untuk mengedit jadwal satu karyawan.',
      'Pilih kode shift untuk tiap tanggal dan simpan perubahan; jadwal karyawan di luar tim Anda tidak dapat diubah.',
      'Untuk pengisian banyak jadwal sekaligus, gunakan template yang tersedia di halaman tersebut.',
    ],
  },
  {
    category: 'Cuti & Izin',
    title: 'Pengajuan Cuti',
    icon: 'i-lucide-calendar-minus-2',
    note: 'Maksimal 5 hari per pengajuan.',
    steps: [
      'Buka menu Pengajuan Cuti dan klik Ajukan Cuti untuk mengisi jenis, periode, serta alasan.',
      'Pastikan tanggal yang dipilih tidak bentrok dengan cuti atau PH yang sudah diajukan.',
      'Atasan langsung menyetujui atau menolak pengajuan sebelum diteruskan ke HRD.',
      'Khusus karyawan level Manager atau GM, pengajuan langsung masuk ke HRD tanpa approval atasan.',
      'Jika Anda tetap masuk kerja pada tanggal cuti yang sudah disetujui, cuti tersebut dapat dibatalkan dan jatah cuti kembali tersedia.',
    ],
  },
  {
    category: 'Cuti & Izin',
    title: 'Public Holiday',
    icon: 'i-lucide-calendar-check-2',
    note: 'PH berlaku 3 bulan kalender dan hangus mulai hari berikutnya setelah kedaluwarsa.',
    steps: [
      'Pilih Public Holiday (PH) yang masih tersedia, lalu tentukan tanggal pengambilan yang diinginkan.',
      'Pengajuan PH tidak dapat diajukan untuk tanggal yang sudah terlewat, bentrok dengan jadwal cuti, maupun melewati masa berlaku PH.',
      'Pengajuan PH diproses terlebih dahulu oleh atasan langsung, lalu diverifikasi oleh HRD.',
      'Apabila Anda tetap masuk kerja pada tanggal PH yang telah disetujui, pengajuan PH dapat dibatalkan dan hak PH dikembalikan.',
    ],
  },
  {
    category: 'Cuti & Izin',
    title: 'Extra Off',
    icon: 'i-lucide-calendar-plus',
    note: 'Pengganti kelebihan hari masuk periode payroll atau konversi PH.',
    steps: [
      'Buka menu Extra Off untuk melihat sisa saldo EO yang tersedia.',
      'Klik Ajukan Extra Off, pilih sumber periode payroll yang masih memiliki sisa, dan tentukan tanggal pengambilan.',
      'Extra Off payroll berlaku 3 bulan setelah akhir periode; EO konversi PH berlaku sampai tanggal 24 penutup periode.',
    ],
  },
  {
    category: 'Cuti & Izin',
    title: 'Izin / Sakit',
    icon: 'i-lucide-file-heart',
    note: 'Surat sakit wajib diunggah untuk jenis Sakit.',
    steps: [
      'Pilih Izin atau Sakit dan isi tanggal pengajuan.',
      'Untuk Izin, tuliskan alasan; untuk Sakit, unggah dokumen pendukung (PDF/JPG/PNG).',
      'Atasan memeriksa pengajuan sebelum diteruskan ke HRD. Untuk level Manager atau GM, pengajuan langsung masuk ke HRD.',
    ],
  },
  {
    category: 'Akun & Keamanan',
    title: 'Sesi Login',
    icon: 'i-lucide-timer-reset',
    note: 'Berakhir otomatis bila tidak ada aktivitas selama 30 menit.',
    steps: [
      'Jika aplikasi dibiarkan tanpa aktivitas selama 30 menit, Anda perlu login ulang.',
      'Satu akun tidak bisa digunakan bersamaan di beberapa perangkat sekaligus.',
      'Gunakan tombol Logout dari menu akun di sidebar saat selesai memakai aplikasi.',
    ],
  },
  {
    category: 'Akun & Keamanan',
    title: 'Mengganti Foto Profil',
    icon: 'i-lucide-image-up',
    note: 'Maksimal 1 kali dalam 30 hari.',
    steps: [
      'Buka menu akun di kiri bawah, pilih Profil Saya, kemudian gunakan bagian Perbarui Foto Profil.',
      'Pilih foto formal seorang diri, wajah terlihat jelas menghadap depan, dalam format PNG, JPG, atau JPEG (maks. 5 MB).',
      'Periksa preview foto sebelum menekan Simpan Foto.',
    ],
  },
  {
    category: 'Akun & Keamanan',
    title: 'Mengganti Password',
    icon: 'i-lucide-key-round',
    note: 'Maksimal 1 kali dalam 30 hari.',
    steps: [
      'Buka menu akun di kiri bawah lalu pilih Ubah Password.',
      'Masukkan password saat ini, password baru minimal 8 karakter, dan konfirmasi password baru.',
      'Jika Anda diwajibkan mengganti password awal, buat password baru sebelum memakai menu HRIS lainnya.',
    ],
  },
  {
    category: 'Akun & Keamanan',
    title: 'Lupa Password',
    icon: 'i-lucide-shield-question-mark',
    note: 'OTP WhatsApp berlaku 2 menit.',
    steps: [
      'Pada halaman login, pilih Lupa password? dan masukkan NIK Anda.',
      'Kode OTP 6 digit dikirim ke nomor WhatsApp yang terdaftar di HRIS; masukkan kode sebelum waktu habis.',
      'Buat password baru minimal 8 karakter yang memiliki huruf dan angka, lalu login kembali.',
    ],
  },
]

const filteredSections = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return sections.filter((item) => {
    const matchCategory = activeCategory.value === 'Semua' || item.category === activeCategory.value
    if (!matchCategory) return false
    if (!q) return true
    return (
      item.title.toLowerCase().includes(q) ||
      item.note.toLowerCase().includes(q) ||
      item.steps.some((step) => step.toLowerCase().includes(q))
    )
  })
})
</script>

<template>
  <section class="ess-page space-y-5">
    <header class="ess-header">
      <div>
        <h2 class="ess-title">Pusat Bantuan</h2>
        <p class="ess-subtitle">
          Panduan singkat penggunaan absensi, cuti, izin, Public Holiday, jadwal tim, dan keamanan
          akun.
        </p>
      </div>
    </header>

    <!-- Search & Category Filter -->
    <div class="space-y-3">
      <div class="relative">
        <UIcon
          name="i-lucide-search"
          class="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted"
        />
        <input
          v-model="searchQuery"
          type="search"
          placeholder="Cari topik bantuan (misal: cuti, surat sakit, OTP, lembur)..."
          class="ess-input !pl-10"
        />
      </div>

      <div class="flex flex-wrap gap-2">
        <button
          v-for="cat in categories"
          :key="cat"
          type="button"
          :class="['ess-chip', activeCategory === cat && 'ess-chip--active']"
          @click="activeCategory = cat"
        >
          {{ cat }}
        </button>
      </div>
    </div>

    <!-- Topic List -->
    <div class="ess-grouped-list">
      <div v-if="!filteredSections.length" class="px-5 py-10 text-center text-sm text-muted">
        Topik "{{ searchQuery }}" tidak ditemukan. Coba kata kunci lain.
      </div>
      <button
        v-else
        v-for="item in filteredSections"
        :key="item.title"
        type="button"
        class="ess-grouped-item flex w-full items-center justify-between gap-4 text-left"
        @click="activeArticle = item"
      >
        <div class="flex min-w-0 items-center gap-3.5">
          <span
            class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
          >
            <UIcon :name="item.icon" class="size-5" />
          </span>
          <div class="min-w-0">
            <p class="truncate text-sm font-semibold text-highlighted">{{ item.title }}</p>
            <p class="mt-0.5 line-clamp-1 text-xs text-muted">{{ item.note }}</p>
          </div>
        </div>
        <UIcon name="i-lucide-chevron-right" class="size-4 shrink-0 text-muted" />
      </button>
    </div>

    <!-- Article Reading Modal -->
    <div
      v-if="activeArticle"
      class="ess-modal-backdrop"
      role="dialog"
      aria-modal="true"
      :aria-label="activeArticle.title"
      @click.self="activeArticle = null"
    >
      <div class="ess-modal-panel">
        <div class="ess-modal-header">
          <div class="flex items-center gap-3">
            <span
              class="flex size-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
            >
              <UIcon :name="activeArticle.icon" class="size-4.5" />
            </span>
            <div>
              <h3 class="text-base font-bold text-highlighted">{{ activeArticle.title }}</h3>
              <p class="text-xs text-muted">{{ activeArticle.category }}</p>
            </div>
          </div>
          <UButton
            color="neutral"
            variant="ghost"
            icon="i-lucide-x"
            size="sm"
            aria-label="Tutup"
            @click="activeArticle = null"
          />
        </div>

        <div class="ess-modal-body space-y-4">
          <div
            class="rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs font-medium text-blue-800 dark:border-blue-800/50 dark:bg-blue-950/40 dark:text-blue-200"
          >
            {{ activeArticle.note }}
          </div>

          <ol class="space-y-3">
            <li
              v-for="(step, idx) in activeArticle.steps"
              :key="step"
              class="flex gap-3 text-sm leading-relaxed text-toned"
            >
              <span
                class="flex size-6 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-700 dark:bg-blue-950/70 dark:text-blue-300"
              >
                {{ idx + 1 }}
              </span>
              <span>{{ step }}</span>
            </li>
          </ol>

          <div class="flex justify-end pt-2">
            <button type="button" class="ess-primary-btn" @click="activeArticle = null">
              Mengerti
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
