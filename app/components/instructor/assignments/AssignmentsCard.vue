<script setup>
defineProps({
  assignment: { type: Object, required: true }
})

const emit = defineEmits(['primary', 'edit'])
</script>

<template>
  <article class="tl-card tl-a-card">
    <h3>{{ assignment.title }}</h3>
    <div class="tl-pills">
      <span v-for="[label, cls] in assignment.pills" :key="label" class="tl-pill" :class="cls">
        <span class="tl-dot" /> {{ label }}
      </span>
    </div>
    <p class="tl-due">Due {{ assignment.dueLabel }}</p>
    <p class="tl-desc">{{ assignment.description || 'No description yet.' }}</p>
    <div class="tl-progress-row">
      <b>{{ assignment.submitted }} / {{ assignment.total }} submitted</b>
      <span>{{ assignment.graded }} graded</span>
    </div>
    <div class="tl-bar"><i :style="{ width: `${assignment.pct}%` }" /></div>
    <p class="tl-line">{{ assignment.line }}</p>
    <div class="tl-a-actions">
      <button class="tl-btn tl-btn-dark" @click="emit('primary', assignment)">{{ assignment.primary }}</button>
      <button class="tl-btn" @click="emit('edit', assignment.id)">Edit assignment</button>
    </div>
  </article>
</template>
