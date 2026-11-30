<script setup>
import { onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { hrisLogoUrl } from '../services/api'
import { useAuthStore } from '../stores/auth'

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()

const REMEMBER_USERNAME_KEY = 'hris_fe_remember_username'

const form = reactive({
  username: '',
  password: '',
})
const loading = ref(false)
const errorMessage = ref('')
const activeSessionMessage = ref('')
const showPassword = ref(false)
const rememberUsername = ref(false)

const resetSuccessMessage =
  route.query.password_reset === 'success'
    ? 'Password kamu sudah diganti, silakan login menggunakan password terbaru.'
    : ''
const expiredSessionMessage =
  route.query.session_expired === '1'
    ? 'Sesi Anda berakhir karena tidak ada aktivitas selama 30 menit. Silakan login kembali.'
    : ''

function formatSessionTime(value) {
  if (!value) return '-'

  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(value))
}

function clearSavedNik() {
  form.username = ''
  rememberUsername.value = false
  try {
    localStorage.removeItem(REMEMBER_USERNAME_KEY)
  } catch {
    // Ignore storage unavailability
  }
}

watch(rememberUsername, (checked) => {
  try {
    if (checked && form.username.trim()) {
      localStorage.setItem(REMEMBER_USERNAME_KEY, form.username.trim())
    } else if (!checked) {
      localStorage.removeItem(REMEMBER_USERNAME_KEY)
    }
  } catch {
    // Ignore storage unavailability
  }
})

async function submit() {
  if (loading.value) return
  loading.value = true
  errorMessage.value = ''
  activeSessionMessage.value = ''

  try {
    await auth.login(form)

    if (rememberUsername.value && form.username.trim()) {
      localStorage.setItem(REMEMBER_USERNAME_KEY, form.username.trim())
    } else {
      localStorage.removeItem(REMEMBER_USERNAME_KEY)
    }

    await router.push(
      auth.user?.level === 3 && auth.user?.must_change_password
        ? '/change-password'
        : auth.dashboardPath,
    )
  } catch (error) {
    if (error.response?.data?.code === 'ACTIVE_SESSION_EXISTS') {
      const session = error.response.data.active_session
      const network = session.network_address ? ` Jaringan: ${session.network_address}.` : ''
      activeSessionMessage.value = `${error.response.data.message} Perangkat: ${session.device_name}.${network} Aktivitas terakhir: ${formatSessionTime(session.last_active_at)} WIB. Silakan logout dari perangkat tersebut terlebih dahulu. Jika perangkat tidak dapat diakses, gunakan Lupa password sesuai batas pergantian password 1 kali dalam 30 hari.`
      return
    }

    errorMessage.value =
      error.response?.data?.errors?.username?.[0] || 'Login gagal. Periksa NIK dan password.'
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  try {
    const rememberedUsername = localStorage.getItem(REMEMBER_USERNAME_KEY) || ''
    if (rememberedUsername) {
      form.username = rememberedUsername
      rememberUsername.value = true
    }
  } catch {
    rememberUsername.value = false
  }
})
</script>

