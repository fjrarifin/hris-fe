<script setup>
import { onMounted } from 'vue'
import { setSeo } from '../utils/seo'

onMounted(() =>
  setSeo({
    title: 'Halaman Tidak Ditemukan',
    description: 'Halaman yang dicari tidak ditemukan.',
    path: location.pathname,
    robots: 'noindex,follow',
  }),
)
</script>

<template>
  <section class="hp-container hp-notfound-wrap">
    <div class="hp-surface hp-state-box">
      <div class="hp-state-icon is-neutral" aria-hidden="true">404</div>
      <h1>Halaman tidak ditemukan</h1>
      <p>Alamat mungkin sudah berubah atau halaman lowongan tidak lagi tersedia.</p>
      <RouterLink to="/" class="hp-btn-primary hp-btn-sm">Kembali ke Beranda Karir</RouterLink>
    </div>
  </section>
</template>

<style scoped>
.hp-notfound-wrap {
  padding-block: 64px 80px;
}
</style>
