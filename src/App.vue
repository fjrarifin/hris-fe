<script setup>
import NotificationHost from './components/NotificationHost.vue'
import ConfirmDialogHost from './components/ConfirmDialogHost.vue'
import RequestActivityHost from './components/RequestActivityHost.vue'
import AndroidApkPromptHost from './components/AndroidApkPromptHost.vue'
import IosPwaPromptHost from './components/IosPwaPromptHost.vue'
</script>

<template>
  <UApp>
    <RouterView />
    <RequestActivityHost />
    <ConfirmDialogHost />
    <NotificationHost />
    <AndroidApkPromptHost />
    <IosPwaPromptHost />
  </UApp>
</template>