<template>
  <div class="login-shell">
    <div class="login-card">
      <!-- LEFT / TOP BRAND CANVAS (75% DESKTOP, 60% MOBILE) -->
      <aside class="login-brand-panel" aria-label="Informasi Sistem HRIS">
        <div class="brand-inner">
          <div class="brand-emblem">
            <img
              :src="hrisLogoUrl"
              alt="Logo HRIS"
              class="login-logo-img"
              width="84"
              height="84"
            />
          </div>

          <div class="brand-headline-block">
            <span class="brand-eyebrow">HOMPIM PLAY PORTAL</span>
            <h1>HRIS</h1>
            <p class="brand-subtitle">Human Resource Information System</p>
          </div>

          <div class="brand-pillar-pills" aria-label="Modul Utama HRIS">
            <span>Kehadiran</span>
            <span>Payroll</span>
            <span>Employee Self Service</span>
          </div>
        </div>
      </aside>

      <!-- RIGHT AUTHENTICATION FORM PANEL -->
      <section class="login-form-panel" aria-label="Formulir Masuk HRIS">
        <header class="form-panel-head">
          <h2>Masuk ke Akun Anda</h2>
          <p>Masukkan NIK karyawan terdaftar untuk melanjutkan.</p>
        </header>

        <div class="login-alerts">
          <AlertToastBridge
            :message="resetSuccessMessage"
            :warning="activeSessionMessage || expiredSessionMessage"
            :error="errorMessage"
          />
        </div>

        <form class="login-form" autocomplete="on" @submit.prevent="submit">
          <div class="form-group">
            <label for="login-nik">NIK</label>
            <div class="input-icon-wrap">
              <UIcon name="i-lucide-user" class="field-icon size-4" aria-hidden="true" />
              <input
                id="login-nik"
                v-model.trim="form.username"
                type="text"
                name="username"
                class="input-control has-left-icon"
                :class="{ 'has-right-btn': Boolean(form.username) }"
                placeholder="Contoh: HPP25120147"
                autocomplete="username"
                required
              />
              <button
                v-if="form.username"
                type="button"
                class="field-action-btn"
                title="Hapus NIK"
                aria-label="Hapus isian NIK"
                @click="clearSavedNik"
              >
                <UIcon name="i-lucide-x" class="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div class="form-group">
            <label for="login-password">Password</label>
            <div class="input-icon-wrap">
              <UIcon name="i-lucide-lock" class="field-icon size-4" aria-hidden="true" />
              <input
                id="login-password"
                v-model="form.password"
                :type="showPassword ? 'text' : 'password'"
                name="password"
                class="input-control has-left-icon has-right-btn"
                placeholder="Masukkan password Anda"
                autocomplete="current-password"
                required
              />
              <button
                type="button"
                class="field-action-btn"
                :title="showPassword ? 'Sembunyikan password' : 'Tampilkan password'"
                :aria-label="showPassword ? 'Sembunyikan password' : 'Tampilkan password'"
                @click="showPassword = !showPassword"
              >
                <UIcon
                  :name="showPassword ? 'i-lucide-eye-off' : 'i-lucide-eye'"
                  class="size-4"
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          <div class="login-options-row">
            <label class="remember-nik-row">
              <input v-model="rememberUsername" type="checkbox" />
              <span>Ingat NIK saya</span>
            </label>
            <RouterLink :to="{ name: 'forgot-password' }" class="forgot-password-link">
              <span>Lupa password?</span>
            </RouterLink>
          </div>

          <button type="submit" class="login-submit-btn" :disabled="loading">
            <UIcon v-if="loading" name="i-lucide-loader-circle" class="size-4 animate-spin" />
            <span>{{ loading ? 'Memverifikasi akses...' : 'Masuk ke HRIS' }}</span>
          </button>
        </form>

        <footer class="form-panel-footer">
          <p>Gunakan NIK dan kata sandi akun HRIS Anda.</p>
          <a
            href="https://wa.me/6282343512356"
            target="_blank"
            rel="noopener noreferrer"
            class="footer-credit-link"
          >
            Build By IT Dept HomPim Play
          </a>
        </footer>
      </section>
    </div>
  </div>
</template>

<style scoped>
.login-shell {
  min-height: 100dvh;
  width: 100%;
  display: flex;
  padding: 0;
  background: #0b162c;
}

.login-card {
  width: 100%;
  max-width: none;
  min-height: 100dvh;
  display: grid;
  grid-template-columns: minmax(0, 75%) minmax(360px, 25%);
  border-radius: 0;
  overflow: hidden;
  border: 0;
  background: transparent;
  box-shadow: none;
}

/* LEFT BRAND PANEL (75% WIDTH) */
.login-brand-panel {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 48px 56px;
  background:
    radial-gradient(ellipse 75% 55% at 15% 12%, rgba(37, 99, 235, 0.36), transparent 62%),
    radial-gradient(ellipse 65% 50% at 85% 88%, rgba(14, 116, 144, 0.28), transparent 60%),
    linear-gradient(135deg, #0b162c 0%, #15294e 52%, #1d3c7a 100%);
  color: #f8fafc;
}

.brand-inner {
  width: 100%;
  max-width: 720px;
  min-height: 50dvh;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  gap: 24px;
}

.brand-emblem {
  width: 92px;
  height: 92px;
  border-radius: 50%;
  padding: 4px;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(148, 163, 184, 0.32);
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.login-logo-img {
  width: 82px;
  height: 82px;
  object-fit: cover;
  border-radius: 50%;
  display: block;
}

.brand-headline-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.brand-eyebrow {
  font-size: 13px;
  font-weight: 800;
  letter-spacing: 0.12em;
  color: #93c5fd;
}

.brand-headline-block h1 {
  margin: 0;
  font-size: 56px;
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1.05;
  color: #ffffff;
}

.brand-subtitle {
  margin: 0;
  font-size: 22px;
  font-weight: 500;
  line-height: 1.35;
  color: #dbeafe;
}

.brand-pillar-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.brand-pillar-pills span {
  padding: 8px 16px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.45);
  border: 1px solid rgba(147, 197, 253, 0.3);
  color: #f1f5f9;
  font-size: 14px;
  font-weight: 700;
}

/* RIGHT FORM PANEL (25% FULL-HEIGHT WHITE SURFACE) */
.login-form-panel {
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-height: 100dvh;
  padding: 40px 32px;
  background: #ffffff;
  box-shadow: -12px 0 36px rgba(2, 6, 23, 0.22);
  position: relative;
  z-index: 2;
}

.form-panel-head {
  margin-bottom: 22px;
}

.form-panel-head h2 {
  margin: 0 0 6px;
  font-size: 22px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: #0f172a;
}

.form-panel-head p {
  margin: 0;
  font-size: 13px;
  color: #64748b;
}

.login-alerts:not(:empty) {
  margin-bottom: 14px;
}

.login-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
}

