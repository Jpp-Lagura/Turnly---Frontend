<script setup>
import { BookOpen, ChevronDown } from 'lucide-vue-next'

defineProps({
  course: { type: Object, required: true },
  sectionClass: { type: String, default: 'tl-banner' }
})

const emit = defineEmits(['manage'])
</script>

<template>
  <section :class="sectionClass">
    <div class="tl-course-info">
      <BookOpen :size="18" />
      <div>
        <b>{{ course.code }} · {{ course.title }}</b>
        <small>{{ course.term }} · {{ course.section }} · {{ course.students }} students</small>
      </div>
    </div>
    <button class="tl-link-btn" @click="emit('manage')">Manage course <ChevronDown :size="12" /></button>
  </section>
</template>
