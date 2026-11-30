<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import {
  getHrPayrollComponents,
  getHrPayrollMaster,
  saveHrPayrollComponent,
  saveHrPayrollMasterEmployee,
} from '../services/hrService'
import { apiError } from '../utils/formatters'

const filters = reactive({ q: '', readiness: 'all' })
const data = ref(null)
const components = ref([])
const selected = ref(null)
const page = ref(1)
const loading = ref(false)
const saving = ref(false)
const savingComponentId = ref(null)
const message = ref('')
const errorMessage = ref('')
let searchTimer = null
const form = reactive({
  gaji_pokok: 0,
  tunjangan_jabatan: 0,
  tunjangan_tidak_tetap: 0,
  bruto_man_power: 0,
  payroll_group: 'staff',
  dasar_bpjs: 0,
  dasar_jp: 0,
  rate_jkn_karyawan_percent: '1.00',
  rate_jkn_perusahaan_percent: '4.00',
  rate_jht_karyawan_percent: '2.00',
  rate_jht_perusahaan_percent: '3.70',
  rate_jp_karyawan_percent: '1.00',
  rate_jp_perusahaan_percent: '2.00',
  rate_jkk_percent: '0.54',
  rate_jkm_percent: '0.30',
  is_active: true,
  notes: '',
})

const groupedComponents = computed(() => {
  const groups = {
    earning: [],
    deduction: [],
    employer_contribution: [],
  }

  components.value.forEach((component) => groups[component.type]?.push(component))
  return groups
})

const typeLabels = {
  earning: 'Pendapatan',
  deduction: 'Potongan Karyawan',
  employer_contribution: 'Kontribusi Perusahaan',
}

function rupiah(value) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value || 0)
}

async function load(requestedPage = 1) {
  loading.value = true
  errorMessage.value = ''
  try {
    data.value = (await getHrPayrollMaster({ ...filters, page: requestedPage })).data
    page.value = data.value.pagination.current_page
  } catch (error) {
    errorMessage.value = apiError(error, 'Master payroll tidak dapat dimuat.')
  } finally {
    loading.value = false
  }
}

async function loadComponents() {
  try {
    components.value = (await getHrPayrollComponents()).data.data
  } catch (error) {
    errorMessage.value = apiError(error, 'Komponen payroll tidak dapat dimuat.')
  }
}

function edit(record) {
  selected.value = record
  Object.assign(form, {
    gaji_pokok: 0,
    tunjangan_jabatan: 0,
    tunjangan_tidak_tetap: 0,
    bruto_man_power: 0,
    payroll_group: 'staff',
    dasar_bpjs: 0,
    dasar_jp: 0,
    rate_jkn_karyawan_percent: '1.00',
    rate_jkn_perusahaan_percent: '4.00',
    rate_jht_karyawan_percent: '2.00',
    rate_jht_perusahaan_percent: '3.70',
    rate_jp_karyawan_percent: '1.00',
    rate_jp_perusahaan_percent: '2.00',
    rate_jkk_percent: '0.54',
    rate_jkm_percent: '0.30',
    is_active: true,
    notes: '',
    ...record.profile,
  })
}

function closeForm() {
  selected.value = null
}

async function saveProfile() {
  saving.value = true
  message.value = ''
  errorMessage.value = ''
  try {
    const response = await saveHrPayrollMasterEmployee(selected.value.nik, { ...form })
    message.value = response.data.message
    closeForm()
    await load(page.value)
  } catch (error) {
    errorMessage.value = apiError(error, 'Master payroll karyawan tidak dapat disimpan.')
  } finally {
    saving.value = false
  }
}

async function saveComponent(component) {
  savingComponentId.value = component.id
  message.value = ''
  errorMessage.value = ''
  try {
    const response = await saveHrPayrollComponent(component.id, {
      type: component.type,
      input_mode: component.input_mode,
      is_active: component.is_active,
    })
    message.value = response.data.message
    await loadComponents()
  } catch (error) {
    errorMessage.value = apiError(error, 'Komponen payroll tidak dapat disimpan.')
  } finally {
    savingComponentId.value = null
  }
}

watch(
  () => filters.q,
  () => {
    clearTimeout(searchTimer)
    searchTimer = setTimeout(() => load(1), 300)
  },
)
watch(
  () => filters.readiness,
  () => load(1),
)
onMounted(() => Promise.all([load(), loadComponents()]))
</script>

