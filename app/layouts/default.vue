<script setup lang="ts">
const route = useRoute()

const role = computed(() => {
  if (route.meta.role === 'student' || route.path.startsWith('/student')) return 'student'
  if (route.meta.role === 'instructor' || route.path.startsWith('/instructor')) return 'instructor'
  return null
})
</script>

<template>
  <LayoutStudentSidebar v-if="role === 'student'">
    <slot />
  </LayoutStudentSidebar>
  <LayoutInstructorSidebar v-else-if="role === 'instructor'">
    <slot />
  </LayoutInstructorSidebar>
  <div v-else class="default-layout">
    <slot />
  </div>
</template>
