<script setup>
import { onMounted, ref } from 'vue'

const booting = ref(true)

onMounted(() => {
  setTimeout(() => {
    booting.value = false
  }, 280)
})
</script>

<template>
  <div class="min-h-screen antialiased">
    <NuxtLoadingIndicator color="#5b63e6" :height="3" />
    <Transition name="turnly-splash">
      <div v-if="booting" class="turnly-splash" role="status" aria-label="Refreshing Turnly">
        <div class="turnly-splash-card">
          <span class="turnly-splash-ring" aria-hidden="true" />
          <span class="turnly-splash-label">Refreshing Turnly...</span>
        </div>
      </div>
    </Transition>
    <NuxtLayout>
      <NuxtPage :transition="{ name: 'turnly-page', mode: 'out-in' }" />
    </NuxtLayout>
  </div>
</template>