<template>
  <section class="ess-page space-y-5">
    <header class="ess-header">
      <div>
        <h2 class="ess-title">Master Payroll</h2>
        <p class="ess-subtitle">Sumber resmi komponen tetap payroll karyawan dari HRIS.</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <RouterLink to="/payroll" class="ess-secondary-btn">
          <UIcon name="i-lucide-arrow-left" class="size-4 text-muted" />
          <span>Dashboard Payroll</span>
        </RouterLink>
        <RouterLink to="/payroll/process" class="ess-primary-btn">
          <UIcon name="i-lucide-calculator" class="size-4" />
          <span>Proses Payroll</span>
        </RouterLink>
      </div>
    </header>

    <AlertToastBridge :message="message" :error="errorMessage" />

    <div v-if="data" class="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <div class="ess-card p-4 sm:p-5">
        <p class="text-xs font-semibold uppercase tracking-wide text-muted">Total Karyawan</p>
        <p class="mt-2 text-2xl font-bold tabular-nums text-highlighted">
          {{ data.summary.total_employees }}
        </p>
      </div>
      <div class="ess-card p-4 sm:p-5">
        <p class="text-xs font-semibold uppercase tracking-wide text-muted">Master Lengkap</p>
        <p class="mt-2 text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
          {{ data.summary.ready }}
        </p>
      </div>
      <div class="ess-card p-4 sm:p-5">
        <p class="text-xs font-semibold uppercase tracking-wide text-muted">Belum Lengkap</p>
        <p class="mt-2 text-2xl font-bold tabular-nums text-amber-700 dark:text-amber-400">
          {{ data.summary.incomplete }}
        </p>
      </div>
      <div class="ess-card p-4 sm:p-5">
        <p class="text-xs font-semibold uppercase tracking-wide text-muted">BPJS Aktif</p>
        <p class="mt-2 text-2xl font-bold tabular-nums text-blue-700 dark:text-blue-400">
          {{ data.summary.bpjs_active }}
        </p>
      </div>
    </div>

    <UCard title="Master Payroll Karyawan" class="ess-card">
      <div class="mb-5 flex flex-col gap-3 sm:flex-row">
        <input
          v-model="filters.q"
          type="search"
          placeholder="Cari NIK, nama, jabatan, atau departemen"
          class="flex-1 rounded-lg border border-default bg-default p-2.5 text-sm text-highlighted"
        />
        <select
          v-model="filters.readiness"
          class="rounded-lg border border-default bg-default p-2.5 text-sm text-highlighted"
        >
          <option value="all">Semua Kelengkapan</option>
          <option value="ready">Master Lengkap</option>
          <option value="incomplete">Belum Lengkap</option>
        </select>
      </div>

      <div v-if="loading && !data" class="py-10 text-center text-sm text-muted">
        Memuat master payroll...
      </div>
      <div v-else-if="data" class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead class="text-left text-muted">
            <tr>
              <th class="p-3">Karyawan</th>
              <th class="p-3">Grup</th>
              <th class="p-3">BPJS</th>
              <th class="p-3">Basic Salary</th>
              <th class="p-3">Bruto Man Power</th>
              <th class="p-3">Status</th>
              <th class="p-3">Aksi</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="record in data.records" :key="record.nik" class="border-t border-default">
              <td class="p-3">
                <p class="font-medium text-highlighted">{{ record.name }}</p>
                <p class="text-xs text-muted">{{ record.nik }} - {{ record.department }}</p>
              </td>
              <td class="p-3">
                {{ record.profile.payroll_group === 'operator' ? 'Operator' : 'Staff+' }}
              </td>
              <td class="p-3">{{ record.bpjs ? 'Aktif' : 'Non-BPJS' }}</td>
              <td class="p-3">
                {{ rupiah(record.profile.gaji_pokok + record.profile.tunjangan_jabatan) }}
              </td>
              <td class="p-3">{{ rupiah(record.profile.bruto_man_power) }}</td>
              <td class="p-3">
                <UBadge
                  :label="record.is_ready ? 'Lengkap' : 'Belum Lengkap'"
                  :color="record.is_ready ? 'success' : 'warning'"
                  variant="subtle"
                />
                <p v-if="record.missing_fields.length" class="mt-1 text-xs text-warning">
                  {{ record.missing_fields.join(', ') }}
                </p>
              </td>
              <td class="p-3">
                <UButton size="xs" variant="soft" label="Edit" @click="edit(record)" />
              </td>
            </tr>
            <tr v-if="!data.records.length">
              <td colspan="6" class="p-8 text-center text-muted">Data tidak ditemukan.</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div
        v-if="data?.pagination.total"
        class="mt-4 flex items-center justify-between border-t border-default pt-4"
      >
        <p class="text-sm text-muted">
          {{ data.pagination.from }}-{{ data.pagination.to }} dari
          {{ data.pagination.total }} karyawan
        </p>
        <UPagination
          :page="page"
          :total="data.pagination.total"
          :items-per-page="data.pagination.per_page"
          show-controls
          @update:page="load"
        />
      </div>
    </UCard>

    <UCard title="Pengaturan Komponen Payroll">
      <p class="mb-4 text-sm text-muted">
        Histori payroll lama tetap memakai snapshot item existing. Pengaturan ini dipakai untuk
        draft baru pada tahap berikutnya.
      </p>
      <div class="grid gap-4 xl:grid-cols-3">
        <div
          v-for="(items, type) in groupedComponents"
          :key="type"
          class="rounded-xl border border-default p-4"
        >
          <h3 class="mb-3 font-semibold text-highlighted">{{ typeLabels[type] }}</h3>
          <div
            v-for="component in items"
            :key="component.id"
            class="mb-3 rounded-lg bg-elevated/40 p-3"
          >
            <p class="mb-2 text-sm font-medium text-highlighted">{{ component.nama }}</p>
            <div class="flex gap-2">
              <select
                v-model="component.type"
                class="min-w-0 flex-1 rounded-lg border border-default bg-default p-2 text-xs text-highlighted"
              >
                <option value="earning">Pendapatan</option>
                <option value="deduction">Potongan</option>
                <option value="employer_contribution">Kontribusi Perusahaan</option>
              </select>
              <select
                v-model="component.input_mode"
                class="rounded-lg border border-default bg-default p-2 text-xs text-highlighted"
              >
                <option value="manual">Manual</option>
                <option value="calculated">Otomatis</option>
              </select>
            </div>
            <div class="mt-2 flex items-center justify-between">
              <label class="flex items-center gap-2 text-xs text-muted"
                ><input v-model="component.is_active" type="checkbox" /> Aktif</label
              >
              <UButton
                size="xs"
                variant="soft"
                label="Simpan"
                :loading="savingComponentId === component.id"
                @click="saveComponent(component)"
              />
            </div>
          </div>
        </div>
      </div>
    </UCard>

    <div v-if="selected" class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        class="absolute inset-0 bg-slate-950/60"
        aria-label="Tutup form"
        @click="closeForm"
      ></button>
      <UCard
        class="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto"
        :ui="{ body: 'space-y-4' }"
      >
        <template #header
          ><h3 class="font-semibold text-highlighted">
            Edit Master Payroll - {{ selected.name }}
          </h3></template
        >
        <form class="space-y-5" @submit.prevent="saveProfile">
          <!-- Section 1: Gaji & Dasar Penghitungan -->
          <div class="space-y-3">
            <h4 class="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
              <UIcon name="i-lucide-banknote" class="size-4 text-primary" />
              Gaji &amp; Dasar Penghitungan
            </h4>
            <div class="grid gap-3 sm:grid-cols-2">
              <label class="text-xs font-medium text-muted">
                Gaji Pokok
                <input
                  v-model="form.gaji_pokok"
                  type="number"
                  min="0"
                  required
                  class="mt-1.5 w-full rounded-lg border border-default bg-default p-2.5 text-sm text-highlighted"
                />
              </label>
              <label class="text-xs font-medium text-muted">
                Tunjangan Jabatan
                <input
                  v-model="form.tunjangan_jabatan"
                  type="number"
                  min="0"
                  required
                  class="mt-1.5 w-full rounded-lg border border-default bg-default p-2.5 text-sm text-highlighted"
                />
              </label>
              <label class="text-xs font-medium text-muted">
                TTT Lama / Referensi
                <input
                  v-model="form.tunjangan_tidak_tetap"
                  type="number"
                  min="0"
                  class="mt-1.5 w-full rounded-lg border border-default bg-default p-2.5 text-sm text-highlighted"
                />
              </label>
              <label class="text-xs font-medium text-muted">
                Bruto Man Power
                <input
                  v-model="form.bruto_man_power"
                  type="number"
                  min="0"
                  required
                  class="mt-1.5 w-full rounded-lg border border-default bg-default p-2.5 text-sm text-highlighted"
                />
              </label>
              <label class="text-xs font-medium text-muted">
                Dasar Pot. BPJS Kes
                <input
                  v-model="form.dasar_bpjs"
                  type="number"
                  min="0"
                  required
                  class="mt-1.5 w-full rounded-lg border border-default bg-default p-2.5 text-sm text-highlighted"
                />
              </label>
              <label class="text-xs font-medium text-muted">
                Dasar Pot. BPJS Ket
                <input
                  v-model="form.dasar_jp"
                  type="number"
                  min="0"
                  required
                  class="mt-1.5 w-full rounded-lg border border-default bg-default p-2.5 text-sm text-highlighted"
                />
              </label>
              <label class="text-xs font-medium text-muted sm:col-span-2">
                Grup Payroll
                <select
                  v-model="form.payroll_group"
                  required
                  class="mt-1.5 w-full rounded-lg border border-default bg-default p-2.5 text-sm text-highlighted"
                >
                  <option value="staff">Staff+</option>
                  <option value="operator">Operator</option>
                </select>
              </label>
            </div>
          </div>

          <!-- Section 2: Rate & Potongan BPJS -->
          <div class="border-t border-default pt-4 space-y-3">
            <h4 class="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
              <UIcon name="i-lucide-shield-check" class="size-4 text-emerald-500" />
              Rate &amp; Potongan BPJS (%)
            </h4>
            <div class="grid gap-3 sm:grid-cols-2">
              <label class="text-xs font-medium text-muted">
                Rate BPJS Kesehatan / JKN Karyawan (%)
                <input
                  v-model="form.rate_jkn_karyawan_percent"
                  type="number"
                  min="0"
                  step="0.01"
                  max="100"
                  required
                  class="mt-1.5 w-full rounded-lg border border-default bg-default p-2.5 text-sm text-highlighted"
                />
              </label>
              <label class="text-xs font-medium text-muted">
                Rate BPJS Kesehatan / JKN Perusahaan (%)
                <input
                  v-model="form.rate_jkn_perusahaan_percent"
                  type="number"
                  min="0"
                  step="0.01"
                  max="100"
                  required
                  class="mt-1.5 w-full rounded-lg border border-default bg-default p-2.5 text-sm text-highlighted"
                />
              </label>
              <label class="text-xs font-medium text-muted">
                Rate JHT Karyawan (%)
                <input
                  v-model="form.rate_jht_karyawan_percent"
                  type="number"
                  min="0"
                  step="0.01"
                  max="100"
                  required
                  class="mt-1.5 w-full rounded-lg border border-default bg-default p-2.5 text-sm text-highlighted"
                />
              </label>
              <label class="text-xs font-medium text-muted">
                Rate JHT Perusahaan (%)
                <input
                  v-model="form.rate_jht_perusahaan_percent"
                  type="number"
                  min="0"
                  step="0.01"
                  max="100"
                  required
                  class="mt-1.5 w-full rounded-lg border border-default bg-default p-2.5 text-sm text-highlighted"
                />
              </label>
              <label class="text-xs font-medium text-muted">
                Rate JP Karyawan (%)
                <input
                  v-model="form.rate_jp_karyawan_percent"
                  type="number"
                  min="0"
                  step="0.01"
                  max="100"
                  required
                  class="mt-1.5 w-full rounded-lg border border-default bg-default p-2.5 text-sm text-highlighted"
                />
              </label>
              <label class="text-xs font-medium text-muted">
                Rate JP Perusahaan (%)
                <input
                  v-model="form.rate_jp_perusahaan_percent"
                  type="number"
                  min="0"
                  step="0.01"
                  max="100"
                  required
                  class="mt-1.5 w-full rounded-lg border border-default bg-default p-2.5 text-sm text-highlighted"
                />
              </label>
              <label class="text-xs font-medium text-muted">
                Rate JKK (%)
                <input
                  v-model="form.rate_jkk_percent"
                  type="number"
                  min="0"
                  step="0.01"
                  max="100"
                  required
                  class="mt-1.5 w-full rounded-lg border border-default bg-default p-2.5 text-sm text-highlighted"
                />
              </label>
              <label class="text-xs font-medium text-muted">
                Rate JKM (%)
                <input
                  v-model="form.rate_jkm_percent"
                  type="number"
                  min="0"
                  step="0.01"
                  max="100"
                  required
                  class="mt-1.5 w-full rounded-lg border border-default bg-default p-2.5 text-sm text-highlighted"
                />
              </label>
            </div>
          </div>

          <!-- Section 3: Status & Catatan -->
          <div class="border-t border-default pt-4 space-y-3">
            <label class="flex items-center gap-2 text-xs font-medium text-muted">
              <input v-model="form.is_active" type="checkbox" class="rounded border-default" /> Master payroll aktif
            </label>
            <label class="block text-xs font-medium text-muted">
              Catatan
              <textarea
                v-model="form.notes"
                rows="2"
                class="mt-1.5 w-full rounded-lg border border-default bg-default p-2.5 text-sm text-highlighted"
              ></textarea>
            </label>
          </div>

          <!-- Buttons -->
          <div class="flex gap-2 border-t border-default pt-4">
            <UButton type="submit" label="Simpan Master" :loading="saving" />
            <UButton
              type="button"
              label="Batal"
              color="neutral"
              variant="outline"
              @click="closeForm"
            />
          </div>
        </form>
      </UCard>
    </div>
  </section>
</template>