.form-group label {
  font-size: 13px;
  font-weight: 700;
  color: #0f172a;
  margin: 0;
}

.input-icon-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.field-icon {
  position: absolute;
  left: 12px;
  color: #64748b;
  pointer-events: none;
}

.form-group .input-control {
  width: 100%;
  min-height: 44px;
  height: 44px;
  padding: 8px 12px;
  border-radius: 10px;
  font-size: 14px;
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  color: #0f172a;
  outline: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease;
}

.form-group .input-control.has-left-icon {
  padding-left: 38px;
}

.form-group .input-control.has-right-btn {
  padding-right: 44px;
}

.form-group .input-control:focus {
  background: #ffffff;
  border-color: #1d4ed8;
  box-shadow: 0 0 0 3px rgba(29, 78, 216, 0.16);
}

.field-action-btn {
  position: absolute;
  right: 4px;
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: #64748b;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.field-action-btn:hover {
  background: rgba(15, 23, 42, 0.06);
  color: #0f172a;
}

.login-options-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 12px;
}

.remember-nik-row {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 32px;
  font-size: 13px;
  font-weight: 500;
  color: #1e293b;
  cursor: pointer;
  user-select: none;
}

.remember-nik-row input[type='checkbox'] {
  width: 18px;
  height: 18px;
  margin: 0;
  accent-color: #1d4ed8;
  cursor: pointer;
}

.forgot-password-link {
  display: inline-flex;
  align-items: center;
  min-height: 32px;
  font-size: 13px;
  font-weight: 700;
  color: #1d4ed8;
  text-decoration: none;
}

.forgot-password-link:hover {
  text-decoration: underline;
  text-underline-offset: 2px;
}

.login-submit-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  min-height: 46px;
  height: 46px;
  margin-top: 4px;
  font-size: 14px;
  font-weight: 700;
  border-radius: 10px;
  border: 0;
  background: #1d4ed8;
  color: #ffffff;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.login-submit-btn:hover:not(:disabled) {
  background: #1e40af;
}

.login-submit-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.form-panel-footer {
  margin-top: 22px;
  padding-top: 16px;
  border-top: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.form-panel-footer p {
  margin: 0;
  font-size: 12px;
  color: #64748b;
  text-align: center;
}

.footer-credit-link {
  font-size: 12px;
  font-weight: 700;
  color: #1d4ed8;
  text-decoration: none;
}

.footer-credit-link:hover {
  text-decoration: underline;
  text-underline-offset: 2px;
}

/* TABLET & MOBILE RESPONSIVE (60% TOP CANVAS / 40% BOTTOM FORM SHEET) */
@media (max-width: 1120px) {
  .login-brand-panel {
    padding: 36px 32px;
  }

  .brand-headline-block h1 {
    font-size: 44px;
  }

  .brand-subtitle {
    font-size: 18px;
  }
}

@media (max-width: 900px) {
  .login-shell {
    background: #0b162c;
  }

  .login-card {
    display: flex;
    flex-direction: column;
    min-height: 100dvh;
  }

  .login-brand-panel {
    flex: 1 1 60%;
    min-height: 48dvh;
    padding: 32px 24px 44px;
    align-items: center;
    justify-content: center;
  }

  .brand-inner {
    min-height: 0;
    align-items: center;
    text-align: center;
    gap: 16px;
  }

  .brand-emblem {
    width: 80px;
    height: 80px;
  }

  .login-logo-img {
    width: 72px;
    height: 72px;
  }

  .brand-eyebrow {
    font-size: 12px;
  }

  .brand-headline-block h1 {
    font-size: 38px;
  }

  .brand-subtitle {
    font-size: 16px;
  }

  .brand-pillar-pills {
    justify-content: center;
    gap: 8px;
  }

  .brand-pillar-pills span {
    padding: 6px 12px;
    font-size: 12px;
  }

  .login-form-panel {
    flex: 0 0 auto;
    min-height: 40dvh;
    justify-content: center;
    margin-top: -20px;
    border-radius: 24px 24px 0 0;
    padding: 24px 20px 24px;
    box-shadow: 0 -12px 32px rgba(2, 6, 23, 0.28);
  }

  .form-panel-head {
    margin-bottom: 14px;
  }

  .form-panel-head h2 {
    font-size: 20px;
    margin-bottom: 4px;
  }

  .login-form {
    gap: 12px;
  }

  .form-panel-footer {
    margin-top: 14px;
    padding-top: 12px;
  }

  .remember-nik-row,
  .forgot-password-link {
    min-height: 40px;
  }

  .field-action-btn {
    width: 40px;
    height: 40px;
  }
}
</style>
